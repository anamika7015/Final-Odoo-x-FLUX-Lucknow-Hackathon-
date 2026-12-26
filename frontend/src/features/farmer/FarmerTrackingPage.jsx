import { useLocation, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Navigation } from 'lucide-react';
import { api } from '@/services/api';
import { LiveTrackingMap } from '@/features/tracking/LiveTrackingMap';
import { BookingReturnCountdown } from '@/features/tracking/BookingReturnCountdown';
import { TrackingShareControl } from '@/features/tracking/TrackingShareControl';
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
            {ownerView && ['CONFIRMED', 'READY', 'ON_THE_WAY', 'IN_PROGRESS', 'RETURN_PENDING', 'OVERDUE'].includes(activeBooking.bookingStatus) && (
              <div className="mb-4 border-b border-[#E3E9E1] pb-4">
                <TrackingShareControl bookingId={activeBooking._id} trackingActive={activeBooking.trackingActive} />
              </div>
            )}
            <LiveTrackingMap
              bookingId={activeBooking._id}
              initialLocation={activeBooking.latestLocation}
              destinationCoords={deliveryCoordinates}
              equipmentCoords={equipmentCoordinates}
              destinationAddress={activeBooking.deliveryLocation?.address || activeBooking.fieldId}
              equipmentAddress={savedEquipmentLocation?.address || listedEquipmentLocation}
            />
          </div>
          <BookingReturnCountdown booking={activeBooking} />
        </div>
      )}
    </div>
  );
}
