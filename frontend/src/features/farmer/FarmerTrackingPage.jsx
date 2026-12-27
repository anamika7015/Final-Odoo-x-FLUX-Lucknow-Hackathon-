import { useLocation, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { CalendarClock } from 'lucide-react';
import { api } from '@/services/api';
import { EquipmentTimeline } from '@/features/tracking/EquipmentTimeline';
import { BookingReturnCountdown } from '@/features/tracking/BookingReturnCountdown';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { toast } from 'sonner';

export function FarmerTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname } = useLocation();
  const role = useSelector((state) => state.auth.user?.role);
  const queryClient = useQueryClient();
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
  const { data: jobLog } = useQuery({
    queryKey: ['booking-job-log', activeBooking?._id],
    queryFn: async () => (await api.get(`/bookings/${activeBooking._id}/job-log`)).data.data,
    enabled: Boolean(activeBooking?._id),
  });
  const confirmWork = useMutation({
    mutationFn: () => api.patch(`/bookings/${activeBooking._id}/job-confirmation`),
    onSuccess: () => {
      toast.success('Work details confirmed');
      queryClient.invalidateQueries({ queryKey: ['booking-job-log', activeBooking._id] });
    },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not confirm work details'),
  });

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
          {jobLog && <section className="card space-y-3 p-4">
            <h2 className="font-bold">Operator work record</h2>
            <div className="grid gap-2 text-sm sm:grid-cols-3"><p>Meter: {jobLog.startMeterReading} → {jobLog.endMeterReading} hrs</p><p>Area: {jobLog.areaCovered} acres</p><p>Status: {jobLog.farmerConfirmation ? 'Farmer confirmed' : 'Awaiting farmer confirmation'}</p></div>
            {jobLog.notes && <p className="text-sm text-[#647067]">{jobLog.notes}</p>}
            {jobLog.completionImages?.length > 0 && <div className="flex flex-wrap gap-2">{jobLog.completionImages.map((photo) => <a key={photo.publicId} href={photo.secureUrl} target="_blank" rel="noreferrer"><img src={photo.secureUrl} alt="Completed field work" className="h-20 w-24 rounded object-cover" /></a>)}</div>}
            {role === 'FARMER' && !jobLog.farmerConfirmation && <button type="button" className="btn-primary py-2 text-xs" disabled={confirmWork.isPending} onClick={() => confirmWork.mutate()}>{confirmWork.isPending ? 'Confirming…' : 'Confirm recorded work'}</button>}
          </section>}
          <BookingReturnCountdown booking={activeBooking} />
        </div>
      )}
    </div>
  );
}
