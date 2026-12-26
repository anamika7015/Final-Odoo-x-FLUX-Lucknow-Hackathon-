import mongoose from 'mongoose';
import { EQUIPMENT_STATUS, PRICING_UNITS } from '../constants/index.js';

const imageSchema = new mongoose.Schema(
  {
    secureUrl: { type: String, required: true },
    publicId: { type: String, required: true },
    isPrimary: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { _id: true }
);

const equipmentListingSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentCategory', required: true, index: true },
    equipmentCode: { type: String, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    brand: { type: String, trim: true, default: '' },
    model: { type: String, trim: true, default: '' },
    manufacturingYear: { type: Number, min: 1980, max: 2030 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    specifications: { type: Map, of: String, default: {} },
    horsepowerOrCapacity: { type: String, trim: true, default: '' },
    images: {
      type: [imageSchema],
      validate: {
        validator: (arr) => arr.length <= 4,
        message: 'A maximum of 4 equipment images is allowed',
      },
      default: [],
    },
    pricing: {
      amount: { type: Number, required: true, min: 1 },
      unit: { type: String, enum: Object.values(PRICING_UNITS), required: true },
      offerPercent: { type: Number, min: 0, max: 100, default: 0 },
      securityDeposit: { type: Number, min: 0, default: 0 },
      lateFeePerUnit: { type: Number, min: 0, default: 0 },
      deliveryCharge: { type: Number, min: 0, default: 0 },
    },
    location: {
      village: { type: String, trim: true, default: '' },
      district: { type: String, required: true, trim: true, index: true },
      state: { type: String, required: true, trim: true, index: true },
      pincode: { type: String, trim: true, default: '' },
      locationCaptured: { type: Boolean, default: false },
      geo: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [75.8577, 22.7196] },
      },
    },
    serviceAreas: [{ type: String, trim: true }],
    operatorIncluded: { type: Boolean, default: false },
    dieselIncluded: { type: Boolean, default: false },
    deliveryAvailable: { type: Boolean, default: false },
    rentalConditions: { type: String, trim: true, default: '' },
    isFeatured: { type: Boolean, default: false, index: true },
    status: {
      type: String,
      enum: Object.values(EQUIPMENT_STATUS),
      default: EQUIPMENT_STATUS.APPROVED,
      index: true,
    },
    rejectionReason: { type: String, trim: true },
    approvedAt: { type: Date },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

equipmentListingSchema.index({ name: 'text', description: 'text', brand: 'text', 'location.district': 'text' });
equipmentListingSchema.index({ status: 1, categoryId: 1, 'pricing.amount': 1 });
equipmentListingSchema.index({ status: 1, createdAt: -1 });
equipmentListingSchema.index({ 'location.geo': '2dsphere' });
equipmentListingSchema.index({ equipmentCode: 1 }, { unique: true, sparse: true });

export const EquipmentListing = mongoose.model('EquipmentListing', equipmentListingSchema);
