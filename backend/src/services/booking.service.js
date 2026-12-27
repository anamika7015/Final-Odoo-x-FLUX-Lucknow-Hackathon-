import { env } from '../config/env.js';
import { ACTIVE_HOLD_STATUSES, BOOKING_STATUS, UNIT_AVAILABILITY } from '../constants/index.js';
import { Booking, EquipmentUnit, MaintenanceRecord } from '../models/index.js';
import { randomUUID } from 'node:crypto';

export function calculateBookingPricing({
  listing,
  quantity,
  deliveryRequested = false,
  groupDiscountPercent = 0,
  coupon = null,
}) {
  const unitPrice = Number(listing.pricing.amount);
  const originalBaseAmount = Math.round(unitPrice * Number(quantity));
  const offerPercent = Math.min(100, Math.max(0, Number(listing.pricing.offerPercent || 0)));
  const offerDiscount = Math.round((originalBaseAmount * offerPercent) / 100);
  const afterOffer = Math.max(0, originalBaseAmount - offerDiscount);
  const groupDiscount = groupDiscountPercent > 0 ? Math.round((afterOffer * groupDiscountPercent) / 100) : 0;
  const afterGroupDiscount = Math.max(0, afterOffer - groupDiscount);
  const couponDiscountBeforeCap = coupon
    ? Math.round((afterGroupDiscount * Number(coupon.discountPercent)) / 100)
    : 0;
  const couponDiscount = coupon
    ? Math.min(couponDiscountBeforeCap, coupon.maxDiscount == null ? couponDiscountBeforeCap : Number(coupon.maxDiscount))
    : 0;
  const baseAmount = Math.max(0, afterGroupDiscount - couponDiscount);
  const totalDiscount = offerDiscount + groupDiscount + couponDiscount;
  const deliveryCharge =
    deliveryRequested && listing.deliveryAvailable ? Number(listing.pricing.deliveryCharge || 0) : 0;
  const securityDeposit = Number(listing.pricing.securityDeposit || 0);
  const taxRatePercent = Number(env.gstRatePercent || 0);
  const taxAmount = taxRatePercent > 0 ? Math.round((baseAmount * taxRatePercent) / 100) : 0;
  const totalAmount = Math.round(baseAmount + deliveryCharge + securityDeposit + taxAmount);

  return {
    unitPrice,
    originalBaseAmount,
    offerPercent,
    offerDiscount,
    groupDiscount,
    couponCode: coupon?.code || '',
    couponDiscount,
    totalDiscount,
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
  const travelBufferMs = env.scheduleTravelBufferMinutes * 60_000;
  const units = await EquipmentUnit.find({
    listingId,
    availabilityStatus: { $ne: UNIT_AVAILABILITY.RETIRED },
  }).sort({ createdAt: 1 });

  if (!units.length) return null;

  const now = new Date();
  const maintenanceRecords = await MaintenanceRecord.find({
    equipmentUnitId: { $in: units.map((unit) => unit._id) },
    status: { $ne: 'CANCELLED' },
  }).select('equipmentUnitId serviceDate maintenanceStartAt maintenanceEndAt downtimeHours status').lean();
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

    const maintenanceConflict = maintenanceBlocksUnit(unit, maintenanceRecords, startDate, endDate);
    if (maintenanceConflict) {
      await releaseUnitReservationLock(unit._id, lockToken);
      continue;
    }

    const conflicting = await Booking.exists({
      equipmentUnitId: unit._id,
      bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
      $or: [
        { bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } },
        { holdExpiresAt: { $gt: now } },
      ],
      startDate: { $lt: new Date(new Date(endDate).getTime() + travelBufferMs) },
      endDate: { $gt: new Date(new Date(startDate).getTime() - travelBufferMs) },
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
  const travelBufferMs = env.scheduleTravelBufferMinutes * 60_000;
  const units = await EquipmentUnit.find({
    listingId,
    availabilityStatus: { $ne: UNIT_AVAILABILITY.RETIRED },
  }).select('_id').lean();
  if (!units.length) return 0;
  const unitIds = units.map((unit) => unit._id);
  const [occupied, maintenanceRecords] = await Promise.all([
    Booking.distinct('equipmentUnitId', {
      equipmentUnitId: { $in: unitIds },
      bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
      $or: [
        { bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } },
        { holdExpiresAt: { $gt: new Date() } },
      ],
      startDate: { $lt: new Date(new Date(endDate).getTime() + travelBufferMs) },
      endDate: { $gt: new Date(new Date(startDate).getTime() - travelBufferMs) },
    }),
    MaintenanceRecord.find({
      equipmentUnitId: { $in: unitIds },
      status: { $ne: 'CANCELLED' },
    }).select('equipmentUnitId serviceDate maintenanceStartAt maintenanceEndAt downtimeHours status').lean(),
  ]);
  const occupiedIds = new Set(occupied.map(String));
  const maintenanceBlockedIds = new Set(
    units
      .filter((unit) => maintenanceBlocksUnit(unit, maintenanceRecords, startDate, endDate))
      .map((unit) => String(unit._id))
  );
  return units.filter((unit) =>
    !occupiedIds.has(String(unit._id)) && !maintenanceBlockedIds.has(String(unit._id))
  ).length;
}

export function getMaintenanceInterval(record) {
  const start = new Date(record.maintenanceStartAt || record.serviceDate);
  const fallbackDuration = record.status === 'IN_PROGRESS' ? Infinity : 24 * 60 * 60 * 1000;
  const duration = Number(record.downtimeHours) > 0 ? Number(record.downtimeHours) * 60 * 60 * 1000 : fallbackDuration;
  const end = record.maintenanceEndAt
    ? new Date(record.maintenanceEndAt)
    : Number.isFinite(duration)
      ? new Date(start.getTime() + duration)
      : null;
  return { start, end };
}

function isMaintenanceOverlap(record, startDate, endDate) {
  const interval = getMaintenanceInterval(record);
  return interval.start < new Date(endDate) && (!interval.end || interval.end > new Date(startDate));
}

function maintenanceBlocksUnit(unit, records, startDate, endDate) {
  const relevant = records.filter((record) => String(record.equipmentUnitId) === String(unit._id));
  if (relevant.some((record) => isMaintenanceOverlap(record, startDate, endDate))) return true;
  return [UNIT_AVAILABILITY.MAINTENANCE, UNIT_AVAILABILITY.BREAKDOWN].includes(unit.availabilityStatus) && !relevant.length;
}

export function findNextAvailableDate({ units, bookings = [], maintenanceRecords = [], now = new Date(), durationMs = 60 * 60 * 1000 }) {
  const nowMs = now.getTime();
  let earliest = null;
  for (const unit of units) {
    if (unit.availabilityStatus === UNIT_AVAILABILITY.RETIRED) continue;
    const unitId = String(unit._id);
    const relatedMaintenance = maintenanceRecords.filter((record) => String(record.equipmentUnitId) === unitId);
    if (
      [UNIT_AVAILABILITY.BREAKDOWN, UNIT_AVAILABILITY.MAINTENANCE].includes(unit.availabilityStatus) &&
      !relatedMaintenance.length
    ) continue;
    const intervals = [
      ...bookings
        .filter((booking) => String(booking.equipmentUnitId) === unitId)
        .map((booking) => ({ start: new Date(booking.startDate), end: new Date(booking.endDate) })),
      ...relatedMaintenance.map(getMaintenanceInterval),
    ].sort((a, b) => a.start - b.start);
    let candidate = nowMs;
    let blockedIndefinitely = false;
    for (const interval of intervals) {
      const endMs = interval.end ? interval.end.getTime() : Infinity;
      if (interval.start.getTime() >= candidate + durationMs) break;
      if (endMs > candidate) {
        if (!Number.isFinite(endMs)) {
          blockedIndefinitely = true;
          break;
        }
        candidate = endMs;
      }
    }
    if (blockedIndefinitely) continue;
    if (earliest === null || candidate < earliest) earliest = candidate;
  }
  return earliest === null ? null : new Date(earliest);
}

export function calculateBillableQuantity({ rentalUnit, startDate, endDate, requestedQuantity }) {
  if (rentalUnit === 'ACRE') return Number(requestedQuantity);
  const durationMs = new Date(endDate).getTime() - new Date(startDate).getTime();
  const unitMs = rentalUnit === 'WEEK'
    ? 7 * 24 * 60 * 60 * 1000
    : rentalUnit === 'DAY'
      ? 24 * 60 * 60 * 1000
      : 60 * 60 * 1000;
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
      if (rentalUnit === 'DAY' || rentalUnit === 'WEEK') {
        const lateUnitDays = rentalUnit === 'WEEK' ? 7 : 1;
        const lateUnits = Math.ceil(lateDurationHours / (24 * lateUnitDays));
        lateFee = Math.round(lateUnits * lateFeePerUnit);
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
