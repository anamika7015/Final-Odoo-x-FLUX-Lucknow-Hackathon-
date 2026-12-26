import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Bell,
  CalendarCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Navigation,
  Store,
} from 'lucide-react';
import { api } from '@/services/api';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export function FarmerDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['farmer-dashboard'],
    queryFn: async () => (await api.get('/farmers/dashboard')).data.data,
  });

  if (isLoading) return <LoadingSkeleton rows={5} />;

  const stats = data?.stats || {};
  const recentBookings = data?.recentBookings || [];
  const returnReminders = data?.returnReminders || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Farmer Dashboard"
        description="Track your equipment rentals, upcoming bookings, saved fields, and return reminders."
        actions={
          <Link to="/marketplace" className="btn-primary">
            <Store className="h-4 w-4" /> Book Equipment
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Bookings" value={stats.totalBookings || 0} icon={CalendarCheck} tone="green" />
        <StatCard title="Active Rentals" value={stats.activeRentals || 0} icon={Clock} tone="earth" />
        <StatCard title="Pending Payments" value={stats.pendingPayments || 0} icon={CreditCard} tone="warning" />
        <StatCard title="Saved Fields" value={stats.savedFields || 0} icon={MapPin} tone="green" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard title="Upcoming Rentals" value={stats.upcomingRentals || 0} icon={CalendarCheck} tone="neutral" />
        <StatCard title="Completed Rentals" value={stats.completedRentals || 0} icon={CheckCircle2} tone="green" />
        <StatCard title="Unread Alerts" value={stats.unreadNotifications || 0} icon={Bell} tone="warning" />
      </div>

      {returnReminders.length > 0 && (
        <div className="card border-[#E5A11B]/40 bg-amber-50/60 p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#9A6B00]">
            <AlertCircle className="h-4 w-4" /> Return Reminders ({returnReminders.length})
          </div>
          {returnReminders.map((b) => (
            <div key={b._id} className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#17221A]">
              <span>
                <strong>{b.equipmentId?.name}</strong> ({b.bookingNumber}) — Due {formatDateTime(b.returnDueAt)}
              </span>
              <StatusBadge status={b.bookingStatus} />
            </div>
          ))}
        </div>
      )}

      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[#17221A]">Recent Bookings</h2>
          <Link to="/farmer/bookings" className="text-xs font-semibold text-[#287A3D] hover:underline">
            View all
          </Link>
        </div>

        {recentBookings.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="No bookings yet"
            description="Browse the marketplace to book tractors, harvesters, or farming tools."
            action={
              <Link to="/marketplace" className="btn-primary">
                Explore Marketplace
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E3E9E1] text-xs uppercase text-[#647067]">
                <tr>
                  <th className="pb-3 pr-4">Booking #</th>
                  <th className="pb-3 pr-4">Equipment</th>
                  <th className="pb-3 pr-4">Due</th>
                  <th className="pb-3 pr-4">Total</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3">Track</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E9E1]/70">
                {recentBookings.map((b) => (
                  <tr key={b._id} className="hover:bg-[#F8FAF6]/60">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#17221A]">{b.bookingNumber}</td>
                    <td className="py-3 pr-4 font-medium text-[#17221A]">{b.equipmentId?.name || 'Equipment'}</td>
                    <td className="py-3 pr-4 text-xs text-[#647067]">{formatDateTime(b.returnDueAt)}</td>
                    <td className="py-3 pr-4 font-semibold text-[#287A3D]">{formatCurrency(b.pricingSnapshot?.totalAmount)}</td>
                    <td className="py-3 pr-4"><StatusBadge status={b.bookingStatus} /></td>
                    <td className="py-3">
                      <Link
                        to={`/farmer/tracking?bookingId=${b._id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#287A3D] hover:underline"
                      >
                        <Navigation className="h-3.5 w-3.5" /> Track
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
