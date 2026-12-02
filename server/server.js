import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import express from 'express';
import { Server } from 'socket.io';
import { search, teams } from './src/catalog.js';
import { playRush, rushView, startRush } from './src/rush.js';
import { mysteryView, playMystery, startMystery } from './src/mystery.js';
import { registerDuel } from './src/duel.js';

const app = express();
const server = createServer(app);
const origins = new Set((process.env.WEB_ORIGINS ?? 'https://hoopknowledge.com,https://www.hoopknowledge.com,http://localhost:5173,http://127.0.0.1:5173').split(','));
const allowed = origin => !origin || origins.has(origin);
const io = new Server(server, { maxHttpBufferSize: 4096, cors: { origin: [...origins] },
  allowRequest: (req, callback) => callback(null, allowed(req.headers.origin)) });
registerDuel(io);

app.disable('x-powered-by');
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!allowed(origin)) return res.status(403).json({ error: 'Origin not allowed.' });
  if (origin) res.set('Access-Control-Allow-Origin', origin).vary('Origin');
  res.set('Access-Control-Allow-Headers', 'Content-Type').set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: '4kb' }));

const sessions = new Map();
const lifetime = 30 * 60_000;
const maxSessions = 3000;
setInterval(() => {
  const now = Date.now();
  for (const [id, entry] of sessions) if (entry.expiresAt <= now) sessions.delete(id);
}, 60_000).unref();

function sessionRoutes(kind, start, view, play) {
  app.post('/v2/' + kind, (req, res) => {
    if (sessions.size >= maxSessions) return res.status(503).json({ error: 'Games are busy. Try again shortly.' });
    const now = Date.now();
    const game = start(req.body ?? {}, now);
    if (!game) return res.status(400).json({ error: 'No players are available for this selection.' });
    const id = randomUUID();
    sessions.set(id, { kind, game, expiresAt: now + lifetime });
    res.status(201).json({ id, state: view(game, now) });
  });
  app.post('/v2/' + kind + '/:id', (req, res) => {
    const now = Date.now();
    const entry = sessions.get(req.params.id);
    if (entry?.kind !== kind || entry.expiresAt <= now) {
      return res.status(404).json({ error: 'Game expired. Start a new game.' });
    }
    entry.expiresAt = now + lifetime;
    res.json(play(entry.game, req.body ?? {}, now));
  });
}

app.get('/healthz', (_req, res) => res.json({ status: 'ok', release: 'v2' }));
app.use('/v2', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.get('/v2/teams', (_req, res) => res.json(teams));
app.get('/v2/players', (req, res) => res.json(search(req.query.q)));
sessionRoutes('rush', (_body, now) => startRush(now), rushView, playRush);
sessionRoutes('mystery', body => ['easy', 'all'].includes(body.difficulty)
  ? startMystery(body.team, body.difficulty) : undefined, mysteryView, playMystery);

app.get('/v2/mystery/:id/photo/:round', async (req, res) => {
  const entry = sessions.get(req.params.id);
  if (entry?.kind !== 'mystery' || entry.expiresAt <= Date.now() ||
      String(entry.game.round) !== req.params.round || !mysteryView(entry.game).photoUnlocked) return res.sendStatus(404);
  try {
    const url = new URL(entry.game.target.photo);
    if (url.protocol !== 'https:' || url.hostname !== 'cdn.nba.com') return res.sendStatus(404);
    const image = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: 'error' });
    const type = image.headers.get('content-type');
    if (!image.ok || !['image/png', 'image/jpeg', 'image/webp'].includes(type)) return res.sendStatus(404);
    const bytes = Buffer.from(await image.arrayBuffer());
    if (bytes.length > 512_000) return res.sendStatus(404);
    res.type(type).send(bytes);
  } catch {
    res.sendStatus(502);
  }
});

app.use((error, _req, res, _next) => {
  const status = error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status === 500) console.error(error);
  res.status(status).json({ error: status === 500 ? 'Unexpected server error.' : 'Invalid request.' });
});
server.listen(process.env.PORT ?? 3000, '0.0.0.0');
