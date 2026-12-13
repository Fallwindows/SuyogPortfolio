// Storage: Upstash Redis over REST in production (env UPSTASH_REDIS_REST_URL / _TOKEN,
// or Vercel KV names KV_REST_API_URL / _TOKEN). Falls back to an in-memory store for dev/tests.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

const mem = { kv: new Map(), z: new Map(), h: new Map(), exp: new Map() };
function memCmd(a) {
  const [c, k, ...r] = a; const C = c.toUpperCase();
  const alive = () => { const e = mem.exp.get(k); if (e && e < Date.now()) { mem.kv.delete(k); mem.z.delete(k); mem.h.delete(k); mem.exp.delete(k); } };
  alive();
  switch (C) {
    case 'GET': return mem.kv.has(k) ? mem.kv.get(k) : null;
    case 'SET': {
      const nx = r.map(String).includes('NX');
      if (nx && mem.kv.has(k)) return null;
      mem.kv.set(k, String(r[0]));
      const i = r.indexOf('EX'); if (i >= 0) mem.exp.set(k, Date.now() + r[i + 1] * 1000);
      return 'OK';
    }
    case 'INCR': { const v = (+mem.kv.get(k) || 0) + 1; mem.kv.set(k, String(v)); return v; }
    case 'EXPIRE': mem.exp.set(k, Date.now() + r[0] * 1000); return 1;
    case 'HSET': { const h = mem.h.get(k) || new Map(); for (let i = 0; i < r.length; i += 2) h.set(r[i], String(r[i + 1])); mem.h.set(k, h); return 1; }
    case 'HGETALL': { const h = mem.h.get(k); if (!h) return []; return [...h].flat(); }
    case 'ZADD': { const z = mem.z.get(k) || new Map(); z.set(String(r[1]), +r[0]); mem.z.set(k, z); return 1; }
    case 'ZCARD': return (mem.z.get(k) || new Map()).size;
    case 'ZSCORE': { const z = mem.z.get(k); return z && z.has(r[0]) ? String(z.get(r[0])) : null; }
    case 'ZREVRANK': { const z = mem.z.get(k); if (!z || !z.has(r[0])) return null; const s = [...z].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)); return s.findIndex(x => x[0] === r[0]); }
    case 'ZREVRANGE': { const z = mem.z.get(k) || new Map(); const s = [...z].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)); const sl = s.slice(+r[0], +r[1] < 0 ? undefined : +r[1] + 1); return r.includes('WITHSCORES') ? sl.flatMap(x => [x[0], String(x[1])]) : sl.map(x => x[0]); }
    case 'LPUSH': { const l = JSON.parse(mem.kv.get(k) || '[]'); l.unshift(r[0]); mem.kv.set(k, JSON.stringify(l)); return l.length; }
    case 'LRANGE': { const l = JSON.parse(mem.kv.get(k) || '[]'); return l.slice(+r[0], +r[1] < 0 ? undefined : +r[1] + 1); }
    case 'DEL': mem.kv.delete(k); mem.z.delete(k); mem.h.delete(k); return 1;
    default: throw new Error('mem store: unsupported ' + c);
  }
}
export async function cmd(...args) {
  if (!URL_ || !TOKEN) return memCmd(args);
  const res = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const j = await res.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
export const usingMemory = !(URL_ && TOKEN);
export const pairs = flat => { const o = []; for (let i = 0; i < flat.length; i += 2) o.push([flat[i], flat[i + 1]]); return o; };
