import { z } from 'zod';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS, EQUIPMENT_STATUS, ROLES } from '../constants/index.js';
import {
  Booking,
  EquipmentCategory,
  EquipmentListing,
  FarmerProfile,
  OwnerProfile,
  User,
} from '../models/index.js';
import {
  calculateBillableQuantity,
  calculateBookingPricing,
  countAvailableUnits,
} from '../services/booking.service.js';
import { askDhartiAI } from '../services/ai.service.js';
import { validateAiActionForRole } from '../services/ai.actions.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

const messagesSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(2000),
  })).min(1).max(12),
});

const needsAuthentication = new Set([
  'READ_MY_PROFILE',
  'READ_MY_BOOKINGS',
  'READ_MY_EQUIPMENT',
  'READ_ADMIN_REVIEW_QUEUE',
]);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const formatDate = (value) =>
  new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(value));
const formatMoney = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value || 0));

async function findEquipment(payload) {
  const activeOwnerIds = await User.find({
    role: ROLES.OWNER,
    accountStatus: ACCOUNT_STATUS.ACTIVE,
  }).distinct('_id');
  if (!activeOwnerIds.length) return 'No active equipment listings were found.';

  const filter = {
    ownerId: { $in: activeOwnerIds },
    status: EQUIPMENT_STATUS.APPROVED,
  };
  if (payload.categorySlug) {
    const category = await EquipmentCategory.findOne({
      slug: payload.categorySlug,
      isActive: true,
    }).select('_id').lean();
    if (!category) return 'I could not find an active equipment category with that name.';
    filter.categoryId = category._id;
  }
  if (payload.search) {
    const term = new RegExp(escapeRegex(payload.search), 'i');
    filter.$or = [
      { name: term },
      { brand: term },
      { model: term },
      { equipmentCode: term },
    ];
  }
  if (payload.location) {
    const locationTerm = new RegExp(escapeRegex(payload.location), 'i');
    const locationMatch = {
      $or: [
        { 'location.village': locationTerm },
        { 'location.district': locationTerm },
        { 'location.state': locationTerm },
      ],
    };
    filter.$and = [...(filter.$and || []), locationMatch];
  }

  const listings = await EquipmentListing.find(filter)
    .populate('categoryId', 'name')
    .sort({ createdAt: -1 })
    .limit(payload.limit || 5)
    .lean();
  if (!listings.length) return 'No approved listings matched those equipment and location filters.';

  const now = new Date();
  const shortlyAfter = new Date(now.getTime() + 1000);
  const rows = await Promise.all(listings.map(async (listing) => {
    const availableUnits = await countAvailableUnits({
      listingId: listing._id,
      startDate: now,
      endDate: shortlyAfter,
    });
    const place = [listing.location?.village, listing.location?.district, listing.location?.state]
      .filter(Boolean)
      .join(', ');
    return `• ${listing.name} (${listing.equipmentCode}) — ${listing.categoryId?.name || 'Equipment'}; ${formatMoney(listing.pricing?.amount)} / ${listing.pricing?.unit || 'rental unit'}; ${availableUnits} unit(s) currently available${place ? `; ${place}` : ''}.`;
  }));
  return `Live marketplace results:\n${rows.join('\n')}`;
}

async function readUserProfile(user) {
  const userDetails = await User.findById(user._id).select('name email phone role profileCompleted').lean();
  const lines = [
    `Name: ${userDetails?.name || 'Not set'}`,
    `Email: ${userDetails?.email || 'Not set'}`,
    `Phone: ${userDetails?.phone || 'Not set'}`,
    `Role: ${userDetails?.role || user.role}`,
    `Profile completed: ${userDetails?.profileCompleted ? 'Yes' : 'No'}`,
  ];

  if (user.role === ROLES.FARMER) {
    const profile = await FarmerProfile.findOne({ userId: user._id })
      .select('village district state pincode totalLandAreaAcres preferredCrops farmDetails preferredLanguage')
      .lean();
    if (profile) {
      lines.push(
        `Location: ${[profile.village, profile.district, profile.state, profile.pincode].filter(Boolean).join(', ') || 'Not set'}`,
        `Land area: ${profile.totalLandAreaAcres ?? 0} acres`,
        `Preferred crops: ${profile.preferredCrops?.join(', ') || 'Not set'}`,
        `Preferred language: ${profile.preferredLanguage || 'Not set'}`
      );
    }
  } else if (user.role === ROLES.OWNER) {
    const profile = await OwnerProfile.findOne({ userId: user._id })
      .select('businessDetails.businessName businessDetails.category businessDetails.description address.street address.village address.district address.state address.pincode address.serviceRadiusKm serviceAreas')
      .lean();
    if (profile) {
      lines.push(
        `Business: ${profile.businessDetails?.businessName || 'Not set'}`,
        `Category: ${profile.businessDetails?.category || 'Not set'}`,
        `Address: ${[profile.address?.street, profile.address?.village, profile.address?.district, profile.address?.state, profile.address?.pincode].filter(Boolean).join(', ') || 'Not set'}`,
        `Service radius: ${profile.address?.serviceRadiusKm ?? 'Not set'} km`,
        `Service areas: ${profile.serviceAreas?.join(', ') || 'Not set'}`
      );
    }
  }

  return `Your Dharti profile:\n${lines.map((line) => `• ${line}`).join('\n')}`;
}

async function readMyBookings(user) {
  const filter = user.role === ROLES.OWNER ? { ownerId: user._id } : { farmerId: user._id };
  const bookings = await Booking.find(filter)
    .select('bookingNumber bookingStatus paymentStatus startDate endDate createdAt')
    .populate('equipmentId', 'name')
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();
  if (!bookings.length) return 'No bookings were found for your account.';
  const rows = bookings.map((booking) =>
    `• ${booking.bookingNumber}: ${booking.equipmentId?.name || 'Equipment'}; ${booking.bookingStatus}; payment ${booking.paymentStatus}; ${formatDate(booking.startDate)} to ${formatDate(booking.endDate)}.`
  );
  return `Your recent bookings:\n${rows.join('\n')}`;
}

async function readMyEquipment(user) {
  const listings = await EquipmentListing.find({ ownerId: user._id })
    .select('name equipmentCode status pricing location')
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();
  if (!listings.length) return 'You do not have any equipment listings yet.';
  const rows = listings.map((listing) => {
    const place = [listing.location?.district, listing.location?.state].filter(Boolean).join(', ');
    return `• ${listing.name} (${listing.equipmentCode}); ${listing.status}; ${formatMoney(listing.pricing?.amount)} / ${listing.pricing?.unit || 'rental unit'}${place ? `; ${place}` : ''}.`;
  });
  return `Your equipment listings:\n${rows.join('\n')}`;
}

async function readAdminReviewQueue() {
  const listings = await EquipmentListing.find({ status: EQUIPMENT_STATUS.PENDING_APPROVAL })
    .select('name equipmentCode status createdAt')
    .sort({ createdAt: 1 })
    .limit(10)
    .lean();
  if (!listings.length) return 'There are no equipment listings waiting for review.';
  return `Equipment listings waiting for review:\n${listings.map((item) => `• ${item.name} (${item.equipmentCode}), submitted ${formatDate(item.createdAt)}.`).join('\n')}`;
}

async function readAction(user, action) {
  if (action.type === 'FIND_EQUIPMENT') return findEquipment(action.payload);
  if (action.type === 'READ_MY_PROFILE') return readUserProfile(user);
  if (action.type === 'READ_MY_BOOKINGS') return readMyBookings(user);
  if (action.type === 'READ_MY_EQUIPMENT') return readMyEquipment(user);
  if (action.type === 'READ_ADMIN_REVIEW_QUEUE') return readAdminReviewQueue();
  return null;
}

async function prepareWriteAction(user, action) {
  const { type, payload } = action;
  if (type === 'UPDATE_FARMER_PROFILE') {
    return {
      type,
      payload,
      title: 'Update farmer profile',
      description: 'These profile changes will be saved after you confirm.',
    };
  }
  if (type === 'UPDATE_OWNER_PROFILE') {
    return {
      type,
      payload,
      title: 'Update rental owner profile',
      description: 'These business and contact details will be saved after you confirm.',
    };
  }
  if (type === 'CREATE_OWNER_EQUIPMENT') {
    const category = await EquipmentCategory.findOne({ _id: payload.categoryId, isActive: true }).select('_id').lean();
    if (!category) throw new ApiError(400, 'The proposed equipment category is no longer active. Ask DHARTI AI to try again.');
    return {
      type,
      payload,
      title: `Create equipment listing: ${payload.name}`,
      description: 'Confirming creates this listing and its initial inventory. The listing may become visible immediately; add equipment photos from the owner dashboard.',
    };
  }
  if (type === 'UPDATE_OWNER_EQUIPMENT') {
    const listing = await EquipmentListing.findOne({
      ownerId: user._id,
      equipmentCode: payload.equipmentCode,
    }).select('_id name equipmentCode').lean();
    if (!listing) throw new ApiError(404, 'No equipment listing with that code belongs to your account.');
    return {
      type,
      payload: { equipmentId: String(listing._id), changes: payload.changes },
      title: `Update equipment listing: ${listing.name}`,
      description: `Review the requested changes for ${listing.equipmentCode}.`,
    };
  }
  if (type === 'REQUEST_BOOKING') {
    const startDate = new Date(payload.startDate);
    const endDate = new Date(payload.endDate);
    if (endDate <= startDate) throw new ApiError(400, 'Booking end date must be after its start date.');
    if (startDate < new Date(Date.now() - 5 * 60 * 1000)) {
      throw new ApiError(400, 'Booking start date cannot be in the past.');
    }
    const listing = await EquipmentListing.findOne({
      _id: payload.equipmentId,
      status: EQUIPMENT_STATUS.APPROVED,
    }).select('name pricing ownerId deliveryAvailable').lean();
    if (!listing) throw new ApiError(404, 'That equipment listing is not available for booking.');
    const activeOwner = await User.exists({
      _id: listing.ownerId,
      role: ROLES.OWNER,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
    });
    if (!activeOwner) throw new ApiError(404, 'That equipment listing is not available for booking.');
    if (payload.deliveryRequested && !listing.deliveryAvailable) {
      throw new ApiError(400, 'Delivery is not available for that equipment listing.');
    }
    const availableUnits = await countAvailableUnits({
      listingId: listing._id,
      startDate,
      endDate,
    });
    if (!availableUnits) throw new ApiError(409, 'That equipment is already booked for the selected period.');
    const billableQuantity = calculateBillableQuantity({
      rentalUnit: listing.pricing.unit,
      startDate,
      endDate,
      requestedQuantity: payload.quantity,
    });
    const groupDiscountPercent =
      payload.groupBooking?.isGroup && (payload.groupBooking.memberCount || 0) >= 3 ? 5 : 0;
    const pricing = calculateBookingPricing({
      listing,
      quantity: billableQuantity,
      deliveryRequested: payload.deliveryRequested,
      groupDiscountPercent,
    });
    return {
      type,
      payload,
      title: `Request ${listing.name}`,
      description: `Confirming creates a ${env.bookingHoldMinutes}-minute temporary hold for ${payload.startDate} through ${payload.endDate}. Estimated total at the rental owner's current rate: ${formatMoney(pricing.totalAmount)} (including applicable delivery, deposit, and tax). It does not charge you; the amount and availability are checked again when submitted. Complete payment from your bookings page within the hold window.`,
    };
  }
  if (type === 'ADMIN_SET_LISTING_VISIBILITY') {
    const listing = await EquipmentListing.findOne({ equipmentCode: payload.equipmentCode })
      .select('_id name equipmentCode status')
      .lean();
    if (!listing) throw new ApiError(404, 'No equipment listing was found with that code.');
    return {
      type,
      payload: { equipmentId: String(listing._id), action: payload.action },
      title: `${payload.action === 'PAUSE' ? 'Pause' : 'Unpause'} listing: ${listing.name}`,
      description: 'This Super Admin moderation action will be recorded in the audit log.',
    };
  }
  if (type === 'ADMIN_REVIEW_LISTING') {
    const listing = await EquipmentListing.findOne({
      equipmentCode: payload.equipmentCode,
      status: EQUIPMENT_STATUS.PENDING_APPROVAL,
    }).select('_id name equipmentCode status').lean();
    if (!listing) throw new ApiError(404, 'No equipment listing waiting for review was found with that code.');
    return {
      type,
      payload: {
        equipmentId: String(listing._id),
        decision: payload.decision,
        ...(payload.rejectionReason ? { rejectionReason: payload.rejectionReason } : {}),
        ...(payload.isFeatured !== undefined ? { isFeatured: payload.isFeatured } : {}),
      },
      title: `${payload.decision === 'APPROVED' ? 'Approve' : 'Reject'} listing: ${listing.name}`,
      description: payload.decision === 'REJECTED'
        ? `Rejection reason: ${payload.rejectionReason} This Super Admin action will be recorded in the audit log.`
        : 'This Super Admin approval will be recorded in the audit log.',
    };
  }
  if (type === 'ADMIN_SET_OWNER_STATUS') {
    const owner = await User.findOne({ email: payload.email, role: ROLES.OWNER })
      .select('_id name email accountStatus')
      .lean();
    if (!owner) throw new ApiError(404, 'No rental owner account was found with that email.');
    const ownerProfile = await OwnerProfile.findOne({ userId: owner._id }).select('_id').lean();
    if (!ownerProfile) throw new ApiError(404, 'No rental owner profile was found for that account.');
    return {
      type,
      payload: { ownerId: String(ownerProfile._id), accountStatus: payload.accountStatus },
      title: `${payload.accountStatus === ACCOUNT_STATUS.SUSPENDED ? 'Suspend' : 'Activate'} owner: ${owner.name}`,
      description: `${owner.email} will be ${payload.accountStatus === ACCOUNT_STATUS.SUSPENDED ? 'suspended' : 'activated'}. This Super Admin action will be recorded in the audit log.`,
    };
  }
  return null;
}

export const chatWithDhartiAI = asyncHandler(async (req, res) => {
  const parsed = messagesSchema.safeParse(req.body);
  if (!parsed.success) throw new ApiError(400, 'Send up to 12 recent chat messages, each under 2,000 characters.');
  if (parsed.data.messages.at(-1).role !== 'user') throw new ApiError(400, 'The latest chat message must be from the user.');

  const role = Object.values(ROLES).includes(req.user?.role) ? req.user.role : 'GUEST';
  const categories = role === ROLES.OWNER
    ? await EquipmentCategory.find({ isActive: true }).select('_id name slug').lean()
    : [];
  const response = await askDhartiAI({
    messages: parsed.data.messages,
    role,
    categories: categories.map((category) => ({
      categoryId: String(category._id),
      name: category.name,
      slug: category.slug,
    })),
  });

  const action = validateAiActionForRole(role, response.action);
  if (!action) {
    const answer = response.action
      ? `${response.answer}\n\nSign in with the appropriate Dharti role to use that account action.`
      : response.answer;
    return sendSuccess(res, { message: 'DHARTI AI replied', data: { answer, action: null } });
  }

  if (needsAuthentication.has(action.type) && !req.user) {
    return sendSuccess(res, {
      message: 'DHARTI AI replied',
      data: { answer: 'Please sign in to view account-specific information.', action: null },
    });
  }

  if ([
    'FIND_EQUIPMENT',
    'READ_MY_PROFILE',
    'READ_MY_BOOKINGS',
    'READ_MY_EQUIPMENT',
    'READ_ADMIN_REVIEW_QUEUE',
  ].includes(action.type)) {
    const answer = await readAction(req.user, action);
    return sendSuccess(res, {
      message: 'DHARTI AI replied',
      data: { answer, action: null, serverResult: true },
    });
  }

  if (!req.user) {
    return sendSuccess(res, {
      message: 'DHARTI AI replied',
      data: { answer: 'Please sign in with the appropriate Dharti role before proposing account changes.', action: null },
    });
  }

  const proposal = await prepareWriteAction(req.user, action);
  return sendSuccess(res, {
    message: 'DHARTI AI prepared an action for your review',
    data: { answer: response.answer, action: proposal },
  });
});
