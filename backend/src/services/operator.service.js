import { ACTIVE_HOLD_STATUSES, BOOKING_STATUS } from '../constants/index.js';
import { Booking } from '../models/index.js';

export async function enrichOperatorAvailability(operators) {
  if (!operators.length) return operators;
  const operatorIds = operators.map((operator) => operator.userId?._id || operator.userId);
  const now = new Date();
  const bookings = await Booking.find({
    operatorId: { $in: operatorIds },
    bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
    endDate: { $gt: now },
    $or: [
      { bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } },
      { holdExpiresAt: { $gt: now } },
    ],
  })
    .select('operatorId startDate endDate bookingStatus bookingNumber')
    .sort({ startDate: 1 })
    .lean();
  const byOperator = new Map();
  for (const booking of bookings) {
    const key = String(booking.operatorId);
    if (!byOperator.has(key)) byOperator.set(key, []);
    byOperator.get(key).push(booking);
  }
  return operators.map((operator) => {
    const operatorId = operator.userId?._id || operator.userId;
    const schedule = byOperator.get(String(operatorId)) || [];
    const activeBooking = schedule.find((booking) => booking.startDate <= now && booking.endDate > now);
    const upcomingBooking = schedule.find((booking) => booking.startDate > now);
    const isUnavailable = ['OFF_DUTY', 'UNAVAILABLE'].includes(operator.availabilityStatus);
    return {
      ...operator,
      currentStatus: isUnavailable ? 'UNAVAILABLE' : activeBooking ? 'BOOKED' : 'AVAILABLE',
      activeBookingEnd: activeBooking?.endDate || null,
      nextBookingStart: upcomingBooking?.startDate || null,
    };
  });
}
