import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';
const aiProvider = (process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY ? 'gemini' : '')).toLowerCase();
const aiApiKey = process.env.GEMINI_API_KEY || process.env.AI_API_KEY || '';
const aiModel = process.env.AI_MODEL || (aiProvider === 'gemini' ? 'gemini-2.5-flash' : '');

const requiredInProd = [
  'MONGODB_URI',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'CLIENT_URL',
  'DATA_ENCRYPTION_KEY',
];

export function validateEnv() {
  const missing = requiredInProd.filter((key) => !process.env[key]);
  if (isProd && missing.length > 0) {
    throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
  }
  const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
  if (!process.env.RESEND_API_KEY && !hasSmtp) {
    console.warn('[Email] Email delivery is not configured. Add RESEND_API_KEY and EMAIL_FROM to backend/.env (Resend), or configure SMTP.');
  }
  if (aiProvider && (!aiApiKey || !aiModel)) {
    throw new Error('AI_PROVIDER requires a server-side AI API key and model configuration');
  }
}

const parseList = (val, fallback = []) =>
  val
    ? val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : fallback;

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dharti_agri_rental',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  corsOrigins: parseList(process.env.CORS_ORIGINS, ['http://localhost:5173']),
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-dharti-agri-rental-2026',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-dharti-agri-rental-2026',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'Dharti Agri Rental <no-reply@dhartiagrirental.in>',
  },
  resendApiKey: process.env.RESEND_API_KEY || '',
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER || '',
  emailFrom: process.env.EMAIL_FROM || process.env.SMTP_FROM || 'Dharti Agri Rental <no-reply@dhartiagrirental.in>',
  aiProvider,
  aiApiKey,
  aiModel,
  dataEncryptionKey:
    process.env.DATA_ENCRYPTION_KEY ||
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  maxEquipmentImages: Number(process.env.MAX_EQUIPMENT_IMAGES || 4),
  maxImageSizeMb: Number(process.env.MAX_IMAGE_SIZE_MB || 5),
  bookingHoldMinutes: Number(process.env.BOOKING_HOLD_MINUTES || 10),
  scheduleTravelBufferMinutes: Math.max(0, Number(process.env.SCHEDULE_TRAVEL_BUFFER_MINUTES || 60)),
  hourlyReminderMinutes: Number(process.env.HOURLY_REMINDER_MINUTES || 30),
  enableCron: process.env.ENABLE_CRON !== 'false',
  // Tax is configurable and defaults to 0% per agricultural farming hire rules
  gstRatePercent: Number(process.env.RENTAL_GST_PERCENT || 0),
  reverseGeocodingUrl: process.env.REVERSE_GEOCODING_URL || 'https://nominatim.openstreetmap.org/reverse',
  reverseGeocodingUserAgent: process.env.REVERSE_GEOCODING_USER_AGENT || 'DhartiAgriRental/1.0',
};
