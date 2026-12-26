import { CalendarClock, CheckCircle2, Circle } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';

const LABELS = {
  PENDING_PAYMENT: 'Booking requested',
  CONFIRMED: 'Booking confirmed',
  READY: 'Equipment prepared',
  ON_THE_WAY: 'Equipment dispatched',
  IN_PROGRESS: 'Rental in progress',
  RETURN_PENDING: 'Return requested',
  OVERDUE: 'Return is overdue',
  RETURNED: 'Equipment returned',
  INSPECTION_PENDING: 'Return inspection pending',
  COMPLETED: 'Booking completed',
  CANCELLED: 'Booking cancelled',
  EXPIRED: 'Booking expired',
};

export function EquipmentTimeline({ booking }) {
  const entries = [
    { key: 'scheduled-start', label: 'Scheduled rental start', at: booking.startDate, note: 'Planned start time' },
    ...(booking.statusHistory || []).map((item, index) => ({
      key: `status-${index}`,
      label: LABELS[item.status] || item.status.replaceAll('_', ' '),
      at: item.changedAt,
      note: item.note,
      current: item.status === booking.bookingStatus,
    })),
    { key: 'scheduled-return', label: 'Expected equipment return', at: booking.returnDueAt || booking.endDate, note: 'Scheduled return time' },
    ...(booking.actualReturnAt ? [{ key: 'actual-return', label: 'Equipment return recorded', at: booking.actualReturnAt, note: 'Actual return time' }] : []),
  ].filter((item) => item.at && !Number.isNaN(new Date(item.at).getTime()));
  entries.sort((a, b) => new Date(a.at) - new Date(b.at));

  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-4 flex items-center gap-2">
        <CalendarClock className="h-5 w-5 text-[#287A3D]" />
        <div>
          <h2 className="text-sm font-bold text-[#17221A]">Equipment schedule & activity</h2>
          <p className="text-xs text-[#647067]">Track this booking by its planned dates and recorded status times.</p>
        </div>
      </div>
      {entries.length ? <ol className="space-y-0">
        {entries.map((item) => (
          <li key={item.key} className="relative flex gap-3 pb-4 last:pb-0">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EAF5E8] text-[#287A3D]">
              {item.current ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-3 w-3" />}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#17221A]">{item.label}</p>
              <p className="text-xs text-[#647067]">{formatDateTime(item.at)}{item.note ? ` · ${item.note}` : ''}</p>
            </div>
          </li>
        ))}
      </ol> : <p className="text-sm text-[#647067]">No schedule or status times are available for this booking.</p>}
    </section>
  );
}
