import { randomUUID } from 'crypto';
import { ai, generate } from '../agent/gemini.js';
import { env } from '../config/env.js';
import { DocChunk } from '../models/DocChunk.js';

// Minimal RAG pipeline: extract text -> chunk -> embed -> store -> retrieve.
// Retrieval is cosine similarity over the user's own chunks (fine at personal scale).

const CHUNK_SIZE = 800; // characters
const CHUNK_OVERLAP = 100;

export function chunkText(text) {
  const clean = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim();
  const chunks = [];
  for (let i = 0; i < clean.length; i += CHUNK_SIZE - CHUNK_OVERLAP) {
    const piece = clean.slice(i, i + CHUNK_SIZE).trim();
    if (piece.length > 20) chunks.push(piece);
    if (i + CHUNK_SIZE >= clean.length) break;
  }
  return chunks;
}

async function embed(texts, taskType) {
  const out = [];
  for (let i = 0; i < texts.length; i += 50) {
    const res = await ai.models.embedContent({
      model: env.models.embedding,
      contents: texts.slice(i, i + 50),
      config: { taskType },
    });
    out.push(...res.embeddings.map((e) => e.values));
  }
  return out;
}

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

// Pull plain text out of an upload. Text-like files are read directly; PDFs
// and images go through Gemini (it reads them natively).
export async function extractText(file) {
  if (/^text\//.test(file.mimetype) || /\.(txt|md|csv)$/i.test(file.originalname)) {
    return file.buffer.toString('utf8');
  }
  const res = await generate({
    model: env.models.vision,
    contents: [{
      role: 'user',
      parts: [
        { inlineData: { mimeType: file.mimetype, data: file.buffer.toString('base64') } },
        { text: 'Transcribe all text in this document faithfully. Output plain text only.' },
      ],
    }],
    config: { maxOutputTokens: 8192 },
  });
  return res.text || '';
}

export async function indexDocument(userId, source, text) {
  const chunks = chunkText(text);
  if (!chunks.length) return { docId: null, chunks: 0 };
  // If embedding fails (quota/outage) we still store the text so keyword
  // search works; such chunks simply have no vector.
  let vectors = [];
  let embedded = true;
  try {
    vectors = await embed(chunks, 'RETRIEVAL_DOCUMENT');
  } catch (e) {
    console.warn('[rag] embedding failed, indexing text only:', e.message);
    embedded = false;
  }
  const docId = randomUUID();
  await DocChunk.insertMany(
    chunks.map((t, i) => ({ userId, docId, source, chunkIndex: i, text: t, embedding: vectors[i] || [] }))
  );
  return { docId, chunks: chunks.length, embedded };
}

const STOP = new Set('the a an and or of to in on for is are was were my me i it this that what how much do does did with from at by be as about your you can show tell'.split(' '));
const terms = (s) => (s.toLowerCase().match(/[a-z0-9$%.]{2,}/g) || []).filter((w) => !STOP.has(w));

// Fallback retrieval with no AI: score chunks by overlap of query terms.
export async function keywordSearch(userId, query, k = 4) {
  const q = [...new Set(terms(query))];
  if (!q.length) return [];
  const all = await DocChunk.find({ userId }).lean();
  return all
    .map((c) => {
      const set = new Set(terms(c.text));
      const hit = q.filter((t) => set.has(t)).length;
      return { source: c.source, text: c.text, score: +(hit / q.length).toFixed(3) };
    })
    .filter((c) => c.score >= 0.3)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

export async function searchDocuments(userId, query, k = 4) {
  try {
    const [qv] = await embed([query], 'RETRIEVAL_QUERY');
    const all = await DocChunk.find({ userId }).select('+embedding').lean();
    const hits = all
      .filter((c) => c.embedding?.length === qv.length)
      .map((c) => ({ source: c.source, text: c.text, score: cosine(qv, c.embedding) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, k)
      .filter((c) => c.score > 0.45)
      .map((c) => ({ source: c.source, text: c.text, score: +c.score.toFixed(3) }));
    if (hits.length) return hits;
  } catch (e) {
    console.warn('[rag] vector search failed, using keyword fallback:', e.message);
  }
  return keywordSearch(userId, query, k);
}

export async function listDocuments(userId) {
  return DocChunk.aggregate([
    { $match: { userId } },
    { $group: { _id: '$docId', source: { $first: '$source' }, chunks: { $sum: 1 }, createdAt: { $first: '$createdAt' } } },
    { $sort: { createdAt: -1 } },
  ]);
}

export const deleteDocument = (userId, docId) => DocChunk.deleteMany({ userId, docId });
