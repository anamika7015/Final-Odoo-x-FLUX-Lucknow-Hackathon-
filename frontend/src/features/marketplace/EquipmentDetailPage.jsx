import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  CalendarCheck,
  CheckCircle2,
  Fuel,
  MapPin,
  ShieldCheck,
  Truck,
  UserCheck,
} from 'lucide-react';
import { api } from '@/services/api';
import { formatCurrency, unitLabel } from '@/lib/utils';
import { startRazorpayCheckout } from '@/lib/razorpay';
import { EquipmentCard } from '@/components/marketplace/EquipmentCard';
import { LoadingSkeleton } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';

const INDIA_TIME_ZONE = 'Asia/Kolkata';

/** Format a Date as a local datetime-local value using Asia/Kolkata wall-clock time. */
function formatDateTimeLocal(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: INDIA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]).filter(([type]) => type !== 'literal'));

  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

/** Convert a datetime-local wall-clock value into an instant in Asia/Kolkata. */
function parseDateTimeLocal(value) {
  if (!value) return null;
  const parsed = new Date(`${value}:00+05:30`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function addMinutes(value, minutes) {
  const date = typeof value === 'string' ? parseDateTimeLocal(value) : value;
  if (!date) return '';
  return formatDateTimeLocal(new Date(date.getTime() + minutes * 60 * 1000));
}

export function EquipmentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const [selectedImage, setSelectedImage] = useState(0);

  const defaultStart = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString().slice(0, 16);
  const defaultEnd = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString().slice(0, 16);

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [quantity, setQuantity] = useState(2);
  const [deliveryRequested, setDeliveryRequested] = useState(false);
  const [fieldId, setFieldId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['equipment-detail', id],
    queryFn: async () => (await api.get(`/equipment/${id}`)).data.data,
  });

  const { data: fields = [] } = useQuery({
    queryKey: ['farmer-fields'],
    queryFn: async () => (await api.get('/farmers/fields')).data.data,
    enabled: user?.role === 'FARMER',
  });
  const validDateRange = Boolean(
    startDate && endDate && new Date(endDate).getTime() > new Date(startDate).getTime()
  );
  const { data: dateAvailability, isLoading: checkingAvailability, isError: availabilityError } = useQuery({
    queryKey: ['equipment-availability', id, startDate, endDate],
    queryFn: async () => (
      await api.get(`/equipment/${id}/availability`, {
        params: {
          startDate: new Date(startDate).toISOString(),
          endDate: new Date(endDate).toISOString(),
        },
      })
    ).data.data,
    enabled: Boolean(id && validDateRange),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10">
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  const eq = data?.equipment;
  const owner = data?.owner;
  const unitSummary = data?.unitSummary;
  const similar = data?.similar || [];

  if (!eq) {
    return <div className="p-12 text-center text-[#647067]">Equipment listing not found.</div>;
  }

  const images =
    eq.images?.length > 0
      ? eq.images
      : [
          {
            secureUrl: 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=1000&q=80',
          },
        ];

  const durationHours = validDateRange
    ? (new Date(endDate).getTime() - new Date(startDate).getTime()) / (60 * 60 * 1000)
    : 0;
  const billableQuantity = eq.pricing.unit === 'ACRE'
    ? Number(quantity || 0)
    : eq.pricing.unit === 'DAY'
      ? Math.ceil(durationHours / 24)
      : Math.ceil(durationHours);
  const baseAmount = Number(eq.pricing.amount) * billableQuantity;
  const deliveryCharge = deliveryRequested && eq.deliveryAvailable ? Number(eq.pricing.deliveryCharge || 0) : 0;
  const securityDeposit = Number(eq.pricing.securityDeposit || 0);
  const estimatedTotal = baseAmount + deliveryCharge + securityDeposit;

  const handleBookNow = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.info('Please sign in to book this equipment');
      return navigate('/login', { state: { from: `/equipment/${id}` } });
    }
    if (user.role !== 'FARMER') {
      return toast.error('Only Farmer accounts can create equipment bookings');
    }
    if (dateAvailability?.availableUnitsForPeriod === 0) {
      return toast.error('This equipment is already booked for those dates. Choose another period.');
    }

    try {
      setSubmitting(true);
      const bookingRes = await api.post('/bookings', {
        equipmentId: eq._id,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        quantity: billableQuantity,
        fieldId: fieldId || null,
        deliveryRequested,
      });
      const booking = bookingRes.data.data;
      toast.success(`Booking hold ${booking.bookingNumber} created!`);

      // Initiate Razorpay Standard Checkout
      try {
        await startRazorpayCheckout({
          bookingId: booking._id,
          description: `${eq.name} (${booking.bookingNumber})`,
          prefill: user,
          onSuccess: () => {
            toast.success('Payment verified & booking confirmed!');
            navigate('/farmer/bookings');
          },
          onError: (msg) => {
            toast.error(msg);
            navigate('/farmer/bookings');
          },
          onDismiss: () => {
            toast.info('Payment cancelled. Your booking is saved as Pending Payment.');
            navigate('/farmer/bookings');
          },
        });
        return;
      } catch (payErr) {
        toast.info(payErr.response?.data?.message || payErr.message || 'Booking saved in Pending Payment state.');
      }
      navigate('/farmer/bookings');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create booking');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Gallery & Specs */}
        <div className="lg:col-span-7 space-y-6">
          <div className="card overflow-hidden">
            <div className="aspect-[16/10] w-full bg-[#F8FAF6] overflow-hidden">
              <img
                src={images[selectedImage]?.secureUrl}
                alt={eq.name}
                className="h-full w-full object-cover"
              />
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 p-3 border-t border-[#E3E9E1] overflow-x-auto">
                {images.slice(0, 4).map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedImage(idx)}
                    className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                      selectedImage === idx ? 'border-[#287A3D]' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={img.secureUrl} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="card p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="badge bg-[#EAF5E8] text-[#287A3D]">{eq.categoryId?.name}</span>
                  <StatusBadge status={unitSummary?.availableUnits > 0 ? 'AVAILABLE' : 'RESERVED'} />
                </div>
                <h1 className="text-2xl font-bold text-[#17221A]">{eq.name}</h1>
                <p className="mt-1 text-[11px] font-mono text-[#647067]">
                  Equipment ID: {eq.equipmentCode || eq._id}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-[#647067]">
                  <MapPin className="h-4 w-4 text-[#A66B3F]" />
                  {[eq.location?.village, eq.location?.district, eq.location?.state].filter(Boolean).join(', ')}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-[#287A3D]">{formatCurrency(eq.pricing.amount)}</p>
                <p className="text-xs text-[#647067]">{unitLabel(eq.pricing.unit)}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {eq.operatorIncluded && (
                <span className="badge bg-[#EAF5E8] text-[#287A3D] py-1 px-3">
                  <UserCheck className="h-3.5 w-3.5" /> Operator Included
                </span>
              )}
              {eq.dieselIncluded && (
                <span className="badge bg-[#EAF5E8] text-[#287A3D] py-1 px-3">
                  <Fuel className="h-3.5 w-3.5" /> Diesel Included
                </span>
              )}
              {eq.deliveryAvailable && (
                <span className="badge bg-[#F6EFE8] text-[#A66B3F] py-1 px-3">
                  <Truck className="h-3.5 w-3.5" /> Delivery Available ({formatCurrency(eq.pricing.deliveryCharge)})
                </span>
              )}
            </div>

            <div>
              <h2 className="text-sm font-bold text-[#17221A] mb-1.5">Description</h2>
              <p className="text-sm text-[#647067] leading-relaxed">{eq.description}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {eq.brand && (
                <div className="rounded-lg bg-[#F8FAF6] p-3 border border-[#E3E9E1]">
                  <p className="text-[11px] text-[#647067]">Brand</p>
                  <p className="text-sm font-semibold text-[#17221A]">{eq.brand}</p>
                </div>
              )}
              {eq.model && (
                <div className="rounded-lg bg-[#F8FAF6] p-3 border border-[#E3E9E1]">
                  <p className="text-[11px] text-[#647067]">Model</p>
                  <p className="text-sm font-semibold text-[#17221A]">{eq.model}</p>
                </div>
              )}
              {eq.horsepowerOrCapacity && (
                <div className="rounded-lg bg-[#F8FAF6] p-3 border border-[#E3E9E1]">
                  <p className="text-[11px] text-[#647067]">Power / Capacity</p>
                  <p className="text-sm font-semibold text-[#17221A]">{eq.horsepowerOrCapacity}</p>
                </div>
              )}
              {eq.specifications &&
                Object.entries(eq.specifications).map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-[#F8FAF6] p-3 border border-[#E3E9E1]">
                    <p className="text-[11px] text-[#647067]">{k}</p>
                    <p className="text-sm font-semibold text-[#17221A]">{v}</p>
                  </div>
                ))}
            </div>

            {owner && (
              <div className="rounded-xl bg-[#F8FAF6] p-4 border border-[#E3E9E1] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF5E8] text-[#287A3D]">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#17221A]">
                      {owner.businessDetails?.businessName || 'Verified Rental Partner'}
                    </p>
                    <p className="text-xs text-[#647067]">
                      Service radius: {owner.address?.serviceRadiusKm || 25} km •{' '}
                      {owner.serviceAreas?.join(', ') || owner.address?.district}
                    </p>
                  </div>
                </div>
                <span className="badge bg-[#EAF5E8] text-[#287A3D]">Verified</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Booking Card */}
        <div className="lg:col-span-5">
          <div className="card p-6 sticky top-24">
            <h2 className="text-lg font-bold text-[#17221A] flex items-center gap-2">
              <CalendarCheck className="h-5 w-5 text-[#287A3D]" /> Reserve This Equipment
            </h2>
            <p className="mt-1 text-xs text-[#647067]">
            {unitSummary?.availableUnits ?? 0} of {unitSummary?.totalUnits ?? 0} physical units currently available
            </p>
            {checkingAvailability && <p className="mt-1 text-xs text-[#647067]">Checking selected dates…</p>}
            {dateAvailability && (
            <p className={`mt-1 text-xs font-medium ${dateAvailability.availableUnitsForPeriod > 0 ? 'text-[#287A3D]' : 'text-red-600'}`}>
              {dateAvailability.availableUnitsForPeriod > 0
                ? `${dateAvailability.availableUnitsForPeriod} unit(s) available for these dates`
                : 'No units available for these dates'}
            </p>
            )}
            {availabilityError && <p className="mt-1 text-xs text-red-600">Could not check the selected dates. Booking will be rechecked when submitted.</p>}

            <form onSubmit={handleBookNow} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#17221A] mb-1">Start Date & Time</label>
                  <input
                    type="datetime-local"
                    required
                    min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#17221A] mb-1">End Date & Time</label>
                  <input
                    type="datetime-local"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="input-field text-xs"
                  />
                </div>
              </div>

              {eq.pricing.unit === 'ACRE' ? (
              <div>
                <label className="block text-xs font-semibold text-[#17221A] mb-1">
                  Quantity ({eq.pricing.unit === 'ACRE' ? 'Acres' : eq.pricing.unit === 'DAY' ? 'Days' : 'Hours'})
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="input-field"
                />
              </div>
              ) : (
                <div className="rounded-lg bg-[#F8FAF6] px-3 py-2 text-sm text-[#647067]">
                  Rental duration: <strong className="text-[#17221A]">{billableQuantity} {eq.pricing.unit === 'DAY' ? 'day(s)' : 'hour(s)'}</strong>
                </div>
              )}

              {user?.role === 'FARMER' && fields.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#17221A] mb-1">Select Saved Field (Optional)</label>
                  <select value={fieldId} onChange={(e) => setFieldId(e.target.value)} className="input-field">
                    <option value="">— Choose a saved field —</option>
                    {fields.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.fieldName} ({f.areaAcres} acres, {f.village})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {eq.deliveryAvailable && (
                <label className="flex items-center gap-2 text-sm text-[#17221A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deliveryRequested}
                    onChange={(e) => setDeliveryRequested(e.target.checked)}
                    className="rounded border-[#E3E9E1] text-[#287A3D] focus:ring-[#287A3D]"
                  />
                  Request delivery to field (+{formatCurrency(eq.pricing.deliveryCharge)})
                </label>
              )}

              <div className="rounded-xl bg-[#F8FAF6] border border-[#E3E9E1] p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#647067]">
                  <span>
                    {formatCurrency(eq.pricing.amount)} × {billableQuantity} {eq.pricing.unit.toLowerCase()}
                  </span>
                  <span className="font-medium text-[#17221A]">{formatCurrency(baseAmount)}</span>
                </div>
                {deliveryCharge > 0 && (
                  <div className="flex justify-between text-[#647067]">
                    <span>Delivery charge</span>
                    <span className="font-medium text-[#17221A]">{formatCurrency(deliveryCharge)}</span>
                  </div>
                )}
                {securityDeposit > 0 && (
                  <div className="flex justify-between text-[#647067]">
                    <span>Refundable security deposit</span>
                    <span className="font-medium text-[#17221A]">{formatCurrency(securityDeposit)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#E3E9E1] pt-2 text-base font-bold text-[#17221A]">
                  <span>Estimated Total</span>
                  <span className="text-[#287A3D]">{formatCurrency(estimatedTotal)}</span>
                </div>
                <p className="text-[11px] text-[#647067]">
                  Final pricing is computed on the backend. Agricultural farming hire GST defaults to 0%.
                </p>
              </div>

              <button type="submit" disabled={submitting || !validDateRange || dateAvailability?.availableUnitsForPeriod === 0} className="btn-primary w-full py-3">
                {submitting ? 'Creating Hold...' : user ? 'Book Now & Proceed to Payment' : 'Sign In to Book'}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#647067]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#287A3D]" /> Atomic double-booking prevention enabled
              </p>
            </form>
          </div>
        </div>
      </div>

      {similar.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-bold text-[#17221A] mb-5">Similar Equipment</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((item) => (
              <EquipmentCard key={item._id} item={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
