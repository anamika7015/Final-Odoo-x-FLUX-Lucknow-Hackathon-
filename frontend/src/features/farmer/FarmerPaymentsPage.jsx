import { useQuery } from '@tanstack/react-query';
import { CreditCard } from 'lucide-react';
import { api } from '@/services/api';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export function FarmerPaymentsPage() {
  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['my-payments'],
    queryFn: async () => (await api.get('/payments/my')).data.data,
  });

  return (
    <div>
      <PageHeader title="Payments & Receipts" description="Review all rental transactions, Razorpay order IDs, and receipt history." />
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : payments.length === 0 ? (
        <EmptyState icon={CreditCard} title="No payment records" description="Completed payments will show up here with receipts." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E3E9E1] bg-[#F8FAF6] text-xs uppercase text-[#647067]">
              <tr>
                <th className="px-4 py-3">Receipt / Order</th>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E9E1]/70">
              {payments.map((p) => (
                <tr key={p._id}>
                  <td className="px-4 py-3 font-mono text-xs">{p.receiptNumber || p.razorpayOrderId || p._id}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{p.bookingId?.bookingNumber || '—'}</td>
                  <td className="px-4 py-3 font-bold text-[#287A3D]">{formatCurrency(p.amount)}</td>
                  <td className="px-4 py-3">{p.metadata?.manualMethod || (p.provider === 'RAZORPAY' ? 'Online' : '—')}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-4 py-3 text-xs text-[#647067]">{formatDateTime(p.paidAt || p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
