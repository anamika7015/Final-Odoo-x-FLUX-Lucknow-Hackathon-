import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Tractor } from 'lucide-react';
import { api } from '@/services/api';
import { EquipmentCard } from '@/components/marketplace/EquipmentCard';
import { EmptyState, LoadingSkeleton } from '@/components/shared/Feedback';

export function AllToolsSection() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });
  const { data, isLoading, isError } = useQuery({
    queryKey: ['home-equipment', { search: debouncedSearch, category, page }],
    queryFn: async () => (await api.get('/equipment', {
      params: { search: debouncedSearch || undefined, category: category || undefined, page, limit: 12 },
    })).data,
    placeholderData: (previousData) => previousData,
  });
  const equipment = data?.data || [];
  const pagination = data?.pagination;

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" aria-labelledby="all-tools-title">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#287A3D]">Explore equipment</p>
          <h2 id="all-tools-title" className="mt-1 text-2xl font-bold text-[#17221A] sm:text-3xl">All Tools &amp; Equipment</h2>
          <p className="mt-1 text-sm text-[#647067]">Browse currently active rental listings and find the right tool for your farm.</p>
        </div>
        <Link to="/marketplace" className="text-sm font-semibold text-[#287A3D] hover:underline">Open marketplace</Link>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_240px]">
        <label className="relative">
          <span className="sr-only">Search equipment</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647067]" />
          <input
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            placeholder="Search equipment"
            className="input-field pl-9"
          />
        </label>
        <label>
          <span className="sr-only">Filter by category</span>
          <select className="input-field" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}>
            <option value="">All categories</option>
            {categories.map((item) => <option key={item._id} value={item.slug}>{item.name}</option>)}
          </select>
        </label>
      </div>

      {isError ? (
        <p role="alert" className="card p-5 text-sm text-red-700">Could not load the equipment catalog. Please try again later.</p>
      ) : isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : equipment.length === 0 ? (
        <EmptyState icon={Tractor} title="No equipment found" description="Try another search or category, or check back as new listings are added." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {equipment.map((item) => <EquipmentCard key={item._id} item={item} />)}
          </div>
          {pagination?.totalPages > 1 && (
            <div className="mt-5 flex items-center justify-between gap-3">
              <button type="button" className="btn-secondary" disabled={!pagination.hasPrev} onClick={() => setPage((current) => current - 1)}>Previous</button>
              <span className="text-sm text-[#647067]">Page {pagination.page} of {pagination.totalPages}</span>
              <button type="button" className="btn-secondary" disabled={!pagination.hasNext} onClick={() => setPage((current) => current + 1)}>Next</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
