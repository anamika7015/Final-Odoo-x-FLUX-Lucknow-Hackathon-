import { PAYMENT_STATUS } from '../constants/index.js';

export function getPaymentFinancials(payment) {
  const gross = Math.max(0, Number(payment?.amount || 0));
  const status = payment?.status;
  const isCaptured = [
    PAYMENT_STATUS.PAID,
    PAYMENT_STATUS.PARTIALLY_REFUNDED,
    PAYMENT_STATUS.REFUNDED,
    PAYMENT_STATUS.REFUND_PENDING,
  ].includes(status);
  const reportedRefund = Math.max(0, Number(payment?.refundDetails?.amount || 0));
  const refunded = status === PAYMENT_STATUS.REFUNDED
    ? Math.min(gross, reportedRefund || gross)
    : status === PAYMENT_STATUS.PARTIALLY_REFUNDED
      ? Math.min(gross, reportedRefund)
      : 0;
  const pendingRefund = status === PAYMENT_STATUS.REFUND_PENDING
    ? Math.min(gross, reportedRefund || gross)
    : 0;
  const collected = isCaptured ? Math.max(0, gross - refunded) : 0;
  const cancelledBooking = ['CANCELLED', 'EXPIRED'].includes(payment?.bookingId?.bookingStatus);
  const commission = status === PAYMENT_STATUS.REFUND_PENDING || cancelledBooking
    ? 0
    : Math.min(collected, Math.max(0, Number(payment?.platformCommission || 0)));
  return {
    gross,
    refunded,
    pendingRefund,
    collected,
    commission,
    ownerNet: cancelledBooking || pendingRefund > 0 ? 0 : Math.max(0, collected - commission),
  };
}

export function dedupeCapturedPayments(payments = []) {
  const latestByBooking = new Map();
  for (const payment of payments) {
    if (![PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_REFUNDED, PAYMENT_STATUS.REFUNDED, PAYMENT_STATUS.REFUND_PENDING].includes(payment.status)) {
      continue;
    }
    const key = String(payment.bookingId?._id || payment.bookingId || payment._id);
    const existing = latestByBooking.get(key);
    const paymentDate = new Date(payment.paidAt || payment.createdAt || 0).getTime();
    const existingDate = existing ? new Date(existing.paidAt || existing.createdAt || 0).getTime() : -1;
    if (!existing || paymentDate > existingDate) latestByBooking.set(key, payment);
  }
  return [...latestByBooking.values()];
}

export function indiaDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${part.year}-${part.month}-${part.day}`;
}

export function indiaMonthKey(date) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    year: '2-digit',
  }).format(date);
}
