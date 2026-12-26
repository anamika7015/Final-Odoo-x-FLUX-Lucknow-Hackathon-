import mongoose from 'mongoose';
import { NOTIFICATION_TYPES } from '../constants/index.js';

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    messageHi: { type: String, trim: true, default: '' },
    type: { type: String, enum: Object.values(NOTIFICATION_TYPES), required: true, index: true },
    channel: { type: String, enum: ['IN_APP', 'EMAIL', 'SMS', 'WHATSAPP'], default: 'IN_APP' },
    relatedBookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    isRead: { type: Boolean, default: false, index: true },
    deliveryStatus: { type: String, enum: ['PENDING', 'SENT', 'FAILED'], default: 'SENT' },
    scheduledAt: { type: Date },
    sentAt: { type: Date, default: Date.now },
    retryCount: { type: Number, default: 0 },
    idempotencyKey: { type: String, trim: true },
  },
  { timestamps: true }
);

notificationSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
