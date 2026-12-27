import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Fuel, Wallet, Wrench } from 'lucide-react';
import { api } from '@/services/api';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { StatCard } from '@/components/shared/StatCard';
import { formatCurrency, formatDate } from '@/lib/utils';
import { toast } from 'sonner';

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
      <SparePartsPanel />
    </div>
  );
}

function SparePartsPanel() {
  const client = useQueryClient();
  const [form, setForm] = useState({ name: '', sku: '', quantity: '0', lowStockThreshold: '3', unitCost: '0' });
  const { data: parts = [], isLoading } = useQuery({ queryKey: ['owner-spare-parts'], queryFn: async () => (await api.get('/owners/spare-parts')).data.data });
  const save = useMutation({
    mutationFn: (body) => api.post('/owners/spare-parts', body),
    onSuccess: () => { setForm({ name: '', sku: '', quantity: '0', lowStockThreshold: '3', unitCost: '0' }); client.invalidateQueries({ queryKey: ['owner-spare-parts'] }); toast.success('Spare part added'); },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not save spare part'),
  });
  const changeQuantity = useMutation({
    mutationFn: ({ id, quantity }) => api.patch(`/owners/spare-parts/${id}`, { quantity }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['owner-spare-parts'] }),
    onError: (error) => toast.error(error.response?.data?.message || 'Could not update stock'),
  });
  return <section className="card space-y-4 p-5">
    <div><h2 className="font-bold">Spare parts stock</h2><p className="text-xs text-[#647067]">Keep repair parts and low stock levels attached to the rental business.</p></div>
    <form className="grid gap-2 sm:grid-cols-6" onSubmit={(event) => { event.preventDefault(); save.mutate({ ...form, quantity: Number(form.quantity), lowStockThreshold: Number(form.lowStockThreshold), unitCost: Number(form.unitCost) }); }}>
      <input required className="input-field" placeholder="Part name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
      <input className="input-field" placeholder="SKU" value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} />
      <input required type="number" min="0" className="input-field" aria-label="Quantity" placeholder="Qty" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} />
      <input required type="number" min="0" className="input-field" aria-label="Low stock threshold" placeholder="Low stock at" value={form.lowStockThreshold} onChange={(event) => setForm({ ...form, lowStockThreshold: event.target.value })} />
      <input required type="number" min="0" step="0.01" className="input-field" aria-label="Cost per unit" placeholder="Unit cost ₹" value={form.unitCost} onChange={(event) => setForm({ ...form, unitCost: event.target.value })} />
      <button disabled={save.isPending} className="btn-primary py-2 text-xs">Add stock item</button>
    </form>
    {isLoading ? <LoadingSkeleton rows={2} /> : !parts.length ? <p className="text-sm text-[#647067]">No spare parts recorded.</p> : <div className="divide-y divide-[#E3E9E1]">{parts.map((part) => <div key={part._id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><div><strong>{part.name}</strong><span className="ml-2 text-xs text-[#647067]">{part.sku || 'No SKU'} · ₹{part.unitCost} each</span>{part.quantity <= part.lowStockThreshold && <span className="ml-2 rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-800">Low stock</span>}</div><div className="flex items-center gap-2"><button className="btn-secondary py-1 text-xs" disabled={part.quantity <= 0 || changeQuantity.isPending} onClick={() => changeQuantity.mutate({ id: part._id, quantity: part.quantity - 1 })}>−</button><span>{part.quantity}</span><button className="btn-secondary py-1 text-xs" disabled={changeQuantity.isPending} onClick={() => changeQuantity.mutate({ id: part._id, quantity: part.quantity + 1 })}>+</button></div></div>)}</div>}
  </section>;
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
              <th className="px-4 py-3">Collection mode</th>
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
                <td className="px-4 py-3">{p.metadata?.manualMethod || (p.provider === 'RAZORPAY' ? 'Online' : '—')}</td>
                <td className="px-4 py-3"><StatusBadge status={p.payoutStatus} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SubsidyClaimsPanel />
    </div>
  );
}

function SubsidyClaimsPanel() {
  const client = useQueryClient();
  const [form, setForm] = useState({ equipmentUnitId: '', purchaseCost: '', subsidyPercent: '40', applicationReference: '' });
  const { data: equipment = [] } = useQuery({ queryKey: ['owner-equipment'], queryFn: async () => (await api.get('/owners/equipment')).data.data });
  const { data: claims = [], isLoading } = useQuery({ queryKey: ['owner-subsidy-claims'], queryFn: async () => (await api.get('/owners/subsidy-claims')).data.data });
  const units = equipment.flatMap((listing) => (listing.units || []).map((unit) => ({ ...unit, equipmentName: listing.name })));
  const create = useMutation({
    mutationFn: (body) => api.post('/owners/subsidy-claims', body),
    onSuccess: () => { setForm({ equipmentUnitId: '', purchaseCost: '', subsidyPercent: '40', applicationReference: '' }); client.invalidateQueries({ queryKey: ['owner-subsidy-claims'] }); toast.success('Subsidy claim saved'); },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not save subsidy claim'),
  });
  const update = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/owners/subsidy-claims/${id}`, { status }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['owner-subsidy-claims'] }),
    onError: (error) => toast.error(error.response?.data?.message || 'Could not update claim'),
  });
  return <section className="card space-y-4 p-5"><div><h2 className="font-bold">Equipment subsidy claims</h2><p className="text-xs text-[#647067]">Track purchase cost, the expected 40% claim, reference, and approval/payment status.</p></div>
    <form className="grid gap-2 sm:grid-cols-4" onSubmit={(event) => { event.preventDefault(); create.mutate({ ...form, purchaseCost: Number(form.purchaseCost), subsidyPercent: Number(form.subsidyPercent) }); }}>
      <select required className="input-field" value={form.equipmentUnitId} onChange={(event) => setForm({ ...form, equipmentUnitId: event.target.value })}><option value="">Select equipment unit</option>{units.map((unit) => <option key={unit._id} value={unit._id}>{unit.equipmentName} · {unit.assetCode}</option>)}</select>
      <input required min="1" type="number" className="input-field" placeholder="Purchase cost ₹" value={form.purchaseCost} onChange={(event) => setForm({ ...form, purchaseCost: event.target.value })} />
      <input required min="0" max="100" type="number" className="input-field" placeholder="Percent (40)" value={form.subsidyPercent} onChange={(event) => setForm({ ...form, subsidyPercent: event.target.value })} />
      <input className="input-field" placeholder="Application reference" value={form.applicationReference} onChange={(event) => setForm({ ...form, applicationReference: event.target.value })} />
      <button disabled={create.isPending || !units.length} className="btn-primary py-2 text-xs sm:col-span-4">Add subsidy claim</button>
    </form>
    {isLoading ? <LoadingSkeleton rows={2} /> : !claims.length ? <p className="text-sm text-[#647067]">No subsidy claims recorded.</p> : <div className="divide-y divide-[#E3E9E1]">{claims.map((claim) => <div key={claim._id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"><div><strong>{claim.equipmentUnitId?.assetCode || 'Equipment'}</strong><span className="ml-2 text-[#647067]">Expected: {formatCurrency(claim.purchaseCost * claim.subsidyPercent / 100)} · Ref: {claim.applicationReference || '—'}</span></div><select aria-label="Subsidy claim status" className="input-field w-auto" value={claim.status} onChange={(event) => update.mutate({ id: claim._id, status: event.target.value })}>{['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'RECEIVED'].map((status) => <option key={status}>{status}</option>)}</select></div>)}</div>}
  </section>;
}
