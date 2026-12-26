import { Link } from 'react-router-dom';

const pageContent = {
  about: {
    title: 'About Dharti Agri Rental',
    paragraphs: [
      'Dharti Agri Rental connects farmers with approved owners of tractors, harvesters, implements, and other agricultural equipment.',
      'The platform supports equipment discovery, availability checks, bookings, owner operations, and role-based dashboards.',
    ],
  },
  contact: {
    title: 'Contact Dharti Agri Rental',
    paragraphs: [
      'For marketplace, owner, or booking support, email support@dhartiagrirental.in.',
      'Phone support: +91 98260 00001.',
    ],
  },
  privacy: {
    title: 'Privacy Information',
    paragraphs: [
      'Account, listing, booking, and location fields are used to provide the marketplace and booking workflows.',
      'Authentication uses protected account access and role-based routes. Payment checkout is handled by the Razorpay integration configured for the application.',
    ],
  },
  terms: {
    title: 'Booking and Platform Terms',
    paragraphs: [
      'Listings are subject to owner submission and admin approval before they appear publicly.',
      'A booking is confirmed through the platform workflow and payment status shown by the application. Cancellation and return options depend on the booking state and the actions available in the owner and farmer dashboards.',
    ],
  },
};

export function InfoPage({ page }) {
  const content = pageContent[page] || pageContent.about;

  return (
    <main className="mx-auto min-h-[60vh] max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold text-[#17221A]">{content.title}</h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-[#647067]">
        {content.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <Link to="/marketplace" className="btn-primary mt-8">Browse Marketplace</Link>
    </main>
  );
}
