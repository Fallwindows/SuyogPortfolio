import { simulate } from './logic.js';

export const how = 'Each node shows how many lit neighbours it needs to light up. Spread days: pick seeds to light as many nodes as you can. Contain days: an outbreak starts at the diamond nodes; pick nodes to immunize and save as many as you can. Run it as often as you like, then submit.';

const NS = 'http://www.w3.org/2000/svg';
const CSS = `
.cs-mode{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin:0 0 6px}
.cs-tag{font-size:14px;letter-spacing:.06em;text-transform:uppercase;border:1px solid var(--link);color:var(--link);border-radius:999px;padding:1px 10px}
.cs-goal{margin:0 0 10px}
.cs-status{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:6px 14px;margin:4px 0 6px}
.cs-big{font-size:22px;font-weight:600;font-variant-numeric:tabular-nums}
.cs-big small{font-size:15px;font-weight:400;color:var(--muted)}
.cs-svg{display:block;width:100%;max-width:460px;margin:0 auto;touch-action:manipulation;user-select:none;-webkit-user-select:none;overflow:visible}
.cs-e{stroke:var(--rule);stroke-width:.7;transition:stroke .3s}
.cs-e.on{stroke:var(--link);stroke-width:1}
.cs-n{cursor:pointer;outline:none}
.cs-n .hit{fill:transparent}
.cs-n .body{fill:var(--bg);stroke:var(--text);stroke-width:.6;transition:fill .3s,stroke .3s}
.cs-n text{font-size:4.2px;text-anchor:middle;dominant-baseline:central;fill:var(--text);font-weight:600;pointer-events:none;transition:fill .3s}
.cs-n.on .body{fill:var(--link);stroke:var(--link)}
.cs-n.on text{fill:var(--bg)}
.cs-n.fresh .body{animation:cs-pop .45s ease-out}
@keyframes cs-pop{0%{transform:scale(1)}40%{transform:scale(1.35)}100%{transform:scale(1)}}
.cs-n .body{transform-box:fill-box;transform-origin:center}
.cs-n .mark{fill:none;stroke:var(--text);stroke-width:.7;pointer-events:none}
.cs-n .mark.seed{stroke:var(--link);stroke-width:1.1}
.cs-n .mark.best{stroke:var(--muted);stroke-dasharray:1.2 1}
.cs-n.immune .body{stroke-dasharray:1.4 .9;stroke-width:.9}
.cs-n:focus-visible .hit{stroke:var(--link);stroke-width:.8;fill:transparent}
.cs-n:hover .hit{fill:var(--rule);fill-opacity:.35}
.cs-legend{display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:center;font-size:14px;color:var(--muted);margin:8px 0}
.cs-legend span{display:inline-flex;align-items:center;gap:6px}
.cs-legend svg{width:22px;height:22px}
.cs-actions{justify-content:center}
.cs-actions .g-btn{min-height:44px}
.cs-confirm{border:1px solid var(--link);border-radius:8px;padding:10px 12px;margin:10px 0}
.cs-tries{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:6px}
.cs-tries button{min-height:36px;font-size:14px;padding:4px 10px}
.cs-reveal{margin-top:14px;border-top:1px solid var(--rule);padding-top:12px}
`;

const el = (t, cls, text) => { const e = document.createElement(t); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const sv = (t, attrs = {}) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const diamond = (x, y, r) => `${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`;

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  const n = P.nodes.length, K = P.k;
  const spread = P.mode === 'spread';
  const sources = new Set(P.sources || []);
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const style = el('style'); style.textContent = CSS; root.append(style);
  const pickWord = spread ? 'seed' : 'immunize';

  const saved = ctx.load && ctx.load();
  const okIds = a => Array.isArray(a) && a.every(i => Number.isInteger(i) && i >= 0 && i < n && !sources.has(i)) && new Set(a).size === a.length && a.length <= K;
  let picks = saved && okIds(saved.picks) ? saved.picks.slice() : [];
  let tries = saved && Array.isArray(saved.tries) ? saved.tries.filter(t => t && okIds(t.picks) && t.picks.length === K && Number.isFinite(t.value)).slice(-12) : [];
  let locked = false, confirming = false, timer = null, lastRun = null;

  // ---- header ----
  const mode = el('div', 'cs-mode');
  mode.append(el('span', 'cs-tag', spread ? 'Spread day' : 'Contain day'));
  const goal = el('p', 'cs-goal', spread
    ? `Pick ${K} seed nodes. Reach counts every node that ends up lit, seeds included.`
    : `The outbreak starts at the diamond node${sources.size > 1 ? 's' : ''}. Pick ${K} nodes to immunize. Saved counts every node that never catches, immunized ones included.`);
  const status = el('div', 'cs-status');
  const big = el('div', 'cs-big'); big.setAttribute('aria-live', 'polite');
  const pickInfo = el('div', 'g-note');
  status.append(big, pickInfo);

  // ---- graph ----
  const svg = sv('svg', { viewBox: '0 0 100 100', class: 'cs-svg', role: 'group', 'aria-label': `Network of ${n} nodes` });
  const adj = Array.from({ length: n }, () => []);
  const edgeEls = P.edges.map(([a, b]) => {
    adj[a].push(b); adj[b].push(a);
    const A = P.nodes[a], B = P.nodes[b];
    const l = sv('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: 'cs-e' });
    svg.append(l); return { a, b, l };
  });
  const nodeEls = P.nodes.map((v, i) => {
    const g = sv('g', { class: 'cs-n', tabindex: '0', role: 'button' });
    g.append(sv('circle', { cx: v.x, cy: v.y, r: 7, class: 'hit' }));
    const mark = sv('g'); g.append(mark);
    if (sources.has(i)) g.append(sv('polygon', { points: diamond(v.x, v.y, 6.6), class: 'mark' }));
    g.append(sv('circle', { cx: v.x, cy: v.y, r: 4.4, class: 'body' }));
    const t = sv('text', { x: v.x, y: v.y + 0.2 }); t.textContent = String(v.t); g.append(t);
    g.addEventListener('click', () => toggle(i));
    g.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(i); }
      else if (e.key.startsWith('Arrow')) { e.preventDefault(); moveFocus(i, e.key); }
    });
    svg.append(g);
    return { g, mark };
  });

  // Legend (shape, not just colour).
  const legend = el('div', 'cs-legend'); legend.setAttribute('aria-hidden', 'true');
  const lg = (draw, label) => { const s = sv('svg', { viewBox: '-8 -8 16 16' }); draw(s); const sp = el('span'); sp.append(s, document.createTextNode(label)); legend.append(sp); };
  const dot = (s, filled) => { s.append(sv('circle', { r: 4.4, fill: filled ? 'var(--link)' : 'var(--bg)', stroke: filled ? 'var(--link)' : 'var(--text)', 'stroke-width': .8 })); };
  lg(s => { dot(s, false); const t = sv('text', { 'font-size': 5, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: 'var(--text)' }); t.textContent = '2'; s.append(t); }, 'needs 2 lit neighbours');
  lg(s => dot(s, true), spread ? 'lit' : 'burning');
  if (spread) lg(s => { dot(s, true); s.append(sv('circle', { r: 6.6, fill: 'none', stroke: 'var(--link)', 'stroke-width': 1.1 })); }, 'your seed');
  else {
    lg(s => { s.append(sv('polygon', { points: diamond(0, 0, 6.6), fill: 'none', stroke: 'var(--text)', 'stroke-width': .7 })); dot(s, true); }, 'outbreak source');
    lg(s => { s.append(sv('circle', { r: 4.4, fill: 'var(--bg)', stroke: 'var(--text)', 'stroke-width': .9, 'stroke-dasharray': '1.4 .9' })); s.append(sv('rect', { x: -6.4, y: -6.4, width: 12.8, height: 12.8, rx: 1.5, fill: 'none', stroke: 'var(--link)', 'stroke-width': 1.1 })); }, 'immunized');
  }

  // ---- controls ----
  const actions = el('div', 'g-row cs-actions');
  const runB = el('button', 'g-btn', 'Run cascade'); runB.type = 'button'; runB.setAttribute('aria-label', 'Run the cascade round by round');
  const clearB = el('button', 'g-btn', 'Clear picks'); clearB.type = 'button';
  const submitB = el('button', 'g-btn primary', 'Submit'); submitB.type = 'button';
  actions.append(runB, clearB, submitB);
  const confirmBox = el('div', 'cs-confirm'); confirmBox.hidden = true;
  const confirmText = el('p');
  const yesB = el('button', 'g-btn primary', 'Yes, submit'); yesB.type = 'button';
  const noB = el('button', 'g-btn', 'Keep playing'); noB.type = 'button';
  const cRow = el('div', 'g-row'); cRow.append(yesB, noB); confirmBox.append(confirmText, cRow);
  const note = el('p', 'g-note'); note.setAttribute('aria-live', 'polite');
  const triesBox = el('div'); const triesList = el('ul', 'cs-tries');
  const triesHead = el('p', 'g-note', 'Your runs (tap to restore):');
  triesBox.append(triesHead, triesList);
  const revealBox = el('div', 'cs-reveal'); revealBox.hidden = true;

  root.append(mode, goal, status, svg, legend, actions, confirmBox, note, triesBox, revealBox);

  // ---- drawing ----
  const unit = spread ? 'reached' : 'saved';
  function paint(set, litList, fresh, best) {
    const lit = new Set(litList);
    nodeEls.forEach(({ g, mark }, i) => {
      const v = P.nodes[i];
      const isPick = set.includes(i);
      g.classList.toggle('on', lit.has(i));
      g.classList.toggle('immune', !spread && isPick);
      g.classList.remove('fresh');
      if (fresh && fresh.has(i) && !reduced) { void g.getBBox(); g.classList.add('fresh'); }
      mark.replaceChildren();
      if (isPick && spread) mark.append(sv('circle', { cx: v.x, cy: v.y, r: 6.6, class: 'mark seed' }));
      if (isPick && !spread) mark.append(sv('rect', { x: v.x - 6.4, y: v.y - 6.4, width: 12.8, height: 12.8, rx: 1.5, class: 'mark seed' }));
      if (best && best.includes(i)) mark.append(sv('circle', { cx: v.x, cy: v.y, r: 8.2, class: 'mark best' }));
      const state = [sources.has(i) ? 'outbreak source' : '', isPick ? (spread ? 'your seed' : 'immunized') : '', lit.has(i) ? (spread ? 'lit' : 'burning') : (spread ? 'not lit' : 'safe')]
        .filter(Boolean).join(', ');
      g.setAttribute('aria-label', `Node ${i + 1}, needs ${v.t} lit neighbour${v.t === 1 ? '' : 's'}, ${state}`);
      g.setAttribute('aria-pressed', isPick ? 'true' : 'false');
      if (sources.has(i)) g.setAttribute('aria-disabled', 'true');
    });
    edgeEls.forEach(({ a, b, l }) => l.classList.toggle('on', lit.has(a) && lit.has(b)));
  }

  function startState(set) { return spread ? set.slice() : [...sources]; }

  function controls() {
    const full = picks.length === K;
    runB.disabled = locked || !full || !!timer;
    clearB.disabled = locked || !picks.length || !!timer;
    submitB.disabled = locked || !full || !!timer;
    pickInfo.textContent = `${picks.length} / ${K} ${spread ? 'seeds' : 'immunized'}`;
  }

  function idle() {
    stopAnim();
    paint(picks, startState(picks));
    big.replaceChildren();
    if (picks.length < K) big.append(document.createTextNode(`Pick ${K - picks.length} more`), el('small', null, ` node${K - picks.length === 1 ? '' : 's'} to ${pickWord}`));
    else big.append(document.createTextNode('Ready'), el('small', null, ' run it, or submit'));
    controls();
  }

  function showFinal(set, res) {
    const lit = res.layers.flat();
    paint(set, lit, null, null);
    big.replaceChildren(document.createTextNode(`${res.value}`), el('small', null, ` of ${n} ${unit} · ${res.rounds} round${res.rounds === 1 ? '' : 's'}`));
  }

  function stopAnim() { if (timer) { clearTimeout(timer); timer = null; } }

  // Animate one round at a time. Calls done() at the end.
  function animate(set, done, best) {
    stopAnim();
    const res = simulate(P, set);
    let r = 0; const lit = [...res.layers[0]];
    paint(set, lit, null, best);
    big.replaceChildren(document.createTextNode(`Round 0`), el('small', null, spread ? ` · ${lit.length} lit` : ` · ${lit.length} burning`));
    if (reduced) { showFinal(set, res); if (best) paint(set, res.layers.flat(), null, best); done && done(res); controls(); return; }
    const tick = () => {
      r++;
      if (r >= res.layers.length) {
        timer = null; showFinal(set, res); if (best) paint(set, res.layers.flat(), null, best);
        done && done(res); controls(); return;
      }
      lit.push(...res.layers[r]);
      paint(set, lit, new Set(res.layers[r]), best);
      big.replaceChildren(document.createTextNode(`Round ${r}`), el('small', null, spread ? ` · ${lit.length} lit` : ` · ${lit.length} burning, ${n - lit.length} safe`));
      timer = setTimeout(tick, 650);
    };
    timer = setTimeout(tick, 500);
    controls();
  }

  function renderTries() {
    triesList.replaceChildren();
    triesBox.hidden = !tries.length;
    const bestV = Math.max(...tries.map(t => t.value));
    tries.forEach(t => {
      const li = el('li');
      const b = el('button', 'g-btn', `${t.value} ${unit}${t.value === bestV ? ' ★' : ''}`); b.type = 'button';
      b.setAttribute('aria-label', `Restore picks ${t.picks.map(i => i + 1).join(', ')}: ${t.value} ${unit}${t.value === bestV ? ', your best' : ''}`);
      b.disabled = locked;
      b.addEventListener('click', () => { if (locked) return; hideConfirm(); picks = t.picks.slice(); persist(); idle(); note.textContent = `Restored a run with ${t.value} ${unit}.`; });
      li.append(b); triesList.append(li);
    });
  }

  function persist() { if (ctx.save) ctx.save({ picks, tries }); }
  function hideConfirm() { confirming = false; confirmBox.hidden = true; }

  function toggle(i) {
    if (locked) return;
    if (sources.has(i)) { note.textContent = 'That is an outbreak source; it cannot be immunized.'; return; }
    hideConfirm();
    const at = picks.indexOf(i);
    if (at >= 0) picks.splice(at, 1);
    else if (picks.length >= K) { note.textContent = `You already have ${K}. Tap one of them to remove it first.`; return; }
    else picks.push(i);
    note.textContent = '';
    lastRun = null; persist(); idle();
  }

  function moveFocus(i, key) {
    const a = P.nodes[i];
    const [dx, dy] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[key];
    let best = -1, bd = Infinity;
    P.nodes.forEach((b, j) => {
      if (j === i) return;
      const along = (b.x - a.x) * dx + (b.y - a.y) * dy;
      const perp = Math.abs((b.x - a.x) * dy - (b.y - a.y) * dx);
      if (along <= 0 || perp > along * 1.2) return;
      const d = along + perp * 2;
      if (d < bd) { bd = d; best = j; }
    });
    if (best >= 0) nodeEls[best].g.focus();
  }

  runB.addEventListener('click', () => {
    if (picks.length !== K || locked) return;
    hideConfirm();
    const set = picks.slice();
    note.textContent = '';
    animate(set, res => {
      lastRun = res.value;
      const key = set.slice().sort((x, y) => x - y).join(',');
      if (!tries.some(t => t.picks.slice().sort((x, y) => x - y).join(',') === key)) { tries.push({ picks: set, value: res.value }); tries = tries.slice(-12); }
      persist(); renderTries();
      note.textContent = `${res.value} of ${n} ${unit} in ${res.rounds} round${res.rounds === 1 ? '' : 's'}.`;
    });
  });
  clearB.addEventListener('click', () => { if (locked) return; hideConfirm(); picks = []; persist(); idle(); note.textContent = ''; });
  submitB.addEventListener('click', () => {
    if (submitB.disabled) return;
    const res = simulate(P, picks);
    confirming = true; confirmBox.hidden = false;
    confirmText.textContent = (ctx.practice ? 'Submit for an unranked practice score? ' : 'Submit? This is your one ranked attempt for today. ') +
      `These picks give ${res.value} of ${n} ${unit}.`;
    yesB.focus();
  });
  noB.addEventListener('click', () => { hideConfirm(); submitB.focus(); });
  yesB.addEventListener('click', async () => {
    if (!confirming || locked) return;
    yesB.disabled = noB.disabled = true; note.textContent = 'Submitting...';
    try {
      const r = await ctx.submit({ nodes: picks.slice() });
      if (r) { locked = true; hideConfirm(); note.textContent = 'Submitted.'; showFinal(picks, simulate(P, picks)); controls(); renderTries(); }
      else note.textContent = '';
    } catch (e) { note.textContent = 'Submit failed. You can try again.'; }
    finally { yesB.disabled = noB.disabled = false; }
  });

  ctx.onResult = r => {
    locked = true; stopAnim(); controls(); renderTries();
    const mine = picks.slice();
    showFinal(mine, simulate(P, mine));
    const best = r && r.reveal && r.reveal.solution;
    if (!Array.isArray(best)) return;
    const bestRes = simulate(P, best);
    revealBox.hidden = false; revealBox.replaceChildren();
    revealBox.append(el('p', null, `Best known: ${spread ? 'seeds' : 'immunize'} ${best.map(i => i + 1).join(', ')} for ${bestRes.value} of ${n} ${unit}. They are circled with a dashed ring.`));
    const row = el('div', 'g-row');
    const showBest = el('button', 'g-btn', 'Play best'); showBest.type = 'button';
    const showMine = el('button', 'g-btn', 'Play mine'); showMine.type = 'button';
    row.append(showBest, showMine); revealBox.append(row);
    showBest.addEventListener('click', () => animate(best, null, best));
    showMine.addEventListener('click', () => animate(mine, null, best));
    paint(mine, simulate(P, mine).layers.flat(), null, best);
  };

  renderTries();
  idle();
}
