// Generates a deliberately messy ~14-month transaction CSV so the app is
// demoable without the provided dataset. Includes: recurring subscriptions,
// a planted anomaly, duplicate rows, missing fields, and junk lines — to
// exercise the cleaning pipeline and analytics. Run: node src/scripts/generateSample.js
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(__dirname, '../../data/sample_transactions.csv');

const merchants = [
  ['Whole Foods Market', 'Groceries', [40, 120]],
  ['Trader Joes', 'Groceries', [25, 80]],
  ['Starbucks', 'Dining', [4, 12]],
  ['Chipotle', 'Dining', [9, 18]],
  ['Uber', 'Transport', [8, 35]],
  ['Shell', 'Transport', [30, 70]],
  ['Amazon', 'Shopping', [15, 200]],
  ['Target', 'Shopping', [20, 150]],
];
const subscriptions = [
  ['Netflix', 15.99],
  ['Spotify', 9.99],
  ['Disney Plus', 13.99],
  ['Adobe Creative Cloud', 54.99],
];

// Deterministic PRNG so output is stable across runs.
let seed = 42;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const pick = (a) => a[Math.floor(rand() * a.length)];
const money = ([lo, hi]) => (lo + rand() * (hi - lo)).toFixed(2);

const rows = [['Date', 'Description', 'Amount', 'Category']];
const start = new Date('2025-04-01');
const today = new Date('2026-06-06');

for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
  const iso = d.toISOString().slice(0, 10);
  // Monthly income on the 1st.
  if (d.getDate() === 1) rows.push([iso, 'ACME CORP PAYROLL', '4200.00', 'Income']);
  // Subscriptions on the 5th.
  if (d.getDate() === 5) for (const [name, amt] of subscriptions) rows.push([iso, name, `-${amt}`, 'Subscriptions']);
  // Rent on the 3rd.
  if (d.getDate() === 3) rows.push([iso, 'Greenwood Landlord LLC', '-1800.00', 'Housing']);
  // 0-3 random spends/day.
  const n = Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const [name, cat, range] = pick(merchants);
    rows.push([iso, name, `-${money(range)}`, cat]);
  }
}

// Planted anomaly: a huge electronics purchase well outside the Shopping norm.
rows.push(['2026-05-20', 'Best Buy', '-2499.00', 'Shopping']);

// Messy rows the cleaner must handle:
rows.push(['2026-05-21', 'DUPLICATE Starbucks', '-6.50', 'Dining']);
rows.push(['2026-05-21', 'DUPLICATE Starbucks', '-6.50', 'Dining']); // exact dupe
rows.push(['', 'Missing date row', '-10.00', 'Dining']);            // missing date -> rejected
rows.push(['2026-05-22', 'No amount row', '', 'Shopping']);         // missing amount -> rejected
rows.push(['not-a-date', 'Garbage', 'NaN', '???']);                 // junk -> rejected
rows.push(['2026-05-23', 'AMZN MKTP US*2X9KL', '-$42.10', 'Shopping']); // odd formatting

const csv = rows.map((r) => r.map((c) => (/[",]/.test(c) ? `"${c}"` : c)).join(',')).join('\n');
fs.writeFileSync(out, csv);
console.log(`Wrote ${rows.length - 1} rows to ${out}`);
