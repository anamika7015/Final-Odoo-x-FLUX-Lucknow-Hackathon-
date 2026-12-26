import { HeroBanner } from '@/components/home/HeroBanner';
import { AllToolsSection } from '@/components/home/AllToolsSection';
import { NearbyEquipment } from '@/components/home/NearbyEquipment';
import { SeasonalEquipment } from '@/components/home/SeasonalEquipment';
// import { PopularEquipment } from '@/components/home/PopularEquipment';
import { BrandShowcase } from '@/components/home/BrandShowcase';
import { FAQSection } from '@/components/home/FAQSection';
import { BecomeRentalOwner } from '@/components/home/BecomeRentalOwner';

export function HomePage() {
  return (
    <div className="bg-white">
      <HeroBanner />
      <NearbyEquipment />
      <AllToolsSection />
      <SeasonalEquipment />
      {/* <PopularEquipment /> */}
      <BrandShowcase />
      <FAQSection />
      <BecomeRentalOwner />
    </div>
  );
}
