import { BOOKING_STATUS, PAYMENT_STATUS } from '../constants/index.js';
import { Booking, FarmerField, FarmerProfile, Notification, User } from '../models/index.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

export const getFarmerProfile = asyncHandler(async (req, res) => {
  const profile = await FarmerProfile.findOne({ userId: req.user._id }).lean();
  return sendSuccess(res, { message: 'Farmer profile fetched', data: { user: req.user, profile } });
});

export const updateFarmerProfile = asyncHandler(async (req, res) => {
  const { name, phone, lat, lng, ...profileData } = req.body;
  const userUpdate = { profileCompleted: true, roleSelected: true };
  if (name !== undefined) userUpdate.name = name;
  if (phone !== undefined) userUpdate.phone = phone;

  const profile = Object.keys(profileData).length || (lat !== undefined && lng !== undefined)
    ? await FarmerProfile.findOneAndUpdate(
        { userId: req.user._id },
        {
          $set: {
            ...profileData,
            ...(lat !== undefined && lng !== undefined
              ? { location: { type: 'Point', coordinates: [lng, lat] } }
              : {}),
            userId: req.user._id,
          },
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
      ).lean()
    : await FarmerProfile.findOne({ userId: req.user._id }).lean();
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: userUpdate },
    { new: true, runValidators: true }
  ).lean();

  return sendSuccess(res, {
    message: 'Farmer profile saved successfully',
    data: { user, profile },
  });
});

export const getFarmerDashboard = asyncHandler(async (req, res) => {
  const farmerId = req.user._id;
  const [bookings, savedFieldsCount, unreadNotifications] = await Promise.all([
    Booking.find({ farmerId })
      .populate('equipmentId', 'name images pricing location')
      .populate('ownerId', 'name phone')
      .populate('operatorId', 'name phone')
      .sort({ createdAt: -1 })
      .lean(),
    FarmerField.countDocuments({ farmerId }),
    Notification.countDocuments({ userId: farmerId, isRead: false }),
  ]);

  const now = new Date();
  const stats = {
    totalBookings: bookings.length,
    upcomingRentals: bookings.filter(
      (b) => [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.READY].includes(b.bookingStatus) && new Date(b.startDate) >= now
    ).length,
    activeRentals: bookings.filter((b) =>
      [BOOKING_STATUS.ON_THE_WAY, BOOKING_STATUS.IN_PROGRESS, BOOKING_STATUS.RETURN_PENDING, BOOKING_STATUS.OVERDUE].includes(
        b.bookingStatus
      )
    ).length,
    completedRentals: bookings.filter((b) => b.bookingStatus === BOOKING_STATUS.COMPLETED).length,
    pendingPayments: bookings.filter(
      (b) => b.paymentStatus === PAYMENT_STATUS.PENDING && b.bookingStatus !== BOOKING_STATUS.EXPIRED
    ).length,
    savedFields: savedFieldsCount,
    unreadNotifications,
  };

  const activeTracking = bookings.filter((b) =>
    [BOOKING_STATUS.ON_THE_WAY, BOOKING_STATUS.IN_PROGRESS].includes(b.bookingStatus)
  );
  const returnReminders = bookings.filter((b) => {
    if (![BOOKING_STATUS.IN_PROGRESS, BOOKING_STATUS.RETURN_PENDING, BOOKING_STATUS.OVERDUE].includes(b.bookingStatus)) {
      return false;
    }
    const hoursLeft = (new Date(b.returnDueAt) - now) / (1000 * 60 * 60);
    return hoursLeft <= 24;
  });

  return sendSuccess(res, {
    message: 'Farmer dashboard fetched',
    data: { stats, recentBookings: bookings.slice(0, 6), activeTracking, returnReminders },
  });
});

export const createField = asyncHandler(async (req, res) => {
  const { lat, lng, ...rest } = req.body;
  const field = await FarmerField.create({
    ...rest,
    farmerId: req.user._id,
    coordinates: {
      type: 'Point',
      coordinates: [lng ?? 75.8577, lat ?? 22.7196],
    },
  });
  return sendSuccess(res, { statusCode: 201, message: 'Field added successfully', data: field });
});

export const listFields = asyncHandler(async (req, res) => {
  const fields = await FarmerField.find({ farmerId: req.user._id }).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, { message: 'Fields fetched', data: fields });
});

export const updateField = asyncHandler(async (req, res) => {
  const { lat, lng, ...rest } = req.body;
  const update = { ...rest };
  if (lat !== undefined && lng !== undefined) {
    update.coordinates = { type: 'Point', coordinates: [lng, lat] };
  }
  const field = await FarmerField.findOneAndUpdate(
    { _id: req.params.id, farmerId: req.user._id },
    { $set: update },
    { new: true, runValidators: true }
  ).lean();
  if (!field) throw new ApiError(404, 'Field not found');
  return sendSuccess(res, { message: 'Field updated', data: field });
});

export const deleteField = asyncHandler(async (req, res) => {
  const field = await FarmerField.findOneAndDelete({ _id: req.params.id, farmerId: req.user._id });
  if (!field) throw new ApiError(404, 'Field not found');
  return sendSuccess(res, { message: 'Field deleted' });
});
