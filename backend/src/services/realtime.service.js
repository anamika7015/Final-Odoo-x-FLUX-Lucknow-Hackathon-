import { getSocketIO } from './notification.service.js';

export function broadcastAvailabilityUpdate({ equipmentId, ownerId, bookingStatus = '' }) {
  const io = getSocketIO();
  if (!io) return;
  const payload = {
    equipmentId: String(equipmentId),
    bookingStatus,
    updatedAt: new Date().toISOString(),
  };
  io.to('availability:public').emit('availability:updated', payload);
  if (ownerId) io.to(`owner:${ownerId}`).emit('availability:updated', payload);
  io.to('admin:availability').emit('availability:updated', payload);
}

export function broadcastOperatorStatusUpdate({ operatorId, ownerId, status }) {
  const io = getSocketIO();
  if (!io) return;
  const payload = { operatorId: String(operatorId), status, updatedAt: new Date().toISOString() };
  if (ownerId) io.to(`owner:${ownerId}`).emit('operator:status:updated', payload);
  io.to('admin:availability').emit('operator:status:updated', payload);
}

export function broadcastTrackingStopped({ bookingId, bookingStatus, actualReturnAt = null }) {
  const io = getSocketIO();
  if (!io) return;
  const payload = {
    bookingId: String(bookingId),
    bookingStatus,
    actualReturnAt,
    stoppedAt: new Date().toISOString(),
    trackingActive: false,
  };
  io.to(`booking:${bookingId}`).emit('tracking_status_changed', payload);
  io.to(`booking:${bookingId}`).emit('tracking:stopped', payload);
}

export function broadcastTrackingStarted({ bookingId, bookingStatus }) {
  const io = getSocketIO();
  if (!io) return;
  const payload = {
    bookingId: String(bookingId),
    bookingStatus,
    trackingActive: true,
    startedAt: new Date().toISOString(),
  };
  io.to(`booking:${bookingId}`).emit('tracking_status_changed', payload);
  io.to(`booking:${bookingId}`).emit('tracking:status', payload);
}
