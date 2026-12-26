import mongoose from 'mongoose';

const ticketMessageAttachmentSchema = new mongoose.Schema(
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

const ticketMessageSchema = new mongoose.Schema(
  {
    ticketId: { type: mongoose.Schema.Types.ObjectId, ref: 'SupportTicket', required: true, index: true },
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: { type: String, required: true },
    message: { type: String, required: true, trim: true, maxlength: 5000 },
    attachments: { type: [ticketMessageAttachmentSchema], default: [] },
    isInternalNote: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ticketMessageSchema.index({ ticketId: 1, createdAt: 1 });

export const TicketMessage = mongoose.model('TicketMessage', ticketMessageSchema);
