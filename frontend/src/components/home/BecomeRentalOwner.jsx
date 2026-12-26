import { ArrowRight, Tractor } from 'lucide-react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

export function BecomeRentalOwner() {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  const handleClick = () => {
    if (!user) {
      navigate('/login?role=OWNER');
      return;
    }
    if (user.role === 'OWNER' || user.role === 'SUPER_ADMIN') {
      navigate(user.profileCompleted ? '/owner/dashboard' : '/owner/business-profile');
      return;
    }
    navigate('/login?role=OWNER');
  };

  return (
    <section id="about-dharti" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
      <div className="relative overflow-hidden rounded-2xl border border-[#287A3D]/20 bg-[#EAF5E8] px-6 py-9 sm:px-10 lg:px-12">
        <div className="absolute -right-10 bottom-[-55px] h-52 w-52 rounded-full bg-[#287A3D]/10" aria-hidden="true" />
        <div className="relative flex flex-col items-start justify-between gap-7 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-[#17221A] sm:text-3xl">Have Agricultural Equipment?</h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#647067]">Turn your unused farming equipment into an additional source of income. Join Dharti Agri Rental and connect with farmers looking for equipment.</p>
            <p className="mt-2 text-xs font-semibold text-[#287A3D]">List your equipment. Reach more farmers. Earn through rentals.</p>
          </div>
          <button type="button" onClick={handleClick} className="btn-primary shrink-0 px-5 py-3">
            <Tractor className="h-4 w-4" /> Become a Rental Owner <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
