import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Tractor,
  Users,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export function AdminDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => (await api.get('/admin/dashboard')).data.data,
  });

  if (isLoading) return <LoadingSkeleton rows={5} />;
  const s = data?.stats || {};

  return (
    <div className="space-y-6">
      <PageHeader title="Super Admin Dashboard" description="Platform-wide monitoring, verifications, equipment approvals, and revenue." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Platform Revenue" value={formatCurrency(s.totalRevenue)} subtitle={`${s.totalPayments || 0} paid transactions`} icon={CreditCard} tone="green" />
        <StatCard title="Total Users" value={(s.totalFarmers || 0) + (s.totalOwners || 0) + (s.totalOperators || 0)} subtitle={`${s.totalFarmers || 0} farmers • ${s.totalOwners || 0} owners`} icon={Users} tone="green" />
        <StatCard title="Equipment Listings" value={s.totalEquipment || 0} subtitle={`${s.pendingEquipment || 0} pending approval`} icon={Tractor} tone="earth" />
        <StatCard title="Pending Verifications" value={s.pendingOwners || 0} subtitle={`${s.totalBookings || 0} total bookings`} icon={ShieldCheck} tone={s.pendingOwners > 0 ? 'warning' : 'neutral'} />
      </div>

      <div className="card p-5">
        <h2 className="text-base font-bold text-[#17221A] mb-3">Recent Platform Bookings</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E3E9E1] text-xs uppercase text-[#647067]">
              <tr>
                <th className="pb-2 pr-4">Booking #</th>
                <th className="pb-2 pr-4">Equipment</th>
                <th className="pb-2 pr-4">Farmer</th>
                <th className="pb-2 pr-4">Amount</th>
                <th className="pb-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E9E1]/70">
              {(data?.recentBookings || []).map((b) => (
                <tr key={b._id}>
                  <td className="py-2.5 pr-4 font-mono text-xs">{b.bookingNumber}</td>
                  <td className="py-2.5 pr-4">{b.equipmentId?.name}</td>
                  <td className="py-2.5 pr-4">{b.farmerId?.name}</td>
                  <td className="py-2.5 pr-4 font-semibold text-[#287A3D]">{formatCurrency(b.pricingSnapshot?.totalAmount)}</td>
                  <td className="py-2.5"><StatusBadge status={b.bookingStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminOwnersPage() {
  const queryClient = useQueryClient();
  const { data: owners = [], isLoading } = useQuery({
    queryKey: ['admin-owners'],
    queryFn: async () => (await api.get('/admin/owners')).data.data,
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, decision, rejectionReason }) =>
      api.patch(`/admin/owners/${id}/verify`, { decision, rejectionReason }),
    onSuccess: () => {
      toast.success('Owner verification updated');
      queryClient.invalidateQueries({ queryKey: ['admin-owners'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Rental Owner Verifications" description="Approve or reject rental business onboarding applications." />
      {owners.map((o) => (
        <div key={o._id} className="card p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#287A3D]" />
              <h3 className="font-bold text-[#17221A]">{o.businessDetails?.businessName || o.userId?.name}</h3>
              <StatusBadge status={o.verificationStatus} />
            </div>
            <p className="text-xs text-[#647067] mt-1">
              {o.userId?.email} • {o.address?.district}, {o.address?.state}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => verifyMutation.mutate({ id: o._id, decision: 'APPROVED' })}
              className="btn-primary py-1.5 text-xs"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
            </button>
            <button
              onClick={() => verifyMutation.mutate({ id: o._id, decision: 'REJECTED', rejectionReason: 'Incomplete verification documents' })}
              className="btn-secondary py-1.5 text-xs text-[#DC2626]"
            >
              <XCircle className="h-3.5 w-3.5" /> Reject
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminEquipmentPage() {
  const queryClient = useQueryClient();
  const { data: items = [], isLoading } = useQuery({
    queryKey: ['admin-equipment'],
    queryFn: async () => (await api.get('/admin/equipment')).data.data,
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, decision }) => api.patch(`/admin/equipment/${id}/approve`, { decision }),
    onSuccess: () => {
      toast.success('Equipment status updated');
      queryClient.invalidateQueries({ queryKey: ['admin-equipment'] });
    },
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Equipment Approvals" description="Review listings before they become visible on the public marketplace." />
      {items.map((eq) => (
        <div key={eq._id} className="card p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-[#17221A]">{eq.name}</h3>
              <StatusBadge status={eq.status} />
            </div>
            <p className="text-xs text-[#647067]">
              {eq.categoryId?.name} • Owner: {eq.ownerId?.name} • {formatCurrency(eq.pricing?.amount)}/{eq.pricing?.unit}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => approveMutation.mutate({ id: eq._id, decision: 'APPROVED' })} className="btn-primary py-1.5 text-xs">
              Approve
            </button>
            <button onClick={() => approveMutation.mutate({ id: eq._id, decision: 'REJECTED' })} className="btn-secondary py-1.5 text-xs text-[#DC2626]">
              Reject
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminSimpleListPage({ title, description, endpoint, columns }) {
  const { data = [], isLoading } = useQuery({
    queryKey: [endpoint],
    queryFn: async () => (await api.get(endpoint)).data.data,
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;

  return (
    <div>
      <PageHeader title={title} description={description} />
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E3E9E1] bg-[#F8FAF6] text-xs uppercase text-[#647067]">
            <tr>
              {columns.map((c) => (
                <th key={c.label} className="px-4 py-3">{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3E9E1]/70">
            {data.map((row) => (
              <tr key={row._id}>
                {columns.map((c) => (
                  <td key={c.label} className="px-4 py-3 text-xs">{c.render(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminBookingsView() {
  return (
    <AdminSimpleListPage
      title="Platform Bookings"
      description="Monitor all bookings across farmers and rental owners."
      endpoint="/admin/bookings"
      columns={[
        { label: 'Booking #', render: (r) => <span className="font-mono font-semibold">{r.bookingNumber}</span> },
        { label: 'Equipment', render: (r) => r.equipmentId?.name || '—' },
        { label: 'Farmer', render: (r) => r.farmerId?.name || '—' },
        { label: 'Total', render: (r) => <strong className="text-[#287A3D]">{formatCurrency(r.pricingSnapshot?.totalAmount)}</strong> },
        { label: 'Status', render: (r) => <StatusBadge status={r.bookingStatus} /> },
      ]}
    />
  );
}

export function AdminPaymentsView() {
  return (
    <AdminSimpleListPage
      title="Platform Payments"
      description="Audit Razorpay transactions and settlement statuses."
      endpoint="/admin/payments"
      columns={[
        { label: 'Receipt / Order', render: (r) => <span className="font-mono">{r.receiptNumber || r.razorpayOrderId || '—'}</span> },
        { label: 'Booking', render: (r) => r.bookingId?.bookingNumber || '—' },
        { label: 'Amount', render: (r) => <strong className="text-[#287A3D]">{formatCurrency(r.amount)}</strong> },
        { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        { label: 'Date', render: (r) => formatDateTime(r.paidAt || r.createdAt) },
      ]}
    />
  );
}

export function AdminFarmersView() {
  return (
    <AdminSimpleListPage
      title="Registered Farmers"
      description="View farmer accounts across the marketplace."
      endpoint="/admin/farmers"
      columns={[
        { label: 'Name', render: (r) => <strong className="text-[#17221A]">{r.name}</strong> },
        { label: 'Email', render: (r) => r.email },
        { label: 'Phone', render: (r) => r.phone || '—' },
        { label: 'Status', render: (r) => <StatusBadge status={r.accountStatus} /> },
      ]}
    />
  );
}
