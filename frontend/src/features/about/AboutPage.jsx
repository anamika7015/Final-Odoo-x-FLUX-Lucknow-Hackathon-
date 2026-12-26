import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  LocateFixed,
  Search,
  ShieldCheck,
  Tractor,
} from 'lucide-react';
import bannerImage from '@/assets/banner.png';

export function AboutPage() {
  const pageRef = useRef(null);

  useEffect(() => {
    const revealItems = pageRef.current?.querySelectorAll('[data-about-reveal]');
    if (!revealItems?.length) return undefined;

    if (!('IntersectionObserver' in window)) {
      revealItems.forEach((item) => item.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );

    revealItems.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  const steps = [
    {
      number: '01',
      icon: Search,
      title: 'Find what your field needs',
      description: 'Explore tractors, harvesters, and implements by category or location.',
    },
    {
      number: '02',
      icon: CalendarCheck,
      title: 'Choose your rental dates',
      description: 'Review equipment details and send a booking request that fits your schedule.',
    },
    {
      number: '03',
      icon: Tractor,
      title: 'Get on with the work',
      description: 'Keep booking details in one place and focus on the season ahead.',
    },
  ];

  return (
    <main ref={pageRef} className="overflow-hidden bg-white">
      <style>{`
        [data-about-reveal] {
          opacity: 0;
          transform: translateY(22px);
          transition: opacity 700ms ease, transform 700ms cubic-bezier(.2,.7,.2,1);
        }

        [data-about-reveal].is-visible {
          opacity: 1;
          transform: translateY(0);
        }

        @media (prefers-reduced-motion: reduce) {
          [data-about-reveal] {
            opacity: 1;
            transform: none;
            transition: none;
          }
        }
      `}</style>

      <section className="relative isolate flex min-h-[540px] items-center overflow-hidden bg-[#14251A] sm:min-h-[590px]">
        <img
          src={bannerImage}
          alt="Tractors and a harvester working in a green field at sunrise"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[62%_center]"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#102219]/90 via-[#102219]/65 to-[#102219]/15" />

        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl" data-about-reveal>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4E7B8]">
              About Dharti Agri Rental
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] text-white sm:text-5xl lg:text-6xl">
              The right machine. The right moment.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/85 sm:text-lg">
              We bring farmers and agricultural equipment owners together, making it easier to find, rent, and manage the machinery every growing season depends on.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/marketplace" className="btn-primary bg-[#78A94B] hover:bg-[#67943E]">
                Explore equipment <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/contact" className="inline-flex items-center gap-2 rounded-lg border border-white/45 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10">
                Talk to our team
              </Link>
            </div>
          </div>

          <a
            href="#our-approach"
            className="mt-14 inline-flex items-center gap-2 text-sm font-medium text-white/75 transition hover:text-white"
          >
            Discover our approach <ArrowDown className="h-4 w-4" />
          </a>
        </div>
        <div className="pointer-events-none absolute bottom-0 left-0 h-1 w-full bg-gradient-to-r from-[#287A3D] via-[#D1A255] to-[#287A3D]" />
      </section>

      <section id="our-approach" className="bg-[#F7F8F3] py-16 sm:py-20 lg:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_0.92fr] lg:gap-16 lg:px-8">
          <div data-about-reveal>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#287A3D]">Why we are here</p>
            <h2 className="mt-3 max-w-xl text-3xl font-bold leading-tight text-[#17221A] sm:text-4xl">
              Good equipment should be within reach.
            </h2>
            <p className="mt-5 max-w-xl text-base leading-7 text-[#59665B]">
              Buying every machine is not practical for every farm, and idle equipment is an opportunity missed by its owner. Dharti Agri Rental helps make better use of the machinery already available by bringing local demand and supply onto one platform.
            </p>
            <p className="mt-4 max-w-xl text-base leading-7 text-[#59665B]">
              From discovering a listing to keeping track of a booking, we make the rental journey clearer for both sides.
            </p>
            <div className="mt-7 flex items-start gap-3 border-l-2 border-[#D1A255] pl-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#287A3D]" />
              <p className="text-sm leading-6 text-[#354439]">
                Clear equipment details and organized booking tools help everyone make informed decisions.
              </p>
            </div>
          </div>

          <div className="border-l border-[#D8DFD2] pl-6 sm:pl-9" data-about-reveal>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A66B3F]">What we make easier</p>
            <h3 className="mt-3 max-w-md text-2xl font-bold leading-snug text-[#17221A] sm:text-3xl">
              More clarity from the first search to the final booking.
            </h3>
            <ul className="mt-7 space-y-5">
              <li className="flex gap-3 border-t border-[#D8DFD2] pt-4">
                <LocateFixed className="mt-0.5 h-5 w-5 shrink-0 text-[#287A3D]" />
                <span className="text-sm leading-6 text-[#59665B]">Find relevant machinery by category and location.</span>
              </li>
              <li className="flex gap-3 border-t border-[#D8DFD2] pt-4">
                <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#287A3D]" />
                <span className="text-sm leading-6 text-[#59665B]">Keep rental dates and booking updates organized.</span>
              </li>
              <li className="flex gap-3 border-t border-[#D8DFD2] pt-4">
                <Tractor className="mt-0.5 h-5 w-5 shrink-0 text-[#A66B3F]" />
                <span className="text-sm leading-6 text-[#59665B]">Give equipment owners practical listing and management tools.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl" data-about-reveal>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#287A3D]">How it works</p>
            <h2 className="mt-3 text-3xl font-bold text-[#17221A] sm:text-4xl">
              From a search to the field
            </h2>
            <p className="mt-4 text-base leading-7 text-[#647067]">
              A straightforward path to finding equipment and getting a rental moving.
            </p>
          </div>

          <div className="mt-10 grid gap-8 border-t border-[#E3E9E1] pt-8 md:grid-cols-3 md:gap-10">
            {steps.map(({ number, icon: Icon, title, description }, index) => (
              <article
                key={number}
                className="about-step"
                data-about-reveal
                style={{ transitionDelay: `${index * 110}ms` }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#B17A48]">{number}</span>
                  <Icon className="h-5 w-5 text-[#287A3D]" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-[#17221A]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#647067]">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[#E3E9E1] bg-[#F7F8F3] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl" data-about-reveal>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#287A3D]">Made for both sides</p>
            <h2 className="mt-3 text-3xl font-bold text-[#17221A] sm:text-4xl">
              One platform, two ways to grow
            </h2>
          </div>

          <div className="mt-9 grid gap-10 md:grid-cols-2 md:gap-14">
            <article className="border-t-2 border-[#287A3D] pt-6" data-about-reveal>
              <div className="flex items-center gap-3">
                <LocateFixed className="h-5 w-5 text-[#287A3D]" />
                <h3 className="text-xl font-bold text-[#17221A]">For farmers</h3>
              </div>
              <p className="mt-3 max-w-lg text-sm leading-6 text-[#647067]">
                Discover equipment by category and location, review listing details, request the dates you need, and keep booking information close at hand.
              </p>
              <Link to="/marketplace" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#287A3D] hover:gap-3">
                Browse the marketplace <ArrowRight className="h-4 w-4" />
              </Link>
            </article>

            <article className="border-t-2 border-[#D1A255] pt-6" data-about-reveal>
              <div className="flex items-center gap-3">
                <Tractor className="h-5 w-5 text-[#A66B3F]" />
                <h3 className="text-xl font-bold text-[#17221A]">For equipment owners</h3>
              </div>
              <p className="mt-3 max-w-lg text-sm leading-6 text-[#647067]">
                Create equipment listings, manage availability, review booking requests, and keep day-to-day rental operations organized from your dashboard.
              </p>
              <Link to="/login?role=OWNER" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#287A3D] hover:gap-3">
                Get started as an owner <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          </div>
        </div>
      </section>

      <section className="bg-[#183322] py-14 sm:py-16">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8" data-about-reveal>
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C8DDAF]">Ready for the next season?</p>
            <h2 className="mt-3 text-2xl font-bold text-white sm:text-3xl">Let&apos;s get the right equipment to work.</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/marketplace" className="btn-primary bg-[#78A94B] hover:bg-[#67943E]">
              Find equipment <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/contact" className="inline-flex items-center gap-2 rounded-lg border border-white/35 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10">
              Contact us <CheckCircle2 className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
