import { useSelector } from 'react-redux';
import { PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';

export function SettingsPage() {
  const { user } = useSelector((state) => state.auth);
  return (
    <div className="max-w-2xl">
      <PageHeader title="Account Settings" description="View your account metadata and security details." />
      <div className="card p-6 space-y-4 text-sm">
        <div className="flex justify-between border-b border-[#E3E9E1] pb-3">
          <span className="text-[#647067]">Full Name</span>
          <span className="font-semibold text-[#17221A]">{user?.name}</span>
        </div>
        <div className="flex justify-between border-b border-[#E3E9E1] pb-3">
          <span className="text-[#647067]">Email</span>
          <span className="font-semibold text-[#17221A]">{user?.email}</span>
        </div>
        <div className="flex justify-between border-b border-[#E3E9E1] pb-3">
          <span className="text-[#647067]">Role</span>
          <span className="badge bg-[#EAF5E8] text-[#287A3D]">{user?.role}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#647067]">Account Status</span>
          <StatusBadge status={user?.accountStatus || 'ACTIVE'} />
        </div>
      </div>
    </div>
  );
}
