import { BOOKING_STATUS } from '../constants/index.js';

export const POPULAR_RENTAL_BOOKING_STATUSES = [
  BOOKING_STATUS.CONFIRMED,
  BOOKING_STATUS.READY,
  BOOKING_STATUS.ON_THE_WAY,
  BOOKING_STATUS.IN_PROGRESS,
  BOOKING_STATUS.RETURN_PENDING,
  BOOKING_STATUS.OVERDUE,
  BOOKING_STATUS.RETURNED,
  BOOKING_STATUS.INSPECTION_PENDING,
  BOOKING_STATUS.COMPLETED,
];

export function rankListingsByBookingCount(listings, bookingCounts) {
  const countsByListingId = new Map(
    bookingCounts.map(({ _id, bookingCount }) => [String(_id), Number(bookingCount) || 0])
  );
  return listings
    .map((listing) => ({
      ...listing,
      bookingCount: countsByListingId.get(String(listing._id)) || 0,
    }))
    .sort(
      (left, right) =>
        right.bookingCount - left.bookingCount ||
        String(left._id).localeCompare(String(right._id))
    );
}
