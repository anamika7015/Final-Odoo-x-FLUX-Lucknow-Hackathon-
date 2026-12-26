import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { BOOKING_STATUS, ROLES } from '../constants/index.js';
import { Booking, EquipmentUnit, LocationHistory, User } from '../models/index.js';
import { registerSocketIO } from '../services/notification.service.js';
import { isValidLocationPayload } from '../services/tracking.service.js';

const LOCATION_PERSIST_INTERVAL_MS = 5_000;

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

    socket.on('tracking:join', async ({ bookingId } = {}) => {
      try {
        if (!bookingId) return;
        const booking = await Booking.findById(bookingId)
          .select('farmerId ownerId operatorId latestLocation bookingStatus trackingActive')
          .lean();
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
        socket.emit('tracking:joined', {
          bookingId,
          latestLocation: booking.latestLocation || null,
          bookingStatus: booking.bookingStatus,
          trackingActive: booking.trackingActive,
        });
      } catch {
        socket.emit('tracking:error', { message: 'Failed to join tracking room' });
      }
    });

    socket.on('tracking:leave', ({ bookingId }) => {
      if (bookingId) socket.leave(`booking:${bookingId}`);
    });

    socket.on('tracking:location:update', async (payload = {}) => {
      try {
        const { bookingId, lat, lng, accuracy = 0, heading = null, speed = null } = payload;
        const now = Date.now();
        if (!isValidLocationPayload(payload)) {
          return socket.emit('tracking:error', { message: 'Invalid location payload' });
        }
        if (socket.data.lastGpsEventAt && now - socket.data.lastGpsEventAt < 1_000) return;
        socket.data.lastGpsEventAt = now;

        const booking = await Booking.findById(bookingId);
        if (!booking) return socket.emit('tracking:error', { message: 'Booking not found' });

        const canPublish =
          (socket.user.role === ROLES.OPERATOR && String(booking.operatorId) === userId) ||
          (socket.user.role === ROLES.OWNER && String(booking.ownerId) === userId);

        if (!canPublish) {
          return socket.emit('tracking:error', { message: 'Only the assigned operator or equipment owner can publish GPS updates' });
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
        const serverRecordedAt = new Date(now);
        const locationData = {
          lat,
          lng,
          accuracy,
          heading,
          speed,
          recordedAt: serverRecordedAt.toISOString(),
          sharedById: userId,
          sharedByRole: socket.user.role,
        };
        const previousWriteAt = booking.latestLocation?.recordedAt
          ? new Date(booking.latestLocation.recordedAt).getTime()
          : 0;
        if (!previousWriteAt || now - previousWriteAt >= LOCATION_PERSIST_INTERVAL_MS) {
          booking.latestLocation = {
            lat,
            lng,
            accuracy,
            recordedAt: serverRecordedAt,
            sharedById: socket.user._id,
            sharedByRole: socket.user.role,
          };
          await Promise.all([
            booking.save(),
            EquipmentUnit.updateOne(
              { _id: booking.equipmentUnitId },
              {
                $set: {
                  currentLocation: { type: 'Point', coordinates: [lng, lat] },
                  lastLocationUpdatedAt: serverRecordedAt,
                },
              }
            ),
            LocationHistory.create({
              bookingId: booking._id,
              equipmentUnitId: booking.equipmentUnitId,
              operatorId: booking.operatorId || (socket.user.role === ROLES.OPERATOR ? socket.user._id : null),
              sharedById: socket.user._id,
              sharedByRole: socket.user.role,
              location: { type: 'Point', coordinates: [lng, lat] },
              accuracy,
              heading,
              speed,
              recordedAt: serverRecordedAt,
            }),
          ]);
        }

        io.to(`booking:${bookingId}`).emit('tracking:location:broadcast', {
          bookingId,
          ...locationData,
        });
      } catch {
        socket.emit('tracking:error', { message: 'Location update failed; try again when the connection is stable' });
      }
    });

    socket.on('disconnect', () => {
      // handled gracefully by Socket.IO
    });
  });

  return io;
}
