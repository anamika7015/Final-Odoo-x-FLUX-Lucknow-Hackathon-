import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Building2, Camera, KeyRound, LocateFixed, MapPin, Pencil, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { clearAuth, setUser } from '@/app/store';
import { disconnectSocket } from '@/services/socket';
import { PageHeader, LoadingSkeleton } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatDateTime } from '@/lib/utils';

const EMPTY_FORM = {
  name: '',
  phone: '',
  alternatePhone: '',
  businessDetails: {
    businessName: '',
    legalBusinessName: '',
    businessType: 'Individual',
    category: '',
    description: '',
    phone: '',
    email: '',
  },
  address: {
    street: '',
    village: '',
    district: '',
    state: '',
    pincode: '',
    googleMapsLink: '',
    serviceRadiusKm: 25,
    lat: '',
    lng: '',
  },
  taxDetails: { gstRegistered: false, gstin: '', pan: '' },
  payoutDetails: {
    accountHolderName: '',
    bankName: '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifscCode: '',
    upiId: '',
    preferredMethod: 'BANK',
  },
  serviceAreas: '',
};

function profileToForm(profile) {
  return {
    ...EMPTY_FORM,
    name: profile?.user?.name || '',
    phone: profile?.user?.phone || '',
    alternatePhone: profile?.alternatePhone || '',
    businessDetails: { ...EMPTY_FORM.businessDetails, ...(profile?.businessDetails || {}) },
    address: {
      ...EMPTY_FORM.address,
      ...(profile?.address || {}),
      lat: profile?.address?.locationCaptured ? profile.address.location?.coordinates?.[1] ?? '' : '',
      lng: profile?.address?.locationCaptured ? profile.address.location?.coordinates?.[0] ?? '' : '',
    },
    taxDetails: { ...EMPTY_FORM.taxDetails, ...(profile?.taxDetails || {}) },
    payoutDetails: {
      ...EMPTY_FORM.payoutDetails,
      accountHolderName: profile?.encryptedPayoutDetails?.accountHolderName || '',
      bankName: profile?.encryptedPayoutDetails?.bankName || '',
      ifscCode: profile?.encryptedPayoutDetails?.ifscCode || '',
      upiId: profile?.encryptedPayoutDetails?.upiId || '',
      preferredMethod: profile?.encryptedPayoutDetails?.preferredMethod || 'BANK',
    },
    serviceAreas: (profile?.serviceAreas || []).join(', '),
  };
}

function Field({ label, children, className = '' }) {
  return (
    <label className={`block text-xs font-semibold text-[#17221A] ${className}`}>
      {label}
      {children}
    </label>
  );
}

function TextInput({ label, value, onChange, type = 'text', required = false, ...props }) {
  return (
    <Field label={label}>
      <input
        type={type}
        value={value ?? ''}
        onChange={onChange}
        required={required}
        className="input-field mt-1"
        {...props}
      />
    </Field>
  );
}

export function OwnerOnboardingPage() {
  const queryClient = useQueryClient();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const avatarInputRef = useRef(null);
  const [editing, setEditing] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const updateAddressField = (field, value) => {
    setForm((current) => ({
      ...current,
      address: {
        ...current.address,
        [field]: value,
        ...(['street', 'village', 'district', 'state', 'pincode'].includes(field) ? { lat: '', lng: '' } : {}),
      },
    }));
  };

  const { data: profile, isLoading, isError } = useQuery({
    queryKey: ['owner-profile'],
    queryFn: async () => (await api.get('/owners/me')).data.data,
  });
  const { data: listings = [], isLoading: listingsLoading, isError: listingsFailed } = useQuery({
    queryKey: ['owner-equipment'],
    queryFn: async () => (await api.get('/owners/equipment')).data.data,
  });

  useEffect(() => {
    if (profile) setForm(profileToForm(profile));
  }, [profile]);

  const saveMutation = useMutation({
    mutationFn: (payload) => api.patch('/owners/me', payload),
    onSuccess: (res) => {
      if (res.data?.data?.user) dispatch(setUser(res.data.data.user));
      queryClient.setQueryData(['owner-profile'], res.data.data);
      queryClient.invalidateQueries({ queryKey: ['owner-equipment'] });
      setEditing(false);
      toast.success('Profile changes saved');
    },
    onError: (err) => {
      const firstIssue = err.response?.data?.errors?.[0];
      toast.error(firstIssue ? `${firstIssue.field}: ${firstIssue.message}` : err.response?.data?.message || 'Could not save profile changes');
    },
  });

  const avatarMutation = useMutation({
    mutationFn: (file) => {
      const body = new FormData();
      body.append('avatar', file);
      return api.post('/owners/profile/avatar', body);
    },
    onSuccess: (res) => {
      dispatch(setUser({ ...profile?.user, avatar: res.data.data.avatar }));
      queryClient.invalidateQueries({ queryKey: ['owner-profile'] });
      toast.success('Profile picture updated');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not update profile picture'),
  });

  const passwordMutation = useMutation({
    mutationFn: (payload) => api.post('/auth/change-password', payload),
    onSuccess: () => {
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordOpen(false);
      toast.success('Password changed successfully');
      disconnectSocket();
      dispatch(clearAuth());
      navigate('/login', { replace: true });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not change password'),
  });

  if (isLoading) return <LoadingSkeleton rows={5} />;

  const user = profile?.user || {};
  const ownerAddress = profile?.address || {};
  const business = profile?.businessDetails || {};
  const payout = profile?.encryptedPayoutDetails || {};
  const handleSave = (event) => {
    event.preventDefault();
    if ((form.address.lat === '') !== (form.address.lng === '')) {
      toast.error('Enter both latitude and longitude, or use your current location');
      return;
    }
    const { lat, lng, ...addressFields } = form.address;
    const { accountNumber, confirmAccountNumber, ...payoutFields } = form.payoutDetails;
    saveMutation.mutate({
      name: form.name,
      phone: form.phone,
      alternatePhone: form.alternatePhone,
      businessDetails: form.businessDetails,
      address: {
        ...addressFields,
        ...(lat !== '' && lng !== '' ? { lat: Number(lat), lng: Number(lng) } : {}),
      },
      taxDetails: form.taxDetails,
      payoutDetails: {
        ...payoutFields,
        ...(accountNumber ? { accountNumber, confirmAccountNumber } : {}),
      },
      serviceAreas: form.serviceAreas.split(',').map((area) => area.trim()).filter(Boolean),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="View and update your personal, business, address and payout information."
        actions={
          <button type="button" onClick={() => setEditing(true)} disabled={isError} className="btn-primary disabled:opacity-50">
            <Pencil className="h-4 w-4" /> Edit Profile
          </button>
        }
      />

      {isError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Could not load your profile. Refresh the page and try again.
        </div>
      )}

      <section className="card p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative h-20 w-20 shrink-0">
            {user.avatar ? (
              <img src={user.avatar} alt={`${user.name || 'Owner'} profile`} className="h-20 w-20 rounded-full object-cover" />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#EAF5E8] text-2xl font-bold text-[#287A3D]">
                {user.name?.charAt(0)?.toUpperCase() || 'O'}
              </div>
            )}
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={avatarMutation.isPending}
              className="absolute -bottom-1 -right-1 rounded-full border border-[#E3E9E1] bg-white p-2 text-[#287A3D] shadow-sm hover:bg-[#EAF5E8]"
              aria-label="Change profile picture"
            >
              <Camera className="h-4 w-4" />
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file && file.size > 5 * 1024 * 1024) {
                  toast.error('Profile image must be 5 MB or smaller');
                } else if (file) {
                  avatarMutation.mutate(file);
                }
                event.target.value = '';
              }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold text-[#17221A]">{user.name || 'Rental Owner'}</h2>
            <p className="mt-1 break-all text-sm text-[#647067]">{user.email || '—'}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={user.accountStatus || 'ACTIVE'} />
              <span className="text-xs text-[#647067]">
                Joined {user.createdAt ? formatDateTime(user.createdAt) : '—'}
              </span>
            </div>
          </div>
          {avatarMutation.isPending && <span className="text-xs text-[#647067]" role="status">Uploading photo…</span>}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-[#17221A]">
            <ShieldCheck className="h-5 w-5 text-[#287A3D]" /> Personal Information
          </h2>
          <dl className="space-y-3 text-sm">
            <ProfileRow label="Full name" value={user.name} />
            <ProfileRow label="Email" value={user.email} />
            <ProfileRow label="Phone" value={user.phone} />
            <ProfileRow label="Alternate phone" value={profile?.alternatePhone} />
            <ProfileRow label="Account status" value={user.accountStatus || 'ACTIVE'} />
          </dl>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-[#17221A]">
            <Building2 className="h-5 w-5 text-[#287A3D]" /> Business Information
          </h2>
          <dl className="space-y-3 text-sm">
            <ProfileRow label="Business name" value={business.businessName} />
            <ProfileRow label="Legal name" value={business.legalBusinessName} />
            <ProfileRow label="Business type" value={business.businessType} />
            <ProfileRow label="Business category" value={business.category} />
            <ProfileRow label="Business phone" value={business.phone} />
            <ProfileRow label="Business email" value={business.email} />
            <ProfileRow label="Description" value={business.description} />
          </dl>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-[#17221A]">
            <MapPin className="h-5 w-5 text-[#287A3D]" /> Business Address & Rentals
          </h2>
          <dl className="space-y-3 text-sm">
            <ProfileRow label="Address" value={[ownerAddress.street, ownerAddress.village].filter(Boolean).join(', ')} />
            <ProfileRow label="District / State" value={[ownerAddress.district, ownerAddress.state, ownerAddress.pincode].filter(Boolean).join(', ')} />
            <ProfileRow label="Last synchronized current location" value={profile?.currentLocation?.address?.formatted} />
            <ProfileRow label="Location updated" value={profile?.currentLocation?.capturedAt ? formatDateTime(profile.currentLocation.capturedAt) : ''} />
            <ProfileRow label="Service radius" value={ownerAddress.serviceRadiusKm ? `${ownerAddress.serviceRadiusKm} km` : ''} />
            <ProfileRow label="Map coordinates" value={ownerAddress.locationCaptured && ownerAddress.location?.coordinates?.length === 2 ? `${ownerAddress.location.coordinates[1]}, ${ownerAddress.location.coordinates[0]}` : ''} />
            <ProfileRow
              label="Google Maps link"
              value={ownerAddress.googleMapsLink ? (
                <a href={ownerAddress.googleMapsLink} target="_blank" rel="noreferrer" className="text-[#287A3D] hover:underline">
                  Open map
                </a>
              ) : ''}
            />
            <ProfileRow label="Service areas" value={(profile?.serviceAreas || []).join(', ')} />
            <ProfileRow
              label="Equipment listings"
              value={listingsFailed ? 'Could not load listings' : listingsLoading ? 'Loading…' : String(listings.length)}
            />
            <ProfileRow
              label="Rental listings"
              value={listingsFailed ? 'Could not load listings' : listingsLoading ? 'Loading…' : listings.map((item) => item.name).join(', ')}
            />
          </dl>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-[#17221A]">
            <KeyRound className="h-5 w-5 text-[#287A3D]" /> Tax, Payout & Security
          </h2>
          <dl className="space-y-3 text-sm">
            <ProfileRow label="GST registered" value={profile?.taxDetails?.gstRegistered ? 'Yes' : 'No'} />
            <ProfileRow label="GSTIN" value={profile?.taxDetails?.gstin} />
            <ProfileRow label="PAN" value={profile?.taxDetails?.pan} />
            <ProfileRow label="Payout bank" value={payout.bankName} />
            <ProfileRow label="Account holder" value={payout.accountHolderName} />
            <ProfileRow label="Account number" value={payout.accountNumberMasked} />
            <ProfileRow label="IFSC" value={payout.ifscCode} />
            <ProfileRow label="UPI ID" value={payout.upiId} />
            <ProfileRow label="Preferred payout method" value={payout.preferredMethod} />
            <ProfileRow label="Registered on" value={user.createdAt ? formatDateTime(user.createdAt) : ''} />
          </dl>
          <button type="button" onClick={() => setPasswordOpen(true)} className="btn-secondary mt-5 w-full sm:w-auto">
            Change Password
          </button>
        </section>
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17221A]/50 p-3 sm:p-6"
          onMouseDown={(event) => event.target === event.currentTarget && setEditing(false)}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="owner-edit-title" className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="owner-edit-title" className="text-xl font-bold text-[#17221A]">Edit My Profile</h2>
                <p className="mt-1 text-sm text-[#647067]">Update your contact, business, address and payout details.</p>
              </div>
              <button type="button" onClick={() => setEditing(false)} className="rounded-lg p-2 text-[#647067] hover:bg-[#F8FAF6]" aria-label="Close profile editor">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <h3 className="sm:col-span-2 font-bold text-[#17221A]">Personal & Business</h3>
                <TextInput label="Full name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <TextInput label="Email address" type="email" value={user.email} readOnly />
                <TextInput label="Phone number" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                <TextInput label="Alternate phone" value={form.alternatePhone} onChange={(e) => setForm({ ...form, alternatePhone: e.target.value })} />
                <TextInput label="Business name" required value={form.businessDetails.businessName} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, businessName: e.target.value } })} />
                <TextInput label="Legal business name" value={form.businessDetails.legalBusinessName} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, legalBusinessName: e.target.value } })} />
                <Field label="Business type">
                  <select value={form.businessDetails.businessType} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, businessType: e.target.value } })} className="input-field mt-1">
                    {['Individual', 'Proprietorship', 'Partnership', 'LLP', 'Private Limited', 'Other'].map((type) => <option key={type}>{type}</option>)}
                  </select>
                </Field>
                <TextInput label="Business category" value={form.businessDetails.category} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, category: e.target.value } })} />
                <TextInput label="Business phone" value={form.businessDetails.phone} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, phone: e.target.value } })} />
                <TextInput label="Business email" type="email" value={form.businessDetails.email} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, email: e.target.value } })} />
                <Field label="Business description" className="sm:col-span-2">
                  <textarea rows={3} maxLength={1500} value={form.businessDetails.description} onChange={(e) => setForm({ ...form, businessDetails: { ...form.businessDetails, description: e.target.value } })} className="input-field mt-1" />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <h3 className="sm:col-span-2 font-bold text-[#17221A]">Business Address & Rental Area</h3>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    disabled={locating}
                    onClick={() => {
                      if (!navigator.geolocation) {
                        toast.error('Location is not supported by this browser');
                        return;
                      }
                      setLocating(true);
                      navigator.geolocation.getCurrentPosition(
                        async ({ coords }) => {
                          try {
                            const response = await api.patch('/location/current', {
                              lat: coords.latitude,
                              lng: coords.longitude,
                              accuracy: coords.accuracy,
                            });
                            const detected = response.data.data.address || {};
                            setForm((current) => ({
                              ...current,
                              address: {
                                ...current.address,
                                lat: coords.latitude,
                                lng: coords.longitude,
                                street: detected.formatted || current.address.street,
                                village: detected.village || current.address.village,
                                district: detected.district || current.address.district,
                                state: detected.state || current.address.state,
                                pincode: detected.pincode || current.address.pincode,
                              },
                            }));
                            toast.success(detected.formatted ? `Address detected: ${detected.formatted}` : 'Current location synchronized');
                          } catch (error) {
                            toast.error(error.response?.data?.message || 'Location was detected but address could not be synchronized');
                          } finally {
                            setLocating(false);
                          }
                        },
                        (error) => {
                          setLocating(false);
                          toast.error(error.code === error.PERMISSION_DENIED
                            ? 'Allow location access in your browser to use this feature'
                            : 'Could not detect your location. Enter it manually.');
                        },
                        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
                      );
                    }}
                    className="btn-secondary"
                  >
                    <LocateFixed className="h-4 w-4" /> {locating ? 'Detecting…' : 'Use current location'}
                  </button>
                </div>
                <TextInput label="Street address" required value={form.address.street} onChange={(e) => updateAddressField('street', e.target.value)} />
                <TextInput label="Village / city" required value={form.address.village} onChange={(e) => updateAddressField('village', e.target.value)} />
                <TextInput label="District" required value={form.address.district} onChange={(e) => updateAddressField('district', e.target.value)} />
                <TextInput label="State" required value={form.address.state} onChange={(e) => updateAddressField('state', e.target.value)} />
                <TextInput label="Pincode" required pattern="\d{6}" value={form.address.pincode} onChange={(e) => updateAddressField('pincode', e.target.value)} />
                <TextInput label="Google Maps link" type="url" value={form.address.googleMapsLink} onChange={(e) => updateAddressField('googleMapsLink', e.target.value)} />
                <TextInput label="Latitude" type="number" step="any" min="-90" max="90" value={form.address.lat} onChange={(e) => setForm({ ...form, address: { ...form.address, lat: e.target.value } })} />
                <TextInput label="Longitude" type="number" step="any" min="-180" max="180" value={form.address.lng} onChange={(e) => setForm({ ...form, address: { ...form.address, lng: e.target.value } })} />
                <TextInput label="Service radius (km)" type="number" min="1" max="500" value={form.address.serviceRadiusKm} onChange={(e) => setForm({ ...form, address: { ...form.address, serviceRadiusKm: Number(e.target.value) } })} />
                <TextInput label="Service areas (comma separated)" value={form.serviceAreas} onChange={(e) => setForm({ ...form, serviceAreas: e.target.value })} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <h3 className="sm:col-span-2 font-bold text-[#17221A]">Tax & Payout Information</h3>
                <label className="flex items-center gap-2 text-sm text-[#17221A] sm:col-span-2">
                  <input type="checkbox" checked={form.taxDetails.gstRegistered} onChange={(e) => setForm({ ...form, taxDetails: { ...form.taxDetails, gstRegistered: e.target.checked } })} />
                  GST registered business
                </label>
                {form.taxDetails.gstRegistered && (
                  <TextInput label="GSTIN" value={form.taxDetails.gstin} onChange={(e) => setForm({ ...form, taxDetails: { ...form.taxDetails, gstin: e.target.value.toUpperCase() } })} />
                )}
                <TextInput label="PAN" value={form.taxDetails.pan} onChange={(e) => setForm({ ...form, taxDetails: { ...form.taxDetails, pan: e.target.value.toUpperCase() } })} />
                <TextInput label="Account holder" value={form.payoutDetails.accountHolderName} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, accountHolderName: e.target.value } })} />
                <TextInput label="Bank name" value={form.payoutDetails.bankName} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, bankName: e.target.value } })} />
                <TextInput label="IFSC" value={form.payoutDetails.ifscCode} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, ifscCode: e.target.value.toUpperCase() } })} />
                <TextInput label="UPI ID" value={form.payoutDetails.upiId} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, upiId: e.target.value } })} />
                <Field label="Preferred payout method">
                  <select value={form.payoutDetails.preferredMethod} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, preferredMethod: e.target.value } })} className="input-field mt-1">
                    <option value="BANK">Bank account</option>
                    <option value="UPI">UPI</option>
                  </select>
                </Field>
                <TextInput label="New bank account number (leave blank to keep saved)" value={form.payoutDetails.accountNumber} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, accountNumber: e.target.value } })} />
                <TextInput label="Confirm new account number" value={form.payoutDetails.confirmAccountNumber} onChange={(e) => setForm({ ...form, payoutDetails: { ...form.payoutDetails, confirmAccountNumber: e.target.value } })} />
                <p className="text-xs text-[#647067] sm:col-span-2">Saved account numbers are encrypted and only the masked value is displayed.</p>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E3E9E1] pt-4">
                <button type="button" onClick={() => setEditing(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saveMutation.isPending} className="btn-primary">
                  {saveMutation.isPending ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {passwordOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#17221A]/50 p-3">
          <section role="dialog" aria-modal="true" aria-labelledby="change-password-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 id="change-password-title" className="text-lg font-bold text-[#17221A]">Change Password</h2>
              <button type="button" onClick={() => setPasswordOpen(false)} aria-label="Close change password dialog"><X className="h-5 w-5" /></button>
            </div>
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (passwords.newPassword !== passwords.confirmPassword) {
                  toast.error('New passwords do not match');
                  return;
                }
                passwordMutation.mutate({
                  currentPassword: passwords.currentPassword,
                  newPassword: passwords.newPassword,
                });
              }}
            >
              <TextInput label="Current password" type="password" required value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} autoComplete="current-password" />
              <TextInput label="New password" type="password" required minLength={8} value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} autoComplete="new-password" />
              <TextInput label="Confirm new password" type="password" required minLength={8} value={passwords.confirmPassword} onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })} autoComplete="new-password" />
              <button type="submit" disabled={passwordMutation.isPending} className="btn-primary w-full">
                {passwordMutation.isPending ? 'Updating…' : 'Update Password'}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function ProfileRow({ label, value }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-[#E3E9E1]/70 pb-2 sm:flex-row sm:justify-between sm:gap-4">
      <dt className="shrink-0 text-xs text-[#647067]">{label}</dt>
      <dd className="break-words text-sm font-medium text-[#17221A] sm:text-right">{value || '—'}</dd>
    </div>
  );
}
