import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LifeBuoy, MessageSquare, Plus, Send, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '@/services/api';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { formatDateTime } from '@/lib/utils';

const CATEGORIES = ['FRAUD', 'SECURITY', 'PAYMENT', 'BOOKING', 'EQUIPMENT', 'ACCOUNT', 'TECHNICAL', 'OTHER'];
const STATUSES = ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_USER', 'RESOLVED', 'CLOSED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

const displayStatus = (status = '') => status.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase());

export function SupportTicketsPage() {
  const { user } = useSelector((state) => state.auth);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const isAdmin = user?.role === 'SUPER_ADMIN';
  const { data, isLoading, isError } = useQuery({
    queryKey: ['support-tickets', status, search],
    queryFn: async () => (await api.get('/support/tickets', {
      params: { status: status || undefined, search: search || undefined, limit: 50 },
    })).data.data,
  });
  const tickets = data?.tickets || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title={isAdmin ? 'Support Center' : 'My Support Tickets'}
        description={isAdmin ? 'Review and respond to farmer and rental owner requests.' : 'Create a ticket and follow every response in one place.'}
        actions={!isAdmin && <Link to="/support/new" className="btn-primary"><Plus className="h-4 w-4" /> New ticket</Link>}
      />
      {isAdmin && (
        <div className="card flex flex-wrap gap-3 p-4">
          <label className="text-sm font-medium">Status
            <select className="input-field mt-1 min-w-48" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((value) => <option key={value} value={value}>{displayStatus(value)}</option>)}
            </select>
          </label>
          <label className="min-w-52 flex-1 text-sm font-medium">Search
            <input className="input-field mt-1" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Ticket ID or subject" />
          </label>
        </div>
      )}
      {isLoading ? <LoadingSkeleton rows={5} /> : isError ? (
        <div role="alert" className="card p-5 text-sm text-red-700">Could not load support tickets. Please retry.</div>
      ) : tickets.length === 0 ? (
        <EmptyState icon={LifeBuoy} title="No support tickets" description={isAdmin ? 'There are no tickets matching these filters.' : 'Need help with a booking, payment, account or equipment? Create a ticket.'} action={!isAdmin && <Link to="/support/new" className="btn-primary">Create a ticket</Link>} />
      ) : (
        <div className="card divide-y divide-[#E3E9E1]">
          {tickets.map((ticket) => (
            <Link key={ticket._id} to={`/support/${ticket._id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-[#F8FAF6]">
              <div className="min-w-0">
                <p className="font-semibold text-[#17221A]">{ticket.subject}</p>
                <p className="mt-1 text-xs text-[#647067]">
                  {ticket.ticketId} · {ticket.category} · {isAdmin && ticket.userId ? `${ticket.userId.name} · ${ticket.userId.role}` : ''} · Updated {formatDateTime(ticket.lastMessageAt)}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-full bg-[#F8FAF6] px-2.5 py-1 font-semibold text-[#526254]">{ticket.priority}</span>
                <span className={`rounded-full px-2.5 py-1 font-semibold ${ticket.status === 'OPEN' || ticket.status === 'IN_PROGRESS' ? 'bg-[#EAF5E8] text-[#287A3D]' : 'bg-[#F3F4F2] text-[#647067]'}`}>{displayStatus(ticket.status)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function CreateSupportTicketPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ subject: '', category: 'OTHER', priority: 'MEDIUM', description: '', relatedBookingId: '', relatedPaymentId: '' });
  const [files, setFiles] = useState([]);
  const mutation = useMutation({
    mutationFn: async () => {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => value && body.append(key, value));
      files.forEach((file) => body.append('attachments', file));
      return (await api.post('/support/tickets', body)).data.data;
    },
    onSuccess: (ticket) => {
      toast.success('Support ticket created');
      navigate(`/support/${ticket._id}`);
    },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not create support ticket'),
  });
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title="Create a Support Ticket" description="Share the issue details. Do not include passwords, OTPs, or payment card information." />
      <form className="card space-y-4 p-5" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
        <label className="block text-sm font-medium">Subject
          <input required minLength={5} maxLength={160} className="input-field mt-1" value={form.subject} onChange={(event) => update('subject', event.target.value)} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Category
            <select className="input-field mt-1" value={form.category} onChange={(event) => update('category', event.target.value)}>
              {CATEGORIES.map((value) => <option key={value} value={value}>{displayStatus(value)}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Priority
            <select className="input-field mt-1" value={form.priority} onChange={(event) => update('priority', event.target.value)}>
              {PRIORITIES.map((value) => <option key={value} value={value}>{displayStatus(value)}</option>)}
            </select>
          </label>
        </div>
        <label className="block text-sm font-medium">Description
          <textarea required minLength={10} maxLength={5000} rows={6} className="input-field mt-1" value={form.description} onChange={(event) => update('description', event.target.value)} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Related booking ID <span className="font-normal text-[#647067]">(optional)</span>
            <input className="input-field mt-1" value={form.relatedBookingId} onChange={(event) => update('relatedBookingId', event.target.value)} />
          </label>
          <label className="block text-sm font-medium">Related payment ID <span className="font-normal text-[#647067]">(optional)</span>
            <input className="input-field mt-1" value={form.relatedPaymentId} onChange={(event) => update('relatedPaymentId', event.target.value)} />
          </label>
        </div>
        <label className="block text-sm font-medium">Attachments <span className="font-normal text-[#647067]">(up to 3 files, 8 MB each; images or PDF)</span>
          <input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="mt-2 block w-full text-sm" onChange={(event) => setFiles(Array.from(event.target.files || []).slice(0, 3))} />
          {files.length > 0 && <span className="mt-1 block text-xs text-[#647067]">{files.map((file) => file.name).join(', ')}</span>}
        </label>
        <div className="flex flex-wrap gap-3 pt-2">
          <button type="submit" disabled={mutation.isPending} className="btn-primary"><Send className="h-4 w-4" /> {mutation.isPending ? 'Submitting…' : 'Submit ticket'}</button>
          <Link to="/support" className="btn-secondary">Cancel</Link>
        </div>
      </form>
    </div>
  );
}

export function SupportTicketDetailPage() {
  const { id } = useParams();
  const { user } = useSelector((state) => state.auth);
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState([]);
  const [internalNote, setInternalNote] = useState(false);
  const isAdmin = user?.role === 'SUPER_ADMIN';
  const { data: ticket, isLoading, isError } = useQuery({
    queryKey: ['support-ticket', id],
    queryFn: async () => (await api.get(`/support/tickets/${id}`)).data.data,
  });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['support-ticket', id] });
    queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };
  const replyMutation = useMutation({
    mutationFn: async () => {
      const body = new FormData();
      body.append('message', message);
      if (internalNote) body.append('isInternalNote', 'true');
      files.forEach((file) => body.append('attachments', file));
      return api.post(`/support/tickets/${id}/messages`, body);
    },
    onSuccess: () => { setMessage(''); setFiles([]); setInternalNote(false); refresh(); toast.success('Reply sent'); },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not send reply'),
  });
  const updateMutation = useMutation({
    mutationFn: (body) => api.patch(`/support/tickets/${id}`, body),
    onSuccess: () => { refresh(); toast.success('Ticket updated'); },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not update ticket'),
  });
  const reopenMutation = useMutation({
    mutationFn: () => api.post(`/support/tickets/${id}/reopen`),
    onSuccess: () => { refresh(); toast.success('Ticket reopened'); },
    onError: (error) => toast.error(error.response?.data?.message || 'Could not reopen ticket'),
  });

  if (isLoading) return <LoadingSkeleton rows={5} />;
  if (isError || !ticket) return <div role="alert" className="card p-5 text-sm text-red-700">Could not load this ticket. It may have been removed or you may not have access.</div>;
  const canReply = !['RESOLVED', 'CLOSED'].includes(ticket.status);

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader title={ticket.subject} description={`${ticket.ticketId} · ${ticket.category} · Created ${formatDateTime(ticket.createdAt)}`} actions={<Link to="/support" className="btn-secondary">All tickets</Link>} />
      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm"><span className="font-semibold">Status</span><span className="rounded-full bg-[#EAF5E8] px-3 py-1 text-xs font-semibold text-[#287A3D]">{displayStatus(ticket.status)}</span><span className="rounded-full bg-[#F8FAF6] px-3 py-1 text-xs">{ticket.priority}</span></div>
          {isAdmin && <div className="flex flex-wrap gap-2">
            <select aria-label="Ticket status" className="input-field min-w-44" value={ticket.status} onChange={(event) => updateMutation.mutate({ status: event.target.value })}>
              {STATUSES.map((value) => <option key={value} value={value}>{displayStatus(value)}</option>)}
            </select>
            <select aria-label="Ticket priority" className="input-field min-w-36" value={ticket.priority} onChange={(event) => updateMutation.mutate({ status: ticket.status, priority: event.target.value })}>
              {PRIORITIES.map((value) => <option key={value} value={value}>{displayStatus(value)}</option>)}
            </select>
          </div>}
        </div>
        {ticket.attachments?.length > 0 && <AttachmentList attachments={ticket.attachments} />}
      </section>
      <section className="card divide-y divide-[#E3E9E1]">
        {(ticket.messages || []).map((entry) => (
          <article key={entry._id} className={`p-5 ${entry.isInternalNote ? 'bg-amber-50/60' : ''}`}>
            <div className="mb-2 flex flex-wrap items-center gap-x-2 text-xs text-[#647067]">
              <span className="font-semibold text-[#17221A]">{entry.senderId?.name || 'Support'}</span>
              <span>{entry.senderRole?.replace('_', ' ')}</span>
              <span>{formatDateTime(entry.createdAt)}</span>
              {entry.isInternalNote && <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">Internal note</span>}
            </div>
            <p className="whitespace-pre-wrap text-sm text-[#344238]">{entry.message}</p>
            <AttachmentList attachments={entry.attachments} />
          </article>
        ))}
      </section>
      {!canReply ? (
        <div className="card flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <span>This ticket is {ticket.status.toLowerCase()}. Reopen it if you still need help.</span>
          {!isAdmin && <button className="btn-secondary" disabled={reopenMutation.isPending} onClick={() => reopenMutation.mutate()}><RotateCcw className="h-4 w-4" /> Reopen ticket</button>}
        </div>
      ) : (
        <form className="card space-y-3 p-5" onSubmit={(event) => { event.preventDefault(); replyMutation.mutate(); }}>
          <label className="block text-sm font-semibold">Reply
            <textarea required minLength={1} maxLength={5000} rows={4} className="input-field mt-1" value={message} onChange={(event) => setMessage(event.target.value)} />
          </label>
          {isAdmin && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={internalNote} onChange={(event) => setInternalNote(event.target.checked)} /> Internal note (visible only to support staff)</label>}
          <input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => setFiles(Array.from(event.target.files || []).slice(0, 3))} />
          {files.length > 0 && <p className="text-xs text-[#647067]">{files.map((file) => file.name).join(', ')}</p>}
          <button type="submit" disabled={replyMutation.isPending} className="btn-primary"><MessageSquare className="h-4 w-4" /> {replyMutation.isPending ? 'Sending…' : 'Send reply'}</button>
        </form>
      )}
    </div>
  );
}

function AttachmentList({ attachments = [] }) {
  if (!attachments.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {attachments.map((attachment) => (
        <a key={`${attachment.fileName}-${attachment.url}`} href={attachment.url} target="_blank" rel="noreferrer" className="rounded-lg border border-[#E3E9E1] px-3 py-2 text-xs font-medium text-[#287A3D] hover:bg-[#F8FAF6]">
          {attachment.fileName}
        </a>
      ))}
    </div>
  );
}
