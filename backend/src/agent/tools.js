import * as analytics from '../services/analytics.js';
import { Budget } from '../models/Budget.js';
import { UserMemory } from '../models/UserMemory.js';

// Tool schemas exposed to the model. Each maps to a deterministic DB operation
// — the model decides WHICH to call and with what args; the math is ours.
export const toolSchemas = [
  {
    name: 'query_spending',
    description: 'Total spend, per-category breakdown and top purchases for a date window. Use for "how much did I spend on X", "biggest purchase".',
    input_schema: {
      type: 'object',
      properties: {
        start: { type: 'string', description: 'ISO date, inclusive (optional)' },
        end: { type: 'string', description: 'ISO date, inclusive (optional)' },
        category: { type: 'string', description: 'Filter to one category (optional)' },
      },
    },
  },
  {
    name: 'compare_periods',
    description: 'Monthly spend trend over recent months with average and % delta vs that average. Use for "am I spending more than usual".',
    input_schema: {
      type: 'object',
      properties: {
        months: { type: 'number', description: 'How many months back (default 6)' },
        category: { type: 'string' },
      },
    },
  },
  {
    name: 'detect_recurring',
    description: 'Find recurring/subscription charges (same merchant, roughly monthly).',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'detect_anomalies',
    description: 'Flag charges that are unusually large vs the user\'s own category history.',
    input_schema: { type: 'object', properties: { lookbackDays: { type: 'number' } } },
  },
  {
    name: 'get_budget_status',
    description: 'Current-month spend vs each budget, with over/warning/ok status.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'set_budget',
    description: 'Create or update a monthly budget for a category (use "Overall" for total).',
    input_schema: {
      type: 'object',
      properties: { category: { type: 'string' }, limit: { type: 'number' } },
      required: ['category', 'limit'],
    },
  },
  {
    name: 'save_memory',
    description: 'Persist a durable fact the user states about themselves, e.g. "I get paid on the 1st" or "don\'t count rent in my food budget". Only for lasting facts, not one-off questions.',
    input_schema: {
      type: 'object',
      properties: { fact: { type: 'string' }, kind: { type: 'string', enum: ['income', 'rule', 'preference'] } },
      required: ['fact'],
    },
  },
];

// Executors. Each receives (userId, input) and returns a small JSON object.
export const toolExecutors = {
  query_spending: (uid, a) => analytics.querySpending(uid, a),
  compare_periods: (uid, a) => analytics.comparePeriods(uid, a),
  detect_recurring: (uid) => analytics.detectRecurring(uid),
  detect_anomalies: (uid, a) => analytics.detectAnomalies(uid, a),
  get_budget_status: (uid) => analytics.getBudgetStatus(uid),
  set_budget: async (uid, a) => {
    await Budget.updateOne({ userId: uid, category: a.category }, { $set: { limit: a.limit } }, { upsert: true });
    return { ok: true, category: a.category, limit: a.limit };
  },
  save_memory: async (uid, a) => {
    await UserMemory.create({ userId: uid, fact: a.fact, kind: a.kind || 'preference' });
    return { ok: true, saved: a.fact };
  },
};

export async function runTool(name, userId, input) {
  const fn = toolExecutors[name];
  if (!fn) return { error: `Unknown tool ${name}` };
  try {
    return await fn(userId, input || {});
  } catch (e) {
    return { error: e.message }; // surfaced to the model so it can recover
  }
}
