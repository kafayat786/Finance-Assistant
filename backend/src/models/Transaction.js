import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    date: { type: Date, required: true },
    amount: { type: Number, required: true }, // negative = spend, positive = income
    merchant: { type: String, default: 'Unknown' },
    merchantKey: { type: String, default: '' }, // normalized for grouping
    category: { type: String, default: 'Uncategorized' },
    rawDescription: { type: String, default: '' },
    source: { type: String, default: 'csv' }, // csv | bank | receipt | manual
    dedupeHash: { type: String, index: true },
  },
  { timestamps: true }
);

// Core access patterns: a user's spend over a date range, by category/merchant.
transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ userId: 1, category: 1, date: -1 });
transactionSchema.index({ userId: 1, merchantKey: 1, date: -1 });
transactionSchema.index({ userId: 1, dedupeHash: 1 }, { unique: true });

export const Transaction = mongoose.model('Transaction', transactionSchema);
