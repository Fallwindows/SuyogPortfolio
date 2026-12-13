import { cmd, pairs } from './store.js';
// Sorted-set score packs game score (0..1000) and tiebreak (lower is better) into one number.
export const pack = (score, tb) => score * 1e6 + (999999 - Math.max(0, Math.min(999999, Math.round(tb * 100) % 1000000)));
export const unpackScore = p => Math.floor(+p / 1e6);
export const zkey = (gameId, date) => `z:${date}:${gameId}`;
export const hkey = (gameId, date) => `h:${date}:${gameId}`;

export async function board(gameId, date, device, limit = 25) {
  const total = await cmd('ZCARD', zkey(gameId, date));
  const top = pairs(await cmd('ZREVRANGE', zkey(gameId, date), 0, limit - 1, 'WITHSCORES'));
  const rows = [];
  for (const [dev, p] of top) {
    const meta = pairs(await cmd('HGETALL', hkey(gameId, date) + ':' + dev));
    rows.push({ rank: rows.length + 1, name: (meta.find(m => m[0] === 'name') || [0, 'player'])[1], score: unpackScore(p), me: dev === device });
  }
  let me = null;
  if (device) {
    const r = await cmd('ZREVRANK', zkey(gameId, date), device);
    if (r !== null) { const s = await cmd('ZSCORE', zkey(gameId, date), device); me = { rank: r + 1, score: unpackScore(s) }; }
  }
  // Histogram of up to 5000 scores in 20 buckets of 50.
  const all = await cmd('ZREVRANGE', zkey(gameId, date), 0, 4999, 'WITHSCORES');
  const hist = new Array(20).fill(0);
  for (const [, p] of pairs(all)) hist[Math.min(19, Math.floor(unpackScore(p) / 50))]++;
  const below = me ? (total - me.rank) : 0;
  return { total, rows, me, hist, percentile: me && total > 0 ? Math.round(100 * below / total) : null };
}
export async function record(gameId, date, device, name, score, tiebreak, extra = {}) {
  await cmd('ZADD', zkey(gameId, date), pack(score, tiebreak), device);
  await cmd('HSET', hkey(gameId, date) + ':' + device, 'name', name, 'score', score, 'tb', tiebreak);
  // Streak bookkeeping: one marker per game-day-device.
  await cmd('SET', `played:${date}:${device}`, '1', 'EX', 60 * 60 * 24 * 400);
}
