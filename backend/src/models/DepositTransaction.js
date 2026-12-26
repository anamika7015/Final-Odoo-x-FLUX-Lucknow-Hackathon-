import mongoose from 'mongoose';

const depositTransactionSchema = new mongoose.Schema(
  {
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    farmerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    depositAmount: { type: Number, required: true, min: 0 },
    lateFee: { type: Number, default: 0, min: 0 },
    lateDurationHours: { type: Number, default: 0, min: 0 },
    damageDeduction: { type: Number, default: 0, min: 0 },
    damageReason: { type: String, trim: true, default: '' },
    refundableAmount: { type: Number, required: true, min: 0 },
    returnNotes: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['HELD', 'SETTLED', 'REFUND_PENDING', 'REFUNDED', 'FORFEITED'],
      default: 'HELD',
      index: true,
    },
    settledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    settledAt: { type: Date },
  },
  { timestamps: true }
);

depositTransactionSchema.index({ bookingId: 1 }, { unique: true });

export const DepositTransaction = mongoose.model('DepositTransaction', depositTransactionSchema);
