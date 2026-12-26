import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CheckCircle2, Fuel, Navigation } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { formatDateTime } from '@/lib/utils';
import { LiveTrackingMap } from '@/features/tracking/LiveTrackingMap';
import { BookingReturnCountdown } from '@/features/tracking/BookingReturnCountdown';
import { TrackingShareControl } from '@/features/tracking/TrackingShareControl';

export function OperatorDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['operator-dashboard'],
    queryFn: async () => (await api.get('/operators/dashboard')).data.data,
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const stats = data?.stats || {};

  return (
    <div className="space-y-6">
      <PageHeader title="Operator Dashboard" description="Manage assigned field trips, live foreground GPS broadcasting, and fuel entries." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Assigned Jobs" value={stats.totalAssigned || 0} icon={CalendarCheck} tone="green" />
        <StatCard title="Active Jobs" value={stats.activeJobs || 0} icon={Navigation} tone="earth" />
        <StatCard title="Completed Jobs" value={stats.completedJobs || 0} icon={CheckCircle2} tone="green" />
        <StatCard title="Fuel Entries" value={stats.totalFuelEntries || 0} icon={Fuel} tone="neutral" />
      </div>

      <section className="card space-y-3 p-5">
        <div>
          <h2 className="text-base font-bold text-[#17221A]">Live Location Sharing</h2>
          <p className="text-xs text-[#647067]">Share GPS only for bookings assigned to your operator account.</p>
        </div>
        {(data?.recentJobs || [])
          .filter((job) => ['CONFIRMED', 'READY', 'ON_THE_WAY', 'IN_PROGRESS', 'RETURN_PENDING', 'OVERDUE'].includes(job.bookingStatus))
          .map((job) => (
            <div key={job._id} className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E9E1] pt-3">
              <div>
                <p className="text-sm font-semibold text-[#17221A]">{job.equipmentId?.name || 'Equipment'} • {job.bookingNumber}</p>
                <p className="text-xs text-[#647067]">
                  {job.latestLocation
                    ? `${Number(job.latestLocation.lat).toFixed(5)}, ${Number(job.latestLocation.lng).toFixed(5)} • Last update ${formatDateTime(job.latestLocation.recordedAt)}`
                    : 'No GPS fix has been shared yet'}
                </p>
              </div>
              <TrackingShareControl bookingId={job._id} trackingActive={job.trackingActive} bookingStatus={job.bookingStatus} />
            </div>
          ))}
        {!(data?.recentJobs || []).some((job) => ['CONFIRMED', 'READY', 'ON_THE_WAY', 'IN_PROGRESS', 'RETURN_PENDING', 'OVERDUE'].includes(job.bookingStatus)) && (
          <p className="border-t border-[#E3E9E1] pt-3 text-sm text-[#647067]">No active assigned booking is available for tracking.</p>
        )}
      </section>

      <div className="card p-5 space-y-3">
        <h2 className="text-base font-bold text-[#17221A]">Upcoming & Active Jobs</h2>
        {(data?.recentJobs || []).length === 0 ? (
          <EmptyState icon={CalendarCheck} title="No jobs assigned" description="Assigned bookings from your rental owner will appear here." />
        ) : (
          <div className="divide-y divide-[#E3E9E1]/70">
            {data.recentJobs.map((j) => (
              <div key={j._id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#17221A]">{j.equipmentId?.name}</p>
                  <p className="text-xs text-[#647067]">
                    {j.bookingNumber} • Farmer: {j.farmerId?.name} • {formatDateTime(j.startDate)}
                  </p>
                </div>
                <StatusBadge status={j.bookingStatus} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function OperatorActiveTripPage() {
  const queryClient = useQueryClient();

  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ['operator-jobs'],
    queryFn: async () => (await api.get('/operators/jobs')).data.data,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/operators/jobs/${id}/status`, { status }),
    onSuccess: () => {
      toast.success('Trip status updated');
      queryClient.invalidateQueries({ queryKey: ['operator-jobs'] });
    },
  });

  if (isLoading) return <LoadingSkeleton rows={3} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Active Trip & Live GPS"
        description="Start trip to share real foreground browser GPS coordinates with the farmer and owner."
      />
      {jobs.length === 0 ? (
        <EmptyState icon={Navigation} title="No assigned jobs" description="Your operator jobs will appear here." />
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => (
            <div key={job._id} className="card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold">{job.bookingNumber}</span>
                  <h3 className="font-bold text-[#17221A]">{job.equipmentId?.name}</h3>
                  <p className="text-xs text-[#647067]">
                    Farmer: {job.farmerId?.name} ({job.farmerId?.phone}) • Field: {job.fieldId?.fieldName || 'Standard'}
                  </p>
                </div>
                <StatusBadge status={job.bookingStatus} />
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E3E9E1]/70">
                {['CONFIRMED', 'READY', 'ON_THE_WAY', 'IN_PROGRESS', 'RETURN_PENDING', 'OVERDUE'].includes(job.bookingStatus) && (
                  <TrackingShareControl bookingId={job._id} trackingActive={job.trackingActive} bookingStatus={job.bookingStatus} />
                )}
                {['READY', 'CONFIRMED'].includes(job.bookingStatus) && (
                  <button onClick={() => statusMutation.mutate({ id: job._id, status: 'ON_THE_WAY' })} className="btn-secondary text-xs">
                    Start Trip
                  </button>
                )}
                {['READY', 'ON_THE_WAY'].includes(job.bookingStatus) && (
                  <button onClick={() => statusMutation.mutate({ id: job._id, status: 'IN_PROGRESS' })} className="btn-secondary text-xs">
                    Arrived / Start Work
                  </button>
                )}
                {job.bookingStatus === 'IN_PROGRESS' && (
                  <button onClick={() => statusMutation.mutate({ id: job._id, status: 'RETURN_PENDING' })} className="btn-secondary text-xs">
                    Complete Work
                  </button>
                )}
              </div>
              {['CONFIRMED', 'READY', 'ON_THE_WAY', 'IN_PROGRESS', 'RETURN_PENDING', 'OVERDUE'].includes(job.bookingStatus) && (
                <>
                  <LiveTrackingMap
                    bookingId={job._id}
                    initialLocation={job.latestLocation}
                    destinationCoords={job.deliveryLocation?.coordinates || (job.fieldId?.coordinatesCaptured ? job.fieldId.coordinates?.coordinates : undefined)}
                    equipmentCoords={job.equipmentLocation?.coordinates || (job.equipmentId?.location?.locationCaptured ? job.equipmentId.location.geo?.coordinates : undefined)}
                    destinationAddress={job.deliveryLocation?.address || job.fieldId}
                    equipmentAddress={job.equipmentLocation?.address || job.equipmentId?.location}
                  />
                  <BookingReturnCountdown booking={job} />
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
