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
  const client = getTransporter();
  if (!client || !to) {
    return { sent: false, skipped: true };
  }
  try {
    const info = await client.sendMail({
      from: env.smtp.from,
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
