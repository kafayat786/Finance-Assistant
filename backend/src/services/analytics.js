import { Transaction } from '../models/Transaction.js';
import { Budget } from '../models/Budget.js';

// All heavy lifting lives here as MongoDB aggregation pipelines. The LLM never
// sees raw transactions — only the small summaries these return. This is what
// lets the system hold up at 10x-100x data: the DB does the math, indexes keep
// it fast, and token cost stays flat regardless of history length.

const spendMatch = (userId, extra = {}) => ({ userId, amount: { $lt: 0 }, ...extra });
const toRange = (start, end) => {
  const m = {};
  if (start) m.$gte = new Date(start);
  if (end) m.$lte = new Date(end);
  return Object.keys(m).length ? { date: m } : {};
};

// #1 Spending questions: total + per-category breakdown for a window.
export async function querySpending(userId, { start, end, category } = {}) {
  const match = spendMatch(userId, { ...toRange(start, end), ...(category ? { category } : {}) });
  const [byCat, top] = await Promise.all([
    Transaction.aggregate([
      { $match: match },
      { $group: { _id: '$category', spent: { $sum: { $abs: '$amount' } }, count: { $sum: 1 } } },
      { $sort: { spent: -1 } },
    ]),
    Transaction.aggregate([
      { $match: match },
      { $sort: { amount: 1 } }, // most negative = biggest spend
      { $limit: 5 },
      { $project: { _id: 0, merchant: 1, amount: { $abs: '$amount' }, date: 1, category: 1 } },
    ]),
  ]);
  const total = byCat.reduce((s, c) => s + c.spent, 0);
  return { total: round(total), byCategory: byCat.map((c) => ({ category: c._id, spent: round(c.spent), count: c.count })), topPurchases: top.map((t) => ({ ...t, amount: round(t.amount) })) };
}

// #5 Compare across time: monthly spend series, no raw rows in context.
export async function comparePeriods(userId, { months = 6, category } = {}) {
  const since = new Date();
  since.setMonth(since.getMonth() - months);
  const series = await Transaction.aggregate([
    { $match: spendMatch(userId, { date: { $gte: since }, ...(category ? { category } : {}) }) },
    { $group: { _id: { y: { $year: '$date' }, m: { $month: '$date' } }, spent: { $sum: { $abs: '$amount' } } } },
    { $sort: { '_id.y': 1, '_id.m': 1 } },
    { $project: { _id: 0, month: { $concat: [{ $toString: '$_id.y' }, '-', { $toString: '$_id.m' }] }, spent: { $round: ['$spent', 2] } } },
  ]);
  const vals = series.map((s) => s.spent);
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const current = vals.at(-1) ?? 0;
  return { series, average: round(avg), current, deltaPct: avg ? round(((current - avg) / avg) * 100) : 0 };
}

// #3 Recurring subscriptions: same merchant, 3+ times, roughly monthly cadence.
export async function detectRecurring(userId) {
  const groups = await Transaction.aggregate([
    { $match: spendMatch(userId, { merchantKey: { $ne: '' } }) },
    { $group: { _id: '$merchantKey', merchant: { $last: '$merchant' }, dates: { $push: '$date' }, amounts: { $push: { $abs: '$amount' } }, count: { $sum: 1 } } },
    { $match: { count: { $gte: 3 } } },
  ]);
  const recurring = [];
  for (const g of groups) {
    const dates = g.dates.map((d) => new Date(d)).sort((a, b) => a - b);
    const gaps = dates.slice(1).map((d, i) => (d - dates[i]) / 864e5);
    const avgGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    if (avgGap >= 25 && avgGap <= 35) {
      const amt = g.amounts.reduce((a, b) => a + b, 0) / g.amounts.length;
      recurring.push({ merchant: g.merchant, cadence: 'monthly', avgAmount: round(amt), occurrences: g.count, lastCharge: dates.at(-1) });
    }
  }
  return { subscriptions: recurring.sort((a, b) => b.avgAmount - a.avgAmount) };
}

// #4 Unusual activity: per-category mean+stddev, flag charges > mean + 2.5 sigma.
export async function detectAnomalies(userId, { lookbackDays = 90 } = {}) {
  const since = new Date();
  since.setDate(since.getDate() - lookbackDays);
  const stats = await Transaction.aggregate([
    { $match: spendMatch(userId) },
    { $group: { _id: '$category', mean: { $avg: { $abs: '$amount' } }, std: { $stdDevPop: { $abs: '$amount' } } } },
  ]);
  const statMap = Object.fromEntries(stats.map((s) => [s._id, s]));
  const recent = await Transaction.find(spendMatch(userId, { date: { $gte: since } })).lean();
  const flagged = recent
    .map((t) => {
      const s = statMap[t.category];
      if (!s || !s.std) return null;
      const z = (Math.abs(t.amount) - s.mean) / s.std;
      return z > 2.5 ? { merchant: t.merchant, amount: round(Math.abs(t.amount)), category: t.category, date: t.date, expectedAvg: round(s.mean) } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.amount - a.amount);
  return { anomalies: flagged.slice(0, 10) };
}

// #6 Budget status for the current month + proximity warning.
export async function getBudgetStatus(userId) {
  const budgets = await Budget.find({ userId }).lean();
  if (!budgets.length) return { budgets: [], message: 'No budgets set.' };
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  const spends = await Transaction.aggregate([
    { $match: spendMatch(userId, { date: { $gte: start } }) },
    { $group: { _id: '$category', spent: { $sum: { $abs: '$amount' } } } },
  ]);
  const byCat = Object.fromEntries(spends.map((s) => [s._id, s.spent]));
  const totalSpent = spends.reduce((s, c) => s + c.spent, 0);
  return {
    budgets: budgets.map((b) => {
      const spent = b.category === 'Overall' ? totalSpent : byCat[b.category] || 0;
      const pct = b.limit ? round((spent / b.limit) * 100) : 0;
      return { category: b.category, limit: b.limit, spent: round(spent), pct, status: pct >= 100 ? 'over' : pct >= 80 ? 'warning' : 'ok' };
    }),
  };
}

// Lightweight summary used to seed the dashboard and the agent's context.
export async function overview(userId) {
  const [agg] = await Transaction.aggregate([
    { $match: { userId } },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        spend: { $sum: { $cond: [{ $lt: ['$amount', 0] }, { $abs: '$amount' }, 0] } },
        income: { $sum: { $cond: [{ $gt: ['$amount', 0] }, '$amount', 0] } },
        first: { $min: '$date' },
        last: { $max: '$date' },
      },
    },
  ]);
  return agg
    ? { transactions: agg.count, totalSpend: round(agg.spend), totalIncome: round(agg.income), from: agg.first, to: agg.last }
    : { transactions: 0, totalSpend: 0, totalIncome: 0 };
}

const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
