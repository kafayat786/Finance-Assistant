import express from 'express';
import cors from 'cors';
import { clerkMiddleware } from '@clerk/express';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { requireUser } from './middleware/auth.js';
import chatRoutes from './routes/chat.js';
import dataRoutes from './routes/data.js';
import receiptRoutes from './routes/receipt.js';
import refundPolicyChatRoutes from './routes/refundPolicyChat.js';

const app = express();
app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(clerkMiddleware()); // reads Clerk session from Authorization header

app.get('/health', (_req, res) => res.json({ ok: true }));

// All app routes are per-user and require auth.
app.use('/api/chat', requireUser, chatRoutes);
app.use('/api/refund-policy/chat', requireUser, refundPolicyChatRoutes);
app.use('/api/receipt', requireUser, receiptRoutes);
app.use('/api', requireUser, dataRoutes);

connectDB()
  .then(() => app.listen(env.port, () => console.log(`[server] listening on :${env.port}`)))
  .catch((e) => {
    console.error('[server] startup failed', e);
    process.exit(1);
  });
