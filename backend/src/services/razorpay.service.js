import crypto from 'crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env.js';

export const isRazorpayConfigured = Boolean(env.razorpay.keyId && env.razorpay.keySecret);

let razorpayClient = null;

export function getRazorpayClient() {
  if (!isRazorpayConfigured) return null;
  if (!razorpayClient) {
    razorpayClient = new Razorpay({
      key_id: env.razorpay.keyId,
      key_secret: env.razorpay.keySecret,
    });
  }
  return razorpayClient;
}

export function verifyRazorpaySignature({ orderId, paymentId, signature }) {
  if (!env.razorpay.keySecret) return false;
  const expected = crypto
    .createHmac('sha256', env.razorpay.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export function verifyWebhookSignature(rawBody, signature) {
  if (!env.razorpay.webhookSecret) return false;
  const expected = crypto
    .createHmac('sha256', env.razorpay.webhookSecret)
    .update(rawBody)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export function rupeesToPaise(amountInRupees) {
  return Math.round(Number(amountInRupees) * 100);
}
