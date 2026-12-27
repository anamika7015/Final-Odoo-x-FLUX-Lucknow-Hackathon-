import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Building2,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Eye,
  PlusCircle,
  PauseCircle,
  Phone,
  PlayCircle,
  Search,
  Tractor,
  Trash2,
  Users,
  UserRoundCheck,
  Wallet,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export function AdminDashboard() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => (await api.get('/admin/dashboard')).data.data,
  });

  if (isLoading) return <LoadingSkeleton rows={5} />;
  if (isError) return <div role="alert" className="card flex flex-wrap items-center justify-between gap-3 p-5 text-sm text-red-700">Could not load the Super Admin Dashboard. Check the connection and retry.<button type="button" onClick={() => refetch()} className="btn-secondary py-1.5 text-xs"><RefreshCw className="h-3.5 w-3.5" /> Retry</button></div>;
  const s = data?.stats || {};

  return (
    <div className="space-y-6">
      <PageHeader title="Super Admin Dashboard" description="Platform-wide monitoring, owner management, equipment approvals, and revenue." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard title="Platform Commission" value={formatCurrency(s.totalRevenue)} subtitle="Configured commission only" icon={CreditCard} tone="green" />
        <StatCard title="Gross Rental Volume" value={formatCurrency(s.grossRentalVolume)} subtitle={`${s.totalPayments || 0} unique paid bookings`} icon={Wallet} tone="earth" />
        <StatCard title="Owner Earnings" value={formatCurrency(s.ownerEarnings)} subtitle={`Refunds: ${formatCurrency(s.totalRefunds)} • Pending: ${formatCurrency(s.pendingRefunds)}`} icon={Building2} tone="green" />
        <StatCard title="Total Users" value={(s.totalFarmers || 0) + (s.totalOwners || 0) + (s.totalOperators || 0)} subtitle={`${s.totalFarmers || 0} farmers • ${s.totalOwners || 0} owners • ${s.totalOperators || 0} operators`} icon={Users} tone="green" />
        <StatCard title="Equipment Listings" value={s.totalEquipment || 0} subtitle={`${s.pendingEquipment || 0} pending approval`} icon={Tractor} tone="earth" />
        <StatCard title="Platform Bookings" value={s.totalBookings || 0} subtitle="All booking statuses" icon={CalendarCheck} tone="neutral" />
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
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [accountStatus, setAccountStatus] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const { data: result, isLoading, isError } = useQuery({
    queryKey: ['admin-owners', page, search, accountStatus],
    queryFn: async () => (await api.get('/admin/owners', {
      params: { page, limit: 10, search, status: accountStatus || undefined },
    })).data.data,
  });
  const { data: detail, isLoading: detailLoading, isError: detailFailed } = useQuery({
    queryKey: ['admin-owner', selectedId],
    queryFn: async () => (await api.get(`/admin/owners/${selectedId}`)).data.data,
    enabled: Boolean(selectedId),
  });
  const owners = result?.owners || [];
  const pagination = result?.pagination || { page: 1, pages: 1, total: 0 };
  const refreshOwners = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-owners'] });
    queryClient.invalidateQueries({ queryKey: ['admin-owner', selectedId] });
  };

  const accountMutation = useMutation({
    mutationFn: ({ id, accountStatus }) => api.patch(`/admin/owners/${id}/status`, { accountStatus }),
    onSuccess: () => {
      toast.success('Owner account status updated');
      refreshOwners();
    },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not update owner account status'),
  });

  const deleteOwnerMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/owners/${id}`),
    onSuccess: () => {
      toast.success('Rental owner permanently deleted');
      setSelectedId('');
      refreshOwners();
    },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not delete rental owner'),
  });

  const listingMutation = useMutation({
    mutationFn: ({ id, action }) => api.patch(`/admin/equipment/${id}/visibility`, { action }),
    onSuccess: () => {
      toast.success('Listing visibility updated');
      refreshOwners();
    },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not update listing visibility'),
  });

  const deleteListingMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/equipment/${id}`),
    onSuccess: () => {
      toast.success('Listing permanently deleted');
      refreshOwners();
    },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not delete listing'),
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  if (isError) return <div role="alert" className="card p-5 text-sm text-red-700">Could not load rental owners. Please retry.</div>;

  return (
    <div className="space-y-4">
      <PageHeader title="Rental Owners Management" description="Review owner profiles, manage account access, and moderate equipment listings." />
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <label className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647067]" />
          <input
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            placeholder="Search business, owner, email or phone"
            className="w-full rounded-lg border border-[#E3E9E1] py-2 pl-9 pr-3 text-sm"
          />
        </label>
        <select
          value={accountStatus}
          onChange={(event) => { setAccountStatus(event.target.value); setPage(1); }}
          className="rounded-lg border border-[#E3E9E1] bg-white px-3 py-2 text-sm"
          aria-label="Filter by account status"
        >
          <option value="">All account statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="PENDING">Pending</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>
      {owners.map((o) => (
        <div key={o._id} className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-[220px]">
              <div className="flex flex-wrap items-center gap-2">
                <Building2 className="h-4 w-4 text-[#287A3D]" />
                <h3 className="font-bold text-[#17221A]">{o.businessDetails?.businessName || o.userId?.name || 'Rental owner'}</h3>
                <StatusBadge status={o.userId?.accountStatus} />
              </div>
              <p className="mt-1 text-xs text-[#647067]">
                {o.userId?.email || 'No email'} • {o.address?.district || '—'}, {o.address?.state || '—'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setSelectedId(selectedId === o._id ? '' : o._id)} className="btn-secondary py-1.5 text-xs">
                <Eye className="h-3.5 w-3.5" /> {selectedId === o._id ? 'Hide details' : 'Details'}
              </button>
              <button
                onClick={() => accountMutation.mutate({ id: o._id, accountStatus: o.userId?.accountStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED' })}
                className="btn-secondary py-1.5 text-xs"
              >
                {o.userId?.accountStatus === 'SUSPENDED' ? <UserRoundCheck className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                {o.userId?.accountStatus === 'SUSPENDED' ? 'Unban' : 'Suspend'}
              </button>
              <button
                onClick={() => window.confirm(`Permanently delete ${o.businessDetails?.businessName || o.userId?.name || 'this owner'}? This cannot be undone.`) && deleteOwnerMutation.mutate(o._id)}
                className="btn-secondary py-1.5 text-xs text-[#DC2626]"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          </div>
          {selectedId === o._id && (
            <div className="mt-5 border-t border-[#E3E9E1] pt-4">
              {detailLoading ? <LoadingSkeleton rows={3} /> : detailFailed ? (
                <p role="alert" className="text-sm text-red-700">Could not load owner details. Please retry.</p>
              ) : detail && (
                <OwnerDetail
                  detail={detail}
                  onListingVisibility={(id, action) => listingMutation.mutate({ id, action })}
                  onDeleteListing={(id, name) => window.confirm(`Permanently delete listing "${name}"?`) && deleteListingMutation.mutate(id)}
                />
              )}
            </div>
          )}
        </div>
      ))}
      {!owners.length && <div className="card p-8 text-center text-sm text-[#647067]">No rental owners match these filters.</div>}
      <div className="flex items-center justify-between text-sm text-[#647067]">
        <span>{pagination.total} owner{pagination.total === 1 ? '' : 's'} • Page {pagination.page} of {Math.max(1, pagination.pages)}</span>
        <div className="flex gap-2">
          <button disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="btn-secondary py-1.5 text-xs disabled:opacity-40">
            <ChevronLeft className="h-3.5 w-3.5" /> Previous
          </button>
          <button disabled={page >= pagination.pages} onClick={() => setPage((value) => value + 1)} className="btn-secondary py-1.5 text-xs disabled:opacity-40">
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function OwnerDetail({ detail, onListingVisibility, onDeleteListing }) {
  const owner = detail.owner;
  const user = owner.userId || {};
  const business = owner.businessDetails || {};
  const address = owner.address || {};
  const taxDetails = owner.taxDetails || {};
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <h4 className="mb-2 text-xs font-bold uppercase text-[#647067]">Account</h4>
          <p className="text-sm font-semibold text-[#17221A]">{user.name || '—'}</p>
          <p className="mt-1 text-xs text-[#647067]">{user.email || '—'}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#647067]"><Phone className="h-3 w-3" />{user.phone || '—'}</p>
        </div>
        <div>
          <h4 className="mb-2 text-xs font-bold uppercase text-[#647067]">Business</h4>
          <p className="text-sm font-semibold text-[#17221A]">{business.legalBusinessName || business.businessName || '—'}</p>
          <p className="mt-1 text-xs text-[#647067]">{business.businessType || '—'} • {business.category || 'No category'}</p>
          <p className="mt-1 text-xs text-[#647067]">Business email: {business.email || '—'} • Phone: {business.phone || owner.alternatePhone || '—'}</p>
          {business.description && <p className="mt-1 text-xs text-[#647067]">{business.description}</p>}
        </div>
        <div>
          <h4 className="mb-2 text-xs font-bold uppercase text-[#647067]">Business address</h4>
          <p className="text-sm text-[#17221A]">{[address.street, address.village, address.district, address.state, address.pincode].filter(Boolean).join(', ') || '—'}</p>
          <p className="mt-1 text-xs text-[#647067]">Service radius: {address.serviceRadiusKm || '—'} km</p>
          {!!owner.serviceAreas?.length && <p className="mt-1 text-xs text-[#647067]">Service areas: {owner.serviceAreas.join(', ')}</p>}
          {address.googleMapsLink && <a href={address.googleMapsLink} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-[#287A3D]">Open map location</a>}
        </div>
        <div>
          <h4 className="mb-2 text-xs font-bold uppercase text-[#647067]">Tax registration</h4>
          <p className="text-xs text-[#647067]">GST registered: {taxDetails.gstRegistered ? 'Yes' : 'No'}{taxDetails.gstin ? ` • GSTIN: ${taxDetails.gstin}` : ''}</p>
          {taxDetails.pan && <p className="mt-1 text-xs text-[#647067]">PAN: {taxDetails.pan}</p>}
        </div>
        {owner.encryptedPayoutDetails && (
          <div>
            <h4 className="mb-2 text-xs font-bold uppercase text-[#647067]">Payout preference</h4>
            <p className="text-xs text-[#647067]">{owner.encryptedPayoutDetails.preferredMethod || 'BANK'} • {owner.encryptedPayoutDetails.accountNumberMasked || owner.encryptedPayoutDetails.upiId || 'No payout destination'}</p>
            <p className="mt-1 text-xs text-[#647067]">{owner.encryptedPayoutDetails.accountHolderName || ''} {owner.encryptedPayoutDetails.bankName || ''}</p>
          </div>
        )}
      </div>
      <div>
        <h4 className="mb-2 text-xs font-bold uppercase text-[#647067]">Owned listings ({detail.listings?.length || 0})</h4>
        <div className="space-y-2">
          {(detail.listings || []).map((listing) => (
            <div key={listing._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E3E9E1] p-3">
              <div className="flex min-w-[200px] items-center gap-3">
                {listing.images?.[0]?.secureUrl && <img src={listing.images.find((image) => image.isPrimary)?.secureUrl || listing.images[0].secureUrl} alt="" className="h-12 w-14 rounded object-cover" />}
                <div>
                  <p className="text-sm font-semibold text-[#17221A]">{listing.name}</p>
                  <p className="text-xs text-[#647067]">{listing.categoryId?.name || 'Uncategorized'} • {listing.location?.district}, {listing.location?.state} • {formatCurrency(listing.pricing?.amount)}/{listing.pricing?.unit}</p>
                  <StatusBadge status={listing.status} />
                </div>
              </div>
              <div className="flex gap-2">
                {listing.status === 'APPROVED' && (
                  <button onClick={() => onListingVisibility(listing._id, 'PAUSE')} className="btn-secondary py-1.5 text-xs">
                    <PauseCircle className="h-3.5 w-3.5" /> Pause
                  </button>
                )}
                {listing.status === 'PAUSED' && (
                  <button onClick={() => onListingVisibility(listing._id, 'UNPAUSE')} className="btn-secondary py-1.5 text-xs">
                    <PlayCircle className="h-3.5 w-3.5" /> Unpause
                  </button>
                )}
                <button onClick={() => onDeleteListing(listing._id, listing.name)} className="btn-secondary py-1.5 text-xs text-[#DC2626]">
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
          {!detail.listings?.length && <p className="text-xs text-[#647067]">This owner has no equipment listings.</p>}
        </div>
      </div>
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
      <PageHeader
        title="Equipment Management"
        description="Review, create and edit equipment listings across rental owners."
        actions={<Link to="/admin/equipment/new" className="btn-primary"><PlusCircle className="h-4 w-4" /> Add Equipment</Link>}
      />
      {items.length === 0 ? (
        <EmptyState
          icon={Tractor}
          title="No equipment listings yet"
          description="Create an equipment listing for an active rental owner."
          action={<Link to="/admin/equipment/new" className="btn-primary">Add Equipment</Link>}
        />
      ) : items.map((eq) => (
        <div key={eq._id} className="card p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-[#17221A]">{eq.name}</h3>
              <StatusBadge status={eq.status} />
              <StatusBadge status={eq.availability?.status || 'UNAVAILABLE'} />
            </div>
            <p className="text-xs text-[#647067]">
              {eq.categoryId?.name} • Owner: {eq.ownerId?.name} • {formatCurrency(eq.pricing?.amount * (1 - Number(eq.pricing?.offerPercent || 0) / 100))}/{eq.pricing?.unit}
            </p>
            <p className="mt-1 text-[11px] font-mono text-[#647067]">ID: {eq.equipmentCode || eq._id}</p>
          </div>
          <div className="flex gap-2">
            <Link to={`/admin/equipment/${eq._id}/edit`} className="btn-secondary py-1.5 text-xs">Edit Equipment</Link>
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
        { label: 'Schedule', render: (r) => <Link className="font-semibold text-[#287A3D] hover:underline" to={`/admin/tracking?bookingId=${r._id}`}>View timeline</Link> },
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

export function AdminOperatorsView() {
  return (
    <AdminSimpleListPage
      title="Platform Operators"
      description="Monitor operator availability and upcoming booking assignments."
      endpoint="/admin/operators"
      columns={[
        { label: 'Operator', render: (row) => row.userId?.name || '—' },
        { label: 'Owner', render: (row) => row.ownerId?.name || '—' },
        { label: 'Status', render: (row) => <StatusBadge status={row.currentStatus || row.availabilityStatus} /> },
        { label: 'Active until', render: (row) => row.activeBookingEnd ? formatDateTime(row.activeBookingEnd) : '—' },
        { label: 'Next booking', render: (row) => row.nextBookingStart ? formatDateTime(row.nextBookingStart) : '—' },
      ]}
    />
  );
}

export function AdminReportsPage() {
  const [form, setForm] = useState({
    from: '',
    to: '',
    ownerId: '',
    farmerId: '',
    bookingStatus: '',
    paymentStatus: '',
    state: '',
    district: '',
  });
  const [filters, setFilters] = useState({});
  const { data: ownersData } = useQuery({
    queryKey: ['admin-report-owners'],
    queryFn: async () => (await api.get('/admin/owners', { params: { limit: 100 } })).data.data,
  });
  const { data: farmers = [] } = useQuery({
    queryKey: ['admin-report-farmers'],
    queryFn: async () => (await api.get('/admin/farmers')).data.data,
  });
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-reports', filters],
    queryFn: async () => (await api.get('/admin/reports', { params: filters })).data.data,
  });

  const owners = ownersData?.owners || [];
  const summary = data?.summary || {};
  const reportRows = {
    bookingsByStatus: Array.isArray(data?.bookingsByStatus) ? data.bookingsByStatus : [],
    paymentsByStatus: Array.isArray(data?.paymentsByStatus) ? data.paymentsByStatus : [],
    bookingsByRegion: Array.isArray(data?.bookingsByRegion) ? data.bookingsByRegion : [],
    topOwners: Array.isArray(data?.topOwners) ? data.topOwners : [],
    receivablesByVillage: Array.isArray(data?.receivablesByVillage) ? data.receivablesByVillage : [],
  };
  const inputClass = 'input-field mt-1';
  const downloadReport = () => {
    const records = [
      ['Section', 'Name', 'Count', 'Amount'],
      ...reportRows.bookingsByStatus.map((row) => ['Bookings by status', row._id, row.count, '']),
      ...reportRows.paymentsByStatus.map((row) => ['Payments by status', row._id, row.count, row.amount]),
      ...reportRows.bookingsByRegion.map((row) => ['Bookings by region', [row._id?.state, row._id?.district].filter(Boolean).join(' / '), row.count, '']),
      ...reportRows.topOwners.map((row) => ['Top owners', row.ownerName || 'Deleted owner', row.bookingCount, row.grossAmount]),
      ...reportRows.receivablesByVillage.map((row) => ['Receivables by village', row.village, row.bookingCount, row.amountDue]),
    ];
    const csv = records.map((record) => record.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'dharti-platform-report.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };
  return (
    <div className="space-y-5">
      <PageHeader title="Platform Reports" description="Analyze booking activity, regional demand, payment collection, refunds and owner earnings." actions={data && <button type="button" onClick={downloadReport} className="btn-secondary"><Download className="h-4 w-4" /> Export CSV</button>} />
      <form className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => {
        event.preventDefault();
        setFilters(Object.fromEntries(Object.entries(form).filter(([, value]) => value)));
      }}>
        <label className="text-xs font-semibold">From date<input type="date" className={inputClass} value={form.from} onChange={(event) => setForm({ ...form, from: event.target.value })} /></label>
        <label className="text-xs font-semibold">To date<input type="date" className={inputClass} value={form.to} onChange={(event) => setForm({ ...form, to: event.target.value })} /></label>
        <label className="text-xs font-semibold">Rental owner
          <select className={inputClass} value={form.ownerId} onChange={(event) => setForm({ ...form, ownerId: event.target.value })}>
            <option value="">All owners</option>{owners.map((owner) => <option key={owner.userId?._id} value={owner.userId?._id}>{owner.businessDetails?.businessName || owner.userId?.name}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold">Farmer
          <select className={inputClass} value={form.farmerId} onChange={(event) => setForm({ ...form, farmerId: event.target.value })}>
            <option value="">All farmers</option>{farmers.map((farmer) => <option key={farmer._id} value={farmer._id}>{farmer.name}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold">Booking status
          <select className={inputClass} value={form.bookingStatus} onChange={(event) => setForm({ ...form, bookingStatus: event.target.value })}>
            <option value="">All statuses</option>{['PENDING_PAYMENT', 'CONFIRMED', 'READY', 'ON_THE_WAY', 'IN_PROGRESS', 'RETURN_PENDING', 'OVERDUE', 'RETURNED', 'INSPECTION_PENDING', 'COMPLETED', 'CANCELLED', 'EXPIRED'].map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold">Payment status
          <select className={inputClass} value={form.paymentStatus} onChange={(event) => setForm({ ...form, paymentStatus: event.target.value })}>
            <option value="">All payment statuses</option>{['PENDING', 'PAID', 'FAILED', 'REFUND_PENDING', 'REFUNDED', 'PARTIALLY_REFUNDED'].map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold">State<input className={inputClass} value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} /></label>
        <label className="text-xs font-semibold">District<input className={inputClass} value={form.district} onChange={(event) => setForm({ ...form, district: event.target.value })} /></label>
        <button type="submit" className="btn-primary sm:col-span-2 lg:col-span-4">Apply report filters</button>
      </form>

      {isLoading ? <LoadingSkeleton rows={5} /> : isError ? (
        <div role="alert" className="card flex flex-wrap items-center justify-between gap-3 p-5 text-sm text-red-700">Could not load reports for the selected filters. Check the connection and retry.<button type="button" onClick={() => refetch()} className="btn-secondary py-1.5 text-xs"><RefreshCw className="h-3.5 w-3.5" /> Retry</button></div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard title="Gross Rental Volume" value={formatCurrency(summary.grossRentalVolume)} subtitle={`${summary.successfulPayments || 0} unique paid bookings`} icon={CreditCard} tone="green" />
            <StatCard title="Refunds" value={formatCurrency(summary.totalRefunds)} subtitle={`Pending refund: ${formatCurrency(summary.pendingRefunds)}`} icon={CreditCard} tone="warning" />
            <StatCard title="Net Collected" value={formatCurrency(summary.netCustomerPayments)} subtitle="After completed refunds" icon={Wallet} tone="green" />
            <StatCard title="Owner Earnings" value={formatCurrency(summary.ownerEarnings)} subtitle="After refunds and configured commission" icon={Building2} tone="earth" />
            <StatCard title="Platform Commission" value={formatCurrency(summary.platformCommission)} subtitle="No commission rate is configured by default" icon={CreditCard} tone="neutral" />
            <StatCard title="Bookings" value={summary.bookings || 0} subtitle="Matching the selected booking filters" icon={CalendarCheck} tone="earth" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <ReportTable title="Bookings by status" rows={Array.isArray(data?.bookingsByStatus) ? data.bookingsByStatus : []} columns={[['Status', (row) => row._id], ['Count', (row) => row.count]]} />
            <ReportTable title="Payment attempts by status" rows={Array.isArray(data?.paymentsByStatus) ? data.paymentsByStatus : []} columns={[['Status', (row) => row._id], ['Count', (row) => row.count], ['Gross amount', (row) => formatCurrency(row.amount)]]} />
            <ReportTable title="Bookings by state and district" rows={Array.isArray(data?.bookingsByRegion) ? data.bookingsByRegion : []} columns={[['State', (row) => row._id?.state || '—'], ['District', (row) => row._id?.district || '—'], ['Count', (row) => row.count]]} />
            <ReportTable title="Top owners by gross paid volume" rows={Array.isArray(data?.topOwners) ? data.topOwners : []} columns={[['Owner', (row) => row.ownerName || 'Deleted owner'], ['Bookings', (row) => row.bookingCount], ['Gross volume', (row) => formatCurrency(row.grossAmount)]]} />
          </div>
        </>
      )}
    </div>
  );
}

function ReportTable({ title, rows, columns }) {
  return (
    <section className="card overflow-hidden">
      <h2 className="border-b border-[#E3E9E1] px-4 py-3 text-sm font-bold text-[#17221A]">{title}</h2>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAF6] text-[#647067]"><tr>{columns.map(([label]) => <th key={label} className="px-4 py-2">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-[#E3E9E1]">{rows.map((row, index) => <tr key={row._id || index}>{columns.map(([label, render]) => <td key={label} className="px-4 py-2.5">{render(row)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : <p className="p-4 text-sm text-[#647067]">No matching records.</p>}
    </section>
  );
}
