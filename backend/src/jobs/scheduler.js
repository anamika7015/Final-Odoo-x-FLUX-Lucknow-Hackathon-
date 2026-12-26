import cron from 'node-cron';
import { env } from '../config/env.js';
import { BOOKING_STATUS, NOTIFICATION_TYPES, UNIT_AVAILABILITY } from '../constants/index.js';
import { Booking, EquipmentUnit } from '../models/index.js';
import { createNotification, HINDI_TEMPLATES } from '../services/notification.service.js';

export async function expireUnpaidBookingHolds() {
  const now = new Date();
  const expired = await Booking.find({
    bookingStatus: BOOKING_STATUS.PENDING_PAYMENT,
    holdExpiresAt: { $lte: now },
  }).select('_id equipmentUnitId bookingNumber farmerId');

  for (const booking of expired) {
    booking.bookingStatus = BOOKING_STATUS.EXPIRED;
    booking.statusHistory.push({ status: BOOKING_STATUS.EXPIRED, note: 'Payment hold expired automatically' });
    await booking.save();

    await EquipmentUnit.updateOne(
      { _id: booking.equipmentUnitId, activeBookingId: booking._id },
      { $set: { availabilityStatus: UNIT_AVAILABILITY.AVAILABLE, activeBookingId: null } }
    );
  }
  return expired.length;
}

export async function processReturnRemindersAndOverdue() {
  const now = new Date();
  const activeBookings = await Booking.find({
    bookingStatus: {
      $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.IN_PROGRESS, BOOKING_STATUS.RETURN_PENDING, BOOKING_STATUS.OVERDUE],
    },
  }).populate('equipmentId', 'name');

  for (const booking of activeBookings) {
    const due = new Date(booking.returnDueAt);
    const start = new Date(booking.startDate);
    const totalDurationHours = (due - start) / (1000 * 60 * 60);
    const remainingMs = due - now;
    const remainingMinutes = remainingMs / (1000 * 60);
    const remainingHours = remainingMs / (1000 * 60 * 60);
    const equipName = booking.equipmentId?.name || 'Equipment';

    // 24h reminder (only if rental duration >= 24h)
    if (totalDurationHours >= 24 && remainingHours <= 24 && remainingHours > 1) {
      await createNotification({
        userId: booking.farmerId,
        title: `Return Reminder: ${equipName}`,
        message: `Your rental (${booking.bookingNumber}) for ${equipName} is due within 24 hours.`,
        messageHi: HINDI_TEMPLATES.RETURN_REMINDER,
        type: NOTIFICATION_TYPES.RETURN_REMINDER,
        relatedBookingId: booking._id,
        idempotencyKey: `rem-24h-${booking._id}`,
        alsoEmail: true,
      });
    }

    // 1h reminder (multi-day or >= 2h rentals)
    if (totalDurationHours >= 2 && remainingMinutes <= 60 && remainingMinutes > 0) {
      await createNotification({
        userId: booking.farmerId,
        title: `1 Hour Left: ${equipName}`,
        message: `Your rental (${booking.bookingNumber}) is due in less than 1 hour. Please prepare for return.`,
        messageHi: HINDI_TEMPLATES.RETURN_REMINDER,
        type: NOTIFICATION_TYPES.RETURN_REMINDER,
        relatedBookingId: booking._id,
        idempotencyKey: `rem-1h-${booking._id}`,
        alsoEmail: true,
      });
    } else if (totalDurationHours < 2 && remainingMinutes <= env.hourlyReminderMinutes && remainingMinutes > 0) {
      await createNotification({
        userId: booking.farmerId,
        title: `Return Soon: ${equipName}`,
        message: `Your hourly rental (${booking.bookingNumber}) is due soon.`,
        messageHi: HINDI_TEMPLATES.RETURN_REMINDER,
        type: NOTIFICATION_TYPES.RETURN_REMINDER,
        relatedBookingId: booking._id,
        idempotencyKey: `rem-hr-${booking._id}`,
      });
    }

    // Mark overdue if past due time
    if (remainingMs <= 0 && booking.bookingStatus !== BOOKING_STATUS.OVERDUE) {
      booking.bookingStatus = BOOKING_STATUS.OVERDUE;
      booking.statusHistory.push({ status: BOOKING_STATUS.OVERDUE, note: 'Marked overdue automatically past due time' });
      await booking.save();

      await Promise.all([
        createNotification({
          userId: booking.farmerId,
          title: `Overdue Rental: ${equipName}`,
          message: `Rental ${booking.bookingNumber} is overdue. Please return immediately to avoid late fees.`,
          messageHi: HINDI_TEMPLATES.OVERDUE_ALERT,
          type: NOTIFICATION_TYPES.OVERDUE_ALERT,
          relatedBookingId: booking._id,
          idempotencyKey: `overdue-farmer-${booking._id}-${now.toISOString().slice(0, 13)}`,
          alsoEmail: true,
        }),
        createNotification({
          userId: booking.ownerId,
          title: `Equipment Overdue: ${equipName}`,
          message: `Booking ${booking.bookingNumber} has passed its return due time.`,
          type: NOTIFICATION_TYPES.OVERDUE_ALERT,
          relatedBookingId: booking._id,
          idempotencyKey: `overdue-owner-${booking._id}-${now.toISOString().slice(0, 13)}`,
        }),
      ]);
    }
  }
}

export function startScheduler() {
  if (!env.enableCron) return;
  cron.schedule('*/5 * * * *', async () => {
    try {
      await expireUnpaidBookingHolds();
      await processReturnRemindersAndOverdue();
    } catch (err) {
      console.warn('[Cron] Scheduler run error:', err.message);
    }
  });
  console.log('[Cron] Booking hold expiry & return reminder scheduler started (every 5 min)');
}
