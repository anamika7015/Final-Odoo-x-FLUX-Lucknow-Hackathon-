import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  ArrowRight,
  ChevronDown,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  Mic,
  MicOff,
  Search,
  Sprout,
  Tractor,
  X,
} from 'lucide-react';
import gsap from 'gsap';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { api } from '@/services/api';
import { cn, getDashboardPath } from '@/lib/utils';

const NAV_LINKS = [
  {
    to: '/marketplace',
    label: 'Marketplace',
  },
];

const PAGE_RESULTS = [
  {
    title: 'Equipment Marketplace',
    detail: 'Browse available farm equipment',
    to: '/marketplace',
    terms: 'marketplace equipment browse rent',
  },
  {
    title: 'Equipment Categories',
    detail: 'Explore machinery by category',
    to: '/#categories',
    terms: 'category categories machinery tools',
  },
  {
    title: 'How It Works',
    detail: 'Learn how rentals work',
    to: '/#how-it-works',
    terms: 'how booking process steps',
  },
  {
    title: 'About Dharti',
    detail: 'Learn about the platform',
    to: '/#about',
    terms: 'about dharti platform',
  },
];

function NavbarSearch({ onNavigate }) {
  const navigate = useNavigate();
  const listId = useId();

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);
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
      `${item.title} ${item.detail} ${item.terms}`
        .toLowerCase()
        .includes(normalized)
    );
  }, [query]);

  useEffect(() => {
    const term = query.trim();

    if (term.length < 2) {
      setEquipment([]);
      setLoading(false);
      setSearchError('');
      return;
    }

    let cancelled = false;

    setLoading(true);
    setSearchError('');

    const timer = window.setTimeout(async () => {
      try {
        const response = await api.get('/equipment', {
          params: {
            search: term,
            limit: 5,
          },
        });

        if (!cancelled) {
          setEquipment(response.data?.data || []);
        }
      } catch {
        if (!cancelled) {
          setEquipment([]);
          setSearchError(
            'Equipment results are temporarily unavailable.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (!wrapperRef.current?.contains(event.target)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener('pointerdown', handleOutsideClick);

    return () => {
      document.removeEventListener(
        'pointerdown',
        handleOutsideClick
      );
    };
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (
      !open ||
      !dropdownRef.current ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    gsap.fromTo(
      dropdownRef.current,
      {
        opacity: 0,
        y: -8,
        scale: 0.98,
      },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.25,
        ease: 'power3.out',
      }
    );

    return () => {
      gsap.killTweensOf(dropdownRef.current);
    };
  }, [open]);

  const results = useMemo(() => {
    return [
      ...pages.map((item) => ({
        ...item,
        kind: 'page',
      })),

      ...equipment.map((item) => ({
        title: item.name,
        detail:
          [
            item.brand,
            item.location?.district,
            item.categoryId?.name,
          ]
            .filter(Boolean)
            .join(' · ') || 'Available equipment',

        to: `/equipment/${item._id}`,
        kind: 'equipment',
        image: item.images?.[0]?.url || item.images?.[0],
      })),
    ].slice(0, 7);
  }, [equipment, pages]);

  const resetSearch = () => {
    setQuery('');
    setEquipment([]);
    setOpen(false);
    setActiveIndex(-1);
    setVoiceMessage('');
  };

  const goToSearch = () => {
    const params = new URLSearchParams();

    if (query.trim()) {
      params.set('search', query.trim());
    }

    navigate(
      `/marketplace${params.toString() ? `?${params.toString()}` : ''}`
    );

    resetSearch();
    onNavigate?.();
  };

  const chooseResult = (result) => {
    navigate(result.to);
    resetSearch();
    onNavigate?.();
  };

  const startVoiceSearch = () => {
    setVoiceMessage('');
    setOpen(true);

    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceMessage(
        'Voice search is not supported in this browser.'
      );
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
      const message =
        event.error === 'not-allowed' ||
          event.error === 'service-not-allowed'
          ? 'Microphone access was denied.'
          : event.error === 'no-speech'
            ? 'No speech detected. Try again.'
            : 'Voice search could not start.';

      setVoiceMessage(message);
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
    };

    try {
      recognition.start();
    } catch {
      setListening(false);
      setVoiceMessage('Voice search could not start.');
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
    }

    if (event.key === 'ArrowDown' && results.length) {
      event.preventDefault();

      setOpen(true);

      setActiveIndex(
        (current) => (current + 1) % results.length
      );
    }

    if (event.key === 'ArrowUp' && results.length) {
      event.preventDefault();

      setOpen(true);

      setActiveIndex((current) =>
        current <= 0 ? results.length - 1 : current - 1
      );
    }

    if (event.key === 'Enter') {
      event.preventDefault();

      if (
        open &&
        activeIndex >= 0 &&
        results[activeIndex]
      ) {
        chooseResult(results[activeIndex]);
      } else {
        goToSearch();
      }
    }
  };

  const showDropdown =
    open &&
    (query.trim().length >= 2 || voiceMessage || listening);

  return (
    <div
      ref={wrapperRef}
      className="relative w-full md:max-w-[27rem]"
    >
      {/* Search Bar */}

      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          goToSearch();
        }}
        className={cn(
          'group flex h-11 items-center gap-1 rounded-xl border bg-[#F7F9F5] px-2 transition-all duration-300',
          'hover:border-[#287A3D]/40 hover:bg-white',
          'focus-within:border-[#287A3D] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#287A3D]/10',
          listening
            ? 'border-[#287A3D] bg-white ring-4 ring-[#287A3D]/10'
            : 'border-[#E2E9DF]'
        )}
      >
        <button
          type="submit"
          aria-label="Search"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#287A3D] transition hover:bg-[#E8F2E5]"
        >
          <Search className="h-[19px] w-[19px]" />
        </button>

        <input
          ref={inputRef}
          type="text"
          value={query}
          role="combobox"
          aria-autocomplete="list"
          aria-label="Search equipment and pages"
          aria-controls={listId}
          aria-expanded={showDropdown}
          aria-activedescendant={
            activeIndex >= 0
              ? `${listId}-option-${activeIndex}`
              : undefined
          }
          placeholder="Find tractors, harvesters..."
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
            setVoiceMessage('');
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          className="min-w-0 flex-1 bg-transparent px-1 text-sm font-medium text-[#17251A] outline-none placeholder:text-[#89948A]"
        />

        {loading && (
          <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-[#287A3D]" />
        )}

        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              setOpen(true);
              setActiveIndex(-1);
              setVoiceMessage('');
              inputRef.current?.focus();
            }}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#788578] transition hover:bg-[#E8EEE5] hover:text-[#17251A]"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="mx-1 hidden h-5 w-px bg-[#DEE6DA] sm:block" />

        <button
          type="button"
          onClick={
            listening
              ? () => recognitionRef.current?.stop()
              : startVoiceSearch
          }
          aria-label={
            listening
              ? 'Stop voice search'
              : 'Start voice search'
          }
          aria-pressed={listening}
          className={cn(
            'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all duration-300',
            listening
              ? 'bg-[#287A3D] text-white'
              : 'text-[#657565] hover:bg-[#E8F2E5] hover:text-[#287A3D]'
          )}
        >
          {listening && (
            <span className="absolute inset-0 animate-ping rounded-lg bg-[#287A3D]/30" />
          )}

          {listening ? (
            <MicOff className="relative h-[17px] w-[17px]" />
          ) : (
            <Mic className="relative h-[17px] w-[17px]" />
          )}
        </button>
      </form>

      {/* Search Suggestions */}

      {showDropdown && (
        <div
          ref={dropdownRef}
          className="absolute left-0 right-0 top-[calc(100%+10px)] z-50 overflow-hidden rounded-2xl border border-[#E3EAE0] bg-white p-1.5 shadow-[0_16px_50px_rgba(30,65,35,0.16)]"
        >
          {listening && (
            <div className="flex items-center gap-2 rounded-xl bg-[#EFF7EC] px-3 py-3 text-sm font-medium text-[#287A3D]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#287A3D]" />
              Listening... Speak now
            </div>
          )}

          {voiceMessage && (
            <p className="px-3 py-2 text-xs text-[#697669]">
              {voiceMessage}
            </p>
          )}

          {results.length > 0 && (
            <>
              <div className="flex items-center justify-between px-3 py-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#899489]">
                  Search Results
                </p>

                <span className="text-[11px] text-[#899489]">
                  {results.length} found
                </span>
              </div>

              <ul
                id={listId}
                role="listbox"
                aria-label="Search results"
                className="max-h-72 space-y-0.5 overflow-y-auto"
              >
                {results.map((result, index) => (
                  <li
                    key={`${result.kind}-${result.to}`}
                    id={`${listId}-option-${index}`}
                    role="option"
                    aria-selected={activeIndex === index}
                  >
                    <button
                      type="button"
                      onMouseEnter={() =>
                        setActiveIndex(index)
                      }
                      onClick={() =>
                        chooseResult(result)
                      }
                      className={cn(
                        'group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition',
                        activeIndex === index
                          ? 'bg-[#EDF5EA]'
                          : 'hover:bg-[#F4F8F2]'
                      )}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#EAF3E7] text-[#287A3D]">
                        {typeof result.image === 'string' ? (
                          <img
                            src={result.image}
                            alt=""
                            className="h-full w-full object-contain p-1"
                          />
                        ) : result.kind === 'equipment' ? (
                          <Tractor className="h-5 w-5" />
                        ) : (
                          <Search className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#233326]">
                          {result.title}
                        </p>

                        <p className="mt-0.5 truncate text-xs text-[#758175]">
                          {result.detail}
                        </p>
                      </div>

                      <ArrowRight className="h-4 w-4 shrink-0 text-[#287A3D] opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          {!loading &&
            query.trim().length >= 2 &&
            results.length === 0 &&
            !voiceMessage && (
              <div className="flex flex-col items-center gap-2 px-4 py-7 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF5EC]">
                  <Search className="h-5 w-5 text-[#287A3D]" />
                </div>

                <p className="text-sm font-semibold text-[#233326]">
                  No results found
                </p>

                <p className="text-xs text-[#788578]">
                  {searchError ||
                    'Try searching for another equipment.'}
                </p>
              </div>
            )}

          {query.trim().length >= 2 && (
            <button
              type="button"
              onClick={goToSearch}
              className="mt-1 flex w-full items-center justify-between gap-2 rounded-xl border-t border-[#E8EEE5] px-3 py-3 text-left text-xs font-bold text-[#287A3D] transition hover:bg-[#F0F6ED]"
            >
              <span className="truncate">
                Search all equipment for “{query.trim()}”
              </span>

              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function PublicNavbar() {
  const [open, setOpen] = useState(false);

  const headerRef = useRef(null);
  const mobileMenuRef = useRef(null);

  const { user } = useSelector((state) => state.auth);

  const closeMenu = () => {
    setOpen(false);
  };

  useEffect(() => {
    if (
      !headerRef.current ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const context = gsap.context(() => {
      gsap.fromTo(
        '.navbar-item',
        {
          opacity: 0,
          y: -8,
        },
        {
          opacity: 1,
          y: 0,
          duration: 0.45,
          stagger: 0.06,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );
    }, headerRef);

    return () => context.revert();
  }, []);

  useEffect(() => {
    if (
      !open ||
      !mobileMenuRef.current ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const context = gsap.context(() => {
      gsap.fromTo(
        '.mobile-nav-item',
        {
          opacity: 0,
          y: 12,
        },
        {
          opacity: 1,
          y: 0,
          duration: 0.3,
          stagger: 0.05,
          ease: 'power3.out',
        }
      );
    }, mobileMenuRef);

    return () => context.revert();
  }, [open]);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener(
        'keydown',
        handleEscape
      );
    };
  }, []);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 w-full border-b border-[#E3EAE0] bg-white/90 backdrop-blur-xl"
    >
      {/* Main Navbar */}

      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-4 px-4 sm:h-[76px] sm:px-6 lg:gap-6 lg:px-8">

        {/* Brand Logo */}

        <Link
          to="/"
          onClick={closeMenu}
          aria-label="Dharti Agri Rental Home"
          className="navbar-item group flex shrink-0 items-center transition duration-300 hover:scale-[1.03]"
        >
          <BrandLogo />
        </Link>

        {/* Desktop Search */}

        <div className="navbar-item hidden min-w-0 flex-1 justify-center md:flex">
          <NavbarSearch />
        </div>

        {/* Desktop Navigation */}

        <nav
          aria-label="Main navigation"
          className="navbar-item hidden items-center gap-5 lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                cn(
                  'group relative whitespace-nowrap py-2 text-sm font-semibold transition-colors',
                  isActive
                    ? 'text-[#287A3D]'
                    : 'text-[#657365] hover:text-[#287A3D]'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {link.label}

                  <span
                    className={cn(
                      'absolute -bottom-0.5 left-0 h-[2px] rounded-full bg-[#287A3D] transition-all duration-300',
                      isActive
                        ? 'w-full'
                        : 'w-0 group-hover:w-full'
                    )}
                  />
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Desktop Authentication */}

        <div className="navbar-item hidden shrink-0 items-center gap-3 lg:flex">
          {user ? (
            <Link
              to={getDashboardPath(user.role)}
              className="group inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#287A3D] px-5 text-sm font-bold text-white shadow-[0_5px_15px_rgba(40,122,61,0.20)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#1F6232] hover:shadow-[0_8px_20px_rgba(40,122,61,0.30)]"
            >
              <LayoutDashboard className="h-[17px] w-[17px]" />
              Dashboard
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-[#DFE8DC] bg-white px-5 text-sm font-bold text-[#344637] transition-all duration-300 hover:border-[#287A3D] hover:bg-[#F1F7EF] hover:text-[#287A3D]"
              >
                Login
              </Link>

              <Link
                to="/login?role=OWNER"
                className="group inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#287A3D] px-4 text-sm font-bold text-white shadow-[0_5px_15px_rgba(40,122,61,0.20)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#1F6232] hover:shadow-[0_8px_20px_rgba(40,122,61,0.30)]"
              >
                <Sprout className="h-[17px] w-[17px] transition-transform group-hover:rotate-12" />

                <span className="whitespace-nowrap">
                  Become a Rental Partner
                </span>

                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}

        <div className="navbar-item shrink-0">
          <LanguageSwitcher compact />
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={
            open
              ? 'Close navigation menu'
              : 'Open navigation menu'
          }
          aria-expanded={open}
          className={cn(
            'navbar-item flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-all duration-300 lg:hidden',
            open
              ? 'border-[#287A3D] bg-[#287A3D] text-white'
              : 'border-[#E1E9DE] bg-[#F5F8F3] text-[#233326] hover:bg-[#EAF3E7]'
          )}
        >
          {open ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Mobile Navigation */}

      {open && (
        <div
          ref={mobileMenuRef}
          className="absolute left-0 right-0 top-full z-50 max-h-[calc(100dvh-76px)] overflow-y-auto border-t border-[#E3EAE0] bg-white/95 px-4 pb-6 pt-4 shadow-[0_20px_40px_rgba(30,60,35,0.12)] backdrop-blur-xl lg:hidden"
        >
          <div className="mx-auto max-w-xl space-y-4">

            <div className="mobile-nav-item flex items-center justify-between rounded-xl bg-[#F7F9F6] px-3 py-2">
              <span className="text-xs font-semibold text-[#667466]">भाषा / Language</span>
              <LanguageSwitcher />
            </div>

            {/* Mobile Search */}

            <div className="mobile-nav-item md:hidden">
              <NavbarSearch onNavigate={closeMenu} />
            </div>

            {/* Mobile Navigation Links */}

            <nav
              aria-label="Mobile navigation"
              className="mobile-nav-item space-y-1"
            >
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold transition',
                      isActive
                        ? 'bg-[#EAF3E7] text-[#287A3D]'
                        : 'text-[#344637] hover:bg-[#F3F7F1] hover:text-[#287A3D]'
                    )
                  }
                >
                  {link.label}

                  <ArrowRight className="h-4 w-4 text-[#287A3D] opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100" />
                </NavLink>
              ))}
            </nav>

            {/* Mobile Action Buttons */}

            <div className="mobile-nav-item flex flex-col gap-2 border-t border-[#E3EAE0] pt-4">
              {user ? (
                <Link
                  to={getDashboardPath(user.role)}
                  onClick={closeMenu}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#287A3D] text-sm font-bold text-white transition hover:bg-[#1F6232]"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={closeMenu}
                    className="flex h-12 w-full items-center justify-center rounded-xl border border-[#DFE8DC] bg-white text-sm font-bold text-[#344637] transition hover:bg-[#F2F7F0]"
                  >
                    Login
                  </Link>

                  <Link
                    to="/register?role=OWNER"
                    onClick={closeMenu}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#287A3D] text-sm font-bold text-white shadow-[0_5px_15px_rgba(40,122,61,0.20)] transition hover:bg-[#1F6232]"
                  >
                    <Sprout className="h-5 w-5" />
                    Become a Rental Partner
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>

            {/* Mobile Brand Footer */}

            <div className="mobile-nav-item flex items-center justify-center gap-2 pt-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#287A3D]" />

              <p className="text-xs font-medium text-[#879387]">
                Empowering farmers with smarter rentals
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Accent Line */}

      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#8DBB72]/50 to-transparent" />
    </header>
  );
}
