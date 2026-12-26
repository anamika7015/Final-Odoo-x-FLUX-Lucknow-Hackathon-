import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  BarChart3,
  Bell,
  Building2,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Fuel,
  History,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Navigation,
  PlusCircle,
  Settings,
  Store,
  Tag,
  Tractor,
  User,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { api } from '@/services/api';
import { disconnectSocket } from '@/services/socket';
import { clearAuth } from '@/app/store';
import { cn } from '@/lib/utils';

const MENUS = {
  FARMER: [
    { to: '/farmer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/marketplace', label: 'Marketplace', icon: Store },
    { to: '/farmer/bookings', label: 'My Bookings', icon: CalendarCheck },
    { to: '/farmer/tracking', label: 'Equipment Schedule', icon: Navigation },
    { to: '/farmer/fields', label: 'My Fields', icon: MapPin },
    { to: '/farmer/payments', label: 'Payments', icon: CreditCard },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/support', label: 'Support', icon: LifeBuoy },
    { to: '/farmer/profile', label: 'Profile', icon: User },
    { to: '/settings', label: 'Settings', icon: Settings },
  ],
  OWNER: [
    { to: '/owner/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/owner/business-profile', label: 'Business Profile', icon: Building2 },
    { to: '/owner/equipment', label: 'Equipment', icon: Tractor },
    { to: '/owner/equipment/new', label: 'Add Equipment', icon: PlusCircle },
    { to: '/owner/categories', label: 'Categories', icon: Tag },
    { to: '/owner/coupons', label: 'Coupons', icon: Tag },
    { to: '/owner/bookings', label: 'Bookings', icon: CalendarCheck },
    { to: '/owner/operators', label: 'Operators', icon: Users },
    { to: '/owner/tracking', label: 'Equipment Schedule', icon: Navigation },
    { to: '/owner/maintenance', label: 'Maintenance', icon: Wrench },
    { to: '/owner/expenses', label: 'Expenses', icon: Fuel },
    { to: '/owner/earnings', label: 'Earnings', icon: Wallet },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/support', label: 'Support', icon: LifeBuoy },
  ],
  OPERATOR: [
    { to: '/operator/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/operator/jobs', label: 'Assigned Jobs', icon: CalendarCheck },
    { to: '/operator/active-trip', label: 'Active Trip', icon: Navigation },
    { to: '/operator/history', label: 'Job History', icon: History },
    { to: '/operator/fuel', label: 'Fuel Logs', icon: Fuel },
    { to: '/operator/profile', label: 'Profile', icon: User },
    { to: '/notifications', label: 'Notifications', icon: Bell },
  ],
  SUPER_ADMIN: [
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/admin/farmers', label: 'Farmers', icon: Users },
    { to: '/admin/owners', label: 'Rental Owners', icon: Building2 },
    { to: '/admin/operators', label: 'Operators', icon: User },
    { to: '/admin/equipment', label: 'Equipment', icon: Tractor },
    { to: '/admin/categories', label: 'Categories', icon: Tag },
    { to: '/admin/coupons', label: 'Coupons', icon: Tag },
    { to: '/admin/bookings', label: 'Bookings', icon: CalendarCheck },
    { to: '/admin/tracking', label: 'Equipment Schedule', icon: Navigation },
    { to: '/admin/payments', label: 'Payments', icon: CreditCard },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { to: '/support', label: 'Support Tickets', icon: LifeBuoy },
    { to: '/settings', label: 'Settings', icon: Settings },
  ],
};

export function DashboardSidebar({ mobileOpen, onCloseMobile, collapsed, onToggleCollapse }) {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);

  const isExpanded = mobileOpen || !collapsed || hovered || focusWithin;
  const menuItems = MENUS[user?.role] || MENUS.FARMER;

  useEffect(() => {
    localStorage.setItem('dar_sidebar_collapsed', String(collapsed));
  }, [collapsed]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not securely end your session. Check your connection and try again.');
      return;
    }
    disconnectSocket();
    dispatch(clearAuth());
    toast.success('Logged out successfully');
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-[#E3E9E1]">
      <div className="flex h-16 items-center justify-between px-3.5 border-b border-[#E3E9E1] shrink-0">
        <NavLink to="/" className="min-w-0">
          <BrandLogo collapsed={!isExpanded} />
        </NavLink>
        {mobileOpen ? (
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-[#647067] hover:bg-[#F8FAF6]"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          isExpanded && (
            <button
              onClick={onToggleCollapse}
              className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md border border-[#E3E9E1] text-[#647067] hover:bg-[#EAF5E8] hover:text-[#287A3D] transition"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Pin expanded' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          )
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1" aria-label="Dashboard navigation">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => mobileOpen && onCloseMobile()}
              title={!isExpanded ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm font-medium transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#287A3D]/30',
                  isActive
                    ? 'bg-[#EAF5E8] text-[#287A3D] font-semibold'
                    : 'text-[#647067] hover:bg-[#F8FAF6] hover:text-[#17221A]',
                  !isExpanded && 'justify-center px-2'
                )
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {isExpanded && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-[#E3E9E1] p-2.5 space-y-1.5 shrink-0">
        {isExpanded && (
          <div className="flex items-center gap-2.5 rounded-lg bg-[#F8FAF6] px-2.5 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#287A3D] text-xs font-bold text-white">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#17221A]">{user?.name || 'User'}</p>
              <p className="truncate text-[10px] uppercase tracking-wider text-[#647067]">
                {String(user?.role || '').replace('_', ' ')}
              </p>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          title={!isExpanded ? 'Logout' : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium text-[#DC2626] hover:bg-red-50 transition focus:outline-none focus:ring-2 focus:ring-red-200',
            !isExpanded && 'justify-center px-2'
          )}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          {isExpanded && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop spacer preserves layout width so hover-expand does NOT jump main content */}
      <div
        className={cn(
          'hidden lg:block shrink-0 transition-[width] duration-[220ms] ease-out',
          collapsed ? 'w-[72px]' : 'w-[248px]'
        )}
      >
        <aside
          onMouseEnter={() => collapsed && setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocusCapture={() => setFocusWithin(true)}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setFocusWithin(false);
          }}
          className={cn(
            'fixed top-0 left-0 bottom-0 z-30 transition-[width,box-shadow] duration-[220ms] ease-out',
            isExpanded ? 'w-[248px]' : 'w-[72px]',
            collapsed && isExpanded && 'shadow-card'
          )}
        >
          {sidebarContent}
        </aside>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#17221A]/40 backdrop-blur-[1px]" onClick={onCloseMobile} />
          <aside className="relative z-10 w-[268px] max-w-[85vw] h-full shadow-xl">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
