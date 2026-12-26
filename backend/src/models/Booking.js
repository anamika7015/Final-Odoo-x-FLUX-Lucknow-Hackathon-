import mongoose from 'mongoose';
import { BOOKING_STATUS, PAYMENT_STATUS, PRICING_UNITS } from '../constants/index.js';

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: '' },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bookingLocationSchema = new mongoose.Schema(
  {
    address: {
      village: { type: String, default: '' },
      district: { type: String, default: '' },
      state: { type: String, default: '' },
      pincode: { type: String, default: '' },
    },
    coordinates: { type: [Number], default: undefined },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingNumber: { type: String, required: true, trim: true, uppercase: true },
    farmerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    equipmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentListing', required: true, index: true },
    equipmentUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentUnit', required: true, index: true },
    couponId: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', default: null, index: true },
    couponUsageStatus: {
      type: String,
      enum: ['NONE', 'RESERVED', 'REDEEMED', 'RELEASED'],
      default: 'NONE',
    },
    operatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    fieldId: { type: mongoose.Schema.Types.ObjectId, ref: 'FarmerField', default: null },
    equipmentLocation: { type: bookingLocationSchema, default: null },
    deliveryLocation: { type: bookingLocationSchema, default: null },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true, index: true },
    returnDueAt: { type: Date, required: true },
    actualReturnAt: { type: Date, default: null },
    holdExpiresAt: { type: Date, default: null, index: true },
    rentalUnit: { type: String, enum: Object.values(PRICING_UNITS), required: true },
    quantity: { type: Number, required: true, min: 0.5 },
    deliveryRequested: { type: Boolean, default: false },
    pricingSnapshot: {
      unitPrice: { type: Number, required: true },
      originalBaseAmount: { type: Number, default: 0 },
      offerPercent: { type: Number, default: 0 },
      offerDiscount: { type: Number, default: 0 },
      groupDiscount: { type: Number, default: 0 },
      couponCode: { type: String, default: '' },
      couponDiscount: { type: Number, default: 0 },
      totalDiscount: { type: Number, default: 0 },
      baseAmount: { type: Number, required: true },
      deliveryCharge: { type: Number, default: 0 },
      securityDeposit: { type: Number, default: 0 },
      taxRatePercent: { type: Number, default: 0 },
      taxAmount: { type: Number, default: 0 },
      totalAmount: { type: Number, required: true },
    },
    bookingStatus: {
      type: String,
      enum: Object.values(BOOKING_STATUS),
      default: BOOKING_STATUS.PENDING_PAYMENT,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
      index: true,
    },
    statusHistory: [statusHistorySchema],
    queuePosition: { type: Number, default: null },
    groupBooking: {
      isGroup: { type: Boolean, default: false },
      groupName: { type: String, default: '' },
      memberCount: { type: Number, default: 1 },
      agreedDiscountPercent: { type: Number, default: 0 },
    },
    extensionRequests: [
      {
        requestedEndDate: Date,
        reason: String,
        status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    checkoutCondition: {
      notes: { type: String, default: '' },
      photos: [{ secureUrl: String, publicId: String }],
      recordedAt: Date,
    },
    returnCondition: {
      notes: { type: String, default: '' },
      photos: [{ secureUrl: String, publicId: String }],
      recordedAt: Date,
    },
    trackingActive: { type: Boolean, default: false },
    latestLocation: {
      lat: Number,
      lng: Number,
      accuracy: Number,
      recordedAt: Date,
      deviceRecordedAt: Date,
      sharedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      sharedByRole: { type: String, enum: ['OWNER', 'OPERATOR'], default: null },
    },
    cancellationReason: { type: String, trim: true },
    notes: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

bookingSchema.index({ bookingNumber: 1 }, { unique: true });
bookingSchema.index({ equipmentUnitId: 1, startDate: 1, endDate: 1, bookingStatus: 1 });
bookingSchema.index({ equipmentId: 1, bookingStatus: 1 });
bookingSchema.index({ ownerId: 1, bookingStatus: 1, createdAt: -1 });
bookingSchema.index({ farmerId: 1, createdAt: -1 });
bookingSchema.index({ trackingActive: 1, bookingStatus: 1, 'latestLocation.recordedAt': -1 });

export const Booking = mongoose.model('Booking', bookingSchema);
