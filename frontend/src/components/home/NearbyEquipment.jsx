import {
  useEffect,
  useRef,
  useState,
} from 'react';

import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Navigation,
} from 'lucide-react';

import { api } from '@/services/api';

import { EquipmentCard } from '@/components/marketplace/EquipmentCard';

import {
  EmptyState,
  LoadingSkeleton,
} from '@/components/shared/Feedback';

const distanceKm = (from, to) => {
  if (!from?.coords || !to?.coordinates) {
    return null;
  }

  const [lng, lat] = to.coordinates;

  const toRad = (value) =>
    (value * Math.PI) / 180;

  const earthRadius = 6371;

  const dLat = toRad(
    lat - from.coords.latitude
  );

  const dLng = toRad(
    lng - from.coords.longitude
  );

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.coords.latitude)) *
    Math.cos(toRad(lat)) *
    Math.sin(dLng / 2) ** 2;

  return (
    earthRadius *
    2 *
    Math.atan2(
      Math.sqrt(a),
      Math.sqrt(1 - a)
    )
  );
};

export function NearbyEquipment() {
  const scrollerRef = useRef(null);

  const [position, setPosition] = useState(null);

  const [manualLocation, setManualLocation] =
    useState('Indore');

  const [locationStatus, setLocationStatus] =
    useState('loading');

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setPosition(null);
      setLocationStatus('denied');
      return;
    }

    setLocationStatus('loading');

    navigator.geolocation.getCurrentPosition(
      (result) => {
        setPosition(result);
        setLocationStatus('granted');
      },

      () => {
        setPosition(null);
        setLocationStatus('denied');
      },

      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 300000,
      }
    );
  };

  useEffect(() => {
    requestLocation();
  }, []);

  const locationParam =
    locationStatus === 'denied'
      ? manualLocation
      : '';

  const {
    data = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: [
      'nearby-equipment',
      locationParam,
    ],

    queryFn: async () => {
      const response = await api.get(
        '/equipment',
        {
          params: {
            location:
              locationParam || undefined,

            limit: 48,
          },
        }
      );

      return response.data?.data || [];
    },

    staleTime: 5 * 60 * 1000,
  });

  const nearby = position
    ? data
      .map((item) => ({
        ...item,

        _distance: distanceKm(
          position,
          item.location?.geo
        ),
      }))

      .filter(
        (item) =>
          item._distance === null ||
          item._distance <= 250
      )

      .sort(
        (a, b) =>
          (a._distance ?? 9999) -
          (b._distance ?? 9999)
      )

      .slice(0, 12)
    : data.slice(0, 12);

  // Smooth Horizontal Navigation
  const scroll = (direction) => {
    const container = scrollerRef.current;

    if (!container) return;

    const card =
      container.firstElementChild;

    const distance = card
      ? card.getBoundingClientRect().width + 16
      : 320;

    container.scrollBy({
      left: direction * distance,
      behavior: 'smooth',
    });
  };

  return (
    <section
      id="nearby-equipment"
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
    >
      {/* Header */}
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF5E8] px-3 py-1.5 text-xs font-semibold text-[#287A3D]">
            <MapPin size={14} />

            Explore Nearby
          </span>

          <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#17221A] sm:text-3xl">
            Rental Equipment{' '}
            <span className="text-[#287A3D]">
              Near You
            </span>
          </h2>

          <p className="mt-2 text-sm text-[#647067] sm:text-base">
            Discover agricultural equipment available
            for rent around your location.
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {locationStatus === 'denied' && (
            <>
              <div className="flex items-center rounded-xl border border-[#E3E9E1] bg-white px-3 shadow-sm">
                <MapPin
                  size={17}
                  className="shrink-0 text-[#287A3D]"
                />

                <input
                  value={manualLocation}
                  onChange={(event) =>
                    setManualLocation(
                      event.target.value
                    )
                  }
                  onBlur={() =>
                    setManualLocation((value) =>
                      value.trim()
                    )
                  }
                  placeholder="Enter your city"
                  aria-label="Select city or district"
                  className="w-28 border-0 bg-transparent px-2 py-2.5 text-xs text-[#17221A] outline-none"
                />
              </div>

              <button
                type="button"
                onClick={requestLocation}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#287A3D]/30 bg-white px-3 py-2.5 text-xs font-semibold text-[#287A3D] transition-all hover:bg-[#EAF5E8]"
              >
                <Navigation size={14} />

                Use my location
              </button>
            </>
          )}

          {/* Scroll Left */}
          <button
            type="button"
            onClick={() => scroll(-1)}
            aria-label="Scroll nearby equipment left"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DDE5DA] bg-white text-[#287A3D] shadow-sm transition-all duration-300 hover:scale-105 hover:bg-[#287A3D] hover:text-white active:scale-95"
          >
            <ChevronLeft size={20} />
          </button>

          {/* Scroll Right */}
          <button
            type="button"
            onClick={() => scroll(1)}
            aria-label="Scroll nearby equipment right"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DDE5DA] bg-white text-[#287A3D] shadow-sm transition-all duration-300 hover:scale-105 hover:bg-[#287A3D] hover:text-white active:scale-95"
          >
            <ChevronRight size={20} />
          </button>

          <Link
            to="/marketplace"
            className="rounded-xl bg-[#287A3D] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#216332] hover:shadow-md"
          >
            View All
          </Link>
        </div>
      </div>

      {/* Equipment */}
      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : isError ? (
        <EmptyState
          title="Nearby equipment unavailable"
          description="We could not load listings right now. Try the marketplace instead."
        />
      ) : nearby.length === 0 ? (
        <EmptyState
          title="No equipment found nearby"
          description="Try another district or browse all available equipment."
        />
      ) : (
        <>
          <div
            ref={scrollerRef}
            tabIndex={0}
            aria-label="Nearby equipment carousel"
            className="nearby-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden pb-2 outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D]"
          >
            {nearby.map((item) => (
              <div
                key={item._id}
                className="w-[82%] shrink-0 snap-start sm:w-[310px] lg:w-[calc((100%-3rem)/4)]"
              >
                <EquipmentCard item={item} />

                {item._distance != null && (
                  <p className="mt-2 flex items-center gap-1 px-1 text-xs font-medium text-[#647067]">
                    <MapPin
                      size={13}
                      className="text-[#287A3D]"
                    />

                    Approximately{' '}
                    {item._distance.toFixed(1)} km
                    away
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Mobile Swipe Hint */}
          <p className="mt-3 flex items-center justify-center gap-1 text-xs text-[#849187] sm:hidden">
            Swipe to explore more equipment

            <ChevronRight size={14} />
          </p>
        </>
      )}

      {/* Completely Hide Scrollbar */}
      <style>{`
        .nearby-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
          -webkit-overflow-scrolling: touch;
        }

        .nearby-scrollbar::-webkit-scrollbar {
          display: none;
          width: 0;
          height: 0;
        }

        @media (prefers-reduced-motion: reduce) {
          .nearby-scrollbar {
            scroll-behavior: auto;
          }
        }
      `}</style>
    </section>
  );
}