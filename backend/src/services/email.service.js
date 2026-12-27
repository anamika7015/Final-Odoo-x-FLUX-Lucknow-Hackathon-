import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    return null;
  }
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
  return transporter;
}

export async function sendEmail({ to, subject, html, text }) {
  if (!to) {
    return { sent: false, skipped: true };
  }

  if (env.resendApiKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: env.emailFrom, to: [to], subject, html, text }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || `Resend returned HTTP ${response.status}`);
      return { sent: true, messageId: result.id };
    } catch (err) {
      console.warn('[Email] Resend delivery failed:', err.message);
      return { sent: false, error: err.message };
    }
  }

  const client = getTransporter();
  if (!client) {
    return {
      sent: false,
      skipped: true,
      reason: 'Email is not configured. Set RESEND_API_KEY and EMAIL_FROM in backend/.env.',
    };
  }
  try {
    const info = await client.sendMail({
      from: env.emailFrom,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.warn('[Email] Send failed:', err.message);
    return { sent: false, error: err.message };
  }
}
