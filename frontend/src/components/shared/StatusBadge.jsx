import { cn } from '@/lib/utils';

const STATUS_STYLES = {
  APPROVED: 'bg-[#EAF5E8] text-[#287A3D] border border-[#287A3D]/20',
  ACTIVE: 'bg-[#EAF5E8] text-[#287A3D] border border-[#287A3D]/20',
  AVAILABLE: 'bg-[#EAF5E8] text-[#287A3D] border border-[#287A3D]/20',
  BOOKED: 'bg-blue-50 text-blue-700 border border-blue-200',
  UPCOMING: 'bg-sky-50 text-sky-700 border border-sky-200',
  UNAVAILABLE: 'bg-gray-100 text-gray-600 border border-gray-200',
  CONFIRMED: 'bg-[#EAF5E8] text-[#287A3D] border border-[#287A3D]/20',
  COMPLETED: 'bg-[#EAF5E8] text-[#1F6130] border border-[#287A3D]/25',
  PAID: 'bg-[#EAF5E8] text-[#287A3D] border border-[#287A3D]/20',
  READY: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  ON_THE_WAY: 'bg-sky-50 text-sky-700 border border-sky-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-800 border border-amber-200',
  IN_USE: 'bg-amber-50 text-amber-800 border border-amber-200',
  RESERVED: 'bg-blue-50 text-blue-700 border border-blue-200',
  PENDING: 'bg-amber-50 text-[#9A6B00] border border-[#E5A11B]/30',
  PENDING_PAYMENT: 'bg-amber-50 text-[#9A6B00] border border-[#E5A11B]/30',
  PENDING_APPROVAL: 'bg-amber-50 text-[#9A6B00] border border-[#E5A11B]/30',
  RETURN_PENDING: 'bg-orange-50 text-orange-700 border border-orange-200',
  INSPECTION_PENDING: 'bg-purple-50 text-purple-700 border border-purple-200',
  RETURNED: 'bg-teal-50 text-teal-700 border border-teal-200',
  OVERDUE: 'bg-red-50 text-[#DC2626] border border-[#DC2626]/25',
  REJECTED: 'bg-red-50 text-[#DC2626] border border-[#DC2626]/25',
  FAILED: 'bg-red-50 text-[#DC2626] border border-[#DC2626]/25',
  CANCELLED: 'bg-gray-100 text-gray-600 border border-gray-200',
  EXPIRED: 'bg-gray-100 text-gray-600 border border-gray-200',
  SUSPENDED: 'bg-red-50 text-[#DC2626] border border-[#DC2626]/25',
  BREAKDOWN: 'bg-red-50 text-[#DC2626] border border-[#DC2626]/25',
  MAINTENANCE: 'bg-orange-50 text-orange-700 border border-orange-200',
  DRAFT: 'bg-gray-100 text-gray-600 border border-gray-200',
  SETTLED: 'bg-[#EAF5E8] text-[#287A3D] border border-[#287A3D]/20',
  HELD: 'bg-amber-50 text-[#9A6B00] border border-[#E5A11B]/30',
};

export function StatusBadge({ status, className = '' }) {
  const label = String(status || 'UNKNOWN').replace(/_/g, ' ');
  return (
    <span className={cn('badge uppercase tracking-wide text-[11px]', STATUS_STYLES[status] || STATUS_STYLES.DRAFT, className)}>
      {label}
    </span>
  );
}
