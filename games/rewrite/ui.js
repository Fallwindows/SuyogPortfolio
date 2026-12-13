import { run } from './logic.js';

export const how = 'The machine keeps applying the first rule (top to bottom) that fits, at its leftmost spot, until no rule fits; what is left is its output. Find the shortest input it turns into the target. Trial runs are free but counted as the tie-break.';

const CSS = `
.rw{--cell:44px}
.rw [hidden]{display:none!important}
.rw-rules{list-style:none;padding:0;margin:8px 0;display:grid;gap:6px}
.rw-rules li{display:flex;align-items:center;gap:10px;font-family:ui-monospace,Menlo,monospace;font-size:18px;border:1px solid var(--rule);border-radius:8px;padding:6px 10px}
.rw-rules li b{font-family:inherit;color:var(--muted);font-weight:400;font-size:14px;min-width:3.2em}
.rw-word{font-family:ui-monospace,Menlo,monospace;font-size:20px;letter-spacing:.08em;word-break:break-all}
.rw-target{font-size:26px;font-weight:600}
.rw-in{font:inherit;font-family:ui-monospace,Menlo,monospace;font-size:22px;letter-spacing:.1em;padding:8px 10px;border:1px solid var(--rule);border-radius:8px;background:transparent;color:var(--text);width:100%;box-sizing:border-box;text-transform:uppercase}
.rw .g-btn{min-height:44px;min-width:44px}
.rw-key{font-family:ui-monospace,Menlo,monospace;font-size:20px;font-weight:600}
.rw-trace{list-style:none;padding:0;margin:6px 0;font-family:ui-monospace,Menlo,monospace;font-size:16px;max-height:320px;overflow:auto;border-left:2px solid var(--rule);padding-left:10px}
.rw-trace li{padding:2px 0;word-break:break-all}
.rw-trace small{color:var(--muted);font-size:13px;margin-left:8px}
.rw-trace mark{background:transparent;color:var(--link);text-decoration:underline;text-underline-offset:3px}
.rw-hit{color:var(--link);font-weight:600}
.rw-hist{list-style:none;padding:0;margin:6px 0;font-family:ui-monospace,Menlo,monospace;font-size:15px}
.rw-hist li{padding:2px 0;color:var(--muted)}
.rw h3{font-size:17px;margin:18px 0 4px;font-weight:600}
`;

const $ = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) x === 'class' ? e.className = v : x === 'text' ? e.textContent = v : e.setAttribute(x, v); k.flat().forEach(c => e.append(c)); return e; };

function traceList(rules, input) {
  const r = run(rules, input, true);
  const ol = $('ol', { class: 'rw-trace', 'aria-label': 'Machine steps' });
  r.trace.forEach((st, i) => {
    const li = $('li');
    if (i === 0) { li.append(document.createTextNode(st.s || '(empty)'), $('small', { text: 'input' })); }
    else {
      const rule = rules[st.rule];
      const a = st.s.slice(0, st.at), m = st.s.slice(st.at, st.at + rule.to.length), b = st.s.slice(st.at + rule.to.length);
      li.append(document.createTextNode(a), $('mark', { text: m || '·' }), document.createTextNode(b || (a || m ? '' : '(empty)')));
      li.append($('small', { text: `rule ${st.rule + 1}: ${rule.from} → ${rule.to || 'ε'}` }));
    }
    ol.append(li);
  });
  return { r, ol };
}

export async function mount(root, ctx) {
  const P = ctx.puzzle;
  const style = $('style', { text: CSS }); root.append(style);
  const box = $('div', { class: 'rw' }); root.append(box);
  const st = Object.assign({ input: '', runs: 0, hist: [], done: false }, ctx.load() || {});
  const save = () => ctx.save(st);

  const rulesUl = $('ul', { class: 'rw-rules', 'aria-label': 'Rules in priority order' });
  P.rules.forEach((r, i) => rulesUl.append($('li', {}, $('b', { text: `rule ${i + 1}` }), $('span', { text: `${r.from} → ${r.to || 'ε (deleted)'}` }))));
  box.append($('h3', { text: 'Rules (first that fits wins)' }), rulesUl);
  box.append($('h3', { text: 'Target output' }), $('div', { class: 'rw-word rw-target', 'aria-label': 'Target ' + P.target.split('').join(' '), text: P.target }));
  box.append($('p', { class: 'g-note', text: `Letters: ${P.alphabet.split('').join(', ')}. A run stops after ${P.stepCap} rewrites or if the word passes ${P.lenCap} letters.` }));

  const inp = $('input', { class: 'rw-in', 'aria-label': 'Your input string', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: String(P.maxInput), inputmode: 'text' });
  inp.value = st.input;
  const keys = $('div', { class: 'g-row', role: 'group', 'aria-label': 'Letter keys' });
  const setInput = v => { st.input = v.toUpperCase().split('').filter(c => P.alphabet.includes(c)).join('').slice(0, P.maxInput); inp.value = st.input; lenNote.textContent = `Length ${st.input.length}`; save(); };
  for (const ch of P.alphabet) { const b = $('button', { class: 'g-btn rw-key', type: 'button', 'aria-label': 'Add letter ' + ch, text: ch }); b.addEventListener('click', () => setInput(st.input + ch)); keys.append(b); }
  const back = $('button', { class: 'g-btn', type: 'button', 'aria-label': 'Delete last letter', text: '⌫' }); back.addEventListener('click', () => setInput(st.input.slice(0, -1)));
  const clr = $('button', { class: 'g-btn', type: 'button', 'aria-label': 'Clear input', text: 'Clear' }); clr.addEventListener('click', () => setInput(''));
  keys.append(back, clr);
  const lenNote = $('span', { class: 'g-note', 'aria-live': 'polite' });
  inp.addEventListener('input', () => setInput(inp.value));
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doRun(); } });
  box.append($('h3', { text: 'Your input' }), inp, keys);

  const runBtn = $('button', { class: 'g-btn primary', type: 'button', text: 'Run machine' });
  const subBtn = $('button', { class: 'g-btn', type: 'button', text: 'Submit…' });
  box.append($('div', { class: 'g-row' }, runBtn, subBtn, lenNote));
  const out = $('div', { 'aria-live': 'polite' }); box.append(out);
  const histH = $('h3', { text: 'Trial runs' }); const hist = $('ul', { class: 'rw-hist' }); box.append(histH, hist);

  function drawHist() {
    hist.replaceChildren(); histH.hidden = !st.hist.length;
    st.hist.slice().reverse().forEach(h => hist.append($('li', { text: `${h.hit ? '✓' : '✗'} ${h.input} → ${h.out}` })));
  }
  function doRun() {
    if (!st.input) { out.replaceChildren($('p', { class: 'g-note', text: 'Type an input first.' })); return; }
    const { r, ol } = traceList(P.rules, st.input);
    const hit = r.ok && r.out === P.target;
    st.runs++; st.hist.push({ input: st.input, out: r.ok ? (r.out || '(empty)') : 'halted', hit }); st.hist = st.hist.slice(-30); save();
    const msg = r.ok ? (hit ? `✓ Match! Output equals the target with an input of length ${st.input.length}.` : `✗ Output ${r.out || '(empty)'} is not the target.`) : `✗ The machine halted (${r.reason}) with no output.`;
    out.replaceChildren($('p', { class: hit ? 'rw-hit' : '', text: msg }), ol);
    drawHist();
  }
  runBtn.addEventListener('click', doRun);
  const confirmRow = $('div', { class: 'g-row', hidden: '' });
  const confirmMsg = $('p', { class: 'g-note', 'aria-live': 'polite' });
  const yesBtn = $('button', { class: 'g-btn primary', type: 'button', text: 'Confirm submit (one ranked attempt)' });
  const noBtn = $('button', { class: 'g-btn', type: 'button', text: 'Cancel' });
  confirmRow.append(yesBtn, noBtn); subBtn.parentNode.after(confirmMsg, confirmRow);
  const hideConfirm = () => { confirmRow.hidden = true; confirmMsg.textContent = ''; };
  subBtn.addEventListener('click', () => {
    if (!st.input) { out.replaceChildren($('p', { class: 'g-note', text: 'Type an input first.' })); return; }
    const r = run(P.rules, st.input);
    const hit = r.ok && r.out === P.target;
    confirmMsg.textContent = `Submit ${st.input} (length ${st.input.length})?` + (hit ? '' : ' Warning: it does NOT produce the target, so it scores 0.');
    confirmRow.hidden = false; yesBtn.focus();
  });
  noBtn.addEventListener('click', () => { hideConfirm(); subBtn.focus(); });
  yesBtn.addEventListener('click', async () => {
    hideConfirm(); subBtn.disabled = true; runBtn.disabled = true;
    try { await ctx.submit({ input: st.input, runs: st.runs }); st.done = true; save(); }
    catch { subBtn.disabled = false; runBtn.disabled = false; }
  });
  ctx.onResult = res => {
    if (!res || !res.reveal || !res.reveal.solution) return;
    const { ol } = traceList(P.rules, res.reveal.solution);
    out.append($('h3', { text: `A shortest input: ${res.reveal.solution}` }), ol);
  };
  setInput(st.input); drawHist();
  if (st.done) { subBtn.disabled = true; runBtn.disabled = true; }
}
