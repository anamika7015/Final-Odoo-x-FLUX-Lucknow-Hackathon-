import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Languages } from 'lucide-react';
import { useLanguage } from '@/i18n/language';

export function LanguageSwitcher({ compact = false }) {
  const { language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [open]);

  const choose = (next) => {
    setLanguage(next);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={language === 'hi' ? 'भाषा बदलें' : 'Change language'}
        title={language === 'hi' ? 'भाषा बदलें' : 'Change language'}
        className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#DFE8DC] bg-white px-3 text-sm font-semibold text-[#36513A] transition hover:border-[#A8C99E] hover:bg-[#F4F8F1] focus:outline-none focus:ring-2 focus:ring-[#287A3D]/20 ${compact ? 'w-10 px-0' : ''}`}
      >
        <Languages className="h-4 w-4 text-[#287A3D]" />
        {!compact && <span>{language === 'hi' ? 'हिन्दी' : 'English'}</span>}
        {!compact && <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />}
      </button>
      {open && (
        <div role="listbox" aria-label="Select language" className="absolute right-0 z-[70] mt-2 w-44 overflow-hidden rounded-xl border border-[#E1E9DE] bg-white p-1.5 shadow-[0_16px_40px_rgba(24,50,28,.16)]">
          <p className="px-2.5 pb-1.5 pt-1 text-[10px] font-bold uppercase tracking-[.12em] text-[#829082]">भाषा / Language</p>
          {[['en', 'English', 'English'], ['hi', 'हिन्दी', 'Hindi']].map(([value, label, accessible]) => (
            <button
              type="button"
              role="option"
              aria-selected={language === value}
              key={value}
              onClick={() => choose(value)}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition ${language === value ? 'bg-[#EFF6EC] font-bold text-[#287A3D]' : 'text-[#344637] hover:bg-[#F7F9F6]'}`}
            >
              <span>{label}</span>
              <span className="sr-only">{accessible}</span>
              {language === value && <Check className="h-4 w-4" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
