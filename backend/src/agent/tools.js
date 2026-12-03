import { Type } from '@google/genai';
import * as analytics from '../services/analytics.js';
import { Budget } from '../models/Budget.js';
import { UserMemory } from '../models/UserMemory.js';
import { searchDocuments } from '../services/rag.js';

// Gemini function declarations. Each maps to a deterministic DB operation — the
// model decides WHICH to call and with what args; the math stays ours.
export const toolSchemas = [
  {
    name: 'query_spending',
    description: 'Total spend, per-category breakdown and top purchases for a date window. Use for "how much did I spend on X", "biggest purchase".',
    parameters: {
      type: Type.OBJECT,
      properties: {
        start: { type: Type.STRING, description: 'ISO date YYYY-MM-DD, inclusive (optional)' },
        end: { type: Type.STRING, description: 'ISO date YYYY-MM-DD, inclusive (optional)' },
        category: { type: Type.STRING, description: 'Filter to one category (optional)' },
      },
    },
  },
  {
    name: 'compare_periods',
    description: 'Monthly spend trend over recent months with average and % delta vs that average. Use for "am I spending more than usual".',
    parameters: {
      type: Type.OBJECT,
      properties: {
        months: { type: Type.NUMBER, description: 'How many months back (default 6)' },
        category: { type: Type.STRING, description: 'Optional category filter' },
      },
    },
  },
  {
    name: 'detect_recurring',
    description: 'Find recurring/subscription charges (same merchant, roughly monthly).',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'detect_anomalies',
    description: "Flag charges that are unusually large vs the user's own category history.",
    parameters: { type: Type.OBJECT, properties: { lookbackDays: { type: Type.NUMBER, description: 'Days to look back (default 90)' } } },
  },
  {
    name: 'get_budget_status',
    description: 'Current-month spend vs each budget, with over/warning/ok status.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'set_budget',
    description: 'Create or update a monthly budget for a category (use "Overall" for total).',
    parameters: {
      type: Type.OBJECT,
      properties: { category: { type: Type.STRING }, limit: { type: Type.NUMBER } },
      required: ['category', 'limit'],
    },
  },
  {
    name: 'search_documents',
    description: "RAG retrieval: semantic search over the user's uploaded documents (bank statements, bills, contracts, policies). Use for questions about document contents, terms, fees, due dates, or anything not answerable from transaction totals. Cite the source file in your answer.",
    parameters: {
      type: Type.OBJECT,
      properties: { query: { type: Type.STRING, description: 'What to look for, in natural language' } },
      required: ['query'],
    },
  },
  {
    name: 'save_memory',
    description: 'Persist a durable fact the user states about themselves, e.g. "I get paid on the 1st" or "don\'t count rent in my food budget". Only for lasting facts, not one-off questions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        fact: { type: Type.STRING },
        kind: { type: Type.STRING, enum: ['income', 'rule', 'preference'], description: 'Category of fact' },
      },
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
  search_documents: async (uid, a) => {
    const hits = await searchDocuments(uid, a.query);
    return hits.length ? { passages: hits } : { passages: [], note: 'No relevant uploaded documents found.' };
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
