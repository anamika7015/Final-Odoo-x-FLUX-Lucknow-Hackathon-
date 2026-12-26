import mongoose from 'mongoose';

const maintenanceRecordSchema = new mongoose.Schema(
  {
    equipmentUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentUnit', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    maintenanceType: {
      type: String,
      enum: ['SCHEDULED', 'ENGINE_HOUR', 'BREAKDOWN', 'REPAIR', 'INSPECTION'],
      required: true,
    },
    description: { type: String, required: true, trim: true },
    cost: { type: Number, min: 0, default: 0 },
    serviceDate: { type: Date, required: true, default: Date.now },
    nextServiceDueDate: { type: Date },
    maintenanceStartAt: { type: Date, default: null },
    maintenanceEndAt: { type: Date, default: null },
    engineHours: { type: Number, min: 0, default: 0 },
    mechanicName: { type: String, trim: true, default: '' },
    mechanicPhone: { type: String, trim: true, default: '' },
    downtimeHours: { type: Number, min: 0, default: 0 },
    sparePartsUsed: [{ name: String, quantity: Number, unitCost: Number }],
    affectedBookingIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Booking' }],
    status: {
      type: String,
      enum: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
      default: 'SCHEDULED',
      index: true,
    },
  },
  { timestamps: true }
);

export const MaintenanceRecord = mongoose.model('MaintenanceRecord', maintenanceRecordSchema);
