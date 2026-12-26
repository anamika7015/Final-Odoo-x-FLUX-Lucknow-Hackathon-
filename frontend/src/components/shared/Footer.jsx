import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Mail, MapPin, Phone } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-[#E3E9E1] bg-[#F8FAF6]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-3">
            <BrandLogo />
            <p className="text-sm text-[#647067] leading-relaxed">
              Find agricultural equipment listed by local rental partners, with owner-set prices and listing availability.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[#17221A]">Explore</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li><Link to="/marketplace" className="hover:text-[#287A3D]">Browse equipment</Link></li>
              <li><a href="/#categories" className="hover:text-[#287A3D]">Equipment categories</a></li>
              <li><a href="/#nearby-equipment" className="hover:text-[#287A3D]">Nearby equipment</a></li>
              <li><Link to="/marketplace?sort=popular" className="hover:text-[#287A3D]">Most booked</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[#17221A]">For farmers</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li><Link to="/register?role=FARMER" className="hover:text-[#287A3D]">Create farmer account</Link></li>
              <li><a href="/#how-it-works" className="hover:text-[#287A3D]">How it works</a></li>
              <li><a href="/#faqs" className="hover:text-[#287A3D]">Frequently asked questions</a></li>
              <li><Link to="/login" className="hover:text-[#287A3D]">Sign in</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[#17221A]">Rental partners</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li><Link to="/register?role=OWNER" className="hover:text-[#287A3D]">Register as a rental owner</Link></li>
              <li><a href="/#rental-partners" className="hover:text-[#287A3D]">Partner benefits</a></li>
              <li><Link to="/login" className="hover:text-[#287A3D]">Partner sign in</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[#17221A]">Contact</h4>
            <ul className="mt-3 space-y-3 text-sm text-[#647067]">
              <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#287A3D]" />Indore, Madhya Pradesh</li>
              <li><a href="tel:+919826000001" className="flex items-center gap-2 hover:text-[#287A3D]"><Phone className="h-4 w-4 shrink-0 text-[#287A3D]" />+91 98260 00001</a></li>
              <li><a href="mailto:support@dhartiagrirental.in" className="flex items-center gap-2 break-all hover:text-[#287A3D]"><Mail className="h-4 w-4 shrink-0 text-[#287A3D]" />support@dhartiagrirental.in</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-[#E3E9E1] pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#647067]">
          <p>© {new Date().getFullYear()} Dharti Agri Rental. All rights reserved.</p>
          <p>Agricultural equipment rentals with owner-set pricing and local listings</p>
        </div>
      </div>
    </footer>
  );
}
