import mongoose from 'mongoose';

const jobLogSchema = new mongoose.Schema(
  {
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    operatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    equipmentUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentUnit', required: true },
    startedAt: { type: Date },
    endedAt: { type: Date },
    startMeterReading: { type: Number, min: 0, default: 0 },
    endMeterReading: { type: Number, min: 0, default: 0 },
    areaCovered: { type: Number, min: 0, default: 0 },
    completionImages: [
      {
        secureUrl: { type: String, required: true },
        publicId: { type: String, required: true },
      },
    ],
    farmerConfirmation: { type: Boolean, default: false },
    farmerConfirmedAt: { type: Date },
    notes: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'CONFIRMED'],
      default: 'NOT_STARTED',
    },
  },
  { timestamps: true }
);

export const JobLog = mongoose.model('JobLog', jobLogSchema);
