import { useEffect, useState } from 'react';
import TransactionsTable from './TransactionsTable';
import Budgets from './Budgets';
import Insights from './Insights';
import { api } from '../lib/api';

function Stat({ label, value, tone = 'slate' }) {
  return (
    <div className="bg-white border rounded-lg p-4">
      <div className="text-xs text-slate-400 uppercase tracking-wide">{label}</div>
      <div className={`text-2xl font-semibold mt-1 text-${tone}-600`}>{value}</div>
    </div>
  );
}

const usd = (n) => `$${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export default function Dashboard() {
  const [ov, setOv] = useState(null);

  useEffect(() => {
    api.overview().then(setOv).catch(() => setOv({ transactions: 0 }));
  }, []);

  return (
    <div className="h-full overflow-y-auto p-6 max-w-6xl mx-auto space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Transactions" value={ov?.transactions ?? '—'} tone="indigo" />
        <Stat label="Total spend" value={ov ? usd(ov.totalSpend) : '—'} tone="rose" />
        <Stat label="Total income" value={ov ? usd(ov.totalIncome) : '—'} tone="emerald" />
        <Stat label="History" value={ov?.from ? `${new Date(ov.from).toLocaleDateString()} →` : '—'} />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Insights />
        <Budgets />
      </div>

      <div>
        <h2 className="font-semibold mb-2">Transactions</h2>
        <TransactionsTable />
      </div>
    </div>
  );
}
