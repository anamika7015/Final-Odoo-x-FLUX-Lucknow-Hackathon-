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
  });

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
          saveMutation.mutate({ ...form, totalLandAreaAcres: form.totalLandAreaAcres === '' ? undefined : Number(form.totalLandAreaAcres) });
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
        </div>
        <button type="submit" disabled={saveMutation.isPending} className="btn-primary">
          {saveMutation.isPending ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
