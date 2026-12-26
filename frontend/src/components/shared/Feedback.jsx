import { cn } from '@/lib/utils';

export function PageHeader({ title, description, actions, className = '' }) {
  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6', className)}>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#17221A]">{title}</h1>
        {description && <p className="mt-1 text-sm text-[#647067]">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 3, className = '' }) {
  return (
    <div className={cn('space-y-3', className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-16 w-full animate-pulse rounded-xl bg-[#EAF5E8]/60 border border-[#E3E9E1]" />
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card flex flex-col items-center justify-center px-6 py-12 text-center bg-[#F8FAF6]/60">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF5E8] text-[#287A3D]">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-[#17221A]">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-[#647067]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
