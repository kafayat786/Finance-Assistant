import { Router } from 'express';
import { runAgent } from '../agent/run.js';
import { friendlyAIError, isTransient } from '../agent/gemini.js';
import { keywordSearch } from '../services/rag.js';

const router = Router();

// POST /api/chat  { message, history? }
// history is an array of prior {role, content} turns from the client (we keep
// chat state client-side for simplicity; trivial to move to a Conversation
// collection later).
router.post('/', async (req, res) => {
  const { message, history } = req.body || {};
  if (!message || typeof message !== 'string') return res.status(400).json({ error: 'message required' });
  try {
    const out = await runAgent(req.userId, message, Array.isArray(history) ? history : []);
    res.json(out);
  } catch (e) {
    console.error('[chat]', e.status || '', e.message);
    // AI unavailable (quota/outage): still serve relevant passages from the
    // user's uploaded documents using plain keyword search.
    try {
      const hits = await keywordSearch(req.userId, message);
      if (hits.length) {
        const body = hits.map((h) => `**${h.source}**\n> ${h.text.slice(0, 500)}`).join('\n\n');
        return res.json({
          reply: `${friendlyAIError(e)}\n\nMeanwhile, here are the most relevant passages from your uploaded documents:\n\n${body}`,
          tier: 'fallback',
          model: 'keyword-search',
          trace: [{ tool: 'keyword_search', input: { query: message } }],
        });
      }
    } catch (err) {
      console.error('[chat fallback]', err.message);
    }
    res.status(isTransient(e) ? 503 : 502).json({ error: friendlyAIError(e) });
  }
});

export default router;
