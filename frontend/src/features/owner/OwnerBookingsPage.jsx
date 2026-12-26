import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CalendarCheck, CheckCircle2, Navigation } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export function OwnerBookingsPage() {
  const queryClient = useQueryClient();
  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['owner-bookings'],
    queryFn: async () => (await api.get('/owners/bookings')).data.data,
  });
  const { data: operators = [] } = useQuery({
    queryKey: ['owner-operators'],
    queryFn: async () => (await api.get('/owners/operators')).data.data,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/owners/bookings/${id}/status`, payload),
    onSuccess: () => {
      toast.success('Booking updated');
      queryClient.invalidateQueries({ queryKey: ['owner-bookings'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed'),
  });

  const settleMutation = useMutation({
    mutationFn: (id) => api.post(`/owners/bookings/${id}/settle-deposit`, { damageDeduction: 0, returnNotes: 'Returned in good condition' }),
    onSuccess: () => {
      toast.success('Deposit settled & booking completed');
      queryClient.invalidateQueries({ queryKey: ['owner-bookings'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Settlement failed'),
  });

  const returnMutation = useMutation({
    mutationFn: (id) => api.patch(`/bookings/${id}/return`),
    onSuccess: () => {
      toast.success('Equipment return confirmed; live tracking stopped');
      queryClient.invalidateQueries({ queryKey: ['owner-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['tracking'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not confirm equipment return'),
  });

  return (
    <div>
      <PageHeader title="Incoming Bookings" description="Assign operators, transition rental statuses, and settle return deposits." />
      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : bookings.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="No bookings yet" description="Farmer bookings will appear here once confirmed." />
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div key={b._id} className="card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold">{b.bookingNumber}</span>
                    <StatusBadge status={b.bookingStatus} />
                    <StatusBadge status={b.paymentStatus} />
                  </div>
                  <h3 className="mt-1 font-bold text-[#17221A]">{b.equipmentId?.name}</h3>
                  <p className="text-xs text-[#647067]">
                    Farmer: {b.farmerId?.name} ({b.farmerId?.phone || 'N/A'}) • Unit: {b.equipmentUnitId?.assetCode}
                  </p>
                  <p className="text-xs text-[#647067]">
                    {formatDateTime(b.startDate)} → {formatDateTime(b.endDate)}
                  </p>
                </div>
                <p className="text-lg font-bold text-[#287A3D]">{formatCurrency(b.pricingSnapshot?.totalAmount)}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E3E9E1]/70">
                {['CONFIRMED', 'READY', 'ON_THE_WAY', 'IN_PROGRESS', 'RETURN_PENDING', 'OVERDUE'].includes(b.bookingStatus) && (
                  <Link to={`/owner/tracking?bookingId=${b._id}`} className="btn-secondary py-1.5 text-xs">
                    <Navigation className="h-3.5 w-3.5" /> Track & Share GPS
                  </Link>
                )}
                <select
                  value={b.operatorId?._id || ''}
                  onChange={(e) =>
                    e.target.value &&
                    updateMutation.mutate({ id: b._id, payload: { status: b.bookingStatus, operatorId: e.target.value } })
                  }
                  className="input-field max-w-[200px] py-1.5 text-xs"
                >
                  <option value="">Assign Operator</option>
                  {operators.map((op) => (
                    <option key={op._id} value={op.userId?._id}>
                      {op.userId?.name}
                    </option>
                  ))}
                </select>

                {b.bookingStatus === 'CONFIRMED' && (
                  <button onClick={() => updateMutation.mutate({ id: b._id, payload: { status: 'READY' } })} className="btn-secondary py-1.5 text-xs">Mark Ready</button>
                )}
                {['READY', 'CONFIRMED'].includes(b.bookingStatus) && (
                  <button onClick={() => updateMutation.mutate({ id: b._id, payload: { status: 'ON_THE_WAY' } })} className="btn-secondary py-1.5 text-xs">Dispatch</button>
                )}
                {['RETURNED', 'RETURN_PENDING', 'INSPECTION_PENDING'].includes(b.bookingStatus) && (
                  <button onClick={() => settleMutation.mutate(b._id)} className="btn-primary py-1.5 text-xs">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Complete & Settle Deposit
                  </button>
                )}
                {['RETURN_PENDING', 'OVERDUE'].includes(b.bookingStatus) && (
                  <button
                    onClick={() => returnMutation.mutate(b._id)}
                    disabled={returnMutation.isPending}
                    className="btn-secondary py-1.5 text-xs disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Return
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
