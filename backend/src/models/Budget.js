import mongoose from 'mongoose';

const budgetSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    category: { type: String, required: true }, // 'Overall' for total budget
    limit: { type: Number, required: true },
    period: { type: String, default: 'monthly' }, // monthly only for now
  },
  { timestamps: true }
);

budgetSchema.index({ userId: 1, category: 1 }, { unique: true });

export const Budget = mongoose.model('Budget', budgetSchema);
