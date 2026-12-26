import mongoose from 'mongoose';
import { BUSINESS_TYPES, VERIFICATION_STATUS } from '../constants/index.js';

const privateDocSchema = new mongoose.Schema(
  {
    secureUrl: { type: String, required: true },
    publicId: { type: String, required: true },
    docType: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ownerProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    alternatePhone: { type: String, trim: true },
    businessDetails: {
      businessName: { type: String, trim: true },
      legalBusinessName: { type: String, trim: true },
      businessType: { type: String, enum: BUSINESS_TYPES, default: 'Individual' },
      description: { type: String, trim: true, maxlength: 1500 },
      category: { type: String, trim: true },
      phone: { type: String, trim: true },
      email: { type: String, trim: true, lowercase: true },
      shopPhoto: {
        secureUrl: { type: String, default: '' },
        publicId: { type: String, default: '' },
      },
      logo: {
        secureUrl: { type: String, default: '' },
        publicId: { type: String, default: '' },
      },
    },
    address: {
      street: { type: String, trim: true },
      village: { type: String, trim: true },
      district: { type: String, trim: true },
      state: { type: String, trim: true },
      pincode: { type: String, trim: true },
      googleMapsLink: { type: String, trim: true },
      location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [75.8577, 22.7196] }, // [lng, lat] Indore default
      },
      locationCaptured: { type: Boolean, default: false },
      serviceRadiusKm: { type: Number, min: 1, max: 500, default: 25 },
    },
    currentLocation: {
      geo: {
        type: { type: String, enum: ['Point'] },
        coordinates: { type: [Number] },
      },
      accuracy: { type: Number, min: 0 },
      capturedAt: { type: Date },
      address: {
        formatted: { type: String, trim: true, maxlength: 500 },
        village: { type: String, trim: true },
        district: { type: String, trim: true },
        state: { type: String, trim: true },
        pincode: { type: String, trim: true },
      },
    },
    taxDetails: {
      gstRegistered: { type: Boolean, default: false },
      gstin: { type: String, trim: true, uppercase: true, select: false },
      pan: { type: String, trim: true, uppercase: true, select: false },
    },
    documents: {
      gstCertificate: { type: privateDocSchema, select: false },
      businessRegistration: { type: privateDocSchema, select: false },
      optionalDoc: { type: privateDocSchema, select: false },
    },
    encryptedPayoutDetails: {
      accountHolderName: { type: String, trim: true },
      bankName: { type: String, trim: true },
      accountNumberEncrypted: { type: String, select: false },
      accountNumberMasked: { type: String, trim: true },
      ifscCode: { type: String, trim: true, uppercase: true },
      upiId: { type: String, trim: true },
      preferredMethod: { type: String, enum: ['BANK', 'UPI'], default: 'BANK' },
    },
    serviceAreas: [{ type: String, trim: true }],
    termsAccepted: { type: Boolean, default: false },
    onboardingStep: { type: Number, min: 1, max: 6, default: 1 },
    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.DRAFT,
      index: true,
    },
    rejectionReason: { type: String, trim: true },
    verifiedAt: { type: Date },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    submittedAt: { type: Date },
  },
  { timestamps: true }
);

ownerProfileSchema.index({ userId: 1 }, { unique: true });
ownerProfileSchema.index({ 'address.location': '2dsphere' });
ownerProfileSchema.index({ 'address.district': 1, 'address.state': 1 });

export const OwnerProfile = mongoose.model('OwnerProfile', ownerProfileSchema);
