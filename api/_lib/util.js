import { makeRng, seedString, todayUTC } from '../../games/core/prng.js';
import { LOGIC } from './games.js';
import { byId } from '../../games/registry.js';

export const SERVER_SECRET = process.env.GAME_SECRET || 'dev-secret-change-me';
export const DEV = process.env.GAMES_DEV === '1' || !process.env.VERCEL;

export function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
export async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > 256 * 1024) throw new Error('too large'); chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { return {}; }
}
export function query(req) { return Object.fromEntries(new URL(req.url, 'http://x').searchParams); }

const okDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(Date.parse(d));
export function resolveDate(d) {
  const today = todayUTC();
  if (!d) return { date: today, today, ranked: true };
  if (!okDate(d)) return null;
  if (d > today && !DEV) return null; // no peeking at the future
  return { date: d, today, ranked: d === today };
}
// Build the day's puzzle on the server. Hidden-state games also get a server-secret-seeded rng.
const cache = new Map();
export async function build(gameId, date) {
  const key = gameId + date;
  if (cache.has(key)) return cache.get(key);
  const L = LOGIC[gameId]; if (!L || !byId[gameId]) return null;
  const rng = await makeRng(seedString(date, gameId));
  const srng = await makeRng(seedString(date, gameId) + '|' + SERVER_SECRET);
  const out = await L.generate({ date, gameId, rng, srng });
  if (cache.size > 200) cache.clear();
  cache.set(key, out);
  return out;
}
export const cleanName = s => String(s || '').replace(/[^\w .\-]/g, '').slice(0, 20).trim() || 'player';
export const okDevice = d => /^[a-f0-9]{24,64}$/.test(d || '');
export async function rateLimit(cmd, dev, bucket, max, windowSec) {
  const k = `rl:${bucket}:${dev}`;
  const n = await cmd('INCR', k);
  if (n === 1) await cmd('EXPIRE', k, windowSec);
  return n <= max;
}
