import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], required: true },
    coordinates: { type: [Number], required: true },
  },
  { _id: false }
);

const farmerProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    village: { type: String, trim: true, default: '' },
    district: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    pincode: { type: String, trim: true },
    location: { type: locationSchema, default: undefined },
    currentLocation: {
      geo: { type: locationSchema, default: undefined },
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
    totalLandAreaAcres: { type: Number, min: 0, default: 0 },
    preferredCrops: [{ type: String, trim: true }],
    farmDetails: { type: String, trim: true, maxlength: 1000 },
    preferredLanguage: { type: String, enum: ['en', 'hi'], default: 'en' },
  },
  { timestamps: true }
);

farmerProfileSchema.index({ userId: 1 }, { unique: true });
farmerProfileSchema.index({ district: 1, state: 1 });
farmerProfileSchema.index({ location: '2dsphere' });

export const FarmerProfile = mongoose.model('FarmerProfile', farmerProfileSchema);
