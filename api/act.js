// Interactive probes for hidden-state games (Dark Room rays, Secret Rule plays, Probe inputs).
import { send, body, resolveDate, build, okDevice, rateLimit } from './_lib/util.js';
import { cmd } from './_lib/store.js';
import { LOGIC } from './_lib/games.js';

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
    const b = await body(req);
    const d = resolveDate(b.date); if (!d) return send(res, 400, { error: 'bad date' });
    if (!okDevice(b.device)) return send(res, 400, { error: 'bad device' });
    if (!(await rateLimit(cmd, b.device, 'act', 600, 3600))) return send(res, 429, { error: 'slow down' });
    const L = LOGIC[b.game]; const built = await build(b.game, d.date);
    if (!L || !built || !L.respond) return send(res, 404, { error: 'no such interactive game' });
    if (!Array.isArray(b.actions) || b.actions.length > 200) return send(res, 400, { error: 'bad actions' });
    const r = L.respond(built.puzzle, built.secret, b.actions);
    if (r && r.error) return send(res, 400, r);
    if (d.ranked) { // server-side count of how many actions this device really used (anti-cheat for ray/play/probe counts)
      const k = `acts:${d.date}:${b.game}:${b.device}`;
      const prev = +(await cmd('GET', k)) || 0;
      if (b.actions.length > prev) await cmd('SET', k, String(b.actions.length), 'EX', 60 * 60 * 72);
    }
    send(res, 200, { response: r });
  } catch (e) { send(res, 500, { error: String(e.message || e) }); }
}
