import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';

export function OwnerOperatorsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: '', email: '', mobileNumber: '', licenseNumber: '', experienceYears: '' });

  const { data: operators = [], isLoading } = useQuery({
    queryKey: ['owner-operators'],
    queryFn: async () => (await api.get('/owners/operators')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/owners/operators', payload),
    onSuccess: () => {
      toast.success('Operator account created');
      setForm({ name: '', email: '', mobileNumber: '', licenseNumber: '', experienceYears: '' });
      queryClient.invalidateQueries({ queryKey: ['owner-operators'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to add operator'),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Operators" description="Manage machine operators who execute assigned jobs and share live GPS." />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMutation.mutate({ ...form, experienceYears: Number(form.experienceYears || 0) });
        }}
        className="card p-5 grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        <input required placeholder="Operator Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
        <input required placeholder="Mobile Number" value={form.mobileNumber} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} className="input-field" />
        <input placeholder="License Number" value={form.licenseNumber} onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })} className="input-field" />
        <input type="number" placeholder="Experience (years)" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} className="input-field" />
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
