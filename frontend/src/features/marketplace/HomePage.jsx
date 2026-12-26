import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { ArrowRight, MapPin, Search, Tractor } from 'lucide-react';
import { toast } from 'sonner';
import { getDashboardPath } from '@/lib/utils';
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
import {
  BrandStrip,
  CategoryCarousel,
  FrequentlyAskedQuestions,
  NearbyEquipmentSection,
  OwnerCallToAction,
  PopularEquipmentSection,
  SeasonalEquipmentSection,
  WhyDhartiSection,
} from '@/components/home/HomeSections';

export function LegacyHomePage() {
  const [search, setSearch] = useState('');
  const [searchLocation, setSearchLocation] = useState('');
  const [region, setRegion] = useState('');
  const [coordinates, setCoordinates] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  let ownerDestination = '/register?role=OWNER';
  let ownerActionLabel = 'Register as a rental owner';
  if (user?.role === 'OWNER') {
    ownerDestination = user.profileCompleted ? '/owner/dashboard' : '/owner/business-profile';
    ownerActionLabel = user.profileCompleted ? 'Open rental dashboard' : 'Complete owner profile';
  } else if (user) {
    ownerDestination = getDashboardPath(user.role);
    ownerActionLabel = 'Go to your dashboard';
  }

  const { data: categories = [], isLoading: loadingCategories, isError: categoryError } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });

  const inventoryQuery = useQuery({
    queryKey: ['home-equipment', region, coordinates],
    queryFn: async () => {
      const params = {
        limit: 48,
        sort: coordinates ? 'distance' : 'featured',
        ...(region ? { location: region } : {}),
        ...(coordinates ? { lat: coordinates.lat, lng: coordinates.lng, radiusKm: 50 } : {}),
      };
      return (await api.get('/equipment', { params })).data.data;
    },
  });

  const popularQuery = useQuery({
    queryKey: ['popular-equipment', region, coordinates],
    queryFn: async () => {
      const params = {
        limit: 48,
        sort: 'popular',
        ...(region ? { location: region } : {}),
        ...(coordinates ? { lat: coordinates.lat, lng: coordinates.lng, radiusKm: 50 } : {}),
      };
      return (await api.get('/equipment', { params })).data.data;
    },
  });

  const handleSearch = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (searchLocation.trim()) params.set('location', searchLocation.trim());
    navigate(`/marketplace${params.size ? `?${params}` : ''}`);
  };

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Location is not supported by this browser. Enter a district or village instead.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: current }) => {
        setCoordinates({ lat: current.latitude, lng: current.longitude });
        setRegion('');
        setIsLocating(false);
        toast.success('Showing equipment within 50 km of your location');
      },
      (error) => {
        setIsLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          toast.error('Location access was denied. Enter a district, village, or city to continue.');
        } else {
          toast.error('Could not determine your location. Enter a district, village, or city instead.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const setManualRegion = (value) => {
    setRegion(value);
    setCoordinates(null);
  };

  const inventory = inventoryQuery.data || [];
  const popular = popularQuery.data || [];
  const brandListings = [...inventory, ...popular];
  const heroImage = categories.find((category) => category.slug === 'combine-harvester')?.image;

  return (
    <div className="bg-white">
      <section className="overflow-hidden bg-[#F8FAF6]">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-12 lg:px-8 lg:py-16">
          <div className="space-y-6 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#287A3D]/20 bg-[#EAF5E8] px-3.5 py-1.5 text-xs font-semibold text-[#287A3D]">
              <Tractor className="h-4 w-4" aria-hidden="true" /> Dharti Agri Rental marketplace
            </span>
            <div>
              <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.1] tracking-tight text-[#17221A] sm:text-5xl lg:text-6xl">
                The right equipment, <span className="text-[#287A3D]">when your fields need it.</span>
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-[#647067] sm:text-lg">
                Discover agricultural equipment listed by local rental partners. Compare owner-set rates, check availability, and choose the right option for your work.
              </p>
            </div>

            <form onSubmit={handleSearch} className="flex max-w-3xl flex-col gap-2 rounded-2xl border border-[#E3E9E1] bg-white p-2 shadow-card sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647067]" aria-hidden="true" />
                <label htmlFor="home-equipment-search" className="sr-only">Search equipment</label>
                <input
                  id="home-equipment-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search tractors, harvesters, tools…"
                  className="w-full rounded-xl bg-[#F8FAF6] py-3 pl-9 pr-3 text-sm text-[#17221A] placeholder-[#647067] focus:outline-none focus:ring-2 focus:ring-[#287A3D]/30"
                />
              </div>
              <div className="relative sm:w-48">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A66B3F]" aria-hidden="true" />
                <label htmlFor="home-location-search" className="sr-only">Search by district or village</label>
                <input
                  id="home-location-search"
                  value={searchLocation}
                  onChange={(event) => setSearchLocation(event.target.value)}
                  placeholder="District or village"
                  className="w-full rounded-xl bg-[#F8FAF6] py-3 pl-9 pr-3 text-sm text-[#17221A] placeholder-[#647067] focus:outline-none focus:ring-2 focus:ring-[#287A3D]/30"
                />
              </div>
              <button type="submit" className="btn-primary shrink-0 px-6">Search equipment</button>
            </form>

            <div className="flex flex-wrap gap-3">
              <Link to="/marketplace" className="btn-primary">Browse marketplace <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              <Link to={ownerDestination} className="btn-secondary">{user ? ownerActionLabel : 'List your equipment'}</Link>
            </div>
          </div>

          <div className="relative lg:col-span-5">
            <div className="absolute -inset-3 rounded-[2rem] bg-[#287A3D]/10 blur-2xl" aria-hidden="true" />
            <div className="relative overflow-hidden rounded-3xl border border-[#E3E9E1] bg-white p-2 shadow-card">
              {heroImage ? (
                <img src={heroImage} alt="Agricultural equipment in a field" className="aspect-[4/3] w-full rounded-[1.25rem] object-cover" />
              ) : (
                <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-4 rounded-[1.25rem] bg-gradient-to-br from-[#EAF5E8] via-[#F8FAF6] to-[#D9EAD5] text-center text-[#287A3D]">
                  <Tractor className="h-16 w-16" aria-hidden="true" />
                  <p className="max-w-56 text-sm font-semibold">Equipment for your next field job</p>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 px-3 py-4 sm:px-4">
                <div>
                  <p className="text-sm font-bold text-[#17221A]">Explore equipment for your next field job</p>
                  <p className="mt-1 text-xs text-[#647067]">Rates and availability are shown on each listing.</p>
                </div>
                <Link to="/marketplace" aria-label="Explore all equipment" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF5E8] text-[#287A3D] transition hover:bg-[#287A3D] hover:text-white">
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <CategoryCarousel categories={categories} isLoading={loadingCategories} isError={categoryError} />
      <NearbyEquipmentSection
        equipment={inventory}
        isLoading={inventoryQuery.isLoading}
        isError={inventoryQuery.isError}
        region={region}
        onRegionChange={setManualRegion}
        coordinates={coordinates}
        onDetectLocation={detectLocation}
        isLocating={isLocating}
      />
      <SeasonalEquipmentSection
        equipment={inventory}
        region={region}
        isLoading={inventoryQuery.isLoading}
        isError={inventoryQuery.isError}
      />
      <PopularEquipmentSection equipment={popular} isLoading={popularQuery.isLoading} isError={popularQuery.isError} />
      <BrandStrip
        equipment={brandListings}
        isLoading={inventoryQuery.isLoading && popularQuery.isLoading}
        isError={inventoryQuery.isError && popularQuery.isError}
      />
      <WhyDhartiSection />
      <OwnerCallToAction to={ownerDestination} label={ownerActionLabel} />
      <FrequentlyAskedQuestions />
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
