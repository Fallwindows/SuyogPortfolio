import { send, query, resolveDate, build, okDevice, rateLimit } from './_lib/util.js';
import { cmd } from './_lib/store.js';
import { board } from './_lib/ranking.js';
import { LOGIC } from './_lib/games.js';

export default async function handler(req, res) {
  try {
    const q = query(req);
    const d = resolveDate(q.date); if (!d) return send(res, 400, { error: 'bad date' });
    const built = await build(q.game, d.date); if (!built) return send(res, 404, { error: 'unknown game' });
    const L = LOGIC[q.game];
    const out = { game: q.game, date: d.date, today: d.today, ranked: d.ranked, puzzle: built.puzzle, crowd: !!L.meta.crowd, hidden: !!L.meta.hidden, maxScore: 1000 };
    if (okDevice(q.device) && d.ranked) {
      if (!(await rateLimit(cmd, q.device, 'puz', 120, 3600))) return send(res, 429, { error: 'slow down' });
      // Starting locks the one ranked attempt.
      const first = await cmd('SET', `start:${d.date}:${q.game}:${q.device}`, String(Date.now()), 'NX', 'EX', 60 * 60 * 72);
      out.startedBefore = first === null;
      const b = await board(q.game, d.date, q.device, 1);
      if (b.me) out.alreadyScored = b.me;
      if (L.meta.crowd) out.alreadyScored = (await cmd('GET', `crowd:${d.date}:${q.game}:${q.device}`)) ? { submitted: true } : undefined;
    }
    send(res, 200, out);
  } catch (e) { send(res, 500, { error: String(e.message || e) }); }
}
