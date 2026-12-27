// Thin fetch wrapper. Every call carries the Clerk session token so the backend
// can scope data to the user. We read the token via a getter set from App so we
// don't couple this module to React hooks.
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

let tokenGetter = async () => null;
export function setTokenGetter(fn) {
  tokenGetter = fn;
}

async function request(path, { method = 'GET', body, isForm } = {}) {
  const token = await tokenGetter();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  chat: (message, history) => request('/api/chat', { method: 'POST', body: { message, history } }),
  refundPolicyChat: (message, history) => request('/api/refund-policy/chat', { method: 'POST', body: { message, history } }),
  uploadCsv: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/api/upload/csv', { method: 'POST', body: fd, isForm: true });
  },
  uploadDoc: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/api/docs', { method: 'POST', body: fd, isForm: true });
  },
  uploadReceipt: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/api/receipt', { method: 'POST', body: fd, isForm: true });
  },
  confirmReceipt: (id, data) => request(`/api/receipt/${id}/confirm`, { method: 'POST', body: data }),
  overview: () => request('/api/overview'),
  recurring: () => request('/api/recurring'),
  anomalies: () => request('/api/anomalies'),
  budgets: () => request('/api/budgets'),
  setBudget: (category, limit) => request('/api/budgets', { method: 'POST', body: { category, limit } }),
  deleteBudget: (category) => request(`/api/budgets/${encodeURIComponent(category)}`, { method: 'DELETE' }),
  transactions: (params) => request(`/api/transactions?${new URLSearchParams(params)}`),
  memory: () => request('/api/memory'),
  deleteMemory: (id) => request(`/api/memory/${id}`, { method: 'DELETE' }),
};
