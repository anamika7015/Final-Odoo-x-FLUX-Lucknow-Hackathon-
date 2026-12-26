import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function EquipmentCarousel({ label, children, autoAdvance = false }) {
  const trackRef = useRef(null);
  const userInteractedRef = useRef(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!autoAdvance || paused || userInteractedRef.current) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const timer = window.setInterval(() => {
      const track = trackRef.current;
      const firstCard = track?.firstElementChild;
      if (!track || !firstCard) return;
      const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 0;
      const nextPosition = track.scrollLeft + firstCard.getBoundingClientRect().width + gap;
      const atEnd = nextPosition + track.clientWidth >= track.scrollWidth - 8;
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      track.scrollTo({ left: atEnd ? 0 : nextPosition, behavior });
    }, 5000);

    return () => window.clearInterval(timer);
  }, [autoAdvance, paused]);

  const scroll = (direction) => {
    const track = trackRef.current;
    const firstCard = track?.firstElementChild;
    if (!track || !firstCard) return;
    pauseForInteraction();
    const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 0;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    track.scrollBy({
      left: direction * (firstCard.getBoundingClientRect().width + gap),
      behavior,
    });
  };

  const pauseForInteraction = () => {
    userInteractedRef.current = true;
    setPaused(true);
  };

  return (
    <div className="relative">
      <div className="mb-3 hidden justify-end gap-2 sm:flex">
        <button
          type="button"
          onClick={() => scroll(-1)}
          aria-label={`Scroll ${label} left`}
          className="rounded-full border border-[#E3E9E1] bg-white p-2 text-[#17221A] transition hover:border-[#287A3D] hover:text-[#287A3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => scroll(1)}
          aria-label={`Scroll ${label} right`}
          className="rounded-full border border-[#E3E9E1] bg-white p-2 text-[#17221A] transition hover:border-[#287A3D] hover:text-[#287A3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div
        ref={trackRef}
        role="region"
        aria-label={label}
        tabIndex={0}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => {
          if (!userInteractedRef.current) setPaused(false);
        }}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget) && !userInteractedRef.current) {
            setPaused(false);
          }
        }}
        onTouchStart={pauseForInteraction}
        onPointerDown={(event) => {
          if (event.pointerType === 'touch') pauseForInteraction();
        }}
        className="home-carousel flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D]/50"
      >
        {children}
      </div>
    </div>
  );
}
