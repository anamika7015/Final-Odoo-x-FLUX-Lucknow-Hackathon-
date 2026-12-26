import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { BOOKING_STATUS, ROLES } from '../constants/index.js';
import { Booking, EquipmentUnit, LocationHistory, User } from '../models/index.js';
import { registerSocketIO } from '../services/notification.service.js';

const lastWriteByBooking = new Map();

function isValidCoord(lat, lng) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function initSockets(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  registerSocketIO(io);

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7)
          : null);
      if (!token) return next(new Error('Authentication required'));

      const payload = jwt.verify(token, env.jwtAccessSecret);
      const user = await User.findById(payload.sub).select('_id name role accountStatus +authVersion').lean();
      if (
        !user ||
        user.accountStatus === 'SUSPENDED' ||
        (payload.authVersion || 0) !== (user.authVersion || 0)
      ) {
        return next(new Error('Unauthorized'));
      }
      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);
    socket.join('availability:public');
    if (socket.user.role === ROLES.OWNER) socket.join(`owner:${userId}`);
    if (socket.user.role === ROLES.SUPER_ADMIN) socket.join('admin:availability');

    socket.on('tracking:join', async ({ bookingId }) => {
      try {
        if (!bookingId) return;
        const booking = await Booking.findById(bookingId).select('farmerId ownerId operatorId').lean();
        if (!booking) return socket.emit('tracking:error', { message: 'Booking not found' });

        const allowed =
          socket.user.role === ROLES.SUPER_ADMIN ||
          String(booking.farmerId) === userId ||
          String(booking.ownerId) === userId ||
          String(booking.operatorId) === userId;

        if (!allowed) {
          return socket.emit('tracking:error', { message: 'Unauthorized tracking access' });
        }

        socket.join(`booking:${bookingId}`);
        socket.emit('tracking:joined', { bookingId });
      } catch {
        socket.emit('tracking:error', { message: 'Failed to join tracking room' });
      }
    });

    socket.on('tracking:leave', ({ bookingId }) => {
      if (bookingId) socket.leave(`booking:${bookingId}`);
    });

    socket.on('tracking:location:update', async (payload = {}) => {
      try {
        const { bookingId, lat, lng, accuracy = 0, heading = null, speed = null, recordedAt } = payload;
        const now = Date.now();
        const ts = recordedAt ? new Date(recordedAt) : new Date(now);
        if (
          !bookingId
          || !isValidCoord(lat, lng)
          || !Number.isFinite(accuracy)
          || accuracy < 0
          || !Number.isFinite(ts.getTime())
          || ts.getTime() > now + 60_000
          || ts.getTime() < now - 10 * 60_000
        ) {
          return socket.emit('tracking:error', { message: 'Invalid location payload' });
        }

        const booking = await Booking.findById(bookingId);
        if (!booking) return socket.emit('tracking:error', { message: 'Booking not found' });

        const isAuthorizedOperator =
          (socket.user.role === ROLES.OPERATOR && String(booking.operatorId) === userId) ||
          (socket.user.role === ROLES.OWNER && String(booking.ownerId) === userId);

        if (!isAuthorizedOperator) {
          return socket.emit('tracking:error', { message: 'Only the assigned operator can publish GPS updates' });
        }
        if (
          !booking.trackingActive
          || ![
            BOOKING_STATUS.READY,
            BOOKING_STATUS.ON_THE_WAY,
            BOOKING_STATUS.IN_PROGRESS,
            BOOKING_STATUS.RETURN_PENDING,
            BOOKING_STATUS.OVERDUE,
          ].includes(booking.bookingStatus)
        ) {
          return socket.emit('tracking:error', { message: 'Tracking is not active for this booking' });
        }
        if (booking.latestLocation?.recordedAt && ts < booking.latestLocation.recordedAt) {
          return socket.emit('tracking:error', { message: 'Location timestamp is older than the last saved position' });
        }

        const locationData = { lat, lng, accuracy, heading, speed, recordedAt: ts.toISOString(), operatorId: userId };

        booking.latestLocation = { lat, lng, accuracy, recordedAt: ts };
        await booking.save();

        // Throttle DB history writes to every ~5 seconds per booking
        const prev = lastWriteByBooking.get(bookingId) || 0;
        if (now - prev >= 5000) {
          lastWriteByBooking.set(bookingId, now);
          await Promise.all([
            EquipmentUnit.updateOne(
              { _id: booking.equipmentUnitId },
              {
                $set: {
                  currentLocation: { type: 'Point', coordinates: [lng, lat] },
                  lastLocationUpdatedAt: ts,
                },
              }
            ),
            LocationHistory.create({
              bookingId: booking._id,
              equipmentUnitId: booking.equipmentUnitId,
              operatorId: socket.user._id,
              location: { type: 'Point', coordinates: [lng, lat] },
              accuracy,
              heading,
              speed,
              recordedAt: ts,
            }),
          ]);
        }

        io.to(`booking:${bookingId}`).emit('tracking:location:broadcast', {
          bookingId,
          ...locationData,
        });
      } catch (err) {
        socket.emit('tracking:error', { message: err.message || 'Location update failed' });
      }
    });

    socket.on('disconnect', () => {
      // handled gracefully by Socket.IO
    });
  });

  return io;
}
