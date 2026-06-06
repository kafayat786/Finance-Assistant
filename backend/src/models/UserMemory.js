import mongoose from 'mongoose';

// Durable facts the user tells the assistant: "I get paid on the 1st",
// "don't count rent in my food budget". Injected into relevant prompts.
const userMemorySchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    fact: { type: String, required: true },
    kind: { type: String, default: 'preference' }, // income | rule | preference
  },
  { timestamps: true }
);

export const UserMemory = mongoose.model('UserMemory', userMemorySchema);
