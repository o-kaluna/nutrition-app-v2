import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';

import { resolveHandler } from './resolve';

const app = express();
const PORT = parseInt(process.env.PORT ?? '3001', 10);

app.use(cors());
app.use(express.json({ limit: '10kb' }));

// ─── Minimal abuse protection ─────────────────────────────────────────────────
// 30 resolution requests per minute per IP.
// Raise or move to a dedicated key-auth middleware before public launch.

const resolveLimiter = rateLimit({
  windowMs: 60_000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

// ─── Routes ───────────────────────────────────────────────────────────────────

app.post('/api/food/resolve', resolveLimiter, resolveHandler);

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`Food resolver API listening on :${PORT}`);
});
