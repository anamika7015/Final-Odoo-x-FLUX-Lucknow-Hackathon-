import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useDispatch } from 'react-redux';
import { api } from '@/services/api';
import { LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { setUser } from '@/app/store';
import { formatDateTime } from '@/lib/utils';

export function FarmerProfilePage() {
  const queryClient = useQueryClient();
  const dispatch = useDispatch();
  const [fieldErrors, setFieldErrors] = useState({});
  const [locating, setLocating] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['farmer-profile'],
    queryFn: async () => (await api.get('/farmers/profile')).data.data,
  });

  const [form, setForm] = useState({
    name: '',
    phone: '',
    village: '',
    district: 'Indore',
    state: 'Madhya Pradesh',
    pincode: '',
    totalLandAreaAcres: '',
    preferredLanguage: 'en',
    preferredCrops: [],
    farmDetails: '',
    lat: '',
    lng: '',
  });

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Location is not supported by this browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const response = await api.patch('/location/current', {
            lat: coords.latitude,
            lng: coords.longitude,
            accuracy: coords.accuracy,
          });
          const currentLocation = response.data.data;
          const address = currentLocation.address || {};
          setForm((current) => ({
            ...current,
            lat: coords.latitude,
            lng: coords.longitude,
            village: address.village || current.village,
            district: address.district || current.district,
            state: address.state || current.state,
            pincode: address.pincode || current.pincode,
          }));
          toast.success(address.formatted ? `Address detected: ${address.formatted}` : 'Current location synchronized');
        } catch (error) {
          toast.error(error.response?.data?.message || 'Location was detected but address could not be synchronized');
        } finally {
          setLocating(false);
        }
      },
      (error) => {
        setLocating(false);
        toast.error(        error.code === error.PERMISSION_DENIED
          ? 'Allow location access in your browser and try again.'
          : 'Could not detect your location. Please try again.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
    setLocating(true);
  };

  useEffect(() => {
    if (data) {
      setForm({
        name: data.user?.name || '',
        phone: data.user?.phone || '',
        village: data.profile?.village || '',
        district: data.profile?.district || 'Indore',
        state: data.profile?.state || 'Madhya Pradesh',
        pincode: data.profile?.pincode || '',
        totalLandAreaAcres: data.profile?.totalLandAreaAcres || '',
        preferredLanguage: data.profile?.preferredLanguage || 'en',
        preferredCrops: data.profile?.preferredCrops || [],
        farmDetails: data.profile?.farmDetails || '',
        lat: data.profile?.location?.coordinates?.[1] ?? '',
        lng: data.profile?.location?.coordinates?.[0] ?? '',
      });
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: (payload) => api.patch('/farmers/profile', payload),
    onSuccess: (res) => {
      if (res.data?.data?.user) dispatch(setUser(res.data.data.user));
      queryClient.setQueryData(['farmer-profile'], res.data.data);
      toast.success('Farmer profile saved');
      queryClient.invalidateQueries({ queryKey: ['farmer-profile'] });
    },
    onError: (err) => {
      const errors = err.response?.data?.errors || [];
      setFieldErrors(Object.fromEntries(errors.map((item) => [item.field, item.message])));
      toast.error(errors[0]?.message || err.response?.data?.message || 'Could not save your profile');
    },
  });

  if (isLoading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="max-w-2xl">
      <PageHeader title="Farmer Profile" description="Keep your mobile number and village address updated for equipment dispatch." />
      {isError && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>Could not load your profile. Your saved details are not available yet.</span>
          <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button>
        </div>
      )}
      {data?.profile?.currentLocation?.address?.formatted && (
        <div className="mb-4 rounded-xl border border-[#E3E9E1] bg-white p-4 text-sm">
          <p className="font-semibold text-[#17221A]">Last synchronized current location</p>
          <p className="mt-1 text-[#647067]">{data.profile.currentLocation.address.formatted}</p>
          <p className="mt-1 text-xs text-[#647067]">
            Updated {formatDateTime(data.profile.currentLocation.capturedAt)}
          </p>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFieldErrors({});
          const { lat, lng, ...profileFields } = form;
          saveMutation.mutate({
            ...profileFields,
            preferredCrops: form.preferredCrops.filter(Boolean),
            totalLandAreaAcres: form.totalLandAreaAcres === '' ? undefined : Number(form.totalLandAreaAcres),
            ...(lat !== '' && lng !== '' ? { lat: Number(lat), lng: Number(lng) } : {}),
          });
        }}
        className="card p-6 space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Full Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field mt-1" />
            {fieldErrors.name && <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>}
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Mobile Number (India)</label>
            <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="9826012345" className="input-field mt-1" />
            {fieldErrors.phone && <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p>}
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Village / City</label>
            <input required value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} className="input-field mt-1" />
            {fieldErrors.village && <p className="mt-1 text-xs text-red-600">{fieldErrors.village}</p>}
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">District</label>
            <input required value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="input-field mt-1" />
            {fieldErrors.district && <p className="mt-1 text-xs text-red-600">{fieldErrors.district}</p>}
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">State</label>
            <input required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input-field mt-1" />
            {fieldErrors.state && <p className="mt-1 text-xs text-red-600">{fieldErrors.state}</p>}
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Pincode</label>
            <input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} placeholder="453115" className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Total Land Area (Acres)</label>
            <input type="number" step="0.1" value={form.totalLandAreaAcres} onChange={(e) => setForm({ ...form, totalLandAreaAcres: e.target.value })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Preferred Language</label>
            <select value={form.preferredLanguage} onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })} className="input-field mt-1">
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#17221A]">Preferred Crops (comma separated)</label>
            <input
              value={form.preferredCrops.join(', ')}
              onChange={(e) => setForm({ ...form, preferredCrops: e.target.value.split(',').map((crop) => crop.trim()) })}
              placeholder="Wheat, soybean, rice"
              className="input-field mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#17221A]">Farm Details</label>
            <textarea value={form.farmDetails} onChange={(e) => setForm({ ...form, farmDetails: e.target.value })} maxLength={1000} className="input-field mt-1" rows={3} />
          </div>
          <div className="sm:col-span-2 flex items-center justify-between gap-3 rounded-lg bg-[#F8FAF6] p-3">
            <span className="text-xs text-[#647067]">
              {form.lat !== '' && form.lng !== '' ? `Location saved (${Number(form.lat).toFixed(4)}, ${Number(form.lng).toFixed(4)})` : 'Add your location to find nearby equipment.'}
            </span>
            <button type="button" onClick={detectLocation} disabled={locating} className="btn-secondary shrink-0">
              {locating ? 'Detecting…' : 'Use Current Location'}
            </button>
          </div>
        </div>
        <button type="submit" disabled={saveMutation.isPending || isError} className="btn-primary">
          {saveMutation.isPending ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
