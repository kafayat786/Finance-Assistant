import { useState } from 'react';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { InputNumber } from 'primereact/inputnumber';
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

  return (
    <Dialog header="Confirm receipt" visible onHide={onClose} style={{ width: '24rem' }}>
      {receipt.confidence !== 'high' && (
        <Message severity="warn" text="Low confidence — please check the details below." className="w-full mb-3" />
      )}
      <div className="flex flex-col gap-3">
        <label className="text-sm">Merchant
          <InputText className="w-full mt-1" value={merchant} onChange={(e) => setMerchant(e.target.value)} />
        </label>
        <label className="text-sm">Total
          <InputNumber className="w-full mt-1" value={total} onValueChange={(e) => setTotal(e.value)} mode="currency" currency="USD" />
        </label>
        <label className="text-sm">Date
          <InputText className="w-full mt-1" type="date" value={date?.slice?.(0, 10) || date} onChange={(e) => setDate(e.target.value)} />
        </label>
        {receipt.items?.length > 0 && (
          <div className="text-xs text-slate-500 border rounded p-2 max-h-24 overflow-y-auto">
            {receipt.items.map((it, i) => <div key={i}>{it.name} — ${it.price}</div>)}
          </div>
        )}
        {error && <Message severity="error" text={error} className="w-full" />}
        <div className="flex justify-end gap-2 pt-1">
          <Button label="Cancel" text onClick={onClose} />
          <Button label="Record expense" onClick={confirm} loading={saving} disabled={!total} />
        </div>
      </div>
    </Dialog>
  );
}
