import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  CircleHelp,
  Clock3,
  LocateFixed,
  MapPin,
  Search,
  ShieldCheck,
  Tractor,
  TrendingUp,
} from 'lucide-react';
import { EquipmentCard } from '@/components/marketplace/EquipmentCard';
import { EquipmentCarousel } from '@/components/home/EquipmentCarousel';
import { FARMING_SEASONS, getCurrentFarmingSeason, getSeasonalEquipment } from '@/lib/seasonalRecommendations';

function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#287A3D]">{eyebrow}</p>}
        <h2 className="text-2xl font-bold tracking-tight text-[#17221A] sm:text-3xl">{title}</h2>
        {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-[#647067]">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function CategoryCarousel({ categories, isLoading, isError }) {
  return (
    <section id="categories" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <SectionHeading
        eyebrow="Browse the marketplace"
        title="Equipment for every field job"
        description="Explore real categories from the Dharti marketplace."
        action={<Link to="/marketplace" className="inline-flex items-center gap-1 text-sm font-semibold text-[#287A3D] hover:text-[#1F6130]">All equipment <ArrowRight className="h-4 w-4" /></Link>}
      />
      {isError ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Equipment categories could not be loaded. Please try again later.</p>
      ) : isLoading ? (
        <p role="status" className="py-6 text-sm text-[#647067]">Loading equipment categories…</p>
      ) : categories.length === 0 ? (
        <p className="rounded-xl border border-[#E3E9E1] bg-[#F8FAF6] p-5 text-sm text-[#647067]">No equipment categories are available yet.</p>
      ) : (
        <EquipmentCarousel label="Equipment categories" autoAdvance>
          {categories.map((category) => (
            <Link
              key={category._id}
              to={`/marketplace?category=${encodeURIComponent(category.slug)}`}
              className="group w-[78%] shrink-0 snap-start overflow-hidden rounded-2xl border border-[#E3E9E1] bg-white transition hover:-translate-y-0.5 hover:border-[#287A3D]/40 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D] sm:w-[42%] lg:w-[24%]"
            >
              <div className="aspect-[16/10] overflow-hidden bg-[#EAF5E8]">
                {category.image ? (
                  <img src={category.image} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                ) : (
                  <div className="flex h-full items-center justify-center text-[#287A3D]"><Tractor className="h-10 w-10" aria-hidden="true" /></div>
                )}
              </div>
              <div className="p-4">
                <h3 className="font-semibold text-[#17221A] group-hover:text-[#287A3D]">{category.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#647067]">{category.description || 'See available equipment in this category.'}</p>
              </div>
            </Link>
          ))}
        </EquipmentCarousel>
      )}
    </section>
  );
}

export function NearbyEquipmentSection({
  equipment,
  isLoading,
  isError,
  region,
  onRegionChange,
  coordinates,
  onDetectLocation,
  isLocating,
}) {
  const [draft, setDraft] = useState(region);
  useEffect(() => setDraft(region), [region]);
  const availableEquipment = equipment.filter((item) => item.availability?.isAvailable).slice(0, 8);
  const hasLocation = Boolean(region || coordinates);
  const marketplaceParams = new URLSearchParams();
  if (region) marketplaceParams.set('location', region);
  if (coordinates) {
    marketplaceParams.set('lat', coordinates.lat);
    marketplaceParams.set('lng', coordinates.lng);
    marketplaceParams.set('radiusKm', '50');
    marketplaceParams.set('sort', 'distance');
  }

  return (
    <section id="nearby-equipment" className="border-y border-[#E3E9E1] bg-[#F8FAF6]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <SectionHeading
          eyebrow="Local inventory"
          title="Equipment available near you"
          description="Use your current location or enter a district, village, or city to find available listings."
        />
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#E3E9E1] bg-white p-4 sm:flex-row sm:items-center">
          <form
            className="flex flex-1 flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              onRegionChange(draft.trim());
            }}
          >
            <label htmlFor="nearby-location" className="sr-only">Enter a district, village, or city</label>
            <div className="relative flex-1">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A66B3F]" aria-hidden="true" />
              <input
                id="nearby-location"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="District, village, or city"
                className="input-field pl-9"
              />
            </div>
            <button type="submit" className="btn-secondary">Search this area</button>
            {region && <button type="button" className="px-3 py-2 text-sm font-medium text-[#647067] hover:text-[#17221A]" onClick={() => { setDraft(''); onRegionChange(''); }}>Clear area</button>}
          </form>
          <button type="button" onClick={onDetectLocation} disabled={isLocating} className="btn-primary shrink-0">
            <LocateFixed className="h-4 w-4" aria-hidden="true" />{isLocating ? 'Finding location…' : 'Use current location'}
          </button>
        </div>
        {coordinates && <p className="mb-4 text-xs text-[#647067]" role="status">Showing inventory within 50 km of your current location. Your coordinates are not displayed.</p>}
        {!hasLocation ? (
          <div className="rounded-2xl border border-dashed border-[#BFCDBD] bg-white p-8 text-center">
            <MapPin className="mx-auto h-8 w-8 text-[#287A3D]" aria-hidden="true" />
            <p className="mt-3 font-semibold text-[#17221A]">Choose an area to see nearby equipment</p>
            <p className="mt-1 text-sm text-[#647067]">Location access is optional. You can search by district or village instead.</p>
          </div>
        ) : isLoading ? (
          <p role="status" className="py-8 text-center text-sm text-[#647067]">Finding available equipment…</p>
        ) : isError ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Nearby equipment could not be loaded. Please try again.</p>
        ) : availableEquipment.length === 0 ? (
          <div className="rounded-2xl border border-[#E3E9E1] bg-white p-8 text-center">
            <Tractor className="mx-auto h-8 w-8 text-[#647067]" aria-hidden="true" />
            <p className="mt-3 font-semibold text-[#17221A]">No available listings found in this area</p>
            <p className="mt-1 text-sm text-[#647067]">Try a nearby district or browse all equipment.</p>
          </div>
        ) : (
          <>
            <EquipmentCarousel label="Nearby available equipment">
              {availableEquipment.map((item) => <div key={item._id} className="w-[88%] shrink-0 snap-start sm:w-[48%] lg:w-[31%]"><EquipmentCard item={item} /></div>)}
            </EquipmentCarousel>
            <div className="mt-4 text-center">
              <Link to={`/marketplace${marketplaceParams.size ? `?${marketplaceParams}` : ''}`} className="btn-secondary">Browse nearby marketplace</Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export function SeasonalEquipmentSection({ equipment, region, isLoading, isError }) {
  const [seasonId, setSeasonId] = useState(() => getCurrentFarmingSeason());
  const season = FARMING_SEASONS.find((item) => item.id === seasonId);
  const recommendations = getSeasonalEquipment(equipment, seasonId).slice(0, 8);

  return (
    <section id="seasonal-equipment" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <SectionHeading
          eyebrow="Plan the next field job"
          title="Seasonal equipment picks"
          description={`Available listings are matched to broad ${season?.name} season equipment categories${region ? ` near ${region}` : ''}. Local crop calendars can vary.`}
        />
        <label className="flex shrink-0 flex-col gap-1 text-xs font-semibold text-[#647067]">
          <span>Choose a season</span>
          <select value={seasonId} onChange={(event) => setSeasonId(event.target.value)} className="input-field min-w-48">
            {FARMING_SEASONS.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.months}</option>)}
          </select>
        </label>
      </div>
      {isLoading ? (
        <p role="status" className="py-8 text-center text-sm text-[#647067]">Loading available seasonal equipment…</p>
      ) : isError ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Seasonal listings could not be loaded. Please try again.</p>
      ) : recommendations.length ? (
        <EquipmentCarousel label={`${season?.name} season equipment`}>
          {recommendations.map((item) => <div key={item._id} className="w-[88%] shrink-0 snap-start sm:w-[48%] lg:w-[31%]"><EquipmentCard item={item} /></div>)}
        </EquipmentCarousel>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#BFCDBD] bg-[#F8FAF6] p-8 text-center">
          <CalendarCheck className="mx-auto h-8 w-8 text-[#287A3D]" aria-hidden="true" />
          <p className="mt-3 font-semibold text-[#17221A]">No available {season?.name} category listings right now</p>
          <p className="mt-1 text-sm text-[#647067]">Recommendations use categories and live availability from the marketplace.</p>
          <Link to="/marketplace" className="mt-4 inline-flex text-sm font-semibold text-[#287A3D] hover:underline">Browse all equipment</Link>
        </div>
      )}
    </section>
  );
}

export function PopularEquipmentSection({ equipment, isLoading, isError }) {
  const popular = equipment.filter((item) => item.availability?.isAvailable && item.bookingCount > 0).slice(0, 8);
  return (
    <section id="popular-equipment" className="border-y border-[#E3E9E1] bg-[#F8FAF6]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <SectionHeading
          eyebrow="Based on real booking activity"
          title="Popular rental equipment"
          description="Ranked by non-cancelled rental bookings. No star ratings or reviews are shown because the platform does not yet collect them."
          action={<Link to="/marketplace?sort=popular" className="inline-flex items-center gap-1 text-sm font-semibold text-[#287A3D] hover:text-[#1F6130]">Browse popular <ArrowRight className="h-4 w-4" /></Link>}
        />
        {isLoading ? (
          <p role="status" className="py-8 text-center text-sm text-[#647067]">Loading booking activity…</p>
        ) : isError ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Popular listings could not be loaded. Please try again.</p>
        ) : popular.length ? (
          <EquipmentCarousel label="Popular equipment">
            {popular.map((item) => <div key={item._id} className="w-[88%] shrink-0 snap-start sm:w-[48%] lg:w-[31%]"><EquipmentCard item={item} /></div>)}
          </EquipmentCarousel>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#BFCDBD] bg-white p-8 text-center">
            <TrendingUp className="mx-auto h-8 w-8 text-[#287A3D]" aria-hidden="true" />
            <p className="mt-3 font-semibold text-[#17221A]">Popularity data will appear as rentals are completed</p>
            <p className="mt-1 text-sm text-[#647067]">Explore current equipment listings while booking history builds.</p>
            <Link to="/marketplace" className="mt-4 inline-flex text-sm font-semibold text-[#287A3D] hover:underline">Browse the marketplace</Link>
          </div>
        )}
      </div>
    </section>
  );
}

export function BrandStrip({ equipment, isLoading, isError }) {
  const brands = [...new Set(equipment.map((item) => item.brand?.trim()).filter(Boolean))].slice(0, 10);
  return (
    <section id="brands" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-[#E3E9E1] bg-white px-5 py-6 sm:px-8">
        <p className="text-center text-xs font-bold uppercase tracking-[0.16em] text-[#647067]">Brands in current listings</p>
        {isLoading ? (
          <p role="status" className="mt-3 text-center text-sm text-[#647067]">Loading brands from current listings…</p>
        ) : isError ? (
          <p role="alert" className="mt-3 text-center text-sm text-red-700">Brand information could not be loaded.</p>
        ) : brands.length ? (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            {brands.map((brand) => <span key={brand} className="rounded-full border border-[#E3E9E1] bg-[#F8FAF6] px-4 py-2 text-sm font-semibold text-[#17221A]">{brand}</span>)}
          </div>
        ) : (
          <p className="mt-3 text-center text-sm text-[#647067]">Brand names will appear as rental partners publish equipment.</p>
        )}
      </div>
    </section>
  );
}

export function WhyDhartiSection() {
  const benefits = [
    { icon: Search, title: 'Find by category and area', text: 'Browse marketplace listings and refine by category, location, rate, or available services.' },
    { icon: Clock3, title: 'Check real availability', text: 'Listings show available equipment units and rental rates set by their owners.' },
    { icon: ShieldCheck, title: 'One place to manage rentals', text: 'Use your account to follow booking status, payments, and equipment handover details.' },
  ];
  const steps = [
    { icon: Search, title: 'Choose equipment', text: 'Search current listings and check the owner’s price, terms, and available dates.' },
    { icon: CalendarCheck, title: 'Request a booking', text: 'Select the rental period and submit your request through the equipment page.' },
    { icon: CheckCircle2, title: 'Follow the booking', text: 'Track status and next steps from your farmer dashboard.' },
  ];
  return (
    <section id="about" className="border-y border-[#E3E9E1] bg-[#F8FAF6]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <SectionHeading eyebrow="Built around practical rentals" title="Why Dharti Agri Rental" description="A single place for farmers to discover local machinery and for rental partners to manage their listings." />
        <div className="grid gap-4 md:grid-cols-3">
          {benefits.map(({ icon: Icon, title, text }) => (
            <article key={title} className="rounded-2xl border border-[#E3E9E1] bg-white p-5">
              <Icon className="h-6 w-6 text-[#287A3D]" aria-hidden="true" />
              <h3 className="mt-4 font-bold text-[#17221A]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#647067]">{text}</p>
            </article>
          ))}
        </div>
        <div id="how-it-works" className="mt-10 scroll-mt-24">
          <h3 className="mb-4 text-lg font-bold text-[#17221A]">How it works</h3>
          <div className="grid gap-4 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, index) => (
              <article key={title} className="flex gap-4 rounded-2xl border border-[#E3E9E1] bg-white p-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF5E8] text-[#287A3D]"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <div><p className="text-xs font-bold uppercase tracking-wider text-[#A66B3F]">Step 0{index + 1}</p><h4 className="mt-1 font-semibold text-[#17221A]">{title}</h4><p className="mt-1 text-sm leading-5 text-[#647067]">{text}</p></div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function OwnerCallToAction({ to, label }) {
  return (
    <section id="rental-partners" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="overflow-hidden rounded-3xl bg-[#1F6130] px-6 py-10 text-white sm:px-10 lg:flex lg:items-center lg:justify-between lg:px-14">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D9EAD5]">For rental partners</p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Put your equipment to work</h2>
          <p className="mt-3 text-sm leading-6 text-white/85">Create a rental-owner account, add your equipment and set the rates and service area that work for your business.</p>
        </div>
        <Link to={to} className="mt-6 inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-[#1F6130] transition hover:bg-[#EAF5E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:mt-0">
          {label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

const FAQ_ITEMS = [
  { question: 'How do I rent equipment?', answer: 'Browse the marketplace, choose a listing, check its rate and availability, then request the dates and rental quantity from the equipment details page. Follow booking updates in your farmer dashboard.' },
  { question: 'How are rental prices calculated?', answer: 'Each rental partner sets the listing rate and unit, such as per hour, acre, or day. Check the listing for any delivery charge, security deposit, late fee, and rental conditions before submitting a request.' },
  { question: 'Can I search without sharing my live location?', answer: 'Yes. Location access is optional. Enter a district, village, or city in the nearby-equipment section, or use the marketplace location filter.' },
  { question: 'How do I list my equipment?', answer: 'Register with the rental-owner role, complete your business profile, and add equipment with its photos, location, availability, and owner-set pricing.' },
  { question: 'Where can I see my booking status?', answer: 'Sign in and open your farmer dashboard or bookings page. Any tracking details are available for an active trip when location sharing is enabled for that booking.' },
  { question: 'Are reviews and star ratings available?', answer: 'The current marketplace does not collect equipment reviews or ratings. Popular listings are ranked using recorded non-cancelled rental bookings instead.' },
];

export function FrequentlyAskedQuestions() {
  return (
    <section id="faqs" className="border-t border-[#E3E9E1] bg-white">
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <SectionHeading eyebrow="Help" title="Frequently asked questions" description="Quick answers about finding equipment, rental pricing, bookings, and partner listings." />
        <div className="space-y-3">
          {FAQ_ITEMS.map(({ question, answer }) => (
            <details key={question} className="group rounded-xl border border-[#E3E9E1] bg-white p-4 open:bg-[#F8FAF6]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-[#17221A] marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D]">
                <span className="flex items-center gap-3"><CircleHelp className="h-4 w-4 shrink-0 text-[#287A3D]" aria-hidden="true" />{question}</span>
                <span className="text-xl text-[#287A3D] transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="ml-7 mt-3 max-w-3xl text-sm leading-6 text-[#647067]">{answer}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-sm text-[#647067]"><MapPin className="h-4 w-4 text-[#A66B3F]" aria-hidden="true" />Need more help? <a href="mailto:support@dhartiagrirental.in" className="font-semibold text-[#287A3D] hover:underline">Contact support</a></p>
      </div>
    </section>
  );
}
