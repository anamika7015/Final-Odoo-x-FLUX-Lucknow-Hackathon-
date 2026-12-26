import { useState } from 'react';
import { Bot, X, Minus, Send, Sparkles } from 'lucide-react';
import { useSelector } from 'react-redux';
import { api } from '@/services/api';

const PROMPTS = [
  'How do I rent equipment?',
  'How can I list my equipment?',
  'What equipment categories are available?',
];

export function DhartiAIWidget() {
  const user = useSelector((state) => state.auth.user);
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const sendMessage = async (text = draft) => {
    const content = text.trim();
    if (!content || pending) return;
    const nextMessages = [...messages, { role: 'user', content }].slice(-12);
    setMessages(nextMessages);
    setDraft('');
    setPending(true);
    setError('');
    try {
      const response = await api.post('/ai/chat', { messages: nextMessages });
      setMessages([...nextMessages, { role: 'assistant', content: response.data.data.answer }].slice(-12));
    } catch (err) {
      setError(err.response?.data?.message || 'DHARTI AI could not reply. Please try again.');
    } finally {
      setPending(false);
    }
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
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAF6] p-4" aria-live="polite">
            {messages.length === 0 && <div className="rounded-xl border border-[#E3E9E1] bg-white p-3 text-sm text-[#536056]">Namaste! I can explain how Dharti Agri Rental works. I can’t see live prices or private booking information.</div>}
            {messages.map((message, index) => (
              <div key={`${index}-${message.role}`} className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${message.role === 'user' ? 'ml-auto bg-[#287A3D] text-white' : 'mr-auto border border-[#E3E9E1] bg-white text-[#243128]'}`}>
                {message.content}
              </div>
            ))}
            {pending && <div className="mr-auto rounded-xl border border-[#E3E9E1] bg-white px-3 py-2 text-sm text-[#647067]">DHARTI AI is typing…</div>}
            {error && <div role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{error}</div>}
            {messages.length === 0 && <div className="flex flex-wrap gap-2">{PROMPTS.map((prompt) => <button key={prompt} type="button" onClick={() => sendMessage(prompt)} className="rounded-full border border-[#C9D8C6] bg-white px-3 py-1.5 text-left text-xs text-[#287A3D] hover:bg-[#EAF5E8]">{prompt}</button>)}</div>}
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
