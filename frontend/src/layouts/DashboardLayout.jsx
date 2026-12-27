import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { Bell, Menu, Store } from 'lucide-react';
import { DashboardSidebar } from '@/components/dashboard/DashboardSidebar';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { api } from '@/services/api';

export function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('dar_sidebar_collapsed') === 'true');
  const { user } = useSelector((state) => state.auth);

  const { data: unreadData } = useQuery({
    queryKey: ['unread-count'],
    queryFn: async () => (await api.get('/notifications/unread-count')).data.data,
    refetchInterval: 30000,
    enabled: Boolean(user),
  });

  const unreadCount = unreadData?.count || 0;

  return (
    <div className="flex min-h-screen bg-[#F8FAF6]">
      <DashboardSidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#E3E9E1] bg-white/95 px-4 sm:px-6 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-[#17221A] hover:bg-[#F8FAF6]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-[#647067]">Welcome back,</p>
              <p className="text-sm font-semibold text-[#17221A]">{user?.name || 'User'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <LanguageSwitcher compact />
            <Link to="/marketplace" className="btn-secondary py-2 text-xs hidden sm:inline-flex">
              <Store className="h-3.5 w-3.5" /> Marketplace
            </Link>
            <Link
              to="/notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E3E9E1] bg-white text-[#17221A] hover:bg-[#EAF5E8] hover:text-[#287A3D] transition"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
