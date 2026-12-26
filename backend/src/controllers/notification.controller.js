import { Notification } from '../models/index.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const { type, unreadOnly } = req.query;
  const filter = { userId: req.user._id };
  if (type) filter.type = type;
  if (unreadOnly === 'true') filter.isRead = false;

  const notifications = await Notification.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  return sendSuccess(res, { message: 'Notifications fetched', data: notifications });
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({ userId: req.user._id, isRead: false });
  return sendSuccess(res, { message: 'Unread count fetched', data: { count } });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { isRead: true } },
    { new: true }
  ).lean();
  if (!notification) throw new ApiError(404, 'Notification not found');
  return sendSuccess(res, { message: 'Notification marked as read', data: notification });
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, isRead: false }, { $set: { isRead: true } });
  return sendSuccess(res, { message: 'All notifications marked as read' });
});
