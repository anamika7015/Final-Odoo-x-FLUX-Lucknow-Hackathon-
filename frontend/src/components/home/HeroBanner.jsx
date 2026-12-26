import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Search, Tractor } from 'lucide-react';
import bannerImage from '@/assets/banner.png';
import tractorImage from '@/assets/Tractor.png';
import harvesterImage from '@/assets/Combine Harvester.png';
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
  { name: 'Harvester', slug: 'harvester', image: harvesterImage },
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

  const handleSearch = (event) => {
    event.preventEvent?.();
    event.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (location.trim()) params.set('location', location.trim());
    navigate(`/marketplace${params.size ? `?${params.toString()}` : ''}`);
  };

  return (
    <section className="relative overflow-hidden border-b border-[#E3E9E1] bg-[#F8FAF6]">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${bannerImage})` }}
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-white/45" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl px-4 pb-6 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pb-8 lg:pt-20">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#287A3D]/20 bg-white/90 px-3.5 py-1 text-xs font-semibold text-[#287A3D]">
            <Tractor className="h-3.5 w-3.5" /> Equipment for every farm season
          </span>
          <h1 className="mt-5 max-w-2xl text-4xl font-extrabold leading-[1.1] text-[#17221A] sm:text-5xl lg:text-6xl">
            Rent Smart. <span className="text-[#287A3D]">Farm Better.</span> Grow More.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#4E5B52] sm:text-lg">
            Find the right agricultural equipment near you and make farming easier, faster, and more affordable.
          </p>

          <form onSubmit={handleSearch} className="mt-7 flex max-w-3xl flex-col gap-2 rounded-xl border border-[#E3E9E1] bg-white p-2 shadow-card sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647067]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="input-field border-0 pl-9"
                placeholder="Search tractor, harvester, seed drill..."
                aria-label="Search equipment"
              />
            </div>
            <div className="relative sm:w-48">
              <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A66B3F]" />
              <input
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                className="input-field border-0 pl-9"
                placeholder="District or village"
                aria-label="Search location"
              />
            </div>
            <button type="submit" className="btn-primary shrink-0 px-5">Search</button>
          </form>
        </div>

        <div className="mt-9 overflow-hidden" aria-label="Equipment categories">
          <div className="category-marquee flex w-max gap-3 pr-3">
            {[...categories, ...categories].map((category, index) => (
              <Link
                key={`${category.slug}-${index}`}
                to={`/marketplace?category=${category.slug}`}
                className="category-card w-[126px] shrink-0 rounded-xl border border-[#E3E9E1] bg-white p-2 text-center shadow-soft sm:w-[150px]"
              >
                <div className="flex h-24 items-center justify-center overflow-hidden rounded-lg bg-[#F8FAF6] sm:h-28">
                  <img src={category.image} alt={category.name} loading="lazy" className="h-full w-full object-contain p-2" />
                </div>
                <span className="mt-2 block truncate text-xs font-semibold text-[#17221A]">{category.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        .category-marquee { animation: category-scroll 32s linear infinite; }
        .category-marquee:hover, .category-marquee:focus-within { animation-play-state: paused; }
        @keyframes category-scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @media (prefers-reduced-motion: reduce) { .category-marquee { animation: none; } }
      `}</style>
    </section>
  );
}
