import {
  ACCOUNT_STATUS,
  EQUIPMENT_STATUS,
  NOTIFICATION_TYPES,
  PAYMENT_STATUS,
  ROLES,
  VERIFICATION_STATUS,
} from '../constants/index.js';
import {
  AuditLog,
  Booking,
  EquipmentCategory,
  EquipmentListing,
  OperatorProfile,
  OwnerProfile,
  Payment,
  User,
} from '../models/index.js';
import { logAudit } from '../services/audit.service.js';
import { getPrivateDocumentSignedUrl } from '../services/cloudinary.service.js';
import { createNotification } from '../services/notification.service.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

export const getAdminDashboard = asyncHandler(async (_req, res) => {
  const [
    totalFarmers,
    totalOwners,
    totalOperators,
    totalEquipment,
    totalBookings,
    pendingOwners,
    pendingEquipment,
    paidPayments,
    recentBookings,
    auditLogs,
  ] = await Promise.all([
    User.countDocuments({ role: ROLES.FARMER }),
    User.countDocuments({ role: ROLES.OWNER }),
    User.countDocuments({ role: ROLES.OPERATOR }),
    EquipmentListing.countDocuments(),
    Booking.countDocuments(),
    OwnerProfile.countDocuments({ verificationStatus: VERIFICATION_STATUS.PENDING }),
    EquipmentListing.countDocuments({ status: EQUIPMENT_STATUS.PENDING_APPROVAL }),
    Payment.find({ status: PAYMENT_STATUS.PAID }).select('amount paidAt createdAt').lean(),
    Booking.find()
      .populate('equipmentId', 'name')
      .populate('farmerId', 'name')
      .populate('ownerId', 'name')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    AuditLog.find().populate('actorId', 'name role').sort({ createdAt: -1 }).limit(12).lean(),
  ]);

  const totalRevenue = paidPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

  return sendSuccess(res, {
    message: 'Admin dashboard fetched',
    data: {
      stats: {
        totalFarmers,
        totalOwners,
        totalOperators,
        totalEquipment,
        totalBookings,
        totalPayments: paidPayments.length,
        totalRevenue,
        pendingOwners,
        pendingEquipment,
      },
      recentBookings,
      auditLogs,
    },
  });
});

export const listFarmers = asyncHandler(async (_req, res) => {
  const farmers = await User.find({ role: ROLES.FARMER }).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, { message: 'Farmers fetched', data: farmers });
});

export const listOwners = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = status ? { verificationStatus: status } : {};
  const owners = await OwnerProfile.find(filter)
    .populate('userId', 'name email phone accountStatus createdAt')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, { message: 'Rental owners fetched', data: owners });
});

export const getOwnerVerificationDocuments = asyncHandler(async (req, res) => {
  const owner = await OwnerProfile.findById(req.params.id)
    .select('+documents.gstCertificate +documents.businessRegistration +documents.optionalDoc +taxDetails.gstin +taxDetails.pan')
    .populate('userId', 'name email phone')
    .lean();
  if (!owner) throw new ApiError(404, 'Owner profile not found');

  const signedDocs = {};
  for (const key of ['gstCertificate', 'businessRegistration', 'optionalDoc']) {
    const doc = owner.documents?.[key];
    if (doc?.publicId) {
      signedDocs[key] = {
        ...doc,
        signedUrl: getPrivateDocumentSignedUrl(doc.publicId, doc.secureUrl?.endsWith('.pdf') ? 'raw' : 'image'),
      };
    }
  }
  return sendSuccess(res, { message: 'Verification documents fetched', data: { owner, signedDocs } });
});

export const verifyOwner = asyncHandler(async (req, res) => {
  const { decision, rejectionReason = '' } = req.body;
  if (!['APPROVED', 'REJECTED'].includes(decision)) {
    throw new ApiError(400, 'Decision must be APPROVED or REJECTED');
  }
  const owner = await OwnerProfile.findById(req.params.id);
  if (!owner) throw new ApiError(404, 'Owner profile not found');

  owner.verificationStatus = decision;
  owner.rejectionReason = decision === 'REJECTED' ? rejectionReason : '';
  owner.verifiedAt = new Date();
  owner.verifiedBy = req.user._id;
  await owner.save();

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: `OWNER_${decision}`,
    resourceType: 'OwnerProfile',
    resourceId: owner._id,
    metadata: { rejectionReason },
  });

  await createNotification({
    userId: owner.userId,
    title: decision === 'APPROVED' ? 'Business Account Approved!' : 'Business Verification Needs Updates',
    message:
      decision === 'APPROVED'
        ? 'Your rental business is approved. You can now list equipment on Dharti Agri Rental.'
        : `Your verification was rejected. Reason: ${rejectionReason || 'Please review your documents.'}`,
    type: NOTIFICATION_TYPES.OWNER_VERIFICATION,
    alsoEmail: true,
  });

  return sendSuccess(res, { message: `Owner ${decision.toLowerCase()} successfully`, data: owner });
});

export const listAdminOperators = asyncHandler(async (_req, res) => {
  const operators = await OperatorProfile.find()
    .populate('userId', 'name email phone accountStatus')
    .populate('ownerId', 'name email')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, { message: 'Operators fetched', data: operators });
});

export const listAdminEquipment = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = status ? { status } : {};
  const equipment = await EquipmentListing.find(filter)
    .populate('categoryId', 'name')
    .populate('ownerId', 'name email')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, { message: 'Equipment fetched', data: equipment });
});

export const approveEquipment = asyncHandler(async (req, res) => {
  const { decision, rejectionReason = '', isFeatured } = req.body;
  if (!['APPROVED', 'REJECTED'].includes(decision)) {
    throw new ApiError(400, 'Decision must be APPROVED or REJECTED');
  }

  const listing = await EquipmentListing.findById(req.params.id);
  if (!listing) throw new ApiError(404, 'Equipment listing not found');

  listing.status = decision;
  listing.rejectionReason = decision === 'REJECTED' ? rejectionReason : '';
  listing.approvedAt = new Date();
  listing.approvedBy = req.user._id;
  if (typeof isFeatured === 'boolean') listing.isFeatured = isFeatured;
  await listing.save();

  await createNotification({
    userId: listing.ownerId,
    title: `Equipment ${decision}: ${listing.name}`,
    message:
      decision === 'APPROVED'
        ? `${listing.name} is now live on the Dharti Agri Rental marketplace.`
        : `${listing.name} was rejected. Reason: ${rejectionReason}`,
    type: NOTIFICATION_TYPES.EQUIPMENT_APPROVAL,
    alsoEmail: true,
    idempotencyKey: `equipment-decision-${listing._id}-${decision}`,
  });

  return sendSuccess(res, { message: `Equipment ${decision.toLowerCase()}`, data: listing });
});

export const createCategory = asyncHandler(async (req, res) => {
  const { name, slug, description = '', image = '', icon = 'Tractor', sortOrder = 0 } = req.body;
  const finalSlug = (slug || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const category = await EquipmentCategory.create({ name, slug: finalSlug, description, image, icon, sortOrder });
  return sendSuccess(res, { statusCode: 201, message: 'Category created', data: category });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await EquipmentCategory.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true }).lean();
  if (!category) throw new ApiError(404, 'Category not found');
  return sendSuccess(res, { message: 'Category updated', data: category });
});

export const listAdminBookings = asyncHandler(async (_req, res) => {
  const bookings = await Booking.find()
    .populate('equipmentId', 'name')
    .populate('farmerId', 'name phone')
    .populate('ownerId', 'name phone')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return sendSuccess(res, { message: 'Bookings fetched', data: bookings });
});

export const listAdminPayments = asyncHandler(async (_req, res) => {
  const payments = await Payment.find()
    .populate('bookingId', 'bookingNumber')
    .populate('farmerId', 'name email')
    .populate('ownerId', 'name email')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return sendSuccess(res, { message: 'Payments fetched', data: payments });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { accountStatus } = req.body;
  if (!Object.values(ACCOUNT_STATUS).includes(accountStatus)) {
    throw new ApiError(400, 'Invalid account status');
  }
  const user = await User.findByIdAndUpdate(req.params.id, { $set: { accountStatus } }, { new: true }).lean();
  if (!user) throw new ApiError(404, 'User not found');

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: `USER_STATUS_${accountStatus}`,
    resourceType: 'User',
    resourceId: user._id,
  });

  return sendSuccess(res, { message: 'User status updated', data: user });
});

export const getAdminReports = asyncHandler(async (_req, res) => {
  const [revenueByStatus, bookingsByStatus] = await Promise.all([
    Payment.aggregate([
      { $group: { _id: '$status', totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Booking.aggregate([
      { $group: { _id: '$bookingStatus', count: { $sum: 1 } } },
    ]),
  ]);

  return sendSuccess(res, {
    message: 'Reports generated',
    data: { revenueByStatus, bookingsByStatus },
  });
});
