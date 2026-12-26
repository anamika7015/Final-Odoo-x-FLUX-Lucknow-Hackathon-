import { Link } from 'react-router-dom';

const brands = ['Mahindra', 'John Deere', 'Swaraj', 'Sonalika', 'TAFE', 'New Holland', 'Kubota', 'Escorts Kubota', 'Massey Ferguson', 'Eicher'];

export function BrandShowcase() {
  return (
    <section className="border-y border-[#E3E9E1] bg-[#F8FAF6]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-[#17221A]">Trusted Agricultural Brands</h2>
          <p className="mt-1 text-sm text-[#647067]">Equipment from brands farmers know and trust.</p>
        </div>
        <div className="brand-marquee mt-8 overflow-hidden">
          <div className="brand-track flex w-max gap-3">
            {[...brands, ...brands].map((brand, index) => (
              <Link key={`${brand}-${index}`} to={`/marketplace?search=${encodeURIComponent(brand)}`} className="flex h-16 w-44 shrink-0 items-center justify-center rounded-lg border border-[#E3E9E1] bg-white px-4 text-center text-sm font-bold text-[#39483E] shadow-soft transition hover:border-[#287A3D]/40 hover:text-[#287A3D]">
                {brand}
              </Link>
            ))}
          </div>
        </div>
      </div>
      <style>{`
        .brand-track { animation: brand-scroll 28s linear infinite; }
        .brand-marquee:hover .brand-track { animation-play-state: paused; }
        @keyframes brand-scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @media (prefers-reduced-motion: reduce) { .brand-track { animation: none; } }
      `}</style>
    </section>
  );
}
