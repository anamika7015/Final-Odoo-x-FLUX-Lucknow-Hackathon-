import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
  Tractor,
  TrendingUp,
} from 'lucide-react';
import { api } from '@/services/api';
import { EquipmentCard } from '@/components/marketplace/EquipmentCard';
import { LoadingSkeleton } from '@/components/shared/Feedback';
import { HeroBanner } from '@/components/home/HeroBanner';
import { NearbyEquipment } from '@/components/home/NearbyEquipment';
import { SeasonalEquipment } from '@/components/home/SeasonalEquipment';
import { PopularEquipment } from '@/components/home/PopularEquipment';
import { BrandShowcase } from '@/components/home/BrandShowcase';
import { FAQSection } from '@/components/home/FAQSection';
import { BecomeRentalOwner } from '@/components/home/BecomeRentalOwner';

export function LegacyHomePage() {
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const navigate = useNavigate();

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });

  const { data: featured = [], isLoading: loadingFeatured } = useQuery({
    queryKey: ['featured-equipment'],
    queryFn: async () => (await api.get('/equipment/featured')).data.data,
  });

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (location.trim()) params.set('location', location.trim());
    navigate(`/marketplace?${params.toString()}`);
  };

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E3E9E1] bg-[#F8FAF6]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 space-y-6"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF5E8] px-3.5 py-1 text-xs font-semibold text-[#287A3D] border border-[#287A3D]/20">
                <Tractor className="h-3.5 w-3.5" /> Trusted by Farmers Across India
              </span>

              <h1 className="text-4xl font-extrabold tracking-tight text-[#17221A] sm:text-5xl leading-[1.12]">
                Farm Smarter, <span className="text-[#287A3D]">Rent Better.</span>
              </h1>
              <p className="max-w-2xl text-base text-[#647067] sm:text-lg leading-relaxed">
                Book verified tractors, rotavators, seed drills, combine harvesters, and daily farming tools from local rental owners with transparent pricing and live field tracking.
              </p>

              {/* Search Bar */}
              <form
                onSubmit={handleSearch}
                className="card p-2.5 flex flex-col sm:flex-row gap-2 max-w-2xl bg-white"
              >
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#647067]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search tractor, harvester, seed drill..."
                    className="w-full rounded-lg bg-[#F8FAF6] py-2.5 pl-9 pr-3 text-sm text-[#17221A] placeholder-[#647067] focus:outline-none focus:ring-2 focus:ring-[#287A3D]/20"
                  />
                </div>
                <div className="relative sm:w-44">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A66B3F]" />
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="District (e.g. Indore)"
                    className="w-full rounded-lg bg-[#F8FAF6] py-2.5 pl-9 pr-3 text-sm text-[#17221A] placeholder-[#647067] focus:outline-none focus:ring-2 focus:ring-[#287A3D]/20"
                  />
                </div>
                <button type="submit" className="btn-primary shrink-0 px-5">
                  Search
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-medium text-[#647067]">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#287A3D]" /> Verified Owners
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#287A3D]" /> Conflict-Free Booking
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#287A3D]" /> Return Reminders (EN/हिं)
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <div className="relative overflow-hidden rounded-2xl border border-[#E3E9E1] bg-white shadow-card">
                <img
                  src="https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=1000&q=80"
                  alt="Modern agricultural harvester working in an Indian farm field"
                  className="aspect-[4/3] w-full object-cover"
                />
                <div className="p-4 bg-white border-t border-[#E3E9E1] flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#647067]">Indore Demo Pricing</p>
                    <p className="text-sm font-bold text-[#17221A]">Tractor + Rotavator from ₹1,000/hr</p>
                  </div>
                  <Link to="/marketplace" className="btn-primary py-2 px-3 text-xs">
                    Explore
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Equipment Categories */}
      <section id="categories" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-[#17221A]">Equipment Categories</h2>
            <p className="mt-1 text-sm text-[#647067]">Choose machinery suited for every stage of farming</p>
          </div>
          <Link to="/marketplace" className="text-sm font-semibold text-[#287A3D] hover:text-[#1F6130] flex items-center gap-1">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((cat) => (
            <Link
              key={cat._id}
              to={`/marketplace?category=${cat.slug}`}
              className="card group overflow-hidden hover:shadow-card transition-all"
            >
              <div className="aspect-[16/10] w-full overflow-hidden bg-[#F8FAF6]">
                <img
                  src={cat.image || 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=75'}
                  alt={cat.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-3.5">
                <h3 className="text-sm font-semibold text-[#17221A] group-hover:text-[#287A3D] transition-colors">
                  {cat.name}
                </h3>
                <p className="mt-0.5 text-xs text-[#647067] line-clamp-1">{cat.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Equipment */}
      <section className="bg-[#F8FAF6] border-y border-[#E3E9E1]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold text-[#17221A]">Featured Equipment</h2>
              <p className="mt-1 text-sm text-[#647067]">Approved, ready-to-book machinery from trusted partners</p>
            </div>
            <Link to="/marketplace" className="btn-secondary text-xs">
              Browse Marketplace
            </Link>
          </div>

          {loadingFeatured ? (
            <LoadingSkeleton rows={3} />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((item) => (
                <EquipmentCard key={item._id} item={item} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl font-bold text-[#17221A]">How Dharti Agri Rental Works</h2>
          <p className="mt-2 text-sm text-[#647067]">Simple, transparent rental workflow from discovery to return settlement</p>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Explore & Select Slot',
              desc: 'Browse verified tractors, harvesters, and tools by category, district, and price. Check live unit availability.',
              icon: Search,
            },
            {
              step: '02',
              title: 'Book & Pay Securely',
              desc: 'Backend locks an available physical unit, calculates transparent pricing, and confirms via Razorpay test checkout.',
              icon: CalendarCheck,
            },
            {
              step: '03',
              title: 'Track & Return On Time',
              desc: 'Track dispatched machinery with foreground operator GPS, receive English/Hindi return reminders, and get fair deposit settlement.',
              icon: MapPin,
            },
          ].map((s) => (
            <div key={s.step} className="card p-6 bg-white">
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF5E8] text-[#287A3D]">
                  <s.icon className="h-5 w-5" />
                </div>
                <span className="text-2xl font-extrabold text-[#E3E9E1]">{s.step}</span>
              </div>
              <h3 className="text-base font-bold text-[#17221A]">{s.title}</h3>
              <p className="mt-1.5 text-sm text-[#647067] leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Benefits + Partner CTA */}
      <section id="about" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card p-8 bg-[#EAF5E8]/70 border-[#287A3D]/20">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#287A3D] text-white mb-4">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-xl font-bold text-[#17221A]">Built for Indian Farmers</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#17221A]/85">
              <li>• No hidden charges — clear per hour, acre, or day rates</li>
              <li>• Save multiple farm fields and reuse them while booking</li>
              <li>• Hindi & English return reminders to prevent late fees</li>
              <li>• Transparent inspection & refundable deposit settlement</li>
            </ul>
          </div>

          <div className="card p-8 bg-white border-[#E3E9E1] flex flex-col justify-between">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#F6EFE8] text-[#A66B3F] mb-4">
                <TrendingUp className="h-5 w-5" />
              </div>
              <h3 className="text-xl font-bold text-[#17221A]">Grow Your Rental Business</h3>
              <p className="mt-2 text-sm text-[#647067] leading-relaxed">
                List your tractors, harvesters, and implements with up to 4 verified photos per listing. Track physical units, operators, diesel, maintenance, and monthly revenue in one clean dashboard.
              </p>
            </div>
            <div className="mt-6">
              <Link to="/login?role=OWNER" className="btn-earth">
                Become a Rental Partner <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function HomePage() {
  return (
    <div className="bg-white">
      <HeroBanner />
      <NearbyEquipment />
      <SeasonalEquipment />
      <PopularEquipment />
      <BrandShowcase />
      <FAQSection />
      <BecomeRentalOwner />
    </div>
  );
}
