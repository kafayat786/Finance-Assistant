import { Router } from 'express';
import multer from 'multer';
import { Transaction } from '../models/Transaction.js';
import { Budget } from '../models/Budget.js';
import { UserMemory } from '../models/UserMemory.js';
import { ingestCsv } from '../services/ingest.js';
import * as analytics from '../services/analytics.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// --- Ingestion ---
router.post('/upload/csv', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'file required' });
  const report = await ingestCsv(req.userId, req.file.buffer);
  res.json(report);
});

// --- Dashboard reads (all aggregated server-side) ---
router.get('/overview', async (req, res) => res.json(await analytics.overview(req.userId)));
router.get('/recurring', async (req, res) => res.json(await analytics.detectRecurring(req.userId)));
router.get('/anomalies', async (req, res) => res.json(await analytics.detectAnomalies(req.userId, {})));
router.get('/budgets', async (req, res) => res.json(await analytics.getBudgetStatus(req.userId)));
router.get('/spending', async (req, res) => res.json(await analytics.querySpending(req.userId, req.query)));

// Paged transaction list for the DataTable. Never returns everything at once.
router.get('/transactions', async (req, res) => {
  const page = Math.max(0, parseInt(req.query.page) || 0);
  const limit = Math.min(100, parseInt(req.query.limit) || 25);
  const filter = { userId: req.userId };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.search) filter.merchant = { $regex: req.query.search, $options: 'i' };
  const [rows, total] = await Promise.all([
    Transaction.find(filter).sort({ date: -1 }).skip(page * limit).limit(limit).lean(),
    Transaction.countDocuments(filter),
  ]);
  res.json({ rows, total, page, limit });
});

// --- Budgets CRUD (UI also lets the assistant set these) ---
router.post('/budgets', async (req, res) => {
  const { category, limit } = req.body || {};
  if (!category || limit == null) return res.status(400).json({ error: 'category and limit required' });
  await Budget.updateOne({ userId: req.userId, category }, { $set: { limit } }, { upsert: true });
  res.json({ ok: true });
});
router.delete('/budgets/:category', async (req, res) => {
  await Budget.deleteOne({ userId: req.userId, category: req.params.category });
  res.json({ ok: true });
});

// --- Memory (visible so the user can audit/forget what's stored) ---
router.get('/memory', async (req, res) => res.json(await UserMemory.find({ userId: req.userId }).sort({ createdAt: -1 }).lean()));
router.delete('/memory/:id', async (req, res) => {
  await UserMemory.deleteOne({ _id: req.params.id, userId: req.userId });
  res.json({ ok: true });
});

export default router;
