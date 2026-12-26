
import dhartiLogo from '@/assets/dharti-logo.png';

export function BrandLogo({ collapsed = false, className = '' }) {
  return (
    <div className={`flex items-center justify-center shrink-0 ${className}`}>
      <img
        src={dhartiLogo}
        alt="Dharti Agri Rental"
        className="h-12 w-25 object-contain"
      />
    </div>
  );
}
