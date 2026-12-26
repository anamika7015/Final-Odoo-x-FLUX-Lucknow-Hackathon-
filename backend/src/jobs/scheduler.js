import cron from 'node-cron';
import { env } from '../config/env.js';
import { BOOKING_STATUS, NOTIFICATION_TYPES, UNIT_AVAILABILITY } from '../constants/index.js';
import { Booking, Coupon, EquipmentUnit, MaintenanceRecord } from '../models/index.js';
import { releaseCouponReservation } from '../services/coupon.service.js';
import { broadcastAvailabilityUpdate } from '../services/realtime.service.js';
import { createNotification, HINDI_TEMPLATES } from '../services/notification.service.js';

export async function expireUnpaidBookingHolds() {
  const now = new Date();
  const expired = await Booking.find({
    bookingStatus: BOOKING_STATUS.PENDING_PAYMENT,
    holdExpiresAt: { $lte: now },
  }).select('_id equipmentId ownerId equipmentUnitId bookingNumber farmerId couponId couponUsageStatus');

  for (const booking of expired) {
    booking.bookingStatus = BOOKING_STATUS.EXPIRED;
    booking.statusHistory.push({ status: BOOKING_STATUS.EXPIRED, note: 'Payment hold expired automatically' });
    await booking.save();
    await releaseCouponReservation(booking);
    broadcastAvailabilityUpdate({ equipmentId: booking.equipmentId, ownerId: booking.ownerId, bookingStatus: booking.bookingStatus });

    await EquipmentUnit.updateOne(
      { _id: booking.equipmentUnitId, activeBookingId: booking._id },
      { $set: { availabilityStatus: UNIT_AVAILABILITY.AVAILABLE, activeBookingId: null } }
    );
  }
  return expired.length;
}

export async function expireCoupons() {
  const result = await Coupon.updateMany(
    { status: 'ACTIVE', expiresAt: { $lte: new Date() } },
    { $set: { status: 'EXPIRED' } }
  );
  return result.modifiedCount;
}

export async function completeExpiredMaintenance() {
  const now = new Date();
  const records = await MaintenanceRecord.find({
    status: { $in: ['SCHEDULED', 'IN_PROGRESS'] },
    maintenanceEndAt: { $lte: now },
  }).select('_id equipmentUnitId ownerId').lean();
  for (const record of records) {
    const updated = await MaintenanceRecord.updateOne(
      { _id: record._id, status: { $in: ['SCHEDULED', 'IN_PROGRESS'] } },
      { $set: { status: 'COMPLETED' } }
    );
    if (!updated.modifiedCount) continue;
    const otherMaintenance = await MaintenanceRecord.exists({
      equipmentUnitId: record.equipmentUnitId,
      status: { $in: ['SCHEDULED', 'IN_PROGRESS'] },
      maintenanceEndAt: { $gt: now },
    });
    if (!otherMaintenance) {
      const unit = await EquipmentUnit.findOneAndUpdate(
        {
          _id: record.equipmentUnitId,
          availabilityStatus: { $in: [UNIT_AVAILABILITY.MAINTENANCE, UNIT_AVAILABILITY.BREAKDOWN] },
        },
        { $set: { availabilityStatus: UNIT_AVAILABILITY.AVAILABLE } },
        { new: true }
      ).select('listingId').lean();
      if (unit) broadcastAvailabilityUpdate({ equipmentId: unit.listingId, ownerId: record.ownerId });
    }
  }
  return records.length;
}

const indiaDateKey = (date) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(date);

export function returnReminderIdempotencyKey(bookingId, date) {
  return `return-daily-${bookingId}-${indiaDateKey(date)}`;
}

const formatIndiaDateTime = (date) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
  timeStyle: 'short',
}).format(date);

export async function processReturnRemindersAndOverdue(now = new Date()) {
  const activeBookings = await Booking.find({
    bookingStatus: {
      $in: [
        BOOKING_STATUS.CONFIRMED,
        BOOKING_STATUS.READY,
        BOOKING_STATUS.ON_THE_WAY,
        BOOKING_STATUS.IN_PROGRESS,
        BOOKING_STATUS.RETURN_PENDING,
        BOOKING_STATUS.OVERDUE,
      ],
    },
  }).populate('equipmentId', 'name');

  for (const booking of activeBookings) {
    if (new Date(booking.startDate) > now) continue;
    const due = new Date(booking.returnDueAt || booking.endDate);
    const remainingMs = due - now;
    const equipName = booking.equipmentId?.name || 'Equipment';
    const rentalInProgress = [
      BOOKING_STATUS.ON_THE_WAY,
      BOOKING_STATUS.IN_PROGRESS,
      BOOKING_STATUS.RETURN_PENDING,
      BOOKING_STATUS.OVERDUE,
    ].includes(booking.bookingStatus);
    if (remainingMs <= 0 && !rentalInProgress) continue;

    await createNotification({
      userId: booking.farmerId,
      title: remainingMs > 0 ? `Return Reminder: ${equipName}` : `Overdue Return Reminder: ${equipName}`,
      message: remainingMs > 0
        ? `Reminder: your ${equipName} rental (${booking.bookingNumber}) is due ${formatIndiaDateTime(due)}. Please return it on time.`
        : `Your ${equipName} rental (${booking.bookingNumber}) is overdue. Please return it as soon as possible.`,
      messageHi: remainingMs > 0 ? HINDI_TEMPLATES.RETURN_REMINDER : HINDI_TEMPLATES.OVERDUE_ALERT,
      type: NOTIFICATION_TYPES.RETURN_REMINDER,
      relatedBookingId: booking._id,
      idempotencyKey: returnReminderIdempotencyKey(booking._id, now),
    });

    // Mark overdue if past due time
    if (remainingMs <= 0) {
      if (booking.bookingStatus !== BOOKING_STATUS.OVERDUE) {
        booking.bookingStatus = BOOKING_STATUS.OVERDUE;
        booking.statusHistory.push({ status: BOOKING_STATUS.OVERDUE, note: 'Marked overdue automatically past due time' });
        await booking.save();
        broadcastAvailabilityUpdate({ equipmentId: booking.equipmentId, ownerId: booking.ownerId, bookingStatus: booking.bookingStatus });
      }

      await Promise.all([
        createNotification({
          userId: booking.farmerId,
          title: `Overdue Rental: ${equipName}`,
          message: `Rental ${booking.bookingNumber} is overdue. Please return it immediately to avoid late fees.`,
          messageHi: HINDI_TEMPLATES.OVERDUE_ALERT,
          type: NOTIFICATION_TYPES.OVERDUE_ALERT,
          relatedBookingId: booking._id,
          idempotencyKey: `overdue-farmer-${booking._id}`,
        }),
        createNotification({
          userId: booking.ownerId,
          title: `Equipment Overdue: ${equipName}`,
          message: `Booking ${booking.bookingNumber} has passed its return due time.`,
          type: NOTIFICATION_TYPES.OVERDUE_ALERT,
          relatedBookingId: booking._id,
          idempotencyKey: `overdue-owner-${booking._id}`,
        }),
      ]);
    }
  }
}

let activeSchedulerRun = null;

function runScheduledJobs() {
  if (activeSchedulerRun) return activeSchedulerRun;
  activeSchedulerRun = (async () => {
    try {
      await expireUnpaidBookingHolds();
      await expireCoupons();
      await completeExpiredMaintenance();
      await processReturnRemindersAndOverdue();
    } catch (err) {
      console.warn('[Cron] Scheduler run error:', err.message);
    } finally {
      activeSchedulerRun = null;
    }
  })();
  return activeSchedulerRun;
}

export function startScheduler() {
  if (!env.enableCron) return;
  void runScheduledJobs();
  cron.schedule('*/5 * * * *', runScheduledJobs, { timezone: 'Asia/Kolkata' });
  console.log('[Cron] Booking hold expiry, maintenance, and daily return reminders started (every 5 min)');
}
