import mongoose from 'mongoose';
import { ROLES } from '../constants/index.js';

const attachmentSchema = new mongoose.Schema(
  {
    secureUrl: { type: String, required: true },
    publicId: { type: String, required: true },
    fileName: { type: String, required: true, trim: true, maxlength: 255 },
    mimeType: { type: String, required: true },
    resourceType: { type: String, enum: ['image', 'raw'], required: true },
    size: { type: Number, min: 0 },
  },
  { _id: false }
);

const supportTicketSchema = new mongoose.Schema(
  {
    ticketId: { type: String, required: true, unique: true, trim: true, uppercase: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userRole: { type: String, enum: [ROLES.FARMER, ROLES.OWNER], required: true },
    subject: { type: String, required: true, trim: true, minlength: 5, maxlength: 160 },
    category: {
      type: String,
      enum: ['FRAUD', 'SECURITY', 'PAYMENT', 'BOOKING', 'EQUIPMENT', 'ACCOUNT', 'TECHNICAL', 'OTHER'],
      required: true,
      index: true,
    },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'], default: 'MEDIUM', index: true },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 5000 },
    relatedBookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    relatedPaymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    attachments: { type: [attachmentSchema], default: [] },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_USER', 'RESOLVED', 'CLOSED'],
      default: 'OPEN',
      index: true,
    },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

supportTicketSchema.index({ userId: 1, createdAt: -1 });
supportTicketSchema.index({ status: 1, priority: 1, updatedAt: -1 });

export const SupportTicket = mongoose.model('SupportTicket', supportTicketSchema);
