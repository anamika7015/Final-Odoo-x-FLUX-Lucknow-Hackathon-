import mongoose from 'mongoose';
import { UNIT_AVAILABILITY } from '../constants/index.js';

const equipmentUnitSchema = new mongoose.Schema(
  {
    listingId: { type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentListing', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assetCode: { type: String, required: true, trim: true, uppercase: true },
    serialNumber: { type: String, trim: true, default: '' },
    condition: {
      type: String,
      enum: ['EXCELLENT', 'GOOD', 'FAIR', 'NEEDS_SERVICE'],
      default: 'GOOD',
    },
    availabilityStatus: {
      type: String,
      enum: Object.values(UNIT_AVAILABILITY),
      default: UNIT_AVAILABILITY.AVAILABLE,
      index: true,
    },
    currentEngineHours: { type: Number, min: 0, default: 0 },
    serviceIntervalHours: { type: Number, min: 50, default: 250 },
    currentLocation: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [75.8577, 22.7196] },
    },
    activeBookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    reservationLockToken: { type: String, default: null, select: false },
    reservationLockUntil: { type: Date, default: null, select: false },
    lastServiceDate: { type: Date },
    nextServiceDate: { type: Date },
    lastLocationUpdatedAt: { type: Date },
  },
  { timestamps: true }
);

equipmentUnitSchema.index({ assetCode: 1 }, { unique: true });
equipmentUnitSchema.index({ currentLocation: '2dsphere' });
equipmentUnitSchema.index({ listingId: 1, availabilityStatus: 1 });

export const EquipmentUnit = mongoose.model('EquipmentUnit', equipmentUnitSchema);
