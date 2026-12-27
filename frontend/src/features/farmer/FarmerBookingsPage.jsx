import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CreditCard, Navigation, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { startRazorpayCheckout } from '@/lib/razorpay';

function HoldCountdown({ expiresAt }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const remaining = Math.max(0, new Date(expiresAt).getTime() - now);
  const minutes = Math.floor(remaining / 60000).toString().padStart(2, '0');
  const seconds = Math.floor((remaining % 60000) / 1000).toString().padStart(2, '0');
  return <p className="text-xs font-medium text-amber-700">Temporary reservation expires in {minutes}:{seconds}</p>;
}

export function FarmerBookingsPage() {
  const queryClient = useQueryClient();
  const [payingId, setPayingId] = useState(null);
  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: async () => (await api.get('/bookings/my')).data.data,
    refetchInterval: 15000,
  });

  const handlePayNow = async (booking) => {
    try {
      setPayingId(booking._id);
      await startRazorpayCheckout({
        bookingId: booking._id,
        description: `${booking.equipmentId?.name || 'Equipment Rental'} (${booking.bookingNumber})`,
        onSuccess: () => {
          toast.success('Payment verified & booking confirmed!');
          queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
          queryClient.invalidateQueries({ queryKey: ['farmer-dashboard'] });
          setPayingId(null);
        },
        onError: (msg) => {
          toast.error(msg);
          setPayingId(null);
        },
        onDismiss: () => {
          toast.info('Payment cancelled. You can retry anytime before the hold expires.');
          setPayingId(null);
        },
      });
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Unable to start payment');
      setPayingId(null);
    }
  };

  const cancelMutation = useMutation({
    mutationFn: (id) => api.patch(`/bookings/${id}/cancel`, { reason: 'Cancelled by farmer' }),
    onSuccess: () => {
      toast.success('Booking cancelled');
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['farmer-dashboard'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Unable to cancel booking'),
  });

  return (
    <div>
      <PageHeader title="My Bookings" description="View your rental status timeline, payment status, and tracking links." />
      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No bookings found"
          description="Reserve your first tractor, harvester, or tool from the marketplace."
          action={<Link to="/marketplace" className="btn-primary">Browse Marketplace</Link>}
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div key={b._id} className="card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-[#17221A]">{b.bookingNumber}</span>
                    <StatusBadge status={b.bookingStatus} />
                    <StatusBadge status={b.paymentStatus} />
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-[#17221A]">{b.equipmentId?.name}</h3>
                  <p className="text-xs text-[#647067]">
                    {formatDateTime(b.startDate)} → {formatDateTime(b.endDate)} • Qty: {b.quantity} {b.rentalUnit}
                  </p>
                  {b.queuePosition && <p className="mt-1 text-xs text-[#647067]">Request queue position: {b.queuePosition}</p>}
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-[#287A3D]">{formatCurrency(b.pricingSnapshot?.totalAmount)}</p>
                  {b.pricingSnapshot?.securityDeposit > 0 && (
                    <p className="text-[11px] text-[#647067]">
                      Deposit: {formatCurrency(b.pricingSnapshot.securityDeposit)}
                    </p>
                  )}
                </div>
              </div>

              {b.statusHistory?.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E3E9E1]/80">
                  {b.statusHistory.map((h, i) => (
                    <span key={i} className="text-[11px] rounded-full bg-[#F8FAF6] border border-[#E3E9E1] px-2.5 py-0.5 text-[#647067]">
                      <strong className="text-[#17221A]">{h.status.replace(/_/g, ' ')}</strong>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {b.bookingStatus === 'PENDING_PAYMENT' && b.holdExpiresAt && (
                  <HoldCountdown expiresAt={b.holdExpiresAt} />
                )}
                {b.bookingStatus === 'PENDING_PAYMENT' && b.paymentStatus !== 'PAID' && (
                  <button
                    onClick={() => handlePayNow(b)}
                    disabled={payingId === b._id}
                    className="btn-primary py-1.5 text-xs disabled:opacity-60"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    {payingId === b._id ? 'Opening Checkout...' : 'Pay Now'}
                  </button>
                )}
                {['ON_THE_WAY', 'IN_PROGRESS', 'CONFIRMED', 'READY', 'RETURN_PENDING', 'OVERDUE'].includes(b.bookingStatus) && (
                  <Link to={`/farmer/tracking?bookingId=${b._id}`} className="btn-primary py-1.5 text-xs">
                    <Navigation className="h-3.5 w-3.5" /> Equipment Schedule
                  </Link>
                )}
                {['PENDING_PAYMENT', 'CONFIRMED', 'READY'].includes(b.bookingStatus) && (
                  <button
                    onClick={() => cancelMutation.mutate(b._id)}
                    className="btn-secondary py-1.5 text-xs text-[#DC2626] hover:bg-red-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
