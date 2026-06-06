// Lightweight, deterministic helpers used by ingestion. No LLM here — this
// runs over every row, so it must be cheap and predictable.

import crypto from 'crypto';

// Strip noise from a merchant string so "AMZN Mktp US*2X9" and "Amazon
// Marketplace" group together for recurring/subscription detection.
export function normalizeMerchant(raw = '') {
  return String(raw)
    .toLowerCase()
    .replace(/[#*].*$/, '')        // drop trailing ref codes
    .replace(/\b\d{2,}\b/g, '')    // drop long digit runs
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Keyword-based category fallback when the CSV has no category. Cheap and
// good enough; the assistant can re-categorize on request.
const RULES = [
  [/uber|lyft|shell|exxon|chevron|transit|parking/, 'Transport'],
  [/whole foods|trader|safeway|kroger|grocery|aldi|costco/, 'Groceries'],
  [/starbucks|coffee|mcdonald|restaurant|cafe|pizza|chipotle|doordash|grubhub/, 'Dining'],
  [/netflix|spotify|hulu|disney|prime|youtube|hbo/, 'Subscriptions'],
  [/rent|mortgage|landlord/, 'Housing'],
  [/electric|water|gas bill|comcast|verizon|at&t|utility/, 'Utilities'],
  [/amazon|target|walmart|best buy/, 'Shopping'],
  [/payroll|salary|deposit|paycheck/, 'Income'],
];

export function inferCategory(text = '') {
  const t = text.toLowerCase();
  for (const [re, cat] of RULES) if (re.test(t)) return cat;
  return 'Uncategorized';
}

export function dedupeHash(userId, date, amount, merchant) {
  const day = new Date(date).toISOString().slice(0, 10);
  return crypto
    .createHash('sha1')
    .update(`${userId}|${day}|${amount}|${normalizeMerchant(merchant)}`)
    .digest('hex');
}

// Tolerant amount/date parsers for messy CSVs.
export function parseAmount(v) {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(/[$,\s]/g, '').replace(/[()]/g, '-'));
  return Number.isFinite(n) ? n : null;
}

export function parseDate(v) {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}
