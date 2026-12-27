import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES } from '../constants/index.js';

const expenseSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    equipmentUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'EquipmentUnit', default: null, index: true },
    operatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    hoursWorked: { type: Number, min: 0, default: 0 },
    hourlyRate: { type: Number, min: 0, default: 0 },
    category: { type: String, enum: Object.values(EXPENSE_CATEGORIES), required: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    description: { type: String, required: true, trim: true },
    date: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

export const Expense = mongoose.model('Expense', expenseSchema);
