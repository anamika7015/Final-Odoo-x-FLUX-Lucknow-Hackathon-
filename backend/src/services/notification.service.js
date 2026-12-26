import { Notification, User } from '../models/index.js';
import { sendEmail } from './email.service.js';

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
          html: `<div style="font-family:Arial,sans-serif;color:#17221A"><h2 style="color:#287A3D">${title}</h2><p>${message}</p>${
            messageHi ? `<p style="color:#647067">${messageHi}</p>` : ''
          }<hr style="border-color:#E3E9E1"/><small>Dharti Agri Rental — Farm Smarter, Rent Better.</small></div>`,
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
