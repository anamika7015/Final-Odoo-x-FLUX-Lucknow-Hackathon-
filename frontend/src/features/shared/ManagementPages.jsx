import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';

const emptyCategory = { name: '', description: '', image: '', icon: 'Tractor', sortOrder: 0 };
const emptyCoupon = {
  code: '',
  discountPercent: 10,
  validFrom: '',
  expiresAt: '',
  minBookingAmount: 0,
  maxDiscount: '',
  usageLimit: '',
  equipmentIds: '',
  categoryIds: '',
  status: 'ACTIVE',
};

function errorText(error, fallback) {
  return error.response?.data?.message || fallback;
}

export function CategoryManagementPage({ baseUrl, title }) {
  const { user } = useSelector((state) => state.auth);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(emptyCategory);
  const [editing, setEditing] = useState(null);
  const [reassignments, setReassignments] = useState({});
  const queryKey = ['managed-categories', baseUrl];
  const { data: categories = [], isLoading, isError } = useQuery({
    queryKey,
    queryFn: async () => (await api.get(baseUrl)).data.data,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post(baseUrl, payload),
    onSuccess: () => { toast.success('Category created'); setForm(emptyCategory); refresh(); },
    onError: (error) => toast.error(errorText(error, 'Could not create category')),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`${baseUrl}/${id}`, payload),
    onSuccess: () => { toast.success('Category updated'); setEditing(null); refresh(); },
    onError: (error) => toast.error(errorText(error, 'Could not update category')),
  });
  const deleteMutation = useMutation({
    mutationFn: ({ id, targetId }) => api.delete(`${baseUrl}/${id}`, {
      params: targetId ? { reassignCategoryId: targetId } : undefined,
    }),
    onSuccess: () => { toast.success('Category deleted'); refresh(); },
    onError: (error) => toast.error(errorText(error, 'Could not delete category')),
  });

  const visible = useMemo(() => categories.filter((category) =>
    category.name.toLowerCase().includes(search.trim().toLowerCase())
  ), [categories, search]);

  return (
    <div className="space-y-5">
      <PageHeader title={title} description="Create and organize dynamic equipment categories used by listing forms and marketplace filters." />
      <form
        className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={(event) => { event.preventDefault(); createMutation.mutate({ ...form, sortOrder: Number(form.sortOrder) }); }}
      >
        <input required minLength="2" maxLength="80" className="input-field" placeholder="Category name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <input className="input-field" placeholder="Icon name (e.g. Tractor)" value={form.icon} onChange={(event) => setForm({ ...form, icon: event.target.value })} />
        <input type="number" min="0" className="input-field" placeholder="Sort order" value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: event.target.value })} />
        <input className="input-field sm:col-span-2 lg:col-span-1" placeholder="Optional image URL" value={form.image} onChange={(event) => setForm({ ...form, image: event.target.value })} />
        <input className="input-field sm:col-span-2" placeholder="Short description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        <button disabled={createMutation.isPending} className="btn-primary sm:col-span-2 lg:col-span-3" type="submit">
          {createMutation.isPending ? 'Saving…' : 'Create Category'}
        </button>
      </form>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <h2 className="font-bold text-[#17221A]">Categories ({categories.length})</h2>
        <input className="input-field max-w-sm" aria-label="Search categories" placeholder="Search category names" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      {isLoading ? <LoadingSkeleton rows={3} /> : isError ? (
        <p role="alert" className="card p-5 text-sm text-red-700">Could not load categories. Retry the page.</p>
      ) : visible.map((category) => {
        const draft = editing?.id === category._id ? editing.values : category;
        const isEditing = editing?.id === category._id;
        const canManage = user?.role === 'SUPER_ADMIN' || String(category.ownerId) === String(user?._id);
        return (
          <div key={category._id} className="card space-y-3 p-4">
            {isEditing ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <input className="input-field" value={draft.name} onChange={(event) => setEditing({ ...editing, values: { ...draft, name: event.target.value } })} />
                <input className="input-field" value={draft.icon || ''} placeholder="Icon" onChange={(event) => setEditing({ ...editing, values: { ...draft, icon: event.target.value } })} />
                <input className="input-field" value={draft.image || ''} placeholder="Image URL" onChange={(event) => setEditing({ ...editing, values: { ...draft, image: event.target.value } })} />
                <input className="input-field" value={draft.description || ''} placeholder="Description" onChange={(event) => setEditing({ ...editing, values: { ...draft, description: event.target.value } })} />
                <div className="flex gap-2 sm:col-span-2">
                  <button className="btn-primary py-2" disabled={updateMutation.isPending} onClick={() => updateMutation.mutate({ id: category._id, payload: draft })}>Save</button>
                  <button type="button" className="btn-secondary py-2" onClick={() => setEditing(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-bold text-[#17221A]">{category.name}</h3>
                  <p className="text-xs text-[#647067]">{category.description || category.slug} • {category.ownerId ? 'Owner category' : 'Global category'}</p>
                </div>
                {canManage && <div className="flex flex-wrap items-center gap-2">
                  <button className="btn-secondary py-1.5 text-xs" onClick={() => updateMutation.mutate({ id: category._id, payload: { isActive: !category.isActive } })}>
                    {category.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button className="btn-secondary py-1.5 text-xs" onClick={() => setEditing({ id: category._id, values: { ...category } })}>Edit</button>
                  <select
                    className="rounded-lg border border-[#E3E9E1] bg-white px-2 py-1.5 text-xs"
                    aria-label={`Reassign equipment from ${category.name}`}
                    value={reassignments[category._id] || ''}
                    onChange={(event) => setReassignments({ ...reassignments, [category._id]: event.target.value })}
                  >
                    <option value="">Delete only if unused</option>
                    {categories.filter((target) => target._id !== category._id && target.isActive).map((target) => <option key={target._id} value={target._id}>Reassign to {target.name}</option>)}
                  </select>
                  <button
                    className="btn-secondary py-1.5 text-xs text-red-700"
                    disabled={deleteMutation.isPending}
                    onClick={() => window.confirm(`Delete category "${category.name}"?`) && deleteMutation.mutate({ id: category._id, targetId: reassignments[category._id] })}
                  >Delete</button>
                </div>}
              </div>
            )}
          </div>
        );
      })}
      {!isLoading && !isError && visible.length === 0 && <p className="card p-5 text-sm text-[#647067]">No categories match your search.</p>}
    </div>
  );
}

const toLocalInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};
const toObjectIds = (value) => value.split(',').map((part) => part.trim()).filter(Boolean);

function couponToForm(coupon) {
  return {
    code: coupon.code,
    discountPercent: coupon.discountPercent,
    validFrom: toLocalInput(coupon.validFrom),
    expiresAt: toLocalInput(coupon.expiresAt),
    minBookingAmount: coupon.minBookingAmount || 0,
    maxDiscount: coupon.maxDiscount ?? '',
    usageLimit: coupon.usageLimit ?? '',
    equipmentIds: (coupon.equipmentIds || []).join(','),
    categoryIds: (coupon.categoryIds || []).join(','),
    status: coupon.status === 'EXPIRED' ? 'INACTIVE' : coupon.status,
  };
}

function couponPayload(form) {
  return {
    code: form.code.trim().toUpperCase(),
    discountPercent: Number(form.discountPercent),
    validFrom: new Date(form.validFrom).toISOString(),
    expiresAt: new Date(form.expiresAt).toISOString(),
    minBookingAmount: Number(form.minBookingAmount || 0),
    maxDiscount: form.maxDiscount === '' ? null : Number(form.maxDiscount),
    usageLimit: form.usageLimit === '' ? null : Number(form.usageLimit),
    equipmentIds: toObjectIds(form.equipmentIds),
    categoryIds: toObjectIds(form.categoryIds),
    status: form.status,
  };
}

export function CouponManagementPage({ title = 'Coupon Management' }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyCoupon);
  const [editingId, setEditingId] = useState('');
  const { data: coupons = [], isLoading, isError } = useQuery({
    queryKey: ['managed-coupons'],
    queryFn: async () => (await api.get('/coupons')).data.data,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['managed-coupons'] });
  const saveMutation = useMutation({
    mutationFn: (payload) => editingId ? api.patch(`/coupons/${editingId}`, payload) : api.post('/coupons', payload),
    onSuccess: () => { toast.success(editingId ? 'Coupon updated' : 'Coupon created'); setForm(emptyCoupon); setEditingId(''); refresh(); },
    onError: (error) => toast.error(errorText(error, 'Could not save coupon')),
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/coupons/${id}`),
    onSuccess: () => { toast.success('Coupon removed or deactivated'); refresh(); },
    onError: (error) => toast.error(errorText(error, 'Could not remove coupon')),
  });

  const generateCode = () => {
    const suffix = globalThis.crypto?.randomUUID?.().replaceAll('-', '').slice(0, 8).toUpperCase();
    setForm({ ...form, code: `DHARTI${suffix || Date.now().toString(36).toUpperCase()}` });
  };
  const onSubmit = (event) => {
    event.preventDefault();
    if (new Date(form.expiresAt) <= new Date(form.validFrom)) {
      toast.error('Expiry date must be after the start date');
      return;
    }
    saveMutation.mutate(couponPayload(form));
  };

  return (
    <div className="space-y-5">
      <PageHeader title={title} description="Set discount rules, validity dates, usage limits, and optional equipment or category restrictions." />
      <form onSubmit={onSubmit} className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex gap-2">
          <input required pattern="[A-Za-z0-9_-]{3,30}" className="input-field min-w-0 flex-1 uppercase" placeholder="Coupon code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} />
          <button type="button" className="btn-secondary shrink-0" onClick={generateCode}>Generate</button>
        </div>
        <input required type="number" min="1" max="100" className="input-field" aria-label="Discount percentage" placeholder="Discount %" value={form.discountPercent} onChange={(event) => setForm({ ...form, discountPercent: event.target.value })} />
        <select className="input-field" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="ACTIVE">Active / scheduled</option><option value="INACTIVE">Inactive</option></select>
        <label className="text-xs text-[#647067]">Valid from<input required type="datetime-local" className="input-field mt-1" value={form.validFrom} onChange={(event) => setForm({ ...form, validFrom: event.target.value })} /></label>
        <label className="text-xs text-[#647067]">Expiry date<input required type="datetime-local" className="input-field mt-1" value={form.expiresAt} onChange={(event) => setForm({ ...form, expiresAt: event.target.value })} /></label>
        <input type="number" min="0" className="input-field" aria-label="Minimum booking amount" placeholder="Minimum booking (₹)" value={form.minBookingAmount} onChange={(event) => setForm({ ...form, minBookingAmount: event.target.value })} />
        <input type="number" min="0.01" className="input-field" aria-label="Maximum discount" placeholder="Max discount (₹, optional)" value={form.maxDiscount} onChange={(event) => setForm({ ...form, maxDiscount: event.target.value })} />
        <input type="number" min="1" className="input-field" aria-label="Usage limit" placeholder="Usage limit (optional)" value={form.usageLimit} onChange={(event) => setForm({ ...form, usageLimit: event.target.value })} />
        <input className="input-field" aria-label="Equipment restrictions" placeholder="Equipment IDs (comma separated)" value={form.equipmentIds} onChange={(event) => setForm({ ...form, equipmentIds: event.target.value })} />
        <input className="input-field sm:col-span-2" aria-label="Category restrictions" placeholder="Category IDs (comma separated)" value={form.categoryIds} onChange={(event) => setForm({ ...form, categoryIds: event.target.value })} />
        <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
          <button disabled={saveMutation.isPending} className="btn-primary">{saveMutation.isPending ? 'Saving…' : editingId ? 'Save Coupon' : 'Create Coupon'}</button>
          {editingId && <button type="button" className="btn-secondary" onClick={() => { setEditingId(''); setForm(emptyCoupon); }}>Cancel</button>}
        </div>
      </form>
      {isLoading ? <LoadingSkeleton rows={3} /> : isError ? (
        <p role="alert" className="card p-5 text-sm text-red-700">Could not load coupons. Retry the page.</p>
      ) : coupons.map((coupon) => (
        <div key={coupon._id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="font-bold text-[#17221A]">{coupon.code} <span className="ml-2 rounded-full bg-[#E7F4E8] px-2 py-0.5 text-xs text-[#287A3D]">{coupon.discountPercent}% OFF</span></p>
            <p className="mt-1 text-xs text-[#647067]">{coupon.status} • Until {new Date(coupon.expiresAt).toLocaleDateString()} • Used {coupon.usageCount}{coupon.usageLimit ? ` / ${coupon.usageLimit}` : ''}</p>
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary py-1.5 text-xs" onClick={() => { setEditingId(coupon._id); setForm(couponToForm(coupon)); }}>Edit</button>
            <button className="btn-secondary py-1.5 text-xs text-red-700" onClick={() => window.confirm(`Delete or deactivate ${coupon.code}?`) && deleteMutation.mutate(coupon._id)}>Delete</button>
          </div>
        </div>
      ))}
      {!isLoading && !isError && coupons.length === 0 && <p className="card p-5 text-sm text-[#647067]">No coupons created yet.</p>}
    </div>
  );
}
