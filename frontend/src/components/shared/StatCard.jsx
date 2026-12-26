import { cn } from '@/lib/utils';

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'green', className = '' }) {
  const toneStyles = {
    green: 'bg-[#EAF5E8] text-[#287A3D]',
    earth: 'bg-[#F6EFE8] text-[#A66B3F]',
    warning: 'bg-amber-50 text-[#E5A11B]',
    danger: 'bg-red-50 text-[#DC2626]',
    neutral: 'bg-[#F8FAF6] text-[#647067]',
  };

  return (
    <div className={cn('card p-5 flex items-start justify-between gap-4 hover:shadow-card transition-shadow', className)}>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-[#647067]">{title}</p>
        <p className="mt-1.5 text-2xl font-bold text-[#17221A] truncate">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-[#647067]">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', toneStyles[tone])}>
          <Icon className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}
