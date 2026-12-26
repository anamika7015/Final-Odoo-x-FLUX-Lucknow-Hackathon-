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
