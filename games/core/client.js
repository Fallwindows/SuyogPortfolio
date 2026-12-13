// Browser helpers: anonymous device identity, API calls, local resume state.
export function deviceId() {
  let d = localStorage.getItem('g.device');
  if (!/^[a-f0-9]{32}$/.test(d || '')) {
    d = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('g.device', d);
  }
  return d;
}
const ADJ = ['Quiet', 'Brisk', 'Amber', 'Lunar', 'Misty', 'Nimble', 'Rusty', 'Solar', 'Tidal', 'Vivid'];
const NOUN = ['Otter', 'Falcon', 'Maple', 'Comet', 'Lynx', 'Heron', 'Pebble', 'Cedar', 'Fox', 'Wren'];
export function displayName() {
  let n = localStorage.getItem('g.name');
  if (!n) { n = ADJ[Math.floor(Math.random() * 10)] + NOUN[Math.floor(Math.random() * 10)] + Math.floor(Math.random() * 90 + 10); localStorage.setItem('g.name', n); }
  return n;
}
export const setDisplayName = n => localStorage.setItem('g.name', String(n).replace(/[^\w .\-]/g, '').slice(0, 20) || displayName());
async function call(path, opts) {
  const r = await fetch(path, opts); const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || r.statusText); e.status = r.status; e.body = j; throw e; }
  return j;
}
export const api = {
  puzzle: (game, date) => call(`/api/puzzle?game=${game}${date ? '&date=' + date : ''}&device=${deviceId()}`),
  act: (game, date, actions) => call('/api/act', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game, date, device: deviceId(), actions }) }),
  submit: (game, date, submission) => call('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game, date, device: deviceId(), name: displayName(), submission }) }),
  board: (game, date) => call(`/api/board?game=${game}&date=${date}&device=${deviceId()}`),
};
// Per game+date local save so a refresh resumes the same attempt.
export const saveState = (game, date, v) => { try { localStorage.setItem(`g.s.${game}.${date}`, JSON.stringify(v)); } catch {} };
export const loadState = (game, date) => { try { return JSON.parse(localStorage.getItem(`g.s.${game}.${date}`)); } catch { return null; } };
export function markDone(game, date, score) { try { localStorage.setItem(`g.d.${game}.${date}`, String(score)); } catch {} }
export const doneScore = (game, date) => localStorage.getItem(`g.d.${game}.${date}`);
// Streaks: consecutive UTC days with any submission; 1 grace token per 7-day run, max 2.
export function bumpStreak(date) {
  const s = JSON.parse(localStorage.getItem('g.streak') || '{"last":null,"n":0,"tokens":0,"best":0}');
  if (s.last === date) return s;
  const gap = s.last ? Math.round((Date.parse(date) - Date.parse(s.last)) / 864e5) : 0;
  if (!s.last || gap === 1) s.n++;
  else if (gap === 2 && s.tokens > 0) { s.tokens--; s.n++; }
  else s.n = 1;
  if (s.n % 7 === 0) s.tokens = Math.min(2, s.tokens + 1);
  s.best = Math.max(s.best, s.n); s.last = date;
  localStorage.setItem('g.streak', JSON.stringify(s)); return s;
}
export const getStreak = () => JSON.parse(localStorage.getItem('g.streak') || '{"n":0,"tokens":0,"best":0}');
