import { useRef, useState } from 'react';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import { Toast } from 'primereact/toast';
import { api } from '../lib/api';
import ReceiptConfirm from './ReceiptConfirm';

const SUGGESTIONS = [
  'How much did I spend on groceries last month?',
  'What was my biggest purchase in March?',
  'What subscriptions am I paying for?',
  'Am I spending more than usual this month?',
];

export default function Chat() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hi! Upload your transactions CSV to start, then ask me anything about your money." },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingReceipt, setPendingReceipt] = useState(null);
  const toast = useRef(null);
  const csvRef = useRef(null);
  const receiptRef = useRef(null);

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
      setMessages((m) => [...m, { role: 'assistant', content: `⚠️ ${e.message}` }]);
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
      setMessages((m) => [...m, { role: 'assistant', content: `Imported **${r.inserted}** transactions (${r.duplicates} duplicates skipped, ${r.rejectedCount || 0} junk rows rejected). Ask me anything.` }]);
    } catch (err) {
      toast.current.show({ severity: 'error', summary: 'Import failed', detail: err.message });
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
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2 whitespace-pre-wrap ${m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-white border'}`}>
              {m.content}
              {m.meta?.tier && <div className="text-[10px] opacity-50 mt-1">routed: {m.meta.tier}</div>}
            </div>
          </div>
        ))}
        {loading && <div className="text-slate-400 text-sm px-2">thinking…</div>}
        {messages.length <= 1 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => send(s)} className="text-xs border rounded-full px-3 py-1 bg-white hover:bg-slate-50 text-slate-600">{s}</button>
            ))}
          </div>
        )}
      </div>

      <div className="border-t bg-white p-3 flex items-center gap-2">
        <input ref={csvRef} type="file" accept=".csv" hidden onChange={onCsv} />
        <input ref={receiptRef} type="file" accept="image/*" hidden onChange={onReceipt} />
        <Button icon="pi pi-file" rounded text severity="secondary" tooltip="Upload CSV" onClick={() => csvRef.current.click()} />
        <Button icon="pi pi-camera" rounded text severity="secondary" tooltip="Upload receipt" onClick={() => receiptRef.current.click()} />
        <InputText
          className="flex-1"
          value={input}
          placeholder="Ask about your spending…"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
        />
        <Button icon="pi pi-send" rounded onClick={() => send()} disabled={loading} />
      </div>

      {pendingReceipt && (
        <ReceiptConfirm
          receipt={pendingReceipt}
          onClose={() => setPendingReceipt(null)}
          onConfirmed={(tx) => {
            setPendingReceipt(null);
            toast.current.show({ severity: 'success', summary: 'Expense recorded', detail: `${tx.merchant} $${Math.abs(tx.amount)}` });
            setMessages((m) => [...m, { role: 'assistant', content: `Recorded **${tx.merchant}** — $${Math.abs(tx.amount).toFixed(2)} as ${tx.category}.` }]);
          }}
        />
      )}
    </div>
  );
}
