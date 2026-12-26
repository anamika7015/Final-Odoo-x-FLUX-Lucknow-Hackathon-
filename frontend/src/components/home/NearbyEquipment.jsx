import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { api } from '@/services/api';
import { EquipmentCard } from '@/components/marketplace/EquipmentCard';
import { EmptyState, LoadingSkeleton } from '@/components/shared/Feedback';

const distanceKm = (from, to) => {
  if (!from?.coords || !to?.coordinates) return null;
  const [lng, lat] = to.coordinates;
  const toRad = (value) => (value * Math.PI) / 180;
  const earthRadius = 6371;
  const dLat = toRad(lat - from.coords.latitude);
  const dLng = toRad(lng - from.coords.longitude);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(from.coords.latitude)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export function NearbyEquipment() {
  const scrollerRef = useRef(null);
  const [position, setPosition] = useState(null);
  const [manualLocation, setManualLocation] = useState('Indore');
  const [locationStatus, setLocationStatus] = useState('loading');

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('denied');
      return;
    }
    setLocationStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (result) => {
        setPosition(result);
        setLocationStatus('granted');
      },
      () => setLocationStatus('denied'),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  };

  useEffect(() => {
    requestLocation();
  }, []);

  const locationParam = locationStatus === 'denied' ? manualLocation : '';
  const { data = [], isLoading, isError } = useQuery({
    queryKey: ['nearby-equipment', locationParam],
    queryFn: async () => (await api.get('/equipment', { params: { location: locationParam || undefined, limit: 48 } })).data.data,
  });

  const nearby = position
    ? data.map((item) => ({ ...item, _distance: distanceKm(position, item.location?.geo) })).filter((item) => item._distance === null || item._distance <= 250).sort((a, b) => (a._distance ?? 9999) - (b._distance ?? 9999)).slice(0, 12)
    : data.slice(0, 12);

  const scroll = (direction) => scrollerRef.current?.scrollBy({ left: direction * 320, behavior: 'smooth' });

  return (
    <section id="nearby-equipment" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#17221A]">Rental Equipment Near You</h2>
          <p className="mt-1 text-sm text-[#647067]">Discover agricultural equipment available for rent around your location.</p>
        </div>
        <div className="flex items-center gap-2">
          {locationStatus === 'denied' && (
            <>
              <div className="flex items-center rounded-lg border border-[#E3E9E1] bg-white px-2">
                <MapPin className="h-4 w-4 text-[#A66B3F]" />
                <input value={manualLocation} onChange={(event) => setManualLocation(event.target.value)} onBlur={() => setManualLocation((value) => value.trim())} className="w-28 border-0 px-2 py-2 text-xs outline-none" aria-label="Select city or district" />
              </div>
              <button type="button" onClick={requestLocation} className="btn-secondary px-3 py-2 text-xs">Use my location</button>
            </>
          )}
          <button type="button" onClick={() => scroll(-1)} className="btn-secondary h-10 w-10 p-0" aria-label="Scroll nearby equipment left"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" onClick={() => scroll(1)} className="btn-secondary h-10 w-10 p-0" aria-label="Scroll nearby equipment right"><ChevronRight className="h-4 w-4" /></button>
          <Link to="/marketplace" className="btn-primary py-2 text-xs">View All</Link>
        </div>
      </div>

      {isLoading ? <LoadingSkeleton rows={3} /> : isError ? (
        <EmptyState title="Nearby equipment unavailable" description="We could not load listings right now. Try the marketplace instead." />
      ) : nearby.length === 0 ? (
        <EmptyState title="No equipment found nearby" description="Try another district or browse all available equipment." />
      ) : (
        <div ref={scrollerRef} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 scrollbar-thin">
          {nearby.map((item) => (
            <div key={item._id} className="w-[280px] shrink-0 snap-start sm:w-[310px]">
              <EquipmentCard item={item} />
              {item._distance != null && <p className="mt-1 px-1 text-xs text-[#647067]"><MapPin className="mr-1 inline h-3 w-3" />Approximately {item._distance.toFixed(1)} km away</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
