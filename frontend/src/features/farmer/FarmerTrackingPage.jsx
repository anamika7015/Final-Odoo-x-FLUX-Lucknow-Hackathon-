import { useLocation, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Image, Navigation, UserRound } from 'lucide-react';
import { api } from '@/services/api';
import { LiveTrackingMap } from '@/features/tracking/LiveTrackingMap';
import { BookingReturnCountdown } from '@/features/tracking/BookingReturnCountdown';
import { TrackingShareControl } from '@/features/tracking/TrackingShareControl';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatDateTime } from '@/lib/utils';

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

  const trackableBookings = bookings.filter((booking) => (
    ['CONFIRMED', 'READY', 'ON_THE_WAY', 'IN_PROGRESS', 'RETURN_PENDING', 'OVERDUE'].includes(booking.bookingStatus)
  ));
  const activeBooking = trackableBookings.find((booking) => booking._id === selectedId) || trackableBookings[0];
  const { data: tracking } = useQuery({
    queryKey: ['tracking', activeBooking?._id],
    queryFn: async () => (await api.get(`/bookings/${activeBooking._id}/tracking`)).data.data,
    enabled: Boolean(activeBooking?._id),
  });
  const equipment = tracking?.equipment || activeBooking?.equipmentId;
  const operator = tracking?.operator || activeBooking?.operatorId;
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
      ) : !trackableBookings.length ? (
        <EmptyState icon={Navigation} title="No active bookings to track" description={ownerView ? 'Active equipment bookings will appear here.' : 'A confirmed booking will appear here when it is ready for tracking.'} />
      ) : (
        <div className="space-y-4">
          <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
            <select
              value={activeBooking._id}
              onChange={(e) => setSearchParams({ bookingId: e.target.value })}
              className="input-field max-w-md"
            >
              {trackableBookings.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.bookingNumber} — {b.equipmentId?.name} ({b.bookingStatus})
                </option>
              ))}
            </select>
            <StatusBadge status={activeBooking.bookingStatus} />
          </div>

          <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
            {equipment?.images?.[0]?.secureUrl ? (
              <img src={equipment.images[0].secureUrl} alt={equipment.name || 'Booked equipment'} className="h-24 w-full rounded-lg object-cover sm:w-36" />
            ) : (
              <div className="flex h-24 w-full items-center justify-center rounded-lg bg-[#F3F6F1] text-[#758074] sm:w-36" aria-label="Equipment image unavailable">
                <Image className="h-7 w-7" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-[#17221A]">{equipment?.name || activeBooking.equipmentId?.name || 'Booked equipment'}</h2>
                <StatusBadge status={activeBooking.bookingStatus} />
              </div>
              <p className="mt-1 text-sm text-[#647067]">
                Booking {activeBooking.bookingNumber} • Equipment ID: {equipment?.equipmentCode || 'Not assigned'}
              </p>
              <p className="mt-1 text-sm text-[#647067]">
                Operator: {operator?.name || 'Not assigned'}{operator?.phone ? ` • ${operator.phone}` : ''}
              </p>
              {tracking?.latestLocation?.recordedAt && (
                <p className="mt-1 text-xs text-[#647067]">Last location update: {formatDateTime(tracking.latestLocation.recordedAt)}</p>
              )}
            </div>
            <div className="flex items-center gap-2 text-sm text-[#647067]">
              <UserRound className="h-4 w-4" />
              {tracking?.trackingStatus === 'ONLINE' ? 'Operator online' : tracking?.trackingStatus === 'WAITING' ? 'Waiting for first GPS update' : 'Operator offline'}
            </div>
          </div>

          <div className="card p-4">
            {(ownerView || role === 'OPERATOR') && ['CONFIRMED', 'READY', 'ON_THE_WAY', 'IN_PROGRESS', 'RETURN_PENDING', 'OVERDUE'].includes(activeBooking.bookingStatus) && (
              <div className="mb-4 border-b border-[#E3E9E1] pb-4">
                <TrackingShareControl bookingId={activeBooking._id} trackingActive={activeBooking.trackingActive} bookingStatus={activeBooking.bookingStatus} />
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
