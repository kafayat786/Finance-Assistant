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

  return (
    <div className="bg-white border rounded-lg">
      <TabView>
        <TabPanel header="Subscriptions">
          {recurring == null ? <p className="text-slate-400 text-sm">Loading…</p> :
            recurring.length === 0 ? <p className="text-slate-400 text-sm">No recurring charges detected.</p> :
            <ul className="space-y-2">
              {recurring.map((s, i) => (
                <li key={i} className="flex justify-between text-sm">
                  <span><i className="pi pi-replay text-indigo-400 mr-2" />{s.merchant}</span>
                  <span className="font-medium">${s.avgAmount}/mo</span>
                </li>
              ))}
            </ul>}
        </TabPanel>
        <TabPanel header="Unusual activity">
          {anomalies == null ? <p className="text-slate-400 text-sm">Loading…</p> :
            anomalies.length === 0 ? <p className="text-slate-400 text-sm">Nothing out of pattern.</p> :
            <ul className="space-y-2">
              {anomalies.map((a, i) => (
                <li key={i} className="flex justify-between text-sm">
                  <span><i className="pi pi-exclamation-triangle text-amber-500 mr-2" />{a.merchant} <span className="text-slate-400">({a.category})</span></span>
                  <span className="font-medium text-rose-600">${a.amount}</span>
                </li>
              ))}
            </ul>}
        </TabPanel>
      </TabView>
    </div>
  );
}
