import { send, body, resolveDate, build, okDevice, cleanName, rateLimit } from './_lib/util.js';
import { cmd } from './_lib/store.js';
import { board, record } from './_lib/ranking.js';
import { LOGIC } from './_lib/games.js';

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
    const b = await body(req);
    const d = resolveDate(b.date); if (!d) return send(res, 400, { error: 'bad date' });
    const L = LOGIC[b.game]; const built = await build(b.game, d.date);
    if (!L || !built) return send(res, 404, { error: 'unknown game' });
    if (!okDevice(b.device)) return send(res, 400, { error: 'bad device' });
    if (!(await rateLimit(cmd, b.device, 'sub', 60, 3600))) return send(res, 429, { error: 'slow down' });
    // Server-observed action count (ranked only); hidden-state games must use it instead of client-claimed counts.
    const actCount = d.ranked ? (+(await cmd('GET', `acts:${d.date}:${b.game}:${b.device}`)) || 0) : null;
    let result;
    try { result = L.validate(built.puzzle, built.secret, b.submission, { actCount, ranked: d.ranked }); }
    catch (e) { return send(res, 400, { error: 'invalid submission: ' + e.message }); }
    if (!result || !Number.isFinite(result.score)) return send(res, 400, { error: 'invalid submission' });
    const score = Math.max(0, Math.min(1000, Math.round(result.score)));
    const reveal = L.reveal ? L.reveal(built.puzzle, built.secret, b.submission) : undefined;
    const out = { score, detail: result.detail, par: built.par, reveal, ranked: false, date: d.date };
    if (!d.ranked) return send(res, 200, out); // archive practice: scored, not ranked

    if (L.meta.crowd) {
      const first = await cmd('SET', `crowd:${d.date}:${b.game}:${b.device}`, JSON.stringify({ s: b.submission, n: cleanName(b.name), t: Date.now() }), 'NX', 'EX', 60 * 60 * 24 * 40);
      if (first === null) return send(res, 409, { error: 'already submitted today' });
      await cmd('LPUSH', `crowdlist:${d.date}:${b.game}`, b.device);
      return send(res, 200, { ...out, score: null, pending: true, ranked: true });
    }
    const first = await cmd('SET', `done:${d.date}:${b.game}:${b.device}`, '1', 'NX', 'EX', 60 * 60 * 24 * 400);
    if (first === null) return send(res, 409, { error: 'already submitted today', board: await board(b.game, d.date, b.device) });
    await record(b.game, d.date, b.device, cleanName(b.name), score, result.tiebreak || 0);
    send(res, 200, { ...out, ranked: true, board: await board(b.game, d.date, b.device) });
  } catch (e) { send(res, 500, { error: String(e.message || e) }); }
}
