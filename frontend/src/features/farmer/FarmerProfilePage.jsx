import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useDispatch } from 'react-redux';
import { api } from '@/services/api';
import { PageHeader } from '@/components/shared/Feedback';
import { setUser } from '@/app/store';

export function FarmerProfilePage() {
  const queryClient = useQueryClient();
  const dispatch = useDispatch();
  const [fieldErrors, setFieldErrors] = useState({});
  const { data } = useQuery({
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
      ({ coords }) => {
        setForm((current) => ({ ...current, lat: coords.latitude, lng: coords.longitude }));
        toast.success('Current location added to your profile');
      },
      () => toast.error('Could not access location. Check your browser permission and try again.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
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
      toast.success('Farmer profile saved');
      queryClient.invalidateQueries({ queryKey: ['farmer-profile'] });
    },
    onError: (err) => {
      const errors = err.response?.data?.errors || [];
      setFieldErrors(Object.fromEntries(errors.map((item) => [item.field, item.message])));
      toast.error(err.response?.data?.message || 'Could not save your profile');
    },
  });

  return (
    <div className="max-w-2xl">
      <PageHeader title="Farmer Profile" description="Keep your mobile number and village address updated for equipment dispatch." />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFieldErrors({});
          saveMutation.mutate({
            ...form,
            preferredCrops: form.preferredCrops.filter(Boolean),
            totalLandAreaAcres: form.totalLandAreaAcres === '' ? undefined : Number(form.totalLandAreaAcres),
            ...(form.lat !== '' && form.lng !== '' ? { lat: Number(form.lat), lng: Number(form.lng) } : {}),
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
            <button type="button" onClick={detectLocation} className="btn-secondary shrink-0">Use Current Location</button>
          </div>
        </div>
        <button type="submit" disabled={saveMutation.isPending} className="btn-primary">
          {saveMutation.isPending ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
