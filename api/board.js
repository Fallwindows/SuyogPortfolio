import { send, query, resolveDate, build, cleanName } from './_lib/util.js';
import { cmd } from './_lib/store.js';
import { board, record, zkey } from './_lib/ranking.js';
import { LOGIC } from './_lib/games.js';

// Crowd games resolve lazily once the UTC day has closed.
async function resolveCrowd(gameId, date) {
  const L = LOGIC[gameId];
  if (await cmd('SET', `resolved:${date}:${gameId}`, '1', 'NX') === null) return;
  const built = await build(gameId, date);
  const devs = await cmd('LRANGE', `crowdlist:${date}:${gameId}`, 0, -1);
  const entries = [];
  for (const dev of devs) { const raw = await cmd('GET', `crowd:${date}:${gameId}:${dev}`); if (raw) { const o = JSON.parse(raw); entries.push({ device: dev, name: o.n, submission: o.s, t: o.t }); } }
  const out = L.resolve(built.puzzle, built.secret, entries); // { results:[{device,score,tiebreak}], summary }
  for (const r of out.results) await record(gameId, date, r.device, (entries.find(e => e.device === r.device) || {}).name || 'player', Math.max(0, Math.min(1000, Math.round(r.score))), r.tiebreak || 0);
  await cmd('SET', `summary:${date}:${gameId}`, JSON.stringify(out.summary || {}), 'EX', 60 * 60 * 24 * 400);
}

export default async function handler(req, res) {
  try {
    const q = query(req);
    const d = resolveDate(q.date); if (!d) return send(res, 400, { error: 'bad date' });
    const L = LOGIC[q.game]; if (!L) return send(res, 404, { error: 'unknown game' });
    if (L.meta.crowd) {
      if (d.date >= d.today) return send(res, 200, { pending: true, message: 'Results at 00:00 UTC' });
      await resolveCrowd(q.game, d.date);
    }
    const out = await board(q.game, d.date, /^[a-f0-9]{24,64}$/.test(q.device || '') ? q.device : null, Math.min(100, +q.limit || 25));
    if (L.meta.crowd) { const s = await cmd('GET', `summary:${d.date}:${q.game}`); out.summary = s ? JSON.parse(s) : null; }
    send(res, 200, out);
  } catch (e) { send(res, 500, { error: String(e.message || e) }); }
}
