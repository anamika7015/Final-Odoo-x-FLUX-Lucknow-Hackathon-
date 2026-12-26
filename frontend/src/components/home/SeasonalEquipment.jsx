import {
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Sprout,
} from 'lucide-react';

import { api } from '@/services/api';
import { EquipmentCard } from '@/components/marketplace/EquipmentCard';
import { LoadingSkeleton } from '@/components/shared/Feedback';

const seasons = {
  rabi: {
    name: 'Rabi Season',
    label: 'Winter',
    description:
      'Prepare for wheat, mustard, and other winter crop operations.',
    categories: [
      'Seed Drill',
      'Rotavator',
      'Tractor',
      'Sprayer',
    ],
  },

  kharif: {
    name: 'Kharif Season',
    label: 'Monsoon',
    description:
      'Support sowing, puddling, irrigation, and monsoon crop harvesting.',
    categories: [
      'Paddy Transplanter',
      'Harvester',
      'Cultivator',
      'Water Pump',
    ],
  },

  zaid: {
    name: 'Zaid Season',
    label: 'Summer',
    description:
      'Find irrigation and fast field-preparation equipment for the summer crop cycle.',
    categories: [
      'Irrigation Pump',
      'Sprayer',
      'Tractor',
      'Cultivator',
    ],
  },
};

function detectSeason(month, region) {
  if (region === 'south') {
    if (month >= 5 && month <= 11) {
      return seasons.kharif;
    }

    if (month <= 2) {
      return seasons.rabi;
    }

    return seasons.zaid;
  }

  if (region === 'east') {
    if (month >= 5 && month <= 10) {
      return seasons.kharif;
    }

    if (month >= 11 || month <= 2) {
      return seasons.rabi;
    }

    return seasons.zaid;
  }

  if (month >= 5 && month <= 9) {
    return seasons.kharif;
  }

  if (month >= 10 || month <= 2) {
    return seasons.rabi;
  }

  return seasons.zaid;
}

function getSavedRegion() {
  try {
    return (
      localStorage.getItem('dharti-season-region') ||
      'north'
    );
  } catch {
    return 'north';
  }
}

export function SeasonalEquipment() {
  const scrollRef = useRef(null);

  const [region, setRegion] = useState(getSavedRegion);

  const season = useMemo(
    () => detectSeason(new Date().getMonth(), region),
    [region]
  );

  // Fetch Categories
  const {
    data: categories = [],
    isLoading: categoriesLoading,
  } = useQuery({
    queryKey: ['categories'],

    queryFn: async () => {
      const response = await api.get('/categories');

      return response.data?.data || [];
    },

    staleTime: 10 * 60 * 1000,
  });

  // Match Seasonal Categories
  const matchedCategories = useMemo(() => {
    const matched = season.categories
      .map((name) =>
        categories.find((category) => {
          const categoryName =
            category.name.toLowerCase();

          const seasonalName =
            name.toLowerCase();

          return (
            categoryName.includes(seasonalName) ||
            seasonalName.includes(categoryName)
          );
        })
      )
      .filter(Boolean);

    return [...new Map(
      matched.map((category) => [
        category.slug,
        category,
      ])
    ).values()];
  }, [categories, season]);

  const categorySlugs = matchedCategories
    .map((category) => category.slug)
    .join(',');

  // Fetch Seasonal Equipment
  const {
    data: products = [],
    isLoading: productsLoading,
    isError,
  } = useQuery({
    queryKey: ['seasonal-equipment', categorySlugs],

    enabled: matchedCategories.length > 0,

    queryFn: async () => {
      const results = await Promise.all(
        matchedCategories.slice(0, 4).map((category) =>
          api.get('/equipment', {
            params: {
              category: category.slug,
              limit: 3,
            },
          })
        )
      );

      const unique = new Map();

      results.forEach((response) => {
        (response.data?.data || []).forEach((item) => {
          unique.set(item._id, item);
        });
      });

      return [...unique.values()].slice(0, 12);
    },

    staleTime: 5 * 60 * 1000,
  });

  // Region Change
  const handleRegionChange = (event) => {
    const value = event.target.value;

    setRegion(value);

    try {
      localStorage.setItem(
        'dharti-season-region',
        value
      );
    } catch {
      // Continue without saved preference
    }

    scrollRef.current?.scrollTo({
      left: 0,
      behavior: 'smooth',
    });
  };

  // Navigation Arrows
  const scrollEquipment = useCallback((direction) => {
    const container = scrollRef.current;

    if (!container) return;

    const distance = Math.max(
      container.clientWidth * 0.75,
      280
    );

    container.scrollBy({
      left:
        direction === 'left'
          ? -distance
          : distance,

      behavior: 'smooth',
    });
  }, []);

  // Mouse Wheel Horizontal Scroll
  const handleWheel = (event) => {
    const container = scrollRef.current;

    if (!container) return;

    if (
      Math.abs(event.deltaX) > Math.abs(event.deltaY)
    ) {
      return;
    }

    const atStart = container.scrollLeft <= 0;

    const atEnd =
      container.scrollLeft +
      container.clientWidth >=
      container.scrollWidth - 2;

    if (
      (event.deltaY < 0 && atStart) ||
      (event.deltaY > 0 && atEnd)
    ) {
      return;
    }

    event.preventDefault();

    container.scrollLeft += event.deltaY;
  };

  const isLoading =
    categoriesLoading || productsLoading;

  return (
    <section className="border-y border-[#E3E9E1] bg-[#F8FAF6]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">

        {/* Section Header */}
        <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#DCEBDD] bg-[#EAF5E8] px-3 py-1.5 text-xs font-semibold text-[#287A3D]">
              <CalendarDays size={15} />

              {season.name} · {season.label}
            </span>

            <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#17221A] sm:text-3xl">
              Seasonal Farming{' '}
              <span className="text-[#287A3D]">
                Essentials
              </span>
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-[#647067] sm:text-base">
              {season.description}
            </p>
          </div>

          {/* Region and Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="season-region"
              className="text-xs font-semibold text-[#647067]"
            >
              Region
            </label>

            <select
              id="season-region"
              value={region}
              onChange={handleRegionChange}
              className="rounded-xl border border-[#DDE5DA] bg-white px-3 py-2.5 text-xs font-semibold text-[#39483E] outline-none transition-colors focus:border-[#287A3D]"
            >
              <option value="north">North / Central</option>
              <option value="west">West</option>
              <option value="south">South</option>
              <option value="east">East</option>
            </select>

            <Link
              to="/marketplace"
              className="inline-flex items-center gap-1 rounded-xl border border-[#287A3D]/30 bg-white px-3 py-2.5 text-xs font-semibold text-[#287A3D] transition-all hover:bg-[#287A3D] hover:text-white"
            >
              View All

              <ChevronRight size={15} />
            </Link>
          </div>
        </div>

        {/* Seasonal Categories */}
        {matchedCategories.length > 0 && (
          <div className="seasonal-scrollbar mb-6 flex gap-2 overflow-x-auto pb-1">
            {matchedCategories.map((category) => (
              <Link
                key={category._id}
                to={`/marketplace?category=${category.slug}`}
                className="shrink-0 rounded-xl border border-[#DDE5DA] bg-white px-4 py-2.5 text-xs font-semibold text-[#287A3D] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#287A3D] hover:bg-[#EAF5E8]"
              >
                {category.name}
              </Link>
            ))}
          </div>
        )}

        {/* Loading */}
        {isLoading ? (
          <LoadingSkeleton rows={3} />
        ) : isError ? (
          <div className="rounded-2xl border border-[#E3E9E1] bg-white p-6 text-sm text-[#647067]">
            Unable to load seasonal equipment.
          </div>
        ) : products.length > 0 ? (
          <div className="relative">

            {/* Scroll Buttons */}
            <div className="mb-4 hidden justify-end gap-2 sm:flex">
              <button
                type="button"
                onClick={() => scrollEquipment('left')}
                aria-label="Scroll equipment left"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DDE5DA] bg-white text-[#287A3D] shadow-sm transition-all hover:scale-105 hover:bg-[#287A3D] hover:text-white active:scale-95"
              >
                <ChevronLeft size={21} />
              </button>

              <button
                type="button"
                onClick={() => scrollEquipment('right')}
                aria-label="Scroll equipment right"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DDE5DA] bg-white text-[#287A3D] shadow-sm transition-all hover:scale-105 hover:bg-[#287A3D] hover:text-white active:scale-95"
              >
                <ChevronRight size={21} />
              </button>
            </div>

            {/* Horizontal Scroll — Hidden Scrollbar */}
            <div
              ref={scrollRef}
              onWheel={handleWheel}
              tabIndex={0}
              aria-label="Seasonal equipment carousel"
              className="seasonal-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden pb-2 outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D]"
            >
              {products.map((item) => (
                <div
                  key={item._id}
                  className="w-[82%] shrink-0 snap-start sm:w-[310px] lg:w-[calc((100%-3rem)/4)]"
                >
                  <EquipmentCard item={item} />
                </div>
              ))}
            </div>

            {/* Swipe Hint */}
            <p className="mt-3 flex items-center justify-center gap-1 text-xs text-[#849187] sm:hidden">
              Swipe to explore more equipment

              <ChevronRight size={14} />
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border border-[#E3E9E1] bg-white px-6 py-10 text-center">
            <Sprout
              size={36}
              className="mb-3 text-[#287A3D]"
            />

            <p className="text-sm font-semibold text-[#17221A]">
              No seasonal equipment available
            </p>

            <p className="mt-1 text-sm text-[#647067]">
              Seasonal category listings are not available yet.
            </p>

            <Link
              to="/marketplace"
              className="mt-4 text-sm font-semibold text-[#287A3D] hover:underline"
            >
              Explore Marketplace
            </Link>
          </div>
        )}
      </div>

      {/* Hide Scrollbar Without Disabling Scroll */}
      <style>{`
        .seasonal-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
          -webkit-overflow-scrolling: touch;
        }

        .seasonal-scrollbar::-webkit-scrollbar {
          display: none;
          width: 0;
          height: 0;
        }

        @media (prefers-reduced-motion: reduce) {
          .seasonal-scrollbar {
            scroll-behavior: auto;
          }
        }
      `}</style>
    </section>
  );
}