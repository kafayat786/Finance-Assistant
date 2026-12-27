import { useEffect, useState } from 'react';
import TransactionsTable from './TransactionsTable';
import Budgets from './Budgets';
import Insights from './Insights';
import RefundPolicyChat from './RefundPolicyChat';
import { api } from '../lib/api';

// Explicit class maps (not interpolated) so Tailwind keeps them at build time.
const TONES = {
  indigo: { text: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-500/15' },
  rose: { text: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-500/15' },
  emerald: { text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-500/15' },
  slate: { text: 'text-slate-700 dark:text-slate-200', bg: 'bg-slate-100 dark:bg-slate-700' },
};

function Stat({ label, value, tone = 'slate', icon }) {
  const t = TONES[tone];
  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm flex items-center gap-3 hover:shadow-md transition-shadow">
      <div className={`w-11 h-11 rounded-lg ${t.bg} flex items-center justify-center shrink-0`}>
        <i className={`pi ${icon} ${t.text} text-lg`} />
      </div>
      <div className="min-w-0">
        <div className="text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider font-medium">{label}</div>
        <div className={`text-2xl font-bold mt-0.5 ${t.text} truncate`}>{value}</div>
      </div>
    </div>
  );
}

const usd = (n) => `$${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export default function Dashboard() {
  const [ov, setOv] = useState(null);

  useEffect(() => {
    api.overview().then(setOv).catch(() => setOv({ transactions: 0 }));
  }, []);

  const net = ov ? ov.totalIncome - ov.totalSpend : 0;

  return (
    <div className="h-full overflow-y-auto p-6 max-w-6xl mx-auto space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Transactions" value={ov?.transactions ?? '—'} tone="indigo" icon="pi-list" />
        <Stat label="Total spend" value={ov ? usd(ov.totalSpend) : '—'} tone="rose" icon="pi-arrow-up-right" />
        <Stat label="Total income" value={ov ? usd(ov.totalIncome) : '—'} tone="emerald" icon="pi-arrow-down-left" />
        <Stat
          label="Net"
          value={ov ? usd(net) : '—'}
          tone={net >= 0 ? 'emerald' : 'rose'}
          icon="pi-wallet"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Insights />
        <Budgets />
      </div>

      <div>
        <h2 className="font-semibold mb-2 text-slate-700 dark:text-slate-200">Transactions</h2>
        <TransactionsTable />
      </div>

      <RefundPolicyChat />
    </div>
  );
}
