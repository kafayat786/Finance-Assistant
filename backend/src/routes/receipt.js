import { Router } from 'express';
import multer from 'multer';
import { extractReceipt } from '../agent/run.js';
import { friendlyAIError, isTransient } from '../agent/gemini.js';
import { Receipt } from '../models/Receipt.js';
import { Transaction } from '../models/Transaction.js';
import { normalizeMerchant, inferCategory, dedupeHash } from '../utils/normalize.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });

// POST /api/receipt  (multipart image)
// Extracts data but does NOT auto-record. Returns the extraction + a receiptId;
// the user confirms before it becomes a transaction. This is how we handle
// blurry/rotated/foreign receipts gracefully instead of recording garbage.
router.post('/', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'file required' });
  try {
    const data = await extractReceipt(req.file.buffer.toString('base64'), req.file.mimetype);
    const receipt = await Receipt.create({
      userId: req.userId,
      merchant: data.merchant || null,
      date: data.date ? new Date(data.date) : null,
      total: data.total ?? null,
      items: Array.isArray(data.items) ? data.items : [],
      confidence: data.confidence === 'high' ? 'high' : 'low',
      status: 'pending',
    });
    res.json({ receiptId: receipt._id, extracted: data, needsConfirmation: true });
  } catch (e) {
    console.error('[receipt]', e.status || '', e.message);
    res.status(isTransient(e) ? 503 : 502).json({ error: friendlyAIError(e) });
  }
});

// POST /api/receipt/:id/confirm  { merchant, date, total, category? }
// User-corrected values win over the extraction.
router.post('/:id/confirm', async (req, res) => {
  const receipt = await Receipt.findOne({ _id: req.params.id, userId: req.userId });
  if (!receipt) return res.status(404).json({ error: 'Receipt not found' });

  const merchant = req.body.merchant || receipt.merchant || 'Unknown';
  const date = req.body.date ? new Date(req.body.date) : receipt.date || new Date();
  const total = Number(req.body.total ?? receipt.total);
  if (!Number.isFinite(total)) return res.status(400).json({ error: 'valid total required' });

  const amount = -Math.abs(total); // expense
  const tx = await Transaction.create({
    userId: req.userId,
    date,
    amount,
    merchant,
    merchantKey: normalizeMerchant(merchant),
    category: req.body.category || inferCategory(merchant),
    rawDescription: `Receipt: ${merchant}`,
    source: 'receipt',
    dedupeHash: dedupeHash(req.userId, date, amount, merchant),
  });
  receipt.status = 'confirmed';
  receipt.transactionId = tx._id;
  await receipt.save();
  res.json({ ok: true, transaction: tx });
});

export default router;
