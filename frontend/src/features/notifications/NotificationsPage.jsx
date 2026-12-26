import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { formatDateTime } from '@/lib/utils';

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [filterType, setFilterType] = useState('');

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications', filterType],
    queryFn: async () =>
      (await api.get('/notifications', { params: filterType ? { type: filterType } : {} })).data.data,
  });

  const markRead = useMutation({
    mutationFn: (id) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
    },
  });

  const markAll = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => {
      toast.success('All notifications marked as read');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
    },
  });

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Booking alerts, return reminders (English & Hindi), and account updates"
        actions={
          <button onClick={() => markAll.mutate()} className="btn-secondary text-xs">
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        }
      />

      <div className="mb-4">
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="input-field max-w-xs"
        >
          <option value="">All notification types</option>
          <option value="BOOKING_CREATED">Bookings</option>
          <option value="PAYMENT_SUCCESS">Payments</option>
          <option value="RETURN_REMINDER">Return Reminders</option>
          <option value="OVERDUE_ALERT">Overdue Alerts</option>
          <option value="OPERATOR_ASSIGNED">Operator Assignments</option>
          <option value="OWNER_VERIFICATION">Verifications</option>
        </select>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="Notifications for bookings, payments, and return reminders will appear here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`card p-4 transition ${
                n.isRead ? 'bg-white' : 'bg-[#EAF5E8]/45 border-[#287A3D]/25'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!n.isRead && <span className="h-2 w-2 rounded-full bg-[#287A3D]" />}
                    <h3 className="text-sm font-semibold text-[#17221A]">{n.title}</h3>
                    <span className="badge bg-[#F8FAF6] text-[#647067] border border-[#E3E9E1]">
                      {n.type.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-sm text-[#647067]">{n.message}</p>
                  {n.messageHi && (
                    <p className="text-sm text-[#17221A]/80 bg-white/80 rounded-lg p-2 border border-[#E3E9E1]">
                      {n.messageHi}
                    </p>
                  )}
                  <p className="text-xs text-[#647067]">{formatDateTime(n.createdAt)}</p>
                </div>
                {!n.isRead && (
                  <button
                    onClick={() => markRead.mutate(n._id)}
                    className="btn-secondary py-1 px-2.5 text-xs shrink-0"
                  >
                    Mark read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
