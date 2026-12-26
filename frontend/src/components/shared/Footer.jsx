import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { MapPin, Mail, Phone } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-[#E3E9E1] bg-[#F8FAF6]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <BrandLogo />
            <p className="text-sm text-[#647067] leading-relaxed">
              Farm Smarter, Rent Better. Connecting Indian farmers with trusted agricultural machinery rental owners.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[#17221A]">Marketplace</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li><Link to="/marketplace" className="hover:text-[#287A3D]">Browse All Equipment</Link></li>
              <li><Link to="/marketplace?category=tractor-rotavator" className="hover:text-[#287A3D]">Tractor + Rotavator</Link></li>
              <li><Link to="/marketplace?category=combine-harvester" className="hover:text-[#287A3D]">Combine Harvesters</Link></li>
              <li><Link to="/marketplace?category=seed-drill" className="hover:text-[#287A3D]">Seed Drills</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[#17221A]">For Partners</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li><Link to="/login?role=OWNER" className="hover:text-[#287A3D]">Become a Rental Partner</Link></li>
              <li><Link to="/login?role=FARMER" className="hover:text-[#287A3D]">Farmer Registration</Link></li>
              <li><Link to="/login" className="hover:text-[#287A3D]">Operator & Admin Login</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[#17221A]">Contact</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647067]">
              <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#287A3D]" /> Indore, Madhya Pradesh</li>
              <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-[#287A3D]" /> +91 98260 00001</li>
              <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-[#287A3D]" /> support@dhartiagrirental.in</li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-[#E3E9E1] pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#647067]">
          <p>© {new Date().getFullYear()} Dharti Agri Rental. All rights reserved.</p>
          <p>Agricultural machinery hire for farming • Transparent pricing • Live foreground GPS</p>
        </div>
      </div>
    </footer>
  );
}
