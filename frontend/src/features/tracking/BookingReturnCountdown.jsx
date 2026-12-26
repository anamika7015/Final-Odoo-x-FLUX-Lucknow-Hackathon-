import { useEffect, useState } from 'react';
import { Clock3 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { formatDateTime } from '@/lib/utils';
import { StatusBadge } from '@/components/shared/StatusBadge';

const STOPPED_STATUSES = new Set(['RETURNED', 'INSPECTION_PENDING', 'COMPLETED', 'CANCELLED', 'EXPIRED']);

function formatDuration(milliseconds) {
  const totalSeconds = Math.floor(Math.max(0, milliseconds) / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  return `${days}d ${hours}h ${minutes}m ${seconds}s`;
}

export function BookingReturnCountdown({ booking }) {
  const [now, setNow] = useState(Date.now());
  const [serverOffset, setServerOffset] = useState(0);
  const bookingId = booking?._id;
  const { data: tracking } = useQuery({
    queryKey: ['tracking', bookingId],
    queryFn: async () => (await api.get(`/bookings/${bookingId}/tracking`)).data.data,
    enabled: Boolean(bookingId),
    staleTime: 15_000,
  });
  const status = tracking?.bookingStatus || booking?.bookingStatus;
  const returnedAt = tracking?.actualReturnAt || booking?.actualReturnAt;
  const stopped = Boolean(returnedAt) || STOPPED_STATUSES.has(status);
  const dueAt = new Date(tracking?.returnDueAt || booking?.returnDueAt || booking?.endDate).getTime();
  useEffect(() => {
    if (tracking?.serverNow) {
      setServerOffset(new Date(tracking.serverNow).getTime() - Date.now());
    }
  }, [tracking?.serverNow]);

  useEffect(() => {
    if (stopped) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [stopped]);

  const remainingMs = dueAt - (now + serverOffset);
  const overdue = !stopped && remainingMs < 0;
  const equipmentName = tracking?.equipment?.name || booking?.equipmentId?.name || 'Equipment';
  const bookingNumber = tracking?.bookingNumber || booking?.bookingNumber || bookingId;

  return (
    <section className="card space-y-3 p-4" aria-label="Booking return status">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-[#17221A]">{equipmentName}</h2>
          <p className="font-mono text-xs text-[#647067]">Booking {bookingNumber}</p>
        </div>
        <StatusBadge status={overdue ? 'OVERDUE' : status} />
      </div>
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <p><span className="text-[#647067]">Start:</span> {formatDateTime(tracking?.startDate || booking?.startDate)}</p>
        <p><span className="text-[#647067]">Expected return:</span> {formatDateTime(tracking?.returnDueAt || booking?.returnDueAt || booking?.endDate)}</p>
      </div>
      {stopped ? (
        <p className="flex items-center gap-2 text-sm font-medium text-[#287A3D]">
          <Clock3 className="h-4 w-4" />
          {returnedAt ? `Returned ${formatDateTime(returnedAt)}` : `Countdown stopped (${status?.replace(/_/g, ' ').toLowerCase() || 'booking closed'})`}
        </p>
      ) : (
        <p className={`flex flex-wrap items-center gap-2 font-mono text-base font-bold tabular-nums ${overdue ? 'text-red-700' : 'text-[#287A3D]'}`}>
          <Clock3 className="h-4 w-4" />
          {overdue ? `Overdue by ${formatDuration(-remainingMs)}` : `Time remaining ${formatDuration(remainingMs)}`}
        </p>
      )}
    </section>
  );
}
