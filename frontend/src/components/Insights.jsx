import { useEffect, useState } from 'react';
import { TabView, TabPanel } from 'primereact/tabview';
import { api } from '../lib/api';

// Surfaces the proactive findings (subscriptions + unusual charges) computed
// entirely server-side via aggregation pipelines.
export default function Insights() {
  const [recurring, setRecurring] = useState(null);
  const [anomalies, setAnomalies] = useState(null);

  useEffect(() => {
    api.recurring().then((r) => setRecurring(r.subscriptions)).catch(() => setRecurring([]));
    api.anomalies().then((r) => setAnomalies(r.anomalies)).catch(() => setAnomalies([]));
  }, []);

  const monthlyTotal = recurring?.reduce((s, r) => s + r.avgAmount, 0) || 0;

  const Empty = ({ icon, text }) => (
    <div className="flex flex-col items-center justify-center py-6 text-slate-400">
      <i className={`pi ${icon} text-2xl mb-2`} />
      <span className="text-sm">{text}</span>
    </div>
  );
  const Loading = () => <p className="text-slate-400 text-sm py-4 text-center">Loading…</p>;

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm overflow-hidden">
      <TabView>
        <TabPanel header="Subscriptions" leftIcon="pi pi-replay mr-2">
          {recurring == null ? <Loading /> :
            recurring.length === 0 ? <Empty icon="pi-inbox" text="No recurring charges detected." /> :
            <>
              <div className="flex items-baseline justify-between mb-3 pb-3 border-b">
                <span className="text-sm text-slate-500">{recurring.length} recurring charges</span>
                <span className="text-sm">≈ <span className="font-semibold text-indigo-600">${monthlyTotal.toFixed(2)}</span>/mo</span>
              </div>
              <ul className="space-y-1">
                {recurring.map((s, i) => (
                  <li key={i} className="flex items-center justify-between text-sm py-1.5 px-2 rounded hover:bg-slate-50 dark:hover:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-indigo-50 dark:bg-indigo-500/15 flex items-center justify-center">
                        <i className="pi pi-replay text-indigo-500 dark:text-indigo-400 text-xs" />
                      </span>
                      {s.merchant}
                    </span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">${s.avgAmount}<span className="text-slate-400 font-normal">/mo</span></span>
                  </li>
                ))}
              </ul>
            </>}
        </TabPanel>
        <TabPanel header="Unusual activity" leftIcon="pi pi-exclamation-triangle mr-2">
          {anomalies == null ? <Loading /> :
            anomalies.length === 0 ? <Empty icon="pi-check-circle" text="Nothing out of pattern." /> :
            <ul className="space-y-1">
              {anomalies.map((a, i) => (
                <li key={i} className="flex items-center justify-between text-sm py-1.5 px-2 rounded hover:bg-amber-50/50 dark:hover:bg-amber-500/10 text-slate-600 dark:text-slate-300">
                  <span className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center">
                      <i className="pi pi-exclamation-triangle text-amber-500 text-xs" />
                    </span>
                    <span>
                      {a.merchant}
                      <span className="text-slate-400 ml-1.5 text-xs">{a.category} · avg ${a.expectedAvg}</span>
                    </span>
                  </span>
                  <span className="font-semibold text-rose-600">${a.amount}</span>
                </li>
              ))}
            </ul>}
        </TabPanel>
      </TabView>
    </div>
  );
}
