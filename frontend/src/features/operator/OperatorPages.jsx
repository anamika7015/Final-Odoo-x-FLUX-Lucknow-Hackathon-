import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { CalendarCheck, CheckCircle2, Fuel, Navigation, Play, Square } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { connectSocket } from '@/services/socket';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { formatDateTime } from '@/lib/utils';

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
  const { accessToken } = useSelector((state) => state.auth);
  const queryClient = useQueryClient();
  const watchIdRef = useRef(null);
  const [trackingId, setTrackingId] = useState(null);
  const [lastCoord, setLastCoord] = useState(null);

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

  const startLiveGPS = async (bookingId) => {
    if (!navigator.geolocation) {
      return toast.error('Geolocation is not supported by this browser');
    }
    if (!window.isSecureContext) {
      return toast.error('GPS tracking requires a secure HTTPS connection');
    }
    const socket = connectSocket(accessToken);
    if (!socket) return toast.error('Not connected to live server');

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 15000,
        });
      });
      await api.post(`/tracking/${bookingId}/start`);
      const job = jobs.find((item) => item._id === bookingId);
      if (['READY', 'CONFIRMED'].includes(job?.bookingStatus)) {
        try {
          await statusMutation.mutateAsync({ id: bookingId, status: 'ON_THE_WAY' });
        } catch (error) {
          await api.post(`/tracking/${bookingId}/stop`);
          throw error;
        }
      }

      const publishPosition = (pos) => {
        const payload = {
          bookingId,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          recordedAt: new Date(pos.timestamp).toISOString(),
        };
        setLastCoord(payload);
        socket.emit('tracking:location:update', payload);
      };
      publishPosition(position);
      setTrackingId(bookingId);
      watchIdRef.current = navigator.geolocation.watchPosition(
        publishPosition,
        (error) => {
          if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
          setTrackingId(null);
          void api.post(`/tracking/${bookingId}/stop`).catch(() => {
            toast.error('Could not stop server-side GPS tracking; contact support if it remains active.');
          });
          toast.error(`GPS tracking stopped: ${error.message}`);
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );
      toast.success('Live foreground GPS tracking started');
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Could not start GPS tracking');
    }
  };

  const stopLiveGPS = async (bookingId) => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setTrackingId(null);
    try {
      await api.post(`/tracking/${bookingId}/stop`);
      toast.info('Live GPS tracking stopped');
    } catch (error) {
      toast.error(error.response?.data?.message || 'GPS updates stopped on this device, but server tracking could not be updated.');
    }
  };

  if (isLoading) return <LoadingSkeleton rows={3} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Active Trip & Live GPS"
        description="Start trip to share real foreground browser GPS coordinates with the farmer and owner."
      />
      {lastCoord && (
        <div className="rounded-xl bg-[#EAF5E8] border border-[#287A3D]/20 p-3 text-xs text-[#287A3D]">
          Live GPS broadcasting: <strong>{lastCoord.lat.toFixed(5)}, {lastCoord.lng.toFixed(5)}</strong> (±{Math.round(lastCoord.accuracy)}m)
        </div>
      )}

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
                {trackingId === job._id ? (
                  <button onClick={() => stopLiveGPS(job._id)} className="btn-secondary text-xs text-[#DC2626]">
                    <Square className="h-3.5 w-3.5" /> Stop GPS Tracking
                  </button>
                ) : (
                  <button onClick={() => startLiveGPS(job._id)} className="btn-primary text-xs">
                    <Play className="h-3.5 w-3.5" /> Start Trip & Share GPS
                  </button>
                )}
                <button onClick={() => statusMutation.mutate({ id: job._id, status: 'IN_PROGRESS' })} className="btn-secondary text-xs">
                  Arrived / Start Work
                </button>
                <button onClick={() => statusMutation.mutate({ id: job._id, status: 'RETURN_PENDING' })} className="btn-secondary text-xs">
                  Complete Work
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
