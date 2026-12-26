import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LocateFixed,
  MapPin,
  Search,
  Tractor,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Clock3,
} from 'lucide-react';
import { toast } from 'sonner';

import bannerImage from '@/assets/banner.png';
import tractorImage from '@/assets/Tractor.png';
import combineHarvesterImage from '@/assets/Combine Harvester.png';
import rotavatorImage from '@/assets/Rotavator.png';
import cultivatorImage from '@/assets/Cultivator.png';
import seedDrillImage from '@/assets/Seed Drill.png';
import powerTillerImage from '@/assets/Power Tiller.png';
import thresherImage from '@/assets/Thresher.png';
import trolleyImage from '@/assets/Tractor Trolley.png';
import discHarrowImage from '@/assets/Disc Harrow.png';
import waterPumpImage from '@/assets/Water Pump.png';

const categories = [
  { name: 'Tractor', slug: 'tractor', image: tractorImage },
  { name: 'Harvester', slug: 'harvester', image: combineHarvesterImage },
  { name: 'Rotavator', slug: 'rotavator', image: rotavatorImage },
  { name: 'Cultivator', slug: 'cultivator', image: cultivatorImage },
  { name: 'Seed Drill', slug: 'seed-drill', image: seedDrillImage },
  { name: 'Power Tiller', slug: 'power-tiller', image: powerTillerImage },
  { name: 'Thresher', slug: 'thresher', image: thresherImage },
  { name: 'Tractor Trolley', slug: 'tractor-trolley', image: trolleyImage },
  { name: 'Disc Harrow', slug: 'disc-harrow', image: discHarrowImage },
  { name: 'Water Pump', slug: 'water-pump', image: waterPumpImage },
];

export function HeroBanner() {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [isLocating, setIsLocating] = useState(false);

  const handleSearch = (event) => {
    event.preventDefault();

    const params = new URLSearchParams();

    if (search.trim()) params.set('search', search.trim());
    if (location.trim()) params.set('location', location.trim());

    navigate(`/marketplace${params.size ? `?${params.toString()}` : ''}`);
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Location is not supported by this browser');
      return;
    }

    setIsLocating(true);

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false);
        setLocation('');

        const params = new URLSearchParams({
          lat: String(coords.latitude),
          lng: String(coords.longitude),
          radiusKm: '50',
          sort: 'distance',
        });

        toast.success('Showing equipment near your current location');

        navigate(`/marketplace?${params.toString()}`);
      },
      (error) => {
        setIsLocating(false);

        if (error.code === error.PERMISSION_DENIED) {
          toast.error('Location access denied. Enter your location manually.');
        } else {
          toast.error('Unable to detect location. Please try again.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  };

  return (
    <section className="relative isolate overflow-hidden bg-[#F5F8F1]">

      {/* Background */}
      <div
        className="absolute inset-0 -z-20 bg-cover bg-center"
        style={{ backgroundImage: `url(${bannerImage})` }}
        aria-hidden="true"
      />

      <div
        className="absolute inset-0 -z-10 bg-gradient-to-r from-[#F8FAF5]/85 via-[#F8FAF5]/70 to-[#F8FAF5]/20"
        aria-hidden="true"
      />

      <div className="mx-auto max-w-7xl px-4 pb-10 pt-12 sm:px-6 sm:pb-12 sm:pt-16 lg:px-8 lg:pb-14 lg:pt-20">

        {/* Hero Content */}
        <div className="max-w-3xl">

          <div className="inline-flex items-center gap-2 rounded-full border border-[#287A3D]/20 bg-white/90 px-4 py-2 shadow-sm backdrop-blur-sm">
            <Sparkles className="h-4 w-4 text-[#287A3D]" />
            <span className="text-xs font-bold tracking-wide text-[#287A3D] sm:text-sm">
              SMART AGRICULTURE RENTAL PLATFORM
            </span>
          </div>

         <h1 className="mt-5 max-w-2xl text-4xl font-extrabold leading-[1.1] text-[#17221A] sm:text-5xl lg:text-6xl">
            Rent Smart. <span className="text-[#287A3D]">Farm Better.</span> Grow More.
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-7 text-[#536153] sm:text-base lg:text-lg">
            Discover trusted agricultural equipment near you.
            Rent the right tools, save time and make every farming
            season more productive.
          </p>

          {/* Search Box */}
          <form
            onSubmit={handleSearch}
            className="mt-8 flex max-w-3xl flex-col gap-2 rounded-2xl border border-[#E0E8DD] bg-white p-2 shadow-[0_12px_40px_rgba(32,66,38,0.12)] sm:flex-row sm:items-center"
          >

            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#287A3D]" />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-12 w-full rounded-xl border-0 bg-transparent pl-12 pr-3 text-sm text-[#17251A] outline-none placeholder:text-[#89948A] focus:ring-2 focus:ring-[#287A3D]/20"
                placeholder="Search tractor, harvester, equipment..."
                aria-label="Search equipment"
              />
            </div>

            <div className="hidden h-9 w-px bg-[#E6EBE3] sm:block" />

            <div className="relative min-w-0 flex-1 sm:max-w-[190px]">
              <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#B17A48]" />

              <input
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                className="h-12 w-full rounded-xl border-0 bg-transparent pl-9 pr-2 text-sm text-[#17251A] outline-none placeholder:text-[#89948A] focus:ring-2 focus:ring-[#287A3D]/20"
                placeholder="Village / District"
                aria-label="Search location"
              />
            </div>

            <button
              type="button"
              onClick={useCurrentLocation}
              disabled={isLocating}
              className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#287A3D]/20 bg-[#F1F7EF] px-4 text-xs font-semibold text-[#287A3D] transition hover:bg-[#E5F0E1] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LocateFixed className="h-4 w-4" />
              {isLocating ? 'Locating...' : 'My Location'}
            </button>

            <button
              type="submit"
              className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#287A3D] px-7 text-sm font-bold text-white shadow-md transition duration-300 hover:-translate-y-0.5 hover:bg-[#1F6232] hover:shadow-lg active:translate-y-0"
            >
              Search
              <ArrowRight className="h-4 w-4" />
            </button>

          </form>

          {/* Trust Indicators */}
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">

            <div className="flex items-center gap-2 text-xs font-medium text-[#526152]">
              <ShieldCheck className="h-4 w-4 text-[#287A3D]" />
              Trusted Equipment
            </div>

            <div className="flex items-center gap-2 text-xs font-medium text-[#526152]">
              <MapPin className="h-4 w-4 text-[#287A3D]" />
              Find Nearby Rentals
            </div>

            <div className="flex items-center gap-2 text-xs font-medium text-[#526152]">
              <Clock3 className="h-4 w-4 text-[#287A3D]" />
              Easy Booking
            </div>

          </div>
        </div>

        {/* Category Section */}
        <div className="mt-12 sm:mt-16">

          <div className="mb-5 flex items-end justify-between gap-3">

            <div>
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#287A3D]">
                Explore Equipment
              </span>

              <h2 className="mt-1 text-xl font-bold text-[#17251A] sm:text-2xl">
                Browse by Category
              </h2>

              <p className="mt-1 text-xs text-[#687568] sm:text-sm">
                Find the right machinery for your farming needs.
              </p>
            </div>

            <Link
              to="/marketplace"
              className="mb-1 inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#287A3D] transition hover:gap-2 sm:text-sm"
            >
              View All
              <ArrowRight className="h-4 w-4" />
            </Link>

          </div>

          <div
            className="category-track-wrapper overflow-hidden"
            aria-label="Equipment categories"
          >
            <div className="category-track flex w-max py-2">
              {[0, 1].map((group) => (
                <div
                  key={group}
                  className="category-track-group flex shrink-0 gap-4 pr-4"
                  aria-hidden={group === 1}
                >
                  {categories.map((category) => (
                    <Link
                      key={`${group}-${category.slug}`}
                      to={`/marketplace?category=${category.slug}`}
                      aria-label={`Explore ${category.name}`}
                      tabIndex={group === 1 ? -1 : undefined}
                      className="group w-[138px] shrink-0 rounded-2xl border border-[#E4EAE0] bg-white p-2.5 shadow-[0_3px_14px_rgba(25,55,30,0.06)] transition duration-300 hover:-translate-y-1 hover:border-[#287A3D]/40 hover:shadow-[0_12px_24px_rgba(25,55,30,0.12)] sm:w-[160px]"
                    >
                      <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-xl bg-[#F4F7F1] sm:h-28">
                        <img
                          src={category.image}
                          alt={category.name}
                          loading="lazy"
                          className="h-full w-full object-contain p-2.5 transition duration-500 group-hover:scale-110"
                        />
                        <div className="absolute inset-0 bg-[#287A3D]/0 transition group-hover:bg-[#287A3D]/[0.03]" />
                      </div>
                      <div className="flex items-center justify-between gap-1 px-1 pt-3">
                        <span className="truncate text-xs font-bold text-[#263529] sm:text-sm">
                          {category.name}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#287A3D] opacity-0 transition duration-300 group-hover:translate-x-1 group-hover:opacity-100" />
                      </div>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

      {/* Bottom Decoration */}
      <div className="pointer-events-none absolute bottom-0 left-0 h-1 w-full bg-gradient-to-r from-[#287A3D] via-[#8DBB72] to-[#287A3D]" />

      <style>{`
        .category-track {
          animation: category-scroll 55s linear infinite;
          will-change: transform;
        }

        .category-track-wrapper {
          -webkit-mask-image: linear-gradient(to right, transparent, #000 5%, #000 95%, transparent);
          mask-image: linear-gradient(to right, transparent, #000 5%, #000 95%, transparent);
        }

        .category-track-wrapper:hover .category-track,
        .category-track-wrapper:focus-within .category-track {
          animation-play-state: paused;
        }

        @keyframes category-scroll {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }

        @media (prefers-reduced-motion: reduce) {
          .category-track {
            animation: none;
          }

          .category-track-group + .category-track-group {
            display: none;
          }
        }
      `}</style>

    </section>
  );
}
