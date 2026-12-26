import mongoose from 'mongoose';

const couponSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    discountPercent: { type: Number, required: true, min: 1, max: 100 },
    validFrom: { type: Date, required: true },
    expiresAt: { type: Date, required: true, index: true },
    minBookingAmount: { type: Number, min: 0, default: 0 },
    maxDiscount: { type: Number, min: 0, default: null },
    usageLimit: { type: Number, min: 1, default: null },
    usageCount: { type: Number, min: 0, default: 0 },
    equipmentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentListing' }],
    categoryIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentCategory' }],
    status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'EXPIRED'], default: 'ACTIVE', index: true },
  },
  { timestamps: true }
);

couponSchema.index({ code: 1 }, { unique: true });
couponSchema.index({ ownerId: 1, status: 1, validFrom: 1, expiresAt: 1 });

export const Coupon = mongoose.model('Coupon', couponSchema);
