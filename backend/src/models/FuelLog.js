import mongoose from 'mongoose';

const fuelLogSchema = new mongoose.Schema(
  {
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null, index: true },
    equipmentUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentUnit', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    operatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    litres: { type: Number, required: true, min: 0.1 },
    pricePerLitre: { type: Number, required: true, min: 1 },
    totalAmount: { type: Number, required: true, min: 0.1 },
    date: { type: Date, default: Date.now, index: true },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export const FuelLog = mongoose.model('FuelLog', fuelLogSchema);
