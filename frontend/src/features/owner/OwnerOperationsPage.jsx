import { useQuery } from '@tanstack/react-query';
import { Fuel, Wallet, Wrench } from 'lucide-react';
import { api } from '@/services/api';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { StatCard } from '@/components/shared/StatCard';
import { formatCurrency, formatDate } from '@/lib/utils';

export function OwnerMaintenancePage() {
  const { data: records = [], isLoading } = useQuery({
    queryKey: ['owner-maintenance'],
    queryFn: async () => (await api.get('/owners/maintenance')).data.data,
  });

  return (
    <div>
      <PageHeader title="Maintenance & Breakdowns" description="Scheduled servicing, engine-hour maintenance, and breakdown downtime history." />
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : records.length === 0 ? (
        <EmptyState icon={Wrench} title="No maintenance records" description="Log scheduled servicing or breakdowns for your fleet." />
      ) : (
        <div className="space-y-3">
          {records.map((r) => (
            <div key={r._id} className="card p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold">{r.equipmentUnitId?.assetCode}</span>
                  <StatusBadge status={r.status} />
                  <span className="badge bg-[#F6EFE8] text-[#A66B3F]">{r.maintenanceType}</span>
                </div>
                <p className="mt-1 text-sm text-[#17221A]">{r.description}</p>
                <p className="text-xs text-[#647067]">{formatDate(r.serviceDate)} • {r.engineHours} engine hrs</p>
              </div>
              <p className="font-bold text-[#17221A]">{formatCurrency(r.cost)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OwnerExpensesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['owner-expenses'],
    queryFn: async () => (await api.get('/owners/expenses')).data.data,
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const expenses = data?.expenses || [];
  const fuelLogs = data?.fuelLogs || [];

  return (
    <div className="space-y-6">
      <PageHeader title="Fuel & Expenses" description="Track diesel consumption, repairs, wages, and operating costs per unit." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard title="Fuel Spend" value={formatCurrency(fuelLogs.reduce((s, f) => s + Number(f.totalAmount || 0), 0))} subtitle={`${fuelLogs.length} entries`} icon={Fuel} tone="earth" />
        <StatCard title="Other Expenses" value={formatCurrency(expenses.reduce((s, e) => s + Number(e.amount || 0), 0))} subtitle={`${expenses.length} entries`} icon={Wallet} tone="neutral" />
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="text-base font-bold text-[#17221A]">Fuel Logs</h2>
        {fuelLogs.length === 0 ? (
          <p className="text-sm text-[#647067]">No fuel logs recorded.</p>
        ) : (
          <div className="divide-y divide-[#E3E9E1]/70">
            {fuelLogs.map((f) => (
              <div key={f._id} className="py-2.5 flex justify-between text-sm">
                <div>
                  <span className="font-semibold">{f.equipmentUnitId?.assetCode}</span> • {f.litres}L @ ₹{f.pricePerLitre}/L
                  <p className="text-xs text-[#647067]">{formatDate(f.date)} {f.notes && `— ${f.notes}`}</p>
                </div>
                <span className="font-bold text-[#17221A]">{formatCurrency(f.totalAmount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function OwnerEarningsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['owner-earnings'],
    queryFn: async () => (await api.get('/owners/earnings')).data.data,
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Earnings & Payouts" description="Track owner net earnings, refunds and payout settlement status." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard title="Owner Net Earnings" value={formatCurrency(data?.totalPaid)} icon={Wallet} tone="green" />
        <StatCard title="Pending Payout" value={formatCurrency(data?.pendingPayout)} icon={Wallet} tone="warning" />
        <StatCard title="Refunds / Pending" value={`${formatCurrency(data?.totalRefunds)} / ${formatCurrency(data?.pendingRefunds)}`} icon={Wallet} tone="earth" />
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E3E9E1] bg-[#F8FAF6] text-xs uppercase text-[#647067]">
            <tr>
              <th className="px-4 py-3">Booking</th>
              <th className="px-4 py-3">Farmer</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Refund</th>
              <th className="px-4 py-3">Owner net</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Payout</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3E9E1]/70">
            {(data?.payments || []).map((p) => (
              <tr key={p._id}>
                <td className="px-4 py-3 font-mono text-xs">{p.bookingId?.bookingNumber}</td>
                <td className="px-4 py-3">{p.farmerId?.name}</td>
                <td className="px-4 py-3">{formatCurrency(p.amount)}</td>
                <td className="px-4 py-3">{formatCurrency(p.financials?.refunded)}</td>
                <td className="px-4 py-3 font-bold text-[#287A3D]">{formatCurrency(p.financials?.ownerNet)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={p.status} />
                  {p.duplicateCapture && <span className="mt-1 block text-[10px] text-amber-700">Duplicate capture; excluded from totals</span>}
                </td>
                <td className="px-4 py-3"><StatusBadge status={p.payoutStatus} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
