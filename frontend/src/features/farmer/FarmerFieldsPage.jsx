import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';

export function FarmerFieldsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    fieldName: '',
    village: '',
    district: 'Indore',
    state: 'Madhya Pradesh',
    areaAcres: '',
    areaBigha: '',
    acresPerBigha: '',
    cropType: '',
    notes: '',
  });

  const { data: fields = [], isLoading } = useQuery({
    queryKey: ['farmer-fields'],
    queryFn: async () => (await api.get('/farmers/fields')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/farmers/fields', payload),
    onSuccess: () => {
      toast.success('Field saved');
      setForm({ fieldName: '', village: '', district: 'Indore', state: 'Madhya Pradesh', areaAcres: '', areaBigha: '', acresPerBigha: '', cropType: '', notes: '' });
      queryClient.invalidateQueries({ queryKey: ['farmer-fields'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not save field'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/farmers/fields/${id}`),
    onSuccess: () => {
      toast.success('Field removed');
      queryClient.invalidateQueries({ queryKey: ['farmer-fields'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="My Fields" description="Save your farm plots in acres and reuse them during equipment booking." />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMutation.mutate({ ...form, areaAcres: Number(form.areaAcres) });
        }}
        className="card p-5 grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        <input required placeholder="Field Name" value={form.fieldName} onChange={(e) => setForm({ ...form, fieldName: e.target.value })} className="input-field" />
        <input required placeholder="Village / City" value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} className="input-field" />
        <input required placeholder="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="input-field" />
        <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input-field" />
        <label className="text-xs font-medium">Area in acres<input required type="number" step="0.01" min="0.1" placeholder="Acres" value={form.areaAcres} onChange={(e) => setForm({ ...form, areaAcres: e.target.value, areaBigha: '' })} className="input-field mt-1" /></label>
        <div className="sm:col-span-2"><p className="mb-1 text-xs font-semibold">Or convert local bigha to acres</p><div className="grid grid-cols-2 gap-2"><input type="number" min="0" step="0.1" placeholder="Bigha" value={form.areaBigha} onChange={(e) => { const areaBigha = e.target.value; setForm({ ...form, areaBigha, areaAcres: areaBigha && form.acresPerBigha ? String(Number((Number(areaBigha) * Number(form.acresPerBigha)).toFixed(2))) : '' }); }} className="input-field" /><input type="number" min="0.01" step="0.01" placeholder="Acres per bigha (local)" value={form.acresPerBigha} onChange={(e) => { const acresPerBigha = e.target.value; setForm({ ...form, acresPerBigha, areaAcres: form.areaBigha && acresPerBigha ? String(Number((Number(form.areaBigha) * Number(acresPerBigha)).toFixed(2))) : form.areaAcres }); }} className="input-field" /></div><p className="mt-1 text-[11px] text-[#647067]">Bigha size varies by district; enter your local conversion. The saved field area is always acres.</p></div>
        <input placeholder="Crop Type (e.g. Wheat, Soybean)" value={form.cropType} onChange={(e) => setForm({ ...form, cropType: e.target.value })} className="input-field" />
        <button type="submit" disabled={createMutation.isPending} className="btn-primary sm:col-span-3 justify-self-start">
          <Plus className="h-4 w-4" /> Add Field
        </button>
      </form>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : fields.length === 0 ? (
        <EmptyState icon={MapPin} title="No saved fields yet" description="Add your farm fields above to speed up future bookings." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map((f) => (
            <div key={f._id} className="card p-4 space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-[#17221A]">{f.fieldName}</h3>
                  <p className="text-xs text-[#647067]">{f.village}, {f.district}, {f.state}</p>
                </div>
                <button onClick={() => deleteMutation.mutate(f._id)} className="text-[#DC2626] p-1 hover:bg-red-50 rounded">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="flex gap-2 pt-1">
                <span className="badge bg-[#EAF5E8] text-[#287A3D]">{f.areaAcres} Acres</span>
                {f.cropType && <span className="badge bg-[#F6EFE8] text-[#A66B3F]">{f.cropType}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
