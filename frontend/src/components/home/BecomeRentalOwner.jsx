import { memo } from 'react';
import {
  ArrowRight,
  Tractor,
  BadgeCheck,
  IndianRupee,
  Users,
  Sprout,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

const benefits = [
  {
    icon: IndianRupee,
    label: 'Earn Extra Income',
  },
  {
    icon: Users,
    label: 'Reach More Farmers',
  },
  {
    icon: BadgeCheck,
    label: 'Easy Equipment Listing',
  },
];

export const BecomeRentalOwner = memo(
  function BecomeRentalOwner() {
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);

    const handleClick = () => {
      if (!user) {
        navigate('/login?role=OWNER');
        return;
      }

      if (
        user.role === 'OWNER' ||
        user.role === 'SUPER_ADMIN'
      ) {
        navigate(
          user.profileCompleted
            ? '/owner/dashboard'
            : '/owner/business-profile'
        );
        return;
      }

      navigate('/login?role=OWNER');
    };

    return (
      <section
        id="about-dharti"
        className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8"
      >
        <div className="owner-banner relative isolate overflow-hidden rounded-3xl border border-[#DCEBDD] bg-gradient-to-br from-[#F3F9F1] via-[#EAF5E8] to-[#E1F0DF] px-5 py-8 shadow-sm sm:px-10 sm:py-10 lg:px-12 lg:py-12">

          {/* Decorative Background */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-[#287A3D]/10 blur-3xl"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 right-24 h-64 w-64 rounded-full bg-[#B8DDB5]/30 blur-3xl"
          />

          <div className="relative grid items-center gap-8 lg:grid-cols-[1.5fr_1fr]">

            {/* Left Content */}
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#287A3D]/15 bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#287A3D]">
                <Sprout size={15} />
                Grow With Dharti
              </div>

              <h2 className="mt-4 max-w-2xl text-2xl font-bold tracking-tight text-[#17221A] sm:text-3xl lg:text-4xl">
                Have Agricultural{' '}
                <span className="text-[#287A3D]">
                  Equipment?
                </span>
              </h2>

              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#647067] sm:text-base">
                Turn your unused farming equipment into an
                additional source of income. Join Dharti Agri
                Rental and connect with farmers looking for
                equipment.
              </p>

              <p className="mt-3 text-xs font-semibold text-[#287A3D] sm:text-sm">
                List your equipment. Reach more farmers. Earn
                through rentals.
              </p>

              {/* Benefits */}
              <div className="mt-6 flex flex-wrap gap-2 sm:gap-3">
                {benefits.map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className="flex items-center gap-2 rounded-xl border border-white/80 bg-white/70 px-3 py-2 text-xs font-medium text-[#39483E] shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#287A3D]/30 hover:bg-white"
                  >
                    <Icon
                      size={15}
                      className="shrink-0 text-[#287A3D]"
                    />
                    {label}
                  </div>
                ))}
              </div>

              {/* CTA */}
              <button
                type="button"
                onClick={handleClick}
                className="group mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#287A3D] px-6 py-3.5 text-sm font-semibold text-white shadow-md transition-all duration-300 hover:-translate-y-1 hover:bg-[#216332] hover:shadow-lg active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D] focus-visible:ring-offset-2 sm:w-auto"
              >
                <Tractor size={19} />

                Become a Rental Owner

                <ArrowRight
                  size={17}
                  className="transition-transform duration-300 group-hover:translate-x-1"
                />
              </button>
            </div>

            {/* Right Visual */}
            <div
              aria-hidden="true"
              className="owner-visual relative hidden min-h-[280px] items-center justify-center sm:flex"
            >
              <div className="absolute h-56 w-56 rounded-full border border-[#287A3D]/15 lg:h-64 lg:w-64" />

              <div className="absolute h-44 w-44 rounded-full border border-[#287A3D]/20 lg:h-52 lg:w-52" />

              <div className="absolute h-36 w-36 rounded-full bg-white/60 shadow-inner lg:h-44 lg:w-44" />

              {/* Animated Tractor */}
              <div className="owner-tractor relative flex h-28 w-28 items-center justify-center rounded-3xl bg-[#287A3D] text-white shadow-xl lg:h-32 lg:w-32">
                <Tractor
                  size={76}
                  strokeWidth={1.4}
                  className="lg:h-[88px] lg:w-[88px]"
                />
              </div>

              {/* Floating Badge */}
              <div className="owner-badge absolute bottom-5 right-4 flex items-center gap-2 rounded-2xl border border-white bg-white/95 px-4 py-3 shadow-lg backdrop-blur-sm lg:right-8">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF5E8] text-[#287A3D]">
                  <IndianRupee size={20} />
                </span>

                <div>
                  <p className="text-xs font-semibold text-[#17221A]">
                    Unlock Rental Income
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#647067]">
                    Make your equipment work for you
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <style>{`
          @keyframes owner-float {
            0%, 100% {
              transform: translateY(0);
            }

            50% {
              transform: translateY(-10px);
            }
          }

          @keyframes owner-badge-float {
            0%, 100% {
              transform: translateY(0);
            }

            50% {
              transform: translateY(6px);
            }
          }

          .owner-tractor {
            animation: owner-float 3.5s ease-in-out infinite;
          }

          .owner-badge {
            animation: owner-badge-float 4s ease-in-out infinite;
          }

          @media (prefers-reduced-motion: reduce) {
            .owner-tractor,
            .owner-badge {
              animation: none;
            }
          }
        `}</style>
      </section>
    );
  }
);