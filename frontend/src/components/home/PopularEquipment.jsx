import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/services/api';
import { EquipmentCard } from '@/components/marketplace/EquipmentCard';
import { EmptyState, LoadingSkeleton } from '@/components/shared/Feedback';

export function PopularEquipment() {
  const scrollerRef = useRef(null);
  const { data = [], isLoading, isError } = useQuery({
    queryKey: ['popular-equipment'],
    queryFn: async () => (await api.get('/equipment/popular')).data.data,
  });
  const scroll = (direction) => scrollerRef.current?.scrollBy({ left: direction * 320, behavior: 'smooth' });

  return (
    <section id="popular-equipment" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#17221A]">Popular Tools &amp; Equipment</h2>
          <p className="mt-1 text-sm text-[#647067]">Explore trusted agricultural equipment ranked by real booking activity.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => scroll(-1)} className="btn-secondary h-10 w-10 p-0" aria-label="Scroll popular equipment left"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" onClick={() => scroll(1)} className="btn-secondary h-10 w-10 p-0" aria-label="Scroll popular equipment right"><ChevronRight className="h-4 w-4" /></button>
          <Link to="/marketplace" className="btn-primary py-2 text-xs">View All</Link>
        </div>
      </div>

      {isLoading ? <LoadingSkeleton rows={3} /> : isError ? (
        <EmptyState title="Popular equipment unavailable" description="Popular listings could not be loaded. Browse the marketplace to see available equipment." />
      ) : data.length === 0 ? (
        <EmptyState title="No popular equipment yet" description="Approved equipment will appear here as rental activity grows." />
      ) : (
        <div ref={scrollerRef} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3">
          {data.map((item) => (
            <div key={item._id} className="w-[280px] shrink-0 snap-start sm:w-[310px]">
              <EquipmentCard item={item} />
              {item.bookingCount > 0 && <p className="mt-1 px-1 text-xs font-medium text-[#287A3D]">{item.bookingCount} rental booking{item.bookingCount === 1 ? '' : 's'}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
