import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ROLES } from '../constants/index.js';
import { Booking, EquipmentUnit, User } from '../models/index.js';
import { registerSocketIO } from '../services/notification.service.js';
import {
  canAccessTrackingBooking,
  canShareTrackingBooking,
  hasMovedSignificantly,
  isValidLocationPayload,
  TRACKABLE_BOOKING_STATUSES,
} from '../services/tracking.service.js';
import { broadcastTrackingStarted, broadcastTrackingStopped } from '../services/realtime.service.js';

const LOCATION_PERSIST_INTERVAL_MS = 5_000;
const BOOKING_ID_PATTERN = /^[a-f\d]{24}$/i;

function emitTrackingError(socket, message) {
  const payload = { message };
  socket.emit('tracking_error', payload);
  socket.emit('tracking:error', payload);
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
      socket.data.authVersion = payload.authVersion || 0;
      socket.data.tokenExpiresAt = payload.exp ? payload.exp * 1_000 : 0;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);
    const ensureCurrentSocketUser = async () => {
      if (!socket.data.tokenExpiresAt || Date.now() >= socket.data.tokenExpiresAt) return false;
      const currentUser = await User.findById(userId).select('_id name role accountStatus +authVersion').lean();
      if (
        !currentUser
        || currentUser.accountStatus === 'SUSPENDED'
        || (currentUser.authVersion || 0) !== socket.data.authVersion
      ) return false;
      socket.user = currentUser;
      return true;
    };
    const rejectExpiredSocketSession = () => {
      emitTrackingError(socket, 'Session expired. Reconnect and sign in again to continue tracking.');
      socket.disconnect(true);
    };
    socket.join(`user:${userId}`);
    socket.join('availability:public');
    if (socket.user.role === ROLES.OWNER) socket.join(`owner:${userId}`);
    if (socket.user.role === ROLES.SUPER_ADMIN) socket.join('admin:availability');

    const joinTrackingRoom = async ({ bookingId } = {}) => {
      try {
        if (!(await ensureCurrentSocketUser())) return rejectExpiredSocketSession();
        if (typeof bookingId !== 'string' || !BOOKING_ID_PATTERN.test(bookingId)) {
          return emitTrackingError(socket, 'Invalid booking ID');
        }
        const booking = await Booking.findById(bookingId)
          .select('farmerId ownerId operatorId latestLocation bookingStatus trackingActive')
          .lean();
        if (!booking) return emitTrackingError(socket, 'Booking not found');
        if (!canAccessTrackingBooking(socket.user, booking)) {
          return emitTrackingError(socket, 'Unauthorized tracking access');
        }

        socket.join(`booking:${bookingId}`);
        const joinedPayload = {
          bookingId,
          latestLocation: booking.latestLocation || null,
          bookingStatus: booking.bookingStatus,
          trackingActive: booking.trackingActive,
        };
        socket.emit('tracking_joined', joinedPayload);
        socket.emit('tracking:joined', joinedPayload);
      } catch {
        emitTrackingError(socket, 'Failed to join tracking room');
      }
    };
    socket.on('join_tracking', joinTrackingRoom);
    socket.on('tracking:join', joinTrackingRoom);

    const leaveTrackingRoom = ({ bookingId } = {}) => {
      if (bookingId) socket.leave(`booking:${bookingId}`);
    };
    socket.on('leave_tracking', leaveTrackingRoom);
    socket.on('tracking:leave', leaveTrackingRoom);

    const startTracking = async ({ bookingId } = {}) => {
      try {
        if (!(await ensureCurrentSocketUser())) return rejectExpiredSocketSession();
        if (typeof bookingId !== 'string' || !BOOKING_ID_PATTERN.test(bookingId)) {
          return emitTrackingError(socket, 'Invalid booking ID');
        }
        const booking = await Booking.findById(bookingId);
        if (!booking) return emitTrackingError(socket, 'Booking not found');
        if (!canShareTrackingBooking(socket.user, booking)) {
          return emitTrackingError(socket, 'Only the assigned operator or equipment owner can start tracking');
        }
        if (!TRACKABLE_BOOKING_STATUSES.includes(booking.bookingStatus)) {
          return emitTrackingError(socket, 'Tracking is only available for an active equipment booking');
        }
        if (!booking.trackingActive) {
          booking.trackingActive = true;
          await booking.save();
        }
        broadcastTrackingStarted({ bookingId: booking._id, bookingStatus: booking.bookingStatus });
      } catch {
        emitTrackingError(socket, 'Could not start tracking for this booking');
      }
    };
    const stopTracking = async ({ bookingId } = {}) => {
      try {
        if (!(await ensureCurrentSocketUser())) return rejectExpiredSocketSession();
        if (typeof bookingId !== 'string' || !BOOKING_ID_PATTERN.test(bookingId)) {
          return emitTrackingError(socket, 'Invalid booking ID');
        }
        const booking = await Booking.findById(bookingId);
        if (!booking) return emitTrackingError(socket, 'Booking not found');
        if (!canShareTrackingBooking(socket.user, booking)) {
          return emitTrackingError(socket, 'Only the assigned operator or equipment owner can stop tracking');
        }
        booking.trackingActive = false;
        await booking.save();
        broadcastTrackingStopped({ bookingId: booking._id, bookingStatus: booking.bookingStatus });
      } catch {
        emitTrackingError(socket, 'Could not stop tracking for this booking');
      }
    };
    socket.on('start_tracking', startTracking);
    socket.on('stop_tracking', stopTracking);

    const updateLocation = async (payload = {}) => {
      try {
        if (!(await ensureCurrentSocketUser())) return rejectExpiredSocketSession();
        const {
          bookingId,
          lat,
          lng,
          accuracy = 0,
          heading = null,
          speed = null,
          positionTimestamp,
        } = payload;
        const now = Date.now();
        if (!isValidLocationPayload(payload)) {
          return emitTrackingError(socket, 'Invalid location payload');
        }
        if (socket.data.lastGpsEventAt && now - socket.data.lastGpsEventAt < 1_000) return;
        socket.data.lastGpsEventAt = now;

        const booking = await Booking.findById(bookingId);
        if (!booking) return emitTrackingError(socket, 'Booking not found');
        if (!canShareTrackingBooking(socket.user, booking)) {
          return emitTrackingError(socket, 'Only the assigned operator or equipment owner can publish GPS updates');
        }
        if (
          !booking.trackingActive || !TRACKABLE_BOOKING_STATUSES.includes(booking.bookingStatus)
        ) {
          return emitTrackingError(socket, 'Tracking is not active for this booking');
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
        if (
          !previousWriteAt
          || now - previousWriteAt >= LOCATION_PERSIST_INTERVAL_MS
          || hasMovedSignificantly(booking.latestLocation, lat, lng)
        ) {
          const persisted = await Booking.updateOne(
            {
              _id: booking._id,
              trackingActive: true,
              bookingStatus: { $in: TRACKABLE_BOOKING_STATUSES },
            },
            {
              $set: {
                latestLocation: {
                  lat,
                  lng,
                  accuracy,
                  recordedAt: serverRecordedAt,
                  deviceRecordedAt: positionTimestamp ? new Date(positionTimestamp) : null,
                  sharedById: socket.user._id,
                  sharedByRole: socket.user.role,
                },
              },
            }
          );
          if (!persisted.matchedCount) {
            return emitTrackingError(socket, 'Tracking is no longer active for this booking');
          }
          await EquipmentUnit.updateOne(
              { _id: booking.equipmentUnitId },
              {
                $set: {
                  currentLocation: { type: 'Point', coordinates: [lng, lat] },
                  lastLocationUpdatedAt: serverRecordedAt,
                },
              }
          );
        }

        const locationPayload = {
          bookingId,
          ...locationData,
        };
        io.to(`booking:${bookingId}`).emit('location_updated', locationPayload);
        io.to(`booking:${bookingId}`).emit('tracking:location:broadcast', locationPayload);
      } catch {
        emitTrackingError(socket, 'Location update failed; try again when the connection is stable');
      }
    };
    socket.on('update_location', updateLocation);
    socket.on('tracking:location:update', updateLocation);

    socket.on('disconnect', () => {
      // handled gracefully by Socket.IO
    });
  });

  return io;
}
