import { useLocation, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { CalendarClock } from 'lucide-react';
import { api } from '@/services/api';
import { EquipmentTimeline } from '@/features/tracking/EquipmentTimeline';
import { BookingReturnCountdown } from '@/features/tracking/BookingReturnCountdown';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';

export function FarmerTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname } = useLocation();
  const role = useSelector((state) => state.auth.user?.role);
  const selectedId = searchParams.get('bookingId') || '';
  const ownerView = pathname.startsWith('/owner/');
  const adminView = role === 'SUPER_ADMIN';
  const bookingsEndpoint = adminView ? '/admin/bookings' : ownerView ? '/owners/bookings' : '/bookings/my';
  const { data: result, isLoading, isError, refetch } = useQuery({
    queryKey: [adminView ? '/admin/bookings' : ownerView ? 'owner-bookings' : 'my-bookings', role],
    queryFn: async () => (await api.get(bookingsEndpoint)).data.data,
  });
  const bookings = Array.isArray(result) ? result : result?.bookings || [];
  const activeBooking = bookings.find((booking) => booking._id === selectedId) || bookings[0];

  return (
    <div className="space-y-5">
      <PageHeader title="Equipment Schedule & Tracking" description="Follow equipment booking dates, return deadlines, and recorded trip updates." />
      {isLoading ? <LoadingSkeleton rows={4} /> : isError ? (
        <div role="alert" className="card flex flex-wrap items-center justify-between gap-3 p-5 text-sm text-red-700">
          Could not load equipment schedules. Check the connection and retry.
          <button type="button" onClick={() => refetch()} className="btn-secondary py-1.5 text-xs">Retry</button>
        </div>
      ) : !activeBooking ? (
        <EmptyState icon={CalendarClock} title="No equipment schedules" description="Bookings will appear here with their planned start, return time, and status history." />
      ) : (
        <div className="space-y-4">
          <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <select value={activeBooking._id} onChange={(event) => setSearchParams({ bookingId: event.target.value })} className="input-field max-w-md" aria-label="Select booking">
              {bookings.map((booking) => <option key={booking._id} value={booking._id}>{booking.bookingNumber} — {booking.equipmentId?.name || 'Equipment'} ({booking.bookingStatus})</option>)}
            </select>
            <StatusBadge status={activeBooking.bookingStatus} />
          </div>
          <EquipmentTimeline booking={activeBooking} />
          <BookingReturnCountdown booking={activeBooking} />
        </div>
      )}
    </div>
  );
}
