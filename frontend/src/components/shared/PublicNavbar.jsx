import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  LayoutDashboard,
  LoaderCircle,
  Menu,
  Mic,
  MicOff,
  Search,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { api } from '@/services/api';
import { cn, getDashboardPath } from '@/lib/utils';

const NAV_LINKS = [
  { to: '/marketplace', label: 'Marketplace' },
  // { to: '/#categories', label: 'Equipment Categories', isAnchor: true },
  // { to: '/#how-it-works', label: 'How It Works', isAnchor: true },
  // { to: '/#about', label: 'About', isAnchor: true },
];

const PAGE_RESULTS = [
  { title: 'Equipment Marketplace', detail: 'Browse available farm equipment', to: '/marketplace', terms: 'marketplace equipment browse rent' },
  { title: 'Equipment Categories', detail: 'Explore machinery by category', to: '/#categories', terms: 'category categories machinery tools' },
  { title: 'How It Works', detail: 'Learn how rentals work', to: '/#how-it-works', terms: 'how booking process steps' },
  { title: 'About Dharti', detail: 'Learn about the platform', to: '/#about', terms: 'about dharti platform' },
];

function NavbarSearch({ onNavigate }) {
  const navigate = useNavigate();
  const listId = useId();
  const wrapperRef = useRef(null);
  const recognitionRef = useRef(null);
  const [query, setQuery] = useState('');
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const pages = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (normalized.length < 2) return [];
    return PAGE_RESULTS.filter((item) =>
      `${item.title} ${item.detail} ${item.terms}`.toLowerCase().includes(normalized)
    );
  }, [query]);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setEquipment([]);
      setLoading(false);
      setSearchError('');
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setSearchError('');
    const timer = window.setTimeout(async () => {
      try {
        const response = await api.get('/equipment', { params: { search: term, limit: 5 } });
        if (!cancelled) setEquipment(response.data?.data || []);
      } catch {
        if (!cancelled) {
          setEquipment([]);
          setSearchError('Equipment results are temporarily unavailable.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    const onPointerDown = (event) => {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  useEffect(() => () => recognitionRef.current?.abort(), []);

  const results = useMemo(() => [
    ...pages.map((item) => ({ ...item, kind: 'page' })),
    ...equipment.map((item) => ({
      title: item.name,
      detail: [item.brand, item.location?.district, item.categoryId?.name].filter(Boolean).join(' · ') || 'Available equipment',
      to: `/equipment/${item._id}`,
      kind: 'equipment',
    })),
  ].slice(0, 7), [equipment, pages]);

  const goToSearch = () => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('search', query.trim());
    navigate(`/marketplace${params.size ? `?${params}` : ''}`);
    setOpen(false);
    onNavigate?.();
  };

  const chooseResult = (result) => {
    navigate(result.to);
    setOpen(false);
    onNavigate?.();
  };

  const startVoiceSearch = () => {
    setVoiceMessage('');
    setOpen(true);
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceMessage('Voice search is not supported in this browser.');
      setOpen(true);
      return;
    }

    recognitionRef.current?.abort();
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = navigator.language || 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onstart = () => {
      setListening(true);
      setOpen(true);
    };
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || '')
        .join(' ')
        .trim();
      setQuery(transcript);
      setActiveIndex(-1);
    };
    recognition.onerror = (event) => {
      const message = event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'Microphone access was denied. Allow microphone access in your browser settings.'
        : event.error === 'no-speech'
          ? 'No speech was detected. Try again.'
          : 'Voice search could not start. Please try again.';
      setVoiceMessage(message);
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    try {
      recognition.start();
    } catch {
      setListening(false);
      setVoiceMessage('Voice search could not start. Please try again.');
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    } else if (event.key === 'ArrowDown' && results.length) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => (current + 1) % results.length);
    } else if (event.key === 'ArrowUp' && results.length) {
      event.preventDefault();
      setActiveIndex((current) => (current <= 0 ? results.length - 1 : current - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (open && activeIndex >= 0 && results[activeIndex]) chooseResult(results[activeIndex]);
      else goToSearch();
    }
  };

  return (
    <div ref={wrapperRef} className="relative w-full md:max-w-[25rem] lg:max-w-[30rem]">
      <form
        role="search"
        onSubmit={(event) => { event.preventDefault(); goToSearch(); }}
        className={cn(
          'flex h-10 items-center gap-1 rounded-xl border bg-white px-2 shadow-sm transition focus-within:border-[#287A3D] focus-within:ring-2 focus-within:ring-[#287A3D]/10',
          listening ? 'border-[#287A3D] ring-2 ring-[#287A3D]/15' : 'border-[#E3E9E1]'
        )}
      >
        <button type="submit" aria-label="Search" className="rounded-md p-1.5 text-[#647067] transition hover:bg-[#F8FAF6] hover:text-[#287A3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D]">
          <Search className="h-4 w-4" />
        </button>
        <input
          type="text"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setActiveIndex(-1); setVoiceMessage(''); }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search equipment or pages"
          aria-label="Search equipment and pages"
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={open}
          aria-activedescendant={activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined}
          className="min-w-0 flex-1 bg-transparent px-1 text-sm text-[#17221A] outline-none placeholder:text-[#879188]"
        />
        {query && (
          <button type="button" onClick={() => { setQuery(''); setOpen(true); setActiveIndex(-1); }} aria-label="Clear search" className="rounded-md p-1.5 text-[#647067] hover:bg-[#F8FAF6] hover:text-[#17221A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D]">
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={listening ? () => recognitionRef.current?.stop() : startVoiceSearch}
          aria-label={listening ? 'Stop voice search' : 'Start voice search'}
          aria-pressed={listening}
          className={cn('relative rounded-md p-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D]', listening ? 'text-[#287A3D]' : 'text-[#647067] hover:bg-[#F8FAF6] hover:text-[#287A3D]')}
        >
          {listening && <span className="absolute inset-0 animate-ping rounded-md bg-[#287A3D]/15" aria-hidden="true" />}
          {listening ? <MicOff className="relative h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
      </form>

      {(open && (query.trim().length >= 2 || voiceMessage || listening)) && (
        <div className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-50 overflow-hidden rounded-xl border border-[#E3E9E1] bg-white shadow-[0_12px_36px_rgba(23,34,26,0.14)]" role="region" aria-label="Search suggestions">
          {listening && <p className="border-b border-[#E3E9E1] px-3.5 py-2 text-xs font-medium text-[#287A3D]" aria-live="polite">Listening… speak now</p>}
          {voiceMessage && <p className="border-b border-[#E3E9E1] px-3.5 py-2 text-xs text-[#647067]" role="status">{voiceMessage}</p>}
          {loading && <p className="flex items-center gap-2 px-3.5 py-2 text-xs text-[#647067]"><LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Searching equipment…</p>}
          {results.length > 0 && (
            <ul id={listId} role="listbox" aria-label="Search results" className="max-h-72 overflow-y-auto py-1">
              {results.map((result, index) => (
                <li key={`${result.kind}-${result.to}`} id={`${listId}-option-${index}`} role="option" aria-selected={activeIndex === index}>
                  <button type="button" onMouseEnter={() => setActiveIndex(index)} onClick={() => chooseResult(result)} className={cn('flex w-full flex-col px-3.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#287A3D]', activeIndex === index ? 'bg-[#F2F7F0]' : 'hover:bg-[#F8FAF6]')}>
                    <span className="text-sm font-medium text-[#17221A]">{result.title}</span>
                    <span className="mt-0.5 truncate text-xs text-[#647067]">{result.kind === 'equipment' ? 'Equipment · ' : ''}{result.detail}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!loading && query.trim().length >= 2 && results.length === 0 && !voiceMessage && (
            <p className="px-3.5 py-3 text-sm text-[#647067]">{searchError || 'No matching pages or equipment found.'}</p>
          )}
          {query.trim().length >= 2 && (
            <button type="button" onClick={goToSearch} className="w-full border-t border-[#E3E9E1] px-3.5 py-2.5 text-left text-xs font-semibold text-[#287A3D] hover:bg-[#F8FAF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#287A3D]">
              Search all equipment for “{query.trim()}”
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const { user } = useSelector((state) => state.auth);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E3E9E1] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-1 sm:h-16 sm:px-3 lg:gap-5 lg:px-4">
        <Link to="/" className="-translate-x-1 shrink-0" onClick={() => setOpen(false)}>
          <BrandLogo />
        </Link>

        <div className="hidden min-w-0 flex-[1_1_28rem] justify-start md:flex">
          <NavbarSearch />
        </div>

        <nav className="hidden items-center gap-4 xl:flex xl:gap-5">
          {NAV_LINKS.map((link) =>
            link.isAnchor ? (
              <a key={link.label} href={link.to} className="whitespace-nowrap text-sm font-medium text-[#647067] transition hover:text-[#287A3D]">{link.label}</a>
            ) : (
              <NavLink key={link.to} to={link.to} className={({ isActive }) => cn('whitespace-nowrap text-sm font-medium transition hover:text-[#287A3D]', isActive ? 'font-semibold text-[#287A3D]' : 'text-[#647067]')}>{link.label}</NavLink>
            )
          )}
        </nav>

        <div className="hidden shrink-0 items-center gap-3 xl:flex">
          {user ? (
            <Link to={getDashboardPath(user.role)} className="btn-primary"><LayoutDashboard className="h-4 w-4" />Dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn-secondary">Login</Link>
                <Link to="/login?role=OWNER" className="btn-primary">Become a Rental Partner</Link>
            </>
          )}
        </div>

        <button onClick={() => setOpen((value) => !value)} className="rounded-lg p-2 text-[#17221A] hover:bg-[#F8FAF6] xl:hidden" aria-label={open ? 'Close navigation menu' : 'Toggle navigation menu'} aria-expanded={open}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 max-h-[calc(100dvh-3.5rem)] space-y-3 overflow-y-auto border-t border-[#E3E9E1] bg-white px-4 py-4 shadow-lg sm:max-h-[calc(100dvh-4rem)] xl:hidden">
          <div className="md:hidden"><NavbarSearch onNavigate={() => setOpen(false)} /></div>
          <nav aria-label="Mobile navigation" className="space-y-1">
            {NAV_LINKS.map((link) => link.isAnchor ? (
              <a key={link.label} href={link.to} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-[#17221A] hover:bg-[#F8FAF6]">{link.label}</a>
            ) : (
              <Link key={link.to} to={link.to} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-[#17221A] hover:bg-[#F8FAF6]">{link.label}</Link>
            ))}
          </nav>
          <div className="flex flex-col gap-2 border-t border-[#E3E9E1] pt-3">
            {user ? (
              <Link to={getDashboardPath(user.role)} onClick={() => setOpen(false)} className="btn-primary w-full">Go to Dashboard</Link>
            ) : (
              <>
                <Link to="/login" onClick={() => setOpen(false)} className="btn-secondary w-full">Login</Link>
                <Link to="/register?role=OWNER" onClick={() => setOpen(false)} className="btn-primary w-full">Become a Rental Partner</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
