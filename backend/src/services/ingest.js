import { parse } from 'csv-parse/sync';
import { Transaction } from '../models/Transaction.js';
import {
  normalizeMerchant,
  inferCategory,
  dedupeHash,
  parseAmount,
  parseDate,
} from '../utils/normalize.js';

// Map varied CSV header names to our fields. Real-world exports differ wildly.
const FIELD_ALIASES = {
  date: ['date', 'transaction date', 'posted', 'time'],
  amount: ['amount', 'value', 'debit', 'transaction amount'],
  merchant: ['merchant', 'description', 'name', 'payee', 'details'],
  category: ['category', 'type'],
};

function pick(row, keys) {
  const lower = Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toLowerCase().trim(), v]));
  for (const k of keys) if (lower[k] != null && lower[k] !== '') return lower[k];
  return undefined;
}

// Cleans + dedupes a CSV buffer for one user. Returns a report so the UI can
// show what was kept vs. quarantined (junk rows / missing fields).
export async function ingestCsv(userId, buffer) {
  let rows;
  try {
    rows = parse(buffer, { columns: true, skip_empty_lines: true, relax_column_count: true, trim: true });
  } catch (e) {
    return { inserted: 0, duplicates: 0, rejected: [{ reason: 'Unparseable CSV', detail: e.message }] };
  }

  const docs = [];
  const rejected = [];
  const seen = new Set(); // in-file dedupe

  rows.forEach((row, i) => {
    const date = parseDate(pick(row, FIELD_ALIASES.date));
    const amount = parseAmount(pick(row, FIELD_ALIASES.amount));
    const merchant = (pick(row, FIELD_ALIASES.merchant) || '').toString().trim();

    if (!date || amount == null) {
      rejected.push({ row: i + 1, reason: 'Missing/invalid date or amount', detail: JSON.stringify(row).slice(0, 120) });
      return;
    }

    const hash = dedupeHash(userId, date, amount, merchant);
    if (seen.has(hash)) return;
    seen.add(hash);

    const csvCategory = (pick(row, FIELD_ALIASES.category) || '').toString().trim();
    docs.push({
      userId,
      date,
      amount,
      merchant: merchant || 'Unknown',
      merchantKey: normalizeMerchant(merchant),
      category: csvCategory || inferCategory(merchant),
      rawDescription: merchant,
      source: 'csv',
      dedupeHash: hash,
    });
  });

  // Bulk upsert; unique index drops cross-upload duplicates without throwing.
  let inserted = 0;
  if (docs.length) {
    const ops = docs.map((d) => ({
      updateOne: { filter: { userId, dedupeHash: d.dedupeHash }, update: { $setOnInsert: d }, upsert: true },
    }));
    const res = await Transaction.bulkWrite(ops, { ordered: false });
    inserted = res.upsertedCount || 0;
  }

  return {
    inserted,
    duplicates: docs.length - inserted,
    rejected: rejected.slice(0, 50),
    rejectedCount: rejected.length,
  };
}
