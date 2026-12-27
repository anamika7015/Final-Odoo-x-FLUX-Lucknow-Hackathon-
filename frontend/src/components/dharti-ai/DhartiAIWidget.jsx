import { useState } from 'react';
import { Bot, UserRound, X, Minus, Send, Sparkles } from 'lucide-react';
import { useSelector } from 'react-redux';
import { api } from '@/services/api';

const PROMPTS_BY_ROLE = {
  FARMER: ['Find available equipment near Lucknow', 'Show my booking status', 'Update my farmer profile'],
  OWNER: ['Show my equipment listings', 'Update my owner profile', 'Help me create an equipment listing'],
  SUPER_ADMIN: ['Show equipment waiting for review', 'Approve or reject a listing by equipment code', 'Show my profile'],
  GUEST: ['Find available equipment', 'How do I rent equipment?', 'How can I list equipment?'],
};

const CONFIRM_LABELS = {
  UPDATE_FARMER_PROFILE: 'Confirm and save',
  UPDATE_OWNER_PROFILE: 'Confirm and save',
  CREATE_OWNER_EQUIPMENT: 'Confirm and create listing',
  UPDATE_OWNER_EQUIPMENT: 'Confirm and save listing',
  REQUEST_BOOKING: 'Confirm temporary booking hold',
  ADMIN_SET_LISTING_VISIBILITY: 'Confirm moderation action',
  ADMIN_SET_OWNER_STATUS: 'Confirm moderation action',
};

function getChatErrorMessage(error) {
  const status = error.response?.status;
  if (!error.response) return 'Could not reach the Dharti API. Check your connection and API URL, then retry.';
  if (status === 503) return error.response.data?.message || 'DHARTI AI is not configured or is temporarily rate-limited.';
  if (status === 502) return 'The AI provider is temporarily unavailable. Please retry in a moment.';
  return error.response.data?.message || 'DHARTI AI could not reply. Please try again.';
}

function getActionSuccessMessage(action, result) {
  if (action.type === 'CREATE_OWNER_EQUIPMENT') {
    const listing = result?.listing;
    return `Listing created${listing?.equipmentCode ? ` with equipment code ${listing.equipmentCode}` : ''}. Add photos and review the listing from your owner dashboard.`;
  }
  if (action.type === 'REQUEST_BOOKING') {
    const bookingNumber = result?.bookingNumber;
    return `Temporary booking hold${bookingNumber ? ` ${bookingNumber}` : ''} created. Complete payment from your bookings page before the hold expires.`;
  }
  if (
    action.type === 'ADMIN_SET_LISTING_VISIBILITY' ||
    action.type === 'ADMIN_REVIEW_LISTING' ||
    action.type === 'ADMIN_SET_OWNER_STATUS'
  ) {
    return 'Moderation action completed and recorded.';
  }
  return 'Your changes were saved successfully.';
}

function renderInline(text, keyPrefix) {
  const chunks = String(text).split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return chunks.map((chunk, index) => {
    const key = `${keyPrefix}-${index}`;
    if (chunk.startsWith('**') && chunk.endsWith('**')) {
      return <strong key={key} className="font-bold">{chunk.slice(2, -2)}</strong>;
    }
    return <span key={key}>{chunk}</span>;
  });
}

function StructuredAnswer({ content }) {
  const lines = String(content || '').replace(/\r/g, '').split('\n');
  const blocks = [];
  let paragraph = [];
  let list = [];
  let listType = '';
  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: 'paragraph', text: paragraph.join(' '), key: `p-${blocks.length}` });
    paragraph = [];
  };
  const flushList = () => {
    if (list.length) blocks.push({ type: listType, items: list, key: `list-${blocks.length}` });
    list = [];
    listType = '';
  };

  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      flushList();
      return;
    }
    const heading = line.match(/^(?:#{1,3}\s+|\*\*)(.+?)(?:\*\*)?$/);
    const bullet = line.match(/^(?:[-*•]\s+)(.+)$/);
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'heading', text: heading[1].replace(/\*\*$/g, ''), key: `h-${index}` });
    } else if (bullet || numbered) {
      flushParagraph();
      const nextType = numbered ? 'ordered' : 'unordered';
      if (listType && listType !== nextType) flushList();
      listType = nextType;
      list.push({ text: (bullet || numbered)[1], key: `li-${index}` });
    } else {
      flushList();
      if (!paragraph.length && /:$/.test(line) && line.length < 75) {
        blocks.push({ type: 'heading', text: line.replace(/:$/, ''), key: `h-${index}` });
      } else {
        paragraph.push(line);
      }
    }
  });
  flushParagraph();
  flushList();

  return (
    <div className="space-y-2 leading-relaxed">
      {blocks.map((block) => {
        if (block.type === 'heading') return <p key={block.key} className="font-bold text-[#1D3221]">{renderInline(block.text, block.key)}</p>;
        if (block.type === 'unordered' || block.type === 'ordered') {
          const List = block.type === 'ordered' ? 'ol' : 'ul';
          return <List key={block.key} className={`space-y-1.5 pl-5 ${block.type === 'ordered' ? 'list-decimal' : 'list-disc'}`}>{block.items.map((item) => <li key={item.key} className="pl-0.5">{renderInline(item.text, item.key)}</li>)}</List>;
        }
        return <p key={block.key}>{renderInline(block.text, block.key)}</p>;
      })}
    </div>
  );
}

function ChatAvatar({ role, avatar }) {
  const isUser = role === 'user';
  return (
    <span className={`mt-1 grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full ring-1 ${isUser ? 'bg-[#E5F1E0] text-[#287A3D] ring-[#C9DFC2]' : 'bg-white text-[#287A3D] ring-[#DAE6D7]'}`} aria-hidden="true">
      {isUser && avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : isUser ? <UserRound className="h-[17px] w-[17px]" /> : <Bot className="h-[17px] w-[17px]" />}
    </span>
  );
}

export function DhartiAIWidget() {
  const user = useSelector((state) => state.auth.user);
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [retryText, setRetryText] = useState('');
  const [actionPendingId, setActionPendingId] = useState('');
  const prompts = PROMPTS_BY_ROLE[user?.role] || PROMPTS_BY_ROLE.GUEST;

  const sendMessage = async (text = draft) => {
    const content = text.trim();
    if (!content || pending) return;
    const userMessage = { id: `${Date.now()}-user`, role: 'user', content };
    const nextMessages = [...messages, userMessage].slice(-12);
    setMessages(nextMessages);
    setDraft('');
    setPending(true);
    setError('');
    try {
      const history = nextMessages
        .filter((message) => !message.excludeFromAi)
        .map(({ role, content: messageContent }) => ({ role, content: messageContent }));
      const response = await api.post('/ai/chat', { messages: history });
      const data = response.data.data;
      const excludePair = Boolean(data.action || data.serverResult);
      const updatedMessages = nextMessages.map((message) =>
        message.id === userMessage.id && excludePair ? { ...message, excludeFromAi: true } : message
      );
      setMessages([
        ...updatedMessages,
        {
          id: `${Date.now()}-assistant`,
          role: 'assistant',
          content: typeof data.answer === 'string' ? data.answer : JSON.stringify(data.answer, null, 2),
          action: data.action || null,
          actionStatus: data.action ? 'pending' : '',
          excludeFromAi: Boolean(data.action || data.serverResult),
          serverResult: Boolean(data.serverResult),
        },
      ].slice(-12));
      setRetryText('');
    } catch (err) {
      setError(getChatErrorMessage(err));
      setRetryText(content);
    } finally {
      setPending(false);
    }
  };

  const executeAction = async (action) => {
    if (action.type === 'UPDATE_FARMER_PROFILE') {
      return api.patch('/farmers/profile', action.payload);
    }
    if (action.type === 'UPDATE_OWNER_PROFILE') {
      return api.patch('/owners/me', action.payload);
    }
    if (action.type === 'CREATE_OWNER_EQUIPMENT') {
      return api.post('/owners/equipment', action.payload);
    }
    if (action.type === 'UPDATE_OWNER_EQUIPMENT') {
      return api.patch(`/owners/equipment/${action.payload.equipmentId}`, action.payload.changes);
    }
    if (action.type === 'REQUEST_BOOKING') {
      return api.post('/bookings', action.payload);
    }
    if (action.type === 'ADMIN_SET_LISTING_VISIBILITY') {
      return api.patch(`/admin/equipment/${action.payload.equipmentId}/visibility`, {
        action: action.payload.action,
      });
    }
    if (action.type === 'ADMIN_REVIEW_LISTING') {
      const { equipmentId, ...body } = action.payload;
      return api.patch(`/admin/equipment/${equipmentId}/approve`, body);
    }
    if (action.type === 'ADMIN_SET_OWNER_STATUS') {
      return api.patch(`/admin/owners/${action.payload.ownerId}/status`, {
        accountStatus: action.payload.accountStatus,
      });
    }
    throw new Error('This DHARTI AI action is not supported.');
  };

  const confirmAction = async (message) => {
    if (!message.action || actionPendingId) return;
    setActionPendingId(message.id);
    setMessages((current) => current.map((item) =>
      item.id === message.id ? { ...item, actionStatus: 'saving', actionError: '' } : item
    ));
    try {
      const response = await executeAction(message.action);
      const result = response.data?.data;
      setMessages((current) => current.map((item) =>
        item.id === message.id
          ? {
              ...item,
              content: `${item.content}\n\n${getActionSuccessMessage(item.action, result)}`,
              actionStatus: 'confirmed',
              actionError: '',
            }
          : item
      ));
    } catch (err) {
      setMessages((current) => current.map((item) =>
        item.id === message.id
          ? {
              ...item,
              actionStatus: 'failed',
              actionError: err.response?.data?.message || 'The action could not be completed. Review the details and try again.',
            }
          : item
      ));
    } finally {
      setActionPendingId('');
    }
  };

  const cancelAction = (messageId) => {
    setMessages((current) => current.map((item) =>
      item.id === messageId ? { ...item, actionStatus: 'cancelled' } : item
    ));
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      {open && !minimized && (
        <section aria-label="DHARTI AI chat" className="mb-3 flex h-[min(600px,calc(100dvh-110px))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#DCE5D9] bg-white shadow-2xl">
          <header className="flex items-center justify-between bg-[#287A3D] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15"><Bot className="h-5 w-5" /></span>
              <div><p className="text-sm font-bold tracking-wide">DHARTI AI</p><p className="text-[11px] text-white/80">Online assistant · {user?.role || 'Guest'}</p></div>
            </div>
            <div className="flex gap-1">
              <button type="button" onClick={() => setMinimized(true)} aria-label="Minimize chat" className="rounded p-1.5 hover:bg-white/15"><Minus className="h-4 w-4" /></button>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="rounded p-1.5 hover:bg-white/15"><X className="h-4 w-4" /></button>
            </div>
          </header>
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAF6] p-4" aria-live="polite" aria-relevant="additions text">
            {messages.length === 0 && (
              <>
                <div className="flex items-start gap-2">
                  <ChatAvatar role="assistant" />
                  <div className="max-w-[calc(100%-2.5rem)] rounded-2xl rounded-tl-md border border-[#E3E9E1] bg-white p-3 text-sm text-[#536056] shadow-sm">
                    <StructuredAnswer content="Namaste! I can explain Dharti, search live equipment, and help with your account.\n\nEvery change or booking is shown for your confirmation before it is saved." />
                  </div>
                </div>
                <div className="rounded-xl bg-[#EEF4EB] p-3 text-xs leading-relaxed text-[#536056]">
                  Chat messages are sent to Gemini. Account summaries are fetched by Dharti and are not added to AI prompts. Do not send passwords, OTPs, bank details, tax IDs, or secret keys.
                </div>
              </>
            )}
            {messages.map((message, index) => (
              <div
                key={message.id || `${index}-${message.role}`}
                className={`flex w-full items-end gap-2 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
              >
                <ChatAvatar role={message.role} avatar={message.role === 'user' ? user?.avatar : null} />
                <div className={`max-w-[calc(100%-2.5rem)] rounded-2xl px-3 py-2 text-sm shadow-sm ${message.role === 'user' ? 'rounded-br-md bg-[#287A3D] text-white' : 'rounded-bl-md border border-[#E3E9E1] bg-white text-[#243128]'}`}>
                  {message.role === 'assistant' ? <StructuredAnswer content={message.content} /> : <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>}
                  {message.action && (
                    <div className="mt-3 rounded-xl border border-[#C9D8C6] bg-[#F8FAF6] p-3 text-[#243128]">
                    <p className="font-semibold">{message.action.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#536056]">{message.action.description}</p>
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs font-semibold text-[#287A3D]">Review exact details</summary>
                      <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-white p-2 text-[11px] leading-relaxed">
                        {JSON.stringify(message.action.payload, null, 2)}
                      </pre>
                    </details>
                    {message.actionError && <p role="alert" className="mt-2 text-xs text-red-700">{message.actionError}</p>}
                    {message.actionStatus === 'confirmed' && <p className="mt-2 text-xs font-semibold text-[#287A3D]">Confirmed</p>}
                    {message.actionStatus === 'cancelled' && <p className="mt-2 text-xs text-[#647067]">Cancelled; no changes were made.</p>}
                    {message.actionStatus !== 'confirmed' && message.actionStatus !== 'cancelled' && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={message.actionStatus === 'saving' || Boolean(actionPendingId)}
                          onClick={() => confirmAction(message)}
                          className="rounded-lg bg-[#287A3D] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          {message.actionStatus === 'saving'
                            ? 'Saving…'
                            : CONFIRM_LABELS[message.action.type] || 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={message.actionStatus === 'saving' || Boolean(actionPendingId)}
                          onClick={() => cancelAction(message.id)}
                          className="rounded-lg border border-[#C9D8C6] px-3 py-2 text-xs font-semibold text-[#536056] disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                  )}
                </div>
              </div>
            ))}
            {pending && (
              <div className="flex items-end gap-2" role="status" aria-label="DHARTI AI is typing">
                <ChatAvatar role="assistant" />
                <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-[#E3E9E1] bg-white px-3.5 py-3 text-xs font-medium text-[#647067] shadow-sm">
                  <span>DHARTI AI is typing</span>
                  <span className="typing-dots" aria-hidden="true"><i /><i /><i /></span>
                </div>
              </div>
            )}
            {error && (
              <div role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">
                <p>{error}</p>
                {retryText && <button type="button" disabled={pending} onClick={() => sendMessage(retryText)} className="mt-1 font-semibold underline disabled:opacity-50">Retry</button>}
              </div>
            )}
            {messages.length === 0 && <div className="flex flex-wrap gap-2">{prompts.map((prompt) => <button key={prompt} type="button" onClick={() => sendMessage(prompt)} className="rounded-full border border-[#C9D8C6] bg-white px-3 py-1.5 text-left text-xs text-[#287A3D] hover:bg-[#EAF5E8]">{prompt}</button>)}</div>}
          </div>
          <form onSubmit={(event) => { event.preventDefault(); sendMessage(); }} className="flex items-center gap-2 border-t border-[#E3E9E1] bg-white p-3">
            <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} placeholder="Ask DHARTI AI…" aria-label="Message DHARTI AI" className="min-w-0 flex-1 rounded-lg border border-[#DCE5D9] px-3 py-2 text-sm outline-none focus:border-[#287A3D]" />
            <button type="submit" disabled={pending || !draft.trim()} aria-label="Send message" className="grid h-10 w-10 place-items-center rounded-lg bg-[#287A3D] text-white disabled:opacity-50"><Send className="h-4 w-4" /></button>
          </form>
        </section>
      )}
      <button type="button" onClick={() => { setOpen(!open); setMinimized(false); }} aria-expanded={open && !minimized} className="ml-auto flex items-center gap-2 rounded-full bg-[#287A3D] px-4 py-3 text-sm font-bold tracking-wide text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#226634] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#287A3D]">
        <Sparkles className="h-4 w-4" /> DHARTI AI
      </button>
    </div>
  );
}
