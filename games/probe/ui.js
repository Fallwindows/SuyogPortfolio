import { FAMILIES } from './logic.js';

export const how = 'A hidden machine turns each whole number from 0 to 49 into a whole number. Probe up to 5 inputs to see what comes out, then predict the outputs for the 3 hidden inputs. Fewer probes score more, and naming the machine\'s family earns a bonus.';

const CSS = `
.pr-wrap{display:grid;gap:18px}
.pr-sec{border:1px solid var(--rule);border-radius:10px;padding:14px 16px}
.pr-sec h2{font-size:18px;font-weight:600;margin:0 0 8px}
.pr-in{font:inherit;font-size:18px;width:6.5em;min-height:44px;padding:6px 10px;border:1px solid var(--rule);border-radius:8px;background:transparent;color:var(--text)}
.pr-in:focus-visible{outline:2px solid var(--link);outline-offset:2px}
.pr-wrap .g-btn{min-height:44px;min-width:44px}
.pr-log{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px}
.pr-log li{display:flex;gap:10px;align-items:baseline;font-variant-numeric:tabular-nums;border-bottom:1px solid var(--rule);padding:4px 0}
.pr-log b{min-width:3.2em;text-align:right}
.pr-err{color:var(--link);font-size:15px;min-height:1.4em}
.pr-pred{display:grid;gap:10px}
.pr-pred label{display:flex;gap:10px;align-items:center;font-variant-numeric:tabular-nums}
.pr-fam{display:grid;gap:6px;border:0;padding:0;margin:0}
.pr-fam label{display:flex;gap:10px;align-items:flex-start;min-height:44px;padding:6px 8px;border:1px solid var(--rule);border-radius:8px;cursor:pointer}
.pr-fam input{width:20px;height:20px;margin-top:4px;flex:none}
.pr-fam small{display:block;color:var(--muted);font-size:14px}
.pr-res table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.pr-res td,.pr-res th{padding:4px 8px;border-bottom:1px solid var(--rule);text-align:left}
`;

const el = (t, a = {}, ...kids) => {
  const e = document.createElement(t);
  for (const [k, v] of Object.entries(a)) k === 'class' ? (e.className = v) : k === 'text' ? (e.textContent = v) : e.setAttribute(k, v);
  kids.flat().forEach(c => e.append(c));
  return e;
};

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  root.append(el('style', { text: CSS }));
  const saved = ctx.load() || {};
  const st = {
    probes: Array.isArray(saved.probes) ? saved.probes : [], // [{x,y}]
    preds: Array.isArray(saved.preds) ? saved.preds : ['', '', ''],
    family: typeof saved.family === 'string' ? saved.family : '',
    done: !!saved.done,
  };
  const persist = () => ctx.save(st);
  let busy = false;

  const wrap = el('div', { class: 'pr-wrap' });
  root.append(wrap);

  // 1. Probe the machine
  const left = el('span', { class: 'g-note', 'aria-live': 'polite' });
  const inp = el('input', { class: 'pr-in', type: 'number', inputmode: 'numeric', min: P.min, max: P.max, step: 1, 'aria-label': `Probe input, ${P.min} to ${P.max}`, placeholder: `${P.min}–${P.max}` });
  const go = el('button', { class: 'g-btn primary', type: 'button', text: 'Probe', 'aria-label': 'Send this input to the machine' });
  const err = el('p', { class: 'pr-err', role: 'status' });
  const log = el('ul', { class: 'pr-log', 'aria-label': 'Probe results' });
  wrap.append(el('section', { class: 'pr-sec', 'aria-label': 'Probe the machine' },
    el('h2', { text: '1 · Probe the machine' }),
    el('p', { class: 'g-note', text: `Hidden inputs (you cannot probe these): ${P.tests.join(', ')}` }),
    el('div', { class: 'g-row' }, inp, go, left), err, log));

  // 2. Predict
  const predInputs = P.tests.map((x, i) => {
    const pi = el('input', { class: 'pr-in', type: 'number', inputmode: 'numeric', step: 1, 'aria-label': `Your prediction for f(${x})`, value: st.preds[i] ?? '' });
    pi.addEventListener('input', () => { st.preds[i] = pi.value; persist(); refresh(); });
    return pi;
  });
  wrap.append(el('section', { class: 'pr-sec', 'aria-label': 'Predict the hidden outputs' },
    el('h2', { text: '2 · Predict' }),
    el('div', { class: 'pr-pred' }, P.tests.map((x, i) => el('label', {}, el('span', { text: `f(${x}) =` }), predInputs[i])))));

  // 3. Family (optional bonus)
  const fs = el('fieldset', { class: 'pr-fam' }, el('legend', { class: 'g-sr', text: 'Machine family (optional)' }));
  const radios = [];
  for (const f of [...FAMILIES, { id: '', name: 'Not sure (skip the bonus)', desc: '' }]) {
    const r = el('input', { type: 'radio', name: 'pr-family', value: f.id, 'aria-label': f.desc ? `${f.name}: ${f.desc}` : f.name });
    if (st.family === f.id) r.checked = true;
    r.addEventListener('change', () => { st.family = f.id; persist(); });
    radios.push(r);
    fs.append(el('label', {}, r, el('span', {}, el('span', { text: f.name }), f.desc ? el('small', { text: f.desc }) : '')));
  }
  wrap.append(el('section', { class: 'pr-sec', 'aria-label': 'Name the machine family' },
    el('h2', { text: '3 · Name the family (bonus)' }), fs));

  // Submit
  const sub = el('button', { class: 'g-btn primary', type: 'button', text: 'Submit answers' });
  const cancel = el('button', { class: 'g-btn', type: 'button', text: 'Cancel' }); cancel.hidden = true;
  const subNote = el('p', { class: 'g-note', 'aria-live': 'polite' });
  wrap.append(el('div', {}, el('div', { class: 'g-row' }, sub, cancel), subNote));
  const result = el('div', { class: 'pr-res' });
  wrap.append(result);

  const predsValid = () => st.preds.every(v => /^-?\d+$/.test(String(v).trim()));
  function refresh() {
    log.replaceChildren(...st.probes.map((p, i) => el('li', {}, el('b', { text: `#${i + 1}` }), el('span', { text: `f(${p.x}) = ${p.y}` }))));
    const n = P.maxProbes - st.probes.length;
    left.textContent = `${n} probe${n === 1 ? '' : 's'} left`;
    const locked = st.done || busy;
    go.disabled = locked || n <= 0; inp.disabled = locked || n <= 0;
    predInputs.forEach(p => { p.disabled = st.done; });
    radios.forEach(r => { r.disabled = st.done; });
    sub.disabled = st.done || busy || !predsValid();
    if (!predsValid() && !st.done) subNote.textContent = 'Enter a whole number for each prediction to submit.';
    else if (!st.done && cancel.hidden) subNote.textContent = '';
  }

  async function probe() {
    err.textContent = '';
    const raw = inp.value.trim();
    if (!/^-?\d+$/.test(raw)) { err.textContent = 'Enter a whole number.'; return; }
    const x = +raw;
    if (x < P.min || x > P.max) { err.textContent = `Pick a number from ${P.min} to ${P.max}.`; return; }
    if (P.tests.includes(x)) { err.textContent = `${x} is a hidden input. Predict it below instead.`; return; }
    if (st.probes.some(p => p.x === x)) { err.textContent = `You already probed ${x}.`; return; }
    busy = true; refresh();
    try {
      const r = await ctx.act([...st.probes.map(p => p.x), x]);
      st.probes.push({ x: r.x, y: r.y });
      persist(); inp.value = '';
    } catch (e) { err.textContent = 'Probe failed: ' + e.message; }
    busy = false; refresh(); inp.focus();
  }
  go.addEventListener('click', probe);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') probe(); });

  let armed = false;
  const disarm = () => { armed = false; sub.textContent = 'Submit answers'; cancel.hidden = true; subNote.textContent = ''; };
  cancel.addEventListener('click', () => { disarm(); refresh(); sub.focus(); });
  sub.addEventListener('click', async () => {
    if (!predsValid()) return;
    if (!armed) {
      armed = true; sub.textContent = 'Confirm submit'; cancel.hidden = false;
      subNote.textContent = `One ranked attempt. ${st.probes.length} probe${st.probes.length === 1 ? '' : 's'} used. Press Confirm submit to lock in.`;
      return;
    }
    busy = true; refresh();
    try {
      await ctx.submit({ probes: st.probes.map(p => p.x), predictions: st.preds.map(v => parseInt(v, 10)), family: st.family || null });
      st.done = true; persist(); cancel.hidden = true; sub.textContent = 'Submitted'; subNote.textContent = '';
    } catch (e) { subNote.textContent = 'Submit failed, try again.'; disarm(); }
    busy = false; refresh();
  });

  ctx.onResult = r => {
    const rv = r && r.reveal; result.replaceChildren();
    if (!rv) return;
    const t = el('table', {}, el('tr', {}, el('th', { text: 'Input' }), el('th', { text: 'Output' }), el('th', { text: 'Yours' }), el('th', { text: '' })));
    for (const row of rv.tests) t.append(el('tr', {}, el('td', { text: String(row.x) }), el('td', { text: String(row.y) }), el('td', { text: row.yours === null ? '–' : String(row.yours) }), el('td', { text: row.ok ? '✓ right' : '✗ wrong' })));
    result.append(el('section', { class: 'pr-sec', 'aria-label': 'The machine revealed' },
      el('h2', { text: 'The machine' }),
      el('p', { text: rv.rule }),
      el('p', { class: 'g-note', text: `Family: ${rv.familyName}. In principle these probes pin it down: ${rv.plan.join(', ')}.` }),
      t));
  };

  refresh();
}
