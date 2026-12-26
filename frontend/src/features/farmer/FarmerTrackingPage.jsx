import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Clock3, Navigation } from 'lucide-react';
import { api } from '@/services/api';
import { LiveTrackingMap } from '@/features/tracking/LiveTrackingMap';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatDateTime } from '@/lib/utils';

const CLOSED_STATUSES = new Set(['RETURNED', 'COMPLETED', 'CANCELLED']);
const RETURNED_STATUSES = new Set(['RETURNED', 'COMPLETED']);

function ReturnCountdown({ booking }) {
  const [now, setNow] = useState(Date.now());
  const returned = Boolean(booking.actualReturnAt) || RETURNED_STATUSES.has(booking.bookingStatus);
  const closed = returned || CLOSED_STATUSES.has(booking.bookingStatus);
  const dueAt = new Date(booking.returnDueAt || booking.endDate).getTime();

  useEffect(() => {
    if (closed) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [closed]);

  const remaining = Math.max(0, dueAt - now);
  const days = Math.floor(remaining / 86_400_000);
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000);
  const overdue = !closed && dueAt <= now;

  return (
    <div className="card flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="flex items-start gap-3">
        <Clock3 className="mt-0.5 h-5 w-5 text-[#3D7A45]" />
        <div>
          <p className="font-semibold text-[#17221A]">
            {returned ? 'Equipment returned' : booking.bookingStatus === 'CANCELLED' ? 'Booking cancelled' : overdue ? 'Return is overdue' : 'Time until return'}
          </p>
          <p className="text-sm text-[#647067]">
            {returned
              ? booking.actualReturnAt
                ? `Confirmed at ${formatDateTime(booking.actualReturnAt)}`
                : 'Return confirmed.'
              : booking.bookingStatus === 'CANCELLED'
                ? 'Return countdown stopped because this booking was cancelled.'
                : `Return due ${formatDateTime(booking.returnDueAt || booking.endDate)}`}
          </p>
        </div>
      </div>
      {!closed && (
        <p className={`font-mono text-lg font-bold tabular-nums ${overdue ? 'text-red-700' : 'text-[#287A3D]'}`}>
          {overdue ? 'Overdue' : `${days}d ${hours}h ${minutes}m ${seconds}s`}
        </p>
      )}
    </div>
  );
}

export function FarmerTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname } = useLocation();
  const role = useSelector((state) => state.auth.user?.role);
  const selectedId = searchParams.get('bookingId') || '';
  const ownerView = pathname.startsWith('/owner/');
  const adminView = role === 'SUPER_ADMIN';
  const bookingsEndpoint = adminView ? '/admin/bookings' : ownerView ? '/owners/bookings' : '/bookings/my';

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: [adminView ? '/admin/bookings' : ownerView ? 'owner-bookings' : 'my-bookings', role],
    queryFn: async () => (await api.get(bookingsEndpoint)).data.data,
  });

  const activeBooking = bookings.find((b) => b._id === selectedId) || bookings[0];
  const deliveryCoordinates = activeBooking?.deliveryLocation?.coordinates
    || (activeBooking?.fieldId?.coordinatesCaptured ? activeBooking.fieldId.coordinates?.coordinates : undefined);
  const savedEquipmentLocation = activeBooking?.equipmentLocation;
  const listedEquipmentLocation = activeBooking?.equipmentId?.location;
  const equipmentCoordinates = savedEquipmentLocation?.coordinates
    || (listedEquipmentLocation?.locationCaptured ? listedEquipmentLocation.geo?.coordinates : undefined);

  return (
    <div className="space-y-5">
      <PageHeader title="Live Equipment Tracking" description="Real-time foreground GPS updates via Socket.IO and OpenStreetMap." />
      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : !activeBooking ? (
        <EmptyState icon={Navigation} title="No bookings to track" description={ownerView ? 'Owner bookings will appear here.' : 'Once you book machinery, track it here.'} />
      ) : (
        <div className="space-y-4">
          <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
            <select
              value={activeBooking._id}
              onChange={(e) => setSearchParams({ bookingId: e.target.value })}
              className="input-field max-w-md"
            >
              {bookings.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.bookingNumber} — {b.equipmentId?.name} ({b.bookingStatus})
                </option>
              ))}
            </select>
            <StatusBadge status={activeBooking.bookingStatus} />
          </div>

          <div className="card p-4">
            <LiveTrackingMap
              bookingId={activeBooking._id}
              initialLocation={activeBooking.latestLocation}
              destinationCoords={deliveryCoordinates}
              equipmentCoords={equipmentCoordinates}
              destinationAddress={activeBooking.deliveryLocation?.address || activeBooking.fieldId}
              equipmentAddress={savedEquipmentLocation?.address || listedEquipmentLocation}
            />
          </div>
          <ReturnCountdown booking={activeBooking} />
        </div>
      )}
    </div>
  );
}
