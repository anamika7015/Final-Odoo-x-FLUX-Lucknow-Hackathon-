import { Outlet } from 'react-router-dom';
import { PublicNavbar } from '@/components/shared/PublicNavbar';
import { Footer } from '@/components/shared/Footer';

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <PublicNavbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
