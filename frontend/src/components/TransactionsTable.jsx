import { useEffect, useState } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { InputText } from 'primereact/inputtext';
import { IconField } from 'primereact/iconfield';
import { InputIcon } from 'primereact/inputicon';
import { Tag } from 'primereact/tag';
import { api } from '../lib/api';

// Per-category tag colour so the table scans quickly.
const CATEGORY_SEVERITY = {
  Income: 'success',
  Groceries: 'success',
  Dining: 'warning',
  Transport: 'info',
  Subscriptions: 'help',
  Housing: 'danger',
  Utilities: 'info',
  Shopping: 'warning',
};

// Server-side paginated table. We never pull the full history into the browser
// — the API returns one page at a time, so this scales with data growth.
export default function TransactionsTable() {
  const [data, setData] = useState({ rows: [], total: 0 });
  const [loading, setLoading] = useState(false);
  const [first, setFirst] = useState(0);
  const [rows, setRows] = useState(25);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => {
      api
        .transactions({ page: first / rows, limit: rows, search })
        .then(setData)
        .catch(() => setData({ rows: [], total: 0 }))
        .finally(() => setLoading(false));
    }, search ? 300 : 0); // debounce search
    return () => clearTimeout(t);
  }, [first, rows, search]);

  const amountTpl = (r) => (
    <span className={`font-medium tabular-nums ${r.amount < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
      {r.amount < 0 ? '−' : '+'}${Math.abs(r.amount).toFixed(2)}
    </span>
  );
  const dateTpl = (r) => (
    <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
      {new Date(r.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
    </span>
  );
  const merchantTpl = (r) => <span className="font-medium text-slate-700 dark:text-slate-200">{r.merchant}</span>;
  const catTpl = (r) => <Tag value={r.category} severity={CATEGORY_SEVERITY[r.category] || 'secondary'} rounded />;

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 flex items-center justify-between gap-3">
        <IconField iconPosition="left" className="w-full max-w-xs">
          <InputIcon className="pi pi-search text-slate-400" />
          <InputText
            className="w-full"
            style={{ paddingLeft: '40px' }}
            value={search}
            onChange={(e) => { setFirst(0); setSearch(e.target.value); }}
            placeholder="Search merchant…"
          />
        </IconField>
        <span className="text-sm text-slate-400 whitespace-nowrap">{data.total} transactions</span>
      </div>
      <DataTable
        value={data.rows}
        lazy
        paginator
        stripedRows
        first={first}
        rows={rows}
        totalRecords={data.total}
        loading={loading}
        rowsPerPageOptions={[25, 50, 100]}
        onPage={(e) => { setFirst(e.first); setRows(e.rows); }}
        size="small"
        rowHover
        paginatorTemplate="FirstPageLink PrevPageLink CurrentPageReport NextPageLink LastPageLink RowsPerPageDropdown"
        currentPageReportTemplate="{first}–{last} of {totalRecords}"
        emptyMessage="No transactions yet — upload a CSV from the Chat tab."
      >
        <Column header="Date" body={dateTpl} style={{ width: '8rem' }} />
        <Column field="merchant" header="Merchant" body={merchantTpl} />
        <Column header="Category" body={catTpl} style={{ width: '10rem' }} />
        <Column header="Amount" body={amountTpl} style={{ width: '9rem' }} alignHeader="right" align="right" />
      </DataTable>
    </div>
  );
}
