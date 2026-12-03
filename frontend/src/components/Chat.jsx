import { useRef, useState, useEffect } from 'react';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import { Toast } from 'primereact/toast';
import ReactMarkdown from 'react-markdown';
import { api } from '../lib/api';
import ReceiptConfirm from './ReceiptConfirm';

const SUGGESTIONS = [
  { icon: 'pi-shopping-cart', text: 'How much did I spend on groceries last month?' },
  { icon: 'pi-credit-card', text: 'What subscriptions am I paying for?' },
  { icon: 'pi-chart-line', text: 'Am I spending more than usual this month?' },
  { icon: 'pi-dollar', text: 'What was my biggest purchase?' },
];

// Markdown rendered with compact, chat-friendly element styles.
const MD = {
  p: (p) => <p className="mb-1.5 last:mb-0" {...p} />,
  ul: (p) => <ul className="list-disc pl-5 space-y-0.5 my-1" {...p} />,
  ol: (p) => <ol className="list-decimal pl-5 space-y-0.5 my-1" {...p} />,
  strong: (p) => <strong className="font-semibold" {...p} />,
  code: (p) => <code className="bg-slate-100 rounded px-1 py-0.5 text-[0.85em]" {...p} />,
};

function Avatar({ role }) {
  if (role === 'user') return null;
  return (
    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shrink-0 shadow-sm">
      <i className="pi pi-microchip-ai text-white text-sm" />
    </div>
  );
}

function TypingDots() {
  return (
    <div className="flex items-center gap-2">
      <Avatar role="assistant" />
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
        <div className="flex gap-1">
          {[0, 150, 300].map((d) => (
            <span key={d} className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-500 animate-bounce" style={{ animationDelay: `${d}ms` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Chat() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hi! I'm your finance assistant. Upload your transactions CSV to start, then ask me anything about your money." },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingReceipt, setPendingReceipt] = useState(null);
  const toast = useRef(null);
  const csvRef = useRef(null);
  const docRef = useRef(null);
  const receiptRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // We only send plain text turns to the backend as history (tool/content
  // blocks stay server-side), keeping payloads small.
  const send = async (text) => {
    const q = (text ?? input).trim();
    if (!q || loading) return;
    setInput('');
    const next = [...messages, { role: 'user', content: q }];
    setMessages(next);
    setLoading(true);
    try {
      const history = next.filter((m) => typeof m.content === 'string').slice(-8).map((m) => ({ role: m.role, content: m.content }));
      const res = await api.chat(q, history.slice(0, -1));
      setMessages((m) => [...m, { role: 'assistant', content: res.reply, meta: { tier: res.tier } }]);
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', content: `⚠️ ${e.message}`, error: true }]);
    } finally {
      setLoading(false);
    }
  };

  const onCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const r = await api.uploadCsv(file);
      toast.current.show({ severity: 'success', summary: 'CSV imported', detail: `${r.inserted} added, ${r.duplicates} dupes, ${r.rejectedCount || 0} rejected` });
      setMessages((m) => [...m, { role: 'assistant', content: `✅ Imported **${r.inserted}** transactions — ${r.duplicates} duplicates skipped, ${r.rejectedCount || 0} junk rows rejected. Ask me anything!` }]);
    } catch (err) {
      toast.current.show({ severity: 'error', summary: 'Import failed', detail: err.message });
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const onDoc = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const r = await api.uploadDoc(file);
      setMessages((m) => [...m, { role: 'assistant', content: `📄 Indexed **${file.name}** (${r.chunks} passages). You can now ask questions about it.` }]);
    } catch (err) {
      toast.current.show({ severity: 'error', summary: 'Document failed', detail: err.message });
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const onReceipt = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const r = await api.uploadReceipt(file);
      setPendingReceipt({ id: r.receiptId, ...r.extracted });
    } catch (err) {
      toast.current.show({ severity: 'error', summary: 'Receipt failed', detail: err.message });
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="h-full flex flex-col max-w-3xl mx-auto w-full">
      <Toast ref={toast} />

      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex items-start gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <Avatar role={m.role} />
            <div
              className={`max-w-[80%] px-4 py-2.5 text-[15px] leading-relaxed shadow-sm ${
                m.role === 'user'
                  ? 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-2xl rounded-tr-sm'
                  : m.error
                    ? 'bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-2xl rounded-tl-sm'
                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl rounded-tl-sm'
              }`}
            >
              {m.role === 'user' ? m.content : <ReactMarkdown components={MD}>{m.content}</ReactMarkdown>}
              {m.meta?.tier && (
                <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] text-slate-400 border-t border-slate-100 pt-1">
                  <i className="pi pi-bolt text-[9px]" />
                  routed: {m.meta.tier}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && <TypingDots />}

        {messages.length <= 1 && (
          <div className="pt-2">
            <p className="text-xs text-slate-400 dark:text-slate-500 mb-2 px-1">Try asking…</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.text}
                  onClick={() => send(s.text)}
                  className="flex items-center gap-2.5 text-left text-sm border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-slate-700 hover:border-indigo-200 dark:hover:border-indigo-500/40 text-slate-600 dark:text-slate-300 transition-colors"
                >
                  <i className={`pi ${s.icon} text-indigo-400`} />
                  {s.text}
                </button>
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-2 py-1.5 shadow-[0_4px_20px_-4px_rgba(79,70,229,0.25)] focus-within:border-indigo-400 focus-within:shadow-[0_6px_28px_-4px_rgba(79,70,229,0.45)] transition-all duration-200">
          <input ref={csvRef} type="file" accept=".csv" hidden onChange={onCsv} />
          <input ref={docRef} type="file" accept=".pdf,.txt,.md,image/*" hidden onChange={onDoc} />
          <input ref={receiptRef} type="file" accept="image/*" hidden onChange={onReceipt} />
          <Button icon="pi pi-file-import" rounded text severity="secondary" tooltip="Upload CSV" tooltipOptions={{ position: 'top' }} onClick={() => csvRef.current.click()} />
          <Button icon="pi pi-file-pdf" rounded text severity="secondary" tooltip="Upload document (RAG)" tooltipOptions={{ position: 'top' }} onClick={() => docRef.current.click()} />
          <Button icon="pi pi-camera" rounded text severity="secondary" tooltip="Upload receipt" tooltipOptions={{ position: 'top' }} onClick={() => receiptRef.current.click()} />
          <InputText
            className="flex-1 border-0 bg-transparent shadow-none focus:ring-0 dark:text-slate-100"
            value={input}
            placeholder="Ask about your spending…"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
          />
          <Button icon="pi pi-send" rounded onClick={() => send()} disabled={loading || !input.trim()} />
        </div>
      </div>

      {pendingReceipt && (
        <ReceiptConfirm
          receipt={pendingReceipt}
          onClose={() => setPendingReceipt(null)}
          onConfirmed={(tx) => {
            setPendingReceipt(null);
            toast.current.show({ severity: 'success', summary: 'Expense recorded', detail: `${tx.merchant} $${Math.abs(tx.amount)}` });
            setMessages((m) => [...m, { role: 'assistant', content: `✅ Recorded **${tx.merchant}** — $${Math.abs(tx.amount).toFixed(2)} as ${tx.category}.` }]);
          }}
        />
      )}
    </div>
  );
}
