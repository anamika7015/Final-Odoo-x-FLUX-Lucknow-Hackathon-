import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  LayoutGrid,
  Search,
  SlidersHorizontal,
  Tractor,
  X,
} from 'lucide-react';
import { api } from '@/services/api';
import { EquipmentCard } from '@/components/marketplace/EquipmentCard';
import {
  EmptyState,
  LoadingSkeleton,
} from '@/components/shared/Feedback';

const EQUIPMENT_LIMIT = 8;

export function AllToolsSection() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search]);

  const {
    data: categories = [],
  } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const response = await api.get('/categories');
      return response.data?.data || [];
    },
    staleTime: 10 * 60 * 1000,
  });

  const {
    data,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: [
      'home-equipment',
      {
        search: debouncedSearch,
        category,
        limit: EQUIPMENT_LIMIT,
      },
    ],

    queryFn: async ({ signal }) => {
      const response = await api.get('/equipment', {
        signal,
        params: {
          search: debouncedSearch || undefined,
          category: category || undefined,
          page: 1,
          limit: EQUIPMENT_LIMIT,
        },
      });

      return response.data;
    },

    staleTime: 2 * 60 * 1000,

    placeholderData: (previousData) => previousData,
  });

  const equipment = data?.data || [];

  const marketplaceParams = new URLSearchParams();

  if (debouncedSearch) {
    marketplaceParams.set('search', debouncedSearch);
  }

  if (category) {
    marketplaceParams.set('category', category);
  }

  const marketplaceLink = marketplaceParams.toString()
    ? `/marketplace?${marketplaceParams.toString()}`
    : '/marketplace';

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategory('');
  };

  const hasFilters = search.trim() || category;

  return (
    <section
      id="all-equipment"
      aria-labelledby="all-tools-title"
      className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
    >
      {/* Section Header */}

      <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">

        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE9D8] bg-[#F1F7EF] px-3 py-1.5 text-xs font-bold text-[#287A3D]">
            <Tractor className="h-4 w-4" />

            Explore Equipment
          </div>

          <h2
            id="all-tools-title"
            className="mt-4 text-3xl font-extrabold tracking-tight text-[#17251A] sm:text-4xl"
          >
            All Tools &{' '}
            <span className="text-[#287A3D]">
              Equipment
            </span>
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-6 text-[#687568] sm:text-base">
            Discover tractors, harvesters, irrigation tools and
            agricultural machinery available for rent.
          </p>
        </div>

        {/* Desktop View All */}

        <Link
          to={marketplaceLink}
          className="group hidden shrink-0 items-center gap-2 rounded-xl border border-[#DDE8D9] bg-white px-5 py-3 text-sm font-bold text-[#287A3D] transition-all duration-200 hover:border-[#287A3D] hover:bg-[#F1F7EF] sm:inline-flex"
        >
          View All Equipment

          <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </div>

      {/* Search and Category Filters */}

      <div className="mb-7 rounded-2xl border border-[#E2EAE0] bg-[#F8FAF6] p-3 sm:p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_240px]">

          {/* Search */}

          <div className="relative">
            <label
              htmlFor="home-equipment-search"
              className="sr-only"
            >
              Search equipment
            </label>

            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#287A3D]"
            />

            <input
              id="home-equipment-search"
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search tractors, harvesters, pumps..."
              className="h-12 w-full rounded-xl border border-[#DFE8DC] bg-white pl-12 pr-10 text-sm text-[#17251A] outline-none transition-colors placeholder:text-[#899489] focus:border-[#287A3D] focus:ring-2 focus:ring-[#287A3D]/10"
            />

            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#758175] transition hover:bg-[#EAF3E7] hover:text-[#287A3D]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Category Filter */}

          <div className="relative">
            <label
              htmlFor="home-equipment-category"
              className="sr-only"
            >
              Filter by category
            </label>

            <SlidersHorizontal
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#287A3D]"
            />

            <select
              id="home-equipment-category"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value)
              }
              className="h-12 w-full cursor-pointer appearance-none rounded-xl border border-[#DFE8DC] bg-white pl-11 pr-8 text-sm font-medium text-[#344637] outline-none transition-colors focus:border-[#287A3D] focus:ring-2 focus:ring-[#287A3D]/10"
            >
              <option value="">All Categories</option>

              {categories.map((item) => (
                <option
                  key={item._id}
                  value={item.slug}
                >
                  {item.name}
                </option>
              ))}
            </select>

            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#758175]"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>
        </div>

        {/* Filter Status */}

        <div className="mt-3 flex items-center justify-between gap-3 px-1">
          <div
            aria-live="polite"
            className="flex items-center gap-2 text-xs text-[#788578]"
          >
            <span
              className={`h-2 w-2 rounded-full ${isFetching
                  ? 'animate-pulse bg-amber-500'
                  : 'bg-[#287A3D]'
                }`}
            />

            {isFetching
              ? 'Updating equipment...'
              : 'Explore available rental equipment'}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-[#287A3D] transition hover:text-[#1F6232] hover:underline"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Error State */}

      {isError ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-100 bg-red-50 p-8 text-center"
        >
          <p className="text-sm font-semibold text-red-700">
            Could not load equipment.
          </p>

          <p className="mt-2 text-sm text-red-600">
            Please check your connection and try again.
          </p>

          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      ) : isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : equipment.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DDE8D9] bg-[#F8FAF6] py-8">
          <EmptyState
            icon={Tractor}
            title="No equipment found"
            description="Try another search or category, or check back as new listings are added."
          />

          {hasFilters && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-lg border border-[#287A3D] px-5 py-2 text-sm font-semibold text-[#287A3D] transition hover:bg-[#EAF3E7]"
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Equipment Cards - Maximum 8 */}

          <div
            aria-busy={isFetching}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {equipment
              .slice(0, EQUIPMENT_LIMIT)
              .map((item) => (
                <EquipmentCard
                  key={item._id}
                  item={item}
                />
              ))}
          </div>

          {/* View All Button */}

          <div className="mt-10 flex flex-col items-center gap-3">
            <Link
              to={marketplaceLink}
              className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-[#287A3D] px-7 py-3 text-sm font-bold text-white shadow-[0_6px_18px_rgba(40,122,61,0.20)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1F6232] hover:shadow-[0_10px_24px_rgba(40,122,61,0.25)]"
            >
              <LayoutGrid className="h-5 w-5" />

              View All Equipment

              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>

            <p className="text-center text-xs text-[#788578]">
              Explore more machinery in the marketplace.
            </p>
          </div>
        </>
      )}
    </section>
  );
}