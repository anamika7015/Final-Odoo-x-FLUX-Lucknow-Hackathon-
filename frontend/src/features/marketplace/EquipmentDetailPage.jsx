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

  const bookingStartTime = Date.now();
  const defaultStart = formatDateTimeLocal(new Date(bookingStartTime));
  const defaultEnd = formatDateTimeLocal(new Date(bookingStartTime + 4 * 60 * 60 * 1000));

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [quantity, setQuantity] = useState(2);
  const [deliveryRequested, setDeliveryRequested] = useState(false);
  const [fieldId, setFieldId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponQuote, setCouponQuote] = useState(null);
  const [couponMessage, setCouponMessage] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['equipment-detail', id],
    queryFn: async () => (await api.get(`/equipment/${id}`)).data.data,
  });

  const { data: fields = [] } = useQuery({
    queryKey: ['farmer-fields'],
    queryFn: async () => (await api.get('/farmers/fields')).data.data,
    enabled: user?.role === 'FARMER',
  });
  const { data: availableCoupons = [] } = useQuery({
    queryKey: ['equipment-coupons', id],
    queryFn: async () => (await api.get(`/coupons/available/${id}`)).data.data,
    enabled: Boolean(id),
  });
  const validDateRange = Boolean(
    startDate && endDate && parseDateTimeLocal(endDate)?.getTime() > parseDateTimeLocal(startDate)?.getTime()
  );
  const { data: dateAvailability, isLoading: checkingAvailability, isError: availabilityError } = useQuery({
    queryKey: ['equipment-availability', id, startDate, endDate],
    queryFn: async () => (
      await api.get(`/equipment/${id}/availability`, {
        params: {
          startDate: parseDateTimeLocal(startDate).toISOString(),
          endDate: parseDateTimeLocal(endDate).toISOString(),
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
    ? (parseDateTimeLocal(endDate).getTime() - parseDateTimeLocal(startDate).getTime()) / (60 * 60 * 1000)
    : 0;
  const billableQuantity = eq.pricing.unit === 'ACRE'
    ? Number(quantity || 0)
    : eq.pricing.unit === 'DAY'
      ? Math.ceil(durationHours / 24)
      : eq.pricing.unit === 'WEEK'
        ? Math.ceil(durationHours / 168)
        : Math.ceil(durationHours);
  const offerPercent = Number(eq.pricing.offerPercent || 0);
  const originalBaseAmount = Number(eq.pricing.amount) * billableQuantity;
  const offerDiscount = Math.round(originalBaseAmount * offerPercent / 100);
  const baseAmount = Math.max(0, originalBaseAmount - offerDiscount);
  const deliveryCharge = deliveryRequested && eq.deliveryAvailable ? Number(eq.pricing.deliveryCharge || 0) : 0;
  const securityDeposit = Number(eq.pricing.securityDeposit || 0);
  const estimatedTotal = couponQuote?.totalAmount ?? baseAmount + deliveryCharge + securityDeposit;

  const applyCoupon = async () => {
    if (!couponCode.trim()) return setCouponMessage('Enter a coupon code');
    try {
      const { data: result } = await api.post('/coupons/validate', {
        code: couponCode.trim().toUpperCase(),
        equipmentId: eq._id,
        startDate: parseDateTimeLocal(startDate).toISOString(),
        endDate: parseDateTimeLocal(endDate).toISOString(),
        quantity: billableQuantity,
        deliveryRequested,
      });
      setCouponQuote(result.data);
      setCouponCode(result.data.code);
      setCouponMessage(`Coupon applied: save ${formatCurrency(result.data.couponDiscount)}`);
    } catch (error) {
      setCouponQuote(null);
      setCouponMessage(error.response?.data?.message || 'Coupon could not be applied');
    }
  };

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
        ...(couponQuote ? { couponCode: couponQuote.code } : {}),
        startDate: parseDateTimeLocal(startDate).toISOString(),
        endDate: parseDateTimeLocal(endDate).toISOString(),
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
                <p className="text-2xl font-bold text-[#287A3D]">{formatCurrency(eq.pricing.amount * (1 - offerPercent / 100))}</p>
                {offerPercent > 0 && <p className="text-xs text-[#647067]"><span className="line-through">{formatCurrency(eq.pricing.amount)}</span> • {offerPercent}% OFF</p>}
                <p className="text-xs text-[#647067]">{unitLabel(eq.pricing.unit)}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {offerPercent > 0 && <span className="badge bg-[#EAF5E8] text-[#287A3D]">{offerPercent}% OFF • Save {formatCurrency(offerDiscount)} for this period</span>}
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
                      {owner.businessDetails?.businessName || 'Rental Partner'}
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
            {dateAvailability?.nextAvailableAt && unitSummary?.availableUnits === 0 && (
              <p className="mt-1 text-xs text-[#A66B3F]">Next availability: {new Date(dateAvailability.nextAvailableAt).toLocaleString()}</p>
            )}
            {availabilityError && <p className="mt-1 text-xs text-red-600">Could not check the selected dates. Booking will be rechecked when submitted.</p>}
            {dateAvailability?.availabilityCalendar?.length > 0 && (
              <div className="mt-3 rounded-lg border border-[#E3E9E1] p-3">
                <p className="mb-2 text-xs font-bold text-[#17221A]">Availability calendar · next 60 days</p>
                <div className="grid max-h-36 grid-cols-5 gap-1 overflow-y-auto sm:grid-cols-7">
                  {dateAvailability.availabilityCalendar.map((day) => {
                    const selected = startDate.slice(0, 10) === day.date;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        disabled={day.availableUnits === 0}
                        onClick={() => {
                          setStartDate(`${day.date}T08:00`);
                          setEndDate(`${day.date}T12:00`);
                        }}
                        className={`rounded-md px-1 py-1.5 text-center text-[10px] ${selected ? 'bg-[#287A3D] text-white' : day.availableUnits ? 'bg-[#EAF5E8] text-[#287A3D]' : 'cursor-not-allowed bg-red-50 text-red-400'}`}
                        title={`${day.availableUnits} unit(s) available`}
                      >
                        <span className="block">{new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })}</span>
                        <span>{day.availableUnits ? `${day.availableUnits} free` : 'Booked'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {(dateAvailability?.bookedSlots?.length > 0 || dateAvailability?.maintenanceSlots?.length > 0) && (
              <details className="mt-2 text-xs text-[#647067]">
                <summary className="cursor-pointer font-semibold">View booked and maintenance dates</summary>
                <ul className="mt-1 space-y-1">
                  {dateAvailability.bookedSlots.map((slot, index) => (
                    <li key={`${slot.equipmentUnitId}-${index}`}>
                      Booked: {new Date(slot.startDate).toLocaleString()} – {new Date(slot.endDate).toLocaleString()}
                    </li>
                  ))}
                  {dateAvailability.maintenanceSlots.map((slot, index) => (
                    <li key={`maintenance-${slot.equipmentUnitId}-${index}`}>
                      Maintenance: {new Date(slot.startDate).toLocaleString()} – {slot.endDate ? new Date(slot.endDate).toLocaleString() : 'unavailable'}
                    </li>
                  ))}
                </ul>
              </details>
            )}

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
                  Quantity ({eq.pricing.unit === 'ACRE' ? 'Acres' : eq.pricing.unit === 'DAY' ? 'Days' : eq.pricing.unit === 'WEEK' ? 'Weeks' : 'Hours'})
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
                  Rental duration: <strong className="text-[#17221A]">{billableQuantity} {eq.pricing.unit === 'DAY' ? 'day(s)' : eq.pricing.unit === 'WEEK' ? 'week(s)' : 'hour(s)'}</strong>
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

              {availableCoupons.length > 0 && (
                <div className="rounded-lg border border-[#E3E9E1] bg-[#F8FAF6] p-3">
                  <p className="mb-2 text-xs font-bold text-[#17221A]">Available coupons</p>
                  <div className="flex flex-wrap gap-2">
                    {availableCoupons.map((coupon) => (
                      <button key={coupon._id} type="button" onClick={() => { setCouponCode(coupon.code); setCouponQuote(null); setCouponMessage(''); }} className="badge border border-[#CFE5CF] bg-white text-[#287A3D]">
                        {coupon.code} • {coupon.discountPercent}% OFF
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <input aria-label="Coupon code" className="input-field uppercase" placeholder="Coupon code" value={couponCode} onChange={(event) => { setCouponCode(event.target.value.toUpperCase()); setCouponQuote(null); setCouponMessage(''); }} />
                <button type="button" className="btn-secondary shrink-0" onClick={applyCoupon}>Apply</button>
              </div>
              {couponMessage && <p role="status" className={`text-xs ${couponQuote ? 'text-[#287A3D]' : 'text-red-600'}`}>{couponMessage}</p>}

              <div className="rounded-xl bg-[#F8FAF6] border border-[#E3E9E1] p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#647067]">
                  <span>
                    {formatCurrency(eq.pricing.amount)} × {billableQuantity} {eq.pricing.unit.toLowerCase()}
                  </span>
                  <span className="font-medium text-[#17221A]">{formatCurrency(originalBaseAmount)}</span>
                </div>
                {offerDiscount > 0 && <div className="flex justify-between text-[#287A3D]"><span>Equipment offer ({offerPercent}%)</span><span>−{formatCurrency(offerDiscount)}</span></div>}
                {couponQuote?.couponDiscount > 0 && <div className="flex justify-between text-[#287A3D]"><span>Coupon ({couponQuote.code})</span><span>−{formatCurrency(couponQuote.couponDiscount)}</span></div>}
                <div className="flex justify-between text-[#647067]">
                  <span>Rental after discounts</span>
                  <span className="font-medium text-[#17221A]">{formatCurrency(couponQuote?.baseAmount ?? baseAmount)}</span>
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
