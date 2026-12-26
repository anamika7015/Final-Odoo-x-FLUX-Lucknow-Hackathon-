import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PlusCircle, Tractor, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatCurrency, unitLabel } from '@/lib/utils';

export function OwnerEquipmentPage() {
  const queryClient = useQueryClient();
  const { data: items = [], isLoading } = useQuery({
    queryKey: ['owner-equipment'],
    queryFn: async () => (await api.get('/owners/equipment')).data.data,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/owners/equipment/${id}`),
    onSuccess: () => {
      toast.success('Listing deleted');
      queryClient.invalidateQueries({ queryKey: ['owner-equipment'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Cannot delete listing'),
  });

  return (
    <div>
      <PageHeader
        title="My Equipment Fleet"
        description="Manage equipment listings, images (max 4), and physical inventory units."
        actions={
          <Link to="/owner/equipment/new" className="btn-primary">
            <PlusCircle className="h-4 w-4" /> Add Equipment
          </Link>
        }
      />

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Tractor}
          title="No equipment listed yet"
          description="Add your first tractor, harvester, or tool after business approval."
          action={<Link to="/owner/equipment/new" className="btn-primary">Add Equipment</Link>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => (
            <div key={item._id} className="card p-4 flex gap-4">
              <img
                src={item.images?.[0]?.secureUrl || 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=400&q=70'}
                alt={item.name}
                loading="lazy"
                decoding="async"
                className="h-24 w-28 rounded-lg object-cover shrink-0 bg-[#F8FAF6]"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-[#17221A] truncate">{item.name}</h3>
                  <StatusBadge status={item.status} />
                </div>
                <p className="text-sm font-semibold text-[#287A3D]">
                  {formatCurrency(item.pricing?.amount)}{unitLabel(item.pricing?.unit)}
                </p>
                <p className="text-[11px] font-mono text-[#647067]">ID: {item.equipmentCode || item._id}</p>
                <p className="text-xs text-[#647067]">
                  {item.units?.length || 0} physical units • {item.images?.length || 0}/4 images
                </p>
                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => deleteMutation.mutate(item._id)}
                    className="text-xs text-[#DC2626] inline-flex items-center gap-1 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OwnerAddEquipmentPage() {
  const navigate = useNavigate();
  const { data: categories = [], isLoading: categoriesLoading, isError: categoriesFailed, refetch: refetchCategories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/categories')).data.data,
  });

  const [files, setFiles] = useState([]);
  const [form, setForm] = useState({
    name: '',
    categoryId: '',
    brand: '',
    model: '',
    horsepowerOrCapacity: '',
    description: '',
    amount: 1000,
    unit: 'HOUR',
    securityDeposit: 0,
    lateFeePerUnit: 0,
    deliveryCharge: 0,
    village: '',
    district: 'Indore',
    state: 'Madhya Pradesh',
    operatorIncluded: true,
    dieselIncluded: false,
    deliveryAvailable: true,
    initialUnits: 1,
  });
  const [submitting, setSubmitting] = useState(false);

  const handleFileChange = (e) => {
    const picked = Array.from(e.target.files || []);
    const invalid = picked.find((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024);
    if (invalid) {
      toast.error(`${invalid.name}: choose a JPEG, PNG or WebP image up to 5 MB`);
      e.target.value = '';
      return;
    }
    if (picked.length > 4) {
      toast.error('Maximum 4 images allowed per equipment listing');
      return;
    }
    setFiles(picked);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await api.post('/owners/equipment', {
        categoryId: form.categoryId,
        name: form.name,
        brand: form.brand,
        model: form.model,
        horsepowerOrCapacity: form.horsepowerOrCapacity,
        description: form.description,
        pricing: {
          amount: Number(form.amount),
          unit: form.unit,
          securityDeposit: Number(form.securityDeposit),
          lateFeePerUnit: Number(form.lateFeePerUnit),
          deliveryCharge: Number(form.deliveryCharge),
        },
        location: { village: form.village, district: form.district, state: form.state },
        operatorIncluded: form.operatorIncluded,
        dieselIncluded: form.dieselIncluded,
        deliveryAvailable: form.deliveryAvailable,
        initialUnits: Number(form.initialUnits),
      });

      const listingId = res.data.data.listing._id;
      if (files.length > 0) {
        const fd = new FormData();
        files.forEach((f) => fd.append('images', f));
        try {
          await api.post(`/owners/equipment/${listingId}/images`, fd);
        } catch (imgErr) {
          toast.warning(imgErr.response?.data?.message || 'Listing created; upload images after configuring Cloudinary.');
        }
      }

      toast.success('Equipment submitted for Super Admin approval');
      navigate('/owner/equipment');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create equipment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Add New Equipment" description="Create a listing with pricing, physical unit count, and up to 4 photos." />
      <form onSubmit={handleSubmit} className="card p-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#17221A]">Equipment Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Mahindra 575 DI + Rotavator" className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Category</label>
            <select required disabled={categoriesLoading || categoriesFailed || categories.length === 0} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="input-field mt-1">
              <option value="">Select Category</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            {categoriesLoading && <p className="mt-1 text-xs text-[#647067]">Loading categories…</p>}
            {categoriesFailed && <div className="mt-1 flex items-center gap-2 text-xs text-red-600"><span>Could not load equipment categories.</span><button type="button" onClick={() => refetchCategories()} className="underline">Try again</button></div>}
            {!categoriesLoading && !categoriesFailed && categories.length === 0 && <p className="mt-1 text-xs text-[#647067]">No active categories are available. Ask an administrator to add categories.</p>}
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Horsepower / Capacity</label>
            <input value={form.horsepowerOrCapacity} onChange={(e) => setForm({ ...form, horsepowerOrCapacity: e.target.value })} placeholder="e.g. 50 HP" className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Brand</label>
            <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Physical Units Owned</label>
            <input type="number" min="1" max="25" value={form.initialUnits} onChange={(e) => setForm({ ...form, initialUnits: e.target.value })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Rental Price (₹)</label>
            <input required type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Pricing Unit</label>
            <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="input-field mt-1">
              <option value="HOUR">Per Hour</option>
              <option value="ACRE">Per Acre</option>
              <option value="DAY">Per Day</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Security Deposit (₹)</label>
            <input type="number" min="0" value={form.securityDeposit} onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Delivery Charge (₹)</label>
            <input type="number" min="0" value={form.deliveryCharge} onChange={(e) => setForm({ ...form, deliveryCharge: e.target.value })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">District</label>
            <input required value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#17221A]">State</label>
            <input required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input-field mt-1" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#17221A]">Description</label>
            <textarea required rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field mt-1" />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.operatorIncluded} onChange={(e) => setForm({ ...form, operatorIncluded: e.target.checked })} /> Operator Included</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.dieselIncluded} onChange={(e) => setForm({ ...form, dieselIncluded: e.target.checked })} /> Diesel Included</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.deliveryAvailable} onChange={(e) => setForm({ ...form, deliveryAvailable: e.target.checked })} /> Delivery Available</label>
        </div>

        <div className="rounded-xl border-2 border-dashed border-[#E3E9E1] bg-[#F8FAF6] p-4">
          <label className="flex cursor-pointer flex-col items-center gap-1.5 text-center">
            <Upload className="h-6 w-6 text-[#287A3D]" />
            <span className="text-sm font-semibold text-[#17221A]">Upload up to 4 Equipment Photos</span>
            <span className="text-xs text-[#647067]">JPEG, PNG, or WebP (max 5 MB each)</span>
            <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} className="hidden" />
          </label>
          {files.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 justify-center">
              {files.map((f, i) => (
                <span key={i} className="badge bg-white border border-[#E3E9E1] text-[#17221A]">{f.name}</span>
              ))}
            </div>
          )}
        </div>

        <button type="submit" disabled={submitting || categoriesLoading || categoriesFailed || categories.length === 0} className="btn-primary">
          {submitting ? 'Submitting...' : 'Create Equipment Listing'}
        </button>
      </form>
    </div>
  );
}
