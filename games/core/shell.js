import { GAMES, byId } from '../registry.js';
import { api, saveState, loadState, markDone, bumpStreak, getStreak, displayName, setDisplayName } from './client.js';

const $ = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : x === 'text' ? e.textContent = v : e.setAttribute(x, v); k.flat().forEach(c => e.append(c)); return e; };
const q = new URLSearchParams(location.search);
const id = q.get('g'); const meta = byId[id];
const root = document.getElementById('game');

function countdown() {
  const n = new Date(); const t = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1);
  const s = Math.max(0, Math.floor((t - n) / 1000)); const f = x => String(x).padStart(2, '0');
  return `${f(Math.floor(s / 3600))}:${f(Math.floor(s % 3600 / 60))}:${f(s % 60)}`;
}
function boardView(b, myScoreText) {
  const frag = $('div');
  if (!b || b.pending) return $('p', { class: 'g-note', text: (b && b.message) || 'No scores yet.' });
  if (b.me) frag.append($('p', { text: `Rank #${b.me.rank} of ${b.total}` + (b.percentile !== null ? ` · better than ${b.percentile}% of players` : '') }));
  else frag.append($('p', { class: 'g-note', text: `${b.total} player${b.total === 1 ? '' : 's'} so far.` }));
  const max = Math.max(1, ...b.hist); const myB = b.me ? Math.min(19, Math.floor(b.me.score / 50)) : -1;
  const h = $('div', { class: 'g-hist', role: 'img', 'aria-label': 'Histogram of today\'s scores' });
  b.hist.forEach((v, i) => { const bar = $('i', { class: i === myB ? 'me' : '' }); bar.style.height = Math.round(100 * v / max) + '%'; h.append(bar); });
  frag.append(h);
  const t = $('table', { class: 'g-board' }, $('tr', {}, $('th', { text: '#' }), $('th', { text: 'Player' }), $('th', { text: 'Score' })));
  b.rows.forEach(r => t.append($('tr', { class: r.me ? 'me' : '' }, $('td', { text: r.rank }), $('td', { text: r.name }), $('td', { text: r.score }))));
  frag.append(t);
  if (b.summary) frag.append($('pre', { class: 'g-note', text: JSON.stringify(b.summary, null, 1) }));
  return frag;
}

async function main() {
  if (!meta) { root.append($('p', { text: 'Unknown game.' })); return; }
  document.title = meta.name + ' · Daily';
  const date = q.get('date') || undefined;
  document.getElementById('gname').textContent = meta.name;
  document.getElementById('gkind').textContent = meta.kind;
  let P;
  try { P = await api.puzzle(id, date); } catch (e) { root.append($('p', { text: 'Could not load today\'s puzzle: ' + e.message })); return; }
  const practice = !P.ranked;
  const resultBox = $('div');
  const banner = $('div', { class: 'g-banner', text: practice ? 'Archive practice: unranked. Your score is shown but not posted.' : `Daily puzzle · ${P.date} (UTC). One ranked attempt. Next puzzle in ` });
  const cd = $('span', { text: countdown() }); if (!practice) { banner.append(cd); setInterval(() => cd.textContent = countdown(), 1000); }
  document.getElementById('banner').append(banner);

  let submitted = false;
  const ctx = {
    puzzle: P.puzzle, date: P.date, practice, meta: P, game: id,
    act: actions => api.act(id, P.date, actions).then(r => r.response),
    save: v => saveState(id, P.date, v), load: () => loadState(id, P.date),
    submit: async submission => {
      if (submitted) return; 
      let r;
      try { r = await api.submit(id, P.date, submission); }
      catch (e) { if (e.status === 409) { r = { ranked: true, score: null, board: e.body.board, already: true }; } else { alert('Submit failed: ' + e.message); throw e; } }
      submitted = true;
      if (r.score !== null && r.score !== undefined && !practice) markDone(id, P.date, r.score);
      if (r.ranked) bumpStreak(P.date);
      showResult(r);
      return r;
    },
  };
  function showResult(r) {
    resultBox.replaceChildren();
    const box = $('div', { class: 'g-result', 'aria-live': 'polite' });
    if (r.already) box.append($('p', { text: 'You already submitted today. Here is the board.' }));
    else if (r.pending) box.append($('p', { class: 'g-score', text: 'Locked in' }), $('p', { text: 'Crowd games resolve at 00:00 UTC. Check back tomorrow.' }));
    else box.append($('div', { class: 'g-score', text: `${r.score} / 1000` }));
    if (r.par !== undefined && r.par !== null && !r.pending) box.append($('p', { class: 'g-note', text: `Best known: ${typeof r.par === 'object' ? JSON.stringify(r.par) : r.par}` }));
    if (r.detail) box.append($('p', { class: 'g-note', text: Object.entries(r.detail).filter(([, v]) => typeof v !== 'object').map(([k, v]) => `${k}: ${v}`).join(' · ') }));
    if (r.board) box.append(boardView(r.board));
    const s = getStreak(); box.append($('p', { class: 'g-note', text: `Streak: ${s.n} day${s.n === 1 ? '' : 's'} · best ${s.best} · grace tokens ${s.tokens}` }));
    const nm = $('input', { value: displayName(), maxlength: 20, 'aria-label': 'Display name' });
    nm.addEventListener('change', () => setDisplayName(nm.value));
    box.append($('div', { class: 'g-row' }, $('span', { class: 'g-note', text: 'Display name (applies to future submissions):' }), nm));
    box.append($('p', {}, $('a', { href: '/games/', text: '← All games' })));
    resultBox.append(box);
    if (ctx.onResult) ctx.onResult(r);
    resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  let mod;
  try { mod = await import(`../${id}/ui.js`); } catch (e) { root.append($('p', { text: 'This game is not built yet.' })); console.error(e); return; }
  document.getElementById('ghow').textContent = mod.how || '';
  if (P.alreadyScored && !practice) {
    root.append($('p', { text: 'You already played this today.' }));
    const b = await api.board(id, P.date).catch(() => null);
    if (b) resultBox.append($('div', { class: 'g-result' }, boardView(b)));
  } else {
    await mod.mount(root, ctx);
  }
  root.after(resultBox);
}
main();
