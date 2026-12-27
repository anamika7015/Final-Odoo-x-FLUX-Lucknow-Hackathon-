import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';

export function OwnerOperatorsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: '', email: '', mobileNumber: '', licenseNumber: '', experienceYears: '', hourlyRate: '' });
  const [formErrors, setFormErrors] = useState({});

  const updateFormField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFormErrors((current) => ({ ...current, [field]: undefined }));
  };

  const { data: operators = [], isLoading } = useQuery({
    queryKey: ['owner-operators'],
    queryFn: async () => (await api.get('/owners/operators')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/owners/operators', payload),
    onSuccess: () => {
      toast.success('Operator account created');
      setForm({ name: '', email: '', mobileNumber: '', licenseNumber: '', experienceYears: '', hourlyRate: '' });
      setFormErrors({});
      queryClient.invalidateQueries({ queryKey: ['owner-operators'] });
    },
    onError: (err) => {
      const errors = err.response?.data?.errors || [];
      setFormErrors(Object.fromEntries(errors.map(({ field, message }) => [field, message])));
      toast.error(errors[0]?.message || err.response?.data?.message || 'Failed to add operator');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Operators" description="Manage machine operators, hourly pay rates, and assigned equipment jobs." />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFormErrors({});
          createMutation.mutate({ ...form, experienceYears: Number(form.experienceYears || 0), hourlyRate: Number(form.hourlyRate || 0) });
        }}
        className="card p-5 grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        <div>
          <input required placeholder="Operator Name" value={form.name} onChange={(e) => updateFormField('name', e.target.value)} className="input-field" aria-invalid={Boolean(formErrors.name)} />
          {formErrors.name && <p role="alert" className="mt-1 text-xs text-red-700">{formErrors.name}</p>}
        </div>
        <div>
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => updateFormField('email', e.target.value)} className="input-field" aria-invalid={Boolean(formErrors.email)} />
          {formErrors.email && <p role="alert" className="mt-1 text-xs text-red-700">{formErrors.email}</p>}
        </div>
        <div>
          <input
            required
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={16}
            placeholder="Mobile (10 digits or +91...)"
            value={form.mobileNumber}
            onChange={(e) => updateFormField('mobileNumber', e.target.value)}
            className="input-field"
            aria-invalid={Boolean(formErrors.mobileNumber)}
          />
          {formErrors.mobileNumber && <p role="alert" className="mt-1 text-xs text-red-700">{formErrors.mobileNumber}</p>}
        </div>
        <div>
          <input maxLength={50} placeholder="License Number (optional)" value={form.licenseNumber} onChange={(e) => updateFormField('licenseNumber', e.target.value)} className="input-field" aria-invalid={Boolean(formErrors.licenseNumber)} />
          {formErrors.licenseNumber && <p role="alert" className="mt-1 text-xs text-red-700">{formErrors.licenseNumber}</p>}
        </div>
        <div>
          <input min={0} max={60} step={1} type="number" placeholder="Experience (years)" value={form.experienceYears} onChange={(e) => updateFormField('experienceYears', e.target.value)} className="input-field" aria-invalid={Boolean(formErrors.experienceYears)} />
          {formErrors.experienceYears && <p role="alert" className="mt-1 text-xs text-red-700">{formErrors.experienceYears}</p>}
        </div>
        <input min={0} step="0.01" type="number" placeholder="Wage per hour (₹)" value={form.hourlyRate} onChange={(e) => updateFormField('hourlyRate', e.target.value)} className="input-field" />
        <button type="submit" disabled={createMutation.isPending} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Operator
        </button>
      </form>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : operators.length === 0 ? (
        <EmptyState icon={Users} title="No operators added" description="Add operators to assign trips and track equipment live." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {operators.map((op) => (
            <div key={op._id} className="card p-4 space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-[#17221A]">{op.userId?.name}</h3>
                  <p className="text-xs text-[#647067]">{op.mobileNumber}</p>
                </div>
                <StatusBadge status={op.currentStatus || op.availabilityStatus} />
              </div>
              <p className="text-xs text-[#647067]">
                {op.profileDetails?.experienceYears || 0} yrs exp • {op.profileDetails?.licenseNumber || 'No license added'}
              </p>
              {op.activeBookingEnd && <p className="text-xs text-[#647067]">Booked until {new Date(op.activeBookingEnd).toLocaleString()}</p>}
              {!op.activeBookingEnd && op.nextBookingStart && <p className="text-xs text-[#647067]">Upcoming booking {new Date(op.nextBookingStart).toLocaleString()}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
