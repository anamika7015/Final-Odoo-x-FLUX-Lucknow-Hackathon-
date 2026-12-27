import { Notification, User } from '../models/index.js';
import { sendEmail } from './email.service.js';
import { sendSms } from './sms.service.js';
import { env } from '../config/env.js';

const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const BOOKING_STATUS_HI = {
  PENDING_PAYMENT: 'भुगतान बाकी', CONFIRMED: 'पुष्टि हुई', READY: 'तैयार', ON_THE_WAY: 'रास्ते में',
  IN_PROGRESS: 'काम चल रहा है', RETURN_PENDING: 'वापसी बाकी', OVERDUE: 'देरी हुई', RETURNED: 'वापस किया गया',
  INSPECTION_PENDING: 'जाँच बाकी', COMPLETED: 'पूरा हुआ', CANCELLED: 'रद्द', EXPIRED: 'समय समाप्त',
};

function hindiNotificationCopy({ type, title, titleHi, message, messageHi }) {
  const bookingNumber = title.match(/(?:Booking|बुकिंग)[^:]*:\s*(.+)$/i)?.[1]
    || title.match(/Booking\s+(.+?)\s+Updated/i)?.[1]
    || message.match(/Booking\s+([A-Z0-9-]+)/i)?.[1];
  let translatedTitle = titleHi;
  if (!translatedTitle) {
    if (type === 'SCHEDULE_CHANGE') translatedTitle = bookingNumber ? `बुकिंग ${bookingNumber} अपडेट हुई` : 'बुकिंग अपडेट हुई';
    else if (type === 'BOOKING_CREATED') translatedTitle = `नई बुकिंग${bookingNumber ? `: ${bookingNumber}` : ''}`;
    else if (type === 'PAYMENT_SUCCESS') translatedTitle = `भुगतान सफल${bookingNumber ? `: ${bookingNumber}` : ''}`;
    else if (type === 'DEPOSIT_REFUNDED') translatedTitle = 'जमा राशि का निपटान पूरा';
    else if (type === 'EQUIPMENT_RETURNED') translatedTitle = 'उपकरण वापसी की पुष्टि';
    else translatedTitle = title;
  }
  if (messageHi) return { titleHi: translatedTitle, messageHi };
  const statusChange = message.match(/Status changed to ([A-Z_]+)\.(.*)$/i);
  if (type === 'SCHEDULE_CHANGE' && statusChange) {
    const status = BOOKING_STATUS_HI[statusChange[1].toUpperCase()] || statusChange[1];
    const note = statusChange[2]?.trim();
    return {
      titleHi: translatedTitle,
      messageHi: `बुकिंग की स्थिति: ${status}.${note ? ` टिप्पणी: ${note}` : ''}`,
    };
  }
  if (type === 'BOOKING_CREATED' && message.startsWith('A farmer submitted a booking request for ')) {
    const equipment = message.match(/request for (.+?)\. Complete/)?.[1] || 'उपकरण';
    return { titleHi: translatedTitle, messageHi: `किसान ने ${equipment} के लिए बुकिंग अनुरोध भेजा है। बुकिंग की समीक्षा अपने मालिक डैशबोर्ड में करें।` };
  }
  if (type === 'PAYMENT_SUCCESS') {
    const amount = message.match(/₹[\d,]+(?:\.\d+)?/)?.[0] || '';
    const manual = message.match(/received by (CASH|UPI)\. Receipt ([A-Z0-9-]+)/i);
    if (manual) {
      const method = manual[1].toUpperCase() === 'UPI' ? 'यूपीआई' : 'नकद';
      return { titleHi: translatedTitle, messageHi: `${amount} का भुगतान ${method} से प्राप्त हुआ। रसीद ${manual[2]}।` };
    }
    if (/A farmer has completed payment/i.test(message)) {
      return { titleHi: translatedTitle, messageHi: `किसान ने ${amount} का भुगतान पूरा कर दिया है। कृपया उपकरण तैयार रखें।` };
    }
    if (/Your booking is now confirmed/i.test(message)) {
      return { titleHi: translatedTitle, messageHi: `${amount} प्राप्त हुए। आपकी बुकिंग की पुष्टि हो गई है।` };
    }
    return { titleHi: translatedTitle, messageHi: amount ? `${amount} का भुगतान प्राप्त हुआ है।` : 'आपकी बुकिंग का भुगतान सफल हुआ है।' };
  }
  if (type === 'DEPOSIT_REFUNDED') {
    const amount = message.match(/₹[\d,]+(?:\.\d+)?/)?.[0] || '';
    return { titleHi: translatedTitle, messageHi: `बुकिंग ${bookingNumber || ''} पूरी हुई।${amount ? ` वापसी योग्य जमा राशि: ${amount}.` : ' जमा राशि का हिसाब पूरा हो गया है।'}` };
  }
  if (type === 'EQUIPMENT_RETURNED') return { titleHi: translatedTitle, messageHi: 'किराये के मालिक ने उपकरण की वापसी की पुष्टि कर दी है।' };
  if (type === 'RETURN_REMINDER') return { titleHi: translatedTitle, messageHi: 'नमस्ते! आपके किराये के उपकरण को लौटाने का समय नज़दीक है। कृपया समय पर उपकरण लौटाएँ ताकि अतिरिक्त शुल्क न लगे।' };
  if (type === 'OVERDUE_ALERT') return { titleHi: translatedTitle, messageHi: 'आपके किराये के उपकरण की वापसी में देरी हो गई है। कृपया तुरंत किराया मालिक से संपर्क करें।' };
  if (type === 'OPERATOR_ASSIGNED') return { titleHi: translatedTitle, messageHi: `आपको बुकिंग ${bookingNumber || ''} के लिए ऑपरेटर नियुक्त किया गया है।` };
  const titleByType = {
    REGISTRATION_SUCCESS: 'रजिस्ट्रेशन सफल', OWNER_SUBMITTED: 'मालिक आवेदन प्राप्त', OWNER_VERIFICATION: 'मालिक सत्यापन अपडेट',
    EQUIPMENT_APPROVAL: 'उपकरण लिस्टिंग अपडेट', PAYMENT_FAILED: 'भुगतान विफल', EQUIPMENT_READY: 'उपकरण तैयार',
    OPERATOR_ASSIGNED: 'ऑपरेटर नियुक्त', ON_THE_WAY: 'ऑपरेटर रास्ते में', RENTAL_STARTED: 'किराया शुरू',
    RETURN_REMINDER: 'उपकरण वापसी की याद', OVERDUE_ALERT: 'उपकरण वापसी में देरी', MAINTENANCE_ALERT: 'रखरखाव सूचना',
    BREAKDOWN_ALERT: 'मशीन खराबी सूचना', SUPPORT_TICKET: 'सहायता अनुरोध अपडेट',
  };
  return { titleHi: titleByType[type] || translatedTitle || 'धरती की सूचना', messageHi: 'आपके धरती एग्री रेंटल खाते से जुड़ा नया अपडेट है। पूरी जानकारी के लिए ईमेल का अंग्रेज़ी भाग देखें या धरती ऐप खोलें।' };
}

function notificationEmail({ name, title, titleHi, message, messageHi }) {
  const safeName = escapeHtml(name || 'there');
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br/>');
  const safeHindiTitle = escapeHtml(titleHi || 'धरती की सूचना');
  const safeHindiMessage = escapeHtml(messageHi || 'आपके धरती एग्री रेंटल खाते से जुड़ा नया अपडेट है। पूरी जानकारी के लिए धरती ऐप खोलें।').replace(/\n/g, '<br/>');
  const appUrl = escapeHtml(env.clientUrl);
  return `<div style="font-family:Arial,sans-serif;color:#17221a;max-width:600px;margin:auto;padding:24px"><h2 style="color:#287a3d">Dharti Agri Rental</h2><p style="margin-bottom:8px">Read this email in / इस ईमेल को पढ़ें:</p><div style="margin:12px 0 22px"><a href="#email-en" style="display:inline-block;margin-right:8px;border:1px solid #dce5d9;border-radius:20px;padding:8px 14px;color:#287a3d;text-decoration:none">English</a><a href="#email-hi" style="display:inline-block;border:1px solid #dce5d9;border-radius:20px;padding:8px 14px;color:#287a3d;text-decoration:none">हिन्दी</a></div><section id="email-en" lang="en" style="padding:16px 0;border-top:1px solid #e3e9e1"><p>Hello ${safeName},</p><h3>${safeTitle}</h3><p>${safeMessage}</p><p><a href="${appUrl}" style="display:inline-block;background:#287a3d;color:white;padding:12px 18px;border-radius:6px;text-decoration:none">Open Dharti Agri Rental</a></p></section><section id="email-hi" lang="hi" style="padding:16px 0;border-top:1px solid #e3e9e1"><p>नमस्ते ${safeName},</p><h3>${safeHindiTitle}</h3><p>${safeHindiMessage}</p><p><a href="${appUrl}" style="display:inline-block;background:#287a3d;color:white;padding:12px 18px;border-radius:6px;text-decoration:none">धरती एग्री रेंटल खोलें</a></p></section><hr style="border-color:#e3e9e1"/><small style="color:#647067">Farm Smarter, Rent Better. / बेहतर किराया, स्मार्ट खेती।</small></div>`;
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
  alsoSms = false,
  titleHi = '',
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

    if (alsoEmail || alsoSms) {
      const user = await User.findById(userId).select('email name phone').lean();
      if (alsoSms && user?.phone) {
        try {
          const result = await sendSms({ to: user.phone, body: messageHi || message });
          if (!result.sent) console.info(`[SMS] ${result.reason}`);
        } catch (error) {
          console.warn('[SMS] Delivery failed:', error.message);
        }
      }
      if (user?.email) {
        if (!alsoEmail) return notification;
        const hindiCopy = hindiNotificationCopy({ type, title, titleHi, message, messageHi });
        const result = await sendEmail({
          to: user.email,
          subject: `Dharti Agri Rental — ${title} | ${hindiCopy.titleHi}`,
          text: `Read in English / अंग्रेज़ी में पढ़ें\n${title}\n${message}\n\nहिन्दी में पढ़ें\n${hindiCopy.titleHi}\n${hindiCopy.messageHi}\n\n${env.clientUrl}`,
          html: notificationEmail({ name: user.name, title, message, ...hindiCopy }),
        });
        if (!result.sent) {
          console.warn('[Notification] Email was not delivered', {
            userId: String(userId),
            reason: result.reason || result.error || 'unknown email delivery error',
          });
        }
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
