import mongoose from 'mongoose';

// Raw extraction of an uploaded receipt. Confirmed receipts also create a
// Transaction; low-confidence ones wait for user confirmation.
const receiptSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    merchant: String,
    date: Date,
    total: Number,
    items: [{ name: String, price: Number }],
    confidence: { type: String, default: 'low' }, // low | high
    status: { type: String, default: 'pending' }, // pending | confirmed | rejected
    transactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction' },
  },
  { timestamps: true }
);

export const Receipt = mongoose.model('Receipt', receiptSchema);
