import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BadgeCheck } from 'lucide-react';

const logoBase =
  'https://cdn.tractorkarvan.com/images/Logos';

const brands = [
  {
    name: 'Mahindra',
    logo: `${logoBase}/mahindra-new-logo.png`,
  },
  {
    name: 'John Deere',
    logo: `${logoBase}/John_Deere.jpg`,
  },
  {
    name: 'Swaraj',
    logo: `${logoBase}/swaraj.jpg`,
  },
  {
    name: 'Sonalika',
    logo: `${logoBase}/sonalika.jpg`,
  },
  {
    name: 'TAFE',
    logo: 'https://www.tafe.com/img/downloads/TAFE-Logo.jpg',
  },
  {
    name: 'New Holland',
    logo: `${logoBase}/New-Holland-brand-Logo.jpg`,
  },
  {
    name: 'Kubota',
    logo: `${logoBase}/Kubota.jpg`,
  },
  {
    name: 'Escorts Kubota',
    logo: `${logoBase}/escorts-kubota.png`,
  },
  {
    name: 'Massey Ferguson',
    logo: `${logoBase}/Massey_Ferguson.jpg`,
  },
  {
    name: 'Eicher',
    logo: `${logoBase}/eicher.jpg`,
  },
];

const BrandCard = memo(function BrandCard({ brand, index }) {
  const [imageError, setImageError] = useState(false);

  return (
    <Link
      to={`/marketplace?search=${encodeURIComponent(brand.name)}`}
      aria-label={`Explore ${brand.name} equipment`}
      style={{ animationDelay: `${index * 60}ms` }}
      className="brand-card group relative flex min-h-[155px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#E3E9E1] bg-white p-4 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#287A3D]/50 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D]"
    >
      {/* Decorative hover background */}
      <div className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full bg-[#EAF5E9] opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />

      {/* Arrow */}
      <div className="absolute right-2 top-2 rounded-full bg-[#F0F7EF] p-1.5 text-[#287A3D] opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100 max-sm:hidden">
        <ArrowUpRight size={15} />
      </div>

      {/* Brand Logo */}
      <div className="flex h-[85px] w-full items-center justify-center overflow-hidden rounded-lg bg-white">
        {!imageError ? (
          <img
            src={brand.logo}
            alt={`${brand.name} logo`}
            loading={index < 5 ? 'eager' : 'lazy'}
            decoding="async"
            width="120"
            height="85"
            onError={() => setImageError(true)}
            className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-110"
          />
        ) : (
          <span className="text-base font-bold text-[#287A3D]">
            {brand.name}
          </span>
        )}
      </div>

      {/* Brand Name */}
      <h3 className="mt-3 text-sm font-semibold text-[#39483E] transition-colors duration-300 group-hover:text-[#287A3D] sm:text-base">
        {brand.name}
      </h3>

      {/* Animated bottom line */}
      <span className="absolute bottom-0 left-1/2 h-[3px] w-0 -translate-x-1/2 rounded-full bg-[#287A3D] transition-all duration-300 group-hover:w-3/4" />
    </Link>
  );
});

export function BrandShowcase() {
  return (
    <section className="border-y border-[#E3E9E1] bg-[#F8FAF6]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#DCEBDD] bg-[#EEF7ED] px-3 py-1.5 text-xs font-semibold text-[#287A3D]">
            <BadgeCheck size={15} />
            Quality You Can Trust
          </div>

          <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#17221A] sm:text-3xl lg:text-4xl">
            Trusted Agricultural{' '}
            <span className="text-[#287A3D]">Brands</span>
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-[#647067] sm:text-base">
            Discover reliable farming equipment from the brands
            farmers know and trust.
          </p>
        </div>

        {/* Brands Grid — No Carousel */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:mt-10 lg:grid-cols-5">
          {brands.map((brand, index) => (
            <BrandCard
              key={brand.name}
              brand={brand}
              index={index}
            />
          ))}
        </div>
      </div>

      <style>{`
        @keyframes brand-card-enter {
          from {
            opacity: 0;
            transform: translateY(18px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .brand-card {
          animation: brand-card-enter 0.5s ease-out both;
        }

        @media (prefers-reduced-motion: reduce) {
          .brand-card {
            animation: none;
            transition: none;
          }

          .brand-card * {
            transition: none;
          }
        }
      `}</style>
    </section>
  );
}