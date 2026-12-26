import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Navigation } from 'lucide-react';
import { api } from '@/services/api';
import { LiveTrackingMap } from '@/features/tracking/LiveTrackingMap';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';

export function FarmerTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('bookingId') || '';

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: async () => (await api.get('/bookings/my')).data.data,
  });

  const activeBooking = bookings.find((b) => b._id === selectedId) || bookings[0];

  return (
    <div className="space-y-5">
      <PageHeader title="Live Equipment Tracking" description="Real-time foreground GPS updates via Socket.IO and OpenStreetMap." />
      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : !activeBooking ? (
        <EmptyState icon={Navigation} title="No bookings to track" description="Once you book machinery, track it here." />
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
              destinationCoords={activeBooking.fieldId?.coordinates?.coordinates}
            />
          </div>
        </div>
      )}
    </div>
  );
}
