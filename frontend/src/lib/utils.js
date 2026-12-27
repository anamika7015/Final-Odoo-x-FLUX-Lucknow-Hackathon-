import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const developmentApiUrl = 'http://localhost:5000/api/v1';
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL
  || (import.meta.env.DEV ? developmentApiUrl : `${window.location.origin}/api/v1`);
const configuredSocketUrl = import.meta.env.VITE_SOCKET_URL?.trim();
const socketUsesFrontendOrigin = (() => {
  if (!configuredSocketUrl || import.meta.env.DEV) return false;
  try {
    const parsedUrl = new URL(configuredSocketUrl, window.location.origin);
    return parsedUrl.origin === window.location.origin || parsedUrl.hostname.endsWith('.vercel.app');
  } catch {
    return true;
  }
})();
// Vercel serverless functions cannot hold a Socket.IO connection open. Use
// HTTP query polling there; an explicit URL on a persistent backend enables WS.
export const SOCKET_URL = import.meta.env.DEV
  ? (configuredSocketUrl || 'http://localhost:5000')
  : (configuredSocketUrl && !socketUsesFrontendOrigin ? configuredSocketUrl : '');
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export function formatDate(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(date) {
  if (!date) return '—';
  return new Date(date).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function unitLabel(unit) {
  const map = { HOUR: '/hr', ACRE: '/acre', DAY: '/day', WEEK: '/wk' };
  return map[unit] || '';
}

export function getDashboardPath(role) {
  switch (role) {
    case 'SUPER_ADMIN':
      return '/admin/dashboard';
    case 'OWNER':
      return '/owner/dashboard';
    case 'OPERATOR':
      return '/operator/dashboard';
    case 'FARMER':
    default:
      return '/farmer/dashboard';
  }
}

export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}
