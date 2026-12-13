import { check, fracText, pool } from './logic.js';

export const how = "Use the digits of today's date, each at most once per expression, to make every whole number from 1 to 50. " +
  'Combine them with + − × ÷ ^ and brackets, or put digits side by side to make 20 or 213. Fridays also allow ! and √.';

const CSS = `
.dm{max-width:640px}
.dm h2{font-size:17px;font-weight:600;margin:16px 0 6px}
.dm-chips,.dm-keys{display:flex;flex-wrap:wrap;gap:6px}
.dm-chip,.dm-key{min-width:44px;min-height:44px;font:inherit;font-size:20px;border-radius:8px;border:1px solid var(--rule);background:transparent;color:var(--text);cursor:pointer;padding:0 10px}
.dm-chip{font-weight:600}
.dm-chip.bonus{border-style:dashed}
.dm-chip.used{opacity:.45;text-decoration:line-through}
.dm-chip small{display:block;font-size:11px;font-weight:400;line-height:1;color:var(--muted)}
.dm-key{font-size:18px}
.dm-chip:hover,.dm-key:hover{border-color:var(--muted)}
.dm-expr{width:100%;font:inherit;font-size:22px;padding:8px 10px;min-height:48px;border:1px solid var(--rule);border-radius:8px;background:transparent;color:var(--text);margin:8px 0 4px;font-variant-numeric:tabular-nums}
.dm-status{min-height:1.6em;font-size:16px}
.dm-status.err{color:var(--muted)}
.dm-status.ok{font-weight:600}
.dm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(48px,1fr));gap:4px;margin:8px 0}
.dm-t{min-height:44px;font:inherit;font-size:16px;border:1px solid var(--rule);border-radius:6px;background:transparent;color:var(--muted);cursor:pointer;position:relative;font-variant-numeric:tabular-nums}
.dm-t.on{color:var(--text);border-color:var(--text);font-weight:600}
.dm-t.on::after{content:'✓';position:absolute;top:1px;right:4px;font-size:11px}
.dm-t.sel{outline:2px solid var(--link);outline-offset:1px}
.dm-sel{font-size:16px;min-height:1.6em}
.dm-sel code,.dm-rev code{font-size:16px}
.dm-rev{columns:2 180px;font-size:15px;color:var(--muted);margin-top:8px}
`;
const el = (t, a = {}, ...kids) => {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(a)) k === 'class' ? (e.className = v) : k === 'text' ? (e.textContent = v) : e.setAttribute(k, v);
  kids.flat().forEach(c => e.append(c));
  return e;
};
const SHOW = { '*': '×', '/': '÷', '-': '−' };

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  root.append(el('style', { text: CSS }));
  const saved = ctx.load() || {};
  const st = { solutions: saved.solutions && typeof saved.solutions === 'object' ? saved.solutions : {}, expr: typeof saved.expr === 'string' ? saved.expr : '', sel: null, done: false };
  // drop any saved entry that no longer checks out
  for (const [t, e] of Object.entries(st.solutions)) { try { if (check(P, e).integer !== +t) delete st.solutions[t]; } catch { delete st.solutions[t]; } }
  const save = () => ctx.save({ solutions: st.solutions, expr: st.expr });

  const wrap = el('div', { class: 'dm' });
  const all = pool(P);
  const dayNote = el('p', { class: 'g-note', text: `${P.weekday}: operators ${P.ops.filter(o => o !== '(' && o !== ')').map(o => SHOW[o] || o).join(' ')}` +
    (P.bonus.length ? ` · bonus digit${P.bonus.length > 1 ? 's' : ''} ${P.bonus.join(', ')} added (today's date is short on numbers)` : '') });

  const chips = all.map((d, i) => {
    const b = el('button', { class: 'dm-chip' + (i >= P.digits.length ? ' bonus' : ''), type: 'button' });
    b.append(String(d));
    if (i >= P.digits.length) b.append(el('small', { text: 'bonus' }));
    b.addEventListener('click', () => insert(String(d)));
    return b;
  });
  const input = el('input', { class: 'dm-expr', type: 'text', inputmode: 'none', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Expression', maxlength: '120', placeholder: 'Tap digits and operators' });
  input.value = st.expr;
  const status = el('p', { class: 'dm-status', 'aria-live': 'polite' });
  const lock = el('button', { class: 'g-btn primary', type: 'button', disabled: '' });

  const keyDefs = [['+', 'plus'], ['-', 'minus'], ['*', 'times'], ['/', 'divide'], ['^', 'to the power'], ['(', 'open bracket'], [')', 'close bracket']];
  if (P.ops.includes('!')) keyDefs.push(['!', 'factorial']);
  if (P.ops.includes('√')) keyDefs.push(['√', 'square root']);
  const keys = keyDefs.map(([k, name]) => {
    const b = el('button', { class: 'dm-key', type: 'button', 'aria-label': name, text: SHOW[k] || k });
    b.addEventListener('click', () => insert(k));
    return b;
  });
  const back = el('button', { class: 'dm-key', type: 'button', 'aria-label': 'Delete last character', text: '⌫' });
  const clear = el('button', { class: 'dm-key', type: 'button', 'aria-label': 'Clear expression', text: 'C' });
  back.addEventListener('click', () => { const s = input.selectionStart ?? input.value.length; if (s > 0) { input.value = input.value.slice(0, s - 1) + input.value.slice(s); input.setSelectionRange(s - 1, s - 1); } refresh(); });
  clear.addEventListener('click', () => { input.value = ''; refresh(); input.focus(); });

  const progress = el('p', { class: 'g-note', 'aria-live': 'polite' });
  const grid = el('div', { class: 'dm-grid', role: 'group', 'aria-label': 'Targets 1 to ' + P.max });
  const tbtn = {};
  for (let t = P.min; t <= P.max; t++) {
    const b = el('button', { class: 'dm-t', type: 'button', text: String(t) });
    b.addEventListener('click', () => select(t));
    tbtn[t] = b; grid.append(b);
  }
  const selBox = el('div', { class: 'dm-sel', 'aria-live': 'polite' });
  const submitBtn = el('button', { class: 'g-btn primary', type: 'button', text: 'Submit' });
  const revealBox = el('div');

  wrap.append(dayNote,
    el('h2', { text: 'Digits' }), el('div', { class: 'dm-chips', role: 'group', 'aria-label': 'Digits' }, chips),
    input, status,
    el('div', { class: 'dm-keys', role: 'group', 'aria-label': 'Operators' }, keys, back, clear),
    el('div', { class: 'g-row' }, lock),
    el('h2', { text: 'Targets' }), progress, grid, selBox,
    el('div', { class: 'g-row' }, submitBtn, el('span', { class: 'g-note', text: 'One ranked submit. Score = numbers made ÷ numbers reachable today.' })),
    revealBox);
  root.append(wrap);

  function insert(s) {
    if (st.done) return;
    const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a;
    input.value = input.value.slice(0, a) + s + input.value.slice(b);
    const c = a + s.length; input.setSelectionRange(c, c);
    refresh();
  }
  let current = null;
  function refresh() {
    st.expr = input.value; save();
    current = null;
    // mark used digits (count each digit value against its chips)
    const need = new Array(10).fill(0);
    for (const ch of input.value) if (ch >= '0' && ch <= '9') need[+ch]++;
    all.forEach((d, i) => {
      const used = need[d]-- > 0;
      chips[i].classList.toggle('used', used);
      chips[i].setAttribute('aria-label', `Digit ${d}${i >= P.digits.length ? ' (bonus)' : ''}${used ? ', used' : ''}`);
    });
    status.className = 'dm-status';
    if (!input.value.trim()) { status.textContent = ''; lock.disabled = true; lock.textContent = 'Lock in'; return; }
    try {
      const r = check(P, input.value);
      const v = fracText(r.value);
      if (r.integer !== null && r.integer >= P.min && r.integer <= P.max) {
        current = { t: r.integer, digits: r.digits };
        const old = st.solutions[r.integer];
        status.classList.add('ok');
        status.textContent = `= ${v} · ${r.digits} digit${r.digits === 1 ? '' : 's'}` + (old ? ` (you already have ${r.integer})` : '');
        lock.disabled = st.done; lock.textContent = old ? `Replace ${r.integer}` : `Lock in ${r.integer}`;
      } else {
        status.textContent = `= ${v} (need a whole number ${P.min} to ${P.max})`;
        lock.disabled = true; lock.textContent = 'Lock in';
      }
    } catch (e) {
      status.classList.add('err');
      status.textContent = '… ' + e.message;
      lock.disabled = true; lock.textContent = 'Lock in';
    }
  }
  function render() {
    const n = Object.keys(st.solutions).length;
    let dsum = 0;
    for (let t = P.min; t <= P.max; t++) {
      const e = st.solutions[t];
      tbtn[t].classList.toggle('on', !!e);
      tbtn[t].classList.toggle('sel', st.sel === t);
      tbtn[t].setAttribute('aria-label', `${t}: ${e ? 'made with ' + e : 'not made yet'}`);
      tbtn[t].setAttribute('aria-pressed', st.sel === t ? 'true' : 'false');
      if (e) dsum += (e.match(/\d/g) || []).length;
    }
    progress.textContent = `Made ${n} of ${P.max - P.min + 1} · ${dsum} digits used in total (fewer is a tie-break)`;
    selBox.replaceChildren();
    if (st.sel !== null) {
      const e = st.solutions[st.sel];
      if (e) {
        const rm = el('button', { class: 'g-btn', type: 'button', text: 'Remove', 'aria-label': `Remove solution for ${st.sel}` });
        rm.disabled = st.done;
        rm.addEventListener('click', () => { delete st.solutions[st.sel]; save(); render(); refresh(); });
        selBox.append(el('span', { text: `${st.sel} = ` }), el('code', { text: e }), ' ', rm);
      } else selBox.append(el('span', { class: 'g-note', text: `${st.sel} is not made yet.` }));
    }
    submitBtn.disabled = st.done;
  }
  function select(t) {
    st.sel = st.sel === t ? null : t;
    if (st.sel !== null && st.solutions[t] && !st.done) { input.value = st.solutions[t]; refresh(); }
    render();
  }
  lock.addEventListener('click', () => {
    if (!current || st.done) return;
    st.solutions[current.t] = input.value.trim();
    st.sel = current.t;
    input.value = ''; save(); refresh(); render(); input.focus();
  });
  input.addEventListener('input', refresh);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !lock.disabled) { e.preventDefault(); lock.click(); } });

  submitBtn.addEventListener('click', async () => {
    const n = Object.keys(st.solutions).length;
    if (!window.confirm(`Submit ${n} number${n === 1 ? '' : 's'}? ${ctx.practice ? 'Practice: not ranked.' : 'You get one ranked submit today.'}`)) return;
    submitBtn.disabled = true;
    try {
      const r = await ctx.submit({ solutions: { ...st.solutions } });
      if (r) { st.done = true; input.disabled = true; [...chips, ...keys, back, clear, lock].forEach(b => (b.disabled = true)); render(); }
      else submitBtn.disabled = false;
    } catch { submitBtn.disabled = false; }
  });
  ctx.onResult = r => {
    revealBox.replaceChildren();
    const missed = r && r.reveal && r.reveal.missed;
    if (!missed) return;
    const ks = Object.keys(missed).sort((a, b) => a - b);
    revealBox.append(el('h2', { text: ks.length ? 'Ones you missed' : 'You made every reachable number.' }));
    if (ks.length) revealBox.append(el('ul', { class: 'dm-rev' }, ks.map(k => el('li', {}, `${k} = `, el('code', { text: missed[k] })))));
  };
  refresh(); render();
}
