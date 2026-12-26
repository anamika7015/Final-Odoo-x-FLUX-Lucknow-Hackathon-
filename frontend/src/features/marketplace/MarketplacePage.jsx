import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Copy, MapPin, Search, SlidersHorizontal, Tag, Tractor, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { EquipmentCard } from '@/components/marketplace/EquipmentCard';
import { EmptyState, LoadingSkeleton } from '@/components/shared/Feedback';

export function MarketplacePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialLat = searchParams.get('lat') || '';
  const initialLng = searchParams.get('lng') || '';
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    location: searchParams.get('location') || '',
    unit: searchParams.get('unit') || '',
    minPrice: '',
    maxPrice: '',
    operatorIncluded: false,
    deliveryAvailable: false,
    sort: searchParams.get('sort') || 'newest',
    page: 1,
    lat: initialLat && initialLng ? initialLat : '',
    lng: initialLat && initialLng ? initialLng : '',
    radiusKm: Number(searchParams.get('radiusKm')) || 50,
  });
  const [selectedOffer, setSelectedOffer] = useState(null);

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      search: searchParams.get('search') || '',
      category: searchParams.get('category') || '',
      location: searchParams.get('location') || '',
      page: 1,
    }));
  }, [searchParams]);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });
  const { data: offers = [] } = useQuery({
    queryKey: ['coupon-offers'],
    queryFn: async () => (await api.get('/coupons/offers')).data.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['marketplace-equipment', filters],
    queryFn: async () => {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '' && v !== false)
      );
      return (await api.get('/equipment', { params })).data;
    },
  });

  const items = data?.data || [];
  const pagination = data?.pagination;

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: key === 'page' ? value : 1 }));
    if (['category', 'search', 'location', 'sort', 'lat', 'lng', 'radiusKm'].includes(key)) {
      const next = new URLSearchParams(searchParams);
      if (value) next.set(key, value);
      else next.delete(key);
      setSearchParams(next, { replace: true });
    }
  };

  const detectNearby = () => {
    if (!navigator.geolocation) {
      toast.error('Location is not supported by this browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setFilters((prev) => ({ ...prev, lat: coords.latitude, lng: coords.longitude, sort: 'distance', page: 1 }));
        const next = new URLSearchParams(searchParams);
        next.set('lat', coords.latitude);
        next.set('lng', coords.longitude);
        next.set('radiusKm', '50');
        next.set('sort', 'distance');
        setSearchParams(next, { replace: true });
        toast.success('Showing equipment near your current location');
      },
      () => toast.error('Could not access location. Check your browser permission and try again.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const clearNearby = () => {
    setFilters((prev) => ({
      ...prev,
      lat: '',
      lng: '',
      sort: prev.sort === 'distance' ? 'newest' : prev.sort,
      page: 1,
    }));
    const next = new URLSearchParams(searchParams);
    next.delete('lat');
    next.delete('lng');
    next.delete('radiusKm');
    if (next.get('sort') === 'distance') next.delete('sort');
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setFilters({
      search: '',
      category: '',
      location: '',
      unit: '',
      minPrice: '',
      maxPrice: '',
      operatorIncluded: false,
      deliveryAvailable: false,
      sort: 'newest',
      page: 1,
      lat: '',
      lng: '',
      radiusKm: 50,
    });
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-[#17221A]">Equipment Marketplace</h1>
        <p className="mt-1 text-sm text-[#647067]">
          Browse approved agricultural equipment listings and check availability for your dates and location.
        </p>
      </div>

      {/* Filters bar */}
      <div className="card p-4 mb-6 space-y-3 bg-[#F8FAF6]/70">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#647067]" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Search equipment name or brand..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={filters.category}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="input-field"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={filters.location}
            onChange={(e) => updateFilter('location', e.target.value)}
            placeholder="District or Village"
            className="input-field"
          />
          <select
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
            className="input-field"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="featured">Featured First</option>
            <option value="popular">Most booked</option>
            <option value="distance" disabled={!filters.lat || !filters.lng}>Nearest First</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-[#647067]">
            <SlidersHorizontal className="h-3.5 w-3.5" /> Quick Filters:
          </span>
          <select
            value={filters.unit}
            onChange={(e) => updateFilter('unit', e.target.value)}
            className="rounded-md border border-[#E3E9E1] bg-white px-2.5 py-1.5 text-xs text-[#17221A]"
          >
            <option value="">Any Pricing Unit</option>
            <option value="HOUR">Per Hour</option>
            <option value="ACRE">Per Acre</option>
            <option value="DAY">Per Day</option>
            <option value="WEEK">Per Week</option>
          </select>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#17221A]">
            <input
              type="checkbox"
              checked={filters.operatorIncluded}
              onChange={(e) => updateFilter('operatorIncluded', e.target.checked)}
              className="rounded border-[#E3E9E1] text-[#287A3D] focus:ring-[#287A3D]"
            />
            Operator Included
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#17221A]">
            <input
              type="checkbox"
              checked={filters.deliveryAvailable}
              onChange={(e) => updateFilter('deliveryAvailable', e.target.checked)}
              className="rounded border-[#E3E9E1] text-[#287A3D] focus:ring-[#287A3D]"
            />
            Delivery Available
          </label>
          <input
            type="number"
            placeholder="Min ₹"
            value={filters.minPrice}
            onChange={(e) => updateFilter('minPrice', e.target.value)}
            className="w-24 rounded-md border border-[#E3E9E1] bg-white px-2.5 py-1.5 text-xs"
          />
          <button type="button" onClick={detectNearby} className="btn-secondary py-1.5 text-xs">
            <MapPin className="h-3.5 w-3.5" /> Use Current Location
          </button>
          {filters.sort === 'popular' && <span className="text-xs text-[#647067]">Sorted by non-cancelled rental bookings</span>}
          {filters.lat && filters.lng && (
            <button
              type="button"
              onClick={clearNearby}
              className="text-[#647067] underline"
            >
              Clear nearby filter
            </button>
          )}
          <input
            type="number"
            placeholder="Max ₹"
            value={filters.maxPrice}
            onChange={(e) => updateFilter('maxPrice', e.target.value)}
            className="w-24 rounded-md border border-[#E3E9E1] bg-white px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      {offers.length > 0 && (
        <section className="mb-6 rounded-2xl border border-[#CFE5CF] bg-[#F0F8EF] p-4">
          <div className="mb-3 flex items-center gap-2">
            <Tag className="h-4 w-4 text-[#287A3D]" />
            <h2 className="font-bold text-[#17221A]">Available Offers</h2>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {offers.map((offer) => (
              <button key={offer.code} type="button" onClick={() => setSelectedOffer(offer)} className="min-w-[210px] rounded-xl border border-[#CFE5CF] bg-white p-3 text-left hover:border-[#287A3D]">
                <span className="badge bg-[#EAF5E8] text-[#287A3D]">{offer.discountPercent}% OFF</span>
                <p className="mt-2 font-mono text-sm font-bold text-[#17221A]">{offer.code}</p>
                <p className="mt-1 text-[11px] text-[#647067]">Valid until {new Date(offer.expiresAt).toLocaleDateString()}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Tractor}
          title="No matching equipment found"
          description="Try clearing some filters or searching a different district."
          action={
            <button type="button" onClick={resetFilters} className="btn-secondary">
              Reset Filters
            </button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <EquipmentCard key={item._id} item={item} />
            ))}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
              <button
                disabled={!pagination.hasPrev}
                onClick={() => updateFilter('page', pagination.page - 1)}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                Previous
              </button>
              <span className="text-xs font-medium text-[#647067] px-2">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} items)
              </span>
              <button
                disabled={!pagination.hasNext}
                onClick={() => updateFilter('page', pagination.page + 1)}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
      {selectedOffer && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="presentation" onClick={() => setSelectedOffer(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="coupon-offer-title" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="coupon-offer-title" className="text-lg font-bold text-[#17221A]">{selectedOffer.discountPercent}% off with {selectedOffer.code}</h2>
                <p className="mt-1 text-xs text-[#647067]">Valid until {new Date(selectedOffer.expiresAt).toLocaleString()}</p>
              </div>
              <button type="button" className="rounded-lg p-1 text-[#647067] hover:bg-[#F8FAF6]" aria-label="Close offer details" onClick={() => setSelectedOffer(null)}><X className="h-4 w-4" /></button>
            </div>
            {selectedOffer.minBookingAmount > 0 && <p className="mt-3 text-sm text-[#647067]">Minimum eligible rental: ₹{selectedOffer.minBookingAmount}</p>}
            {selectedOffer.equipmentNames?.length > 0 && <p className="mt-2 text-sm text-[#647067]">Eligible equipment: {selectedOffer.equipmentNames.join(', ')}</p>}
            <button type="button" className="btn-primary mt-4 w-full" onClick={async () => {
              try {
                await navigator.clipboard.writeText(selectedOffer.code);
                toast.success('Coupon code copied');
              } catch {
                toast.error('Could not copy coupon code');
              }
            }}><Copy className="h-4 w-4" /> Copy Coupon Code</button>
          </div>
        </div>
      )}
    </div>
  );
}
