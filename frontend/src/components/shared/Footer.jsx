import { memo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Heart,
  Mail,
  Phone,
  Sprout,
  Tractor,
} from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';

const FOOTER_LINKS = [
  {
    title: 'Quick Links',
    links: [
      { label: 'Home', to: '/' },
      { label: 'Marketplace', to: '/marketplace' },
      { label: 'About Us', to: '/about' },
      { label: 'Contact Us', to: '/contact' },
    ],
  },
  {
    title: 'For Farmers',
    links: [
      { label: 'Browse Equipment', to: '/marketplace' },
      { label: 'Nearby Equipment', to: '/#nearby-equipment' },
      { label: 'Popular Equipment', to: '/#popular-equipment' },
      { label: 'How It Works', to: '/#how-it-works' },
    ],
  },
  {
    title: 'For Rental Owners',
    links: [
      { label: 'Become a Rental Owner', to: '/login?role=OWNER' },
      { label: 'List Equipment', to: '/owner/equipment/new' },
      { label: 'Owner Dashboard', to: '/owner/dashboard' },
    ],
  },
  {
    title: 'Support',
    links: [
      { label: 'FAQs', to: '/#faqs' },
      { label: 'Help Center', to: '/help' },
      { label: 'Contact Support', to: '/contact' },
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Terms & Conditions', to: '/terms' },
    ],
  },
];

const CONTACT_LINKS = [
  {
    label: 'Email',
    value: 'support@dhartiagrirental.in',
    href: 'mailto:support@dhartiagrirental.in',
    icon: Mail,
  },
  {
    label: 'Call',
    value: '+91 98260 00001',
    href: 'tel:+919826000001',
    icon: Phone,
  },
];

const currentYear = new Date().getFullYear();

const FooterColumn = memo(function FooterColumn({ title, links }) {
  return (
    <div>
      <h3 className="text-sm font-bold text-[#1B2C1E]">
        {title}
      </h3>

      <ul className="mt-5 space-y-3">
        {links.map(({ label, to }) => (
          <li key={label}>
            <Link
              to={to}
              className="group inline-flex items-center gap-1 text-sm text-[#687568] transition-colors duration-200 hover:text-[#287A3D]"
            >
              <span>{label}</span>

              <ArrowUpRight
                size={13}
                aria-hidden="true"
                className="-translate-x-1 opacity-0 transition-[transform,opacity] duration-200 group-hover:translate-x-0 group-hover:opacity-100"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
});

export const Footer = memo(function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-[#E1E9DE] bg-[#F8FAF6]">

      {/* Lightweight decorative background */}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-[#E8F2E3] opacity-50 blur-3xl" />

        <div className="absolute -right-20 bottom-0 h-64 w-64 rounded-full bg-[#EDF3E7] opacity-60 blur-3xl" />

        <Sprout
          size={260}
          strokeWidth={0.5}
          className="absolute -bottom-12 right-4 hidden rotate-[-12deg] text-[#287A3D]/[0.035] lg:block"
        />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-6 pt-14 sm:px-6 sm:pt-16 lg:px-8">

        {/* Main footer */}

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">

          {/* Brand section */}

          <div className="col-span-2 max-w-sm space-y-4">
            <Link
              to="/"
              aria-label="Dharti Agri Rental Home"
              className="inline-block"
            >
              <BrandLogo />
            </Link>

            <p className="max-w-xs text-sm leading-7 text-[#687568]">
              Farm Smarter, Rent Better. Connecting Indian farmers
              with trusted agricultural machinery rental owners.
            </p>

            {/* Contact links */}

            <div className="space-y-3 pt-1">
              {CONTACT_LINKS.map(
                ({ label, value, href, icon: Icon }) => (
                  <a
                    key={label}
                    href={href}
                    aria-label={`${label}: ${value}`}
                    className="group flex w-fit items-center gap-3 text-sm text-[#687568] transition-colors duration-200 hover:text-[#287A3D]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E1E9DE] bg-white text-[#287A3D] transition-colors duration-200 group-hover:border-[#287A3D] group-hover:bg-[#287A3D] group-hover:text-white">
                      <Icon size={16} aria-hidden="true" />
                    </span>

                    <span>{value}</span>
                  </a>
                )
              )}
            </div>

            {/* Brand message */}

            <div className="inline-flex items-center gap-2 rounded-full border border-[#DDE9D9] bg-[#EEF5EB] px-3 py-1.5 text-xs font-semibold text-[#287A3D]">
              <Sprout size={15} aria-hidden="true" />

              <span>Growing Together</span>
            </div>
          </div>

          {/* Navigation columns */}

          {FOOTER_LINKS.map((section) => (
            <FooterColumn
              key={section.title}
              title={section.title}
              links={section.links}
            />
          ))}
        </div>

        {/* Feature strip */}

        <div className="mt-12 flex flex-col gap-3 rounded-2xl border border-[#E2EADF] bg-white/70 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF3E7] text-[#287A3D]">
              <Tractor size={21} aria-hidden="true" />
            </div>

            <div>
              <p className="text-sm font-bold text-[#233326]">
                Better Farming Starts Here
              </p>

              <p className="mt-0.5 text-xs text-[#788578]">
                Affordable machinery. Stronger farming communities.
              </p>
            </div>
          </div>

          <Link
            to="/marketplace"
            className="group inline-flex items-center gap-2 text-sm font-bold text-[#287A3D] transition-colors hover:text-[#1F6232]"
          >
            Explore Equipment

            <ArrowUpRight
              size={16}
              aria-hidden="true"
              className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
        </div>

        {/* Copyright */}

        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-[#E1E9DE] pt-6 text-center text-xs text-[#788578] sm:flex-row sm:text-left">

          <p>
            © {currentYear} Dharti Agri Rental. All rights reserved.
          </p>

          <p className="flex items-center gap-1.5">
            Made with
            <Heart
              size={14}
              aria-hidden="true"
              className="fill-[#287A3D] text-[#287A3D]"
            />
            for Indian farmers
          </p>
        </div>
      </div>

      {/* Bottom accent */}

      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-[#287A3D] via-[#A8C98C] to-[#287A3D]"
      />
    </footer>
  );
});