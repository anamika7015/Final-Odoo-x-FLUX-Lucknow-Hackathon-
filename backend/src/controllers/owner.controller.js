import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import {
  ACTIVE_HOLD_STATUSES,
  BOOKING_STATUS,
  BOOKING_TRANSITIONS,
  EQUIPMENT_STATUS,
  NOTIFICATION_TYPES,
  PAYMENT_STATUS,
  ROLES,
  UNIT_AVAILABILITY,
} from '../constants/index.js';
import {
  Booking,
  EquipmentCategory,
  DepositTransaction,
  EquipmentListing,
  EquipmentUnit,
  Expense,
  FuelLog,
  MaintenanceRecord,
  OperatorAssignment,
  OperatorProfile,
  OwnerProfile,
  Payment,
  SparePart,
  SubsidyClaim,
  User,
} from '../models/index.js';
import { logAudit } from '../services/audit.service.js';
import { calculateDepositSettlement, findNextAvailableDate, getMaintenanceInterval } from '../services/booking.service.js';
import { addEquipmentImages, removeEquipmentImage } from '../services/equipment-image.service.js';
import {
  CLOUDINARY_FOLDERS,
  deleteFromCloudinary,
  uploadBufferToCloudinary,
} from '../services/cloudinary.service.js';
import { createNotification } from '../services/notification.service.js';
import { sendEmail } from '../services/email.service.js';
import {
  broadcastAvailabilityUpdate,
  broadcastOperatorStatusUpdate,
} from '../services/realtime.service.js';
import { enrichOperatorAvailability } from '../services/operator.service.js';
import { releaseCouponReservation } from '../services/coupon.service.js';
import { getOwnerProfileCompletion } from '../services/owner-profile.service.js';
import { dedupeCapturedPayments, getPaymentFinancials, indiaDateKey, indiaMonthKey } from '../services/financial.service.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';
import { encryptText, generateCode, maskAccountNumber } from '../utils/crypto.js';

const toPlainObject = (value) => value?.toObject?.() || value || {};

export const upsertOwnerProfile = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const {
    name,
    phone,
    alternatePhone,
    onboardingStep,
    businessDetails,
    address,
    taxDetails,
    payoutDetails,
    serviceAreas,
    termsAccepted,
  } = req.body;

  let existing = await OwnerProfile.findOne({ userId }).select(
    '+taxDetails.gstin +taxDetails.pan +encryptedPayoutDetails.accountNumberEncrypted -verificationStatus -rejectionReason -verifiedAt -verifiedBy -submittedAt'
  );
  const update = {};
  if (alternatePhone !== undefined) update.alternatePhone = alternatePhone;
  if (onboardingStep) update.onboardingStep = onboardingStep;
  if (serviceAreas) update.serviceAreas = serviceAreas;
  if (termsAccepted !== undefined) update.termsAccepted = termsAccepted;

  if (businessDetails) {
    update.businessDetails = { ...toPlainObject(existing?.businessDetails), ...businessDetails };
  }
  if (address) {
    const { lat, lng } = address;
    const addrRest = { ...address };
    delete addrRest.lat;
    delete addrRest.lng;
    delete addrRest.location;
    delete addrRest.locationCaptured;
    if ((lat === undefined) !== (lng === undefined)) {
      throw new ApiError(400, 'Provide both latitude and longitude');
    }
    const previousAddress = toPlainObject(existing?.address);
    const addressChanged = ['street', 'village', 'district', 'state', 'pincode'].some(
      (key) => addrRest[key] !== undefined && addrRest[key] !== previousAddress[key]
    );
    update.address = {
      ...previousAddress,
      ...addrRest,
      ...(lat !== undefined && lng !== undefined
        ? { location: { type: 'Point', coordinates: [lng, lat] }, locationCaptured: true }
        : addressChanged ? { locationCaptured: false } : {}),
    };
  }
  if (taxDetails) {
    if (taxDetails.gstRegistered && !taxDetails.gstin && !existing?.taxDetails?.gstin) {
      throw new ApiError(400, 'GSTIN is required when GST registered is Yes');
    }
    update.taxDetails = { ...toPlainObject(existing?.taxDetails), ...taxDetails };
  }
  if (payoutDetails) {
    if (payoutDetails.accountNumber) {
      if (!payoutDetails.confirmAccountNumber) {
        throw new ApiError(400, 'Please confirm the new account number');
      }
      if (payoutDetails.accountNumber !== payoutDetails.confirmAccountNumber) {
        throw new ApiError(400, 'Account numbers do not match');
      }
    }
    const prevPayout = toPlainObject(existing?.encryptedPayoutDetails);
    update.encryptedPayoutDetails = {
      accountHolderName: payoutDetails.accountHolderName ?? prevPayout.accountHolderName,
      bankName: payoutDetails.bankName ?? prevPayout.bankName,
      ifscCode: payoutDetails.ifscCode ?? prevPayout.ifscCode,
      upiId: payoutDetails.upiId ?? prevPayout.upiId,
      preferredMethod: payoutDetails.preferredMethod ?? prevPayout.preferredMethod ?? 'BANK',
      accountNumberMasked: payoutDetails.accountNumber
        ? maskAccountNumber(payoutDetails.accountNumber)
        : prevPayout.accountNumberMasked,
      ...(payoutDetails.accountNumber
        ? { accountNumberEncrypted: encryptText(payoutDetails.accountNumber) }
        : prevPayout.accountNumberEncrypted
          ? { accountNumberEncrypted: prevPayout.accountNumberEncrypted }
          : {}),
    };
  }

  const profile = await OwnerProfile.findOneAndUpdate(
    { userId },
    { $set: { ...update, userId } },
    { upsert: true, new: true, runValidators: true }
  ).select('-verificationStatus -rejectionReason -verifiedAt -verifiedBy -submittedAt').lean();
  const profileCompleted = getOwnerProfileCompletion(profile, {
    name: name?.trim() || req.user.name,
    phone: phone ?? req.user.phone,
  }).isComplete;
  await User.findByIdAndUpdate(userId, {
    $set: {
      ...(name?.trim() ? { name: name.trim() } : {}),
      ...(phone !== undefined ? { phone } : {}),
      roleSelected: true,
      profileCompleted,
    },
  }, { runValidators: true });
  const user = await User.findById(userId)
    .select('name email phone avatar accountStatus createdAt role roleSelected profileCompleted')
    .lean();

  return sendSuccess(res, {
    message: 'Owner profile saved successfully',
    data: { ...profile, user },
  });
});

export const uploadOwnerAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Please select a profile image');
  const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
    folder: CLOUDINARY_FOLDERS.AVATARS,
  });
  const user = await User.findById(req.user._id).select('+avatarPublicId');
  if (!user) {
    await deleteFromCloudinary(uploaded.publicId);
    throw new ApiError(404, 'User account not found');
  }

  const previousPublicId = user.avatarPublicId;
  user.avatar = uploaded.secureUrl;
  user.avatarPublicId = uploaded.publicId;
  try {
    await user.save();
  } catch (error) {
    await deleteFromCloudinary(uploaded.publicId);
    throw error;
  }
  if (previousPublicId) await deleteFromCloudinary(previousPublicId);

  return sendSuccess(res, {
    message: 'Profile image updated',
    data: { avatar: user.avatar },
  });
});

export const getOwnerProfile = asyncHandler(async (req, res) => {
  const [profile, user] = await Promise.all([
    OwnerProfile.findOne({ userId: req.user._id })
      .select('+taxDetails.gstin +taxDetails.pan -verificationStatus -rejectionReason -verifiedAt -verifiedBy -submittedAt')
      .lean(),
    User.findById(req.user._id)
      .select('name email phone avatar accountStatus createdAt role roleSelected profileCompleted')
      .lean(),
  ]);
  return sendSuccess(res, { message: 'Owner profile fetched', data: { ...(profile || {}), user } });
});

export const getOwnerDashboard = asyncHandler(async (req, res) => {
  const ownerId = req.user._id;
  const [listings, units, bookings, payments, operators, maintenanceAlerts, expenses, fuelLogs] =
    await Promise.all([
      EquipmentListing.find({ ownerId }).lean(),
      EquipmentUnit.find({ ownerId }).lean(),
      Booking.find({ ownerId })
        .populate('equipmentId', 'name pricing')
        .populate('farmerId', 'name phone')
        .populate('operatorId', 'name phone')
        .populate('fieldId', 'fieldName village district')
        .sort({ createdAt: -1 })
        .lean(),
      Payment.find({
        ownerId,
        status: { $in: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_REFUNDED, PAYMENT_STATUS.REFUNDED, PAYMENT_STATUS.REFUND_PENDING] },
      }).populate('bookingId', 'bookingStatus equipmentUnitId').sort({ paidAt: -1, createdAt: -1 }).lean(),
      OperatorProfile.countDocuments({ ownerId }),
      MaintenanceRecord.find({ ownerId, status: { $in: ['SCHEDULED', 'IN_PROGRESS'] } }).limit(5).lean(),
      Expense.find({ ownerId }).lean(),
      FuelLog.find({ ownerId }).lean(),
    ]);

  const financials = dedupeCapturedPayments(payments).map((payment) => ({ payment, ...getPaymentFinancials(payment) }));
  const totalEarnings = financials.reduce((sum, entry) => sum + entry.ownerNet, 0);
  const totalRefunds = financials.reduce((sum, entry) => sum + entry.refunded, 0);
  const pendingRefunds = financials.reduce((sum, entry) => sum + entry.pendingRefund, 0);
  const platformCommission = financials.reduce((sum, entry) => sum + entry.commission, 0);
  const pendingPayouts = financials
    .filter(({ payment }) => payment.payoutStatus !== 'SETTLED')
    .reduce((sum, entry) => sum + entry.ownerNet, 0);
  const todayKey = indiaDateKey();
  const monthKey = todayKey.slice(0, 7);
  const paidOn = (payment) => indiaDateKey(new Date(payment.paidAt || payment.createdAt));
  const todayEarnings = financials
    .filter(({ payment }) => paidOn(payment) === todayKey)
    .reduce((sum, entry) => sum + entry.ownerNet, 0);
  const weekStart = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weeklyEarnings = financials
    .filter(({ payment }) => new Date(payment.paidAt || payment.createdAt).getTime() >= weekStart)
    .reduce((sum, entry) => sum + entry.ownerNet, 0);
  const monthlyEarnings = financials
    .filter(({ payment }) => paidOn(payment).startsWith(monthKey))
    .reduce((sum, entry) => sum + entry.ownerNet, 0);
  const totalExpenses =
    expenses.reduce((s, e) => s + Number(e.amount || 0), 0) +
    fuelLogs.reduce((s, f) => s + Number(f.totalAmount || 0), 0);

  const unitPerformanceMap = new Map(units.map((unit) => [String(unit._id), {
    unitId: unit._id,
    assetCode: unit.assetCode,
    equipmentName: listings.find((listing) => String(listing._id) === String(unit.listingId))?.name || 'Equipment',
    bookings: 0,
    bookedHoursLast30Days: 0,
    ownerRevenue: 0,
    operatingCost: 0,
  }]));
  for (const booking of bookings) {
    const row = unitPerformanceMap.get(String(booking.equipmentUnitId));
    if (row) {
      row.bookings += 1;
      const windowEnd = Date.now();
      const windowStart = windowEnd - 30 * 24 * 60 * 60 * 1000;
      const overlapStart = Math.max(new Date(booking.startDate).getTime(), windowStart);
      const overlapEnd = Math.min(new Date(booking.endDate).getTime(), windowEnd);
      if (Number.isFinite(overlapStart) && Number.isFinite(overlapEnd) && overlapEnd > overlapStart) row.bookedHoursLast30Days += (overlapEnd - overlapStart) / 3_600_000;
    }
  }
  for (const { payment, ownerNet } of financials) {
    const row = unitPerformanceMap.get(String(payment.bookingId?.equipmentUnitId));
    if (row) row.ownerRevenue += ownerNet;
  }
  for (const expense of expenses) {
    const row = unitPerformanceMap.get(String(expense.equipmentUnitId));
    if (row) row.operatingCost += Number(expense.amount || 0);
  }
  for (const log of fuelLogs) {
    const row = unitPerformanceMap.get(String(log.equipmentUnitId));
    if (row) row.operatingCost += Number(log.totalAmount || 0);
  }
  const receivablesByVillageMap = new Map();
  for (const booking of bookings) {
    if (booking.paymentStatus === PAYMENT_STATUS.PAID || [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED].includes(booking.bookingStatus)) continue;
    const village = booking.fieldId?.village || booking.deliveryLocation?.address?.village || 'Village not recorded';
    const current = receivablesByVillageMap.get(village) || { village, bookingCount: 0, amountDue: 0 };
    current.bookingCount += 1;
    current.amountDue += Number(booking.pricingSnapshot?.totalAmount || 0);
    receivablesByVillageMap.set(village, current);
  }

  const monthlyMap = new Map();
  const currentParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const currentMonthParts = Object.fromEntries(currentParts.map(({ type, value }) => [type, value]));
  const currentMonth = new Date(Date.UTC(Number(currentMonthParts.year), Number(currentMonthParts.month) - 1, 1));
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() - i, 1));
    const key = indiaMonthKey(d);
    monthlyMap.set(key, { month: key, revenue: 0, bookings: 0 });
  }
  for (const { payment: p, ownerNet } of financials) {
    const d = new Date(p.paidAt || p.createdAt);
    const key = indiaMonthKey(d);
    if (monthlyMap.has(key)) {
      monthlyMap.get(key).revenue += ownerNet;
    }
  }
  for (const b of bookings) {
    const d = new Date(b.createdAt);
    const key = d.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
    if (monthlyMap.has(key)) monthlyMap.get(key).bookings += 1;
  }

  return sendSuccess(res, {
    message: 'Owner dashboard fetched',
    data: {
      stats: {
        totalListings: listings.length,
        availableUnits: units.filter((u) => u.availabilityStatus === UNIT_AVAILABILITY.AVAILABLE).length,
        totalUnits: units.length,
        activeRentals: bookings.filter((b) =>
          [BOOKING_STATUS.ON_THE_WAY, BOOKING_STATUS.IN_PROGRESS, BOOKING_STATUS.RETURN_PENDING].includes(b.bookingStatus)
        ).length,
        upcomingBookings: bookings.filter((b) => [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.READY].includes(b.bookingStatus))
          .length,
        pendingReturns: bookings.filter((b) => b.bookingStatus === BOOKING_STATUS.RETURN_PENDING).length,
        overdueEquipment: bookings.filter((b) => b.bookingStatus === BOOKING_STATUS.OVERDUE).length,
        totalEarnings,
        todayEarnings,
        weeklyEarnings,
        monthlyEarnings,
        totalRefunds,
        pendingRefunds,
        platformCommission,
        pendingPayouts,
        totalExpenses,
        netOperatingProfit: totalEarnings - totalExpenses,
        activeOperators: operators,
        utilizationPercent: units.length
          ? Math.round(
              (units.filter((u) => [UNIT_AVAILABILITY.IN_USE, UNIT_AVAILABILITY.RESERVED].includes(u.availabilityStatus))
                .length /
                units.length) *
                100
            )
          : 0,
      },
      monthlyRevenue: Array.from(monthlyMap.values()),
      recentBookings: bookings.slice(0, 8),
      recentPayments: payments.slice(0, 6),
      maintenanceAlerts,
      unitPerformance: [...unitPerformanceMap.values()].map((row) => ({ ...row, bookedHoursLast30Days: Number(row.bookedHoursLast30Days.toFixed(1)), utilizationLast30Days: Math.min(100, Math.round((row.bookedHoursLast30Days / 720) * 100)), net: row.ownerRevenue - row.operatingCost })),
      receivablesByVillage: [...receivablesByVillageMap.values()].sort((a, b) => b.amountDue - a.amountDue),
    },
  });
});

export const createEquipment = asyncHandler(async (req, res) => {
  const ownerId = req.user._id;

  const category = await EquipmentCategory.findOne({
    _id: req.body.categoryId,
    isActive: true,
    ...(req.user.role === ROLES.OWNER
      ? { $or: [{ ownerId: null }, { ownerId: req.user._id }] }
      : {}),
  }).select('_id').lean();
  if (!category) throw new ApiError(400, 'Select an active equipment category');

  const [ownerProfile, ownerAccount] = await Promise.all([
    OwnerProfile.findOne({ userId: ownerId }).select('businessDetails address').lean(),
    User.findById(ownerId).select('phone').lean(),
  ]);
  const completion = getOwnerProfileCompletion(ownerProfile, ownerAccount || {});
  if (!completion.isComplete) {
    throw new ApiError(400, `Complete your business profile before listing equipment. Missing: ${completion.missing.join(', ')}`);
  }
  const submittedLocation = req.body.location || {};
  if ((submittedLocation.lat === undefined) !== (submittedLocation.lng === undefined)) {
    throw new ApiError(400, 'Provide both latitude and longitude');
  }
  const profileCoordinates = ownerProfile?.address?.locationCaptured
    ? ownerProfile.address.location?.coordinates
    : undefined;
  const [profileLng, profileLat] = profileCoordinates?.length === 2 ? profileCoordinates : [];
  const location = {
    village: submittedLocation.village || ownerProfile?.address?.village || '',
    district: submittedLocation.district || ownerProfile?.address?.district || '',
    state: submittedLocation.state || ownerProfile?.address?.state || '',
    pincode: submittedLocation.pincode || ownerProfile?.address?.pincode || '',
  };
  if (!location.district || !location.state) {
    throw new ApiError(400, 'Add your district and state to your owner profile before listing equipment');
  }
  const lat = submittedLocation.lat ?? profileLat;
  const lng = submittedLocation.lng ?? profileLng;
  const locationCaptured =
    (submittedLocation.lat !== undefined && submittedLocation.lng !== undefined) ||
    profileCoordinates?.length === 2;
  const initialUnits = Number(req.body.initialUnits || 1);

  const listing = await EquipmentListing.create({
    ownerId,
    categoryId: req.body.categoryId,
    equipmentCode: generateCode('EQ'),
    name: req.body.name,
    brand: req.body.brand || '',
    model: req.body.model || '',
    manufacturingYear: req.body.manufacturingYear,
    description: req.body.description,
    specifications: req.body.specifications || {},
    horsepowerOrCapacity: req.body.horsepowerOrCapacity || '',
    pricing: req.body.pricing,
    location: {
      ...location,
      locationCaptured,
      geo: { type: 'Point', coordinates: [lng ?? 75.8577, lat ?? 22.7196] },
    },
    serviceAreas: req.body.serviceAreas || [],
    operatorIncluded: Boolean(req.body.operatorIncluded),
    dieselIncluded: Boolean(req.body.dieselIncluded),
    deliveryAvailable: Boolean(req.body.deliveryAvailable),
    rentalConditions: req.body.rentalConditions || '',
    status: req.body.status || EQUIPMENT_STATUS.APPROVED,
  });

  // Create physical inventory units
  const unitDocs = Array.from({ length: initialUnits }, (_, idx) => ({
    listingId: listing._id,
    ownerId,
    assetCode: `${generateCode('UNIT')}-${idx + 1}`,
    condition: 'EXCELLENT',
    availabilityStatus: UNIT_AVAILABILITY.AVAILABLE,
    currentLocation: listing.location.geo,
  }));
  const createdUnits = await EquipmentUnit.insertMany(unitDocs);
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId });

  await logAudit({
    actorId: ownerId,
    actorRole: ROLES.OWNER,
    action: 'EQUIPMENT_CREATED',
    resourceType: 'EquipmentListing',
    resourceId: listing._id,
    metadata: { name: listing.name, initialUnits },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Equipment listing created',
    data: { listing, units: createdUnits },
  });
});

export const uploadEquipmentImages = asyncHandler(async (req, res) => {
  const listing = await EquipmentListing.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!listing) throw new ApiError(404, 'Equipment listing not found');

  const images = await addEquipmentImages(listing, req.files || []);
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId });
  return sendSuccess(res, { message: 'Images uploaded successfully', data: images });
});

export const deleteEquipmentImage = asyncHandler(async (req, res) => {
  const listing = await EquipmentListing.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!listing) throw new ApiError(404, 'Equipment listing not found');

  const images = await removeEquipmentImage(listing, req.params.imageId);
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId });
  return sendSuccess(res, { message: 'Image removed', data: images });
});

export const listOwnerEquipment = asyncHandler(async (req, res) => {
  const items = await EquipmentListing.find({ ownerId: req.user._id })
    .populate('categoryId', 'name slug')
    .sort({ createdAt: -1 })
    .lean();

  const units = await EquipmentUnit.find({ ownerId: req.user._id }).lean();
  const unitMap = new Map();
  for (const u of units) {
    const key = String(u.listingId);
    if (!unitMap.has(key)) unitMap.set(key, []);
    unitMap.get(key).push(u);
  }
  const now = new Date();
  const unitIds = units.map((unit) => unit._id);
  const [bookings, maintenanceRecords] = await Promise.all([
    Booking.find({
      equipmentUnitId: { $in: unitIds },
      bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
      endDate: { $gt: now },
      $or: [{ bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } }, { holdExpiresAt: { $gt: now } }],
    }).select('equipmentId equipmentUnitId startDate endDate bookingStatus').lean(),
    MaintenanceRecord.find({
      equipmentUnitId: { $in: unitIds },
      status: { $ne: 'CANCELLED' },
    }).select('equipmentUnitId serviceDate maintenanceStartAt maintenanceEndAt downtimeHours status').lean(),
  ]);
  const occupiedNow = new Set(bookings
    .filter((booking) => booking.startDate <= now && booking.endDate > now)
    .map((booking) => String(booking.equipmentUnitId)));

  return sendSuccess(res, {
    message: 'Owner equipment fetched',
    data: items.map((item) => {
      const itemUnits = unitMap.get(String(item._id)) || [];
      const availableUnits = itemUnits.filter((unit) =>
        ![UNIT_AVAILABILITY.MAINTENANCE, UNIT_AVAILABILITY.BREAKDOWN, UNIT_AVAILABILITY.RETIRED, UNIT_AVAILABILITY.IN_USE].includes(unit.availabilityStatus) &&
        !occupiedNow.has(String(unit._id))
      ).length;
      const nextAvailableAt = findNextAvailableDate({
        units: itemUnits,
        bookings,
        maintenanceRecords,
        now,
      });
      const hasCurrentBooking = bookings.some((booking) =>
        booking.startDate <= now && booking.endDate > now &&
        itemUnits.some((unit) => String(unit._id) === String(booking.equipmentUnitId))
      );
      const hasCurrentMaintenance = maintenanceRecords.some((record) => {
        const { start, end } = getMaintenanceInterval(record);
        return itemUnits.some((unit) => String(unit._id) === String(record.equipmentUnitId)) &&
          start <= now && (!end || end > now);
      });
      return {
        ...item,
        units: itemUnits,
        availability: {
          availableUnits,
          totalUnits: itemUnits.length,
          nextAvailableAt,
          status: availableUnits > 0
            ? 'AVAILABLE'
            : hasCurrentMaintenance
              ? 'MAINTENANCE'
              : hasCurrentBooking
                ? 'BOOKED'
                : nextAvailableAt
                  ? 'UPCOMING'
                  : 'UNAVAILABLE',
        },
      };
    }),
  });
});

export const getOwnerEquipmentById = asyncHandler(async (req, res) => {
  const listing = await EquipmentListing.findOne({ _id: req.params.id, ownerId: req.user._id })
    .populate('categoryId', 'name slug')
    .lean();
  if (!listing) throw new ApiError(404, 'Equipment listing not found');
  const units = await EquipmentUnit.find({ listingId: listing._id }).lean();
  return sendSuccess(res, { message: 'Equipment fetched', data: { listing, units } });
});

export const updateEquipment = asyncHandler(async (req, res) => {
  const listing = await EquipmentListing.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!listing) throw new ApiError(404, 'Equipment listing not found');

  const { location, pricing, status, categoryId, ...fields } = req.body;
  if (categoryId && String(categoryId) !== String(listing.categoryId)) {
    const category = await EquipmentCategory.findOne({
      _id: categoryId,
      isActive: true,
      ...(req.user.role === ROLES.OWNER
        ? { $or: [{ ownerId: null }, { ownerId: req.user._id }] }
        : {}),
    }).select('_id').lean();
    if (!category) throw new ApiError(400, 'Select an active equipment category you are allowed to use');
    listing.categoryId = category._id;
  }
  if (status !== undefined) {
    if (![EQUIPMENT_STATUS.APPROVED, EQUIPMENT_STATUS.PAUSED].includes(listing.status)) {
      throw new ApiError(409, 'Only approved equipment can be activated or paused');
    }
    listing.status = status;
  }
  Object.assign(listing, fields);
  if (pricing) listing.pricing = { ...listing.pricing.toObject(), ...pricing };
  if (location) {
    const { lat, lng } = location;
    const addressFields = { ...location };
    delete addressFields.lat;
    delete addressFields.lng;
    delete addressFields.geo;
    delete addressFields.locationCaptured;
    if ((lat === undefined) !== (lng === undefined)) {
      throw new ApiError(400, 'Provide both latitude and longitude');
    }
    const addressChanged = ['village', 'district', 'state', 'pincode'].some(
      (key) => addressFields[key] !== undefined && addressFields[key] !== listing.location?.[key]
    );
    listing.location = {
      ...listing.location.toObject(),
      ...addressFields,
      ...(lat !== undefined && lng !== undefined
        ? { locationCaptured: true }
        : addressChanged ? { locationCaptured: false } : {}),
      ...(lat !== undefined && lng !== undefined
        ? { geo: { type: 'Point', coordinates: [lng, lat] } }
        : {}),
    };
  }
  await listing.save();
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId });
  return sendSuccess(res, { message: 'Equipment updated', data: listing });
});

export const deleteEquipment = asyncHandler(async (req, res) => {
  const listing = await EquipmentListing.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!listing) throw new ApiError(404, 'Equipment listing not found');

  const activeBooking = await Booking.exists({
    equipmentId: listing._id,
    bookingStatus: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.READY, BOOKING_STATUS.ON_THE_WAY, BOOKING_STATUS.IN_PROGRESS] },
  });
  if (activeBooking) {
    throw new ApiError(400, 'Cannot delete equipment with active bookings');
  }

  await Promise.all(listing.images.map((img) => deleteFromCloudinary(img.publicId)));
  await EquipmentUnit.deleteMany({ listingId: listing._id });
  await listing.deleteOne();
  broadcastAvailabilityUpdate({ equipmentId: listing._id, ownerId: listing.ownerId });
  return sendSuccess(res, { message: 'Equipment deleted' });
});

export const listOwnerBookings = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = { ownerId: req.user._id };
  if (status) filter.bookingStatus = status;

  const bookings = await Booking.find(filter)
    .populate('equipmentId', 'name images pricing location')
    .populate('equipmentUnitId', 'assetCode availabilityStatus listingId')
    .populate('farmerId', 'name phone email')
    .populate('operatorId', 'name phone')
    .populate('fieldId', 'fieldName village district state areaAcres cropType coordinates coordinatesCaptured')
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, { message: 'Owner bookings fetched', data: bookings });
});

export const updateOwnerBookingStatus = asyncHandler(async (req, res) => {
  const { status, note = '', operatorId, replacementUnitId } = req.body;
  const booking = await Booking.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!booking) throw new ApiError(404, 'Booking not found');
  let replacementAssetCode = '';
  if (replacementUnitId) {
    const replacement = await EquipmentUnit.findOne({ _id: replacementUnitId, ownerId: req.user._id, listingId: booking.equipmentId });
    if (!replacement) throw new ApiError(404, 'Replacement unit must belong to this equipment listing');
    if (replacement.availabilityStatus !== UNIT_AVAILABILITY.AVAILABLE) {
      throw new ApiError(409, 'Replacement unit is not available');
    }
    const conflict = await Booking.exists({
      _id: { $ne: booking._id }, equipmentUnitId: replacement._id,
      bookingStatus: { $in: ACTIVE_HOLD_STATUSES }, startDate: { $lt: booking.endDate }, endDate: { $gt: booking.startDate },
      $or: [{ bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } }, { holdExpiresAt: { $gt: new Date() } }],
    });
    if (conflict) throw new ApiError(409, 'Replacement unit already has a booking during these dates');
    const maintenance = await MaintenanceRecord.find({ equipmentUnitId: replacement._id, status: { $in: ['SCHEDULED', 'IN_PROGRESS'] } }).lean();
    if (maintenance.some((record) => {
      const interval = getMaintenanceInterval(record);
      return interval.start < new Date(booking.endDate) && (!interval.end || interval.end > new Date(booking.startDate));
    })) throw new ApiError(409, 'Replacement unit has maintenance during these dates');
    const oldUnitId = booking.equipmentUnitId;
    replacementAssetCode = replacement.assetCode;
    booking.equipmentUnitId = replacement._id;
    await EquipmentUnit.updateOne({ _id: oldUnitId, activeBookingId: booking._id }, { $set: { activeBookingId: null } });
    if ([BOOKING_STATUS.ON_THE_WAY, BOOKING_STATUS.IN_PROGRESS].includes(booking.bookingStatus)) {
      replacement.availabilityStatus = UNIT_AVAILABILITY.IN_USE;
      replacement.activeBookingId = booking._id;
      await replacement.save();
    } else if (booking.bookingStatus === BOOKING_STATUS.CONFIRMED) {
      replacement.availabilityStatus = UNIT_AVAILABILITY.RESERVED;
      replacement.activeBookingId = booking._id;
      await replacement.save();
    }
    await OperatorAssignment.updateOne({ bookingId: booking._id }, { $set: { equipmentUnitId: replacement._id } });
  }
  if (operatorId) {
    const lockToken = randomUUID();
    const now = new Date();
    const operator = await OperatorProfile.findOneAndUpdate(
      {
        userId: operatorId,
        ownerId: req.user._id,
        availabilityStatus: { $nin: ['OFF_DUTY', 'UNAVAILABLE'] },
        $or: [
          { assignmentLockUntil: null },
          { assignmentLockUntil: { $lte: now } },
          { assignmentLockUntil: { $exists: false } },
        ],
      },
      { $set: { assignmentLockToken: lockToken, assignmentLockUntil: new Date(now.getTime() + 30_000) } },
      { new: true }
    ).select('+assignmentLockToken');
    if (!operator) throw new ApiError(409, 'Operator is unavailable or is being assigned another booking');
    try {
      const conflictingBooking = await Booking.exists({
        operatorId,
        _id: { $ne: booking._id },
        bookingStatus: { $in: ACTIVE_HOLD_STATUSES },
        startDate: { $lt: booking.endDate },
        endDate: { $gt: booking.startDate },
        $or: [
          { bookingStatus: { $ne: BOOKING_STATUS.PENDING_PAYMENT } },
          { holdExpiresAt: { $gt: now } },
        ],
      });
      if (conflictingBooking) throw new ApiError(409, 'Operator already has a booking during these dates');
      booking.operatorId = operatorId;
      await OperatorAssignment.findOneAndUpdate(
        { bookingId: booking._id },
        {
          $set: {
            bookingId: booking._id,
            operatorId,
            ownerId: req.user._id,
            equipmentUnitId: booking.equipmentUnitId,
            startDate: booking.startDate,
            endDate: booking.endDate,
            status: 'ASSIGNED',
          },
        },
        { upsert: true }
      );
      await createNotification({
        userId: operatorId,
        title: 'New Job Assigned',
        message: `You have been assigned to booking ${booking.bookingNumber}.`,
        type: NOTIFICATION_TYPES.OPERATOR_ASSIGNED,
        relatedBookingId: booking._id,
        alsoEmail: true,
      });
      broadcastOperatorStatusUpdate({ operatorId, ownerId: req.user._id, status: 'BOOKED' });
    } finally {
      await OperatorProfile.updateOne(
        { _id: operator._id, assignmentLockToken: lockToken },
        { $unset: { assignmentLockToken: 1, assignmentLockUntil: 1 } }
      );
    }
  }

  const updateNote = note || (replacementUnitId ? `Replacement equipment assigned: ${replacementAssetCode}` : '');
  if (status && status !== booking.bookingStatus) {
    const allowed = BOOKING_TRANSITIONS[booking.bookingStatus] || [];
    if (!allowed.includes(status)) {
      throw new ApiError(400, `Cannot transition booking from ${booking.bookingStatus} to ${status}`);
    }
    booking.bookingStatus = status;
    booking.statusHistory.push({ status, note: updateNote, changedBy: req.user._id });
    if (status === BOOKING_STATUS.RETURNED) booking.actualReturnAt = booking.actualReturnAt || new Date();

    if ([BOOKING_STATUS.RETURNED, BOOKING_STATUS.COMPLETED, BOOKING_STATUS.CANCELLED].includes(status)) {
      await EquipmentUnit.updateOne(
        { _id: booking.equipmentUnitId },
        { $set: { availabilityStatus: UNIT_AVAILABILITY.AVAILABLE, activeBookingId: null } }
      );
      broadcastAvailabilityUpdate({ equipmentId: booking.equipmentId, ownerId: booking.ownerId, bookingStatus: booking.bookingStatus });
      if (booking.operatorId) {
        broadcastOperatorStatusUpdate({ operatorId: booking.operatorId, ownerId: booking.ownerId, status: 'AVAILABLE' });
        await OperatorAssignment.updateOne(
          { bookingId: booking._id, operatorId: booking.operatorId },
          { $set: { status: 'COMPLETED' } }
        );
      }
    } else if ([BOOKING_STATUS.ON_THE_WAY, BOOKING_STATUS.IN_PROGRESS].includes(status)) {
      await EquipmentUnit.updateOne(
        { _id: booking.equipmentUnitId },
        { $set: { availabilityStatus: UNIT_AVAILABILITY.IN_USE, activeBookingId: booking._id } }
      );
    }
  }

  await booking.save();
  if (booking.bookingStatus === BOOKING_STATUS.CANCELLED && booking.paymentStatus !== PAYMENT_STATUS.PAID) {
    await releaseCouponReservation(booking);
  }
  broadcastAvailabilityUpdate({
    equipmentId: booking.equipmentId,
    ownerId: booking.ownerId,
    bookingStatus: booking.bookingStatus,
  });
  if (booking.operatorId) {
    broadcastOperatorStatusUpdate({
      operatorId: booking.operatorId,
      ownerId: booking.ownerId,
      status: [BOOKING_STATUS.RETURNED, BOOKING_STATUS.COMPLETED, BOOKING_STATUS.CANCELLED].includes(booking.bookingStatus) ? 'AVAILABLE' : 'BOOKED',
    });
  }

  await createNotification({
    userId: booking.farmerId,
    title: `Booking ${booking.bookingNumber} Updated`,
    message: replacementUnitId
      ? `A replacement unit (${replacementAssetCode}) has been assigned. Booking status: ${booking.bookingStatus}.`
      : `Status changed to ${booking.bookingStatus}.${updateNote ? ` ${updateNote}` : ''}`,
    type: NOTIFICATION_TYPES.SCHEDULE_CHANGE,
    relatedBookingId: booking._id,
    alsoEmail: true,
  });

  return sendSuccess(res, { message: 'Booking updated', data: booking });
});

export const recordManualCollection = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!booking) throw new ApiError(404, 'Booking not found');
  if (![BOOKING_STATUS.RETURN_PENDING, BOOKING_STATUS.RETURNED, BOOKING_STATUS.INSPECTION_PENDING, BOOKING_STATUS.COMPLETED].includes(booking.bookingStatus)) {
    throw new ApiError(400, 'Record final cash/UPI collection after the job is complete and its final bill is confirmed');
  }
  if (booking.paymentStatus === PAYMENT_STATUS.PAID) throw new ApiError(409, 'This booking is already marked paid');
  const amount = Number(booking.pricingSnapshot?.totalAmount || 0);
  if (!(amount > 0)) throw new ApiError(400, 'Booking has no payable amount');
  const idempotencyKey = `manual-collection-${booking._id}`;
  const payment = await Payment.findOneAndUpdate(
    { idempotencyKey },
    { $setOnInsert: {
      bookingId: booking._id,
      farmerId: booking.farmerId,
      ownerId: booking.ownerId,
      provider: 'MANUAL_DEMO',
      amount,
      status: PAYMENT_STATUS.PAID,
      paidAt: new Date(),
      receiptNumber: generateCode('CASH-UPI'),
      idempotencyKey,
      metadata: { manualMethod: req.body.method, note: req.body.note || '', recordedBy: String(req.user._id) },
      payoutStatus: 'PENDING',
    } },
    { upsert: true, new: true }
  );
  booking.paymentStatus = PAYMENT_STATUS.PAID;
  if (booking.bookingStatus === BOOKING_STATUS.PENDING_PAYMENT) booking.bookingStatus = BOOKING_STATUS.CONFIRMED;
  booking.statusHistory.push({ status: booking.bookingStatus, note: `Full payment recorded by ${req.body.method}`, changedBy: req.user._id });
  await booking.save();
  await createNotification({
    userId: booking.farmerId,
    title: `Payment received: ${booking.bookingNumber}`,
    message: `₹${amount} received by ${req.body.method}. Receipt ${payment.receiptNumber}.`,
    type: NOTIFICATION_TYPES.PAYMENT_SUCCESS,
    relatedBookingId: booking._id,
    alsoEmail: true,
    alsoSms: true,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Manual payment recorded', data: payment });
});

export const settleDeposit = asyncHandler(async (req, res) => {
  const { damageDeduction = 0, damageReason = '', returnNotes = '' } = req.body;
  const booking = await Booking.findOne({ _id: req.params.id, ownerId: req.user._id }).populate(
    'equipmentId',
    'pricing'
  );
  if (!booking) throw new ApiError(404, 'Booking not found');

  const actualReturnAt = booking.actualReturnAt || new Date();
  const calc = calculateDepositSettlement({
    depositAmount: booking.pricingSnapshot.securityDeposit || 0,
    returnDueAt: booking.returnDueAt,
    actualReturnAt,
    rentalUnit: booking.rentalUnit,
    lateFeePerUnit: booking.equipmentId?.pricing?.lateFeePerUnit || 0,
    damageDeduction,
  });

  const tx = await DepositTransaction.findOneAndUpdate(
    { bookingId: booking._id },
    {
      $set: {
        bookingId: booking._id,
        farmerId: booking.farmerId,
        ownerId: booking.ownerId,
        depositAmount: booking.pricingSnapshot.securityDeposit || 0,
        lateFee: calc.lateFee,
        lateDurationHours: calc.lateDurationHours,
        damageDeduction: calc.damageDeduction,
        damageReason,
        refundableAmount: calc.refundableAmount,
        returnNotes,
        status: 'SETTLED',
        settledBy: req.user._id,
        settledAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  booking.actualReturnAt = actualReturnAt;
  booking.bookingStatus = BOOKING_STATUS.COMPLETED;
  booking.statusHistory.push({
    status: BOOKING_STATUS.COMPLETED,
    note: `Deposit settled. Refundable: ₹${calc.refundableAmount}`,
    changedBy: req.user._id,
  });
  await booking.save();

  await EquipmentUnit.updateOne(
    { _id: booking.equipmentUnitId },
    { $set: { availabilityStatus: UNIT_AVAILABILITY.AVAILABLE, activeBookingId: null } }
  );

  await createNotification({
    userId: booking.farmerId,
    title: 'Deposit Settlement Complete',
    message: `Booking ${booking.bookingNumber} completed. Refundable deposit: ₹${calc.refundableAmount}.`,
    type: NOTIFICATION_TYPES.DEPOSIT_REFUNDED,
    relatedBookingId: booking._id,
    alsoEmail: true,
  });

  return sendSuccess(res, { message: 'Deposit settled and booking completed', data: tx });
});

export const getOwnerEarnings = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ ownerId: req.user._id })
    .populate('bookingId', 'bookingNumber startDate endDate bookingStatus')
    .populate('farmerId', 'name')
    .sort({ createdAt: -1 })
    .lean();

  const capturedEntryIds = new Set(dedupeCapturedPayments(payments).map((payment) => String(payment._id)));
  const entries = payments.map((payment) => {
    const financials = getPaymentFinancials(payment);
    const isCaptured = [PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_REFUNDED, PAYMENT_STATUS.REFUNDED, PAYMENT_STATUS.REFUND_PENDING]
      .includes(payment.status);
    const duplicateCapture = isCaptured && !capturedEntryIds.has(String(payment._id));
    return {
      ...payment,
      duplicateCapture,
      financials: duplicateCapture ? { ...financials, ownerNet: 0 } : financials,
    };
  });
  const financialEntries = entries.filter((entry) => capturedEntryIds.has(String(entry._id)));
  const totalPaid = financialEntries.reduce((sum, entry) => sum + entry.financials.ownerNet, 0);
  const pendingPayout = financialEntries
    .filter((entry) => entry.payoutStatus !== 'SETTLED')
    .reduce((sum, entry) => sum + entry.financials.ownerNet, 0);
  const totalRefunds = financialEntries.reduce((sum, entry) => sum + entry.financials.refunded, 0);
  const pendingRefunds = financialEntries.reduce((sum, entry) => sum + entry.financials.pendingRefund, 0);

  return sendSuccess(res, {
    message: 'Owner earnings fetched',
    data: { totalPaid, pendingPayout, totalRefunds, pendingRefunds, payments: entries },
  });
});

export const listOperators = asyncHandler(async (req, res) => {
  const operators = await OperatorProfile.find({ ownerId: req.user._id })
    .populate('userId', 'name email phone avatar accountStatus')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, { message: 'Operators fetched', data: await enrichOperatorAvailability(operators) });
});

export const createOperator = asyncHandler(async (req, res) => {
  const { name, email, mobileNumber, password, licenseNumber, experienceYears, village, hourlyRate } = req.body;
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw new ApiError(409, 'A user with this email already exists');

  const tempPassword = password || `Dharti@${Math.floor(1000 + Math.random() * 9000)}`;
  const passwordHash = await bcrypt.hash(tempPassword, 10);

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    phone: mobileNumber,
    passwordHash,
    role: ROLES.OPERATOR,
    roleSelected: true,
    profileCompleted: true,
  });

  const profile = await OperatorProfile.create({
    userId: user._id,
    ownerId: req.user._id,
    mobileNumber,
    hourlyRate: Number(hourlyRate || 0),
    profileDetails: {
      licenseNumber: licenseNumber || '',
      experienceYears: experienceYears || 0,
      village: village || '',
    },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Operator account created',
    data: { user: { _id: user._id, name: user.name, email: user.email, phone: user.phone }, profile },
  });
});

// Maintenance, Breakdown, Fuel, Expenses, Spare Parts
export const listMaintenance = asyncHandler(async (req, res) => {
  const records = await MaintenanceRecord.find({ ownerId: req.user._id })
    .populate('equipmentUnitId', 'assetCode availabilityStatus listingId currentEngineHours serviceIntervalHours')
    .sort({ serviceDate: -1 })
    .lean();
  return sendSuccess(res, { message: 'Maintenance records fetched', data: records });
});

export const createMaintenance = asyncHandler(async (req, res) => {
  const unit = await EquipmentUnit.findOne({ _id: req.body.equipmentUnitId, ownerId: req.user._id });
  if (!unit) throw new ApiError(404, 'Equipment unit not found');

  const maintenanceStartAt = new Date(req.body.maintenanceStartAt || req.body.serviceDate || Date.now());
  const maintenanceEndAt = req.body.maintenanceEndAt
    ? new Date(req.body.maintenanceEndAt)
    : req.body.status === 'IN_PROGRESS'
      ? null
      : new Date(maintenanceStartAt.getTime() + Math.max(1, Number(req.body.downtimeHours || 24)) * 60 * 60 * 1000);
  const record = await MaintenanceRecord.create({
    ...req.body,
    maintenanceStartAt,
    maintenanceEndAt,
    ownerId: req.user._id,
  });
  broadcastAvailabilityUpdate({ equipmentId: unit.listingId, ownerId: req.user._id });

  if (req.body.maintenanceType === 'BREAKDOWN') {
    unit.availabilityStatus = record.status === 'COMPLETED'
      ? UNIT_AVAILABILITY.AVAILABLE
      : UNIT_AVAILABILITY.BREAKDOWN;
    if (record.status === 'COMPLETED') {
      unit.lastServiceDate = req.body.serviceDate || new Date();
      unit.lastServiceEngineHours = Number(req.body.engineHours ?? unit.currentEngineHours);
      if (req.body.serviceIntervalHours) unit.serviceIntervalHours = Number(req.body.serviceIntervalHours);
      if (req.body.nextServiceDueDate) unit.nextServiceDate = req.body.nextServiceDueDate;
    }
    await unit.save();

    const affected = await Booking.find({
      equipmentUnitId: unit._id,
      bookingStatus: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.READY, BOOKING_STATUS.IN_PROGRESS] },
    }).select('_id farmerId bookingNumber');

    record.affectedBookingIds = affected.map((b) => b._id);
    await record.save();

    for (const b of affected) {
      await createNotification({
        userId: b.farmerId,
        title: 'Equipment Breakdown Alert',
        message: `Machine for booking ${b.bookingNumber} reported a breakdown. The rental owner will reschedule or assign a replacement shortly.`,
        type: NOTIFICATION_TYPES.BREAKDOWN_ALERT,
        relatedBookingId: b._id,
        alsoEmail: true,
      });
    }
    if (req.body.mechanicEmail) {
      const safeDescription = String(req.body.description || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
      await sendEmail({
        to: req.body.mechanicEmail,
        subject: `Breakdown repair request: ${unit.assetCode}`,
        text: `A breakdown has been reported for ${unit.assetCode}. Issue: ${req.body.description}. Please contact the rental owner to coordinate service.`,
        html: `<p>A breakdown repair has been requested for equipment <strong>${unit.assetCode}</strong>.</p><p>Issue: ${safeDescription}</p><p>Please contact the rental owner to coordinate service.</p>`,
      });
    }
  } else if (req.body.status === 'COMPLETED') {
    unit.availabilityStatus = UNIT_AVAILABILITY.AVAILABLE;
    unit.lastServiceDate = req.body.serviceDate || new Date();
    unit.lastServiceEngineHours = Number(req.body.engineHours ?? unit.currentEngineHours);
    if (req.body.serviceIntervalHours) unit.serviceIntervalHours = Number(req.body.serviceIntervalHours);
    if (req.body.nextServiceDueDate) unit.nextServiceDate = req.body.nextServiceDueDate;
    await unit.save();
  } else if (req.body.status === 'IN_PROGRESS') {
    unit.availabilityStatus = req.body.maintenanceType === 'BREAKDOWN' ? UNIT_AVAILABILITY.BREAKDOWN : UNIT_AVAILABILITY.MAINTENANCE;
    await unit.save();
  }

  return sendSuccess(res, { statusCode: 201, message: 'Maintenance record saved', data: record });
});

export const updateMaintenance = asyncHandler(async (req, res) => {
  const record = await MaintenanceRecord.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!record) throw new ApiError(404, 'Maintenance record not found');
  const unit = await EquipmentUnit.findOne({ _id: record.equipmentUnitId, ownerId: req.user._id });
  if (!unit) throw new ApiError(404, 'Equipment unit not found');
  Object.assign(record, req.body);
  if (req.body.status === 'IN_PROGRESS') {
    record.maintenanceStartAt = record.maintenanceStartAt || new Date();
    record.maintenanceEndAt = null;
    unit.availabilityStatus = record.maintenanceType === 'BREAKDOWN' ? UNIT_AVAILABILITY.BREAKDOWN : UNIT_AVAILABILITY.MAINTENANCE;
  }
  if (req.body.status === 'COMPLETED' || req.body.status === 'CANCELLED') {
    if (req.body.status === 'COMPLETED') {
      record.serviceDate = new Date();
      unit.lastServiceDate = record.serviceDate;
      unit.lastServiceEngineHours = Number(req.body.engineHours ?? record.engineHours ?? unit.currentEngineHours);
      if (req.body.engineHours !== undefined) record.engineHours = Number(req.body.engineHours);
      if (req.body.serviceIntervalHours) unit.serviceIntervalHours = Number(req.body.serviceIntervalHours);
      if (record.nextServiceDueDate) unit.nextServiceDate = record.nextServiceDueDate;
    }
    const other = await MaintenanceRecord.exists({ _id: { $ne: record._id }, equipmentUnitId: unit._id, status: { $in: ['SCHEDULED', 'IN_PROGRESS'] } });
    const activeBooking = await Booking.exists({ equipmentUnitId: unit._id, bookingStatus: { $in: ACTIVE_HOLD_STATUSES } });
    if (!other && !activeBooking && [UNIT_AVAILABILITY.MAINTENANCE, UNIT_AVAILABILITY.BREAKDOWN].includes(unit.availabilityStatus)) {
      unit.availabilityStatus = UNIT_AVAILABILITY.AVAILABLE;
      unit.activeBookingId = null;
    }
  }
  await Promise.all([record.save(), unit.save()]);
  broadcastAvailabilityUpdate({ equipmentId: unit.listingId, ownerId: req.user._id });
  return sendSuccess(res, { message: 'Maintenance record updated', data: record });
});

export const listExpensesAndFuel = asyncHandler(async (req, res) => {
  const [expenses, fuelLogs, spareParts] = await Promise.all([
    Expense.find({ ownerId: req.user._id }).populate('equipmentUnitId', 'assetCode').sort({ date: -1 }).lean(),
    FuelLog.find({ ownerId: req.user._id })
      .populate('equipmentUnitId', 'assetCode')
      .populate('operatorId', 'name')
      .sort({ date: -1 })
      .lean(),
    SparePart.find({ ownerId: req.user._id }).sort({ name: 1 }).lean(),
  ]);
  return sendSuccess(res, { message: 'Expenses and fuel fetched', data: { expenses, fuelLogs, spareParts } });
});

export const createExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.create({ ...req.body, ownerId: req.user._id });
  return sendSuccess(res, { statusCode: 201, message: 'Expense recorded', data: expense });
});

export const listSpareParts = asyncHandler(async (req, res) => {
  const items = await SparePart.find({ ownerId: req.user._id }).sort({ name: 1 }).lean();
  return sendSuccess(res, { message: 'Spare parts fetched', data: items });
});

export const createSparePart = asyncHandler(async (req, res) => {
  const item = await SparePart.create({ ...req.body, ownerId: req.user._id });
  return sendSuccess(res, { statusCode: 201, message: 'Spare part added', data: item });
});

export const updateSparePart = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid spare part ID');
  const item = await SparePart.findOneAndUpdate({ _id: req.params.id, ownerId: req.user._id }, { $set: req.body }, { new: true, runValidators: true });
  if (!item) throw new ApiError(404, 'Spare part not found');
  return sendSuccess(res, { message: 'Spare part updated', data: item });
});

export const deleteSparePart = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid spare part ID');
  const item = await SparePart.findOneAndDelete({ _id: req.params.id, ownerId: req.user._id });
  if (!item) throw new ApiError(404, 'Spare part not found');
  return sendSuccess(res, { message: 'Spare part deleted', data: item });
});

export const listSubsidyClaims = asyncHandler(async (req, res) => {
  const claims = await SubsidyClaim.find({ ownerId: req.user._id }).populate('equipmentUnitId', 'assetCode listingId').sort({ createdAt: -1 }).lean();
  return sendSuccess(res, { message: 'Subsidy claims fetched', data: claims });
});

export const createSubsidyClaim = asyncHandler(async (req, res) => {
  const unit = await EquipmentUnit.findOne({ _id: req.body.equipmentUnitId, ownerId: req.user._id }).select('_id').lean();
  if (!unit) throw new ApiError(404, 'Equipment unit not found');
  const claim = await SubsidyClaim.create({ ...req.body, ownerId: req.user._id, status: req.body.status || 'DRAFT' });
  return sendSuccess(res, { statusCode: 201, message: 'Subsidy claim saved', data: claim });
});

export const updateSubsidyClaim = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid subsidy claim ID');
  const update = { ...req.body };
  if (update.status === 'SUBMITTED' && !update.submittedAt) update.submittedAt = new Date();
  if (update.status === 'RECEIVED' && !update.receivedAt) update.receivedAt = new Date();
  const claim = await SubsidyClaim.findOneAndUpdate({ _id: req.params.id, ownerId: req.user._id }, { $set: update }, { new: true, runValidators: true });
  if (!claim) throw new ApiError(404, 'Subsidy claim not found');
  return sendSuccess(res, { message: 'Subsidy claim updated', data: claim });
});

export const createFuelLog = asyncHandler(async (req, res) => {
  const totalAmount = Number((req.body.litres * req.body.pricePerLitre).toFixed(2));
  const log = await FuelLog.create({
    ...req.body,
    ownerId: req.user._id,
    totalAmount,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Fuel log recorded', data: log });
});
