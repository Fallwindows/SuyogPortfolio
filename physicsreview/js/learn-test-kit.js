// Shared engine for the end-of-unit "Test yourself" lessons (1.16, and the circuits, magnetism and
// thermodynamics equivalents). Two modes: "No calculator" (conceptual and proportional reasoning,
// multiple choice) and "Calculation" (randomized numbers, typed answers, worked solutions).
// Banks live in learn-*-test.js; each calls PRTest.lesson({...}) and pushes the result onto window.LESSONS.
//
// NOCALC item: { kind: 'Conceptual'|'Proportional', topic, lesson (lesson id), q, opts: [4 strings], ans, why, fig? (inline <svg>) }
// CALC generator: (rng) => { topic, lesson, q, unit, ans (number, nonzero), sol (HTML), signed? (sign must match) }
window.PRTest = (function () {
  'use strict';
  // ---------- small helpers ----------
  // Plain-HTML number: 3.6×10<sup>−3</sup>, 3 significant figures.
  function num(x, n = 3) {
    if (x === 0) return '0';
    const ax = Math.abs(x);
    const m = (s) => String(s).replace('-', '−');
    if (ax >= 0.01 && ax < 1e4) return m(Number(x.toPrecision(n)));
    let e = Math.floor(Math.log10(ax));
    let mant = Number((x / Math.pow(10, e)).toPrecision(n));
    if (Math.abs(mant) >= 10) { mant = Number((mant / 10).toPrecision(n)); e++; }
    return `${m(mant)}×10<sup>${m(e)}</sup>`;
  }
  // Parse a typed answer: 3.6e-3, 3.6x10^-3, 3.6×10^-3, 3.6*10^-3, 3.6 x 10-3, −2.5, 1,200
  function parse(s) {
    if (s == null) return NaN;
    let t = String(s).trim().replace(/[−–—]/g, '-').replace(/,/g, '').replace(/\s+/g, '');
    t = t.replace(/[a-df-wyzA-DF-WYZΩμ°/²³]+$/i, ''); // drop trailing units
    let m = t.match(/^([+-]?\d*\.?\d+)(?:[x×*·]10\^?\(?([+-]?\d+)\)?)$/i);
    if (m) return parseFloat(m[1]) * Math.pow(10, +m[2]);
    m = t.match(/^[+-]?(\d*\.?\d+)(e[+-]?\d+)?$/i);
    return m ? parseFloat(t) : NaN;
  }
  const close = (a, b, tol = 0.03) => isFinite(a) && (b === 0 ? Math.abs(a) < 1e-9 : Math.abs(a - b) <= tol * Math.abs(b));

  // ---------- SVG figure helpers (theme-aware via CSS vars) ----------
  const svg = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" style="max-width:100%;height:auto;background:var(--surface-2);border-radius:10px">${body}</svg>`;
  const lbl = (x, y, s, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'middle'}" font-size="${o.size || 13}" font-weight="${o.w || 600}" style="fill:${o.c || 'var(--text)'};font-family:Inter,system-ui,sans-serif">${s}</text>`;
  function chg(x, y, sign, label, r = 15) {
    const c = sign > 0 ? 'var(--pos)' : sign < 0 ? 'var(--neg)' : 'var(--muted)';
    return `<circle cx="${x}" cy="${y}" r="${r}" style="fill:${c}"/>` + lbl(x, y + 5, sign > 0 ? '+' : sign < 0 ? '−' : '0', { c: '#fff', size: 16, w: 700 }) + (label ? lbl(x, y + r + 16, label, { size: 12 }) : '');
  }
  const line = (x1, y1, x2, y2, o = {}) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke:${o.c || 'var(--text)'};stroke-width:${o.w || 2}${o.dash ? ';stroke-dasharray:5 4' : ''}"/>`;
  function arr(x1, y1, x2, y2, c = 'var(--text)') {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 8;
    return line(x1, y1, x2 - Math.cos(a) * 4, y2 - Math.sin(a) * 4, { c }) +
      `<polygon points="${x2},${y2} ${x2 - h * Math.cos(a - 0.4)},${y2 - h * Math.sin(a - 0.4)} ${x2 - h * Math.cos(a + 0.4)},${y2 - h * Math.sin(a + 0.4)}" style="fill:${c}"/>`;
  }
  const dot = (x, y, s) => `<circle cx="${x}" cy="${y}" r="4" style="fill:var(--text)"/>` + lbl(x, y - 9, s, { size: 13 });

  // ---------- test session ----------
  function load(store) { try { return JSON.parse(localStorage.getItem(PR.key(store)) || '{}') || {}; } catch (e) { return {}; } }
  function save(store, s) { try { localStorage.setItem(PR.key(store), JSON.stringify(s)); } catch (e) {} }
  function shuffle(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function buildSet(NOCALC, CALC, mode, n, rng) {
    if (mode === 'nocalc') {
      return shuffle(NOCALC, rng).slice(0, n).map((it) => {
        const order = shuffle(it.opts.map((_, i) => i), rng);
        return Object.assign({}, it, { opts: order.map((i) => it.opts[i]), ans: order.indexOf(it.ans) });
      });
    }
    const gens = shuffle(CALC, rng);
    return Array.from({ length: Math.min(n, gens.length) }, (_, i) => Object.assign({ kind: 'Calculation' }, gens[i](rng)));
  }

  // o: { unit, order, id, title, scope (HTML: "everything from charge to capacitors"), store, help (HTML constants line), NOCALC, CALC }
  function lesson(o) {
    const { NOCALC, CALC } = o;
    const buildSet2 = (mode, n, rng) => buildSet(NOCALC, CALC, mode, n, rng);
    return {
    unit: o.unit, order: o.order, id: o.id, title: o.title,
    render(el) {
      const st = { mode: 'nocalc', n: 10, set: [], done: false };
      el.innerHTML = `
<p class="lead">An AP-style check on ${o.scope}. Pick a mode: <b>No calculator</b> is conceptual and proportional reasoning (multiple choice, like the AP multiple-choice section). <b>Calculation</b> gives you randomized numbers to work out and type in, like the AP free-response section. Every answer comes with an explanation or a worked solution.</p>
<div class="et-bar">
  <div class="et-modes" role="tablist">
    <button type="button" class="et-mode" data-mode="nocalc" role="tab">No calculator<small>Conceptual &amp; proportional reasoning</small></button>
    <button type="button" class="et-mode" data-mode="calc" role="tab">Calculation<small>Numbers in, numbers out</small></button>
  </div>
  <label class="et-len">Questions <select data-k="n"><option value="10">10</option><option value="15">15</option><option value="20">20</option></select></label>
</div>
<p class="muted et-best" data-k="best"></p>
<div class="et-help muted" data-k="help"></div>
<ol class="et-list" data-k="list"></ol>
<div class="et-foot"><button class="btn primary" type="button" data-k="submit">Check my answers</button><button class="btn" type="button" data-k="new">New set of questions</button></div>
<div data-k="result"></div>`;
      const q = (k) => el.querySelector(`[data-k="${k}"]`);
      const list = q('list');

      function bestText() {
        const b = load(o.store)[st.mode];
        q('best').innerHTML = b ? `Best in this mode: <b>${b.best}%</b> · ${b.tries} ${b.tries === 1 ? 'attempt' : 'attempts'}` : 'No attempts in this mode yet.';
      }
      function newSet() {
        const rng = PR.rng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
        st.set = buildSet2(st.mode, st.n, rng); st.done = false;
        el.querySelectorAll('.et-mode').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === st.mode)));
        q('n').querySelectorAll('option').forEach((o) => { o.disabled = st.mode === 'calc' && +o.value > CALC.length; });
        q('help').innerHTML = st.mode === 'calc'
          ? (o.help ? o.help + ' ' : '') + 'Type numbers like <span class="mono">3.6e-3</span> or <span class="mono">3.6x10^-3</span>. Answers within 3% count. Include a minus sign when the question asks for the sign.'
          : 'Reason it out without a calculator: compare, rank, and use how quantities scale (double r, quarter F). Answer them all, then check.';
        list.innerHTML = st.set.map((it, i) => `<li class="et-q" data-i="${i}">
          <div class="et-tag"><span class="pill ${it.kind === 'Proportional' ? 'u1' : 'u2'}">${it.kind}</span> <span class="muted">${it.topic}</span></div>
          <div class="et-stem">${it.q}</div>${it.fig ? `<div class="et-fig">${it.fig}</div>` : ''}
          ${st.mode === 'nocalc'
            ? `<div class="et-opts">${it.opts.map((o, k) => `<label><input type="radio" name="et-${o.id}-${i}" value="${k}"><span class="et-key">${'ABCD'[k]}</span><span>${o}</span></label>`).join('')}</div>`
            : `<label class="et-num">Answer <input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="e.g. 4.5e-2"> <span class="muted">${it.unit}</span></label>`}
          <div class="et-why" hidden></div></li>`).join('');
        q('result').innerHTML = '';
        q('submit').disabled = false;
        bestText();
        PR.math(list);
      }
      function check() {
        if (st.done) return;
        let right = 0, blank = 0;
        const byTopic = {};
        st.set.forEach((it, i) => {
          const li = list.querySelector(`[data-i="${i}"]`);
          let ok = false, given = '';
          if (st.mode === 'nocalc') {
            const pick = li.querySelector('input:checked');
            if (!pick) blank++;
            ok = !!pick && +pick.value === it.ans;
            li.querySelectorAll('.et-opts label').forEach((lab, k) => { lab.classList.toggle('right', k === it.ans); lab.classList.toggle('wrong', !!pick && k === +pick.value && !ok); });
            li.querySelectorAll('input').forEach((x) => { x.disabled = true; });
          } else {
            const inp = li.querySelector('input');
            given = inp.value; if (!given.trim()) blank++;
            const v = parse(given);
            ok = it.signed ? close(v, it.ans) : close(Math.abs(v), Math.abs(it.ans));
            inp.disabled = true; inp.classList.add(ok ? 'right' : 'wrong');
          }
          if (ok) right++;
          const t = byTopic[it.topic] || (byTopic[it.topic] = { right: 0, of: 0, lesson: it.lesson });
          t.of++; if (ok) t.right++;
          li.classList.add(ok ? 'ok' : 'bad');
          const why = li.querySelector('.et-why');
          why.hidden = false;
          why.innerHTML = st.mode === 'nocalc'
            ? `<b>${ok ? 'Correct.' : 'Answer: ' + 'ABCD'[it.ans] + '.'}</b> ${it.why}`
            : `<b>${ok ? 'Correct.' : given.trim() ? 'Not quite.' : 'Not answered.'}</b> ${it.sol}`;
        });
        st.done = true;
        q('submit').disabled = true;
        const pct = Math.round((100 * right) / st.set.length);
        const s = load(o.store); const b = s[st.mode] || { best: 0, tries: 0 };
        b.tries++; b.best = Math.max(b.best, pct); s[st.mode] = b; save(o.store, s);
        const weak = Object.entries(byTopic).filter(([, t]) => t.right < t.of);
        const ap = pct >= 85 ? 'That is a 5-level result on this material.' : pct >= 70 ? 'That is solid, roughly 4-level work. Tighten up the topics below.' : pct >= 50 ? 'You have the basics. Go back over the topics below, then take a new set.' : 'Review the topics below, then try a new set: the questions change each time.';
        q('result').innerHTML = `<div class="et-score ${pct >= 70 ? 'good' : 'bad'}">
          <div class="et-pct">${right}/${st.set.length}<small>${pct}%</small></div>
          <div><b>${ap}</b>${blank ? `<div class="muted">${blank} left blank.</div>` : ''}
          <div class="et-topics">${Object.entries(byTopic).map(([name, t]) => `<span class="et-topic ${t.right === t.of ? 'ok' : 'bad'}">${name} ${t.right}/${t.of}</span>`).join('')}</div>
          ${weak.length ? `<div class="et-review">Review: ${weak.map(([name, t]) => `<a href="#${t.lesson}">${name}</a>`).join(' · ')}</div>` : ''}</div></div>`;
        bestText();
        PR.math(list);
        q('result').scrollIntoView({ block: 'nearest' });
      }

      el.querySelectorAll('.et-mode').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode; if (st.mode === 'calc' && st.n > CALC.length) { st.n = 15; q('n').value = '15'; } newSet(); }));
      q('n').addEventListener('change', () => { st.n = +q('n').value; newSet(); });
      q('submit').addEventListener('click', check);
      q('new').addEventListener('click', () => { newSet(); list.scrollIntoView({ block: 'start' }); });
      newSet();
    },
  };
  }

  return { num, parse, close, svg, lbl, chg, line, arr, dot, shuffle, buildSet, lesson };
})();
