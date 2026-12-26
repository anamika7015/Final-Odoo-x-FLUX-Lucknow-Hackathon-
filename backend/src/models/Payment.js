import mongoose from 'mongoose';
import { PAYMENT_STATUS } from '../constants/index.js';

const paymentSchema = new mongoose.Schema(
  {
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    farmerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['RAZORPAY', 'MANUAL_DEMO'], default: 'RAZORPAY' },
    razorpayOrderId: { type: String, trim: true },
    razorpayPaymentId: { type: String, trim: true },
    razorpaySignature: { type: String, trim: true, select: false },
    amount: { type: Number, required: true, min: 0 },
    platformCommission: { type: Number, min: 0, default: 0 },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
      index: true,
    },
    paidAt: { type: Date },
    receiptNumber: { type: String, trim: true },
    idempotencyKey: { type: String, trim: true },
    refundDetails: {
      refundId: String,
      amount: Number,
      reason: String,
      status: String,
      refundedAt: Date,
    },
    payoutStatus: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'SETTLED'],
      default: 'PENDING',
    },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

paymentSchema.index({ razorpayOrderId: 1 }, { sparse: true });
paymentSchema.index({ razorpayPaymentId: 1 }, { unique: true, sparse: true });
paymentSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

export const Payment = mongoose.model('Payment', paymentSchema);
