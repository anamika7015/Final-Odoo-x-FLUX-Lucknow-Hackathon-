import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { MapPin, PlusCircle, Tractor, Trash2, Upload, X } from 'lucide-react';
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
  const { user } = useSelector((state) => state.auth);
  const adminMode = user?.role === 'SUPER_ADMIN';
  const apiRoot = adminMode ? '/admin/equipment' : '/owners/equipment';
  const indexPath = adminMode ? '/admin/equipment' : '/owner/equipment';
  const { data: categories = [], isLoading: categoriesLoading, isError: categoriesFailed, refetch: refetchCategories } = useQuery({
    queryKey: [adminMode ? 'admin-categories' : 'owner-categories'],
    queryFn: async () => (await api.get(adminMode ? '/admin/categories' : '/owners/categories')).data.data,
  });
  const { data: existingResult, isLoading: equipmentLoading } = useQuery({
    queryKey: [adminMode ? 'admin-equipment-detail' : 'owner-equipment-detail', id],
    queryFn: async () => (await api.get(`${apiRoot}/${id}`)).data.data,
    enabled: editing,
  });
  const { data: ownerProfile, isLoading: ownerProfileLoading, isError: ownerProfileFailed, refetch: refetchOwnerProfile } = useQuery({
    queryKey: ['owner-profile'],
    queryFn: async () => (await api.get('/owners/me')).data.data,
    enabled: !adminMode && !editing,
  });
  const { data: ownerResponse, isLoading: ownersLoading, isError: ownersFailed, refetch: refetchOwners } = useQuery({
    queryKey: ['admin-owners-equipment-select'],
    queryFn: async () => (await api.get('/admin/owners', { params: { limit: 100, status: 'ACTIVE' } })).data.data,
    enabled: adminMode && !editing,
  });

  const [files, setFiles] = useState([]);
  const [form, setForm] = useState({
    name: '',
    categoryId: '',
    ownerId: '',
    description: '',
    amount: 1000,
    unit: 'HOUR',
    offerPercent: 0,
    brand: '',
    horsepowerOrCapacity: '',
    operatorIncluded: false,
    deliveryAvailable: false,
    deliveryCharge: 0,
    status: 'APPROVED',
  });
  const [submitting, setSubmitting] = useState(false);
  const existing = existingResult?.listing;
  const owners = ownerResponse?.owners || [];
  const selectableCategories = categories.filter((category) => (
    category.isActive || String(category._id) === String(form.categoryId)
  ));
  const selectedOwner = owners.find((owner) => String(owner.userId?._id) === String(form.ownerId));
  const registeredAddress = editing
    ? existing?.location
    : adminMode
      ? selectedOwner?.address
      : ownerProfile?.address;
  const registeredBusiness = adminMode ? selectedOwner?.businessDetails : ownerProfile?.businessDetails;
  const registeredContact = registeredBusiness?.phone || (adminMode ? selectedOwner?.userId?.phone : ownerProfile?.user?.phone);
  const registeredAddressIncomplete = !editing && (
    !registeredBusiness?.businessName?.trim()
    || !registeredContact?.trim()
    || !registeredAddress?.street?.trim()
    || !registeredAddress?.village?.trim()
    || !registeredAddress?.district?.trim()
    || !registeredAddress?.state?.trim()
    || !/^\d{6}$/.test(registeredAddress?.pincode || '')
  );
  const [filePreviews, setFilePreviews] = useState([]);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setFilePreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  useEffect(() => {
    if (!existing) return;
    setForm((current) => ({
      ...current,
      name: existing.name || '',
      categoryId: existing.categoryId?._id || existing.categoryId || '',
      ownerId: existing.ownerId?._id || existing.ownerId || '',
      description: existing.description || '',
      amount: existing.pricing?.amount ?? 0,
      unit: existing.pricing?.unit || 'HOUR',
      offerPercent: existing.pricing?.offerPercent ?? 0,
      brand: existing.brand || '',
      horsepowerOrCapacity: existing.horsepowerOrCapacity || '',
      operatorIncluded: Boolean(existing.operatorIncluded),
      deliveryAvailable: Boolean(existing.deliveryAvailable),
      deliveryCharge: existing.pricing?.deliveryCharge ?? 0,
      status: ['APPROVED', 'PAUSED'].includes(existing.status) ? existing.status : 'UNCHANGED',
    }));
  }, [existing]);

  const deleteImageMutation = useMutation({
    mutationFn: (imageId) => api.delete(`${apiRoot}/${id}/images/${imageId}`),
    onSuccess: () => {
      toast.success('Equipment photo removed');
      queryClient.invalidateQueries({ queryKey: [adminMode ? 'admin-equipment-detail' : 'owner-equipment-detail', id] });
      queryClient.invalidateQueries({ queryKey: [adminMode ? 'admin-equipment' : 'owner-equipment'] });
    },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not remove photo'),
  });

  const handleFileChange = (e) => {
    const picked = Array.from(e.target.files || []);
    const remainingSlots = 4 - (existing?.images?.length || 0) - files.length;
    const invalid = picked.find((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024);
    if (invalid) {
      toast.error(`${invalid.name}: choose a JPEG, PNG or WebP image up to 5 MB`);
      e.target.value = '';
      return;
    }
    if (picked.length > remainingSlots) {
      toast.error(`You can add up to ${remainingSlots} more equipment photo(s)`);
      e.target.value = '';
      return;
    }
    setFiles((current) => [...current, ...picked]);
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (adminMode && !editing && !form.ownerId) {
      toast.error('Select the rental owner for this equipment');
      return;
    }
    if (!editing && registeredAddressIncomplete) {
      toast.error('Complete the rental owner business district and state before creating equipment');
      return;
    }
    try {
      setSubmitting(true);
      const payload = {
        categoryId: form.categoryId,
        name: form.name,
        description: form.description,
        brand: form.brand,
        horsepowerOrCapacity: form.horsepowerOrCapacity,
        operatorIncluded: form.operatorIncluded,
        deliveryAvailable: form.deliveryAvailable,
        status: form.status === 'UNCHANGED' ? undefined : form.status,
        pricing: {
          amount: Number(form.amount),
          unit: form.unit,
          offerPercent: Number(form.offerPercent),
          deliveryCharge: form.deliveryAvailable ? Number(form.deliveryCharge || 0) : 0,
        },
        ...(!editing ? { initialUnits: 1 } : {}),
        ...(adminMode && !editing ? { ownerId: form.ownerId } : {}),
      };
      const res = editing
        ? await api.patch(`${apiRoot}/${id}`, payload)
        : await api.post(apiRoot, payload);
      const listingId = editing ? id : res.data.data.listing._id;
      if (files.length > 0) {
        const fd = new FormData();
        files.forEach((f) => fd.append('images', f));
        try {
          await api.post(`${apiRoot}/${listingId}/images`, fd);
          setFiles([]);
        } catch (imageError) {
          toast.error(`Equipment saved, but photos could not be uploaded: ${imageError.response?.data?.message || 'check Cloudinary configuration and retry from Edit Equipment'}`);
          queryClient.invalidateQueries({ queryKey: [adminMode ? 'admin-equipment' : 'owner-equipment'] });
          if (!editing) {
            setFiles([]);
            navigate(`${indexPath}/${listingId}/edit`);
          }
          return;
        }
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [adminMode ? 'admin-equipment' : 'owner-equipment'] }),
        queryClient.invalidateQueries({ queryKey: ['marketplace-equipment'] }),
        queryClient.invalidateQueries({ queryKey: ['home-equipment'] }),
        queryClient.invalidateQueries({ queryKey: ['equipment-detail', listingId] }),
      ]);
      toast.success(editing ? 'Equipment listing updated' : 'Equipment listing created');
      navigate(indexPath);
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to ${editing ? 'update' : 'create'} equipment`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={`${editing ? 'Edit' : 'Add'} Equipment`}
        description="Set the rental details, services and photos. The registered owner location is applied automatically."
      />
      {editing && equipmentLoading ? <LoadingSkeleton rows={6} /> : (
        <form onSubmit={handleSubmit} className="card space-y-5 p-5 sm:p-6">
          {adminMode && !editing && (
            <label className="block text-xs font-semibold text-[#17221A]">
              Rental owner
              <select
                required
                disabled={ownersLoading || ownersFailed}
                value={form.ownerId}
                onChange={(event) => setForm({ ...form, ownerId: event.target.value })}
                className="input-field mt-1"
              >
                <option value="">Select an active rental owner</option>
                {owners.map((owner) => (
                  <option key={owner.userId?._id} value={owner.userId?._id}>
                    {owner.businessDetails?.businessName || owner.userId?.name} — {owner.userId?.email}
                  </option>
                ))}
              </select>
              {ownersFailed && <span role="alert" className="mt-1 block text-xs text-red-600">Could not load rental owners. <button type="button" onClick={() => refetchOwners()} className="underline">Retry</button></span>}
              {!ownersLoading && !ownersFailed && owners.length === 0 && <span className="mt-1 block text-xs text-[#647067]">No active rental owners with profiles are available.</span>}
            </label>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#17221A] sm:col-span-2">
              Equipment title / name
              <input required minLength={3} maxLength={140} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. 10 HP Water Pump" className="input-field mt-1" />
            </label>
            <label className="block text-xs font-semibold text-[#17221A]">
              Category
              <select required disabled={categoriesLoading || categoriesFailed || selectableCategories.length === 0} value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })} className="input-field mt-1">
                <option value="">Select category</option>
                {selectableCategories.map((category) => <option key={category._id} value={category._id}>{category.name}{!category.isActive ? ' (inactive)' : ''}</option>)}
              </select>
              {categoriesLoading && <span className="mt-1 block text-xs text-[#647067]">Loading categories…</span>}
              {categoriesFailed && <span role="alert" className="mt-1 block text-xs text-red-600">Could not load categories. <button type="button" onClick={() => refetchCategories()} className="underline">Retry</button></span>}
              {!categoriesLoading && !categoriesFailed && selectableCategories.length === 0 && <span className="mt-1 block text-xs text-[#647067]">No active categories are available.</span>}
            </label>
            <label className="block text-xs font-semibold text-[#17221A]">
              Rental price (₹)
              <input required type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} className="input-field mt-1" />
            </label>
            <label className="block text-xs font-semibold text-[#17221A]">
              Pricing unit
              <select value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} className="input-field mt-1">
                <option value="HOUR">Per hour</option>
                <option value="DAY">Per day</option>
                <option value="WEEK">Per week</option>
                <option value="ACRE">Per acre</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-[#17221A]">
              Offer percentage
              <input type="number" min="0" max="100" step="0.1" value={form.offerPercent} onChange={(event) => setForm({ ...form, offerPercent: event.target.value })} className="input-field mt-1" />
              <span className="mt-1 block text-xs text-[#647067]">
                Final price: {formatCurrency(Number(form.amount || 0) * (1 - Number(form.offerPercent || 0) / 100))}{unitLabel(form.unit)}
              </span>
            </label>
            <label className="block text-xs font-semibold text-[#17221A]">
              Brand name <span className="font-normal text-[#647067]">(optional)</span>
              <input maxLength={80} value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} className="input-field mt-1" />
            </label>
            <label className="block text-xs font-semibold text-[#17221A]">
              Power / capacity <span className="font-normal text-[#647067]">(optional)</span>
              <input maxLength={80} value={form.horsepowerOrCapacity} onChange={(event) => setForm({ ...form, horsepowerOrCapacity: event.target.value })} placeholder="e.g. 10 HP" className="input-field mt-1" />
            </label>
            <label className="block text-xs font-semibold text-[#17221A] sm:col-span-2">
              Description
              <textarea required minLength={10} maxLength={3000} rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="input-field mt-1" />
            </label>
          </div>

          <div className="grid gap-3 rounded-xl border border-[#E3E9E1] p-4 sm:grid-cols-2">
            <p className="font-semibold text-[#17221A] sm:col-span-2">Rental services</p>
            <label className="flex items-center gap-2 text-sm text-[#17221A]">
              <input type="checkbox" checked={form.operatorIncluded} onChange={(event) => setForm({ ...form, operatorIncluded: event.target.checked })} />
              Operator included
            </label>
            <label className="flex items-center gap-2 text-sm text-[#17221A]">
              <input type="checkbox" checked={form.deliveryAvailable} onChange={(event) => setForm({ ...form, deliveryAvailable: event.target.checked })} />
              Delivery available
            </label>
            {form.deliveryAvailable && (
              <label className="block text-xs font-semibold text-[#17221A] sm:col-span-2">
                Delivery charge (₹)
                <input type="number" min="0" step="0.01" value={form.deliveryCharge} onChange={(event) => setForm({ ...form, deliveryCharge: event.target.value })} className="input-field mt-1 max-w-xs" />
              </label>
            )}
          </div>

          <div className="grid gap-3 rounded-xl border border-[#E3E9E1] p-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#17221A]">
              Listing status
              <select
                disabled={editing && form.status === 'UNCHANGED'}
                value={form.status}
                onChange={(event) => setForm({ ...form, status: event.target.value })}
                className="input-field mt-1"
              >
                {form.status === 'UNCHANGED' && <option value="UNCHANGED">Keep current status</option>}
                <option value="APPROVED">Active</option>
                <option value="PAUSED">Inactive</option>
              </select>
              <span className="mt-1 block font-normal text-[#647067]">Booking and maintenance availability is calculated automatically.</span>
            </label>
            <div className="text-xs text-[#647067]">
              <p className="flex items-center gap-1 font-semibold text-[#17221A]"><MapPin className="h-3.5 w-3.5" /> Registered owner location</p>
              {registeredAddress ? (
                <p className="mt-1">{[registeredAddress.street, registeredAddress.village, registeredAddress.district, registeredAddress.state, registeredAddress.pincode].filter(Boolean).join(', ') || 'Address details incomplete'}</p>
              ) : (
                <p className="mt-1">
                  {ownerProfileLoading
                    ? 'Loading registered location…'
                    : adminMode && !editing
                      ? 'Select an owner to use their registered location.'
                      : ownerProfileFailed
                        ? <>Could not load your registered location. <button type="button" className="underline" onClick={() => refetchOwnerProfile()}>Retry</button></>
                        : 'Add a district and state to your business profile before listing equipment.'}
                </p>
              )}
              {registeredAddressIncomplete && !editing && (
                <div role="alert" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  Complete the business name, contact number and full registered address (street, village/city, district, state and pincode) before listing equipment.
                  {!adminMode && <Link to="/owner/business-profile" target="_blank" rel="noreferrer" className="ml-1 font-semibold underline">Complete profile in another tab</Link>}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border-2 border-dashed border-[#E3E9E1] bg-[#F8FAF6] p-4">
            <div className="mb-3 flex flex-wrap gap-3">
              {(existing?.images || []).map((image) => (
                <div key={image._id} className="relative">
                  <img src={image.secureUrl} alt={`${form.name || 'Equipment'} photo`} className="h-20 w-24 rounded-lg object-cover" />
                  <button
                    type="button"
                    disabled={deleteImageMutation.isPending}
                    className="absolute -right-2 -top-2 rounded-full bg-white p-1 text-red-600 shadow"
                    aria-label="Remove saved equipment photo"
                    onClick={() => deleteImageMutation.mutate(image._id)}
                  ><X className="h-3.5 w-3.5" /></button>
                </div>
              ))}
              {filePreviews.map((url, index) => (
                <div key={`${files[index]?.name}-${index}`} className="relative">
                  <img src={url} alt={`${files[index]?.name || 'New'} preview`} className="h-20 w-24 rounded-lg object-cover" />
                  <button type="button" className="absolute -right-2 -top-2 rounded-full bg-white p-1 text-red-600 shadow" aria-label={`Remove ${files[index]?.name || 'selected'} photo`} onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <label className="flex cursor-pointer flex-col items-center gap-1.5 text-center">
              <Upload className="h-6 w-6 text-[#287A3D]" />
              <span className="text-sm font-semibold text-[#17221A]">Add equipment photos ({(existing?.images?.length || 0) + files.length}/4)</span>
              <span className="text-xs text-[#647067]">JPEG, PNG or WebP; maximum 5 MB each. Existing photos remain until removed.</span>
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} className="hidden" />
            </label>
          </div>

          <button
            type="submit"
            disabled={
              submitting
              || categoriesLoading
              || categoriesFailed
              || selectableCategories.length === 0
              || (!adminMode && !editing && (ownerProfileLoading || ownerProfileFailed))
              || (adminMode && !editing && (ownersLoading || ownersFailed || owners.length === 0))
              || registeredAddressIncomplete
            }
            className="btn-primary"
          >
            {submitting ? 'Saving…' : editing ? 'Save equipment changes' : 'Create equipment listing'}
          </button>
        </form>
      )}
    </div>
  );
}
