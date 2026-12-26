import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ChevronRight } from 'lucide-react';
import { api } from '@/services/api';
import { EquipmentCard } from '@/components/marketplace/EquipmentCard';
import { LoadingSkeleton } from '@/components/shared/Feedback';

const seasons = {
  rabi: { name: 'Rabi Season', label: 'Winter', months: [10, 11, 0, 1, 2], description: 'Prepare for wheat, mustard, and other winter crop operations.', categories: ['Seed Drill', 'Rotavator', 'Tractor', 'Sprayer'], icon: 'W' },
  kharif: { name: 'Kharif Season', label: 'Monsoon', months: [5, 6, 7, 8, 9], description: 'Support sowing, puddling, irrigation, and monsoon crop harvesting.', categories: ['Paddy Transplanter', 'Harvester', 'Cultivator', 'Water Pump'], icon: 'M' },
  zaid: { name: 'Zaid Season', label: 'Summer', months: [3, 4], description: 'Find irrigation and fast field-preparation equipment for the summer crop cycle.', categories: ['Irrigation Pump', 'Sprayer', 'Tractor', 'Cultivator'], icon: 'S' },
};

function detectSeason(month, region) {
  if (region === 'south') {
    if (month >= 5 && month <= 11) return seasons.kharif;
    if (month === 0 || month === 1 || month === 2 || month === 9) return seasons.rabi;
    return seasons.zaid;
  }
  if (region === 'east') {
    if (month >= 5 && month <= 10) return seasons.kharif;
    if (month >= 11 || month <= 2) return seasons.rabi;
    return seasons.zaid;
  }
  if (month >= 5 && month <= 9) return seasons.kharif;
  if (month >= 10 || month <= 2) return seasons.rabi;
  return seasons.zaid;
}

export function SeasonalEquipment() {
  const [region, setRegion] = useState(() => localStorage.getItem('dharti-season-region') || 'north');
  const season = useMemo(() => detectSeason(new Date().getMonth(), region), [region]);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });
  const matchedCategories = season.categories
    .map((name) => categories.find((category) => category.name.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(category.name.toLowerCase())))
    .filter(Boolean);

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['seasonal-equipment', matchedCategories.map((category) => category.slug).join(',')],
    enabled: matchedCategories.length > 0,
    queryFn: async () => {
      const results = await Promise.all(matchedCategories.slice(0, 4).map((category) => api.get('/equipment', { params: { category: category.slug, limit: 3 } })));
      const unique = new Map();
      results.forEach((response) => (response.data?.data || []).forEach((item) => unique.set(item._id, item)));
      return [...unique.values()].slice(0, 12);
    },
  });

  return (
    <section className="border-y border-[#E3E9E1] bg-[#F8FAF6]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF5E8] px-3 py-1 text-xs font-semibold text-[#287A3D]"><CalendarDays className="h-3.5 w-3.5" />{season.name} · {season.label}</span>
            <h2 className="mt-3 text-2xl font-bold text-[#17221A]">Seasonal Farming Essentials</h2>
            <p className="mt-1 text-sm text-[#647067]">{season.description}</p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-[#647067]" htmlFor="season-region">Region</label>
            <select
              id="season-region"
              value={region}
              onChange={(event) => {
                setRegion(event.target.value);
                localStorage.setItem('dharti-season-region', event.target.value);
              }}
              className="input-field w-auto py-2 text-xs"
            >
              <option value="north">North / Central</option>
              <option value="west">West</option>
              <option value="south">South</option>
              <option value="east">East</option>
            </select>
            <Link to="/marketplace" className="btn-secondary text-xs">View All <ChevronRight className="h-4 w-4" /></Link>
          </div>
        </div>

        {matchedCategories.length > 0 && (
          <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
            {matchedCategories.map((category) => (
              <Link key={category._id} to={`/marketplace?category=${category.slug}`} className="shrink-0 rounded-lg border border-[#DDE5DA] bg-white px-3 py-2 text-xs font-semibold text-[#287A3D] hover:border-[#287A3D]">
                {category.name}
              </Link>
            ))}
          </div>
        )}

        {isLoading ? <LoadingSkeleton rows={3} /> : products.length ? (
          <div className="grid snap-x grid-cols-[repeat(12,minmax(280px,1fr))] gap-4 overflow-x-auto pb-3 sm:grid-cols-[repeat(12,minmax(310px,1fr))]">
            {products.map((item) => <div key={item._id} className="snap-start"><EquipmentCard item={item} /></div>)}
          </div>
        ) : (
          <p className="rounded-lg border border-[#E3E9E1] bg-white p-6 text-sm text-[#647067]">Seasonal category listings are not available yet.</p>
        )}
      </div>
    </section>
  );
}
