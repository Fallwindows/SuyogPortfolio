// Deterministic PRNG shared by client and server. Generators must use ONLY this.
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export async function sha256Hex(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
// rng() -> [0,1). Helpers: int(a,b) inclusive, pick(arr), shuffle(arr) (copy), chance(p).
export async function makeRng(seed) {
  const h = await sha256Hex(seed);
  const f = mulberry32(parseInt(h.slice(0, 8), 16));
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.chance = p => f() < p;
  f.shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  return f;
}
export const seedString = (date, gameId) => `${date}-${gameId}`;
export const todayUTC = () => new Date().toISOString().slice(0, 10);
