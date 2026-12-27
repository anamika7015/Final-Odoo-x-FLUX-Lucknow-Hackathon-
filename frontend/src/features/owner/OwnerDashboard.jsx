import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  CalendarCheck,
  PlusCircle,
  Tractor,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '@/services/api';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { formatCurrency } from '@/lib/utils';

export function OwnerDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['owner-dashboard'],
    queryFn: async () => (await api.get('/owners/dashboard')).data.data,
  });

  if (isLoading) return <LoadingSkeleton rows={5} />;

  const stats = data?.stats || {};
  const monthlyRevenue = data?.monthlyRevenue || [];
  const recentBookings = data?.recentBookings || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rental Owner Dashboard"
        description="Real-time overview of your equipment fleet, bookings, utilization, and earnings."
        actions={
          <Link to="/owner/equipment/new" className="btn-primary">
            <PlusCircle className="h-4 w-4" /> Add Equipment
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard title="Total Earnings" value={formatCurrency(stats.totalEarnings)} subtitle={`Pending payout: ${formatCurrency(stats.pendingPayouts)}`} icon={Wallet} tone="green" />
        <StatCard title="Today's Earnings" value={formatCurrency(stats.todayEarnings)} subtitle="After refunds and commission" icon={Wallet} tone="green" />
        <StatCard title="Last 7 Days" value={formatCurrency(stats.weeklyEarnings)} subtitle="Owner net collected" icon={Wallet} tone="earth" />
        <StatCard title="This Month" value={formatCurrency(stats.monthlyEarnings)} subtitle={`Refunds ${formatCurrency(stats.totalRefunds)} • Pending ${formatCurrency(stats.pendingRefunds)}`} icon={Wallet} tone="earth" />
        <StatCard title="Equipment Units" value={`${stats.availableUnits || 0} / ${stats.totalUnits || 0}`} subtitle={`${stats.totalListings || 0} listings • ${stats.utilizationPercent || 0}% utilized`} icon={Tractor} tone="green" />
        <StatCard title="Active Rentals" value={stats.activeRentals || 0} subtitle={`${stats.upcomingBookings || 0} upcoming`} icon={CalendarCheck} tone="earth" />
        <StatCard title="Overdue Equipment" value={stats.overdueEquipment || 0} subtitle={`${stats.activeOperators || 0} active operators`} icon={AlertTriangle} tone={stats.overdueEquipment > 0 ? 'danger' : 'neutral'} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-7">
          <h2 className="text-base font-bold text-[#17221A] mb-4">Monthly Revenue (INR)</h2>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E9E1" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#647067' }} />
                <YAxis tick={{ fontSize: 12, fill: '#647067' }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Bar dataKey="revenue" fill="#287A3D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#17221A]">Financial Summary</h2>
            <Users className="h-4 w-4 text-[#287A3D]" />
          </div>
          <div className="rounded-lg bg-[#F8FAF6] p-3.5 border border-[#E3E9E1] flex justify-between">
            <span className="text-sm text-[#647067]">Total Operating Expenses</span>
            <span className="font-bold text-[#17221A]">{formatCurrency(stats.totalExpenses)}</span>
          </div>
          <div className="rounded-lg bg-[#EAF5E8] p-3.5 border border-[#287A3D]/20 flex justify-between">
            <span className="text-sm font-medium text-[#287A3D]">Net Operating Profit</span>
            <span className="font-bold text-[#287A3D]">{formatCurrency(stats.netOperatingProfit)}</span>
          </div>
          <div className="rounded-lg bg-white p-3.5 border border-[#E3E9E1] flex justify-between">
            <span className="text-sm text-[#647067]">Pending Returns</span>
            <span className="font-bold text-[#A66B3F]">{stats.pendingReturns || 0}</span>
          </div>
          <div className="rounded-lg bg-white p-3.5 border border-[#E3E9E1] flex justify-between">
            <span className="text-sm text-[#647067]">Configured platform commission</span>
            <span className="font-bold text-[#17221A]">{formatCurrency(stats.platformCommission)}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card overflow-hidden"><h2 className="border-b border-[#E3E9E1] px-4 py-3 text-sm font-bold">Income, cost and utilization by machine</h2><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-[#F8FAF6] text-[#647067]"><tr><th className="px-3 py-2">Machine</th><th className="px-3 py-2">Jobs</th><th className="px-3 py-2">Booked hrs (30d)</th><th className="px-3 py-2">Use</th><th className="px-3 py-2">Income</th><th className="px-3 py-2">Costs</th><th className="px-3 py-2">Net</th></tr></thead><tbody className="divide-y divide-[#E3E9E1]">{(data?.unitPerformance || []).map((row) => <tr key={row.unitId}><td className="px-3 py-2">{row.equipmentName} · {row.assetCode}</td><td className="px-3 py-2">{row.bookings}</td><td className="px-3 py-2">{row.bookedHoursLast30Days}</td><td className="px-3 py-2">{row.utilizationLast30Days}%</td><td className="px-3 py-2">{formatCurrency(row.ownerRevenue)}</td><td className="px-3 py-2">{formatCurrency(row.operatingCost)}</td><td className="px-3 py-2 font-semibold">{formatCurrency(row.net)}</td></tr>)}</tbody></table></div></section>
        <section className="card overflow-hidden"><h2 className="border-b border-[#E3E9E1] px-4 py-3 text-sm font-bold">Outstanding by village</h2><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-[#F8FAF6] text-[#647067]"><tr><th className="px-3 py-2">Village</th><th className="px-3 py-2">Bookings due</th><th className="px-3 py-2">Amount due</th></tr></thead><tbody className="divide-y divide-[#E3E9E1]">{(data?.receivablesByVillage || []).map((row) => <tr key={row.village}><td className="px-3 py-2">{row.village}</td><td className="px-3 py-2">{row.bookingCount}</td><td className="px-3 py-2 font-semibold">{formatCurrency(row.amountDue)}</td></tr>)}</tbody></table></div>{!data?.receivablesByVillage?.length && <p className="p-4 text-xs text-[#647067]">No outstanding bookings.</p>}</section>
      </div>

      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[#17221A]">Recent Bookings</h2>
          <Link to="/owner/bookings" className="text-xs font-semibold text-[#287A3D] hover:underline">Manage all</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E3E9E1] text-xs uppercase text-[#647067]">
              <tr>
                <th className="pb-3 pr-4">Booking #</th>
                <th className="pb-3 pr-4">Farmer</th>
                <th className="pb-3 pr-4">Equipment</th>
                <th className="pb-3 pr-4">Amount</th>
                <th className="pb-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E9E1]/70">
              {recentBookings.map((b) => (
                <tr key={b._id}>
                  <td className="py-3 pr-4 font-mono text-xs">{b.bookingNumber}</td>
                  <td className="py-3 pr-4">{b.farmerId?.name}</td>
                  <td className="py-3 pr-4">{b.equipmentId?.name}</td>
                  <td className="py-3 pr-4 font-semibold text-[#287A3D]">{formatCurrency(b.pricingSnapshot?.totalAmount)}</td>
                  <td className="py-3"><StatusBadge status={b.bookingStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
