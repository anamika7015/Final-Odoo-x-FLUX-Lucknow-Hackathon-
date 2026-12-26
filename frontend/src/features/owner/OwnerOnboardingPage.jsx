import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { useDispatch } from 'react-redux';
import { api } from '@/services/api';
import { setUser } from '@/app/store';
import { PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';

const STEPS = ['Personal', 'Business', 'Address', 'Tax & Docs', 'Payout', 'Review'];

export function OwnerOnboardingPage() {
  const queryClient = useQueryClient();
  const dispatch = useDispatch();
  const [step, setStep] = useState(1);
  const { data: profile } = useQuery({
    queryKey: ['owner-profile'],
    queryFn: async () => (await api.get('/owners/me')).data.data,
  });

  const [form, setForm] = useState({
    name: '',
    phone: '',
    alternatePhone: '',
    businessDetails: { businessName: '', legalBusinessName: '', businessType: 'Individual', description: '', phone: '', email: '' },
    address: { street: '', village: '', district: 'Indore', state: 'Madhya Pradesh', pincode: '', serviceRadiusKm: 30, lat: '', lng: '' },
    taxDetails: { gstRegistered: false, gstin: '', pan: '' },
    payoutDetails: { accountHolderName: '', bankName: '', accountNumber: '', confirmAccountNumber: '', ifscCode: '', upiId: '', preferredMethod: 'BANK' },
    termsAccepted: false,
  });

  useEffect(() => {
    if (profile) {
      setForm((prev) => ({
        ...prev,
        name: profile.user?.name || '',
        phone: profile.user?.phone || '',
        alternatePhone: profile.alternatePhone || '',
        businessDetails: { ...prev.businessDetails, ...(profile.businessDetails || {}) },
        address: {
          ...prev.address,
          ...(profile.address || {}),
          lat: profile.address?.location?.coordinates?.[1] ?? prev.address.lat,
          lng: profile.address?.location?.coordinates?.[0] ?? prev.address.lng,
        },
        taxDetails: { ...prev.taxDetails, ...(profile.taxDetails || {}) },
        payoutDetails: {
          ...prev.payoutDetails,
          accountHolderName: profile.encryptedPayoutDetails?.accountHolderName || '',
          bankName: profile.encryptedPayoutDetails?.bankName || '',
          ifscCode: profile.encryptedPayoutDetails?.ifscCode || '',
          upiId: profile.encryptedPayoutDetails?.upiId || '',
          preferredMethod: profile.encryptedPayoutDetails?.preferredMethod || 'BANK',
        },
        termsAccepted: Boolean(profile.termsAccepted),
      }));
    }
  }, [profile]);

  const saveMutation = useMutation({
    mutationFn: (payload) => api.post('/owners/profile', payload),
    onSuccess: (res, vars) => {
      if (res.data?.data?.user) dispatch(setUser(res.data.data.user));
      toast.success(vars.submitForVerification ? 'Submitted for Super Admin verification!' : 'Draft saved');
      queryClient.invalidateQueries({ queryKey: ['owner-profile'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to save onboarding details'),
  });

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Location is not supported by this browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((current) => ({
          ...current,
          address: { ...current.address, lat: coords.latitude, lng: coords.longitude },
        }));
        toast.success('Current business location added to your profile');
      },
      () => toast.error('Could not access location. Check your browser permission and try again.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const saveStep = (submit = false) => {
    saveMutation.mutate({
      ...form,
      onboardingStep: step,
      submitForVerification: submit,
    });
  };

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Business Profile & Onboarding"
        description="Complete all steps and submit for Super Admin verification before publishing equipment."
        actions={profile?.verificationStatus && <StatusBadge status={profile.verificationStatus} />}
      />

      {profile?.rejectionReason && (
        <div className="rounded-xl border border-[#DC2626]/30 bg-red-50 p-4 text-sm text-[#DC2626]">
          <strong>Correction required:</strong> {profile.rejectionReason}
        </div>
      )}

      {/* Progress indicator */}
      <div className="grid grid-cols-6 gap-2">
        {STEPS.map((label, idx) => {
          const s = idx + 1;
          const active = s === step;
          const done = s < step;
          return (
            <button
              key={label}
              onClick={() => setStep(s)}
              className={`rounded-lg border px-2 py-2 text-center text-xs font-semibold transition ${
                active
                  ? 'border-[#287A3D] bg-[#EAF5E8] text-[#287A3D]'
                  : done
                    ? 'border-[#287A3D]/40 bg-white text-[#287A3D]'
                    : 'border-[#E3E9E1] bg-white text-[#647067]'
              }`}
            >
              {s}. {label}
            </button>
          );
        })}
      </div>

      <div className="card p-6 space-y-4">
        {step === 1 && (
          <div className="space-y-3">
            <h3 className="font-bold text-[#17221A]">Step 1: Personal Contact</h3>
            <input aria-label="Full name" placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
            <input aria-label="Account email" value={profile?.user?.email || ''} readOnly className="input-field bg-[#F8FAF6] text-[#647067]" />
            <input aria-label="Mobile number" placeholder="Mobile number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field" />
            <input
              placeholder="Alternate Mobile Number (optional)"
              value={form.alternatePhone}
              onChange={(e) => setForm({ ...form, alternatePhone: e.target.value })}
              className="input-field"
            />
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <h3 className="sm:col-span-2 font-bold text-[#17221A]">Step 2: Business Information</h3>
            <input placeholder="Shop / Business Name" value={form.businessDetails.businessName} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, businessName: e.target.value } })} className="input-field" />
            <input placeholder="Legal Business Name" value={form.businessDetails.legalBusinessName} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, legalBusinessName: e.target.value } })} className="input-field" />
            <select value={form.businessDetails.businessType} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, businessType: e.target.value } })} className="input-field">
              {['Individual', 'Proprietorship', 'Partnership', 'LLP', 'Private Limited', 'Other'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input placeholder="Business Phone" value={form.businessDetails.phone} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, phone: e.target.value } })} className="input-field" />
            <input placeholder="Business Email" value={form.businessDetails.email} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, email: e.target.value } })} className="input-field sm:col-span-2" />
            <textarea rows="3" placeholder="Business Description" value={form.businessDetails.description} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, description: e.target.value } })} className="input-field sm:col-span-2" />
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <h3 className="sm:col-span-2 font-bold text-[#17221A]">Step 3: Business Address & Service Area</h3>
            <input placeholder="Street Address" value={form.address.street} onChange={(e) => setForm({ ...form, address: { ...form.address, street: e.target.value } })} className="input-field sm:col-span-2" />
            <input placeholder="Village / City" value={form.address.village} onChange={(e) => setForm({ ...form, address: { ...form.address, village: e.target.value } })} className="input-field" />
            <input placeholder="District" value={form.address.district} onChange={(e) => setForm({ ...form, address: { ...form.address, district: e.target.value } })} className="input-field" />
            <input placeholder="State" value={form.address.state} onChange={(e) => setForm({ ...form, address: { ...form.address, state: e.target.value } })} className="input-field" />
            <input placeholder="Pincode" value={form.address.pincode} onChange={(e) => setForm({ ...form, address: { ...form.address, pincode: e.target.value } })} className="input-field" />
            <input type="number" placeholder="Service Radius (km)" value={form.address.serviceRadiusKm} onChange={(e) => setForm({ ...form, address: { ...form.address, serviceRadiusKm: Number(e.target.value) } })} className="input-field" />
            <div className="sm:col-span-2 flex items-center justify-between gap-3 rounded-lg bg-[#F8FAF6] p-3">
              <span className="text-xs text-[#647067]">
                {form.address.lat !== '' && form.address.lng !== ''
                  ? `Location saved (${Number(form.address.lat).toFixed(4)}, ${Number(form.address.lng).toFixed(4)})`
                  : 'Add your business location for nearby equipment discovery.'}
              </span>
              <button type="button" onClick={detectLocation} className="btn-secondary shrink-0">Use Current Location</button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <h3 className="font-bold text-[#17221A]">Step 4: Tax & Verification Details</h3>
            <label className="flex items-center gap-2 text-sm text-[#17221A]">
              <input type="checkbox" checked={form.taxDetails.gstRegistered} onChange={(e) => setForm({ ...form, taxDetails: { ...form.taxDetails, gstRegistered: e.target.checked } })} />
              GST Registered Business
            </label>
            {form.taxDetails.gstRegistered && (
              <input placeholder="GSTIN (15 characters)" value={form.taxDetails.gstin} onChange={(e) => setForm({ ...form, taxDetails: { ...form.taxDetails, gstin: e.target.value.toUpperCase() } })} className="input-field" />
            )}
            <input placeholder="PAN (optional)" value={form.taxDetails.pan} onChange={(e) => setForm({ ...form, taxDetails: { ...form.taxDetails, pan: e.target.value.toUpperCase() } })} className="input-field" />
            <p className="text-xs text-[#647067]">PAN, GSTIN, and uploaded certificates are stored privately and never exposed through public APIs.</p>
          </div>
        )}

        {step === 5 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <h3 className="sm:col-span-2 font-bold text-[#17221A]">Step 5: Encrypted Payout Details</h3>
            <input placeholder="Account Holder Name" value={form.payoutDetails.accountHolderName} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, accountHolderName: e.target.value } })} className="input-field" />
            <input placeholder="Bank Name" value={form.payoutDetails.bankName} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, bankName: e.target.value } })} className="input-field" />
            <input placeholder="Account Number" value={form.payoutDetails.accountNumber} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, accountNumber: e.target.value } })} className="input-field" />
            <input placeholder="Confirm Account Number" value={form.payoutDetails.confirmAccountNumber} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, confirmAccountNumber: e.target.value } })} className="input-field" />
            <input placeholder="IFSC Code" value={form.payoutDetails.ifscCode} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, ifscCode: e.target.value.toUpperCase() } })} className="input-field" />
            <input placeholder="UPI ID (optional)" value={form.payoutDetails.upiId} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, upiId: e.target.value } })} className="input-field" />
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h3 className="font-bold text-[#17221A]">Step 6: Review & Submit</h3>
            <div className="rounded-xl bg-[#F8FAF6] border border-[#E3E9E1] p-4 text-sm space-y-1">
              <p><strong>Business:</strong> {form.businessDetails.businessName || '—'} ({form.businessDetails.businessType})</p>
              <p><strong>Location:</strong> {form.address.village}, {form.address.district}, {form.address.state}</p>
              <p><strong>Service Radius:</strong> {form.address.serviceRadiusKm} km</p>
              <p><strong>Bank:</strong> {form.payoutDetails.bankName || '—'} {form.payoutDetails.ifscCode ? `(${form.payoutDetails.ifscCode})` : ''}</p>
            </div>
            <label className="flex items-start gap-2 text-sm text-[#17221A]">
              <input type="checkbox" checked={form.termsAccepted} onChange={(e) => setForm({ ...form, termsAccepted: e.target.checked })} className="mt-1" />
              I confirm that the business details submitted are accurate and agree to Dharti Agri Rental partner terms.
            </label>
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-[#E3E9E1]">
          <button disabled={step === 1} onClick={() => setStep((s) => s - 1)} className="btn-secondary">
            <ChevronLeft className="h-4 w-4" /> Previous
          </button>
          <div className="flex gap-2">
            <button onClick={() => saveStep(false)} className="btn-secondary">Save Draft</button>
            {step < 6 ? (
              <button onClick={() => setStep((s) => s + 1)} className="btn-primary">
                Next <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button disabled={!form.termsAccepted || saveMutation.isPending} onClick={() => saveStep(true)} className="btn-primary">
                <CheckCircle2 className="h-4 w-4" /> Submit for Verification
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
