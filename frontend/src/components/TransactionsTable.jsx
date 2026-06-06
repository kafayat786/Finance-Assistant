import { useEffect, useState } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { InputText } from 'primereact/inputtext';
import { Tag } from 'primereact/tag';
import { api } from '../lib/api';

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
    <span className={r.amount < 0 ? 'text-rose-600' : 'text-emerald-600'}>
      {r.amount < 0 ? '-' : '+'}${Math.abs(r.amount).toFixed(2)}
    </span>
  );
  const dateTpl = (r) => new Date(r.date).toLocaleDateString();
  const catTpl = (r) => <Tag value={r.category} severity={r.category === 'Income' ? 'success' : 'info'} rounded />;

  return (
    <div className="bg-white border rounded-lg">
      <div className="p-3 border-b">
        <span className="p-input-icon-left">
          <i className="pi pi-search" />
          <InputText value={search} onChange={(e) => { setFirst(0); setSearch(e.target.value); }} placeholder="Search merchant…" />
        </span>
      </div>
      <DataTable
        value={data.rows}
        lazy
        paginator
        first={first}
        rows={rows}
        totalRecords={data.total}
        loading={loading}
        rowsPerPageOptions={[25, 50, 100]}
        onPage={(e) => { setFirst(e.first); setRows(e.rows); }}
        size="small"
        emptyMessage="No transactions yet — upload a CSV from the Chat tab."
      >
        <Column header="Date" body={dateTpl} style={{ width: '7rem' }} />
        <Column field="merchant" header="Merchant" />
        <Column header="Category" body={catTpl} style={{ width: '9rem' }} />
        <Column header="Amount" body={amountTpl} style={{ width: '8rem' }} alignHeader="right" align="right" />
      </DataTable>
    </div>
  );
}
