import { Link } from 'react-router-dom';
import { ArrowRight, CircleHelp, Mail, Phone } from 'lucide-react';
import bannerImage from '@/assets/banner.png';

export function ContactPage() {

  return (
    <main className="bg-[#F7F8F3]">
      <style>{`
        @keyframes contact-enter {
          from { opacity: 0; transform: translateY(18px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .contact-enter {
          animation: contact-enter 650ms cubic-bezier(.2,.7,.2,1) both;
        }

        .contact-enter-delay {
          animation-delay: 120ms;
        }

        @keyframes support-pulse {
          0%, 100% { transform: scale(1); opacity: 0.75; }
          50% { transform: scale(1.12); opacity: 1; }
        }

        @keyframes support-drift {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }

        .support-pulse {
          animation: support-pulse 2.8s ease-in-out infinite;
        }

        .support-drift {
          animation: support-drift 4s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .contact-enter,
          .contact-enter-delay,
          .support-pulse,
          .support-drift {
            animation: none;
          }
        }
      `}</style>

      <section className="relative isolate flex min-h-[360px] items-center overflow-hidden bg-[#173322] sm:min-h-[410px]">
        <img
          src={bannerImage}
          alt="Agricultural machinery working in a field"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[62%_center]"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#102219]/90 via-[#102219]/75 to-[#102219]/30" />
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl contact-enter">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4E7B8]">Contact our team</p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight text-white sm:text-5xl">
              Let&apos;s make your next step easier.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-white/85 sm:text-lg">
              Questions about a booking, finding equipment, or listing yours? Tell us what you need and we&apos;ll point you in the right direction.
            </p>
          </div>
        </div>
        <div className="pointer-events-none absolute bottom-0 left-0 h-1 w-full bg-gradient-to-r from-[#287A3D] via-[#D1A255] to-[#287A3D]" />
      </section>

      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:px-8">
        <aside className="contact-enter contact-enter-delay">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#287A3D]">Reach us directly</p>
          <h2 className="mt-3 text-2xl font-bold text-[#17221A]">We&apos;re easy to reach.</h2>
          <p className="mt-3 text-sm leading-6 text-[#647067]">
            Choose the channel that works best for you. For booking or listing questions, include any relevant details so we can help faster.
          </p>

          <div className="mt-7 divide-y divide-[#DDE4D9] border-y border-[#DDE4D9]">
            <a
              href="mailto:support@dhartiagrirental.in"
              className="flex items-start gap-4 py-5 text-[#17221A] transition hover:text-[#287A3D]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#287A3D]">
                <Mail className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm font-bold">Email support</span>
                <span className="mt-1 block break-all text-sm text-[#647067]">support@dhartiagrirental.in</span>
              </span>
            </a>
            <a
              href="tel:+919826000001"
              className="flex items-start gap-4 py-5 text-[#17221A] transition hover:text-[#287A3D]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#A66B3F]">
                <Phone className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm font-bold">Call us</span>
                <span className="mt-1 block text-sm text-[#647067]">+91 98260 00001</span>
              </span>
            </a>
            <Link
              to="/#faqs"
              className="flex items-start gap-4 py-5 text-[#17221A] transition hover:text-[#287A3D]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#287A3D]">
                <CircleHelp className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm font-bold">Browse common questions</span>
                <span className="mt-1 block text-sm text-[#647067]">Quick answers about equipment and bookings</span>
              </span>
            </Link>
          </div>
        </aside>

        <aside className="contact-enter contact-enter-delay relative min-h-[420px] overflow-hidden rounded-xl bg-[#173322] sm:min-h-[480px]">
          <img
            src={bannerImage}
            alt="Agricultural equipment in a field"
            className="absolute inset-0 h-full w-full object-cover object-[68%_center]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#102219]/95 via-[#102219]/45 to-transparent" />

          <div className="absolute right-5 top-5 flex h-20 w-20 items-center justify-center rounded-full border border-white/20 bg-white/10 backdrop-blur-sm sm:right-8 sm:top-8">
            <span className="support-pulse absolute h-12 w-12 rounded-full border border-[#D4E7B8]/70" />
            <span className="support-drift flex h-10 w-10 items-center justify-center rounded-full bg-[#78A94B] text-white">
              <CircleHelp className="h-5 w-5" />
            </span>
          </div>

          <div className="absolute bottom-0 left-0 max-w-md p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D4E7B8]">Here when you need us</p>
            <h2 className="mt-3 text-3xl font-bold leading-tight text-white sm:text-4xl">
              Clear answers for every booking.
            </h2>
            <p className="mt-4 text-sm leading-6 text-white/80">
              Our team is available for marketplace, equipment listing, payment, and account questions.
            </p>
           
          </div>
        </aside>
      </section>

      {/* <section className="border-t border-[#E3E9E1] bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 text-sm text-[#647067] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>Need equipment while you wait?</p>
          <Link to="/marketplace" className="inline-flex items-center gap-2 font-bold text-[#287A3D] hover:gap-3">
            Explore the marketplace <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section> */}
    </main>
  );
}
