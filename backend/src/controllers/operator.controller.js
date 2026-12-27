import { BOOKING_STATUS, BOOKING_TRANSITIONS, UNIT_AVAILABILITY } from '../constants/index.js';
import { Booking, EquipmentUnit, Expense, FuelLog, JobLog, OperatorAssignment, OperatorProfile } from '../models/index.js';
import { CLOUDINARY_FOLDERS, uploadBufferToCloudinary } from '../services/cloudinary.service.js';
import { broadcastAvailabilityUpdate, broadcastOperatorStatusUpdate } from '../services/realtime.service.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

export const getOperatorDashboard = asyncHandler(async (req, res) => {
  const operatorId = req.user._id;
  const [profile, assignments, fuelLogs] = await Promise.all([
    OperatorProfile.findOne({ userId: operatorId }).lean(),
    Booking.find({ operatorId })
      .populate('equipmentId', 'name images location')
      .populate('equipmentUnitId', 'assetCode')
      .populate('farmerId', 'name phone')
      .populate('fieldId', 'fieldName village district areaAcres coordinates')
      .sort({ startDate: 1 })
      .lean(),
    FuelLog.find({ operatorId }).sort({ date: -1 }).limit(10).lean(),
  ]);

  const activeJobs = assignments.filter((b) =>
    [BOOKING_STATUS.READY, BOOKING_STATUS.ON_THE_WAY, BOOKING_STATUS.IN_PROGRESS].includes(b.bookingStatus)
  );
  const completedJobs = assignments.filter((b) =>
    [BOOKING_STATUS.RETURNED, BOOKING_STATUS.COMPLETED].includes(b.bookingStatus)
  );

  return sendSuccess(res, {
    message: 'Operator dashboard fetched',
    data: {
      profile,
      stats: {
        totalAssigned: assignments.length,
        activeJobs: activeJobs.length,
        completedJobs: completedJobs.length,
        totalFuelEntries: fuelLogs.length,
      },
      activeJobs,
      recentJobs: assignments.slice(0, 8),
    },
  });
});

export const listOperatorJobs = asyncHandler(async (req, res) => {
  const jobs = await Booking.find({ operatorId: req.user._id })
    .populate('equipmentId', 'name images pricing location')
    .populate('equipmentUnitId', 'assetCode currentEngineHours')
    .populate('farmerId', 'name phone')
    .populate('fieldId', 'fieldName village district state areaAcres cropType coordinates coordinatesCaptured')
    .sort({ startDate: -1 })
    .lean();
  return sendSuccess(res, { message: 'Operator jobs fetched', data: jobs });
});

export const getOperatorJobById = asyncHandler(async (req, res) => {
  const job = await Booking.findOne({ _id: req.params.id, operatorId: req.user._id })
    .populate('equipmentId', 'name images pricing location')
    .populate('equipmentUnitId', 'assetCode currentEngineHours')
    .populate('farmerId', 'name phone')
    .populate('fieldId', 'fieldName village district state areaAcres cropType coordinates coordinatesCaptured')
    .lean();
  if (!job) throw new ApiError(404, 'Assigned job not found');
  const jobLog = await JobLog.findOne({ bookingId: job._id }).lean();
  return sendSuccess(res, { message: 'Job fetched', data: { job, jobLog } });
});

export const updateOperatorJobStatus = asyncHandler(async (req, res) => {
  const { status, note = '' } = req.body;
  const booking = await Booking.findOne({ _id: req.params.id, operatorId: req.user._id });
  if (!booking) throw new ApiError(404, 'Assigned job not found');
  const operatorStatuses = [BOOKING_STATUS.ON_THE_WAY, BOOKING_STATUS.IN_PROGRESS, BOOKING_STATUS.RETURN_PENDING];
  if (!operatorStatuses.includes(status) || !(BOOKING_TRANSITIONS[booking.bookingStatus] || []).includes(status)) {
    throw new ApiError(400, `Operator cannot transition booking from ${booking.bookingStatus} to ${status}`);
  }

  booking.bookingStatus = status;
  booking.statusHistory.push({ status, note, changedBy: req.user._id });
  await booking.save();
  broadcastAvailabilityUpdate({ equipmentId: booking.equipmentId, ownerId: booking.ownerId, bookingStatus: booking.bookingStatus });
  broadcastOperatorStatusUpdate({
    operatorId: req.user._id,
    ownerId: booking.ownerId,
    status: [BOOKING_STATUS.RETURNED, BOOKING_STATUS.COMPLETED].includes(status) ? 'AVAILABLE' : 'BOOKED',
  });

  const mapAssignStatus = {
    [BOOKING_STATUS.ON_THE_WAY]: 'EN_ROUTE',
    [BOOKING_STATUS.IN_PROGRESS]: 'IN_PROGRESS',
    [BOOKING_STATUS.RETURNED]: 'COMPLETED',
    [BOOKING_STATUS.COMPLETED]: 'COMPLETED',
  };
  if (mapAssignStatus[status]) {
    await OperatorAssignment.updateOne(
      { bookingId: booking._id, operatorId: req.user._id },
      { $set: { status: mapAssignStatus[status] } }
    );
  }
  if (status === BOOKING_STATUS.IN_PROGRESS) {
    await JobLog.findOneAndUpdate(
      { bookingId: booking._id },
      { $setOnInsert: { bookingId: booking._id, operatorId: req.user._id, equipmentUnitId: booking.equipmentUnitId, startedAt: new Date(), status: 'IN_PROGRESS' } },
      { upsert: true, new: true }
    );
    await EquipmentUnit.updateOne(
      { _id: booking.equipmentUnitId },
      { $set: { availabilityStatus: UNIT_AVAILABILITY.IN_USE, activeBookingId: booking._id } }
    );
  }

  return sendSuccess(res, { message: 'Job status updated', data: booking });
});

export const addOperatorFuelLog = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, operatorId: req.user._id });
  if (!booking) throw new ApiError(404, 'Assigned job not found');

  const totalAmount = Number((req.body.litres * req.body.pricePerLitre).toFixed(2));
  const log = await FuelLog.create({
    bookingId: booking._id,
    equipmentUnitId: booking.equipmentUnitId,
    ownerId: booking.ownerId,
    operatorId: req.user._id,
    litres: req.body.litres,
    pricePerLitre: req.body.pricePerLitre,
    totalAmount,
    date: req.body.date || new Date(),
    notes: req.body.notes || '',
  });
  return sendSuccess(res, { statusCode: 201, message: 'Fuel entry recorded', data: log });
});

export const submitJobCompletion = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, operatorId: req.user._id });
  if (!booking) throw new ApiError(404, 'Assigned job not found');
  if (booking.bookingStatus !== BOOKING_STATUS.IN_PROGRESS) {
    throw new ApiError(400, 'Job completion can only be submitted for an in-progress booking');
  }
  const existingJobLog = await JobLog.findOne({ bookingId: booking._id });
  if (existingJobLog?.status === 'COMPLETED' || existingJobLog?.status === 'CONFIRMED') {
    throw new ApiError(409, 'A completion record has already been submitted for this booking');
  }
  const startMeterReading = Number(req.body.startMeterReading);
  const endMeterReading = Number(req.body.endMeterReading);
  const areaCovered = Number(req.body.areaCovered);
  if (![startMeterReading, endMeterReading, areaCovered].every(Number.isFinite) || startMeterReading < 0 || endMeterReading <= startMeterReading || areaCovered <= 0) {
    throw new ApiError(400, 'Enter valid meter readings and a positive area in acres');
  }

  const completionImages = [];
  if (Array.isArray(req.files) && req.files.length > 0) {
    for (const file of req.files) {
      const uploaded = await uploadBufferToCloudinary(file.buffer, { folder: CLOUDINARY_FOLDERS.COMPLETION });
      completionImages.push(uploaded);
    }
  }

  const jobLog = await JobLog.findOneAndUpdate(
    { bookingId: booking._id },
    {
      $set: {
        bookingId: booking._id,
        operatorId: req.user._id,
        equipmentUnitId: booking.equipmentUnitId,
        startMeterReading,
        endMeterReading,
        areaCovered,
        notes: req.body.notes || '',
        endedAt: new Date(),
        status: 'COMPLETED',
        ...(completionImages.length ? { completionImages } : {}),
      },
    },
    { upsert: true, new: true }
  );

  booking.bookingStatus = BOOKING_STATUS.RETURN_PENDING;
  booking.statusHistory.push({ status: BOOKING_STATUS.RETURN_PENDING, note: 'Operator submitted job completion', changedBy: req.user._id });
  await booking.save();
  await EquipmentUnit.updateOne({ _id: booking.equipmentUnitId }, { $max: { currentEngineHours: endMeterReading } });
  const operatorProfile = await OperatorProfile.findOne({ userId: req.user._id }).select('hourlyRate').lean();
  const hourlyRate = Number(operatorProfile?.hourlyRate || 0);
  const hoursWorked = Number((endMeterReading - startMeterReading).toFixed(2));
  if (hourlyRate > 0 && hoursWorked > 0) {
    await Expense.create({
      ownerId: booking.ownerId,
      equipmentUnitId: booking.equipmentUnitId,
      operatorId: req.user._id,
      category: 'OPERATOR_WAGES',
      amount: Number((hoursWorked * hourlyRate).toFixed(2)),
      description: `Operator wages for booking ${booking.bookingNumber}`,
      hoursWorked,
      hourlyRate,
      date: new Date(),
    });
  }
  broadcastAvailabilityUpdate({ equipmentId: booking.equipmentId, ownerId: booking.ownerId, bookingStatus: booking.bookingStatus });
  broadcastOperatorStatusUpdate({ operatorId: req.user._id, ownerId: booking.ownerId, status: 'BOOKED' });

  return sendSuccess(res, { message: 'Job completion submitted', data: jobLog });
});
