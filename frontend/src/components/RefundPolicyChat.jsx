import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';

const WELCOME = 'Hi! Ask me about refunds, billing, or a charge you do not recognize.';

export default function RefundPolicyChat() {
  const [open, setOpen] = useState(true);
  const [messages, setMessages] = useState([{ role: 'assistant', content: WELCOME }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  const send = async (event) => {
    event.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    const history = messages
      .filter((message) => !message.error)
      .slice(-8)
      .map(({ role, content }) => ({ role, content }));
    setMessages((current) => [...current, { role: 'user', content: question }]);
    setInput('');
    setLoading(true);

    try {
      const result = await api.refundPolicyChat(question, history);
      setMessages((current) => [...current, { role: 'assistant', content: result.reply }]);
    } catch (error) {
      setMessages((current) => [...current, { role: 'assistant', content: error.message, error: true }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-[60]">
      {open && (
        <section
          aria-label="Refund policy chat"
          className="absolute bottom-0 right-0 flex h-[400px] max-h-[calc(100vh-2.5rem)] w-[320px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        >
          <header className="flex items-center justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-white">
            <div>
              <h2 className="text-sm font-semibold">Refund policy help</h2>
              <p className="text-xs text-indigo-100">Ask about refunds and billing</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close refund policy chat"
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/15"
            >
              <i className="pi pi-times" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <p
                  className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-5 ${
                    message.role === 'user'
                      ? 'rounded-br-sm bg-indigo-600 text-white'
                      : message.error
                        ? 'rounded-bl-sm border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
                        : 'rounded-bl-sm bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {message.content}
                </p>
              </div>
            ))}
            {loading && <p className="text-xs text-slate-400">Thinking…</p>}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-3 dark:border-slate-700">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about the refund policy…"
              aria-label="Ask about the refund policy"
              maxLength={1000}
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="submit"
              aria-label="Send question"
              disabled={loading || !input.trim()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <i className="pi pi-send" />
            </button>
          </form>
        </section>
      )}

      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-label="Open refund policy help"
          className="flex h-12 items-center gap-2 rounded-full bg-indigo-600 px-4 text-sm font-medium text-white shadow-lg transition-colors hover:bg-indigo-700"
        >
          <i className="pi pi-comment" />
          Refund help
        </button>
      )}
    </div>
  );
}
