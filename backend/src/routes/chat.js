import { Router } from 'express';
import { runAgent } from '../agent/run.js';
import { friendlyAIError, isTransient } from '../agent/gemini.js';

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
    res.status(isTransient(e) ? 503 : 502).json({ error: friendlyAIError(e) });
  }
});

export default router;
