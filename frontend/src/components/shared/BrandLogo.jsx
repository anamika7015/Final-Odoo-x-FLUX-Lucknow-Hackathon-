import { useState } from 'react';
import { Sprout } from 'lucide-react';
import { cn, LOGO_URL } from '@/lib/utils';

export function BrandLogo({ collapsed = false, className = '' }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      {!imgError ? (
        <img
          src={LOGO_URL}
          alt="Dharti Agri Rental"
          onError={() => setImgError(true)}
          className="h-9 w-9 rounded-lg object-contain shrink-0"
        />
      ) : (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#287A3D] text-white shadow-sm">
          <Sprout className="h-5 w-5" />
        </div>
      )}
      {!collapsed && (
        <div className="flex flex-col leading-tight overflow-hidden">
          <span className="truncate text-base font-bold tracking-tight text-[#17221A]">
            Dharti <span className="text-[#287A3D]">Agri</span>
          </span>
          <span className="truncate text-[10px] font-medium uppercase tracking-wider text-[#647067]">
            Rental Marketplace
          </span>
        </div>
      )}
    </div>
  );
}
