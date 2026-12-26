import mongoose from 'mongoose';

const operatorAssignmentSchema = new mongoose.Schema(
  {
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    operatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    equipmentUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentUnit', required: true },
    startDate: { type: Date },
    endDate: { type: Date },
    status: {
      type: String,
      enum: ['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
      default: 'ASSIGNED',
      index: true,
    },
    assignedAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

operatorAssignmentSchema.index({ bookingId: 1, operatorId: 1 });

export const OperatorAssignment = mongoose.model('OperatorAssignment', operatorAssignmentSchema);
