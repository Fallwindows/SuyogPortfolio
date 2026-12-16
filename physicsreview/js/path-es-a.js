// Mastery path · Electric force, field and potential (concepts 1–7): concept content. See path-engine.js for the contract.
(function () {
  'use strict';
  const C = window.PR_PATH_CONCEPTS;
  const { col, clamp, rgba, eq, call, check, arrow, text, tag, roundRect, stage, loop, drag, sci } = window.PRKit;
  const q$ = (host) => (k) => host.querySelector(`[data-k="${k}"]`);
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const K = 9.0e9;
  const QE = 1.6e-19;

  // ---------- shared canvas helpers ----------
  function chargeDot(ctx, x, y, q, r = 12, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = q > 0 ? col('--pos') : q < 0 ? col('--neg') : col('--muted');
    ctx.fill();
    if (q !== 0 && r >= 4) {
      ctx.strokeStyle = col('--surface');
      ctx.lineWidth = Math.max(1.4, r * 0.2); ctx.lineCap = 'round';
      const a = r * 0.5;
      ctx.beginPath(); ctx.moveTo(x - a, y); ctx.lineTo(x + a, y);
      if (q > 0) { ctx.moveTo(x, y - a); ctx.lineTo(x, y + a); }
      ctx.stroke();
    }
    ctx.restore();
  }
  // small "+" or "−" mark (for protons / electrons inside objects)
  function mark(ctx, x, y, sgn, r = 5, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha;
    if (sgn < 0) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = col('--neg'); ctx.fill();
      ctx.strokeStyle = col('--surface'); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x + r * 0.55, y); ctx.stroke();
    } else {
      ctx.strokeStyle = col('--pos'); ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
    }
    ctx.restore();
  }
  const sgnStr = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
  const sunflower = (n, rad, phase = 0) => {
    const pts = [];
    for (let i = 0; i < n; i++) { const r = rad * Math.sqrt((i + 0.5) / n), a = i * 2.39996 + phase; pts.push([r * Math.cos(a), r * Math.sin(a)]); }
    return pts;
  };

  // Relative field (k and units left out): sum of q r̂ / r².
  function fieldRel(ch, x, y) {
    let ex = 0, ey = 0;
    for (const c of ch) {
      const dx = x - c.x, dy = y - c.y;
      let r2 = dx * dx + dy * dy; if (r2 < 1e-12) r2 = 1e-12;
      const f = c.q / (r2 * Math.sqrt(r2));
      ex += f * dx; ey += f * dy;
    }
    return [ex, ey];
  }
  // Field lines: traced forward from + charges and backward from − charges (lines from − that
  // end on a + charge are dropped, since the + side already drew them). Line count ∝ |q|.
  function traceLines(ch, o) {
    const out = [];
    const { W, H, lpc, ds, r0, stop } = o, max = o.max || 1500, m = 0.15 * W;
    for (const c of ch) {
      if (!c.q) continue;
      const dir = c.q > 0 ? 1 : -1;
      const n = Math.max(2, Math.round(lpc * Math.abs(c.q)));
      for (let k = 0; k < n; k++) {
        const a = ((k + 0.5) / n) * Math.PI * 2;
        let x = c.x + r0 * Math.cos(a), y = c.y + r0 * Math.sin(a);
        const pts = [x, y];
        let endOpp = false, done = false;
        for (let s = 0; s < max && !done; s++) {
          let e = fieldRel(ch, x, y), mm = Math.hypot(e[0], e[1]);
          if (!mm) break;
          const mx = x + (dir * e[0] / mm) * ds / 2, my = y + (dir * e[1] / mm) * ds / 2;
          e = fieldRel(ch, mx, my); mm = Math.hypot(e[0], e[1]);
          if (!mm) break;
          x += (dir * e[0] / mm) * ds; y += (dir * e[1] / mm) * ds;
          pts.push(x, y);
          if (x < -m || x > W + m || y < -m || y > H + m) break;
          for (const d of ch) {
            if (d !== c && d.q && (x - d.x) * (x - d.x) + (y - d.y) * (y - d.y) < stop * stop) { endOpp = Math.sign(d.q) !== Math.sign(c.q); done = true; break; }
          }
        }
        if (dir < 0 && endOpp) continue;
        out.push({ pts, dir });
      }
    }
    return out;
  }

  // ---------- SVG helpers for quiz figures ----------
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  const SV = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Inter, system-ui, sans-serif" font-size="13">${body}</svg>`;
  const sT = (x, y, s, o = {}) => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${o.a || 'middle'}" style="fill:${o.c || 'var(--text)'}" font-size="${o.fs || 13}" font-weight="${o.fw || 500}">${s}</text>`;
  function sQ(x, y, s, r = 13, lab = '', labDy) {
    const f = s > 0 ? 'var(--pos)' : s < 0 ? 'var(--neg)' : 'var(--muted)';
    const a = r * 0.5;
    const sign = s === 0 ? '' : `<path d="M${f1(x - a)} ${f1(y)}H${f1(x + a)}${s > 0 ? `M${f1(x)} ${f1(y - a)}V${f1(y + a)}` : ''}" style="stroke:var(--surface)" stroke-width="2.2" stroke-linecap="round"/>`;
    return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" style="fill:${f}"/>${sign}${lab ? sT(x, y + (labDy != null ? labDy : r + 15), lab, { fw: 600 }) : ''}`;
  }
  function sA(x1, y1, x2, y2, c = 'var(--accent)', w = 2.5, h = 9) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const bx = x2 - ux * h, by = y2 - uy * h;
    return `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(bx + ux * 1)}" y2="${f1(by + uy * 1)}" style="stroke:${c}" stroke-width="${w}" stroke-linecap="round"/>` +
      `<polygon points="${f1(x2)},${f1(y2)} ${f1(bx - uy * h * 0.5)},${f1(by + ux * h * 0.5)} ${f1(bx + uy * h * 0.5)},${f1(by - ux * h * 0.5)}" style="fill:${c}"/>`;
  }
  const sLine = (x1, y1, x2, y2, c = 'var(--muted)', w = 1.5, dash) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" style="stroke:${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  // Field-line figure computed once from real charges (coordinates in px). show: 'sign' or 'hide' (gray, labeled).
  function linesFig(w, h, ch, lpc, labels, hideSign) {
    const lines = traceLines(ch, { W: w, H: h, lpc, ds: 2, r0: 9, stop: 9, max: 900 });
    let body = '';
    for (const L of lines) {
      const p = L.pts;
      let d = `M${f1(p[0])} ${f1(p[1])}`;
      for (let i = 2; i < p.length; i += 4) d += `L${f1(p[i])} ${f1(p[i + 1])}`;
      body += `<path d="${d}" style="fill:none;stroke:var(--muted)" stroke-width="1.3"/>`;
      const n = p.length / 2, j = Math.min(Math.floor(n / 2), 22);
      if (j + 2 < n) {
        let x1 = p[2 * j], y1 = p[2 * j + 1], x2 = p[2 * j + 4], y2 = p[2 * j + 5];
        if (L.dir < 0) { [x1, x2] = [x2, x1]; [y1, y2] = [y2, y1]; }
        const dx = x2 - x1, dy = y2 - y1, m = Math.hypot(dx, dy) || 1, ux = dx / m, uy = dy / m, hh = 6;
        if (x1 > 4 && x1 < w - 4 && y1 > 4 && y1 < h - 4) body += `<polygon points="${f1(x2)},${f1(y2)} ${f1(x2 - ux * hh - uy * hh * 0.5)},${f1(y2 - uy * hh + ux * hh * 0.5)} ${f1(x2 - ux * hh + uy * hh * 0.5)},${f1(y2 - uy * hh - ux * hh * 0.5)}" style="fill:var(--text)"/>`;
      }
    }
    ch.forEach((c, i) => { body += sQ(c.x, c.y, hideSign ? 0 : Math.sign(c.q), 10); if (labels && labels[i]) body += sT(c.x, c.y + 4.5, labels[i], { c: 'var(--surface)', fw: 700, fs: 12 }); });
    return SV(w, h, body);
  }

  // distinct options, correct first (ans 0)
  function uniq(list) { const out = []; for (const s of list) if (!out.includes(s)) out.push(s); return out.slice(0, 4); }
  // HTML number formatting for quiz text (self-contained: quiz items may run without window.PR)
  const sig = (x, n = 3) => Number(Number(x).toPrecision(n));
  function N(x, n = 2) {
    if (x === 0) return '0';
    const ax = Math.abs(x), neg = x < 0 ? '−' : '';
    if (ax >= 0.01 && ax < 1e4) return neg + sig(ax, n);
    let e = Math.floor(Math.log10(ax)), m = sig(ax / Math.pow(10, e), n);
    if (m >= 10) { m = sig(m / 10, n); e += 1; }
    return `${neg}${m}×10<sup>${String(e).replace('-', '−')}</sup>`;
  }

  // =====================================================================
  // 1. Electric charge: the rules
  // =====================================================================
  C['es-charge'] = {
    id: 'es-charge',
    title: 'Electric charge: the rules',
    big: 'Charge comes in <b>two kinds</b>: <b>like charges repel, opposite charges attract</b>. Charge is <b>conserved</b> (only moved, never created) and <b>quantized</b> in steps of \\(e = 1.6\\times10^{-19}\\) C. Objects get charged by <b>moving electrons</b>: extra electrons → negative, missing electrons → positive.',
    core: ['es-charge'],
    lesson: 'u1-charge',
    teach(el) {
      const H = 0.46;
      el.innerHTML = `
<p class="lead">Rub a balloon on your hair and it sticks to the wall. Everything in electricity starts from a handful of rules about the stuff that makes that happen: electric charge.</p>
<ul>
<li><b>Two kinds.</b> Protons carry positive charge and electrons carry negative charge of exactly the same size. Equal numbers of each: the object is <b>neutral</b>.</li>
<li><b>Like charges repel, opposite charges attract.</b> Always along the line joining them.</li>
<li><b>Quantized.</b> Every charge is a whole number of electron charges: \\(q = ne\\).</li>
<li><b>Conserved.</b> Charge is never created or destroyed. Charging an object just moves electrons: protons stay locked in their nuclei.</li>
</ul>
${eq('\\[ q = n e, \\qquad e = 1.6\\times10^{-19}\\ \\text{C} \\]', 'where \\(n\\) = the number of extra electrons (object negative) or missing electrons (object positive), a whole number. One coulomb is about \\(6.25\\times10^{18}\\) electrons\' worth of charge.')}
<div class="sim" data-sim="chg">
  <canvas></canvas>
  <div class="sim-controls">
    <span>Sphere A <button class="btn small" data-a="A+">add e⁻</button> <button class="btn small" data-a="A-">remove e⁻</button></span>
    <span>Sphere B <button class="btn small" data-a="B+">add e⁻</button> <button class="btn small" data-a="B-">remove e⁻</button></span>
    <button class="btn small" data-a="AB">Move e⁻ A → B</button>
    <button class="btn small" data-a="BA">Move e⁻ B → A</button>
    <button class="btn small" data-a="reset">Reset</button>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Each sphere has 6 protons (red +). Change the electrons (blue −) and watch the net charge and the force arrows. Drag a sphere to change the distance. Moving an electron from A to B never changes the total.</div>
</div>
<p>Notice: a sphere is positive only because it is <i>missing</i> electrons. And when you move electrons between A and B, one gets exactly as positive as the other gets negative.</p>
${call('mistake', 'Common mistake: "it became positive by gaining protons"', 'In ordinary charging, protons never move. An object becomes positive by <b>losing electrons</b> and negative by <b>gaining</b> them. Also, a charge like \\(2.4\\times10^{-19}\\) C is impossible: it is 1.5e, and charge comes only in whole multiples of e.')}
${call('ap', 'On the AP exam', 'Justify with conservation: "the rod gained exactly the electrons the fur lost, so the fur has equal and opposite charge." Expect to convert between charge and number of electrons with \\(n = q/e\\).')}
${check('A neutral object loses 3 electrons. Its net charge is…', ['−4.8×10⁻¹⁹ C', '+4.8×10⁻¹⁹ C', '+3 C', 'zero, because charge is conserved'], 1, 'Losing electrons leaves extra protons: \\(q = +3e = +3(1.6\\times10^{-19}) = +4.8\\times10^{-19}\\) C. Conservation means the 3 electrons\' charge went somewhere else, not that this object stays neutral.')}
`;
      const host = el.querySelector('[data-sim="chg"]');
      const cv = host.querySelector('canvas');
      const ro = host.querySelector('.sim-readout');
      const P = 6;
      const A = { x: 0.3, y: H / 2, e: 4, name: 'A' }, B = { x: 0.7, y: H / 2, e: 8, name: 'B' };
      let note = '';
      const net = (s) => P - s.e;
      const RR = (w) => Math.min(62, 0.09 * w);
      function drawSphere(ctx, s, w) {
        const x = s.x * w, y = s.y * w, R = RR(w), n = net(s);
        const c = n > 0 ? col('--pos') : n < 0 ? col('--neg') : col('--muted');
        ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2);
        ctx.fillStyle = rgba(c, 0.12); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke();
        for (let i = 0; i < P; i++) { const a = (i / P) * Math.PI * 2; mark(ctx, x + 0.38 * R * Math.cos(a), y + 0.38 * R * Math.sin(a), 1, R * 0.11); }
        for (let i = 0; i < s.e; i++) { const a = (i / s.e) * Math.PI * 2 + 0.3; mark(ctx, x + 0.76 * R * Math.cos(a), y + 0.76 * R * Math.sin(a), -1, R * 0.11); }
        text(ctx, `${s.name}: ${n === 0 ? '0 (neutral)' : sgnStr(n) + 'e'}`, x, y - R - 14, { weight: 700, color: c === col('--muted') ? col('--text') : c });
      }
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        const nA = net(A), nB = net(B);
        const dx = (B.x - A.x), dy = (B.y - A.y), r = Math.max(Math.hypot(dx, dy), 0.01), ux = dx / r, uy = dy / r;
        const R = RR(w);
        if (nA * nB !== 0) {
          const L = Math.min(0.2 * w, 18 * Math.log(1 + 2 * Math.abs(nA * nB) * (0.3 / r) * (0.3 / r)));
          const rep = nA * nB > 0 ? 1 : -1;
          const bx = B.x * w + ux * R * rep, by = B.y * w + uy * R * rep;
          const ax = A.x * w - ux * R * rep, ay = A.y * w - uy * R * rep;
          if (rep > 0) {
            arrow(ctx, bx, by, bx + ux * L, by + uy * L, col('--accent'), 3, 11);
            arrow(ctx, ax, ay, ax - ux * L, ay - uy * L, col('--accent'), 3, 11);
          } else {
            const bx0 = B.x * w - ux * (R + 4), by0 = B.y * w - uy * (R + 4), ax0 = A.x * w + ux * (R + 4), ay0 = A.y * w + uy * (R + 4);
            const Lm = Math.min(L, Math.max(4, (r * w - 2 * R - 12) / 2));
            arrow(ctx, bx0, by0, bx0 - ux * Lm, by0 - uy * Lm, col('--accent'), 3, 11);
            arrow(ctx, ax0, ay0, ax0 + ux * Lm, ay0 + uy * Lm, col('--accent'), 3, 11);
          }
        }
        drawSphere(ctx, A, w); drawSphere(ctx, B, w);
        const msg = nA === 0 || nB === 0 ? 'No force: a neutral sphere has no net charge' : nA * nB > 0 ? 'Like charges: they REPEL' : 'Opposite charges: they ATTRACT';
        text(ctx, msg, w / 2, h - 16, { weight: 600, color: col('--muted') });
        const tot = nA + nB;
        ro.innerHTML = `<span>A = <b>${sgnStr(nA)}e = ${nA ? (nA > 0 ? '+' : '') + sci(nA * QE, 2) : '0'} C</b></span><span>B = <b>${sgnStr(nB)}e = ${nB ? (nB > 0 ? '+' : '') + sci(nB * QE, 2) : '0'} C</b></span><span>Total = <b>${sgnStr(tot)}e</b></span>${note ? `<span>${note}</span>` : ''}`;
      }
      const st = stage(cv, H, draw);
      st.draw();
      host.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
        const a = b.dataset.a;
        const lim = (s) => s.e >= 1 && s.e <= 11;
        if (a === 'reset') { A.e = 4; B.e = 8; A.x = 0.3; B.x = 0.7; A.y = B.y = H / 2; note = ''; }
        else if (a === 'AB' || a === 'BA') {
          const [f, t] = a === 'AB' ? [A, B] : [B, A];
          if (f.e > 1 && t.e < 11) { f.e--; t.e++; note = 'Electron moved inside the system: total unchanged'; }
        } else {
          const s = a[0] === 'A' ? A : B;
          s.e += a[1] === '+' ? 1 : -1;
          if (!lim(s)) s.e = clamp(s.e, 1, 11);
          note = `Electron ${a[1] === '+' ? 'brought in from' : 'sent to'} outside A and B: total changed`;
        }
        st.request();
      }));
      drag(cv, (x, y) => { for (const s of [B, A]) if (Math.hypot(s.x * st.w - x, s.y * st.w - y) < RR(st.w) + 6) return s; return null; },
        (s, x, y) => {
          const o = s === A ? B : A, w = st.w, minD = (2 * RR(w) + 10) / w;
          s.x = clamp(x / w, 0.08, 0.92); s.y = clamp(y / w, 0.11, H - 0.1);
          const d = Math.hypot(s.x - o.x, s.y - o.y);
          if (d < minD) { const k = minD / (d || 1e-6); s.x = o.x + (s.x - o.x) * k; s.y = o.y + (s.y - o.y) * k; }
          st.request();
        });
      return () => st.destroy();
    },
    quiz: [
      (rng) => {
        const n = rng.int(2, 9), k = rng.int(6, 12), N0 = n * Math.pow(10, k), v = N0 * QE;
        return {
          q: `A neutral object gains ${n}×10<sup>${k}</sup> electrons. What is its net charge?`,
          opts: uniq([`−${N(v)} C`, `+${N(v)} C`, `−${N(N0)} C`, `−${N(N0 / QE)} C`, `−${N(v * 10)} C`]),
          ans: 0,
          why: `Each electron carries −e, so \\(q = -ne = -(${n}\\times10^{${k}})(1.6\\times10^{-19}) = -${N(v)}\\) C. Gaining electrons makes an object negative; the number of electrons is not itself the charge in coulombs.`,
        };
      },
      (rng) => {
        const a = rng.pick([0.8, 1.6, 3.2, 4.8, 6.4, 8.0, 2.4]), n = (a * 1e-9) / QE;
        return {
          q: `A small sphere that started out neutral now has a charge of −${a} nC. What happened to it?`,
          opts: [`It gained ${N(n)} electrons`, `It lost ${N(n)} electrons`, `It gained ${N(n)} protons`, `It lost ${N(n)} protons`],
          ans: 0,
          why: `Negative means extra electrons. \\(n = |q|/e = (${a}\\times10^{-9})/(1.6\\times10^{-19}) = ${N(n)}\\). Protons do not move in ordinary charging.`,
        };
      },
      {
        q: 'Which of these could NOT be the net charge on an object?',
        opts: ['2.4×10⁻¹⁹ C', '3.2×10⁻¹⁹ C', '4.8×10⁻¹⁹ C', '−1.6×10⁻¹⁸ C'],
        ans: 0,
        why: 'Charge is quantized in whole multiples of e = 1.6×10⁻¹⁹ C. 2.4×10⁻¹⁹ C would be 1.5e, which is impossible. The others are 2e, 3e and −10e.',
      },
      {
        q: 'A balloon rubbed on hair ends up with charge −Q. Assuming no charge goes anywhere else, what is the charge on the hair?',
        opts: ['+Q, because the hair lost the electrons the balloon gained', '+Q, because protons moved from the balloon to the hair', 'Zero: only the balloon was charged', '−Q: both objects rubbed, so both get the same charge'],
        ans: 0,
        why: 'Charge is conserved: the system started neutral, so it must still total zero. The balloon gained electrons from the hair, leaving the hair +Q. Protons do not move.',
      },
      {
        q: 'Three small charged balls hang from threads. Ball A is positive. Based on the picture, what is the sign of ball C?',
        fig: SV(360, 150, (() => {
          let s = '';
          s += sLine(20, 10, 160, 10, 'var(--muted)', 2) + sLine(200, 10, 340, 10, 'var(--muted)', 2);
          s += sLine(80, 10, 50, 100, 'var(--text)', 1.2) + sLine(100, 10, 130, 100, 'var(--text)', 1.2);
          s += sQ(50, 100, 1, 12) + sT(50, 132, 'A (+)', { fw: 600 }) + sQ(130, 100, 0, 12) + sT(130, 132, 'B', { fw: 600 });
          s += sT(90, 75, 'pushed apart', { fs: 11, c: 'var(--muted)' });
          s += sLine(250, 10, 262, 100, 'var(--text)', 1.2) + sLine(290, 10, 278, 100, 'var(--text)', 1.2);
          s += sQ(258, 100, 0, 12) + sT(250, 132, 'B', { fw: 600 }) + sQ(282, 100, 0, 12) + sT(292, 132, 'C', { fw: 600 });
          s += sT(270, 60, 'pulled together', { fs: 11, c: 'var(--muted)' });
          return s;
        })()),
        opts: ['Negative', 'Positive', 'Neutral', 'Cannot be determined even though all three are charged'],
        ans: 0,
        why: 'A and B repel, so B has the same sign as A: positive. B and C attract, so C is opposite to B: negative. (The question says all three are charged.)',
      },
      {
        q: 'An isolated system of objects has a total charge of +5 μC. The objects rub together and many electrons move between them. Afterwards the total charge of the system is…',
        opts: ['+5 μC', 'Zero', 'More negative than +5 μC, since electrons moved', 'It depends on how many electrons moved'],
        ans: 0,
        why: 'Charge is conserved. Electrons moving between objects inside the system only rearrange the charge; the total stays +5 μC.',
      },
      {
        q: 'Why is it electrons, and not protons, that move when objects are charged by rubbing?',
        opts: ['Protons are bound inside nuclei, while outer electrons can be pulled off atoms', 'Protons have no charge until they move', 'Electrons are positive, so they are attracted to the other object', 'Protons are too small to move'],
        ans: 0,
        why: 'Protons are held in the nucleus by the strong nuclear force. Outer electrons are loosely held and can be transferred by contact.',
      },
      {
        q: 'Each diagram shows two charges and the forces on them. Which diagram is physically correct?',
        fig: SV(380, 170, (() => {
          let s = '';
          const row = (y0, x0, a, b, kind, lab) => {
            let t = sT(x0 - 18, y0 + 5, lab, { fw: 700 });
            const xa = x0 + 30, xb = x0 + 110;
            t += sQ(xa, y0, a, 11) + sQ(xb, y0, b, 11);
            if (kind === 'in') t += sA(xa + 14, y0, xa + 40, y0) + sA(xb - 14, y0, xb - 40, y0);
            if (kind === 'out') t += sA(xa - 14, y0, xa - 40, y0, 'var(--accent)') + sA(xb + 14, y0, xb + 40, y0);
            if (kind === 'same') t += sA(xa + 14, y0, xa + 40, y0) + sA(xb + 14, y0, xb + 40, y0);
            return t;
          };
          s += row(40, 30, 1, 1, 'in', 'A');
          s += row(40, 220, 1, -1, 'out', 'B');
          s += row(125, 30, -1, -1, 'out', 'C');
          s += row(125, 220, 1, -1, 'same', 'D');
          return s;
        })()),
        opts: ['C', 'A', 'B', 'D'],
        ans: 0,
        why: 'Two negatives repel, so the arrows point away from each other (C). A shows like charges attracting, B shows opposites repelling, and D has the forces in the same direction, which breaks Newton\'s third law.',
      },
      {
        q: 'A metal sphere has a net charge of +8e. Which change would make it neutral?',
        opts: ['Add 8 electrons', 'Remove 8 protons', 'Remove 8 electrons', 'Add 8 protons'],
        ans: 0,
        why: '+8e means 8 electrons are missing. Adding 8 electrons cancels it. Removing protons is not how charging works, and removing electrons would make it +16e.',
      },
      (rng) => {
        const p = rng.int(5, 12); let d = rng.int(-3, 3); if (!d) d = 2;
        const el = p + d, n = p - el;
        const f = (m) => `${m > 0 ? '+' : m < 0 ? '−' : ''}${m ? N(Math.abs(m) * QE) : '0'} C`;
        return {
          q: `An ion has ${p} protons and ${el} electrons. What is its net charge?`,
          opts: uniq([f(n), f(-n), f(p + el), f(p), `${n > 0 ? '+' : '−'}${Math.abs(n)} C`]),
          ans: 0,
          why: `Net charge = (protons − electrons) × e = (${p} − ${el})e = ${sgnStr(n)}e = ${f(n)}. ${n < 0 ? 'More electrons than protons: negative.' : 'Fewer electrons than protons: positive.'}`,
        };
      },
    ],
  };

  // =====================================================================
  // 2. Conductors and insulators
  // =====================================================================
  C['es-conductors'] = {
    id: 'es-conductors',
    title: 'Conductors and insulators',
    builds: 'Charging means moving electrons onto or off an object. The next question is what those electrons do once they are there: roam freely through the material, or stay put.',
    big: 'In a <b>conductor</b> (metals) some electrons are <b>free</b> to move through the whole object, so extra charge <b>spreads out</b> over its surface. In an <b>insulator</b> (plastic, glass, rubber) every electron is <b>bound</b> to its atom, so extra charge <b>stays where it was put</b>.',
    core: ['es-cond'],
    lesson: 'u1-conductors',
    teach(el) {
      const H = 0.46;
      el.innerHTML = `
<p class="lead">Touch a charged rod to one end of a metal bar and the whole bar is charged almost instantly. Do the same to a plastic bar and only the spot you touched is charged. The difference is whether electrons can move.</p>
<p>In a metal, each atom gives up one or two outer electrons to a shared "sea" of <b>free electrons</b> that drift anywhere in the metal. In an insulator, every electron is tied to its own atom or molecule; it can shift a little, but it cannot travel.</p>
<p>Put extra electrons on a conductor and they repel each other, so they spread out until they are as far apart as possible: over the <b>outer surface</b>. On an insulator they stay where you put them.</p>
<div class="sim" data-sim="cond">
  <canvas></canvas>
  <div class="sim-controls">
    <button class="btn small primary" data-k="add">Touch left ends with a − rod</button>
    <button class="btn small" data-k="reset">Reset</button>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Only the extra electrons are drawn. On the metal rod they repel each other and spread to both ends; on the plastic rod they cannot move away from where they landed.</div>
</div>
<p><b>Grounding.</b> The Earth is a huge conductor. Connect a charged conductor to it with a wire and electrons flow on or off until the conductor is (essentially) neutral. Your body conducts too, which is why you cannot charge a metal rod by rubbing it while holding it.</p>
${call('mistake', 'Common mistake: "insulators can\'t be charged"', 'Insulators charge easily (rub a balloon). What they cannot do is <b>spread</b> the charge around or pass it on. Conductors can be charged too, but only if they are isolated (on an insulating stand) so the charge does not leak away through you.')}
${call('ap', 'On the AP exam', 'When two identical conductors touch, they share the total charge equally: \\(q_{each} = (q_A + q_B)/2\\). Justify with conservation of charge plus symmetry.')}
${check('Identical metal spheres with +6 μC and −2 μC touch and are pulled apart. Each now has…', ['+4 μC', '+2 μC', '+8 μC', '0'], 1, 'Total = +6 + (−2) = +4 μC, shared equally between identical spheres: +2 μC each.')}
`;
      const host = el.querySelector('[data-sim="cond"]');
      const cv = host.querySelector('canvas');
      const ro = host.querySelector('.sim-readout');
      const k$ = q$(host);
      const X0 = 0.16, X1 = 0.9, TH = 0.06;
      const rods = [{ y: 0.15, name: 'Metal (conductor)', metal: true, e: [] }, { y: 0.34, name: 'Plastic (insulator)', metal: false, e: [] }];
      let seed = 7;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      let flash = 0;
      function relax(r, it) {
        const e = r.e;
        for (let n = 0; n < it; n++) {
          for (let i = 0; i < e.length; i++) {
            let F = 0;
            for (let j = 0; j < e.length; j++) if (i !== j) { const d = e[i].u - e[j].u; F += Math.sign(d || (i - j)) / (d * d + 0.0004); }
            e[i].u = clamp(e[i].u + clamp(F * 1.5e-5, -0.01, 0.01), 0.02, 0.98);
          }
        }
      }
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        for (const r of rods) {
          const y = r.y * w, x0 = X0 * w, x1 = X1 * w, t = TH * w;
          roundRect(ctx, x0, y - t / 2, x1 - x0, t, t / 2);
          ctx.fillStyle = r.metal ? rgba(col('--muted'), 0.35) : rgba(col('--warn'), 0.28); ctx.fill();
          ctx.strokeStyle = r.metal ? col('--muted') : col('--warn'); ctx.lineWidth = 1.5; ctx.stroke();
          text(ctx, r.name, x0, y - t / 2 - 12, { align: 'left', weight: 600 });
          for (const p of r.e) mark(ctx, x0 + p.u * (x1 - x0), y + p.v * t * 0.32, -1, Math.max(4, w * 0.0065));
          if (flash > 0) {
            ctx.save(); ctx.globalAlpha = Math.min(1, flash * 2);
            ctx.strokeStyle = col('--neg'); ctx.lineWidth = 9; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x0 - 0.1 * w, y - 0.08 * w); ctx.lineTo(x0 - 4, y - 2); ctx.stroke();
            ctx.restore();
          }
        }
        const frac = (r) => r.e.length ? Math.round((100 * r.e.filter((p) => p.u < 1 / 3).length) / r.e.length) : 0;
        const n = rods[0].e.length;
        ro.innerHTML = n ? `<span>Extra electrons on each rod: <b>${n}</b></span><span>Metal, share in the left third: <b>${frac(rods[0])}%</b></span><span>Plastic, share in the left third: <b>${frac(rods[1])}%</b></span>` : '<span>Both rods are neutral. Touch them with the charged rod.</span>';
      }
      const st = stage(cv, H, draw);
      let stop = () => {};
      if (!still()) stop = loop((dt) => { if (flash > 0) flash = Math.max(0, flash - dt); relax(rods[0], 3); st.draw(); });
      st.draw();
      k$('add').onclick = () => {
        if (rods[0].e.length >= 20) return;
        for (let i = 0; i < 4; i++) {
          const u = 0.02 + 0.06 * rnd(), v = rnd() * 2 - 1;
          rods[0].e.push({ u, v }); rods[1].e.push({ u, v: rnd() * 2 - 1 });
        }
        flash = 0.8;
        if (still()) { flash = 0; relax(rods[0], 800); }
        st.request();
      };
      k$('reset').onclick = () => { rods.forEach((r) => (r.e = [])); st.request(); };
      k$('add').onclick(); k$('add').onclick(); flash = 0;
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      {
        q: 'What makes a metal a good conductor?',
        opts: ['Some of its electrons are free to move through the whole material', 'It has more electrons than protons', 'Its protons are free to move', 'Its atoms have no electrons'],
        ans: 0,
        why: 'Metals share outer electrons in a "sea" of free electrons. Neutral metals have equal numbers of protons and electrons, and protons never roam.',
      },
      {
        q: 'Extra electrons are placed at one spot on a metal sphere and at one spot on a plastic sphere, both on insulating stands. A moment later…',
        opts: ['On the metal they spread over the surface; on the plastic they stay near the spot', 'On both spheres they spread over the surface', 'On both spheres they stay at the spot', 'On the plastic they spread; on the metal they stay put'],
        ans: 0,
        why: 'Free electrons in the metal repel each other and spread out over its outer surface. Electrons on an insulator are not free to move, so they stay where they were put.',
      },
      {
        q: 'Two rods were each touched at their left end by a negatively charged object. The pictures show where the extra charge is a little later. Which rod is the conductor?',
        fig: SV(360, 140, (() => {
          let s = '';
          [[45, 'X', [0.05, 0.12, 0.2, 0.32, 0.5, 0.68, 0.8, 0.88, 0.95]], [105, 'Y', [0.02, 0.04, 0.06, 0.08, 0.05, 0.03, 0.07, 0.09, 0.1]]].forEach(([y, lab, us], k) => {
            s += `<rect x="50" y="${y - 12}" width="290" height="24" rx="12" style="fill:var(--surface);stroke:var(--muted)" stroke-width="1.5"/>`;
            s += sT(25, y + 5, lab, { fw: 700, fs: 15 });
            us.forEach((u, i) => { s += sQ(60 + u * 270, y + (i % 2 ? 5 : -5), -1, 5); });
          });
          return s;
        })()),
        opts: ['X', 'Y', 'Both', 'Neither: conductors cannot hold extra charge'],
        ans: 0,
        why: 'On a conductor the extra electrons repel each other and spread along the whole rod (X). On the insulator (Y) they stay near the end that was touched.',
      },
      (rng) => {
        let a, b;
        do { a = 2 * rng.int(-6, 6); b = 2 * rng.int(-6, 6); } while (a + b === 0 || a === b || a === 0 || b === 0);
        const avg = (a + b) / 2, s = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} μC`;
        return {
          q: `Two identical metal spheres carry ${s(a)} and ${s(b)}. They are touched together, then separated. What is the charge on each?`,
          opts: uniq([s(avg), s(a + b), s((a - b) / 2), s(a), s(-avg), s(2 * (a + b)), s(avg + 1)]),
          ans: 0,
          why: `Electrons flow until the identical spheres share the total equally. Total = ${s(a)} + ${s(b)} = ${s(a + b)}, so each gets ${s(avg)}.`,
        };
      },
      (rng) => {
        const a = rng.pick([3.2, 6.4, 9.6, 1.6, 4.8, 8.0]), n = (a / 2) * 1e-9 / QE;
        return {
          q: `A metal sphere with charge −${a} nC touches an identical, neutral metal sphere, and they are separated. How many electrons moved onto the neutral sphere?`,
          opts: uniq([N(n), N(n * 2), N(n / 2), N((a / 2) * 1e-9), N(n * 10)]),
          ans: 0,
          why: `The total −${a} nC is shared equally, so each ends with −${sig(a / 2, 3)} nC. The neutral sphere gained \\(n = q/e = (${sig(a / 2, 3)}\\times10^{-9})/(1.6\\times10^{-19}) = ${N(n)}\\) electrons.`,
        };
      },
      {
        q: 'A student holds a copper rod in her bare hand and rubs it with wool. The rod does not become charged. The best explanation is…',
        opts: ['Charge flows through the rod and her body to the ground', 'Metals cannot gain or lose electrons', 'Rubbing only works on positive objects', 'Copper has no free electrons'],
        ans: 0,
        why: 'Copper and the human body are both conductors, so any charge moved onto the rod leaks away through her to the Earth. Hold it with an insulating handle and it can be charged.',
      },
      {
        q: 'A negatively charged metal sphere on an insulating stand is connected to the ground by a wire. What happens?',
        opts: ['Electrons flow from the sphere to the ground until it is neutral', 'Protons flow up from the ground until it is neutral', 'Nothing: the charge is trapped on the metal', 'Electrons flow from the ground onto the sphere'],
        ans: 0,
        why: 'The extra electrons repel each other and the Earth is a huge conductor, so they escape through the wire. Only electrons move; protons stay in nuclei.',
      },
      {
        q: 'A metal sphere on an insulating stand is given extra negative charge. Which picture shows where the charge is in equilibrium?',
        fig: SV(360, 140, (() => {
          let s = '';
          const ring = (cx, k) => {
            let t = `<circle cx="${cx}" cy="62" r="42" style="fill:var(--surface);stroke:var(--muted)" stroke-width="1.5"/>`;
            if (k === 0) for (let i = 0; i < 9; i++) { const a = -2.2 + (i % 3) * 0.25, r = 30 + Math.floor(i / 3) * 4; t += sQ(cx + r * Math.cos(a), 62 + r * Math.sin(a), -1, 5); }
            if (k === 1) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; t += sQ(cx + 37 * Math.cos(a), 62 + 37 * Math.sin(a), -1, 5); }
            if (k === 2) sunflower(10, 30).forEach(([x, y]) => { t += sQ(cx + x, 62 + y, -1, 5); });
            return t;
          };
          s += ring(65, 0) + ring(180, 1) + ring(295, 2);
          s += sT(65, 128, 'I', { fw: 700 }) + sT(180, 128, 'II', { fw: 700 }) + sT(295, 128, 'III', { fw: 700 });
          return s;
        })()),
        opts: ['II: spread evenly over the outer surface', 'I: bunched at one spot', 'III: spread through the whole volume', 'None: the charge leaves the metal'],
        ans: 0,
        why: 'Free electrons push each other as far apart as they can get, which is the outer surface, spread evenly on a sphere. Bunching (I) only happens on an insulator.',
      },
      {
        q: 'Which of these is the best electrical insulator?',
        opts: ['Glass', 'Copper', 'Salt water', 'The human body'],
        ans: 0,
        why: 'Glass holds its electrons tightly. Copper is a metal, and salt water and your body conduct because they contain mobile ions.',
      },
      {
        q: 'In a copper wire, which particles are free to move through the material?',
        opts: ['Some of the outer electrons', 'All of the electrons', 'The copper nuclei', 'Both protons and electrons'],
        ans: 0,
        why: 'Only about one outer electron per copper atom is free. The inner electrons stay bound, and the nuclei are locked in place in the crystal.',
      },
      {
        q: 'Identical metal spheres A (+Q), B (neutral) and C (neutral) sit on insulating stands. A touches B and is moved away; then B touches C. What is the final charge on C?',
        opts: ['Q/4', 'Q/3', 'Q/2', 'Q/8'],
        ans: 0,
        why: 'A and B share +Q: each gets Q/2. Then B (Q/2) and C (0) share: each gets Q/4.',
      },
    ],
  };

  // =====================================================================
  // 3. Charging by friction, contact and induction; polarization
  // =====================================================================
  C['es-charging'] = {
    id: 'es-charging',
    title: 'Charging by friction, contact and induction; polarization',
    builds: 'Charging moves electrons, and whether they can roam depends on conductor versus insulator. Combine the two and you get every way an object can be charged, plus why a charged object attracts a neutral one.',
    big: 'Only <b>electrons</b> move. <b>Friction</b> transfers electrons between different materials; <b>contact</b> shares charge, giving the <b>same sign</b>; <b>induction</b> (rod near, ground, remove ground, then rod) gives the <b>opposite sign</b> without touching. A neutral object is attracted to any charged object because it <b>polarizes</b>: its near side becomes opposite in sign and is closer.',
    core: ['es-charging'],
    lesson: 'u1-charging',
    teach(el) {
      const H = 0.5;
      el.innerHTML = `
<p class="lead">You can charge a metal sphere without ever touching it with the charged rod, and end up with the <i>opposite</i> sign. It all comes from electrons being pushed around.</p>
<ul>
<li><b>Friction.</b> Rub two different materials and electrons move from one to the other (fur to rubber, glass to silk). Equal and opposite charges result.</li>
<li><b>Contact (conduction).</b> Touch a charged object to a conductor and they share the charge: the conductor gets the <b>same sign</b>.</li>
<li><b>Induction.</b> Bring a charged rod <i>near</i> a conductor, ground the far side, break the ground, then remove the rod. The conductor ends with the <b>opposite sign</b>. Step through it:</li>
</ul>
<div class="sim" data-sim="ind">
  <canvas></canvas>
  <div class="sim-controls">
    <button class="btn small" data-k="back">◂ Back</button>
    <button class="btn small primary" data-k="next">Next step ▸</button>
    <button class="btn small" data-k="sign">Rod sign: −</button>
    <span data-k="stepv" class="muted"></span>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption" data-k="cap"></div>
</div>
<p><b>Polarization.</b> A charged rod also attracts <i>neutral</i> things, even insulators. In each molecule, the electrons shift slightly, so the side facing the rod becomes slightly opposite in sign. That side is closer, and Coulomb\'s force is stronger when closer, so attraction beats repulsion.</p>
<figure style="margin:16px 0;text-align:center">${SV(380, 130, (() => {
        let s = `<rect x="10" y="40" width="120" height="40" rx="8" style="fill:var(--surface);stroke:var(--neg)" stroke-width="2"/>`;
        for (let i = 0; i < 5; i++) s += sQ(28 + i * 21, 60, -1, 7);
        s += sT(70, 102, 'charged rod (−)', { fs: 12, c: 'var(--muted)' });
        s += `<rect x="190" y="20" width="170" height="80" rx="10" style="fill:var(--surface);stroke:var(--muted)" stroke-width="1.5"/>`;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
          const x = 220 + c * 38, y = 38 + r * 22;
          s += `<ellipse cx="${x}" cy="${y}" rx="15" ry="7" style="fill:none;stroke:var(--muted)" stroke-width="1"/>`;
          s += sT(x - 8, y + 4, '+', { c: 'var(--pos)', fw: 700, fs: 12 }) + sT(x + 8, y + 4, '−', { c: 'var(--neg)', fw: 700, fs: 12 });
        }
        s += sT(275, 118, 'neutral insulator, polarized', { fs: 12, c: 'var(--muted)' });
        s += sA(185, 60, 150, 60, 'var(--accent)', 2.5);
        return s;
      })())}<figcaption class="muted" style="font-size:13px">Each molecule's + end shifts toward the negative rod. The near + ends are attracted more strongly than the far − ends are repelled: net pull toward the rod.</figcaption></figure>
${call('mistake', 'Common mistake: "positive charge flows up from the ground"', 'In induction with a positive rod, the sphere ends negative because <b>electrons flow up</b> from the ground. With a negative rod, it ends positive because <b>electrons flow down</b> to ground. Protons never move.')}
${call('ap', 'On the AP exam', 'Attraction does not prove an object is charged (neutral objects are attracted by polarization). Only <b>repulsion</b> proves two objects carry like charges.')}
${check('A negatively charged rod is brought near a neutral metal sphere (no touching, no ground). The side of the sphere nearest the rod becomes…', ['Negative', 'Positive', 'Neutral', 'Positive, and the whole sphere is now positive'], 1, 'Free electrons are pushed to the far side, leaving the near side positive. The sphere as a whole is still neutral: it is only polarized.')}
`;
      const host = el.querySelector('[data-sim="ind"]');
      const cv = host.querySelector('canvas');
      const ro = host.querySelector('.sim-readout');
      const k$ = q$(host);
      const CX = 0.56, CY = 0.22, R = 0.11, GX = 0.82, GY = 0.42;
      const ROD_NEAR = CX - R - 0.05, ROD_FAR = -0.04;
      const NP = 10;
      const protons = sunflower(NP, 0.8 * R).map(([x, y]) => [CX + x, CY + y]);
      let sign = -1, step = 0, rodX = ROD_FAR;
      const els = [];
      const CAP = [
        'Start: a neutral metal sphere on an insulating stand. 10 protons\' worth of + and 10 electrons, spread evenly.',
        'Bring the charged rod near, without touching. Free electrons are pushed away from (or pulled toward) the rod. The sphere is polarized but still neutral.',
        'Touch the far side to ground with a wire. Electrons move between the sphere and the Earth because of the rod\'s push or pull.',
        'Remove the ground wire while the rod is still near. The electrons that moved cannot get back.',
        'Remove the rod. The leftover charge spreads evenly: the sphere is charged with the sign OPPOSITE to the rod.',
      ];
      const rodNear = () => step >= 1 && step <= 3;
      const grounded = () => step === 2;
      function cluster(n, bias) {
        if (!bias) return sunflower(n, 0.8 * R, 0.4).map(([x, y]) => [CX + x, CY + y]);
        return sunflower(n, 0.52 * R, 0.4).map(([x, y]) => [CX + x + bias * 0.4 * R, CY + y]);
      }
      const wireDown = [[CX + R, CY], [GX, CY], [GX, GY]], wireUp = [[GX, GY], [GX, CY], [CX + R, CY]];
      function reset() {
        els.length = 0;
        for (let i = 0; i < 14; i++) els.push({ x: GX, y: GY, where: i < 10 ? 'sphere' : 'ground', path: [], a: i < 10 ? 1 : 0 });
        cluster(10, 0).forEach((p, i) => { els[i].x = p[0]; els[i].y = p[1]; });
        step = 0; rodX = ROD_FAR;
      }
      function apply(snap) {
        const want = step >= 2 ? (sign < 0 ? 6 : 14) : 10;
        let inS = els.filter((e) => e.where === 'sphere');
        if (inS.length > want) {
          inS.sort((a, b) => b.x - a.x).slice(0, inS.length - want).forEach((e) => { e.where = 'ground'; e.path = wireDown.map((p) => p.slice()); });
        } else if (inS.length < want) {
          els.filter((e) => e.where === 'ground').slice(0, want - inS.length).forEach((e) => { e.where = 'sphere'; e.x = GX; e.y = GY; e.a = 1; e.path = wireUp.map((p) => p.slice()); });
        }
        inS = els.filter((e) => e.where === 'sphere');
        const bias = rodNear() ? -sign : 0;
        const tg = cluster(inS.length, bias).sort((a, b) => a[0] - b[0]);
        inS.sort((a, b) => (a.path.length ? 9 : a.x) - (b.path.length ? 9 : b.x)).forEach((e, i) => { e.path.push(tg[i]); });
        if (snap) {
          rodX = rodNear() ? ROD_NEAR : ROD_FAR;
          els.forEach((e) => { const p = e.path[e.path.length - 1]; if (p) { e.x = p[0]; e.y = p[1]; } e.path = []; e.a = e.where === 'sphere' ? 1 : 0; });
        }
        k$('stepv').textContent = `Step ${step} of 4`;
        k$('cap').textContent = CAP[step];
        k$('back').disabled = step === 0; k$('next').disabled = step === 4;
        const net = NP - els.filter((e) => e.where === 'sphere').length;
        ro.innerHTML = `<span>Rod: <b>${sign < 0 ? 'negative' : 'positive'}</b></span><span>Net charge on sphere: <b>${net ? sgnStr(net) + 'e' : '0 (neutral)'}</b></span>${step === 4 ? `<span>Result: <b>${net > 0 ? 'positive' : 'negative'}</b>, opposite to the rod</span>` : ''}`;
      }
      function update(dt) {
        const tx = rodNear() ? ROD_NEAR : ROD_FAR;
        rodX += clamp(tx - rodX, -0.6 * dt, 0.6 * dt);
        for (const e of els) {
          if (!e.path.length) continue;
          let move = 0.32 * dt;
          while (move > 0 && e.path.length) {
            const [px, py] = e.path[0], dx = px - e.x, dy = py - e.y, d = Math.hypot(dx, dy);
            if (d <= move) { e.x = px; e.y = py; e.path.shift(); move -= d; } else { e.x += (dx / d) * move; e.y += (dy / d) * move; move = 0; }
          }
          if (!e.path.length && e.where === 'ground') e.a = 0;
        }
      }
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        const s = w, rad = R * s;
        // stand
        ctx.fillStyle = rgba(col('--warn'), 0.35);
        ctx.fillRect((CX - 0.012) * s, (CY + R) * s, 0.024 * s, (0.45 - CY - R) * s);
        ctx.fillRect((CX - 0.06) * s, 0.45 * s, 0.12 * s, 0.015 * s);
        text(ctx, 'insulating stand', (CX + 0.075) * s, 0.43 * s, { align: 'left', size: 11, color: col('--muted') });
        // ground wire
        if (grounded()) {
          ctx.strokeStyle = col('--text'); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo((CX + R) * s, CY * s); ctx.lineTo(GX * s, CY * s); ctx.lineTo(GX * s, GY * s); ctx.stroke();
        }
        ctx.strokeStyle = col('--muted'); ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { const hw = (0.035 - i * 0.011) * s; ctx.beginPath(); ctx.moveTo(GX * s - hw, (GY + i * 0.012) * s); ctx.lineTo(GX * s + hw, (GY + i * 0.012) * s); ctx.stroke(); }
        text(ctx, 'Earth (ground)', GX * s, (GY + 0.05) * s, { size: 11, color: col('--muted') });
        // sphere
        ctx.beginPath(); ctx.arc(CX * s, CY * s, rad, 0, Math.PI * 2);
        ctx.fillStyle = rgba(col('--muted'), 0.18); ctx.fill(); ctx.strokeStyle = col('--muted'); ctx.lineWidth = 2; ctx.stroke();
        protons.forEach(([x, y]) => mark(ctx, x * s, y * s, 1, Math.max(3.5, s * 0.0065)));
        els.forEach((e) => { if (e.a > 0) mark(ctx, e.x * s, e.y * s, -1, Math.max(4, s * 0.0068), e.a); });
        // rod
        if (rodX > -0.03) {
          const t = 0.045 * s, x1 = rodX * s, x0 = (rodX - 0.32) * s, y = CY * s;
          roundRect(ctx, x0, y - t / 2, x1 - x0, t, t / 2);
          ctx.fillStyle = rgba(sign < 0 ? col('--neg') : col('--pos'), 0.2); ctx.fill();
          ctx.strokeStyle = sign < 0 ? col('--neg') : col('--pos'); ctx.lineWidth = 2; ctx.stroke();
          for (let i = 0; i < 6; i++) { const x = x1 - t * 0.6 - i * t * 0.9; if (x > x0 + 4) mark(ctx, x, y, sign, t * 0.22); }
          text(ctx, `charged rod (${sign < 0 ? '−' : '+'})`, Math.max(x0 + 70, (x0 + x1) / 2), y + t / 2 + 14, { size: 11, color: col('--muted') });
        }
        const net = NP - els.filter((e) => e.where === 'sphere').length;
        text(ctx, net ? `sphere: ${sgnStr(net)}e` : 'sphere: neutral', CX * s, (CY - R) * s - 14, { weight: 700, color: net > 0 ? col('--pos') : net < 0 ? col('--neg') : col('--text') });
      }
      const st = stage(cv, H, draw);
      reset(); apply(true);
      let stop = () => {};
      if (!still()) stop = loop((dt) => { update(dt); st.draw(); });
      else st.draw();
      const go = (d) => { step = clamp(step + d, 0, 4); apply(still()); st.request(); };
      k$('next').onclick = () => go(1);
      k$('back').onclick = () => go(-1);
      k$('sign').onclick = () => { sign = -sign; k$('sign').textContent = `Rod sign: ${sign < 0 ? '−' : '+'}`; reset(); apply(true); st.request(); };
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      {
        q: 'A negatively charged rod is held near (not touching) a neutral metal sphere on an insulating stand. Which describes the sphere?',
        opts: ['Near side positive, far side negative, net charge zero', 'Near side negative, far side positive, net charge zero', 'Whole sphere negative', 'Whole sphere positive'],
        ans: 0,
        why: 'The rod pushes free electrons to the far side, leaving the near side short of electrons (positive). Nothing has entered or left, so the net charge is still zero.',
      },
      {
        q: 'With the negative rod held near the sphere as shown, the far side is touched to ground. Then the ground wire is removed, and then the rod is removed. The sphere ends up…',
        fig: SV(380, 150, (() => {
          let s = `<rect x="10" y="55" width="120" height="28" rx="14" style="fill:var(--surface);stroke:var(--neg)" stroke-width="2"/>`;
          for (let i = 0; i < 5; i++) s += sQ(28 + i * 22, 69, -1, 6);
          s += `<circle cx="200" cy="69" r="45" style="fill:var(--surface);stroke:var(--muted)" stroke-width="2"/>`;
          s += sLine(245, 69, 320, 69, 'var(--text)', 2) + sLine(320, 69, 320, 115, 'var(--text)', 2);
          s += sLine(302, 115, 338, 115, 'var(--muted)', 2) + sLine(308, 121, 332, 121, 'var(--muted)', 2) + sLine(314, 127, 326, 127, 'var(--muted)', 2);
          s += sT(320, 145, 'ground', { fs: 12, c: 'var(--muted)' }) + sT(200, 135, 'metal sphere', { fs: 12, c: 'var(--muted)' });
          return s;
        })()),
        opts: ['Positive', 'Negative', 'Neutral', 'Positive on one side and negative on the other'],
        ans: 0,
        why: 'The rod repels electrons out through the ground wire. Breaking the ground traps the shortage, so after the rod leaves the sphere is positive: induction gives the opposite sign to the rod.',
      },
      {
        q: 'A negatively charged rubber rod is touched to a neutral metal sphere on an insulating stand, then removed. The sphere is now…',
        opts: ['Negative', 'Positive', 'Neutral', 'Polarized but neutral'],
        ans: 0,
        why: 'Charging by contact: some of the rod\'s extra electrons move onto the sphere, so it gets the same sign as the rod.',
      },
      {
        q: 'A charged comb picks up small, neutral bits of paper. Why?',
        opts: ['The paper polarizes; its near side is opposite in sign and closer, so the attraction wins', 'The comb gives the paper its charge before it touches', 'Neutral objects are always attracted to positive objects only', 'Gravity between the comb and paper becomes larger'],
        ans: 0,
        why: 'The comb shifts the electrons in the paper\'s molecules slightly. The opposite-sign side ends up closer, and the force is stronger at shorter distance, so there is a net attraction.',
      },
      {
        q: 'A neutral pith ball hangs from a thread. A positive rod is brought near it, and later a negative rod is brought near it. The ball is…',
        opts: ['Attracted both times', 'Attracted by the positive rod only', 'Repelled by the positive rod and attracted by the negative rod', 'Not affected by either rod'],
        ans: 0,
        why: 'A neutral object polarizes in whichever direction puts the opposite charge closer to the rod, so it is attracted by a charged object of either sign.',
      },
      {
        q: 'A negatively charged rod is brought near the top of a neutral electroscope without touching it. The leaves spread apart. What charge is on the leaves?',
        fig: SV(300, 170, (() => {
          let s = `<rect x="95" y="20" width="110" height="26" rx="13" style="fill:var(--surface);stroke:var(--neg)" stroke-width="2"/>`;
          for (let i = 0; i < 4; i++) s += sQ(115 + i * 24, 33, -1, 6);
          s += `<circle cx="150" cy="70" r="12" style="fill:var(--surface);stroke:var(--muted)" stroke-width="2"/>`;
          s += sLine(150, 82, 150, 125, 'var(--muted)', 3);
          s += sLine(150, 120, 128, 155, 'var(--text)', 2) + sLine(150, 120, 172, 155, 'var(--text)', 2);
          s += `<path d="M95 95 V160 H205 V95" style="fill:none;stroke:var(--border)" stroke-width="1.5"/>`;
          s += sT(245, 140, 'leaves', { fs: 12, c: 'var(--muted)' });
          return s;
        })()),
        opts: ['Negative: electrons were pushed down to the leaves', 'Positive: electrons were pulled up to the ball', 'Neutral: the leaves spread because of polarization of air', 'Negative: electrons jumped from the rod to the leaves'],
        ans: 0,
        why: 'The rod repels free electrons from the top ball down to the leaves. Both leaves become negative and repel each other. No electrons came from the rod (no contact).',
      },
      {
        q: 'A glass rod rubbed with silk becomes positive. What happened?',
        opts: ['Electrons moved from the glass to the silk', 'Protons moved from the silk to the glass', 'Electrons moved from the silk to the glass', 'Positive charge was created by friction'],
        ans: 0,
        why: 'Positive means missing electrons: the glass lost electrons to the silk, which becomes equally negative. Charge is moved, not created.',
      },
      {
        q: 'You have a negatively charged rod and a neutral metal sphere on an insulating stand. Which sequence leaves the sphere POSITIVE?',
        opts: ['Bring rod near; ground sphere; remove ground; remove rod', 'Touch rod to sphere; remove rod', 'Bring rod near; remove rod; ground sphere; remove ground', 'Bring rod near; ground sphere; remove rod; remove ground'],
        ans: 0,
        why: 'Induction gives the opposite sign, but the ground must be broken while the rod is still near. Removing the rod first lets the electrons flow back, leaving it neutral. Touching gives a negative sphere.',
      },
      {
        q: 'Two neutral metal spheres A and B touch. A positive rod is held near A as shown. With the rod still there, the spheres are separated; then the rod is removed. The final charges are…',
        fig: SV(360, 120, (() => {
          let s = `<rect x="10" y="46" width="110" height="28" rx="14" style="fill:var(--surface);stroke:var(--pos)" stroke-width="2"/>`;
          for (let i = 0; i < 4; i++) s += sQ(30 + i * 24, 60, 1, 6);
          s += `<circle cx="185" cy="60" r="38" style="fill:var(--surface);stroke:var(--muted)" stroke-width="2"/><circle cx="261" cy="60" r="38" style="fill:var(--surface);stroke:var(--muted)" stroke-width="2"/>`;
          s += sT(185, 115, 'A', { fw: 700 }) + sT(261, 115, 'B', { fw: 700 });
          return s;
        })()),
        opts: ['A negative, B positive', 'A positive, B negative', 'Both negative', 'Both neutral'],
        ans: 0,
        why: 'The positive rod pulls electrons into A, leaving B short. Separating the spheres traps that split: A negative, B positive, equal in size (charge is conserved).',
      },
      (rng) => {
        const a = rng.pick([1.6, 3.2, 4.8, 6.4, 8.0]), n = (a * 1e-9) / QE;
        return {
          q: `A metal sphere is charged by induction using a negative rod and ends with +${a} nC. How many electrons moved, and which way?`,
          opts: [`${N(n)} electrons, from the sphere to the ground`, `${N(n)} electrons, from the ground to the sphere`, `${N(n)} electrons, from the rod to the sphere`, `${N(n * 2)} electrons, from the sphere to the ground`],
          ans: 0,
          why: `A positive result means electrons left: \\(n = q/e = (${a}\\times10^{-9})/(1.6\\times10^{-19}) = ${N(n)}\\). The negative rod pushed them through the ground wire; the rod never touched the sphere.`,
        };
      },
      (rng) => {
        const n = rng.int(2, 9), k = rng.int(9, 12), v = n * Math.pow(10, k) * QE;
        return {
          q: `A rubber rod rubbed with fur gains ${n}×10<sup>${k}</sup> electrons from the fur. What is the charge on the fur?`,
          opts: uniq([`+${N(v)} C`, `−${N(v)} C`, '0 C', `+${N(v / 2)} C`, `+${N(v * 10)} C`]),
          ans: 0,
          why: `The fur lost exactly the electrons the rod gained, so it has the equal and opposite charge: \\(+ne = +${N(v)}\\) C. The rod has \\(-${N(v)}\\) C.`,
        };
      },
    ],
  };

  // =====================================================================
  // 4. Coulomb's law
  // =====================================================================
  C['es-coulomb'] = {
    id: 'es-coulomb',
    title: "Coulomb's law",
    builds: 'You know like charges repel and opposite charges attract, and how objects get their charge. Coulomb\'s law says <i>how strongly</i>: it turns "repel or attract" into a number of newtons.',
    big: 'The force between two point charges is \\(F = k\\dfrac{|q_1 q_2|}{r^2}\\): proportional to each charge and an <b>inverse square</b> in distance (double r → ¼ the force). It acts along the line joining them, and the two forces are a <b>Newton\'s third law pair</b>: always <b>equal in size</b>, opposite in direction.',
    core: ['es-coulomb'],
    lesson: 'u1-coulomb',
    teach(el) {
      const H = 0.42;
      el.innerHTML = `
<p class="lead">Two charges push or pull without touching. How hard? It depends on how much charge each has and, very strongly, on how far apart they are.</p>
${eq('\\[ F_E = k\\,\\frac{|q_1|\\,|q_2|}{r^2} \\]', 'where \\(F_E\\) = size of the force each charge exerts on the other (N); \\(q_1, q_2\\) = the charges (C); \\(r\\) = center-to-center distance (m); \\(k = 9.0\\times10^9\\ \\text{N}\\cdot\\text{m}^2/\\text{C}^2\\).')}
<p>Use the formula for the <b>size</b>. Get the <b>direction</b> from like/unlike: along the line between the charges, apart for like, together for unlike.</p>
<div class="sim" data-sim="coul">
  <canvas></canvas>
  <canvas data-k="graph" style="border-top:1px solid var(--border)"></canvas>
  <div class="sim-controls">
    <label>q₁ <input type="range" data-k="q1" min="-5" max="5" step="0.5" value="3"> <span data-k="q1v"></span></label>
    <label>q₂ <input type="range" data-k="q2" min="-5" max="5" step="0.5" value="-2"> <span data-k="q2v"></span></label>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Drag either charge. The world is 1 m wide. Arrow lengths grow with force (compressed so they fit), and the two arrows are always the same length, even when one charge is much bigger. The gray dot on the graph shows the force at twice the distance: one quarter.</div>
</div>
<p><b>Proportional reasoning.</b> Since \\(F \\propto q_1 q_2/r^2\\): double one charge → 2F; double both → 4F; triple r → F/9; double both charges and halve r → 16F.</p>
${call('mistake', 'Common mistake: "the bigger charge pushes harder"', 'A +5 μC charge and a +1 μC charge exert <b>equal</b> forces on each other. It is one interaction, a Newton\'s third law pair. What can differ is the <i>acceleration</i>, if the masses differ.')}
${call('ap', 'On the AP exam', 'Ratio questions are common: write \\(F_{new}/F_{old}\\) as a product of factors, and remember that the distance factor is <b>squared</b> and in the denominator.')}
${check('Two charges exert force F on each other. One charge is tripled and the distance is doubled. The new force is…', ['3F/2', '3F/4', '6F', '12F'], 1, 'Charge: ×3. Distance doubled: ÷2² = ÷4. Total: 3F/4.')}
`;
      const host = el.querySelector('[data-sim="coul"]');
      const cv = host.querySelector('canvas');
      const gcv = host.querySelector('[data-k="graph"]');
      const ro = host.querySelector('.sim-readout');
      const sl = q$(host);
      const c1 = { x: 0.3, y: H / 2, q: 3 }, c2 = { x: 0.7, y: H / 2, q: -2 };
      const Fof = (r) => (K * Math.abs(c1.q * c2.q) * 1e-12) / (r * r);
      const rad = (q, w) => (w < 520 ? 0.85 : 1) * (10 + 3 * Math.sqrt(Math.abs(q)));
      let g = null;
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        const s = w, dx = c2.x - c1.x, dy = c2.y - c1.y;
        const r = Math.max(Math.hypot(dx, dy), 0.02), ux = dx / r, uy = dy / r, F = Fof(r);
        ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = col('--muted'); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(c1.x * s, c1.y * s); ctx.lineTo(c2.x * s, c2.y * s); ctx.stroke(); ctx.restore();
        text(ctx, `r = ${r.toFixed(2)} m`, ((c1.x + c2.x) / 2) * s - uy * 16, ((c1.y + c2.y) / 2) * s + ux * 16, { color: col('--muted') });
        if (F > 0) {
          const L = Math.min(0.25 * w, 26 * Math.log(1 + F / 0.02));
          const rep = c1.q * c2.q > 0 ? 1 : -1;
          const r1 = rad(c1.q, w) + 3, r2 = rad(c2.q, w) + 3;
          const ax = rep * ux, ay = rep * uy;
          const s2x = c2.x * s + ax * r2, s2y = c2.y * s + ay * r2;
          const s1x = c1.x * s - ax * r1, s1y = c1.y * s - ay * r1;
          arrow(ctx, s2x, s2y, s2x + ax * L, s2y + ay * L, col('--accent'), 3, 11);
          arrow(ctx, s1x, s1y, s1x - ax * L, s1y - ay * L, col('--accent'), 3, 11);
          text(ctx, 'F on q₂', s2x + ax * (L + 16) - ay * 12, s2y + ay * (L + 16) + ax * 12, { color: col('--accent'), weight: 600 });
          text(ctx, 'F on q₁', s1x - ax * (L + 16) - ay * 12, s1y - ay * (L + 16) + ax * 12, { color: col('--accent'), weight: 600 });
        }
        chargeDot(ctx, c1.x * s, c1.y * s, c1.q, rad(c1.q, w));
        chargeDot(ctx, c2.x * s, c2.y * s, c2.q, rad(c2.q, w));
        text(ctx, 'q₁', c1.x * s, c1.y * s - rad(c1.q, w) - 10, { weight: 600 });
        text(ctx, 'q₂', c2.x * s, c2.y * s - rad(c2.q, w) - 10, { weight: 600 });
        const kind = F === 0 ? 'no force (a charge is zero)' : c1.q * c2.q > 0 ? 'repel (like charges)' : 'attract (unlike charges)';
        ro.innerHTML = `<span>r = <b>${r.toFixed(3)} m</b></span><span>F = <b>${sci(F)} N</b> on each</span><span>${kind}</span>`;
        drawGraph(r, F);
      }
      function drawGraph(r, F) {
        if (!g) return;
        const ctx = g.ctx, w = g.w, h = g.h;
        ctx.clearRect(0, 0, w, h);
        const x0 = 46, x1 = w - 12, y0 = h - 24, y1 = 14, rmin = 0.05, rmax = 1.0;
        const Fmax = Fof(0.15) || 1;
        const X = (rr) => x0 + ((rr - rmin) / (rmax - rmin)) * (x1 - x0);
        const Y = (ff) => y0 - Math.min(ff / Fmax, 1.05) * (y0 - y1);
        ctx.strokeStyle = col('--muted'); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
        text(ctx, 'F', x0 - 14, y1 + 6, { color: col('--muted') });
        text(ctx, 'r (m)', x1 - 16, y0 + 14, { color: col('--muted'), size: 11 });
        [0.25, 0.5, 0.75].forEach((v) => text(ctx, String(v), X(v), y0 + 13, { color: col('--muted'), size: 10 }));
        if (F === 0) { text(ctx, 'F = 0 when either charge is zero', (x0 + x1) / 2, (y0 + y1) / 2, { color: col('--muted') }); return; }
        ctx.save(); ctx.beginPath(); ctx.rect(x0, y1 - 4, x1 - x0, y0 - y1 + 4); ctx.clip();
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 2; ctx.beginPath();
        for (let rr = rmin; rr <= rmax; rr += 0.004) { const yy = Y(Fof(rr)); if (rr === rmin) ctx.moveTo(X(rr), yy); else ctx.lineTo(X(rr), yy); }
        ctx.stroke(); ctx.restore();
        if (r <= rmax && r >= rmin) {
          ctx.beginPath(); ctx.arc(X(r), Y(F), 5, 0, Math.PI * 2); ctx.fillStyle = col('--accent'); ctx.fill();
          text(ctx, 'you are here', X(r) + 8, Y(F) - 10, { align: 'left', color: col('--accent'), size: 11 });
          if (2 * r <= rmax) {
            ctx.beginPath(); ctx.arc(X(2 * r), Y(F / 4), 4, 0, Math.PI * 2); ctx.fillStyle = col('--muted'); ctx.fill();
            text(ctx, '2r → F/4', X(2 * r) + 7, Y(F / 4) - 10, { align: 'left', color: col('--muted'), size: 11 });
          }
        }
      }
      const st = stage(cv, H, draw);
      g = stage(gcv, 0.24, () => st.draw());
      const upd = () => {
        c1.q = Number(sl('q1').value); c2.q = Number(sl('q2').value);
        sl('q1v').textContent = `${c1.q > 0 ? '+' : ''}${c1.q} μC`; sl('q2v').textContent = `${c2.q > 0 ? '+' : ''}${c2.q} μC`;
        st.request();
      };
      sl('q1').oninput = sl('q2').oninput = upd; upd(); st.draw();
      drag(cv, (x, y) => { for (const c of [c2, c1]) if (Math.hypot(c.x * st.w - x, c.y * st.w - y) < rad(c.q, st.w) + 10) return c; return null; },
        (c, x, y) => { c.x = clamp(x / st.w, 0.04, 0.96); c.y = clamp(y / st.w, 0.05, H - 0.05); st.request(); });
      return () => { st.destroy(); g.destroy(); };
    },
    quiz: [
      (rng) => {
        const a = rng.int(1, 9), b = rng.int(1, 9), rc = rng.pick([10, 20, 30, 50]), r = rc / 100;
        const F = (K * a * b * 1e-12) / (r * r);
        return {
          q: `Two point charges, +${a} μC and −${b} μC, are ${rc} cm apart. What is the size of the force each exerts on the other? (k = 9.0×10⁹ N·m²/C²)`,
          opts: uniq([`${N(F)} N`, `${N(F * r)} N`, `${N(F / 1e4)} N`, `${N(F * 2)} N`, `${N(F / 2)} N`]),
          ans: 0,
          why: `\\(F = k|q_1q_2|/r^2 = (9.0\\times10^9)(${a}\\times10^{-6})(${b}\\times10^{-6})/(${r})^2 = ${N(F)}\\) N. Convert cm to m and square the distance.`,
        };
      },
      (rng) => {
        const gcd = (x, y) => (y ? gcd(y, x % y) : x);
        const fr = (n, d) => { const g = gcd(n, d); n /= g; d /= g; return d === 1 ? (n === 1 ? 'F' : `${n}F`) : `${n === 1 ? '' : n}F/${d}`; };
        const a = rng.pick([1, 2, 3]), b = rng.pick([2, 3]);
        const [p, qd] = rng.pick([[2, 1], [1, 2], [3, 1], [1, 3]]);
        const dW = p === 2 ? 'doubled' : p === 3 ? 'tripled' : qd === 2 ? 'halved' : 'cut to one third';
        const cW = (m) => (m === 1 ? 'unchanged' : m === 2 ? 'doubled' : 'tripled');
        const ab = a * b;
        return {
          q: `Two point charges exert a force F on each other. Charge q₁ is ${cW(a)}, charge q₂ is ${cW(b)}, and the distance between them is ${dW}. The new force is…`,
          opts: uniq([fr(ab * qd * qd, p * p), fr(ab * qd, p), fr(ab * p * p, qd * qd), fr(2 * ab * qd * qd, p * p), fr(ab * qd * qd, 2 * p * p), fr(ab, 1), fr((a + b) * qd * qd, p * p)]),
          ans: 0,
          why: `Charges: × ${a} × ${b} = × ${ab}. Distance ${dW}: the force ${p > 1 ? `÷ ${p * p}` : `× ${qd * qd}`}, because r is squared in the denominator. Total: ${fr(ab * qd * qd, p * p)}.`,
        };
      },
      {
        q: 'A +1 μC charge sits 10 cm from a +4 μC charge. Compared with the force on the +1 μC charge, the force on the +4 μC charge is…',
        opts: ['The same size', '4 times as large', '1/4 as large', '16 times as large'],
        ans: 0,
        why: 'The two forces are a Newton\'s third law pair: equal in size, opposite in direction. Coulomb\'s law has the product q₁q₂, the same for both.',
      },
      {
        q: 'The graph shows the force between two point charges versus their separation. At r = 1 cm the force is 36 N. What is the force at r = 3 cm?',
        fig: SV(320, 180, (() => {
          let s = sLine(45, 15, 45, 150, 'var(--text)', 1.5) + sLine(45, 150, 305, 150, 'var(--text)', 1.5);
          let d = '';
          for (let r = 0.85; r <= 4.0; r += 0.05) { const F = 36 / (r * r); const x = 45 + r * 62, y = 150 - Math.min(F, 42) * 3.1; d += (d ? 'L' : 'M') + f1(x) + ' ' + f1(y); }
          s += `<path d="${d}" style="fill:none;stroke:var(--accent)" stroke-width="2.5"/>`;
          [1, 2, 3, 4].forEach((r) => { s += sLine(45 + r * 62, 150, 45 + r * 62, 155, 'var(--text)', 1.2) + sT(45 + r * 62, 168, String(r), { fs: 12 }); });
          s += `<circle cx="${45 + 62}" cy="${f1(150 - 36 * 3.1)}" r="4" style="fill:var(--accent)"/>` + sT(118, f1(150 - 36 * 3.1) - 6, '36 N', { a: 'start', fs: 12 });
          s += sT(290, 145, 'r (cm)', { a: 'end', fs: 12, c: 'var(--muted)' }) + sT(52, 22, 'F (N)', { a: 'start', fs: 12, c: 'var(--muted)' });
          return s;
        })()),
        opts: ['4 N', '12 N', '9 N', '18 N'],
        ans: 0,
        why: 'Inverse square: tripling r divides F by 3² = 9. 36 N / 9 = 4 N. (12 N would be the answer for a 1/r law.)',
      },
      {
        q: 'Two small spheres of equal mass hang from threads. Sphere 1 has charge +q and sphere 2 has charge +3q. How do the angles of the threads from vertical compare?',
        fig: SV(260, 150, (() => {
          let s = sLine(60, 12, 200, 12, 'var(--muted)', 2);
          s += sLine(130, 12, 85, 110, 'var(--text)', 1.2) + sLine(130, 12, 175, 110, 'var(--text)', 1.2);
          s += sLine(130, 12, 130, 110, 'var(--muted)', 1, '4 4');
          s += sQ(85, 110, 1, 11, '+q') + sQ(175, 110, 1, 13, '+3q');
          s += sT(115, 70, 'θ₁', { fs: 12 }) + sT(146, 70, 'θ₂', { fs: 12 });
          return s;
        })()),
        opts: ['θ₁ = θ₂', 'θ₂ is larger, since it has more charge', 'θ₁ is larger, since the +3q sphere pushes harder', 'θ₂ is three times θ₁'],
        ans: 0,
        why: 'The electric forces on the two spheres are a third-law pair, equal in size. With equal masses (equal weights), tan θ = F/mg is the same for both.',
      },
      {
        q: 'Two charges are a distance r apart. To make the force between them 4 times larger (same charges), the distance must become…',
        opts: ['r/2', 'r/4', '2r', '4r'],
        ans: 0,
        why: 'F ∝ 1/r². Halving r makes 1/r² four times larger. Dividing r by 4 would give 16 times the force.',
      },
      {
        q: 'Which statement about Coulomb\'s law and Newton\'s law of gravity is correct?',
        opts: ['Both are inverse-square laws, but the electric force can repel and is far stronger between charged particles', 'Both forces can be attractive or repulsive', 'Gravity is stronger than the electric force between a proton and an electron', 'The electric force falls off as 1/r while gravity falls off as 1/r²'],
        ans: 0,
        why: 'Same 1/r² form. But gravity only attracts, and between a proton and an electron the electric force is about 10³⁹ times larger. We don\'t notice it day to day because big objects are almost exactly neutral.',
      },
      {
        q: 'A +2q charge and a −q charge are near each other. Which diagram shows the forces on them correctly?',
        fig: SV(360, 180, (() => {
          let s = '';
          const row = (y0, x0, lab, la, lb, dirIn) => {
            let t = sT(x0 - 16, y0 + 5, lab, { fw: 700 }) + sQ(x0 + 30, y0, 1, 13) + sQ(x0 + 110, y0, -1, 10);
            if (dirIn) { t += sA(x0 + 46, y0, x0 + 46 + la, y0) + sA(x0 + 96, y0, x0 + 96 - lb, y0); }
            else { t += sA(x0 + 14, y0, x0 + 14 - la, y0) + sA(x0 + 124, y0, x0 + 124 + lb, y0); }
            return t;
          };
          s += row(45, 30, 'A', 22, 22, true) + row(45, 210, 'B', 14, 28, true);
          s += row(135, 30, 'C', 28, 14, true) + row(135, 210, 'D', 22, 22, false);
          s += sT(180, 172, 'left charge: +2q    right charge: −q', { fs: 12, c: 'var(--muted)' });
          return s;
        })()),
        opts: ['A', 'B', 'C', 'D'],
        ans: 0,
        why: 'Opposite charges attract, so the arrows point toward each other, and by Newton\'s third law they have equal length (A). B and C have unequal arrows; D shows repulsion.',
      },
      (rng) => {
        const rc = rng.pick([2, 3, 4, 5, 6]), F0 = rng.pick([0.9, 1.8, 3.6, 7.2]), r = rc / 100;
        const q = Math.sqrt((F0 * r * r) / K);
        return {
          q: `Two identical point charges ${rc} cm apart repel each other with a force of ${F0} N. What is the charge on each? (k = 9.0×10⁹ N·m²/C²)`,
          opts: uniq([`${N(q)} C`, `${N(q * q)} C`, `${N((F0 * r * r) / K * 1e6)} C`, `${N(q * 2)} C`, `${N(Math.sqrt((F0 * r) / K))} C`]),
          ans: 0,
          why: `\\(F = kq^2/r^2 \\Rightarrow q = r\\sqrt{F/k} = (${r})\\sqrt{${F0}/(9.0\\times10^9)} = ${N(q)}\\) C. Remember the square root at the end.`,
        };
      },
    ],
  };

  // =====================================================================
  // 5. Superposition
  // =====================================================================
  C['es-superposition'] = {
    id: 'es-superposition',
    title: 'Superposition: forces add as vectors',
    builds: 'Coulomb\'s law gives the force between one pair of charges. With several charges, every pair still obeys Coulomb\'s law on its own, ignoring the others. The net force is just their vector sum.',
    big: 'The net electric force on a charge is the <b>vector sum</b> of the Coulomb forces from each other charge: \\(\\vec F_{net} = \\vec F_1 + \\vec F_2 + \\cdots\\). Add them by <b>components</b>, not by adding magnitudes, and use <b>symmetry</b> to spot components that cancel.',
    core: ['es-super'],
    lesson: 'u1-superposition',
    teach(el) {
      const H = 0.52;
      el.innerHTML = `
<p class="lead">Put a charge among several others and it feels a push or pull from each one at once. Each push is pure Coulomb's law; the trick is adding them up correctly.</p>
<ol>
<li>Find each force's <b>size</b> with \\(F = k|q_iq|/r_i^2\\) and its <b>direction</b> from like/unlike.</li>
<li>Break each force into \\(x\\) and \\(y\\) components.</li>
<li>Add the components: \\(F_x = \\sum F_{ix}\\), \\(F_y = \\sum F_{iy}\\). Then \\(F_{net} = \\sqrt{F_x^2 + F_y^2}\\).</li>
</ol>
<div class="sim" data-sim="sup">
  <canvas></canvas>
  <div class="sim-controls">
    <button class="btn small" data-p="0">Two equal +</button>
    <button class="btn small" data-p="1">+ and −</button>
    <button class="btn small" data-p="2">Three charges</button>
    <label><input type="checkbox" data-k="tt"> tip-to-tail</label>
    <label><input type="checkbox" data-k="cmp"> net-force components</label>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Drag the ringed +1 μC test charge (or any source charge, each ±2 μC; world 1 m wide). Thin arrows are the separate forces, the thick arrow is their vector sum, all on the same scale. Find the spot between two equal + charges where they cancel.</div>
</div>
<p><b>Symmetry saves work.</b> A test charge on the perpendicular bisector of two equal like charges feels forces whose sideways parts cancel; only the part along the bisector survives. At the exact midpoint, everything cancels.</p>
${call('mistake', 'Common mistake: adding magnitudes', 'Forces of 3 N and 4 N at right angles give 5 N, not 7 N. And 3 N right plus 4 N left is 1 N left. Only forces that point the same way add as plain numbers.')}
${call('ap', 'On the AP exam', 'Draw each force vector from the charge, label it, and state which components cancel by symmetry before computing anything. That reasoning earns points even without numbers.')}
${check('A test charge feels 6 N east from one charge and 8 N north from another. The net force is…', ['14 N', '10 N', '2 N', '48 N'], 1, 'Perpendicular forces: \\(\\sqrt{6^2 + 8^2} = 10\\) N, pointing north of east.')}
`;
      const host = el.querySelector('[data-sim="sup"]');
      const cv = host.querySelector('canvas');
      const ro = host.querySelector('.sim-readout');
      const k$ = q$(host);
      const PRE = [
        { src: [[0.32, 0.3, 2], [0.68, 0.3, 2]], t: [0.5, 0.17] },
        { src: [[0.32, 0.3, 2], [0.68, 0.3, -2]], t: [0.5, 0.17] },
        { src: [[0.3, 0.4, 2], [0.7, 0.4, 2], [0.5, 0.1, -2]], t: [0.52, 0.3] },
      ];
      let src = [], tq = { x: 0.5, y: 0.17, test: true };
      const load = (i) => { src = PRE[i].src.map(([x, y, q]) => ({ x, y, q })); tq.x = PRE[i].t[0]; tq.y = PRE[i].t[1]; };
      load(0);
      const LAB = ['F₁', 'F₂', 'F₃'];
      function forces() {
        return src.map((c) => {
          const dx = tq.x - c.x, dy = tq.y - c.y, r = Math.max(Math.hypot(dx, dy), 0.03);
          const F = (K * c.q * 1e-6 * 1e-6) / (r * r);
          return { fx: (F * dx) / r, fy: (F * dy) / r, mag: Math.abs(F), r };
        });
      }
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        const s = w, fs = forces();
        let nx = 0, ny = 0; fs.forEach((f) => { nx += f.fx; ny += f.fy; });
        let sc = 0.2 * s; // px per N
        const mx = Math.max(Math.hypot(nx, ny), ...fs.map((f) => f.mag)) * sc;
        if (mx > 0.14 * s) sc *= (0.14 * s) / mx;
        const tiny = 1e-9 * Math.max(...fs.map((f) => f.mag), 1e-30);
        if (Math.abs(nx) < tiny) nx = 0; if (Math.abs(ny) < tiny) ny = 0;
        const px = tq.x * s, py = tq.y * s;
        src.forEach((c, i) => {
          chargeDot(ctx, c.x * s, c.y * s, c.q, 14);
          text(ctx, `q${'₁₂₃'[i]}`, c.x * s, c.y * s + 26, { weight: 600, size: 12, color: col('--muted') });
        });
        if (k$('tt').checked) {
          let ax = px, ay = py;
          fs.forEach((f, i) => {
            const bx = ax + f.fx * sc, by = ay + f.fy * sc;
            ctx.save(); ctx.setLineDash([4, 4]); arrow(ctx, ax, ay, bx, by, rgba(src[i].q > 0 ? col('--pos') : col('--neg'), 0.6), 2, 8); ctx.restore();
            ax = bx; ay = by;
          });
        }
        fs.forEach((f, i) => {
          const c = src[i].q > 0 ? col('--pos') : col('--neg');
          const ex = px + f.fx * sc, ey = py + f.fy * sc;
          arrow(ctx, px, py, ex, ey, c, 2.2, 9);
          const L = Math.hypot(ex - px, ey - py) || 1;
          text(ctx, LAB[i], ex + ((ex - px) / L) * 12, ey + ((ey - py) / L) * 12, { color: c, weight: 700, size: 12 });
        });
        const nX = px + nx * sc, nY = py + ny * sc;
        if (k$('cmp').checked) {
          ctx.save(); ctx.setLineDash([3, 4]);
          arrow(ctx, px, py, nX, py, col('--muted'), 1.6, 7); arrow(ctx, nX, py, nX, nY, col('--muted'), 1.6, 7);
          ctx.restore();
        }
        arrow(ctx, px, py, nX, nY, col('--accent'), 4, 13);
        const Ln = Math.hypot(nX - px, nY - py);
        if (Ln > 8) text(ctx, 'F net', nX + ((nX - px) / Ln) * 22, nY + ((nY - py) / Ln) * 14, { color: col('--accent'), weight: 700 });
        ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2); ctx.strokeStyle = col('--accent'); ctx.lineWidth = 2; ctx.stroke();
        chargeDot(ctx, px, py, 1, 8);
        const fm = (v) => `${v < 0 ? '−' : ''}${sci(Math.abs(v), 2)}`;
        ro.innerHTML = fs.map((f, i) => `<span>${LAB[i]} = <b>${sci(f.mag, 2)} N</b></span>`).join('') +
          `<span>F<sub>x</sub> = <b>${fm(nx)} N</b></span><span>F<sub>y</sub> = <b>${fm(-ny)} N</b></span><span>|F<sub>net</sub>| = <b>${sci(Math.hypot(nx, ny), 2)} N</b></span>`;
      }
      const st = stage(cv, H, draw);
      st.draw();
      host.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { load(+b.dataset.p); st.request(); }));
      k$('tt').onchange = k$('cmp').onchange = () => st.request();
      drag(cv, (x, y) => {
        if (Math.hypot(tq.x * st.w - x, tq.y * st.w - y) < 20) return tq;
        for (const c of src) if (Math.hypot(c.x * st.w - x, c.y * st.w - y) < 18) return c;
        return null;
      }, (o, x, y) => {
        o.x = clamp(x / st.w, 0.03, 0.97); o.y = clamp(y / st.w, 0.03, H - 0.03);
        const others = o === tq ? src : [tq, ...src.filter((c) => c !== o)];
        for (const c of others) { const d = Math.hypot(o.x - c.x, o.y - c.y); if (d < 0.05) { const k = 0.05 / (d || 1e-6); o.x = c.x + (o.x - c.x) * k; o.y = c.y + (o.y - c.y) * k; } }
        st.request();
      });
      return () => st.destroy();
    },
    quiz: [
      {
        q: 'Two equal positive charges are fixed a distance apart. A positive test charge is placed exactly at the midpoint. The net force on the test charge is…',
        fig: SV(320, 90, sLine(40, 45, 280, 45, 'var(--border)', 1, '4 4') + sQ(60, 45, 1, 14, '+Q') + sQ(260, 45, 1, 14, '+Q') + sQ(160, 45, 1, 8) + sT(160, 75, 'test +q', { fs: 12, c: 'var(--muted)' })),
        opts: ['Zero', 'Toward the left charge', 'Directly up', 'Twice the force from one charge'],
        ans: 0,
        why: 'Each charge pushes the test charge away with the same size force (same charge, same distance), in opposite directions. They cancel.',
      },
      {
        q: 'Charges +Q and −Q are fixed as shown. A positive test charge at the midpoint feels a force of size F from each charge alone. The net force is…',
        fig: SV(320, 90, sLine(40, 45, 280, 45, 'var(--border)', 1, '4 4') + sQ(60, 45, 1, 14, '+Q') + sQ(260, 45, -1, 14, '−Q') + sQ(160, 45, 1, 8) + sT(160, 75, 'test +q', { fs: 12, c: 'var(--muted)' })),
        opts: ['2F, toward −Q', 'Zero', '2F, toward +Q', 'F, toward −Q'],
        ans: 0,
        why: '+Q pushes the test charge away (toward −Q) and −Q pulls it toward itself (also toward −Q). Same direction, so they add: 2F toward −Q.',
      },
      (rng) => {
        let a, b, s1, s2, net;
        do { a = rng.int(1, 4); b = rng.int(1, 6); s1 = rng.pick([1, -1]); s2 = rng.pick([1, -1]); net = 0.9 * a * s1 - 0.225 * b * s2; } while (Math.abs(net) < 0.05);
        const F1 = 0.9 * a, F2 = 0.225 * b;
        const dir = (v) => (v > 0 ? 'to the right' : 'to the left');
        const qs = (s, m) => `${s > 0 ? '+' : '−'}${m} μC`;
        const fmt = (v) => `${sig(Math.abs(v), 3)} N ${dir(v)}`;
        return {
          q: `Charge ${qs(s1, a)} is at x = 0 and charge ${qs(s2, b)} is at x = 0.30 m. What is the net force on a +1 μC charge at x = 0.10 m? (k = 9.0×10⁹ N·m²/C²)`,
          opts: uniq([fmt(net), fmt(-net), `${sig(F1 + F2, 3)} N ${dir(net)}`, `${sig(F1 + F2, 3)} N ${dir(-net)}`, fmt(net * 2)]),
          ans: 0,
          why: `From the first charge (0.10 m away): \\(F_1 = k(${a}\\times10^{-6})(10^{-6})/0.10^2 = ${sig(F1, 3)}\\) N, ${s1 > 0 ? 'pushing right' : 'pulling left'}. From the second (0.20 m away): \\(F_2 = ${sig(F2, 3)}\\) N, ${s2 > 0 ? 'pushing left' : 'pulling right'}. Net: ${fmt(net)}.`,
        };
      },
      (rng) => {
        let a, b; do { a = rng.int(2, 9); b = rng.int(2, 9); } while (a === b);
        const r = Math.sqrt(a * a + b * b), g = (v) => `${sig(v, 3)} N`;
        return {
          q: `A charge feels a ${a} N force to the east from one charge and a ${b} N force to the north from another. What is the size of the net force?`,
          opts: uniq([g(r), g(a + b), g(Math.abs(a - b)), g((a + b) / 2), g(a * b), g(r * 2)]),
          ans: 0,
          why: `Perpendicular forces add like the sides of a right triangle: \\(\\sqrt{${a}^2 + ${b}^2} = ${sig(r, 3)}\\) N. Adding magnitudes (${a + b} N) only works when the forces point the same way.`,
        };
      },
      {
        q: 'Four charges of equal size sit at the corners of a square: three are positive and one (bottom right) is negative. A positive test charge is at the center. Which way is the net force on it?',
        fig: SV(220, 200, `<rect x="40" y="30" width="140" height="140" style="fill:none;stroke:var(--border)" stroke-width="1.2" stroke-dasharray="4 4"/>` + sQ(40, 30, 1, 13) + sQ(180, 30, 1, 13) + sQ(40, 170, 1, 13) + sQ(180, 170, -1, 13) + sQ(110, 100, 1, 7) + sT(110, 124, 'test', { fs: 11, c: 'var(--muted)' })),
        opts: ['Toward the negative corner (bottom right)', 'Toward the top-left corner', 'Straight down', 'Zero'],
        ans: 0,
        why: 'Top-right and bottom-left push equally in opposite directions: they cancel. Top-left pushes the test charge toward bottom-right, and the negative charge pulls it toward bottom-right too. Net: toward the negative corner.',
      },
      {
        q: 'Charges A and B exert forces on each other. A third charge C is brought nearby. What happens to the force that A exerts on B?',
        opts: ['It is unchanged; C just adds its own separate force on B', 'It gets weaker because C shields B', 'It gets stronger because there is more charge around', 'It changes direction to point toward C'],
        ans: 0,
        why: 'Superposition: each pair interacts by Coulomb\'s law as if the others were not there. B\'s net force changes because C adds a new force, but A\'s force on B is the same.',
      },
      {
        q: 'Two equal positive charges sit at the base corners of an equilateral triangle, and a positive test charge is at the top corner. Which way is the net force on the test charge?',
        fig: SV(240, 180, `<path d="M50 150 L190 150 L120 29 Z" style="fill:none;stroke:var(--border)" stroke-width="1.2" stroke-dasharray="4 4"/>` + sQ(50, 150, 1, 13, '+Q', -20) + sQ(190, 150, 1, 13, '+Q', -20) + sQ(120, 29, 1, 8) + sT(150, 33, 'test +q', { a: 'start', fs: 12, c: 'var(--muted)' })),
        opts: ['Straight up', 'Straight down', 'Toward the left charge', 'Zero, by symmetry'],
        ans: 0,
        why: 'Each base charge pushes the test charge away along its side of the triangle. The horizontal components are equal and opposite and cancel; the upward components add. Net force: straight up.',
      },
      {
        q: 'Charges +q and +4q are a distance d apart. Where on the line between them could a third charge feel zero net force?',
        opts: ['d/3 from the +q charge', 'At the midpoint', 'd/3 from the +4q charge', 'Nowhere between them'],
        ans: 0,
        why: 'Equal pushes need \\(q/x^2 = 4q/(d-x)^2\\), so \\(d - x = 2x\\) and \\(x = d/3\\): closer to the smaller charge. Both push the third charge in opposite directions between them, so a zero point exists there.',
      },
      {
        q: 'A test charge experiences forces from three charges: 5 N east, 5 N west, and 3 N north. The net force is…',
        opts: ['3 N north', '13 N', '3 N south', 'Zero'],
        ans: 0,
        why: 'The east and west forces cancel exactly, leaving only the 3 N north force.',
      },
    ],
  };

  // =====================================================================
  // 6. The electric field
  // =====================================================================
  C['es-field'] = {
    id: 'es-field',
    title: 'The electric field',
    builds: 'Superposition says each source charge pushes on a test charge by Coulomb\'s law. Divide that push by the size of the test charge and what is left belongs to the sources and the location alone: the electric field.',
    big: 'The electric field is <b>force per unit charge</b>: \\(\\vec E = \\vec F/q_0\\) (N/C). It points the way a <b>positive</b> test charge would be pushed: away from + sources, toward − sources. A point charge makes \\(E = k|Q|/r^2\\). Any charge q placed in a field feels \\(\\vec F = q\\vec E\\): along E if positive, <b>opposite</b> E if negative.',
    core: ['es-field'],
    lesson: 'u1-field',
    teach(el) {
      const H = 0.52;
      el.innerHTML = `
<p class="lead">A charge changes the space around it even when nothing is there to feel it. The electric field is a map of that change: at every point, the force a charge <i>would</i> feel, per coulomb.</p>
<p>You know a field already: \\(g = 9.8\\) N/kg is force per kilogram near Earth. The electric field is force per <b>coulomb</b>:</p>
${eq('\\[ \\vec E = \\frac{\\vec F}{q_0} \\quad\\Longleftrightarrow\\quad \\vec F = q\\vec E, \\qquad E_{point} = k\\frac{|Q|}{r^2} \\]', 'where \\(E\\) = field (N/C); \\(q_0\\) = a small test charge placed at the point; \\(Q\\) = the source charge; \\(r\\) = distance from the source (m). Divide Coulomb\'s law by \\(q_0\\) and the test charge cancels out.')}
<div class="sim" data-sim="fld">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Source Q <input type="range" data-k="Q" min="-4" max="4" step="1" value="2"> <span data-k="Qv"></span></label>
    <label>Test q <input type="range" data-k="q" min="-3" max="3" step="1" value="1"> <span data-k="qv"></span></label>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Drag the ringed test charge (world 1 m wide). Gray arrows map E (darker = stronger). Change the test charge: F changes, and flips for a negative charge, but E stays exactly the same because it belongs to the source.</div>
</div>
${call('mistake', 'Common mistake: "E depends on the test charge"', 'Double the test charge and the force doubles, but \\(E = F/q_0\\) does not change. E is set by the <b>source</b> charges and the location, and it exists even when no test charge is there.')}
${call('ap', 'On the AP exam', 'State the field direction and the force direction separately: "E points right, so the electron is pushed left." Expect \\(E \\propto 1/r^2\\) ratio questions.')}
${check('At point P the field is 500 N/C east. A −2 μC charge placed at P feels a force of…', ['1×10⁻³ N east', '1×10⁻³ N west', '250 N west', '2.5×10⁻⁹ N east'], 1, '\\(F = |q|E = (2\\times10^{-6})(500) = 1\\times10^{-3}\\) N. Negative charge, so opposite to E: west.')}
`;
      const host = el.querySelector('[data-sim="fld"]');
      const cv = host.querySelector('canvas');
      const ro = host.querySelector('.sim-readout');
      const k$ = q$(host);
      const S = { x: 0.5, y: H / 2, q: 2 };
      const P = { x: 0.74, y: 0.14, q: 1 };
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        const s = w, gs = 0.055;
        if (S.q) {
          for (let gx = gs / 2; gx < 1; gx += gs) for (let gy = gs / 2; gy < H; gy += gs) {
            const dx = gx - S.x, dy = gy - S.y, r = Math.hypot(dx, dy);
            if (r < 0.06) continue;
            const sg = Math.sign(S.q), ux = (sg * dx) / r, uy = (sg * dy) / r;
            const a = clamp((0.012 * Math.abs(S.q)) / (r * r), 0.12, 0.85), L = 0.034 * s;
            arrow(ctx, gx * s - (ux * L) / 2, gy * s - (uy * L) / 2, gx * s + (ux * L) / 2, gy * s + (uy * L) / 2, rgba(col('--text'), a), 1.4, 6);
          }
        }
        chargeDot(ctx, S.x * s, S.y * s, S.q, 16);
        text(ctx, `Q = ${S.q > 0 ? '+' : ''}${S.q} nC`, S.x * s, S.y * s + 30, { weight: 600 });
        const dx = P.x - S.x, dy = P.y - S.y, r = Math.max(Math.hypot(dx, dy), 0.02), ux = dx / r, uy = dy / r;
        const E = (K * S.q * 1e-9) / (r * r); // signed along r̂
        const F = P.q * 1e-9 * E;
        const px = P.x * s, py = P.y * s;
        ctx.save(); ctx.setLineDash([4, 5]); ctx.strokeStyle = col('--muted'); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(S.x * s, S.y * s); ctx.lineTo(px, py); ctx.stroke(); ctx.restore();
        const nx = -uy, ny = ux, off = 7;
        if (E) {
          const L = Math.min(0.2 * s, 34 * Math.log(1 + Math.abs(E) / 40)), sg = Math.sign(E);
          arrow(ctx, px + nx * off, py + ny * off, px + nx * off + sg * ux * L, py + ny * off + sg * uy * L, col('--accent'), 3, 11);
          text(ctx, 'E', px + nx * (off + 12) + sg * ux * (L + 8), py + ny * (off + 12) + sg * uy * (L + 8), { color: col('--accent'), weight: 700, size: 14 });
        }
        if (F) {
          const L = Math.min(0.2 * s, 34 * Math.log(1 + Math.abs(F) / 4e-8)), sg = Math.sign(F), c = P.q > 0 ? col('--pos') : col('--neg');
          arrow(ctx, px - nx * off, py - ny * off, px - nx * off + sg * ux * L, py - ny * off + sg * uy * L, c, 3, 11);
          text(ctx, 'F', px - nx * (off + 12) + sg * ux * (L + 8), py - ny * (off + 12) + sg * uy * (L + 8), { color: c, weight: 700, size: 14 });
        }
        ctx.beginPath(); ctx.arc(px, py, 14, 0, Math.PI * 2); ctx.strokeStyle = col('--accent'); ctx.lineWidth = 2; ctx.stroke();
        chargeDot(ctx, px, py, P.q, 8);
        const dirE = E === 0 ? '' : E > 0 ? 'away from Q' : 'toward Q';
        const rel = !E || !P.q ? '' : P.q > 0 ? 'F points along E' : 'F points opposite E';
        ro.innerHTML = `<span>r = <b>${r.toFixed(2)} m</b></span><span>E = kQ/r² = <b>${sci(Math.abs(E), 3)} N/C</b> ${dirE}</span><span>F = qE = <b>${sci(Math.abs(F), 3)} N</b></span>${rel ? `<span>${rel}</span>` : ''}`;
      }
      const st = stage(cv, H, draw);
      const upd = () => {
        S.q = +k$('Q').value; P.q = +k$('q').value;
        k$('Qv').textContent = `${S.q > 0 ? '+' : ''}${S.q} nC`; k$('qv').textContent = `${P.q > 0 ? '+' : ''}${P.q} nC`;
        st.request();
      };
      k$('Q').oninput = k$('q').oninput = upd; upd(); st.draw();
      drag(cv, (x, y) => (Math.hypot(P.x * st.w - x, P.y * st.w - y) < 22 ? P : null), (o, x, y) => {
        o.x = clamp(x / st.w, 0.03, 0.97); o.y = clamp(y / st.w, 0.03, H - 0.03);
        const d = Math.hypot(o.x - S.x, o.y - S.y); if (d < 0.06) { const k = 0.06 / (d || 1e-6); o.x = S.x + (o.x - S.x) * k; o.y = S.y + (o.y - S.y) * k; }
        st.request();
      });
      return () => st.destroy();
    },
    quiz: [
      (rng) => {
        const a = rng.int(1, 9), rc = rng.pick([10, 20, 30, 40, 60]), r = rc / 100, E = (K * a * 1e-9) / (r * r);
        return {
          q: `What is the electric field strength ${rc} cm from a point charge of +${a} nC? (k = 9.0×10⁹ N·m²/C²)`,
          opts: uniq([`${N(E, 3)} N/C`, `${N(E * r, 3)} N/C`, `${N(E / 1e4, 3)} N/C`, `${N(E * 2, 3)} N/C`, `${N(E / 2, 3)} N/C`]),
          ans: 0,
          why: `\\(E = k|Q|/r^2 = (9.0\\times10^9)(${a}\\times10^{-9})/(${r})^2 = ${N(E, 3)}\\) N/C, pointing away from the positive charge.`,
        };
      },
      (rng) => {
        const E = rng.pick([200, 400, 500, 800, 1500, 3000]), q = rng.int(2, 8), F = E * q * 1e-6;
        const neg = rng.pick([true, false]), dir = neg ? 'west' : 'east', odir = neg ? 'east' : 'west';
        return {
          q: `The electric field at point P is ${E} N/C to the east. A ${neg ? '−' : '+'}${q} μC charge is placed at P. What force does it feel?`,
          opts: uniq([`${N(F)} N ${dir}`, `${N(F)} N ${odir}`, `${N(E / (q * 1e-6))} N ${dir}`, `${N((q * 1e-6) / E)} N ${dir}`, `${N(F * 2)} N ${dir}`]),
          ans: 0,
          why: `\\(F = |q|E = (${q}\\times10^{-6})(${E}) = ${N(F)}\\) N. ${neg ? 'A negative charge is pushed opposite to E: west.' : 'A positive charge is pushed along E: east.'}`,
        };
      },
      {
        q: 'The field at a point is measured with a +1 nC test charge. The test charge is replaced by a +2 nC test charge at the same point. Now…',
        opts: ['The force doubles and the field is unchanged', 'The force and the field both double', 'The field halves and the force is unchanged', 'Both stay the same'],
        ans: 0,
        why: 'F = qE, so doubling q doubles F. E = F/q is a property of the source charges and the location, so it does not change.',
      },
      {
        q: 'Point P is to the right of a negative point charge, as shown. Which way does the electric field at P point?',
        fig: SV(300, 80, sQ(70, 40, -1, 16, '−Q', 32) + `<circle cx="220" cy="40" r="4" style="fill:var(--text)"/>` + sT(220, 64, 'P', { fw: 700 }) + sLine(90, 40, 210, 40, 'var(--border)', 1, '4 4')),
        opts: ['Left, toward the charge', 'Right, away from the charge', 'Up', 'There is no field at P because no charge is there'],
        ans: 0,
        why: 'E points the way a positive test charge would be pushed. A positive charge is attracted to −Q, so E at P points left, toward the charge. The field exists whether or not a charge sits at P.',
      },
      {
        q: 'The field 10 cm from a point charge has size E. What is the field 30 cm from the same charge?',
        opts: ['E/9', 'E/3', '3E', 'E'],
        ans: 0,
        why: 'E ∝ 1/r². Tripling r divides E by 3² = 9.',
      },
      {
        q: 'The arrow shows the electric field at point P. An electron is released from rest at P. Which way does it start to accelerate?',
        fig: SV(280, 90, `<circle cx="100" cy="45" r="5" style="fill:var(--text)"/>` + sT(100, 72, 'P', { fw: 700 }) + sA(105, 45, 200, 45, 'var(--accent)', 3, 11) + sT(215, 50, 'E', { a: 'start', fw: 700, c: 'var(--accent)' })),
        opts: ['Left, opposite the field', 'Right, along the field', 'It stays at rest', 'Up, perpendicular to the field'],
        ans: 0,
        why: 'F = qE with q negative, so the force on the electron is opposite to E: to the left. It accelerates in the direction of the net force.',
      },
      {
        q: 'Which is a correct unit for electric field?',
        opts: ['N/C', 'N·C', 'C/N', 'N·m²/C²'],
        ans: 0,
        why: 'E = F/q: newtons per coulomb. (N·m²/C² is the unit of k.)',
      },
      {
        q: 'A proton and an electron are placed, one at a time, at the same point in an electric field. Which is true?',
        opts: ['The forces are equal in size and opposite in direction; the electron has the larger acceleration', 'The forces are equal and in the same direction', 'The proton feels a larger force because it is more massive', 'Both have the same acceleration'],
        ans: 0,
        why: 'Both have |q| = e, so |F| = eE for each, in opposite directions. The electron is about 1800 times less massive, so a = F/m is far larger for it.',
      },
      {
        q: 'A small object with charge +4 μC feels a force of 0.02 N downward at point P. What is the electric field at P?',
        opts: ['5000 N/C downward', '5000 N/C upward', '8×10⁻⁸ N/C downward', '200 N/C downward'],
        ans: 0,
        why: '\\(E = F/q = 0.02/(4\\times10^{-6}) = 5000\\) N/C. For a positive charge, E points in the same direction as F: downward.',
      },
    ],
  };

  // =====================================================================
  // 7. Field lines and fields of several charges
  // =====================================================================
  const FIG_UNEQ = linesFig(340, 170, [{ x: 120, y: 85, q: 2 }, { x: 220, y: 85, q: -1 }], 6, ['A', 'B'], true);
  const FIG_LIKE = linesFig(340, 170, [{ x: 120, y: 85, q: 1 }, { x: 220, y: 85, q: 1 }], 8, ['A', 'B'], true);
  C['es-field-lines'] = {
    id: 'es-field-lines',
    title: 'Field lines and fields of several charges',
    builds: 'One point charge makes a field \\(kQ/r^2\\). With several charges, the fields add as vectors, exactly as forces did in superposition. Field lines draw that summed field in one picture.',
    big: 'Fields from several charges <b>add as vectors</b>: \\(\\vec E_{net} = \\vec E_1 + \\vec E_2 + \\cdots\\). Field lines <b>start on + and end on −</b>, point along E, are <b>denser where E is stronger</b>, have a count proportional to each charge, and <b>never cross</b>.',
    core: ['es-lines', 'es-fv'],
    lesson: 'u1-field-lines',
    teach(el) {
      const H = 0.56;
      el.innerHTML = `
<p class="lead">Arrows at every point get cluttered. Field lines are the cleaner picture: continuous curves that follow the field, so one glance shows both direction and strength.</p>
<p>First, the physics: at any point, each charge contributes its own \\(\\vec E_i\\) (size \\(k|q_i|/r_i^2\\), away from +, toward −), and the net field is their <b>vector sum</b>. Field lines are drawn to follow that net field.</p>
<ol>
<li>Lines <b>start on +</b> charges and <b>end on −</b> charges (or run off to infinity).</li>
<li>E at a point is <b>tangent</b> to the line there, in the direction of the arrows.</li>
<li><b>Denser lines = stronger field.</b></li>
<li>Number of lines ∝ size of the charge.</li>
<li>Lines <b>never cross</b>: the field has only one direction at each point.</li>
</ol>
<div class="sim" data-sim="fl">
  <canvas></canvas>
  <div class="sim-controls">
    <label>q₁ <input type="range" data-k="q1" min="-3" max="3" step="1" value="1"> <span data-k="q1v"></span></label>
    <label>q₂ <input type="range" data-k="q2" min="-3" max="3" step="1" value="-1"> <span data-k="q2v"></span></label>
    <button class="btn small" data-p="0">Dipole</button>
    <button class="btn small" data-p="1">Like pair</button>
    <button class="btn small" data-p="2">+2 and −1</button>
    <label><input type="checkbox" data-k="lines" checked> field lines</label>
    <label><input type="checkbox" data-k="vec"> vector grid</label>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Drag the charges (in nC; world 1 m wide) or the ringed probe. At the probe, thin arrows are E₁ and E₂ from each charge alone; the thick arrow is their vector sum, which is always tangent to the field line through that point.</div>
</div>
<p><b>Patterns to know.</b> Dipole (+ and −): lines arc from + to −, and between them the two fields point the same way and add. Like pair: lines bend away from each other, and at the midpoint of equal charges the fields cancel (E = 0). For unequal unlike charges, E = 0 only <i>outside</i>, on the side of the smaller charge.</p>
${call('mistake', 'Common mistake: field lines are paths', 'A field line shows the direction of the <b>force</b> at each point, not the path a charge follows. A charge released from rest starts along the line, but once moving, its velocity carries it off a curved line.')}
${call('ap', 'On the AP exam', 'Expect to sketch lines for two charges, rank field strength at points by line density, and read the signs and relative sizes of charges from a picture (lines leaving = positive; more lines = more charge).')}
${check('Two equal positive charges are a distance d apart. At the midpoint, the field is…', ['Zero', '\\(8kq/d^2\\)', '\\(4kq/d^2\\) toward one charge', 'Perpendicular to the line joining them'], 0, 'The two fields have equal size and point in opposite directions (each away from its own charge), so they cancel. For +q and −q they would add to \\(8kq/d^2\\).')}
`;
      const host = el.querySelector('[data-sim="fl"]');
      const cv = host.querySelector('canvas');
      const ro = host.querySelector('.sim-readout');
      const k$ = q$(host);
      const ch = [{ x: 0.36, y: H / 2, q: 1 }, { x: 0.64, y: H / 2, q: -1 }];
      const pr = { x: 0.5, y: 0.12, probe: true };
      const PRE = [[1, -1], [1, 1], [2, -1]];
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        const s = w, act = ch.filter((c) => c.q);
        if (k$('vec').checked && act.length) {
          const gs = 0.05;
          for (let gx = gs / 2; gx < 1; gx += gs) for (let gy = gs / 2; gy < H; gy += gs) {
            if (act.some((c) => Math.hypot(gx - c.x, gy - c.y) < 0.04)) continue;
            const [ex, ey] = fieldRel(act, gx, gy), m = Math.hypot(ex, ey);
            if (!m) continue;
            const a = clamp(0.01 * m, 0.1, 0.8), L = 0.03 * s;
            arrow(ctx, gx * s - (ex / m) * L / 2, gy * s - (ey / m) * L / 2, gx * s + (ex / m) * L / 2, gy * s + (ey / m) * L / 2, rgba(col('--text'), a), 1.3, 6);
          }
        }
        if (k$('lines').checked && act.length) {
          const lines = traceLines(act, { W: 1, H, lpc: 10, ds: 0.005, r0: 0.02, stop: 0.016, max: 1200 });
          ctx.strokeStyle = rgba(col('--text'), 0.55); ctx.lineWidth = 1.3;
          for (const L of lines) {
            const p = L.pts;
            ctx.beginPath(); ctx.moveTo(p[0] * s, p[1] * s);
            for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] * s, p[i + 1] * s);
            ctx.stroke();
            const n = p.length / 2, j = Math.min(Math.floor(n / 2), 24);
            if (j + 1 < n) {
              let x1 = p[2 * j] * s, y1 = p[2 * j + 1] * s, x2 = p[2 * j + 2] * s, y2 = p[2 * j + 3] * s;
              if (L.dir < 0) { [x1, x2] = [x2, x1]; [y1, y2] = [y2, y1]; }
              if (x2 > 0 && x2 < w && y2 > 0 && y2 < h) { const dx = x2 - x1, dy = y2 - y1, m = Math.hypot(dx, dy) || 1; arrow(ctx, x2 - (dx / m) * 8, y2 - (dy / m) * 8, x2 + (dx / m) * 2, y2 + (dy / m) * 2, rgba(col('--text'), 0.75), 1.3, 7); }
            }
          }
        }
        ch.forEach((c, i) => {
          chargeDot(ctx, c.x * s, c.y * s, c.q, 10 + 3 * Math.abs(c.q));
          const lb = `q${i ? '₂' : '₁'} = ${c.q > 0 ? '+' : ''}${c.q}`; ctx.font = '600 12px Inter, system-ui, sans-serif'; tag(ctx, lb, c.x * s - (ctx.measureText(lb).width + 12) / 2, c.y * s + 14 + 3 * Math.abs(c.q), { size: 12 });
        });
        // probe: E1, E2 and their sum (N/C), shared scale
        const Es = ch.map((c) => {
          const dx = pr.x - c.x, dy = pr.y - c.y, r = Math.max(Math.hypot(dx, dy), 0.02), E = (K * c.q * 1e-9) / (r * r);
          return [(E * dx) / r, (E * dy) / r];
        });
        const nx = Es[0][0] + Es[1][0], ny = Es[0][1] + Es[1][1];
        let sc = (0.1 * s) / 400;
        const mx = Math.max(Math.hypot(nx, ny), ...Es.map((e) => Math.hypot(e[0], e[1]))) * sc;
        if (mx > 0.22 * s) sc *= (0.22 * s) / mx;
        const px = pr.x * s, py = pr.y * s;
        Es.forEach((e, i) => {
          if (!ch[i].q) return;
          const c = ch[i].q > 0 ? col('--pos') : col('--neg');
          const ex = px + e[0] * sc, ey = py + e[1] * sc;
          arrow(ctx, px, py, ex, ey, c, 2, 8);
          const L = Math.hypot(ex - px, ey - py) || 1;
          text(ctx, i ? 'E₂' : 'E₁', ex + ((ex - px) / L) * 11, ey + ((ey - py) / L) * 11, { color: c, weight: 700, size: 12 });
        });
        arrow(ctx, px, py, px + nx * sc, py + ny * sc, col('--accent'), 4, 12);
        { const Ln = Math.hypot(nx, ny) * sc; if (Ln > 10) text(ctx, 'E net', px + (nx * sc / Ln) * (Ln + 20), py + (ny * sc / Ln) * (Ln + 12), { color: col('--accent'), weight: 700, size: 12 }); }
        ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.strokeStyle = col('--accent'); ctx.lineWidth = 2; ctx.stroke();
        const En = Math.hypot(nx, ny);
        ro.innerHTML = `<span>E₁ = <b>${sci(Math.hypot(...Es[0]), 3)} N/C</b></span><span>E₂ = <b>${sci(Math.hypot(...Es[1]), 3)} N/C</b></span><span>E<sub>net</sub> = <b>${sci(En, 3)} N/C</b> (vector sum)</span>`;
      }
      const st = stage(cv, H, draw);
      const upd = () => {
        ch[0].q = +k$('q1').value; ch[1].q = +k$('q2').value;
        k$('q1v').textContent = `${ch[0].q > 0 ? '+' : ''}${ch[0].q} nC`; k$('q2v').textContent = `${ch[1].q > 0 ? '+' : ''}${ch[1].q} nC`;
        st.request();
      };
      k$('q1').oninput = k$('q2').oninput = upd;
      k$('lines').onchange = k$('vec').onchange = () => st.request();
      host.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => {
        const [a, c] = PRE[+b.dataset.p];
        k$('q1').value = a; k$('q2').value = c;
        ch[0].x = 0.36; ch[1].x = 0.64; ch[0].y = ch[1].y = H / 2;
        upd();
      }));
      upd(); st.draw();
      drag(cv, (x, y) => {
        if (Math.hypot(pr.x * st.w - x, pr.y * st.w - y) < 16) return pr;
        for (const c of ch) if (Math.hypot(c.x * st.w - x, c.y * st.w - y) < 20) return c;
        return null;
      }, (o, x, y) => {
        o.x = clamp(x / st.w, 0.03, 0.97); o.y = clamp(y / st.w, 0.03, H - 0.03);
        const others = o === pr ? ch : [pr, ...ch.filter((c) => c !== o)];
        for (const c of others) { const d = Math.hypot(o.x - c.x, o.y - c.y); if (d < 0.05) { const k = 0.05 / (d || 1e-6); o.x = c.x + (o.x - c.x) * k; o.y = c.y + (o.y - c.y) * k; } }
        st.request();
      });
      return () => st.destroy();
    },
    quiz: [
      {
        q: 'The field-line pattern of two charges A and B is shown. Which statement is correct?',
        fig: FIG_UNEQ,
        opts: ['A is positive, B is negative, and |q<sub>A</sub>| > |q<sub>B</sub>|', 'A is negative, B is positive, and |q<sub>A</sub>| > |q<sub>B</sub>|', 'A is positive, B is negative, and |q<sub>A</sub>| = |q<sub>B</sub>|', 'Both are positive'],
        ans: 0,
        why: 'Lines leave A (positive) and enter B (negative). More lines touch A than B, and line count is proportional to charge, so A has the larger magnitude. The extra lines from A run off to infinity.',
      },
      {
        q: 'Field lines around a single point charge are shown. Rank the field strength at points X, Y and Z.',
        fig: SV(300, 170, (() => {
          let s = '';
          for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + 0.13; s += sLine(150 + 16 * Math.cos(a), 85 + 16 * Math.sin(a), 150 + 170 * Math.cos(a), 85 + 170 * Math.sin(a), 'var(--muted)', 1.2); }
          s += sQ(150, 85, 1, 12);
          [[178, 72, 'X'], [215, 60, 'Y'], [262, 40, 'Z']].forEach(([x, y, l]) => { s += `<circle cx="${x}" cy="${y}" r="4" style="fill:var(--accent)"/>` + sT(x, y - 9, l, { fw: 700 }); });
          return `<rect x="0" y="0" width="300" height="170" style="fill:none"/>` + s;
        })()),
        opts: ['E<sub>X</sub> > E<sub>Y</sub> > E<sub>Z</sub>', 'E<sub>Z</sub> > E<sub>Y</sub> > E<sub>X</sub>', 'E<sub>X</sub> = E<sub>Y</sub> = E<sub>Z</sub>', 'E<sub>Y</sub> > E<sub>X</sub> > E<sub>Z</sub>'],
        ans: 0,
        why: 'Lines are most crowded near the charge and spread out farther away. Denser lines mean a stronger field, consistent with E ∝ 1/r².',
      },
      {
        q: 'Why can two electric field lines never cross?',
        opts: ['The field has only one direction at each point', 'Lines repel each other', 'Charges would pile up at the crossing', 'Crossing lines would make the field zero there'],
        ans: 0,
        why: 'The net field at a point is a single vector. At a crossing, the field would have to point along two different lines at once.',
      },
      {
        q: 'The pattern shows field lines for two charges A and B (signs hidden). What must be true?',
        fig: FIG_LIKE,
        opts: ['A and B are both positive and equal in size', 'A is positive and B is negative', 'Both are negative', 'A and B are equal and opposite'],
        ans: 0,
        why: 'Lines leave both charges (arrows point outward) and bend away from each other, never connecting A to B: a like pair. The pattern is symmetric with equal line counts, so the charges are equal.',
      },
      (rng) => {
        const q = rng.int(1, 6), dc = rng.pick([10, 20, 30, 40]), d = dc / 100, E8 = (8 * K * q * 1e-9) / (d * d);
        return {
          q: `Charges +${q} nC and −${q} nC are ${dc} cm apart. What is the field strength at the midpoint between them? (k = 9.0×10⁹ N·m²/C²)`,
          opts: uniq([`${N(E8, 3)} N/C, toward the negative charge`, '0 N/C', `${N(E8 / 2, 3)} N/C, toward the negative charge`, `${N(E8 / 4, 3)} N/C, toward the negative charge`, `${N(E8, 3)} N/C, toward the positive charge`]),
          ans: 0,
          why: `Each charge is d/2 away and makes \\(kq/(d/2)^2 = 4kq/d^2\\). Both fields point toward −q (away from +, toward −), so they add: \\(E = 8kq/d^2 = ${N(E8, 3)}\\) N/C.`,
        };
      },
      {
        q: 'Charge +Q is at x = 0 and charge −4Q is at x = d. Where on the x-axis is the electric field zero?',
        opts: ['x = −d', 'x = d/3', 'x = d/2', 'x = 2d'],
        ans: 0,
        why: 'Between unlike charges both fields point the same way, so E = 0 must be outside, on the side of the smaller charge. \\(kQ/x^2 = 4kQ/(x+d)^2\\) gives \\(x + d = 2x\\), so x = d to the left of +Q: x = −d.',
      },
      {
        q: 'A small positive charge is released from rest on a curved field line. Which describes its motion?',
        opts: ['It starts moving along the line, but in general does not follow the curved line', 'It follows the field line exactly', 'It moves perpendicular to the field line', 'It stays at rest because field lines show where charges cannot go'],
        ans: 0,
        why: 'The force (and so the initial acceleration) is tangent to the field line. Once the charge is moving, its velocity carries it off a curved line, like a projectile not following the direction of g.',
      },
      (rng) => {
        let a, b; do { a = rng.pick([100, 200, 300, 400, 500, 600]); b = rng.pick([100, 200, 300, 400, 500, 600]); } while (a === b);
        const mode = rng.pick(['opp', 'perp', 'same']);
        const g = (v) => `${sig(v, 3)} N/C`;
        const right = mode === 'opp' ? Math.abs(a - b) : mode === 'same' ? a + b : Math.hypot(a, b);
        const dB = mode === 'opp' ? 'to the left' : mode === 'same' ? 'to the right' : 'upward';
        return {
          q: `At point P, charge A alone would make a field of ${a} N/C to the right, and charge B alone would make ${b} N/C ${dB}. What is the size of the net field at P?`,
          opts: uniq([g(right), g(a + b), g(Math.abs(a - b)), g(Math.hypot(a, b)), g((a + b) / 2), g(a * 2), g(b * 2)]),
          ans: 0,
          why: mode === 'opp' ? `Opposite directions subtract: |${a} − ${b}| = ${right} N/C.` : mode === 'same' ? `Same direction: the fields simply add, ${a} + ${b} = ${right} N/C.` : `Perpendicular fields add like a right triangle: \\(\\sqrt{${a}^2 + ${b}^2} = ${sig(right, 3)}\\) N/C.`,
        };
      },
      {
        q: 'In a field-line diagram, 12 lines leave charge A. Six of them end on charge B and the other six run off to infinity. No other lines touch B. If A has charge +6 μC, what is B?',
        opts: ['−3 μC', '+3 μC', '−6 μC', '−12 μC'],
        ans: 0,
        why: 'Lines end on negative charges, and the number of lines touching a charge is proportional to its size: 6 lines is half of 12, so B is half the size of A and negative.',
      },
    ],
  };
})();
