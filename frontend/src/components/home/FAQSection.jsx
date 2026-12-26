import { useState } from 'react';
import { ChevronDown, CircleHelp } from 'lucide-react';

const faqs = [
  ['What is Dharti Agri Rental?', 'Dharti Agri Rental is a marketplace that connects farmers with approved owners of tractors, harvesters, implements, and other agricultural equipment.'],
  ['How can I rent agricultural equipment?', 'Search or browse the marketplace, open an equipment listing, review its price and availability, choose your booking dates, and continue through the booking flow.'],
  ['How do I search for equipment near me?', 'Use the location search in the marketplace or allow location access on the nearby equipment section, then choose a city or district when location access is unavailable.'],
  ['How can I book a tractor or harvester?', 'Open the equipment detail page, select an available slot and quantity, enter booking details, and submit the booking through the platform workflow.'],
  ['How does the rental payment work?', 'Where Razorpay checkout is available, the platform calculates the booking price and processes payment during checkout. The displayed booking and payment status are controlled by the backend.'],
  ['Can I contact the equipment owner?', 'Approved listing details show the rental owner and available business information. In-app communication follows the workflow exposed in the booking and owner pages.'],
  ['How can I cancel my booking?', 'Use the farmer booking page to review your booking. Cancellation availability depends on the booking state and options supported by the platform.'],
  ['How can I become a rental owner?', 'Sign in or register with the Owner role. Approved owners can then complete the owner profile and submit equipment listings for approval.'],
  ['How do I list my agricultural equipment?', 'After owner approval, open Owner Equipment and use the Add Equipment flow to enter details and images. New listings are submitted for admin approval.'],
  ['Is my booking information secure?', 'The platform uses authenticated account access and role-based routes. Password and payment handling follow the application authentication and payment integrations.'],
];

export function FAQSection() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section id="faqs" className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mb-8 text-center">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF5E8] text-[#287A3D] shadow-sm">
          <CircleHelp className="h-6 w-6" />
        </span>
        <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#17221A] sm:text-4xl">Why Choose Dharti Agri Rental?</h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#647067] sm:text-base">
          Answers based on the marketplace, booking, owner, and payment workflows in this platform.
        </p>
      </div>

      <div className="space-y-3">
        {faqs.map(([question, answer], index) => {
          const open = openIndex === index;
          return (
            <div
              key={question}
              className={`overflow-hidden rounded-xl border bg-white transition-all duration-300 ${open ? 'border-[#287A3D]/40 shadow-lg shadow-[#287A3D]/8' : 'border-[#E3E9E1] shadow-sm hover:border-[#287A3D]/30 hover:shadow-md'}`}
              style={{ animation: `faqFadeIn 0.45s ease-out ${index * 55}ms both` }}
            >
              <button
                type="button"
                onClick={() => setOpenIndex(open ? -1 : index)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#17221A] transition-colors duration-200 hover:text-[#287A3D] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#287A3D]/30 sm:px-6 sm:py-5 sm:text-base"
                aria-expanded={open}
                aria-controls={`faq-answer-${index}`}
              >
                <span>{question}</span>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all duration-300 ${open ? 'rotate-180 bg-[#287A3D] text-white' : 'bg-[#EEF6EC] text-[#287A3D]'}`}>
                  <ChevronDown className="h-4 w-4" />
                </span>
              </button>
              <div
                id={`faq-answer-${index}`}
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
              >
                <div className="overflow-hidden">
                  <p className="border-t border-[#EEF2EC] px-5 py-4 text-sm leading-relaxed text-[#647067] sm:px-6 sm:text-base">{answer}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <style>{`
        @keyframes faqFadeIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </section>
  );
}
