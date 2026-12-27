import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { CalendarCheck, CheckCircle2, Fuel, Navigation } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { formatDateTime } from '@/lib/utils';
import { BookingReturnCountdown } from '@/features/tracking/BookingReturnCountdown';
import { EquipmentTimeline } from '@/features/tracking/EquipmentTimeline';

export function OperatorDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['operator-dashboard'],
    queryFn: async () => (await api.get('/operators/dashboard')).data.data,
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  const stats = data?.stats || {};

  return (
    <div className="space-y-6">
      <PageHeader title="Operator Dashboard" description="Manage assigned field trips, booking schedules, and fuel entries." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Assigned Jobs" value={stats.totalAssigned || 0} icon={CalendarCheck} tone="green" />
        <StatCard title="Active Jobs" value={stats.activeJobs || 0} icon={Navigation} tone="earth" />
        <StatCard title="Completed Jobs" value={stats.completedJobs || 0} icon={CheckCircle2} tone="green" />
        <StatCard title="Fuel Entries" value={stats.totalFuelEntries || 0} icon={Fuel} tone="neutral" />
      </div>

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
        title="Active Trips & Equipment Schedule"
        description="Update trip status and review the scheduled equipment handoff and return times."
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
              {job.bookingStatus === 'IN_PROGRESS' && <JobCompletionForm job={job} />}
              <EquipmentTimeline booking={job} />
              <BookingReturnCountdown booking={job} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function JobCompletionForm({ job }) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState({ startMeterReading: '', endMeterReading: '', areaCovered: '', notes: '' });
  const [photos, setPhotos] = useState([]);
  const completionMutation = useMutation({
    mutationFn: () => {
      const body = new FormData();
      Object.entries(values).forEach(([key, value]) => body.append(key, value));
      photos.forEach((photo) => body.append('photos', photo));
      return api.post(`/operators/jobs/${job._id}/completion`, body);
    },
    onSuccess: () => {
      toast.success('Work log submitted for farmer confirmation');
      queryClient.invalidateQueries({ queryKey: ['operator-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
    },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not submit work log'),
  });
  return <form className="rounded-lg border border-[#E3E9E1] bg-[#F8FAF6] p-4" onSubmit={(event) => { event.preventDefault(); completionMutation.mutate(); }}>
    <h4 className="mb-3 text-sm font-bold">Record completed field work</h4>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="text-xs font-semibold">Start hour meter<input required type="number" min="0" step="0.1" className="input-field mt-1" value={values.startMeterReading} onChange={(event) => setValues({ ...values, startMeterReading: event.target.value })} /></label>
      <label className="text-xs font-semibold">End hour meter<input required type="number" min={values.startMeterReading || 0} step="0.1" className="input-field mt-1" value={values.endMeterReading} onChange={(event) => setValues({ ...values, endMeterReading: event.target.value })} /></label>
      <label className="text-xs font-semibold">Area completed (acres)<input required type="number" min="0.1" step="0.1" className="input-field mt-1" value={values.areaCovered} onChange={(event) => setValues({ ...values, areaCovered: event.target.value })} /></label>
      <label className="text-xs font-semibold sm:col-span-2">Work notes<input className="input-field mt-1" maxLength="500" value={values.notes} onChange={(event) => setValues({ ...values, notes: event.target.value })} /></label>
      <label className="text-xs font-semibold">Finished field photos<input type="file" accept="image/*" multiple className="input-field mt-1" onChange={(event) => setPhotos(Array.from(event.target.files || []).slice(0, 4))} /></label>
    </div>
    <button type="submit" disabled={completionMutation.isPending} className="btn-primary mt-3 py-2 text-xs">{completionMutation.isPending ? 'Submitting…' : 'Submit work record'}</button>
  </form>;
}
