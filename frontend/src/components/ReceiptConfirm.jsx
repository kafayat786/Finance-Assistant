import { useState } from 'react';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { InputNumber } from 'primereact/inputnumber';
import { IconField } from 'primereact/iconfield';
import { InputIcon } from 'primereact/inputicon';
import { Button } from 'primereact/button';
import { Message } from 'primereact/message';
import { api } from '../lib/api';

// Confirmation step before a receipt becomes a transaction. For low-confidence
// extractions (blurry/rotated/foreign) we warn and let the user fix fields,
// rather than silently recording a possibly-wrong expense.
export default function ReceiptConfirm({ receipt, onClose, onConfirmed }) {
  const [merchant, setMerchant] = useState(receipt.merchant || '');
  const [total, setTotal] = useState(receipt.total ?? null);
  const [date, setDate] = useState(receipt.date || new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const highConfidence = receipt.confidence === 'high';

  const confirm = async () => {
    setSaving(true);
    setError('');
    try {
      const { transaction } = await api.confirmReceipt(receipt.id, { merchant, total, date });
      onConfirmed(transaction);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const header = (
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-sm">
        <i className="pi pi-receipt text-white" />
      </div>
      <div className="leading-tight">
        <div className="font-semibold text-slate-800 dark:text-slate-100">Confirm receipt</div>
        <div className="text-xs text-slate-400">Review before saving as an expense</div>
      </div>
    </div>
  );

  const footer = (
    <div className="flex justify-end gap-2 pt-1">
      <Button label="Cancel" text severity="secondary" onClick={onClose} />
      <Button label="Record expense" icon="pi pi-check" onClick={confirm} loading={saving} disabled={!total} />
    </div>
  );

  const labelCls = 'text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide';
  const inputCls = '!rounded-lg';
  const pad = { padding: '10px' };

  return (
    <Dialog header={header} footer={footer} visible onHide={onClose} className="w-[27rem] max-w-[92vw]" dismissableMask>
      {/* Confidence banner */}
      <div
        className={`flex items-center gap-2 text-sm rounded-xl px-3.5 py-2.5 mb-5 ${
          highConfidence
            ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300'
        }`}
      >
        <i className={`pi ${highConfidence ? 'pi-check-circle' : 'pi-exclamation-triangle'} text-base`} />
        {highConfidence ? 'Read clearly — confirm to save.' : 'Low confidence — please check the details.'}
      </div>

      <div className="flex flex-col gap-4">
        <div>
          <label className={labelCls}>Merchant</label>
          <IconField iconPosition="left" className="mt-1.5 block">
            <InputIcon className="pi pi-shop text-slate-400" />
            <InputText className={`w-full ${inputCls}`} style={{ ...pad, paddingLeft: '2.5rem' }} value={merchant} placeholder="e.g. Whole Foods" onChange={(e) => setMerchant(e.target.value)} />
          </IconField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Total</label>
            <InputNumber
              className="w-full mt-1.5"
              inputClassName={`w-full font-semibold ${inputCls}`}
              inputStyle={pad}
              value={total}
              onValueChange={(e) => setTotal(e.value)}
              mode="currency"
              currency="USD"
              placeholder="$0.00"
            />
          </div>
          <div>
            <label className={labelCls}>Date</label>
            <InputText className={`w-full mt-1.5 ${inputCls}`} style={pad} type="date" value={date?.slice?.(0, 10) || date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        {receipt.items?.length > 0 && (
          <div>
            <label className={labelCls}>Items detected</label>
            <div className="mt-1.5 border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-700 max-h-32 overflow-y-auto">
              {receipt.items.map((it, i) => (
                <div key={i} className="flex justify-between text-sm px-3.5 py-2 text-slate-600 dark:text-slate-300">
                  <span className="truncate">{it.name}</span>
                  <span className="text-slate-400 tabular-nums">${it.price}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && <Message severity="error" text={error} className="w-full" />}
      </div>
    </Dialog>
  );
}
