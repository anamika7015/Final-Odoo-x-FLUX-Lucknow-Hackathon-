import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Booking, DepositTransaction, EquipmentListing, Payment } from '../src/models/index.js';

const applyChanges = process.argv.includes('--apply');
const missingOwnerFilter = { ownerId: null };

async function main() {
  await mongoose.connect(env.mongodbUri);

  const missingBookings = await Booking.find(missingOwnerFilter).select('_id equipmentId').lean();
  const equipmentIds = [...new Set(missingBookings.map((booking) => String(booking.equipmentId)).filter(Boolean))];
  const equipment = await EquipmentListing.find({ _id: { $in: equipmentIds } }).select('_id ownerId').lean();
  const ownerByEquipment = new Map(equipment.map((listing) => [String(listing._id), listing.ownerId]));
  const bookingRepairs = missingBookings.flatMap((booking) => {
    const ownerId = ownerByEquipment.get(String(booking.equipmentId));
    return ownerId ? [{ updateOne: { filter: { _id: booking._id, ownerId: null }, update: { $set: { ownerId } } } }] : [];
  });
  const repairedOwnerByBooking = new Map(
    missingBookings
      .filter((booking) => ownerByEquipment.has(String(booking.equipmentId)))
      .map((booking) => [String(booking._id), ownerByEquipment.get(String(booking.equipmentId))])
  );
  const missingPayments = await Payment.find(missingOwnerFilter).select('_id bookingId').lean();
  const missingDeposits = await DepositTransaction.find(missingOwnerFilter).select('_id bookingId').lean();
  const referencedBookingIds = [...new Set(
    [...missingPayments, ...missingDeposits].map((record) => String(record.bookingId)).filter(Boolean)
  )];
  const referencedBookings = await Booking.find({ _id: { $in: referencedBookingIds } }).select('_id ownerId').lean();
  const ownerByBooking = new Map(
    referencedBookings.map((booking) => [
      String(booking._id),
      booking.ownerId || repairedOwnerByBooking.get(String(booking._id)),
    ])
  );
  const paymentRepairs = missingPayments.flatMap((payment) => {
    const ownerId = ownerByBooking.get(String(payment.bookingId));
    return ownerId ? [{ updateOne: { filter: { _id: payment._id, ownerId: null }, update: { $set: { ownerId } } } }] : [];
  });
  const depositRepairs = missingDeposits.flatMap((deposit) => {
    const ownerId = ownerByBooking.get(String(deposit.bookingId));
    return ownerId ? [{ updateOne: { filter: { _id: deposit._id, ownerId: null }, update: { $set: { ownerId } } } }] : [];
  });

  const summary = {
    mode: applyChanges ? 'apply' : 'dry-run',
    bookings: { missing: missingBookings.length, repairable: bookingRepairs.length },
    payments: { missing: missingPayments.length, repairable: paymentRepairs.length },
    deposits: { missing: missingDeposits.length, repairable: depositRepairs.length },
    recordsPreserved: true,
  };
  if (applyChanges) {
    if (bookingRepairs.length) await Booking.bulkWrite(bookingRepairs, { ordered: false });
    if (paymentRepairs.length) await Payment.bulkWrite(paymentRepairs, { ordered: false });
    if (depositRepairs.length) await DepositTransaction.bulkWrite(depositRepairs, { ordered: false });
  }
  console.log(JSON.stringify(summary, null, 2));
}

main()
  .catch((error) => {
    console.error('Owner attribution backfill failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
