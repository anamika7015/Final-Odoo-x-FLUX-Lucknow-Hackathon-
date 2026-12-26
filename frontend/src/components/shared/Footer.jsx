import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Mail, MapPin, Phone } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-[#E3E9E1] bg-[#F8FAF6]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-3 lg:col-span-1">
            <BrandLogo />
            <p className="text-sm leading-relaxed text-[#647067]">Farm Smarter, Rent Better. Connecting Indian farmers with agricultural machinery rental owners.</p>
            <div className="flex items-center gap-3 text-xs text-[#647067]">
              <a href="mailto:support@dhartiagrirental.in" className="inline-flex items-center gap-1.5 hover:text-[#287A3D]"><Mail className="h-4 w-4" /> Email</a>
              <a href="tel:+919826000001" className="inline-flex items-center gap-1.5 hover:text-[#287A3D]"><Phone className="h-4 w-4" /> Call</a>
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[#17221A]">Quick Links</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li><Link to="/" className="hover:text-[#287A3D]">Home</Link></li>
              <li><Link to="/marketplace" className="hover:text-[#287A3D]">Marketplace</Link></li>
              <li><Link to="/about" className="hover:text-[#287A3D]">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-[#287A3D]">Contact Us</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[#17221A]">For Farmers</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li><Link to="/marketplace" className="hover:text-[#287A3D]">Browse Equipment</Link></li>
              <li><Link to="/#nearby-equipment" className="hover:text-[#287A3D]">Nearby Equipment</Link></li>
              <li><Link to="/#popular-equipment" className="hover:text-[#287A3D]">Popular Equipment</Link></li>
              <li><Link to="/#how-it-works" className="hover:text-[#287A3D]">How It Works</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[#17221A]">For Rental Owners</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li><Link to="/login?role=OWNER" className="hover:text-[#287A3D]">Become a Rental Owner</Link></li>
              <li><Link to="/owner/equipment/new" className="hover:text-[#287A3D]">List Equipment</Link></li>
              <li><Link to="/owner/dashboard" className="hover:text-[#287A3D]">Owner Dashboard</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[#17221A]">Support</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li><Link to="/#faqs" className="hover:text-[#287A3D]">FAQs</Link></li>
              <li><Link to="/help" className="inline-flex items-center gap-2 hover:text-[#287A3D]"><Mail className="h-4 w-4" /> Help Center</Link></li>
              <li><Link to="/contact" className="hover:text-[#287A3D]">Contact Support</Link></li>
              <li><Link to="/privacy" className="hover:text-[#287A3D]">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-[#287A3D]">Terms &amp; Conditions</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[#E3E9E1] pt-6 text-xs text-[#647067] sm:flex-row">
          <p>© {new Date().getFullYear()} Dharti Agri Rental. All rights reserved.</p>
          <p>Agricultural machinery rental marketplace</p>
        </div>
      </div>
    </footer>
  );
}
