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
    <section id="faqs" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
        <div>
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF5E8] text-[#287A3D]"><CircleHelp className="h-5 w-5" /></span>
          <h2 className="mt-4 text-2xl font-bold text-[#17221A]">Why Choose Dharti Agri Rental?</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#647067]">Answers based on the marketplace, booking, owner, and payment workflows in this platform.</p>
        </div>
        <div className="space-y-2">
          {faqs.map(([question, answer], index) => {
            const open = openIndex === index;
            return (
              <div key={question} className="overflow-hidden rounded-lg border border-[#E3E9E1] bg-white">
                <button type="button" onClick={() => setOpenIndex(open ? -1 : index)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#17221A] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#287A3D]/30" aria-expanded={open}>
                  {question}
                  <ChevronDown className={`h-4 w-4 shrink-0 text-[#287A3D] transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>
                <div className={`grid transition-[grid-template-rows] duration-300 ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                  <div className="overflow-hidden"><p className="border-t border-[#EEF2EC] px-5 py-4 text-sm leading-relaxed text-[#647067]">{answer}</p></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
