import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { ROLES, NOTIFICATION_TYPES } from '../constants/index.js';
import {
  Booking,
  Notification,
  Payment,
  SupportTicket,
  TicketMessage,
  User,
} from '../models/index.js';
import { createNotification } from '../services/notification.service.js';
import {
  CLOUDINARY_FOLDERS,
  deleteFromCloudinary,
  getPrivateDocumentSignedUrl,
  uploadBufferToCloudinary,
} from '../services/cloudinary.service.js';
import { ApiError, asyncHandler, buildPagination, sendSuccess } from '../utils/api.js';

const ticketOwnerFilter = (req) => (req.user.role === ROLES.SUPER_ADMIN ? {} : { userId: req.user._id });

async function storeAttachments(files = []) {
  const uploaded = [];
  try {
    for (const file of files) {
      const resourceType = file.mimetype === 'application/pdf' ? 'raw' : 'image';
      const cloudAsset = await uploadBufferToCloudinary(file.buffer, {
        folder: `${CLOUDINARY_FOLDERS.DOCUMENTS}/support`,
        resourceType,
        isPrivate: true,
      });
      uploaded.push({
        ...cloudAsset,
        fileName: file.originalname.replace(/[\\/\0-\x1f]/g, '_').slice(0, 255),
        mimeType: file.mimetype,
        resourceType,
        size: file.size,
      });
    }
    return uploaded;
  } catch (error) {
    await Promise.all(uploaded.map((asset) =>
      deleteFromCloudinary(asset.publicId, {
        resourceType: asset.resourceType,
        isPrivate: true,
      })
    ));
    throw error;
  }
}

function signAttachments(attachments = []) {
  return attachments.map(({ publicId, fileName, mimeType, resourceType, size }) => ({
    fileName,
    mimeType,
    resourceType,
    size,
    url: getPrivateDocumentSignedUrl(publicId, resourceType),
  }));
}

async function validateRelatedRecords(req, { relatedBookingId, relatedPaymentId }) {
  const scope = req.user.role === ROLES.SUPER_ADMIN
    ? {}
    : req.user.role === ROLES.OWNER
      ? { ownerId: req.user._id }
      : { farmerId: req.user._id };
  let booking = null;
  if (relatedBookingId) {
    booking = await Booking.findOne({ _id: relatedBookingId, ...scope }).select('_id').lean();
    if (!booking) throw new ApiError(400, 'The related booking is unavailable');
  }
  if (relatedPaymentId) {
    const payment = await Payment.findOne({ _id: relatedPaymentId, ...scope }).select('bookingId').lean();
    if (!payment || (booking && String(payment.bookingId) !== String(booking._id))) {
      throw new ApiError(400, 'The related payment is unavailable');
    }
  }
}

async function notifyAdministrators(ticket, action) {
  const administrators = await User.find({ role: ROLES.SUPER_ADMIN, accountStatus: 'ACTIVE' }).select('_id').lean();
  await Promise.all(administrators.map(({ _id }) => createNotification({
    userId: _id,
    title: action === 'created' ? 'New support ticket' : 'Support ticket updated',
    message: `${ticket.ticketId}: ${ticket.subject}`,
    type: NOTIFICATION_TYPES.SUPPORT_TICKET,
    idempotencyKey: `support:${ticket._id}:${action}:${ticket.lastMessageAt?.getTime?.() || Date.now()}:${_id}`,
  })));
}

async function findAccessibleTicket(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Support ticket not found');
  const ticket = await SupportTicket.findOne({ _id: req.params.id, ...ticketOwnerFilter(req) });
  if (!ticket) throw new ApiError(404, 'Support ticket not found');
  return ticket;
}

export const listSupportTickets = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
  const filter = { ...ticketOwnerFilter(req) };
  if (req.user.role === ROLES.SUPER_ADMIN) {
    if (['OPEN', 'IN_PROGRESS', 'WAITING_FOR_USER', 'RESOLVED', 'CLOSED'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(req.query.priority)) {
      filter.priority = req.query.priority;
    }
    if (req.query.search?.trim()) {
      const expression = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ ticketId: expression }, { subject: expression }];
    }
  }
  const ticketQuery = SupportTicket.find(filter)
    .sort({ lastMessageAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  if (req.user.role === ROLES.SUPER_ADMIN) ticketQuery.populate('userId', 'name email role');
  const [ticketRows, total] = await Promise.all([
    ticketQuery.lean(),
    SupportTicket.countDocuments(filter),
  ]);
  const tickets = ticketRows.map((ticket) => ({ ...ticket, attachments: signAttachments(ticket.attachments) }));
  return sendSuccess(res, {
    message: 'Support tickets fetched',
    data: { tickets, pagination: buildPagination({ page, limit, total }) },
  });
});

export const createSupportTicket = asyncHandler(async (req, res) => {
  const { subject, category, priority = 'MEDIUM', description, relatedBookingId, relatedPaymentId } = req.body;
  await validateRelatedRecords(req, { relatedBookingId, relatedPaymentId });
  const attachments = await storeAttachments(req.files);
  const ticketId = `TKT-${randomBytes(4).toString('hex').toUpperCase()}`;
  let ticket;
  try {
    ticket = await SupportTicket.create({
      ticketId,
      userId: req.user._id,
      userRole: req.user.role,
      subject,
      category,
      priority,
      description,
      relatedBookingId: relatedBookingId || null,
      relatedPaymentId: relatedPaymentId || null,
      attachments,
    });
    await TicketMessage.create({
      ticketId: ticket._id,
      senderId: req.user._id,
      senderRole: req.user.role,
      message: description,
      attachments,
    });
  } catch (error) {
    if (ticket?._id) await SupportTicket.deleteOne({ _id: ticket._id });
    await Promise.all(attachments.map((asset) =>
      deleteFromCloudinary(asset.publicId, { resourceType: asset.resourceType, isPrivate: true })
    ));
    throw error;
  }
  await notifyAdministrators(ticket, 'created');
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Support ticket created',
    data: { ...ticket.toObject(), attachments: signAttachments(ticket.attachments) },
  });
});

export const getSupportTicket = asyncHandler(async (req, res) => {
  const ticket = await findAccessibleTicket(req);
  const messageFilter = { ticketId: ticket._id };
  if (req.user.role !== ROLES.SUPER_ADMIN) messageFilter.isInternalNote = false;
  const messages = await TicketMessage.find(messageFilter)
    .populate('senderId', 'name role')
    .sort({ createdAt: 1 })
    .lean();
  return sendSuccess(res, {
    message: 'Support ticket fetched',
    data: {
      ...ticket.toObject(),
      attachments: signAttachments(ticket.attachments),
      messages: messages.map((message) => ({
        ...message,
        attachments: signAttachments(message.attachments),
      })),
    },
  });
});

export const addSupportMessage = asyncHandler(async (req, res) => {
  const ticket = await findAccessibleTicket(req);
  if (ticket.status === 'CLOSED' || ticket.status === 'RESOLVED') {
    throw new ApiError(409, 'Reopen this ticket before replying');
  }
  const isInternalNote = req.user.role === ROLES.SUPER_ADMIN && req.body.isInternalNote === true;
  if (req.user.role !== ROLES.SUPER_ADMIN && req.body.isInternalNote) {
    throw new ApiError(403, 'Only administrators can add internal notes');
  }
  const attachments = await storeAttachments(req.files);
  let message;
  try {
    message = await TicketMessage.create({
      ticketId: ticket._id,
      senderId: req.user._id,
      senderRole: req.user.role,
      message: req.body.message,
      attachments,
      isInternalNote,
    });
    ticket.lastMessageAt = message.createdAt;
    if (!isInternalNote) {
      ticket.status = req.user.role === ROLES.SUPER_ADMIN ? 'WAITING_FOR_USER' : 'IN_PROGRESS';
    }
    await ticket.save();
  } catch (error) {
    await Promise.all(attachments.map((asset) =>
      deleteFromCloudinary(asset.publicId, { resourceType: asset.resourceType, isPrivate: true })
    ));
    throw error;
  }
  if (!isInternalNote) {
    if (req.user.role === ROLES.SUPER_ADMIN) {
      await createNotification({
        userId: ticket.userId,
        title: 'Support replied to your ticket',
        message: `${ticket.ticketId}: ${ticket.subject}`,
        type: NOTIFICATION_TYPES.SUPPORT_TICKET,
      });
    } else {
      await notifyAdministrators(ticket, 'updated');
    }
  }
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Support message added',
    data: { ...message.toObject(), attachments: signAttachments(message.attachments) },
  });
});

export const updateSupportTicket = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.SUPER_ADMIN) throw new ApiError(403, 'Only administrators can update support tickets');
  const ticket = await findAccessibleTicket(req);
  ticket.status = req.body.status;
  if (req.body.priority) ticket.priority = req.body.priority;
  ticket.resolvedAt = ticket.status === 'RESOLVED' ? new Date() : null;
  ticket.closedAt = ticket.status === 'CLOSED' ? new Date() : null;
  await ticket.save();
  await createNotification({
    userId: ticket.userId,
    title: 'Support ticket status updated',
    message: `${ticket.ticketId} is now ${ticket.status.replaceAll('_', ' ').toLowerCase()}.`,
    type: NOTIFICATION_TYPES.SUPPORT_TICKET,
  });
  return sendSuccess(res, { message: 'Support ticket updated', data: ticket });
});

export const reopenSupportTicket = asyncHandler(async (req, res) => {
  const ticket = await findAccessibleTicket(req);
  if (req.user.role === ROLES.SUPER_ADMIN || ticket.userId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Only the ticket creator can reopen a ticket');
  }
  if (!['RESOLVED', 'CLOSED'].includes(ticket.status)) {
    throw new ApiError(409, 'Only resolved or closed tickets can be reopened');
  }
  ticket.status = 'OPEN';
  ticket.resolvedAt = null;
  ticket.closedAt = null;
  ticket.lastMessageAt = new Date();
  await ticket.save();
  await notifyAdministrators(ticket, 'updated');
  return sendSuccess(res, { message: 'Support ticket reopened', data: ticket });
});
