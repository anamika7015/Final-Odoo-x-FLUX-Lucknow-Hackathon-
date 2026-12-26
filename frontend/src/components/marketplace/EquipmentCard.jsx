import { Link } from 'react-router-dom';
import { MapPin, ShieldCheck, Truck, UserCheck, ArrowRight, Tractor, TrendingUp } from 'lucide-react';
import { formatCurrency, unitLabel } from '@/lib/utils';
import { StatusBadge } from '@/components/shared/StatusBadge';
import tractorFallback from '@/assets/Tractor.png';

export function EquipmentCard({ item }) {
  const primaryImage =
    item.images?.find((img) => img.isPrimary)?.secureUrl ||
    item.images?.[0]?.secureUrl ||
    tractorFallback;

  const available = item.availability ? item.availability.isAvailable : true;
  const offerPercent = Number(item.pricing?.offerPercent || 0);
  const discountedPrice = Number(item.pricing?.amount || 0) * (1 - offerPercent / 100);
  const locationParts = [item.location?.village, item.location?.district, item.location?.state].filter(Boolean);

  return (
    <div className="card group overflow-hidden flex flex-col hover:shadow-card hover:-translate-y-0.5 transition-all duration-200">
      <Link to={`/equipment/${item._id}`} className="relative aspect-[16/10] w-full overflow-hidden bg-[#F8FAF6]">
        {primaryImage ? (
          <img
            src={primaryImage}
            alt={item.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div role="img" aria-label="No equipment photo available" className="flex h-full w-full items-center justify-center bg-[#EAF5E8] text-[#287A3D]">
            <Tractor className="h-12 w-12" aria-hidden="true" />
          </div>
        )}
        <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap">
          {offerPercent > 0 && <span className="badge bg-[#C72F2F] text-white shadow-sm">{offerPercent}% OFF</span>}
          {item.categoryId?.name && (
            <span className="badge bg-white/95 text-[#17221A] shadow-sm backdrop-blur-sm">
              {item.categoryId.name}
            </span>
          )}
        </div>
        {item.availableCoupons?.length > 0 && <span className="absolute bottom-3 left-3 badge bg-white/95 text-[#287A3D] shadow-sm">Coupon Available</span>}
        <div className="absolute top-3 right-3">
          <StatusBadge status={item.availability?.status || (available ? 'AVAILABLE' : 'RESERVED')} className="bg-white/95 shadow-sm" />
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/equipment/${item._id}`}
            className="text-base font-semibold text-[#17221A] group-hover:text-[#287A3D] transition-colors line-clamp-1"
          >
            {item.name}
          </Link>
        </div>

        <div className="mt-1 flex items-center gap-1.5 text-xs text-[#647067]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#287A3D] shrink-0" />
          <span className="truncate">{item.ownerBusiness?.businessName || 'Rental Partner'}</span>
        </div>

        {locationParts.length > 0 && (
          <div className="mt-1 flex items-center gap-1.5 text-xs text-[#647067]">
            <MapPin className="h-3.5 w-3.5 text-[#A66B3F] shrink-0" />
            <span className="truncate">{locationParts.join(', ')}</span>
          </div>
        )}
        {(item.brand || item.horsepowerOrCapacity) && (
          <p className="mt-1 truncate text-xs text-[#647067]">
            {[item.brand, item.horsepowerOrCapacity].filter(Boolean).join(' • ')}
          </p>
        )}
        {item.bookingCount > 0 && (
          <div className="mt-1 flex items-center gap-1.5 text-xs text-[#647067]">
            <TrendingUp className="h-3.5 w-3.5 text-[#287A3D] shrink-0" />
            <span>{item.bookingCount} {item.bookingCount === 1 ? 'rental' : 'rentals'}</span>
          </div>
        )}
        <p className="mt-1 text-[10px] font-mono text-[#647067]">
          ID: {item.equipmentCode || item._id}
          {Number.isFinite(item.distanceKm) && ` • ${item.distanceKm} km away`}
        </p>
        {!available && item.availability?.nextAvailableAt && (
          <p className="mt-1 text-[11px] font-medium text-[#A66B3F]">
            Available from {new Date(item.availability.nextAvailableAt).toLocaleDateString()}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {item.operatorIncluded && (
            <span className="badge bg-[#EAF5E8] text-[#287A3D]">
              <UserCheck className="h-3 w-3" /> Operator Included
            </span>
          )}
          {item.deliveryAvailable && (
            <span className="badge bg-[#F6EFE8] text-[#A66B3F]">
              <Truck className="h-3 w-3" /> Delivery ({formatCurrency(item.pricing?.deliveryCharge || 0)})
            </span>
          )}
        </div>

        <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#E3E9E1]/80 mt-4">
          <div>
            <span className="text-lg font-bold text-[#287A3D]">{formatCurrency(discountedPrice)}</span>
            {offerPercent > 0 && <span className="ml-1 text-xs text-[#647067] line-through">{formatCurrency(item.pricing?.amount)}</span>}
            <span className="text-xs font-medium text-[#647067]">{unitLabel(item.pricing?.unit)}</span>
          </div>
          <Link
            to={`/equipment/${item._id}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#287A3D] hover:text-[#1F6130]"
          >
            View Details <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
