import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
          description="Add your first tractor, harvester, or tool to make it available for rental."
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
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={item.status} />
                    <StatusBadge status={item.availability?.status || 'UNAVAILABLE'} />
                  </div>
                </div>
                <p className="text-sm font-semibold text-[#287A3D]">
                  {formatCurrency(Number(item.pricing?.amount || 0) * (1 - Number(item.pricing?.offerPercent || 0) / 100))}{unitLabel(item.pricing?.unit)}
                </p>
                {Number(item.pricing?.offerPercent) > 0 && (
                  <p className="text-xs text-[#647067]">
                    <span className="line-through">{formatCurrency(item.pricing.amount)}</span>
                    {' '}{item.pricing.offerPercent}% offer • save {formatCurrency(Number(item.pricing.amount) * Number(item.pricing.offerPercent) / 100)}
                  </p>
                )}
                <p className="text-[11px] font-mono text-[#647067]">ID: {item.equipmentCode || item._id}</p>
                <p className="text-xs text-[#647067]">
                  {item.units?.length || 0} physical units • {item.images?.length || 0}/4 images
                </p>
                <div className="flex justify-end pt-1">
                  <Link to={`/owner/equipment/${item._id}/edit`} className="mr-auto text-xs font-semibold text-[#287A3D] hover:underline">
                    Edit Equipment
                  </Link>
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
  const { id } = useParams();
  const editing = Boolean(id);
  const queryClient = useQueryClient();
  const { data: categories = [], isLoading: categoriesLoading, isError: categoriesFailed, refetch: refetchCategories } = useQuery({
    queryKey: ['owner-categories'],
    queryFn: async () => (await api.get('/owners/categories')).data.data,
  });
  const { data: existingResult, isLoading: equipmentLoading } = useQuery({
    queryKey: ['owner-equipment-detail', id],
    queryFn: async () => (await api.get(`/owners/equipment/${id}`)).data.data,
    enabled: editing,
  });

  const [files, setFiles] = useState([]);
  const [form, setForm] = useState({
    name: '',
    categoryId: '',
    brand: '',
    model: '',
    horsepowerOrCapacity: '',
    specifications: '{}',
    description: '',
    amount: 1000,
    unit: 'HOUR',
    offerPercent: 0,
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
    status: 'APPROVED',
  });
  const [submitting, setSubmitting] = useState(false);
  const existing = existingResult?.listing;

  useEffect(() => {
    if (!existing) return;
    setForm((current) => ({
      ...current,
      name: existing.name || '',
      categoryId: existing.categoryId?._id || existing.categoryId || '',
      brand: existing.brand || '',
      model: existing.model || '',
      horsepowerOrCapacity: existing.horsepowerOrCapacity || '',
      specifications: JSON.stringify(existing.specifications || {}, null, 2),
      description: existing.description || '',
      amount: existing.pricing?.amount ?? 0,
      unit: existing.pricing?.unit || 'HOUR',
      offerPercent: existing.pricing?.offerPercent || 0,
      securityDeposit: existing.pricing?.securityDeposit || 0,
      lateFeePerUnit: existing.pricing?.lateFeePerUnit || 0,
      deliveryCharge: existing.pricing?.deliveryCharge || 0,
      village: existing.location?.village || '',
      district: existing.location?.district || '',
      state: existing.location?.state || '',
      operatorIncluded: Boolean(existing.operatorIncluded),
      dieselIncluded: Boolean(existing.dieselIncluded),
      deliveryAvailable: Boolean(existing.deliveryAvailable),
      rentalConditions: existing.rentalConditions || '',
      manufacturingYear: existing.manufacturingYear || '',
      status: existing.status === 'PAUSED' ? 'PAUSED' : 'APPROVED',
    }));
  }, [existing]);

  const deleteImageMutation = useMutation({
    mutationFn: (imageId) => api.delete(`/owners/equipment/${id}/images/${imageId}`),
    onSuccess: () => {
      toast.success('Equipment photo removed');
      queryClient.invalidateQueries({ queryKey: ['owner-equipment-detail', id] });
    },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not remove photo'),
  });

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
      let specifications;
      try {
        specifications = JSON.parse(form.specifications || '{}');
      } catch {
        toast.error('Specifications must be valid JSON');
        return;
      }
      if (!specifications || Array.isArray(specifications) || typeof specifications !== 'object' ||
        Object.values(specifications).some((value) => typeof value !== 'string')) {
        toast.error('Specifications must be an object with text values');
        return;
      }
      const payload = {
        categoryId: form.categoryId,
        name: form.name,
        brand: form.brand,
        model: form.model,
        horsepowerOrCapacity: form.horsepowerOrCapacity,
        specifications,
        description: form.description,
        pricing: {
          amount: Number(form.amount),
          unit: form.unit,
          offerPercent: Number(form.offerPercent),
          securityDeposit: Number(form.securityDeposit),
          lateFeePerUnit: Number(form.lateFeePerUnit),
          deliveryCharge: Number(form.deliveryCharge),
        },
        location: { village: form.village, district: form.district, state: form.state },
        operatorIncluded: form.operatorIncluded,
        dieselIncluded: form.dieselIncluded,
        deliveryAvailable: form.deliveryAvailable,
        ...(editing ? {
          manufacturingYear: form.manufacturingYear ? Number(form.manufacturingYear) : undefined,
          rentalConditions: form.rentalConditions,
          status: form.status,
        } : { initialUnits: Number(form.initialUnits) }),
      };
      const res = editing
        ? await api.patch(`/owners/equipment/${id}`, payload)
        : await api.post('/owners/equipment', payload);
      const listingId = editing ? id : res.data.data.listing._id;
      if (files.length > 0) {
        const fd = new FormData();
        files.forEach((f) => fd.append('images', f));
        try {
          await api.post(`/owners/equipment/${listingId}/images`, fd);
        } catch (imgErr) {
          toast.warning(imgErr.response?.data?.message || 'Listing created; upload images after configuring Cloudinary.');
        }
      }

      toast.success(editing ? 'Equipment listing updated' : 'Equipment listing created');
      navigate('/owner/equipment');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create equipment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title={editing ? 'Edit Equipment' : 'Add New Equipment'} description={editing ? 'Update listing details, offer pricing, availability, and photos.' : 'Create a listing with pricing, physical unit count, and up to 4 photos.'} />
      {editing && equipmentLoading ? <LoadingSkeleton rows={5} /> : (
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
            {editing
              ? <p className="input-field mt-1">{existingResult?.units?.length || 0} units</p>
              : <input type="number" min="1" max="25" value={form.initialUnits} onChange={(e) => setForm({ ...form, initialUnits: e.target.value })} className="input-field mt-1" />}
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
            <label className="text-xs font-semibold text-[#17221A]">Offer Discount (%)</label>
            <input type="number" min="0" max="100" value={form.offerPercent} onChange={(e) => setForm({ ...form, offerPercent: e.target.value })} className="input-field mt-1" />
          </div>
          {editing && <div>
            <label className="text-xs font-semibold text-[#17221A]">Listing Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input-field mt-1">
              <option value="APPROVED">Active</option><option value="PAUSED">Inactive</option>
            </select>
          </div>}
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
          <div>
            <label className="text-xs font-semibold text-[#17221A]">Manufacturing Year</label>
            <input type="number" min="1980" max="2030" value={form.manufacturingYear || ''} onChange={(e) => setForm({ ...form, manufacturingYear: e.target.value })} className="input-field mt-1" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#17221A]">Description</label>
            <textarea rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field mt-1" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#17221A]">Specifications (JSON, text values)</label>
            <textarea rows="3" value={form.specifications} onChange={(e) => setForm({ ...form, specifications: e.target.value })} className="input-field mt-1 font-mono text-xs" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#17221A]">Rental Conditions</label>
            <textarea rows="2" value={form.rentalConditions || ''} onChange={(e) => setForm({ ...form, rentalConditions: e.target.value })} className="input-field mt-1" />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.operatorIncluded} onChange={(e) => setForm({ ...form, operatorIncluded: e.target.checked })} /> Operator Included</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.dieselIncluded} onChange={(e) => setForm({ ...form, dieselIncluded: e.target.checked })} /> Diesel Included</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.deliveryAvailable} onChange={(e) => setForm({ ...form, deliveryAvailable: e.target.checked })} /> Delivery Available</label>
        </div>

        <div className="rounded-xl border-2 border-dashed border-[#E3E9E1] bg-[#F8FAF6] p-4">
          {editing && existing?.images?.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {existing.images.map((image) => (
                <div key={image._id} className="relative">
                  <img src={image.secureUrl} alt="Current equipment" className="h-16 w-20 rounded object-cover" />
                  <button type="button" className="absolute -right-1 -top-1 rounded-full bg-white px-1 text-xs text-red-600 shadow" aria-label="Remove equipment photo" onClick={() => deleteImageMutation.mutate(image._id)}>×</button>
                </div>
              ))}
            </div>
          )}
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
          {submitting ? 'Saving...' : editing ? 'Save Equipment Changes' : 'Create Equipment Listing'}
        </button>
      </form>
      )}
    </div>
  );
}
