import { api } from '@/services/api';
import { loadRazorpayScript } from '@/lib/utils';

/**
 * Initiates Razorpay Standard Web Checkout for an existing booking.
 * Calls POST /payments/razorpay/order, opens the checkout modal,
 * and verifies the signature via POST /payments/razorpay/verify.
 */
export async function startRazorpayCheckout({
  bookingId,
  description,
  prefill,
  onSuccess,
  onError,
  onDismiss,
}) {
  const orderRes = await api.post('/payments/razorpay/order', { bookingId });
  const order = orderRes.data.data;

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error('Failed to load Razorpay Checkout SDK. Please check your internet connection.');
  }

  const key = order.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID;
  if (!key) {
    throw new Error('Razorpay Key ID is missing.');
  }

  const rzp = new window.Razorpay({
    key,
    amount: order.amountPaise,
    currency: order.currency,
    name: 'Dharti Agri Rental',
    description: description || `Booking ${order.bookingNumber}`,
    order_id: order.orderId,
    prefill: prefill
      ? {
          name: prefill.name || '',
          email: prefill.email || '',
          contact: prefill.phone || '',
        }
      : undefined,
    handler: async (resp) => {
      try {
        await api.post('/payments/razorpay/verify', {
          razorpay_order_id: resp.razorpay_order_id,
          razorpay_payment_id: resp.razorpay_payment_id,
          razorpay_signature: resp.razorpay_signature,
        });
        onSuccess?.(resp);
      } catch (verifyErr) {
        const message =
          verifyErr.response?.data?.message ||
          'Payment verification failed. If money was deducted, contact support.';
        onError?.(message, verifyErr);
      }
    },
    modal: {
      ondismiss: () => {
        onDismiss?.();
      },
    },
    theme: { color: '#287A3D' },
  });

  rzp.on('payment.failed', (response) => {
    const reason =
      response?.error?.description ||
      response?.error?.reason ||
      'Payment failed. Please try again.';
    onError?.(reason, response);
  });

  rzp.open();
  return order;
}
