import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Menu, X, LayoutDashboard } from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { cn, getDashboardPath } from '@/lib/utils';

const NAV_LINKS = [
  { to: '/marketplace', label: 'Marketplace' },
  { to: '/#categories', label: 'Equipment Categories', isAnchor: true },
  { to: '/#how-it-works', label: 'How It Works', isAnchor: true },
  { to: '/#about', label: 'About', isAnchor: true },
];

export function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const { user } = useSelector((state) => state.auth);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E3E9E1] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="shrink-0">
          <BrandLogo />
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          {NAV_LINKS.map((link) =>
            link.isAnchor ? (
              <a
                key={link.label}
                href={link.to}
                className="text-sm font-medium text-[#647067] transition hover:text-[#287A3D]"
              >
                {link.label}
              </a>
            ) : (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  cn(
                    'text-sm font-medium transition hover:text-[#287A3D]',
                    isActive ? 'text-[#287A3D] font-semibold' : 'text-[#647067]'
                  )
                }
              >
                {link.label}
              </NavLink>
            )
          )}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          {user ? (
            <Link to={getDashboardPath(user.role)} className="btn-primary">
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn-secondary">
                Login
              </Link>
              <Link to="/login?role=OWNER" className="btn-primary">
                List Your Equipment
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="md:hidden rounded-lg p-2 text-[#17221A] hover:bg-[#F8FAF6]"
          aria-label="Toggle navigation menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-[#E3E9E1] bg-white px-4 py-4 space-y-3">
          {NAV_LINKS.map((link) =>
            link.isAnchor ? (
              <a
                key={link.label}
                href={link.to}
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-[#17221A] hover:bg-[#F8FAF6]"
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-[#17221A] hover:bg-[#F8FAF6]"
              >
                {link.label}
              </Link>
            )
          )}
          <div className="pt-2 border-t border-[#E3E9E1] flex flex-col gap-2">
            {user ? (
              <Link to={getDashboardPath(user.role)} onClick={() => setOpen(false)} className="btn-primary w-full">
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" onClick={() => setOpen(false)} className="btn-secondary w-full">
                  Login
                </Link>
                <Link to="/login?role=OWNER" onClick={() => setOpen(false)} className="btn-primary w-full">
                  Become a Rental Partner
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
