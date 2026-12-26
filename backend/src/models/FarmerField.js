import mongoose from 'mongoose';

const farmerFieldSchema = new mongoose.Schema(
  {
    farmerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fieldName: { type: String, required: true, trim: true },
    village: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    areaAcres: { type: Number, required: true, min: 0.1 },
    cropType: { type: String, trim: true, default: '' },
    coordinates: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [75.8577, 22.7196] },
    },
    coordinatesCaptured: { type: Boolean, default: false },
    notes: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

farmerFieldSchema.index({ coordinates: '2dsphere' });

export const FarmerField = mongoose.model('FarmerField', farmerFieldSchema);
