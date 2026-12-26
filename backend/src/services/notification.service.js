import { Notification, User } from '../models/index.js';
import { sendEmail } from './email.service.js';
import { env } from '../config/env.js';

const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function notificationEmail({ name, title, message, messageHi }) {
  const safeName = escapeHtml(name || 'there');
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br/>');
  const safeHindi = messageHi ? `<p style="color:#647067">${escapeHtml(messageHi)}</p>` : '';
  return `<div style="font-family:Arial,sans-serif;color:#17221A;max-width:600px;margin:auto;padding:24px"><h2 style="color:#287A3D">Dharti Agri Rental</h2><p>Hello ${safeName},</p><h3>${safeTitle}</h3><p>${safeMessage}</p>${safeHindi}<p><a href="${escapeHtml(env.clientUrl)}" style="display:inline-block;background:#287A3D;color:white;padding:12px 18px;border-radius:6px;text-decoration:none">Open Dharti Agri Rental</a></p><hr style="border-color:#E3E9E1"/><small style="color:#647067">Farm Smarter, Rent Better.</small></div>`;
}

let ioInstance = null;

export function registerSocketIO(io) {
  ioInstance = io;
}

export function getSocketIO() {
  return ioInstance;
}

export async function createNotification({
  userId,
  title,
  message,
  messageHi = '',
  type,
  relatedBookingId = null,
  channel = 'IN_APP',
  idempotencyKey = undefined,
  alsoEmail = false,
}) {
  try {
    if (idempotencyKey) {
      const existing = await Notification.findOne({ idempotencyKey }).lean();
      if (existing) return existing;
    }

    const notification = await Notification.create({
      userId,
      title,
      message,
      messageHi,
      type,
      relatedBookingId,
      channel,
      deliveryStatus: 'SENT',
      sentAt: new Date(),
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });

    if (ioInstance) {
      ioInstance.to(`user:${userId}`).emit('notification:new', notification);
    }

    if (alsoEmail) {
      const user = await User.findById(userId).select('email name').lean();
      if (user?.email) {
        await sendEmail({
          to: user.email,
          subject: `Dharti Agri Rental — ${title}`,
          text: `${message}${messageHi ? `\n\n${messageHi}` : ''}`,
          html: notificationEmail({ name: user.name, title, message, messageHi }),
        });
      }
    }

    return notification;
  } catch (err) {
    if (err?.code === 11000) return null;
    console.warn('[Notification] Failed to create:', err.message);
    return null;
  }
}

export const HINDI_TEMPLATES = {
  RETURN_REMINDER:
    'नमस्ते! आपके किराये के उपकरण को वापस करने का समय नजदीक है। कृपया समय पर उपकरण लौटाएं ताकि अतिरिक्त शुल्क न लगे।',
  OVERDUE_ALERT:
    'सावधान! आपके किराये के उपकरण की वापसी समय सीमा समाप्त हो चुकी है। कृपया तुरंत मालिक से संपर्क करें।',
  BOOKING_CONFIRMED:
    'नमस्ते! आपकी बुकिंग की पुष्टि हो गई है। धरती एग्री रेंटल चुनने के लिए धन्यवाद।',
};
