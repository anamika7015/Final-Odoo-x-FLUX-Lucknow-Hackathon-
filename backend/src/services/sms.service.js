import { env } from '../config/env.js';

export async function sendSms({ to, body }) {
  if (!env.twilioAccountSid || !env.twilioAuthToken || !env.twilioFromNumber) {
    return { sent: false, reason: 'SMS provider credentials are not configured' };
  }
  const digits = String(to || '').replace(/\D/g, '');
  const e164 = String(to || '').startsWith('+') ? `+${digits}` : digits.length === 10 ? `+91${digits}` : `+${digits}`;
  if (!/^\+\d{10,15}$/.test(e164)) return { sent: false, reason: 'Recipient phone number is invalid' };
  const url = `https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`;
  const credentials = Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString('base64');
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: e164, From: env.twilioFromNumber, Body: String(body || '').slice(0, 1500) }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || `SMS provider returned HTTP ${response.status}`);
  return { sent: true, id: result.sid };
}
