import { env } from '../config/env.js';
import { ACTIVE_HOLD_STATUSES, BOOKING_STATUS, UNIT_AVAILABILITY } from '../constants/index.js';
import { Booking, EquipmentUnit } from '../models/index.js';
import { randomUUID } from 'node:crypto';

export function calculateBookingPricing({ listing, quantity, deliveryRequested = false, groupDiscountPercent = 0 }) {
  const unitPrice = Number(listing.pricing.amount);
  const rawBase = unitPrice * Number(quantity);
  const discount = groupDiscountPercent > 0 ? Math.round((rawBase * groupDiscountPercent) / 100) : 0;
  const baseAmount = Math.max(0, Math.round(rawBase - discount));
  const deliveryCharge =
    deliveryRequested && listing.deliveryAvailable ? Number(listing.pricing.deliveryCharge || 0) : 0;
  const securityDeposit = Number(listing.pricing.securityDeposit || 0);
  const taxRatePercent = Number(env.gstRatePercent || 0);
  const taxAmount = taxRatePercent > 0 ? Math.round((baseAmount * taxRatePercent) / 100) : 0;
  const totalAmount = Math.round(baseAmount + deliveryCharge + securityDeposit + taxAmount);

  return {
    unitPrice,
    baseAmount,
    deliveryCharge,
    securityDeposit,
    taxRatePercent,
    taxAmount,
    totalAmount,
  };
}

export function isBookingOverlap(aStart, aEnd, bStart, bEnd) {
  return new Date(aStart) < new Date(bEnd) && new Date(aEnd) > new Date(bStart);
}

export async function findAvailableUnit({ listingId, startDate, endDate }) {
  const units = await EquipmentUnit.find({
    listingId,
    availabilityStatus: {
      $nin: [
        UNIT_AVAILABILITY.MAINTENANCE,
        UNIT_AVAILABILITY.BREAKDOWN,
        UNIT_AVAILABILITY.RETIRED,
      ],
    },
  }).sort({ createdAt: 1 });

  if (!units.length) return null;

  const now = new Date();
  for (const unit of units) {
    const lockToken = randomUUID();
    const lockedUnit = await EquipmentUnit.findOneAndUpdate(
      {
        _id: unit._id,
        $or: [
          { reservationLockUntil: null },
          { reservationLockUntil: { $lte: now } },
          { reservationLockUntil: { $exists: false } },
        ],
      },
      {
        $set: {
          reservationLockToken: lockToken,
          reservationLockUntil: new Date(now.getTime() + 30_000),
        },
      },
      { new: true }
    ).lean();

    if (!lockedUnit) continue;

    const conflicting = await Booking.exists({
      equipmentUnitId: unit._id,
      bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
      $or: [
        { bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } },
        { holdExpiresAt: { $gt: now } },
      ],
      startDate: { $lt: new Date(endDate) },
      endDate: { $gt: new Date(startDate) },
    });

    if (!conflicting) return { ...unit.toObject(), reservationLockToken: lockToken };

    await releaseUnitReservationLock(unit._id, lockToken);
  }
  return null;
}

export async function releaseUnitReservationLock(unitId, lockToken) {
  await EquipmentUnit.updateOne(
    { _id: unitId, reservationLockToken: lockToken },
    { $unset: { reservationLockToken: 1, reservationLockUntil: 1 } }
  );
}

export async function countAvailableUnits({ listingId, startDate, endDate }) {
  const units = await EquipmentUnit.find({
    listingId,
    availabilityStatus: {
      $nin: [
        UNIT_AVAILABILITY.MAINTENANCE,
        UNIT_AVAILABILITY.BREAKDOWN,
        UNIT_AVAILABILITY.RETIRED,
      ],
    },
  }).select('_id').lean();
  if (!units.length) return 0;
  const occupied = await Booking.distinct('equipmentUnitId', {
    equipmentUnitId: { $in: units.map((unit) => unit._id) },
    bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
    $or: [
      { bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } },
      { holdExpiresAt: { $gt: new Date() } },
    ],
    startDate: { $lt: new Date(endDate) },
    endDate: { $gt: new Date(startDate) },
  });
  return units.length - occupied.length;
}

export function calculateBillableQuantity({ rentalUnit, startDate, endDate, requestedQuantity }) {
  if (rentalUnit === 'ACRE') return Number(requestedQuantity);
  const durationMs = new Date(endDate).getTime() - new Date(startDate).getTime();
  const unitMs = rentalUnit === 'DAY' ? 24 * 60 * 60 * 1000 : 60 * 60 * 1000;
  return Math.ceil(durationMs / unitMs);
}

export function calculateDepositSettlement({ depositAmount, returnDueAt, actualReturnAt, rentalUnit, lateFeePerUnit = 0, damageDeduction = 0 }) {
  const due = new Date(returnDueAt);
  const returned = new Date(actualReturnAt);
  let lateDurationHours = 0;
  let lateFee = 0;

  if (returned > due) {
    lateDurationHours = Number(((returned - due) / (1000 * 60 * 60)).toFixed(2));
    if (lateFeePerUnit > 0) {
      if (rentalUnit === 'DAY') {
        const lateDays = Math.ceil(lateDurationHours / 24);
        lateFee = Math.round(lateDays * lateFeePerUnit);
      } else {
        const lateHours = Math.ceil(lateDurationHours);
        lateFee = Math.round(lateHours * lateFeePerUnit);
      }
    }
  }

  const safeDamage = Math.max(0, Number(damageDeduction || 0));
  const totalDeduction = Math.min(Number(depositAmount), Math.round(lateFee + safeDamage));
  const refundableAmount = Math.max(0, Math.round(Number(depositAmount) - totalDeduction));

  return {
    lateDurationHours,
    lateFee,
    damageDeduction: safeDamage,
    refundableAmount,
  };
}
