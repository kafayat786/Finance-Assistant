import mongoose from 'mongoose';

// One retrievable passage of an uploaded document (bank statement, bill,
// policy, receipt...) plus its embedding vector. Used by the RAG search tool.
const docChunkSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    docId: { type: String, required: true, index: true }, // groups chunks of one upload
    source: { type: String, required: true }, // filename
    chunkIndex: Number,
    text: { type: String, required: true },
    embedding: { type: [Number], select: false },
  },
  { timestamps: true }
);

export const DocChunk = mongoose.model('DocChunk', docChunkSchema);
