import { useEffect, useState } from 'react';
import { ProgressBar } from 'primereact/progressbar';
import { InputText } from 'primereact/inputtext';
import { InputNumber } from 'primereact/inputnumber';
import { Button } from 'primereact/button';
import { api } from '../lib/api';

const toneFor = (status) => (status === 'over' ? '#e11d48' : status === 'warning' ? '#f59e0b' : '#6366f1');

export default function Budgets() {
  const [budgets, setBudgets] = useState([]);
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState(null);

  const load = () => api.budgets().then((r) => setBudgets(r.budgets || [])).catch(() => setBudgets([]));
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!category || !limit) return;
    await api.setBudget(category, limit);
    setCategory(''); setLimit(null);
    load();
  };

  return (
    <div className="bg-white border rounded-lg p-4">
      <h3 className="font-semibold mb-3">Budgets</h3>
      <div className="space-y-3 mb-4">
        {budgets.length === 0 && <p className="text-slate-400 text-sm">No budgets yet. Set one below — or just tell the assistant "budget $400 for dining".</p>}
        {budgets.map((b) => (
          <div key={b.category}>
            <div className="flex justify-between text-sm mb-1">
              <span>{b.category}</span>
              <span className={b.status === 'over' ? 'text-rose-600 font-medium' : 'text-slate-500'}>${b.spent} / ${b.limit}</span>
            </div>
            <ProgressBar value={Math.min(100, b.pct)} color={toneFor(b.status)} showValue={false} style={{ height: '8px' }} />
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <InputText className="flex-1" placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
        <InputNumber placeholder="Limit" value={limit} onValueChange={(e) => setLimit(e.value)} mode="currency" currency="USD" />
        <Button icon="pi pi-plus" onClick={add} />
      </div>
    </div>
  );
}
