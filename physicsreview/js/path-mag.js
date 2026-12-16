// Mastery path · Magnetism and induction: concept content. See path-engine.js for the contract.
(function () {
  'use strict';
  const C = window.PR_PATH_CONCEPTS;
  const { col, clamp, rgba, eq, call, check, arrow, text, tag, roundRect, axes, plot, stage, loop, drag } = window.PRKit;
  const q$ = (host) => (k) => host.querySelector(`[data-k="${k}"]`);
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MU0 = 4 * Math.PI * 1e-7, QE = 1.6e-19, MP = 1.67e-27;
  // Self-contained number formatting (quiz generators also run outside the browser, without a global PR).
  const sig = (x, n = 3) => String(Number(Number(x).toPrecision(n)));
  function fsci(x, n = 3) {
    if (x === 0) return '0';
    if (!isFinite(x)) return '∞';
    const ax = Math.abs(x), minus = (v) => String(v).replace('-', '−');
    if (ax >= 0.01 && ax < 1e4) return minus(sig(x, n));
    let e = Math.floor(Math.log10(ax)), m = Number(sig(x / Math.pow(10, e), n));
    if (Math.abs(m) >= 10) { m = Number(sig(m / 10, n)); e += 1; }
    return `${minus(m)}×10<sup>${minus(e)}</sup>`;
  }

  // ---------- shared canvas helpers ----------
  const simBox = (k, controls, caption) => `<div class="sim" data-sim="${k}"><canvas></canvas><div class="sim-controls">${controls}</div><div class="sim-readout" data-k="ro"></div><div class="sim-caption">${caption}</div></div>`;
  // Field into (dir < 0) or out of (dir > 0) the page, drawn as a grid of × or •.
  function fieldMarks(ctx, x0, y0, w, h, dir, gap = 34, alpha = 0.45, k = 4) {
    ctx.strokeStyle = rgba(col('--muted'), alpha); ctx.fillStyle = rgba(col('--muted'), alpha); ctx.lineWidth = 1.4;
    for (let y = y0 + gap / 2; y < y0 + h; y += gap) for (let x = x0 + gap / 2; x < x0 + w; x += gap) {
      if (dir < 0) { ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(x, y, k * 0.6, 0, 7); ctx.fill(); }
    }
  }
  // Out-of-page (⊙) or into-page (⊗) symbol.
  function zSymbol(ctx, x, y, r, out, color) {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    if (out) { ctx.beginPath(); ctx.arc(x, y, r * 0.28, 0, 7); ctx.fill(); }
    else { const k = r * 0.6; ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke(); }
  }
  function charge(ctx, x, y, q, r = 11) {
    ctx.fillStyle = q > 0 ? col('--pos') : col('--neg');
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); if (q > 0) { ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5); } ctx.stroke();
  }
  // Bar magnet from x0 to x1, centred on y. leftN: the left end is north.
  function barMagnet(ctx, x0, x1, y, hgt, leftN) {
    const m = (x0 + x1) / 2;
    ctx.fillStyle = leftN ? col('--pos') : col('--neg'); roundRect(ctx, x0, y - hgt / 2, m - x0, hgt, 5); ctx.fill();
    ctx.fillStyle = leftN ? col('--neg') : col('--pos'); roundRect(ctx, m, y - hgt / 2, x1 - m, hgt, 5); ctx.fill();
    text(ctx, leftN ? 'N' : 'S', (x0 + m) / 2, y, { color: '#fff', size: 17, weight: 700 });
    text(ctx, leftN ? 'S' : 'N', (m + x1) / 2, y, { color: '#fff', size: 17, weight: 700 });
  }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dir8 = (ux, uy) => ['right', 'up and to the right', 'up', 'up and to the left', 'left', 'down and to the left', 'down', 'down and to the right'][((Math.round(Math.atan2(-uy, ux) / (Math.PI / 4)) % 8) + 8) % 8];

  // ---------- shared SVG helpers for quiz figures (theme-aware via CSS vars in style attributes) ----------
  const r1 = (v) => Math.round(v * 10) / 10;
  const svg = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg" style="font-family:Inter,system-ui,sans-serif">${body}</svg>`;
  const sT = (x, y, s, o = {}) => `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${o.a || 'middle'}" dominant-baseline="middle" style="fill:${o.c || 'var(--text)'};font-size:${o.s || 13}px;font-weight:${o.w || 600}">${s}</text>`;
  function sA(x1, y1, x2, y2, c = 'var(--text)', lw = 2, hd = 9) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, bx = x2 - ux * hd, by = y2 - uy * hd, k = hd * 0.5;
    return `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(bx + ux)}" y2="${r1(by + uy)}" style="stroke:${c};stroke-width:${lw};stroke-linecap:round"/>` +
      `<polygon points="${r1(x2)},${r1(y2)} ${r1(bx - uy * k)},${r1(by + ux * k)} ${r1(bx + uy * k)},${r1(by - ux * k)}" style="fill:${c}"/>`;
  }
  const sLine = (x1, y1, x2, y2, c = 'var(--text)', lw = 2, dash) => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" style="stroke:${c};stroke-width:${lw}${dash ? ';stroke-dasharray:' + dash : ''}"/>`;
  const sIn = (x, y, r = 8, c = 'var(--text)') => { const k = r * 0.62; return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" style="fill:var(--surface);stroke:${c};stroke-width:1.8"/><path d="M${r1(x - k)} ${r1(y - k)}L${r1(x + k)} ${r1(y + k)}M${r1(x + k)} ${r1(y - k)}L${r1(x - k)} ${r1(y + k)}" style="stroke:${c};stroke-width:1.8"/>`; };
  const sOut = (x, y, r = 8, c = 'var(--text)') => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" style="fill:var(--surface);stroke:${c};stroke-width:1.8"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 0.3)}" style="fill:${c}"/>`;
  function sGrid(x0, y0, w, h, gap, into, skip) {
    let s = '';
    for (let y = y0 + gap / 2; y < y0 + h; y += gap) for (let x = x0 + gap / 2; x < x0 + w; x += gap) {
      if (skip && skip(x, y)) continue;
      s += into ? `<path d="M${r1(x - 3.5)} ${r1(y - 3.5)}L${r1(x + 3.5)} ${r1(y + 3.5)}M${r1(x + 3.5)} ${r1(y - 3.5)}L${r1(x - 3.5)} ${r1(y + 3.5)}" style="stroke:var(--muted);stroke-width:1.4"/>` : `<circle cx="${r1(x)}" cy="${r1(y)}" r="2.3" style="fill:var(--muted)"/>`;
    }
    return s;
  }
  const sQ = (x, y, sign, r = 10) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:var(${sign > 0 ? '--pos' : '--neg'})"/><path d="M${x - 5} ${y}L${x + 5} ${y}${sign > 0 ? `M${x} ${y - 5}L${x} ${y + 5}` : ''}" style="stroke:#fff;stroke-width:2.2"/>`;
  const sMag = (x, y, w, h, leftN) => `<rect x="${x}" y="${y}" width="${w / 2}" height="${h}" rx="4" style="fill:var(${leftN ? '--pos' : '--neg'})"/><rect x="${x + w / 2}" y="${y}" width="${w / 2}" height="${h}" rx="4" style="fill:var(${leftN ? '--neg' : '--pos'})"/>` +
    sT(x + w / 4, y + h / 2, leftN ? 'N' : 'S', { c: '#fff', s: 15, w: 700 }) + sT(x + (3 * w) / 4, y + h / 2, leftN ? 'S' : 'N', { c: '#fff', s: 15, w: 700 });
  const sRect = (x, y, w, h, c = 'var(--text)', fill = 'none', lw = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" style="fill:${fill};stroke:${c};stroke-width:${lw}"/>`;

  // Numeric question: correct value first, then distractors from factors, deduplicated after formatting.
  function numQ(q, val, factors, fmt, why, fig) {
    const opts = [fmt(val)];
    for (const f of factors.concat([10, 0.1, 3, 1 / 3, 5, 0.2, 7, 0.5, 2])) {
      if (opts.length >= 4) break;
      const s = fmt(val * f);
      if (!opts.includes(s)) opts.push(s);
    }
    return fig ? { q, fig, opts, ans: 0, why } : { q, opts, ans: 0, why };
  }
  const u = (unit) => (x) => `${fsci(x, 2)} ${unit}`;

  // =====================================================================
  // 27. Magnets and magnetic fields
  // =====================================================================
  C['mg-magnets'] = {
    id: 'mg-magnets',
    title: 'Magnets and magnetic fields',
    builds: 'The circuits section was all about charge <b>moving</b> through wires. Inside every atom, electrons are moving too, and moving charge makes a new kind of field: the magnetic field.',
    big: 'Every magnet has a <b>north and a south pole</b>. Field lines leave N, enter S, and close back on themselves inside the magnet: they are <b>closed loops</b>. There are <b>no magnetic monopoles</b>: cut a magnet and you get two magnets.',
    core: ['m-poles', 'm-domains'],
    lesson: 'u3-magnets',
    teach(el) {
      el.innerHTML = `
<p class="lead">Electric field lines start on + charges and end on − charges. Magnetic field lines never start or end anywhere. That one difference tells you almost everything about magnets.</p>
<p>A magnet has a <b>north</b> pole and a <b>south</b> pole; like poles repel and unlike poles attract. The space around it holds a <b>magnetic field</b> \\(\\vec B\\), measured in teslas (T). A compass needle is a tiny magnet whose north end swings to point <b>along</b> \\(\\vec B\\).</p>
<p>Outside the magnet, field lines go from <b>N to S</b>. Inside, they run from S back to N, so every line is a <b>closed loop</b>. The lines crowd together near the poles, where the field is strongest.</p>
${simBox('mag', `<label><input type="checkbox" data-k="lines" checked> Field arrows</label><button class="btn small" data-k="flip">Flip the magnet</button><button class="btn small" data-k="cut">Cut it in half</button>`,
  'Drag the compass. Its red end is north and always lines up with the field. Then cut the magnet: each half has its own N and S, and a strong field appears across the gap.')}
<p><b>No monopoles.</b> A magnet's field comes from moving electrons in every atom, and each tiny current loop has a north side and a south side. Cutting the magnet just gives you smaller collections of loops, so every piece has both poles.</p>
<p><b>Domains.</b> In iron, nickel and cobalt (<b>ferromagnetic</b> materials) the atomic magnets line up in regions called domains. In an unmagnetized nail the domains point every which way and cancel. A nearby magnet makes the aligned domains grow, so the nail becomes a magnet and is pulled in.</p>
<div class="pp-fig" style="display:flex;justify-content:center">${svg(340, 120, (() => {
        let s = sT(80, 14, 'unmagnetized: random', { c: 'var(--muted)', s: 12 }) + sT(260, 14, 'magnetized: aligned', { c: 'var(--muted)', s: 12 });
        const ang = [20, 160, 250, 95, 300, 200, 45, 130, 340, 270, 75, 185];
        for (let i = 0; i < 12; i++) {
          const cx = 25 + (i % 4) * 37, cy = 42 + Math.floor(i / 4) * 30, a = (ang[i] * Math.PI) / 180;
          s += sA(cx - 12 * Math.cos(a), cy + 12 * Math.sin(a), cx + 12 * Math.cos(a), cy - 12 * Math.sin(a), 'var(--accent)', 2, 7);
          const dx = 205 + (i % 4) * 37;
          s += sA(dx - 12, cy, dx + 12, cy, 'var(--accent)', 2, 7);
        }
        return s + sRect(8, 26, 146, 88, 'var(--border)', 'none', 1.5) + sRect(188, 26, 146, 88, 'var(--border)', 'none', 1.5);
      })())}</div>
${call('mistake', 'Common mistake', 'Thinking a magnet attracts every metal, or that it pulls on a charged object sitting still. Only ferromagnetic materials (iron, nickel, cobalt) are strongly attracted, and a magnet exerts <b>no</b> force on a stationary charge.')}
${check('The north end of a compass is placed just to the right of a bar magnet whose <b>south</b> pole is on the right. The compass north end points…', ['away from the magnet (right)', 'toward the magnet (left)', 'up the page', 'down the page'], 1, 'Field lines go <b>into</b> a south pole, and the compass north end follows the field, so it points toward the magnet. (Unlike poles attract, too.)')}
`;
      const host = el.querySelector('[data-sim="mag"]'), q = q$(host), cv = host.querySelector('canvas');
      const s = { cx: 0.8, cy: 0.24, flip: 1, cut: false };
      let poles = [];
      const field = (x, y) => {
        let bx = 0, by = 0;
        for (const p of poles) {
          const dx = x - p.x, dy = y - p.y, r2 = dx * dx + dy * dy + 60, r = Math.sqrt(r2);
          bx += (p.s * dx) / (r2 * r); by += (p.s * dy) / (r2 * r);
        }
        return [bx, by];
      };
      const st = stage(cv, 0.52, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const mw = Math.min(250, w * 0.42), mh = 42, mx = w / 2 - mw / 2, gap = 34, cy = h / 2;
        const pieces = s.cut ? [[mx - gap / 2, mx + mw / 2 - gap / 2], [mx + mw / 2 + gap / 2, mx + mw + gap / 2]] : [[mx, mx + mw]];
        const leftN = s.flip < 0;
        poles = [];
        pieces.forEach(([a, b]) => poles.push({ x: a + 12, y: cy, s: leftN ? 1 : -1 }, { x: b - 12, y: cy, s: leftN ? -1 : 1 }));
        const inside = (x, y) => pieces.some(([a, b]) => x > a - 8 && x < b + 8 && Math.abs(y - cy) < mh / 2 + 8);
        if (q('lines').checked) {
          const g = 30;
          for (let y = g / 2; y < h; y += g) for (let x = g / 2; x < w; x += g) {
            if (inside(x, y)) continue;
            const [bx, by] = field(x, y), m = Math.hypot(bx, by);
            if (!m) continue;
            const a = clamp(0.15 + Math.log10(m * 1e6) * 0.18, 0.12, 0.9);
            arrow(ctx, x - (bx / m) * 8, y - (by / m) * 8, x + (bx / m) * 8, y + (by / m) * 8, rgba(col('--text'), a), 1.4, 5);
          }
        }
        pieces.forEach(([a, b]) => barMagnet(ctx, a, b, cy, mh, leftN));
        const px = s.cx * w, py = s.cy * h, [bx, by] = field(px, py), m = Math.hypot(bx, by) || 1, ux = bx / m, uy = by / m;
        ctx.fillStyle = col('--surface'); ctx.strokeStyle = col('--text'); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 26, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col('--pos'); ctx.beginPath(); ctx.moveTo(px + ux * 20, py + uy * 20); ctx.lineTo(px - uy * 6, py + ux * 6); ctx.lineTo(px + uy * 6, py - ux * 6); ctx.fill();
        ctx.fillStyle = col('--muted'); ctx.beginPath(); ctx.moveTo(px - ux * 20, py - uy * 20); ctx.lineTo(px - uy * 6, py + ux * 6); ctx.lineTo(px + uy * 6, py - ux * 6); ctx.fill();
        q('ro').innerHTML = `<span>Compass north points <b>${dir8(ux, uy)}</b></span><span>Relative field strength <b>${Math.round(m * 4e5)}</b></span><span>Pieces <b>${pieces.length}</b>, north poles <b>${pieces.length}</b>, south poles <b>${pieces.length}</b></span>`;
      });
      drag(cv, (x, y) => (Math.hypot(x - s.cx * st.w, y - s.cy * st.h) < 32 ? 1 : null), (_, x, y) => { s.cx = clamp(x / st.w, 0.05, 0.95); s.cy = clamp(y / st.h, 0.08, 0.92); st.request(); });
      q('lines').addEventListener('change', st.request);
      q('flip').addEventListener('click', () => { s.flip *= -1; st.request(); });
      q('cut').addEventListener('click', () => { s.cut = !s.cut; q('cut').textContent = s.cut ? 'Rejoin the halves' : 'Cut it in half'; st.request(); });
      st.draw();
      return () => st.destroy();
    },
    quiz: [
      { q: 'A bar magnet is cut in half across its middle. What do you get?', opts: ['An isolated north pole and an isolated south pole', 'Two smaller magnets, each with a north and a south pole', 'Two unmagnetized pieces of iron', 'One magnet with two north poles'], ans: 1,
        why: 'There are no magnetic monopoles. Each piece is still made of aligned atomic current loops, and every loop has a north and a south side, so each piece has both poles.' },
      { q: 'Which statement correctly describes magnetic field lines of a bar magnet?', opts: ['They start on the north pole and end on the south pole, like electric field lines', 'They form closed loops: N to S outside the magnet, S to N inside it', 'They point from S to N outside the magnet', 'They exist only outside the magnet'], ans: 1,
        why: 'Magnetic field lines never begin or end, because there is no magnetic charge. Outside they go N → S; inside they continue S → N to close the loop.' },
      { q: 'A compass is placed at point P, directly above the middle of a bar magnet. Which way does the compass\'s north end point?',
        fig: svg(300, 150, sMag(80, 90, 140, 34, false) + `<circle cx="150" cy="36" r="5" style="fill:var(--accent)"/>` + sT(150, 18, 'P')),
        opts: ['Left, toward the S end', 'Right, toward the N end', 'Down, toward the magnet', 'Up, away from the magnet'], ans: 0,
        why: 'Field lines leave the N end (right), arch over the top and come back down into the S end (left). Above the middle they run from N toward S, so the compass points left.' },
      { q: 'Why is an iron paper clip attracted to a magnet while an aluminium can is not?', opts: ['Iron is a better conductor than aluminium', 'Iron has magnetic domains that line up with the magnet\'s field, making the clip a magnet itself', 'Aluminium has no electrons', 'Iron carries a net electric charge'], ans: 1,
        why: 'Iron is ferromagnetic: its domains align in an external field, so the clip becomes a temporary magnet with its near end opposite to the magnet\'s pole and is pulled in. Aluminium\'s atomic magnets do not line up this way.' },
      { q: 'Magnetic poles always come in north-south pairs because…', opts: ['magnetic fields are produced by moving charges (atomic current loops), and every loop has two sides', 'north poles are much heavier than south poles', 'electric charges also always come in pairs', 'the Earth\'s field forces them to pair up'], ans: 0,
        why: 'There is no "magnetic charge". The field comes from electrons moving in atoms, and a current loop always has a north face and a south face.' },
      { q: 'At which labelled point is the magnet\'s field strongest?',
        fig: svg(320, 170, (() => {
          let s = '';
          [22, 40, 62].forEach((d) => { s += `<path d="M 230 85 C ${250 + d} ${85 - d * 2}, ${70 - d} ${85 - d * 2}, 90 85" style="fill:none;stroke:var(--muted);stroke-width:1.3"/><path d="M 230 85 C ${250 + d} ${85 + d * 2}, ${70 - d} ${85 + d * 2}, 90 85" style="fill:none;stroke:var(--muted);stroke-width:1.3"/>`; });
          s += sMag(100, 70, 120, 30, false);
          s += `<circle cx="248" cy="85" r="4.5" style="fill:var(--accent)"/>` + sT(258, 76, 'A', { a: 'start' });
          s += `<circle cx="160" cy="20" r="4.5" style="fill:var(--accent)"/>` + sT(172, 20, 'B', { a: 'start' });
          s += `<circle cx="160" cy="122" r="4.5" style="fill:var(--accent)"/>` + sT(172, 122, 'C', { a: 'start' });
          return s;
        })()),
        opts: ['A, just off the N pole', 'B, far above the middle', 'C, just below the middle', 'The field is equally strong at all three'], ans: 0,
        why: 'Field lines are most crowded at the poles, so the field is strongest at A. Far from the magnet (B) the lines spread out and the field is weak.' },
      { q: 'The north end of a compass points roughly toward Earth\'s geographic North Pole. This means that near the geographic North Pole there is…', opts: ['a magnetic south pole', 'a magnetic north pole', 'no magnetic pole at all', 'a magnetic monopole'], ans: 0,
        why: 'A compass north end is attracted to a south pole. So the magnetic pole near the geographic North Pole is, magnetically, a south pole.' },
      { q: 'A positively charged balloon is held at rest right next to the north pole of a strong bar magnet. The magnetic force on the balloon\'s charge is…', opts: ['zero, because the charge is not moving', 'toward the magnet', 'away from the magnet', 'along the field lines'], ans: 0,
        why: 'A magnet exerts no magnetic force on a stationary charge. Magnetic forces act only on moving charges (this is coming up in the chain).' },
      { q: 'How are magnetic field lines different from electric field lines?', opts: ['Magnetic lines form closed loops; electric lines start on + charges and end on − charges', 'Magnetic lines can cross; electric lines cannot', 'Electric lines form closed loops; magnetic lines do not', 'There is no difference'], ans: 0,
        why: 'Electric field lines begin and end on charges. Because there are no magnetic monopoles, magnetic field lines have nowhere to begin or end, so they close on themselves.' },
      (rng) => {
        const n = rng.int(2, 6);
        return { q: `A bar magnet is cut into ${n} pieces. How many north poles are there now in total?`, opts: [`${n}`, '1', `${2 * n}`, '0'], ans: 0,
          why: `Each of the ${n} pieces is a complete magnet with one north and one south pole, so there are ${n} north poles (and ${n} south poles).` };
      },
      (rng) => {
        const leftN = rng.int(0, 1) === 1, spot = rng.int(0, 3);
        const where = ['just to the left of the left end', 'just to the right of the right end', 'directly above the middle', 'directly below the middle'][spot];
        // Outside the ends: away from N, toward S. Beside the middle: from N end toward S end.
        let ans;
        if (spot === 0) ans = leftN ? 'left' : 'right';
        else if (spot === 1) ans = leftN ? 'left' : 'right';
        else ans = leftN ? 'right' : 'left';
        const opts = ['left', 'right', 'up the page', 'down the page'];
        const px = spot === 0 ? 50 : spot === 1 ? 250 : 150, py = spot === 2 ? 30 : spot === 3 ? 130 : 80;
        return { q: `A compass is placed at point P, ${where} of the bar magnet shown. Which way does its north end point?`,
          fig: svg(300, 160, sMag(80, 63, 140, 34, leftN) + `<circle cx="${px}" cy="${py}" r="5" style="fill:var(--accent)"/>` + sT(px + 12, py - 10, 'P')),
          opts, ans: opts.indexOf(ans),
          why: 'Outside a magnet the field points away from the N pole and into the S pole. Off the ends, the compass points away from an N end or toward an S end; beside the middle, the field runs parallel to the magnet from the N end toward the S end.' };
      },
    ],
  };

  // =====================================================================
  // 28. Moving charges make magnetic fields
  // =====================================================================
  C['mg-moving-charge-field'] = {
    id: 'mg-moving-charge-field',
    title: 'Moving charges make magnetic fields',
    builds: 'A magnet\'s field comes from moving electrons in its atoms. A current in a wire, the moving charge you studied in circuits, does the same thing on a big scale.',
    big: 'A <b>current makes a magnetic field</b> that circles the wire. Its strength is \\(B = \\dfrac{\\mu_0 I}{2\\pi r}\\): proportional to the current, <b>inversely proportional to distance</b>. Direction: <b>right-hand grip</b>, thumb along I, fingers curl along B.',
    core: ['m-moving', 'm-wire'],
    lesson: 'u3-wires',
    teach(el) {
      el.innerHTML = `
<p class="lead">In 1820 Ørsted noticed a compass needle twitch whenever he switched on a current nearby. That was the first sign that electricity and magnetism are one subject.</p>
<p>Any <b>moving charge</b> makes a magnetic field; a charge at rest makes only an electric field. A current is lots of moving charge, so a long straight wire is surrounded by a magnetic field whose lines are <b>circles</b> centred on the wire.</p>
${eq('\\[ B = \\frac{\\mu_0 I}{2\\pi r} \\]', 'where \\(\\mu_0 = 4\\pi\\times10^{-7}\\) T·m/A, \\(I\\) = current (A), \\(r\\) = distance from the wire (m). Double the distance: half the field.')}
<p><b>Right-hand grip rule:</b> grab the wire with your right thumb pointing along the (conventional) current. Your fingers curl the way \\(\\vec B\\) circles. Seen end-on with the current coming <b>out of the page</b> (⊙), the field circles <b>counterclockwise</b>; with the current going <b>into the page</b> (⊗), clockwise.</p>
${simBox('wire', `<label>Current I <input type="range" data-k="I" min="-20" max="20" step="1" value="10"> <span data-k="Iv"></span></label>`,
  'The wire runs straight out of the screen. Drag the probe (the orange dot): its arrow shows B there. The graph shows B against r; the dot on the curve is your probe. Make I negative and every field arrow reverses.')}
<div class="pp-fig" style="display:flex;justify-content:center">${svg(300, 150,
        sLine(150, 12, 150, 140, 'var(--warn)', 5) + sA(150, 100, 150, 40, 'var(--pos)', 3, 11) + sT(164, 30, 'I', { c: 'var(--pos)', a: 'start' }) +
        sOut(80, 55) + sOut(80, 100) + sIn(220, 55) + sIn(220, 100) +
        sT(80, 130, 'B out (⊙)', { c: 'var(--muted)', s: 12 }) + sT(220, 130, 'B in (⊗)', { c: 'var(--muted)', s: 12 }))}</div>
<p>The figure is the same rule seen from the side: current up the page, the field comes out of the page on the left and goes into the page on the right.</p>
${call('mistake', 'Common mistake', 'Drawing B pointing toward or away from the wire, like the E field of a line of charge. The magnetic field of a wire <b>circles</b> it. Also: for a beam of electrons, the current points <b>opposite</b> to their motion, so curl your fingers for the reversed direction.')}
${call('ap', 'On the AP exam', 'You will be asked for the field direction at a point near a wire (into/out of the page) and how B changes when I or r changes. Use the grip rule, then \\(B \\propto I/r\\).')}
${check('The current in a long wire is doubled and the distance from it is doubled. The field at the new point compared with the old is…', ['the same', 'twice as big', 'half as big', 'four times as big'], 0, 'B ∝ I/r: (2I)/(2r) = I/r. The two changes cancel.')}
`;
      const host = el.querySelector('[data-sim="wire"]'), q = q$(host), cv = host.querySelector('canvas');
      const s = { px: 0.43, py: 0.28 };
      let geo = { fw: 1, cx: 0, cy: 0 };
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const I = +q('I').value, sg = Math.sign(I);
        q('Iv').textContent = `${Math.abs(I)} A ${I > 0 ? '(out of page)' : I < 0 ? '(into page)' : ''}`;
        const fw = w * 0.56, cx = fw / 2, cy = h / 2, MPP = 0.1 / (Math.min(fw, h) * 0.45);
        geo = { fw, cx, cy };
        for (let rp = 30; rp < Math.hypot(fw / 2, h / 2); rp += 30) {
          const a = clamp(0.7 - rp / 400, 0.12, 0.7);
          ctx.strokeStyle = rgba(col('--text'), a * 0.5); ctx.lineWidth = 1.2; ctx.setLineDash([4, 5]);
          ctx.beginPath(); ctx.arc(cx, cy, rp, 0, 7); ctx.stroke(); ctx.setLineDash([]);
          if (!sg) continue;
          for (let k = 0; k < 8; k++) {
            const ph = (k * Math.PI) / 4 + rp / 60, x = cx + rp * Math.cos(ph), y = cy - rp * Math.sin(ph);
            if (x < 4 || x > fw - 4 || y < 4 || y > h - 4) continue;
            const tx = -Math.sin(ph) * sg, ty = -Math.cos(ph) * sg;
            arrow(ctx, x - tx * 5, y - ty * 5, x + tx * 6, y + ty * 6, rgba(col('--text'), a), 1.6, 6);
          }
        }
        ctx.fillStyle = col('--surface'); ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 7); ctx.fill();
        if (sg) zSymbol(ctx, cx, cy, 13, sg > 0, col('--pos')); else { ctx.strokeStyle = col('--muted'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 7); ctx.stroke(); }
        // probe
        const px = s.px * w, py = s.py * h, dx = px - cx, dy = py - cy, rp = Math.hypot(dx, dy) || 1, r = rp * MPP, B = (MU0 * Math.abs(I)) / (2 * Math.PI * r);
        ctx.setLineDash([3, 4]); ctx.strokeStyle = rgba(col('--muted'), 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke(); ctx.setLineDash([]);
        if (sg) { const L = clamp((B / 1e-4) * 160, 14, 75), bx = (dy / rp) * sg, by = (-dx / rp) * sg; arrow(ctx, px, py, px + bx * L, py + by * L, col('--accent'), 3, 10); text(ctx, 'B', px + bx * (L + 12), py + by * (L + 12), { color: col('--accent'), weight: 700, size: 14 }); }
        ctx.fillStyle = col('--warn'); ctx.beginPath(); ctx.arc(px, py, 7, 0, 7); ctx.fill();
        ctx.strokeStyle = col('--border'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(fw, 8); ctx.lineTo(fw, h - 8); ctx.stroke();
        // graph
        const rmax = Math.hypot(fw / 2, h / 2) * MPP * 100, box = { x: fw + 28, y: 14, w: w - fw - 40, h: h - 44 };
        const ax = axes(ctx, box, { xMax: rmax, yMin: 0, yMax: 12, yLabel: 'B (×10⁻⁵ T)', xLabel: 'r (cm)' });
        plot(ctx, ax, (rc) => Math.min(12, (2 * Math.abs(I)) / Math.max(rc, 0.01)), rmax, col('--accent'), 2);
        const rc = r * 100, bv = Math.min(12, B / 1e-5);
        ctx.fillStyle = col('--warn'); ctx.beginPath(); ctx.arc(ax.X(Math.min(rc, rmax)), ax.Y(bv), 5, 0, 7); ctx.fill();
        text(ctx, '0', box.x, box.y + box.h + 12, { color: col('--muted'), size: 11 });
        text(ctx, rmax.toFixed(0), box.x + box.w, box.y + box.h + 12, { color: col('--muted'), size: 11 });
        q('ro').innerHTML = `<span>r = <b>${rc.toFixed(1)} cm</b></span><span>B = μ₀I/(2πr) = <b>${fsci(B)} T</b></span><span>Field circles <b>${sg > 0 ? 'counterclockwise' : sg < 0 ? 'clockwise' : 'nowhere (no current)'}</b></span>`;
      });
      drag(cv, (x, y) => (Math.hypot(x - s.px * st.w, y - s.py * st.h) < 22 ? 1 : null), (_, x, y) => {
        let dx = x - geo.cx, dy = y - geo.cy; const r = Math.hypot(dx, dy) || 1;
        if (r < 22) { dx *= 22 / r; dy *= 22 / r; }
        s.px = clamp(geo.cx + dx, 8, geo.fw - 8) / st.w; s.py = clamp(geo.cy + dy, 8, st.h - 8) / st.h; st.request();
      });
      q('I').addEventListener('input', st.request);
      st.draw();
      return () => st.destroy();
    },
    quiz: [
      { q: 'At a distance r from a long straight wire the magnetic field is B. At a distance 2r from the same wire the field is…', opts: ['B/2', 'B/4', '2B', 'B'], ans: 0,
        why: 'B = μ₀I/(2πr), so B ∝ 1/r (not 1/r²). Doubling the distance halves the field.' },
      { q: 'The current in a long wire is tripled, and you move to a point half as far from the wire. The field there is how many times the original?', opts: ['6 times', '3/2 times', '12 times', '18 times'], ans: 0,
        why: 'B ∝ I/r: (3I)/(r/2) = 6·(I/r).' },
      { q: 'A long wire in the plane of the page carries current upward. What is the direction of the magnetic field at point P, to the right of the wire?',
        fig: svg(260, 150, sLine(100, 10, 100, 140, 'var(--warn)', 5) + sA(100, 105, 100, 40, 'var(--pos)', 3, 11) + sT(84, 40, 'I', { c: 'var(--pos)' }) + `<circle cx="190" cy="75" r="5" style="fill:var(--accent)"/>` + sT(204, 75, 'P', { a: 'start' })),
        opts: ['Into the page', 'Out of the page', 'Up the page', 'To the right, away from the wire'], ans: 0,
        why: 'Right-hand grip: thumb up along I, fingers curl out of the page on the left of the wire and into the page on the right.' },
      { q: 'A long wire carries current out of the page (⊙). What is the direction of its magnetic field at point P, directly above the wire?',
        fig: svg(220, 150, sOut(110, 100, 11, 'var(--pos)') + sT(110, 128, 'I out of page', { c: 'var(--muted)', s: 12 }) + `<circle cx="110" cy="30" r="5" style="fill:var(--accent)"/>` + sT(122, 30, 'P', { a: 'start' })),
        opts: ['To the left', 'To the right', 'Up, away from the wire', 'Down, toward the wire'], ans: 0,
        why: 'With the current toward you the field circles counterclockwise. At the top of a counterclockwise circle the direction is to the left.' },
      { q: 'What is the shape of the magnetic field lines around a long straight current-carrying wire?', opts: ['Circles centred on the wire, in planes perpendicular to it', 'Straight lines pointing away from the wire', 'Straight lines parallel to the wire', 'Lines from one end of the wire to the other'], ans: 0,
        why: 'The field of a straight current wraps around it in circles. It never points toward or away from the wire.' },
      { q: 'A beam of electrons moves to the right along a line in the plane of the page. At a point directly above the beam, the magnetic field it produces points…', opts: ['into the page', 'out of the page', 'to the right', 'to the left'], ans: 0,
        why: 'Electrons moving right are a conventional current to the <b>left</b>. Thumb left: above the line your fingers go into the page.' },
      { q: 'Two long parallel wires both carry equal currents out of the page. What is the magnetic field at point M, exactly midway between them?',
        fig: svg(280, 110, sOut(60, 55, 11, 'var(--pos)') + sOut(220, 55, 11, 'var(--pos)') + `<circle cx="140" cy="55" r="4.5" style="fill:var(--accent)"/>` + sT(140, 36, 'M') + sT(60, 88, 'I', { c: 'var(--muted)' }) + sT(220, 88, 'I', { c: 'var(--muted)' })),
        opts: ['Zero', 'Up the page', 'Down the page', 'Out of the page'], ans: 0,
        why: 'The left wire\'s field at M points up (right side of a counterclockwise circle); the right wire\'s points down (left side of its circle). Equal sizes, opposite directions: they cancel.' },
      { q: 'Which of these produces a magnetic field?', opts: ['An electron moving through empty space', 'A proton held at rest', 'A fully charged capacitor sitting on a shelf', 'A charged balloon stuck to a wall'], ans: 0,
        why: 'Only <b>moving</b> charge makes a magnetic field. The others are static charges, which make only electric fields.' },
      { q: 'Rank the magnetic field magnitudes at the three points. Point A is a distance r from a wire with current I; point B is 3r from a wire with current 2I; point C is 2r from a wire with current 3I.', opts: ['C > A > B', 'A > B > C', 'B > C > A', 'A = B = C'], ans: 0,
        why: 'B ∝ I/r: A ∝ 1, B ∝ 2/3, C ∝ 3/2. So C > A > B.' },
      (rng) => {
        const I = rng.int(2, 20), rc = rng.int(2, 10), B = (MU0 * I) / (2 * Math.PI * (rc / 100));
        return numQ(`A long straight wire carries ${I} A. What is the magnitude of the magnetic field ${rc} cm from it? (μ₀ = 4π×10⁻⁷ T·m/A)`, B, [2, 0.01, 4], u('T'),
          `B = μ₀I/(2πr) = (4π×10⁻⁷)(${I})/(2π × 0.${String(rc).padStart(2, '0')}) = ${fsci(B, 2)} T. Remember to convert cm to m.`);
      },
      (rng) => {
        const B0 = rng.int(2, 9), m = rng.pick([2, 3, 4]), k = rng.pick([2, 4, 5]);
        const val = (B0 * m) / k;
        const f = (x) => `${sig(x, 3)} μT`;
        return numQ(`At ${rng.pick(['3', '5', '8'])} cm from a long wire the field is ${B0} μT. The current is multiplied by ${m} and you move ${k} times farther away. What is the new field?`, val, [1 / k, k * k, k, 1 / m], f,
          `B ∝ I/r, so the new field is ${B0} × ${m}/${k} = ${sig(val, 3)} μT. The field falls as 1/r, not 1/r².`);
      },
    ],
  };

  // =====================================================================
  // 29. Magnetic force on a moving charge
  // =====================================================================
  C['mg-force-charge'] = {
    id: 'mg-force-charge',
    title: 'Magnetic force on a moving charge',
    builds: 'Moving charges make magnetic fields, so it is no surprise that a magnetic field pushes back only on <b>moving</b> charges. A charge at rest feels nothing.',
    big: '\\(F_B = |q|vB\\sin\\theta\\). The force is <b>perpendicular to both v and B</b> (right-hand rule), <b>reversed for negative charges</b>, and <b>zero</b> when the charge is at rest or moves parallel to B.',
    core: ['m-force'],
    lesson: 'u3-force-charge',
    teach(el) {
      el.innerHTML = `
<p class="lead">An electric field pushes any charge along the field. A magnetic field is stranger: it ignores charges at rest and shoves moving charges <b>sideways</b>.</p>
${eq('\\[ F_B = |q|\\,v\\,B\\,\\sin\\theta \\]', 'where \\(\\theta\\) is the angle between \\(\\vec v\\) and \\(\\vec B\\). Maximum at 90°, zero at 0° or 180°, and zero if \\(v = 0\\).')}
<p><b>Right-hand rule</b> (for a <b>positive</b> charge): point your fingers along \\(\\vec v\\), curl them toward \\(\\vec B\\); your thumb points along \\(\\vec F\\). (Equivalent: flat hand, fingers along B, thumb along v, the palm pushes along F.) For a <b>negative</b> charge, the force is exactly <b>opposite</b>.</p>
<p>Example: a proton moving right through a field into the page (⊗) is pushed <b>up the page</b>. An electron with the same velocity is pushed down.</p>
${simBox('fq', `<label>Field <select data-k="b"><option value="in">into the page ⊗</option><option value="out">out of the page ⊙</option><option value="right">to the right</option><option value="up">up the page</option></select></label>
<label>Charge <select data-k="q"><option value="1">positive</option><option value="-1">negative</option></select></label>
<label>Direction of v <input type="range" data-k="ang" min="0" max="355" step="5" value="0"> <span data-k="angv"></span></label>
<label>Speed <input type="range" data-k="v" min="1" max="9" step="1" value="4"> <span data-k="vv"></span></label>
<label>B <input type="range" data-k="B" min="0.1" max="1" step="0.1" value="0.5"> <span data-k="Bv"></span></label>`,
  'Green: velocity. Blue: magnetic force. With B into or out of the page, v is always perpendicular to B, so F is the full |q|vB. Choose B "to the right" and sweep v: F points into or out of the page and drops to zero when v lines up with B.')}
${call('mistake', 'Common mistake', 'Forgetting to flip the direction for an electron, or drawing the magnetic force along B as if it were an electric force. F is <b>always perpendicular</b> to B (and to v).')}
${call('ap', 'On the AP exam', 'Into/out-of-page direction questions are everywhere. Do the right-hand rule for a positive charge first, then reverse it if the charge is negative.')}
${check('A proton moves up the page through a magnetic field pointing to the right. The force on it points…', ['into the page', 'out of the page', 'to the left', 'down the page'], 0, 'Fingers up (v), curl toward the right (B): thumb points into the page. Try it in the sim with B "to the right" and v at 90°.')}
`;
      const host = el.querySelector('[data-sim="fq"]'), q = q$(host), cv = host.querySelector('canvas');
      const st = stage(cv, 0.52, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const bsel = q('b').value, sq = +q('q').value, a = (+q('ang').value * Math.PI) / 180, vs = +q('v').value * 1e6, Bm = +q('B').value;
        q('angv').textContent = q('ang').value + '°'; q('vv').textContent = q('v').value + '×10⁶ m/s'; q('Bv').textContent = Bm.toFixed(1) + ' T';
        const B = bsel === 'in' ? [0, 0, -1] : bsel === 'out' ? [0, 0, 1] : bsel === 'right' ? [1, 0, 0] : [0, 1, 0];
        const v = [Math.cos(a), Math.sin(a), 0], F = cross(v, B).map((c) => c * sq);
        if (bsel === 'right') { for (let y = 26; y < h; y += 44) arrow(ctx, 16, y, w - 16, y, rgba(col('--muted'), 0.4), 1.4, 8); }
        else if (bsel === 'up') { for (let x = 26; x < w; x += 50) arrow(ctx, x, h - 10, x, 10, rgba(col('--muted'), 0.4), 1.4, 8); }
        else fieldMarks(ctx, 0, 0, w, h, B[2], 34, 0.4);
        tag(ctx, { in: 'B into page ⊗', out: 'B out of page ⊙', right: 'B to the right →', up: 'B up the page ↑' }[bsel], 10, 8, { color: col('--muted') });
        const cx = w / 2, cy = h / 2, L = Math.min(w, h) * 0.32;
        arrow(ctx, cx, cy, cx + v[0] * L, cy - v[1] * L, col('--good'), 3.5, 12);
        text(ctx, 'v', cx + v[0] * (L + 16), cy - v[1] * (L + 16), { color: col('--good'), weight: 700, size: 15 });
        const Fin = Math.hypot(F[0], F[1]);
        if (Fin > 0.02) {
          arrow(ctx, cx, cy, cx + F[0] * L, cy - F[1] * L, col('--accent'), 3.5, 12);
          text(ctx, 'F', cx + F[0] * (L + 16), cy - F[1] * (L + 16), { color: col('--accent'), weight: 700, size: 15 });
        } else if (Math.abs(F[2]) > 0.02) {
          const fx = w - 70, fy = h - 50;
          zSymbol(ctx, fx, fy, 8 + 12 * Math.abs(F[2]), F[2] > 0, col('--accent'));
          text(ctx, `F ${F[2] > 0 ? 'out of' : 'into'} page`, fx, fy - 34, { color: col('--accent'), weight: 700 });
        }
        charge(ctx, cx, cy, sq);
        const sn = Math.hypot(...F), Fmag = QE * vs * Bm * sn;
        const theta = Math.round((Math.acos(clamp(v[0] * B[0] + v[1] * B[1] + v[2] * B[2], -1, 1)) * 180) / Math.PI);
        q('ro').innerHTML = `<span>θ between v and B <b>${theta}°</b></span><span>sin θ <b>${sn.toFixed(2)}</b></span><span>F = |q|vB sin θ = <b>${sn < 0.01 ? '0' : fsci(Fmag)} N</b></span>`;
      });
      ['b', 'q', 'ang', 'v', 'B'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => st.destroy();
    },
    quiz: [
      { q: 'A proton moves to the right through a uniform magnetic field directed into the page. What is the direction of the magnetic force on it?',
        fig: svg(260, 140, sGrid(0, 0, 260, 140, 30, true, (x, y) => Math.abs(x - 110) < 40 && Math.abs(y - 75) < 18) + sA(110, 75, 180, 75, 'var(--good)', 3, 10) + sT(192, 75, 'v', { c: 'var(--good)' }) + sQ(110, 75, 1)),
        opts: ['Toward the top of the page', 'Toward the bottom of the page', 'To the left', 'Into the page'], ans: 0,
        why: 'Fingers right (v), curl into the page (B): thumb up the page. A positive charge feels the force up.' },
      { q: 'An electron moves up the page through a uniform magnetic field directed out of the page. What is the direction of the magnetic force on it?',
        fig: svg(240, 150, sGrid(0, 0, 240, 150, 30, false, (x, y) => Math.abs(x - 120) < 18 && y > 40 && y < 125) + sA(120, 110, 120, 45, 'var(--good)', 3, 10) + sT(134, 42, 'v', { c: 'var(--good)', a: 'start' }) + sQ(120, 110, -1)),
        opts: ['To the left', 'To the right', 'Down the page', 'Out of the page'], ans: 0,
        why: 'For a positive charge: fingers up (v), curl out of the page (B), thumb points right. The electron is negative, so the force is reversed: to the left.' },
      { q: 'An electron moves parallel to a uniform magnetic field. The magnetic force on it is…', opts: ['zero', 'maximum, |q|vB', 'opposite to its velocity, slowing it down', 'along its velocity, speeding it up'], ans: 0,
        why: 'θ = 0°, so sin θ = 0. Motion along the field lines feels no magnetic force.' },
      { q: 'A proton moves up the page through a magnetic field that points to the right. The force on it is…',
        fig: svg(260, 140, [30, 70, 110].map((y) => sA(10, y, 250, y, 'var(--muted)', 1.4, 8)).join('') + sT(240, 16, 'B', { c: 'var(--muted)' }) + sA(130, 115, 130, 45, 'var(--good)', 3, 10) + sT(144, 50, 'v', { c: 'var(--good)', a: 'start' }) + sQ(130, 115, 1)),
        opts: ['into the page', 'out of the page', 'to the right', 'to the left'], ans: 0,
        why: 'Fingers up (v), curl toward the right (B): the thumb points into the page. The force is perpendicular to both v and B, so it cannot lie in the page here.' },
      { q: 'A proton moving to the right feels a magnetic force toward the bottom of the page. If B is perpendicular to v, which way does B point?', opts: ['Out of the page', 'Into the page', 'Up the page', 'To the left'], ans: 0,
        why: 'Try each: v right, B out of the page gives (fingers right, curl out) thumb down. Into the page would push it up.' },
      { q: 'Which describes the difference between electric and magnetic forces on a charge?', opts: ['The electric force acts on charges at rest and along E; the magnetic force acts only on moving charges and is perpendicular to B', 'Both act on charges at rest', 'The magnetic force is always along B', 'The electric force is always perpendicular to E'], ans: 0,
        why: 'F = qE acts on any charge, along (or against) E. F = |q|vB sin θ needs motion and is perpendicular to both v and B.' },
      { q: 'Four identical charges move through the same uniform field. Rank the magnetic force magnitudes. A: speed v at 90° to B. B: speed 2v at 30° to B. C: speed v/2 at 90° to B. D: speed 2v parallel to B.', opts: ['A = B > C > D', 'B > A > C > D', 'A > B > C > D', 'D > B > A > C'], ans: 0,
        why: 'F ∝ v sin θ: A = 1, B = 2 × 0.5 = 1, C = 0.5, D = 2 × 0 = 0.' },
      { q: 'An alpha particle (charge +2e) and an electron (charge −e) move with the same velocity, perpendicular to the same magnetic field. Compared with the force on the electron, the force on the alpha particle is…', opts: ['twice as large and in the opposite direction', 'twice as large and in the same direction', 'the same size and in the opposite direction', 'half as large and in the same direction'], ans: 0,
        why: 'F = |q|vB, so doubling |q| doubles the force. Opposite charge signs give opposite force directions.' },
      (rng) => {
        const v = rng.int(2, 9), B = rng.pick([0.2, 0.3, 0.4, 0.5, 0.6, 0.8]), th = rng.pick([30, 60]);
        const F = QE * v * 1e6 * B * Math.sin((th * Math.PI) / 180);
        return numQ(`A proton (q = 1.6×10⁻¹⁹ C) moves at ${v}×10⁶ m/s at ${th}° to a ${B} T magnetic field. What is the magnitude of the magnetic force on it?`, F,
          [1 / Math.sin((th * Math.PI) / 180), Math.cos((th * Math.PI) / 180) / Math.sin((th * Math.PI) / 180), 1e-6], u('N'),
          `F = |q|vB sin θ = (1.6×10⁻¹⁹)(${v}×10⁶)(${B})(sin ${th}°) = ${fsci(F, 2)} N. Use sin of the angle between v and B.`);
      },
      (rng) => {
        const dirs = [['right', [1, 0, 0]], ['left', [-1, 0, 0]], ['up the page', [0, 1, 0]], ['down the page', [0, -1, 0]]];
        const [vn, v] = rng.pick(dirs), into = rng.int(0, 1) === 1, sg = rng.pick([1, -1]);
        const F = cross(v, [0, 0, into ? -1 : 1]).map((c) => c * sg);
        const ansName = dirs.find(([, d]) => d[0] === F[0] && d[1] === F[1])[0];
        const opts = ['right', 'left', 'up the page', 'down the page'];
        return { q: `${sg > 0 ? 'A proton' : 'An electron'} moves ${vn} through a uniform magnetic field pointing ${into ? 'into' : 'out of'} the page. Which way is the magnetic force on it?`,
          opts, ans: opts.indexOf(ansName),
          why: `Right-hand rule for a positive charge: fingers ${vn}, curl ${into ? 'into' : 'out of'} the page.${sg < 0 ? ' The electron is negative, so reverse that result.' : ''} The force is ${ansName}.` };
      },
    ],
  };

  // =====================================================================
  // 30. Circular motion in a magnetic field
  // =====================================================================
  C['mg-circles'] = {
    id: 'mg-circles',
    title: 'Circular motion in a magnetic field',
    builds: 'The magnetic force is always perpendicular to the velocity. A force that is always sideways can turn a charge but never speed it up, which is exactly the recipe for uniform circular motion.',
    big: 'The magnetic force <b>does no work</b>, so a charge\'s <b>speed and kinetic energy stay constant</b>. Moving perpendicular to a uniform B, it goes in a <b>circle</b> of radius \\(r = \\dfrac{mv}{|q|B}\\).',
    core: ['m-nowork'],
    lesson: 'u3-circles',
    teach(el) {
      el.innerHTML = `
<p class="lead">Push sideways on a moving object, keep pushing sideways as it turns, and it goes round in a circle. A magnetic field does exactly that to a moving charge, automatically.</p>
<p><b>No work.</b> Work is \\(W = Fd\\cos\\phi\\). The magnetic force is always at 90° to the motion, so \\(W = 0\\): the field changes the charge's <b>direction</b> but never its <b>speed</b>.</p>
<p><b>The radius.</b> The magnetic force supplies the centripetal force:</p>
${eq('\\[ |q|vB = \\frac{mv^2}{r} \\quad\\Longrightarrow\\quad r = \\frac{mv}{|q|B} \\]', 'Faster or heavier: bigger circle. Stronger field or more charge: tighter circle. The time per lap \\(T = 2\\pi m/(|q|B)\\) does not depend on speed.')}
${simBox('orb', `<label>Charge <select data-k="q"><option value="1">positive</option><option value="-1">negative</option></select></label>
<label>Speed <input type="range" data-k="v" min="1" max="4" step="0.5" value="2"> <span data-k="vv"></span></label>
<label>B <input type="range" data-k="B" min="0.5" max="1.5" step="0.1" value="1"> <span data-k="Bv"></span></label>
<label>Mass <input type="range" data-k="m" min="1" max="4" step="1" value="1"> <span data-k="mv"></span></label>`,
  'The field points into the page (⊗). Green: velocity (always tangent). Blue: magnetic force (always toward the centre). Change the speed: the circle grows but the lap takes the same time, and the kinetic energy never changes as the charge goes round.')}
<p><b>Mass spectrometer.</b> Ions with the same charge and speed enter a field; heavier ions make bigger semicircles and land farther from the entrance. Measuring where they land measures their mass.</p>
<div class="pp-fig" style="display:flex;justify-content:center">${svg(340, 170, sGrid(0, 0, 340, 135, 28, true) + sLine(0, 135, 340, 135, 'var(--text)', 3) +
        `<path d="M 290 135 A 50 50 0 0 0 190 135" style="fill:none;stroke:var(--accent);stroke-width:2.5"/><path d="M 290 135 A 100 100 0 0 0 90 135" style="fill:none;stroke:var(--pos);stroke-width:2.5"/>` +
        sA(290, 165, 290, 140, 'var(--good)', 2.5, 9) + sT(300, 158, 'ions in', { a: 'start', s: 12, c: 'var(--good)' }) +
        sT(190, 152, 'lighter', { s: 12, c: 'var(--accent)' }) + sT(90, 152, 'heavier', { s: 12, c: 'var(--pos)' }))}</div>
${call('mistake', 'Common mistake', 'Saying the field speeds the particle up or slows it down. The magnetic force only bends the path; the speed is constant. Also: a faster particle does <b>not</b> take longer per lap; its circle is bigger in proportion.')}
${call('ap', 'On the AP exam', 'Combine the right-hand rule (which way it bends) with \\(r = mv/(|q|B)\\) (how tightly). Positive charges in a field into the page go <b>counterclockwise</b>; negative ones clockwise.')}
${check('A charged particle moves in a circle in a uniform magnetic field. How much work does the field do on it during one full lap?', ['zero', '|q|vB × 2πr', 'mv²', 'It depends on the charge\'s sign'], 0, 'The force is perpendicular to the motion at every instant, so it does no work at all.')}
`;
      const host = el.querySelector('[data-sim="orb"]'), q = q$(host), cv = host.querySelector('canvas');
      let ang = -Math.PI / 2;
      const geom = () => {
        const sg = +q('q').value, vv = +q('v').value, B = +q('B').value, mm = +q('m').value;
        const m = mm * MP, v = vv * 1e5, r = (m * v) / (QE * B), rmax = (6 * MP * 1e5) / QE;
        return { sg, vv, B, mm, m, v, r, rmax, T: (2 * Math.PI * m) / (QE * B), w: sg }; // w = +1 counterclockwise
      };
      const st = stage(cv, 0.55, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const g = geom();
        q('vv').textContent = g.vv + '×10⁵ m/s'; q('Bv').textContent = g.B.toFixed(1) + ' T'; q('mv').textContent = g.mm + ' × mₚ';
        fieldMarks(ctx, 0, 0, w, h, -1, 34, 0.32);
        const Rm = h / 2 - 22, R0 = (g.r / g.rmax) * Rm, R = clamp(R0, 6, Rm), cx = w / 2, cy = h / 2;
        ctx.setLineDash([5, 6]); ctx.strokeStyle = rgba(col('--text'), 0.5); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        const x = cx + R * Math.cos(ang), y = cy - R * Math.sin(ang);
        const tx = -Math.sin(ang) * g.w, ty = -Math.cos(ang) * g.w, vl = 16 + 10 * g.vv;
        arrow(ctx, x, y, x + tx * vl, y + ty * vl, col('--good'), 3, 10);
        const fl = Math.min(36, Math.max(R - 4, 10));
        arrow(ctx, x, y, x - Math.cos(ang) * fl, y + Math.sin(ang) * fl, col('--accent'), 3, 10);
        charge(ctx, x, y, g.sg, 9);
        tag(ctx, `B into page ⊗ · ${g.w > 0 ? 'counterclockwise' : 'clockwise'}${R0 > Rm ? ' · circle too big: drawn at the edge of the view' : ''}`, 10, h - 28, { color: col('--muted') });
        const len = (r) => (r >= 0.01 ? (r * 100).toFixed(2) + ' cm' : (r * 1000).toFixed(2) + ' mm');
        const KE = 0.5 * g.m * g.v * g.v;
        q('ro').innerHTML = `<span>r = mv/(|q|B) = <b>${len(g.r)}</b></span><span>T = 2πm/(|q|B) = <b>${(g.T * 1e9).toFixed(1)} ns</b></span><span>KE <b>${fsci(KE)} J</b> (constant)</span><span>Work by F<sub>B</sub> <b>0</b></span>`;
      });
      ['q', 'v', 'B', 'm'].forEach((k) => q(k).addEventListener('input', st.request));
      let stop = () => {};
      if (still()) st.draw();
      else stop = loop((dt) => { const g = geom(); ang += g.w * dt * 1.3 * (g.B / g.mm); st.draw(); });
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'A charged particle moves in a circle in a uniform magnetic field. If its speed is doubled (same field), the radius of its circle…', opts: ['doubles', 'halves', 'stays the same', 'quadruples'], ans: 0,
        why: 'r = mv/(|q|B) ∝ v. Twice the speed, twice the radius.' },
      { q: 'A proton circles in a uniform magnetic field. The field strength is doubled. The radius of its path…', opts: ['halves', 'doubles', 'stays the same', 'quarters'], ans: 0,
        why: 'r = mv/(|q|B) ∝ 1/B. A stronger field bends the path more tightly.' },
      { q: 'A proton enters a region of uniform magnetic field directed into the page, moving to the right. Which describes its path inside the field?',
        fig: svg(300, 150, sRect(110, 5, 185, 140, 'var(--border)', 'none', 1.5) + sGrid(110, 5, 185, 140, 28, true) + sA(20, 80, 100, 80, 'var(--good)', 3, 10) + sQ(30, 80, 1) + sT(60, 64, 'v', { c: 'var(--good)' })),
        opts: ['It curves toward the top of the page (counterclockwise)', 'It curves toward the bottom of the page (clockwise)', 'It goes straight through at constant speed', 'It goes straight and speeds up'], ans: 0,
        why: 'At entry: fingers right (v), curl into the page (B), thumb up. The force bends the proton upward, so it circles counterclockwise.' },
      { q: 'Two ions with the same charge enter a mass spectrometer with the same speed. Ion X makes a semicircle twice the radius of ion Y\'s. How do their masses compare?',
        fig: svg(320, 150, sGrid(0, 0, 320, 120, 28, true) + sLine(0, 120, 320, 120, 'var(--text)', 3) + `<path d="M 290 120 A 45 45 0 0 0 200 120" style="fill:none;stroke:var(--accent);stroke-width:2.5"/><path d="M 290 120 A 90 90 0 0 0 110 120" style="fill:none;stroke:var(--pos);stroke-width:2.5"/>` + sT(200, 138, 'Y', { c: 'var(--accent)' }) + sT(110, 138, 'X', { c: 'var(--pos)' }) + sA(290, 148, 290, 125, 'var(--good)', 2.5, 8)),
        opts: ['m_X = 2 m_Y', 'm_X = m_Y / 2', 'm_X = 4 m_Y', 'm_X = m_Y'], ans: 0,
        why: 'r = mv/(|q|B) with the same v, q and B, so r ∝ m. Twice the radius means twice the mass.' },
      { q: 'An electron and a proton enter the same uniform magnetic field with the same velocity, perpendicular to the field. Compared with the proton\'s path, the electron\'s path is…', opts: ['a much smaller circle, curving the opposite way', 'a much larger circle, curving the same way', 'the same circle, curving the opposite way', 'a straight line'], ans: 0,
        why: 'Same |q|, v and B, but the electron is about 1800 times lighter, so r = mv/(|q|B) is about 1800 times smaller. Opposite charge means opposite force, so it curves the other way.' },
      { q: 'Two protons circle in the same uniform magnetic field; one moves twice as fast as the other. How do their times for one lap compare?', opts: ['They are equal', 'The faster one takes twice as long', 'The faster one takes half as long', 'The faster one takes four times as long'], ans: 0,
        why: 'T = 2πr/v = 2πm/(|q|B). The faster one runs a circle twice as big at twice the speed, so the lap time is the same.' },
      { q: 'A charged particle moves exactly parallel to a uniform magnetic field. Its path is…', opts: ['a straight line at constant speed', 'a circle', 'a straight line, speeding up', 'a parabola'], ans: 0,
        why: 'With v parallel to B, sin θ = 0, so there is no magnetic force at all. The particle just keeps going.' },
      { q: 'A proton with kinetic energy K completes half a circle in a uniform magnetic field. Its kinetic energy is now…', opts: ['K', '2K', 'K/2', '0'], ans: 0,
        why: 'The magnetic force is always perpendicular to the velocity, so it does no work. With no work done, the kinetic energy cannot change.' },
      (rng) => {
        const v = rng.int(2, 9), B = rng.pick([0.1, 0.2, 0.25, 0.4, 0.5, 0.8]), r = (MP * v * 1e5) / (QE * B);
        return numQ(`A proton (m = 1.67×10⁻²⁷ kg, q = 1.6×10⁻¹⁹ C) moves at ${v}×10⁵ m/s perpendicular to a ${B} T field. What is the radius of its circular path?`, r, [2, 0.5, 4], u('m'),
          `r = mv/(|q|B) = (1.67×10⁻²⁷)(${v}×10⁵)/((1.6×10⁻¹⁹)(${B})) = ${fsci(r, 2)} m. (Twice that is the diameter, a common slip.)`);
      },
      (rng) => {
        const [m1, m2] = rng.pick([[12, 13], [12, 14], [16, 18], [35, 37], [20, 22], [6, 7]]), r1 = rng.int(10, 30), r2 = (r1 * m2) / m1;
        const f = (x) => `${x.toFixed(1)} cm`;
        return numQ(`In a mass spectrometer, singly charged ions of mass ${m1} u follow a circle of radius ${r1} cm. Ions of mass ${m2} u with the same charge and the same speed follow a circle of radius…`, r2,
          [(m1 / m2) * (m1 / m2), m2 / m1, m1 / m2], f,
          `r ∝ m when q, v and B are the same, so r₂ = ${r1} × ${m2}/${m1} = ${r2.toFixed(1)} cm. Heavier ions make wider circles.`);
      },
    ],
  };

  // =====================================================================
  // 31. Forces on currents; parallel wires
  // =====================================================================
  C['mg-force-wire'] = {
    id: 'mg-force-wire',
    title: 'Forces on currents; parallel wires',
    builds: 'A current is a crowd of moving charges, and each one feels |q|vB sin θ. Add them up and the whole wire feels a force. Since a current also <b>makes</b> a field, two currents push on each other.',
    big: 'A wire in a field feels \\(F = ILB\\sin\\theta\\) (right-hand rule with fingers along I). Two parallel wires: <b>same-direction currents attract</b>, <b>opposite currents repel</b>, with equal and opposite forces (Newton\'s third law).',
    core: ['m-wireforce'],
    lesson: 'u3-wires',
    teach(el) {
      el.innerHTML = `
<p class="lead">This is how every electric motor and loudspeaker works: put a current in a magnetic field and the wire gets shoved sideways.</p>
<p>Each moving charge in the wire feels a sideways magnetic force. Added up over a length \\(L\\) of wire carrying current \\(I\\):</p>
${eq('\\[ F = I L B \\sin\\theta \\]', 'where \\(\\theta\\) is the angle between the wire (direction of I) and \\(\\vec B\\). Direction: right-hand rule with your fingers along the current.')}
<p><b>Two parallel wires.</b> Wire 1 makes a field \\(B_1 = \\mu_0 I_1/(2\\pi d)\\) at wire 2, perpendicular to wire 2. So wire 2 feels a force per length</p>
${eq('\\[ \\frac{F}{L} = \\frac{\\mu_0 I_1 I_2}{2\\pi d} \\]')}
<p>Work the right-hand rules through and you find: <b>parallel currents attract, antiparallel currents repel</b>. And by <b>Newton's third law</b> the force on wire 1 is equal and opposite to the force on wire 2, even if one current is much bigger.</p>
${simBox('pw', `<label>I₁ <select data-k="d1"><option value="1">up</option><option value="-1">down</option></select> <input type="range" data-k="i1" min="1" max="20" step="1" value="10"> <span data-k="i1v"></span></label>
<label>I₂ <select data-k="d2"><option value="1">up</option><option value="-1">down</option></select> <input type="range" data-k="i2" min="1" max="20" step="1" value="5"> <span data-k="i2v"></span></label>
<label>Separation <input type="range" data-k="d" min="2" max="20" step="1" value="6"> <span data-k="dv"></span></label>
<label>Show field of <select data-k="show"><option value="0">wire 1</option><option value="1">wire 2</option></select></label>`,
  'The × and • marks show the field of one wire (bigger near it). At the other wire, use the right-hand rule: fingers along that wire\'s current, curl toward the field. The blue force arrows are always equal in size, whatever the two currents are.')}
${call('mistake', 'Common mistake', 'Thinking the bigger current feels the bigger force. The force on each wire is \\(\\mu_0 I_1 I_2 L/(2\\pi d)\\): the same expression for both. Also note the rule is the <b>opposite</b> of electric charges: here "like" (same direction) attracts.')}
${check('A horizontal wire carries current to the right through a magnetic field that points into the page. The force on the wire is…', ['up the page', 'down the page', 'to the left', 'out of the page'], 0, 'Fingers right (I), curl into the page (B): thumb points up.')}
`;
      const host = el.querySelector('[data-sim="pw"]'), q = q$(host), cv = host.querySelector('canvas');
      let phase = 0;
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const s1 = +q('d1').value, s2 = +q('d2').value, I1 = +q('i1').value, I2 = +q('i2').value, d = +q('d').value / 100, show = +q('show').value;
        q('i1v').textContent = I1 + ' A'; q('i2v').textContent = I2 + ' A'; q('dv').textContent = Math.round(d * 100) + ' cm';
        const dpx = 50 + ((d * 100 - 2) / 18) * (w * 0.6 - 50), xs = [w / 2 - dpx / 2, w / 2 + dpx / 2], sg = [s1, s2], Is = [I1, I2];
        // field marks of the chosen wire
        const xk = xs[show], sk = sg[show];
        for (let y = 22; y < h - 10; y += 30) for (let x = 14; x < w - 6; x += 24) {
          if (Math.abs(x - xs[0]) < 12 || Math.abs(x - xs[1]) < 12) continue;
          const dx = x - xk, into = sk * Math.sign(dx) > 0, k = clamp(1.5 + 70 / Math.abs(dx), 2, 6), a = clamp(0.2 + 25 / Math.abs(dx), 0.2, 0.75);
          ctx.strokeStyle = rgba(col('--muted'), a); ctx.fillStyle = rgba(col('--muted'), a); ctx.lineWidth = 1.4;
          if (into) { ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke(); }
          else { ctx.beginPath(); ctx.arc(x, y, k * 0.6, 0, 7); ctx.fill(); }
        }
        // wires with moving charges
        xs.forEach((x, i) => {
          ctx.strokeStyle = col('--warn'); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x, h - 14); ctx.stroke();
          ctx.fillStyle = col('--pos');
          const off = (((phase * Is[i] * -sg[i]) % 26) + 26) % 26;
          for (let y = 14 + off; y < h - 14; y += 26) { ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); }
          tag(ctx, `I${i ? '₂' : '₁'} ${sg[i] > 0 ? '↑' : '↓'} ${Is[i]} A`, x + (i ? 10 : -10 - 70), 14, { color: col('--pos') });
        });
        // forces
        const B1 = (MU0 * I1) / (2 * Math.PI * d), FL = I2 * B1, attract = s1 === s2;
        const L = clamp(30 + 14 * Math.log10(FL / 1e-6), 26, 90), dir = attract ? 1 : -1;
        arrow(ctx, xs[0], h / 2, xs[0] + dir * L, h / 2, col('--accent'), 4.5, 13);
        arrow(ctx, xs[1], h / 2, xs[1] - dir * L, h / 2, col('--accent'), 4.5, 13);
        tag(ctx, 'F on 1', xs[0] - 28, h / 2 - 40, { color: col('--accent') });
        tag(ctx, 'F on 2', xs[1] - 28, h / 2 + 20, { color: col('--accent') });
        q('ro').innerHTML = `<span>B₁ at wire 2 = μ₀I₁/(2πd) = <b>${fsci(B1)} T</b></span><span>Force per metre on each <b>${fsci(FL)} N/m</b></span><span>The wires <b>${attract ? 'attract (parallel currents)' : 'repel (opposite currents)'}</b></span>`;
      });
      ['d1', 'd2', 'i1', 'i2', 'd', 'show'].forEach((k) => q(k).addEventListener('input', st.request));
      let stop = () => {};
      if (!still()) stop = loop((dt) => { phase += dt * 3; st.draw(); });
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'Two long parallel wires carry currents in the same direction. The wires…', opts: ['attract each other', 'repel each other', 'exert no force on each other', 'twist to become perpendicular'], ans: 0,
        why: 'Wire 1\'s field at wire 2, combined with wire 2\'s current in the right-hand rule, gives a force toward wire 1 (and vice versa). Parallel currents attract.' },
      { q: 'Two long parallel wires carry currents in opposite directions. The wires…', opts: ['repel each other', 'attract each other', 'exert no force on each other', 'attract only if the currents are equal'], ans: 0,
        why: 'Reversing one current reverses the force on it. Antiparallel currents repel.' },
      { q: 'Wire 1 carries 3 times the current of wire 2; they are parallel. Compared with the force wire 2 exerts on wire 1, the force wire 1 exerts on wire 2 is…', opts: ['the same size', '3 times as large', '1/3 as large', '9 times as large'], ans: 0,
        why: 'F/L = μ₀I₁I₂/(2πd) for both wires. It is a Newton\'s third law pair: equal magnitudes, opposite directions.' },
      { q: 'A wire carries current to the right through a uniform magnetic field directed into the page. What is the direction of the force on the wire?',
        fig: svg(280, 140, sGrid(0, 0, 280, 140, 28, true, (x, y) => Math.abs(y - 70) < 12) + sLine(10, 70, 270, 70, 'var(--warn)', 5) + sA(110, 70, 170, 70, 'var(--pos)', 3, 11) + sT(140, 54, 'I', { c: 'var(--pos)' })),
        opts: ['Up the page', 'Down the page', 'To the left', 'Into the page'], ans: 0,
        why: 'Fingers along I (right), curl into the page (B): thumb up. F = ILB, perpendicular to both.' },
      { q: 'A vertical wire carries current up the page in a uniform magnetic field that points to the right. The force on the wire is…',
        fig: svg(260, 150, [30, 75, 120].map((y) => sA(10, y, 250, y, 'var(--muted)', 1.4, 8)).join('') + sT(238, 14, 'B', { c: 'var(--muted)' }) + sLine(130, 10, 130, 140, 'var(--warn)', 5) + sA(130, 110, 130, 45, 'var(--pos)', 3, 11) + sT(146, 50, 'I', { c: 'var(--pos)', a: 'start' })),
        opts: ['into the page', 'out of the page', 'to the left', 'to the right'], ans: 0,
        why: 'Fingers up (I), curl toward the right (B): thumb into the page.' },
      { q: 'A straight wire carrying current lies parallel to a uniform magnetic field. The magnetic force on it is…', opts: ['zero', 'ILB', 'ILB/2', 'directed along the wire'], ans: 0,
        why: 'θ = 0 between I and B, so sin θ = 0 and F = ILB sin θ = 0. The charges move along the field and feel nothing.' },
      { q: 'Two parallel wires a distance d apart feel a force F on each. Both currents are doubled and the separation is doubled. The new force is…', opts: ['2F', '4F', 'F', '8F'], ans: 0,
        why: 'F ∝ I₁I₂/d: (2 × 2)/2 = 2. The force doubles.' },
      { q: 'Wire A carries current out of the page and wire B, to its right, carries current into the page. The force on wire B is…',
        fig: svg(260, 110, sOut(80, 55, 12, 'var(--pos)') + sIn(180, 55, 12, 'var(--pos)') + sT(80, 90, 'A') + sT(180, 90, 'B')),
        opts: ['to the right, away from A', 'to the left, toward A', 'up the page', 'zero'], ans: 0,
        why: 'Opposite currents repel, so B is pushed away from A. (Check: A\'s counterclockwise field at B points up; fingers into the page, curl up: thumb to the right.)' },
      (rng) => {
        const I = rng.int(2, 12), Lc = rng.pick([20, 30, 40, 50, 80]), B = rng.pick([0.2, 0.3, 0.4, 0.5, 0.6]), th = rng.pick([90, 30]);
        const F = I * (Lc / 100) * B * Math.sin((th * Math.PI) / 180);
        return numQ(`A ${Lc} cm length of wire carries ${I} A at ${th}° to a uniform ${B} T field. What is the magnitude of the magnetic force on it?`, F, [2, 100, 0.5, 4], (x) => `${sig(x, 3)} N`,
          `F = ILB sin θ = (${I})(${(Lc / 100).toFixed(2)})(${B})(sin ${th}°) = ${sig(F, 3)} N. Convert the length to metres.`);
      },
      (rng) => {
        const I1 = rng.int(2, 15), I2 = rng.int(2, 15), dc = rng.pick([2, 4, 5, 8, 10]), FL = (MU0 * I1 * I2) / (2 * Math.PI * (dc / 100));
        return numQ(`Two long parallel wires ${dc} cm apart carry ${I1} A and ${I2} A in the same direction. What is the force per metre on each wire?`, FL, [2, 0.01, 0.5], u('N/m'),
          `F/L = μ₀I₁I₂/(2πd) = (2×10⁻⁷)(${I1})(${I2})/(${(dc / 100).toFixed(2)}) = ${fsci(FL, 2)} N/m, attractive since the currents are parallel.`);
      },
    ],
  };

  // =====================================================================
  // 32. Magnetic flux
  // =====================================================================
  C['mg-flux'] = {
    id: 'mg-flux',
    title: 'Magnetic flux',
    builds: 'So far a field acted on charges and currents that were already moving. To make the field <b>create</b> a current, you need a measure of how much field passes through a loop of wire: the flux.',
    big: '<b>Magnetic flux</b> \\(\\Phi_B = BA\\cos\\theta\\) counts how much field passes through a loop (unit: weber, 1 Wb = 1 T·m²). θ is between B and the loop\'s <b>normal</b>. Change <b>B</b>, the <b>area</b>, or the <b>angle</b> and you change the flux.',
    core: ['m-flux'],
    lesson: 'u3-flux',
    teach(el) {
      el.innerHTML = `
<p class="lead">Hold a hoop in the rain. How much water goes through it depends on how hard it is raining, how big the hoop is, and how you tilt it. Magnetic flux is the same idea, with field lines instead of raindrops.</p>
${eq('\\[ \\Phi_B = B A \\cos\\theta \\]', 'where \\(B\\) = field (T), \\(A\\) = loop area (m²), \\(\\theta\\) = angle between \\(\\vec B\\) and the <b>normal</b> (the line perpendicular to the loop\'s face). Unit: weber, Wb = T·m².')}
<ul>
<li><b>Face-on</b> to the field (\\(\\theta = 0\\)): maximum flux \\(BA\\).</li>
<li><b>Edge-on</b> (loop plane parallel to B, \\(\\theta = 90°\\)): the lines slide past, \\(\\Phi = 0\\).</li>
<li>Three ways to change flux: change <b>B</b>, change <b>A</b>, or change <b>θ</b> (rotate the loop).</li>
</ul>
${simBox('flux', `<label>B <input type="range" data-k="B" min="0.25" max="1" step="0.05" value="0.6"> <span data-k="Bv"></span></label>
<label>Loop side <input type="range" data-k="s" min="0.1" max="0.4" step="0.01" value="0.3"> <span data-k="sv"></span></label>
<label>Angle θ <input type="range" data-k="t" min="0" max="360" step="1" value="30"> <span data-k="tv"></span></label>
<label><input type="checkbox" data-k="spin"> Spin the loop</label>`,
  'Side view: the field points right and the square loop (orange) is seen from the side, tilted at θ. Highlighted lines are the ones that pass through it. The graph shows Φ = BA cos θ against θ; the dot is the loop now. Past 90° the field enters the other face, so Φ is negative.')}
${call('mistake', 'Common mistake', 'Using the angle between B and the <b>plane</b> of the loop. θ is measured from the <b>normal</b>. If B makes 30° with the plane, it makes 60° with the normal, and \\(\\Phi = BA\\cos 60°\\).')}
${call('ap', 'On the AP exam', 'Only the part of the loop that is inside the field counts. If a loop is bigger than the field region, use the area of the field inside the loop.')}
${check('A loop lies flat on a table in a field pointing straight up. It is turned until it stands on its edge. Its flux…', ['goes from BA to zero', 'goes from zero to BA', 'stays BA', 'doubles'], 0, 'Flat on the table its normal is vertical, along B (θ = 0, Φ = BA). On edge, the normal is horizontal (θ = 90°, Φ = 0).')}
`;
      const host = el.querySelector('[data-sim="flux"]'), q = q$(host), cv = host.querySelector('canvas');
      if (still()) q('spin').checked = false;
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const B = +q('B').value, side = +q('s').value, tdeg = +q('t').value, th = (tdeg * Math.PI) / 180;
        q('Bv').textContent = B.toFixed(2) + ' T'; q('sv').textContent = side.toFixed(2) + ' m'; q('tv').textContent = tdeg + '°';
        const pw = w * 0.52, cx = pw / 2, cy = h / 2, hl = (side * h * 1.9) / 2;
        const nx = Math.cos(th), ny = -Math.sin(th), dx = Math.sin(th), dy = Math.cos(th);
        const gap = clamp(11 / B, 11, 44), half = hl * Math.abs(Math.cos(th));
        let n = 0;
        for (let y = cy - Math.floor(cy / gap) * gap; y < h; y += gap) {
          const through = Math.abs(y - cy) < half;
          if (through) n++;
          arrow(ctx, 8, y, pw - 8, y, through ? col('--accent') : rgba(col('--muted'), 0.45), through ? 2.2 : 1.3, 7);
        }
        const ox = 16, oy = -11, p1 = [cx - dx * hl, cy - dy * hl], p2 = [cx + dx * hl, cy + dy * hl];
        ctx.fillStyle = rgba(col('--warn'), 0.16); ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p2[0] + ox, p2[1] + oy); ctx.lineTo(p1[0] + ox, p1[1] + oy); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = rgba(col('--warn'), 0.55); ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = col('--warn'); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
        arrow(ctx, cx, cy, cx + nx * 46, cy + ny * 46, col('--good'), 2.5, 9);
        text(ctx, 'normal', cx + nx * 62, cy + ny * 60, { color: col('--good'), weight: 700, size: 12 });
        tag(ctx, 'B →', 8, 6, { color: col('--muted') });
        ctx.strokeStyle = col('--border'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pw, 8); ctx.lineTo(pw, h - 8); ctx.stroke();
        const box = { x: pw + 24, y: 14, w: w - pw - 36, h: h - 40 };
        const ax = axes(ctx, box, { xMax: 360, yMin: -0.17, yMax: 0.17, yLabel: 'Φ (Wb)', xLabel: 'θ (°)' });
        plot(ctx, ax, (t) => B * side * side * Math.cos((t * Math.PI) / 180), 360, col('--accent'), 2);
        const phi = B * side * side * Math.cos(th);
        ctx.fillStyle = col('--warn'); ctx.beginPath(); ctx.arc(ax.X(tdeg), ax.Y(phi), 5, 0, 7); ctx.fill();
        [0, 90, 180, 270, 360].forEach((t) => text(ctx, String(t), ax.X(t), box.y + box.h + 12, { color: col('--muted'), size: 10 }));
        q('ro').innerHTML = `<span>A = <b>${(side * side).toFixed(3)} m²</b></span><span>cos θ = <b>${Math.cos(th).toFixed(2)}</b></span><span>Φ = BA cos θ = <b>${phi.toFixed(4)} Wb</b></span><span>Lines through loop <b>${n}</b></span>`;
      });
      ['B', 's', 't'].forEach((k) => q(k).addEventListener('input', st.request));
      const stop = loop((dt) => { if (!q('spin').checked || still()) return; q('t').value = String((+q('t').value + dt * 45) % 360); st.draw(); });
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'A square loop is held so that its plane is parallel to a uniform magnetic field (side view shown). The magnetic flux through it is…',
        fig: svg(280, 130, [20, 50, 80, 110].map((y) => sA(10, y, 270, y, 'var(--muted)', 1.4, 8)).join('') + sLine(80, 65, 200, 65, 'var(--warn)', 5) + sT(140, 92, 'loop (edge view)', { c: 'var(--warn)', s: 12 }) + sT(258, 8, 'B', { c: 'var(--muted)' })),
        opts: ['zero', 'BA', 'BA/2', 'it depends on the loop\'s resistance'], ans: 0,
        why: 'The loop\'s normal is perpendicular to B (θ = 90°), so Φ = BA cos 90° = 0. The field lines slide past without passing through.' },
      { q: 'The radius of a circular loop held face-on to a uniform field is doubled. The flux through it…', opts: ['quadruples', 'doubles', 'stays the same', 'halves'], ans: 0,
        why: 'A = πr², so doubling r multiplies the area, and the flux, by 4.' },
      { q: 'A loop sits in a uniform magnetic field. Which of these does NOT change the flux through it?', opts: ['Sliding the loop sideways while it stays entirely inside the uniform field', 'Rotating the loop', 'Squashing the loop to a smaller area', 'Increasing the field strength'], ans: 0,
        why: 'Flux depends on B, A and θ. Moving the loop within a uniform field changes none of them. The other three each change one.' },
      { q: 'Which is equivalent to the weber, the unit of magnetic flux?', opts: ['T·m²', 'T/m²', 'T·m', 'A·m²'], ans: 0,
        why: 'Φ = BA, so its unit is tesla × square metre.' },
      { q: 'A loop is face-on to a uniform field (θ = 0). It is rotated so that its normal makes 60° with the field. The flux becomes…', opts: ['half of its original value', 'zero', 'the same as before', '0.87 of its original value'], ans: 0,
        why: 'Φ = BA cos θ, and cos 60° = 0.5. (0.87 = cos 30° would be the answer if the field made 60° with the plane.)' },
      { q: 'A uniform 0.40 T field into the page fills only a 10 cm × 10 cm square region. A 20 cm × 20 cm wire loop surrounds that region, face-on to the field. What is the flux through the loop?',
        fig: svg(240, 180, sRect(30, 20, 180, 140, 'var(--warn)', 'none', 4) + sRect(75, 45, 90, 90, 'var(--border)', 'var(--surface-2)', 1.5) + sGrid(75, 45, 90, 90, 22, true) + sT(120, 150, 'field region 10 cm × 10 cm', { s: 11, c: 'var(--muted)' }) + sT(120, 10, 'loop 20 cm × 20 cm', { s: 11, c: 'var(--warn)' })),
        opts: ['0.0040 Wb', '0.016 Wb', '0.040 Wb', '0 Wb'], ans: 0,
        why: 'Only the area that actually has field through it counts: Φ = (0.40 T)(0.10 m)² = 0.0040 Wb. Using the whole loop area gives 0.016 Wb, which is wrong.' },
      { q: 'A loop spins at a steady rate in a uniform field. Which best describes a graph of the flux through it against time?', opts: ['A cosine-shaped wave swinging between +BA and −BA', 'A straight line rising steadily', 'A constant value BA', 'A wave that stays between 0 and +BA'], ans: 0,
        why: 'Φ = BA cos θ with θ increasing steadily, so Φ oscillates like a cosine. When the loop has turned past 90° the field goes through the other face, so the flux is negative.' },
      { q: 'Rank the flux through three loops. A: area A, field B, face-on. B: area 2A, field B/2, face-on. C: area A, field 2B, normal at 60° to the field.', opts: ['A = B = C', 'A > B > C', 'C > A > B', 'B > A > C'], ans: 0,
        why: 'A: BA. B: (B/2)(2A) = BA. C: (2B)(A)(cos 60°) = BA. All equal.' },
      (rng) => {
        const B = rng.pick([0.2, 0.3, 0.4, 0.5, 0.6, 0.8]), a = rng.int(10, 40), b = rng.int(10, 40), phi = B * (a / 100) * (b / 100);
        return numQ(`A ${a} cm × ${b} cm rectangular loop is face-on to a uniform ${B} T field. What is the flux through it?`, phi, [1e4, 2, 0.5], u('Wb'),
          `Φ = BA = (${B})(${(a / 100).toFixed(2)} × ${(b / 100).toFixed(2)}) = ${fsci(phi, 2)} Wb. Convert cm to m before multiplying.`);
      },
      (rng) => {
        const B = rng.pick([0.2, 0.4, 0.5, 0.6]), A = rng.pick([0.02, 0.05, 0.1, 0.2]), al = rng.pick([30, 60]);
        const phi = B * A * Math.sin((al * Math.PI) / 180), f = (x) => `${sig(x, 3)} Wb`;
        const opts = [f(phi), f(B * A * Math.cos((al * Math.PI) / 180)), f(B * A), '0 Wb'];
        return { q: `A uniform ${B} T field makes an angle of ${al}° with the <b>plane</b> of a ${A} m² loop. What is the flux through the loop?`, opts, ans: 0,
          why: `θ in Φ = BA cos θ is measured from the normal. ${al}° from the plane is ${90 - al}° from the normal, so Φ = (${B})(${A})cos ${90 - al}° = ${f(phi)}.` };
      },
    ],
  };

  // =====================================================================
  // 33. Faraday's law
  // =====================================================================
  const phiGraph = () => {
    const X = (t) => 50 + t * 44, Y = (p) => 130 - p * 25;
    let s = sLine(50, 130, 290, 130, 'var(--text)', 1.5) + sLine(50, 130, 50, 12, 'var(--text)', 1.5);
    for (let t = 1; t <= 5; t++) s += sLine(X(t), 130, X(t), 134, 'var(--text)', 1.2) + sT(X(t), 145, String(t), { s: 11, c: 'var(--muted)' });
    [2, 4].forEach((p) => { s += sLine(46, Y(p), 50, Y(p), 'var(--text)', 1.2) + sT(40, Y(p), String(p), { s: 11, c: 'var(--muted)', a: 'end' }); });
    s += `<polyline points="${X(0)},${Y(0)} ${X(2)},${Y(4)} ${X(4)},${Y(4)} ${X(5)},${Y(0)}" style="fill:none;stroke:var(--accent);stroke-width:2.5"/>`;
    return svg(310, 160, s + sT(300, 145, 't (s)', { s: 11, c: 'var(--muted)', a: 'end' }) + sT(58, 12, 'Φ (mWb)', { s: 11, c: 'var(--muted)', a: 'start' }));
  };
  C['mg-faraday'] = {
    id: 'mg-faraday',
    title: "Faraday's law: changing flux makes emf",
    builds: 'Flux measures how much field passes through a loop. Faraday\'s discovery is that the flux itself does nothing; <b>changing</b> it drives charge around the loop like a battery would.',
    big: 'An emf is induced in a loop <b>only while the flux through it is changing</b>: \\(\\varepsilon = -N\\dfrac{\\Delta\\Phi_B}{\\Delta t}\\). A strong but <b>steady</b> field induces nothing. On a Φ–t graph, the emf is the <b>slope</b>.',
    core: ['m-faraday'],
    lesson: 'u3-induction',
    teach(el) {
      el.innerHTML = `
<p class="lead">Faraday expected a strong magnet next to a coil to make a current. It did not. The meter only twitched when the magnet was <b>moving</b>. The current comes from change, not from field.</p>
${eq('\\[ \\varepsilon = -N \\frac{\\Delta \\Phi_B}{\\Delta t} \\]', 'where \\(\\varepsilon\\) = induced emf (V), \\(N\\) = number of turns, \\(\\Delta\\Phi_B/\\Delta t\\) = rate of change of flux through one turn (Wb/s). The minus sign is Lenz\'s law (next concept).')}
<ul>
<li><b>Faster change, bigger emf.</b> Push the magnet in twice as fast: same ΔΦ in half the time, twice the emf.</li>
<li><b>More turns, bigger emf.</b> Each turn adds its own emf in series, like cells in a battery.</li>
<li><b>No change, no emf</b>, however strong the field.</li>
</ul>
<p>The induced emf drives a current \\(I = \\varepsilon/R\\) around the circuit, just like the battery emf in a circuit.</p>
${simBox('ind', `<button class="btn small primary" data-k="auto">Stop</button><button class="btn small" data-k="flip">Flip the magnet</button>
<label>Turns N <select data-k="N"><option value="1">1</option><option value="3" selected>3</option><option value="5">5</option></select></label>`,
  'Drag the magnet toward and away from the coil (or let it wave). Left graph: flux through each turn. Right graph: emf, which tracks the <b>slope</b> of the flux graph. Hold the magnet still right next to the coil: big flux, zero emf. More turns: bigger needle swing.')}
${call('mistake', 'Common mistake', 'Thinking a large flux means a large emf. The emf depends on how fast the flux <b>changes</b>. At the moment the flux is largest (top of the Φ–t curve) the slope is zero, and so is the emf.')}
${call('ap', 'On the AP exam', 'Be ready to sketch ε(t) from a Φ(t) graph: steep parts give large emf, flat parts give zero, and the sign flips when the slope changes sign.')}
${check('A strong magnet sits motionless inside a coil connected to a meter. The meter reads…', ['zero', 'a large steady current', 'a current that slowly decays', 'it depends on which pole is inside'], 0, 'The flux is large but not changing, so ΔΦ/Δt = 0 and no emf is induced.')}
`;
      const host = el.querySelector('[data-sim="ind"]'), q = q$(host), cv = host.querySelector('canvas');
      const s = { x: 0.375, pole: 1, auto: !still(), t: 0, hist: [], last: 0.375, emf: 0 };
      q('auto').textContent = s.auto ? 'Stop' : 'Wave it automatically';
      const flux = (x) => s.pole / Math.pow(1 + Math.pow((0.55 - x) / 0.12, 2), 1.5);
      const mwOf = (w) => Math.min(150, w * 0.24);
      const st = stage(cv, 0.6, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const N = +q('N').value, top = h * 0.55, my = top * 0.5, coilX = w * 0.62, mw = mwOf(w), mh = 34, mx = s.x * w - mw;
        const near = s.pole > 0 ? 'N' : 'S';
        barMagnet(ctx, mx, mx + mw, my, mh, near !== 'N');
        const ch = top * 0.34;
        // galvanometer and leads
        const gx = w * 0.87, gr = Math.min(36, w * 0.06);
        ctx.strokeStyle = col('--muted'); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(coilX, my - ch); ctx.lineTo(gx, my - ch); ctx.lineTo(gx, my - gr); ctx.moveTo(coilX + (N - 1) * 7, my + ch); ctx.lineTo(gx, my + ch); ctx.lineTo(gx, my + gr); ctx.stroke();
        ctx.strokeStyle = col('--warn'); ctx.lineWidth = 4;
        for (let i = 0; i < N; i++) { ctx.beginPath(); ctx.ellipse(coilX + i * 7, my, 12, ch, 0, 0, 7); ctx.stroke(); }
        ctx.fillStyle = col('--surface'); ctx.strokeStyle = col('--text'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(gx, my, gr, 0, 7); ctx.fill(); ctx.stroke();
        for (let k = -2; k <= 2; k++) { const a = (k * Math.PI) / 6; ctx.strokeStyle = col('--muted'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(gx + Math.sin(a) * gr * 0.75, my - Math.cos(a) * gr * 0.75); ctx.lineTo(gx + Math.sin(a) * gr * 0.92, my - Math.cos(a) * gr * 0.92); ctx.stroke(); }
        const na = (clamp(s.emf, -1.2, 1.2) / 1.2) * (Math.PI / 3);
        ctx.strokeStyle = col('--accent'); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(gx, my + gr * 0.3); ctx.lineTo(gx + Math.sin(na) * gr * 0.85, my - Math.cos(na) * gr * 0.85); ctx.stroke();
        text(ctx, 'G', gx, my + gr * 0.55, { color: col('--muted'), weight: 700, size: 11 });
        // graphs
        const bw = (w - 76) / 2, by = top + 12, bh = h - top - 22;
        const H = s.hist, n = Math.max(1, H.length - 1);
        const a1 = axes(ctx, { x: 30, y: by, w: bw, h: bh }, { xMax: 150, yMin: -1.15, yMax: 1.15, yLabel: 'Φ per turn', xLabel: 'time →' });
        plot(ctx, a1, (i) => (H[Math.round(i)] ? H[Math.round(i)].phi : 0), n, col('--warn'), 2, n);
        const a2 = axes(ctx, { x: 46 + bw, y: by, w: bw, h: bh }, { xMax: 150, yMin: -1.2, yMax: 1.2, yLabel: 'emf ε', xLabel: 'time →' });
        plot(ctx, a2, (i) => (H[Math.round(i)] ? clamp(H[Math.round(i)].emf, -1.2, 1.2) : 0), n, col('--accent'), 2, n);
        const e = s.emf, ph = flux(s.x), dphi = H.length > 1 ? H[H.length - 1].phi - H[H.length - 2].phi : 0;
        q('ro').innerHTML = `<span>Flux per turn <b>${Math.round(ph * 100)}%</b> of max</span><span>Flux is <b>${Math.abs(e) < 0.02 ? 'steady' : (dphi > 0) ? 'increasing' : 'decreasing'}</b></span><span>emf <b>${Math.abs(e) < 0.02 ? 'zero' : Math.round(Math.abs(e) * 100) + '% of scale'}</b> with N = ${N}</span>`;
      });
      drag(cv, (x, y) => (y < st.h * 0.55 && Math.abs(x - (s.x * st.w - mwOf(st.w) / 2)) < mwOf(st.w) / 2 + 20 ? 1 : null), (_, x) => {
        s.auto = false; q('auto').textContent = 'Wave it automatically';
        s.x = clamp((x + mwOf(st.w) / 2) / st.w, 0.2, 0.55);
      });
      q('flip').addEventListener('click', () => { s.pole *= -1; s.hist = []; s.last = s.x; st.request(); });
      q('auto').addEventListener('click', () => { s.auto = !s.auto; q('auto').textContent = s.auto ? 'Stop' : 'Wave it automatically'; });
      q('N').addEventListener('input', () => { s.hist = []; st.request(); });
      for (let i = 0; i < 2; i++) s.hist.push({ phi: flux(s.x), emf: 0 });
      const stop = loop((dt) => {
        s.t += dt;
        if (s.auto) s.x = 0.375 + 0.165 * Math.sin(s.t * 1.6);
        const phi = flux(s.x), prev = flux(s.last), N = +q('N').value;
        const raw = dt > 0 ? (-N * (phi - prev) / dt) * 0.12 : 0;
        s.emf += (raw - s.emf) * Math.min(1, dt * 14);
        s.last = s.x;
        if (still() && !s.auto && Math.abs(s.emf) < 1e-3 && Math.abs(phi - prev) < 1e-6) return;
        s.hist.push({ phi, emf: s.emf }); if (s.hist.length > 151) s.hist.shift();
        st.draw();
      });
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'A bar magnet is pushed into a coil and then held at rest inside it. While it is at rest, the induced emf in the coil is…', opts: ['zero', 'at its maximum, because the flux is largest', 'steady and nonzero', 'reversed compared with when it was moving'], ans: 0,
        why: 'Emf comes from a <b>changing</b> flux. At rest, the flux is large but constant, so ε = −N ΔΦ/Δt = 0.' },
      { q: 'A magnet is pushed into a coil, taking 0.2 s. It is then pulled out and pushed in again from the same starting point in 0.1 s. Compared with the first push, the average emf during the second push is…', opts: ['twice as large', 'the same', 'half as large', 'four times as large'], ans: 0,
        why: 'The flux changes by the same ΔΦ but in half the time, so ΔΦ/Δt, and the emf, doubles.' },
      { q: 'A coil is replaced by one of the same size with twice as many turns. The same magnet motion now induces…', opts: ['twice the emf', 'the same emf', 'half the emf', 'four times the emf'], ans: 0,
        why: 'ε = −N ΔΦ/Δt. Each turn contributes the same emf, and the turns add in series.' },
      { q: 'The graph shows the magnetic flux through a loop against time. During which interval is the magnitude of the induced emf greatest?', fig: phiGraph(),
        opts: ['4 s to 5 s', '0 to 2 s', '2 s to 4 s', 'It is the same in all three'], ans: 0,
        why: 'The emf is the slope of the Φ–t graph. The steepest segment is 4–5 s (4 mWb in 1 s, versus 4 mWb in 2 s from 0–2 s).' },
      { q: 'Using the same graph: what is the induced emf between 2 s and 4 s?', fig: phiGraph(),
        opts: ['Zero', '4 mV', '2 mV', '8 mV'], ans: 0,
        why: 'The flux is at its largest, 4 mWb, but it is not changing: the graph is flat, so the slope (and the emf) is zero.' },
      { q: 'A wire loop moves at constant velocity through a region of uniform magnetic field, staying completely inside the field the whole time. The induced emf is…', opts: ['zero', 'proportional to its speed', 'maximum', 'proportional to B'], ans: 0,
        why: 'B, A and θ all stay the same, so the flux through the loop does not change. No change in flux, no emf.' },
      { q: 'A loop spins steadily in a uniform field (a generator). At the instant the induced emf is largest, the flux through the loop is…', opts: ['zero (the loop is edge-on to the field)', 'maximum (the loop is face-on)', 'half its maximum', 'the emf is the same at every instant'], ans: 0,
        why: 'Φ = BA cos θ is a cosine wave, and the emf is its slope. A cosine is steepest where it crosses zero, so the emf peaks when the flux is zero.' },
      (rng) => {
        const N = rng.pick([10, 20, 50, 100, 200]), A = rng.pick([0.01, 0.02, 0.04, 0.05]), B1 = rng.pick([0.1, 0.2]), B2 = rng.pick([0.5, 0.6, 0.8]), dt = rng.pick([0.1, 0.2, 0.4, 0.5]);
        const e = (N * A * (B2 - B1)) / dt;
        return numQ(`A ${N}-turn coil of area ${A} m² is face-on to a magnetic field that increases steadily from ${B1} T to ${B2} T in ${dt} s. What is the magnitude of the induced emf?`, e,
          [1 / N, B2 / (B2 - B1), dt * dt], (x) => `${sig(x, 3)} V`,
          `|ε| = N·A·ΔB/Δt = (${N})(${A})(${sig(B2 - B1, 2)})/(${dt}) = ${sig(e, 3)} V. Use the <b>change</b> in B and include all ${N} turns.`);
      },
      (rng) => {
        const A = rng.pick([0.02, 0.05, 0.1, 0.2]), rate = rng.pick([0.2, 0.4, 0.5, 1.5, 2]), R = rng.pick([2, 4, 5, 8, 10]);
        const I = (A * rate) / R;
        return numQ(`A single loop of area ${A} m² and resistance ${R} Ω is face-on to a field changing at ${rate} T/s. What current flows in the loop?`, I,
          [R * R, 1 / A, 2], u('A'),
          `ε = A·ΔB/Δt = (${A})(${rate}) = ${sig(A * rate, 3)} V, then I = ε/R = ${sig(A * rate, 3)}/${R} = ${fsci(I, 2)} A.`);
      },
      (rng) => {
        const p1 = rng.int(1, 4) * 2, p2 = p1 + rng.int(1, 5) * 2, dt = rng.pick([2, 4, 5]), N = rng.pick([1, 10, 25]);
        const e = (N * (p2 - p1)) / dt;
        return numQ(`The flux through each turn of a ${N}-turn coil rises steadily from ${p1} mWb to ${p2} mWb in ${dt} ms. What is the magnitude of the average induced emf?`, e,
          [p2 / (p2 - p1), 1 / N === 1 ? 2 : 1 / N, 1000], (x) => `${sig(x, 3)} V`,
          `|ε| = N ΔΦ/Δt = (${N})(${p2 - p1}×10⁻³ Wb)/(${dt}×10⁻³ s) = ${sig(e, 3)} V. The milli prefixes cancel.`);
      },
    ],
  };

  // =====================================================================
  // 34. Lenz's law
  // =====================================================================
  const lenzFig = (into, inc) => svg(240, 170, sGrid(0, 0, 240, 170, 26, into) + `<circle cx="120" cy="85" r="52" style="fill:none;stroke:var(--warn);stroke-width:5"/>` +
    sT(120, 158, `B ${into ? 'into page' : 'out of page'}, ${inc ? 'increasing' : 'decreasing'}`, { s: 12, c: 'var(--text)' }));
  C['mg-lenz'] = {
    id: 'mg-lenz',
    title: "Lenz's law: induced current opposes the change",
    builds: 'Faraday\'s law tells you <b>how big</b> the induced emf is. The minus sign in \\(\\varepsilon = -N\\,\\Delta\\Phi/\\Delta t\\) tells you <b>which way</b> the current goes.',
    big: 'The induced current flows so that <b>its own magnetic field opposes the change in flux</b>. If the flux is growing, the induced field points against it; if it is shrinking, the induced field points along it. This is <b>energy conservation</b>.',
    core: ['m-lenz'],
    lesson: 'u3-induction',
    teach(el) {
      el.innerHTML = `
<p class="lead">Nature is stubborn about flux. Whatever you do to the flux through a loop, the loop's induced current tries to undo it.</p>
<p>A recipe that works every time:</p>
<ol>
<li>Which way does the external \\(\\vec B\\) point through the loop?</li>
<li>Is the flux <b>increasing</b> or <b>decreasing</b>?</li>
<li>The induced field points <b>opposite</b> to B if the flux is increasing, and <b>the same way</b> as B if it is decreasing.</li>
<li>Right-hand grip: thumb along the induced field at the centre, fingers give the current. Out of the page = counterclockwise; into the page = clockwise.</li>
</ol>
${simBox('lenz', `<label>External B <select data-k="dir"><option value="-1">into the page ⊗</option><option value="1">out of the page ⊙</option></select></label>
<label>Its strength is <select data-k="chg"><option value="1">increasing</option><option value="-1">decreasing</option><option value="0">steady</option></select></label>`,
  'The marks grow as the external field strengthens. The blue symbol in the loop is the induced field and the red dots are the induced current. Try "decreasing": the induced field points the <b>same</b> way as the external one, trying to keep the flux from falling.')}
<p><b>Why it must be so:</b> if the induced current <b>helped</b> the change, a magnet nudged toward a coil would be pulled in faster, making more current, pulling harder, forever: free energy. Instead, you must do work against the opposing force, and that work becomes the electrical energy in the circuit.</p>
${call('mistake', 'Common mistake', 'Saying "the induced field is opposite to the external field". It opposes the <b>change</b>, not the field. When the flux is decreasing, the induced field points the same way as the external field.')}
${call('ap', 'On the AP exam', 'Magnet-and-coil questions: a north pole approaching a coil makes the near face of the coil a north pole (repelling it); a north pole leaving makes the near face a south pole (pulling it back).')}
${check('A loop sits in a field pointing out of the page. The field is decreasing. The induced current is…', ['counterclockwise', 'clockwise', 'zero', 'it depends on the loop\'s resistance'], 0, 'Flux out of the page is falling, so the induced field points out of the page to prop it up. Out of the page at the centre means counterclockwise.')}
`;
      const host = el.querySelector('[data-sim="lenz"]'), q = q$(host), cv = host.querySelector('canvas');
      let t = 0.5, ph = 0;
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const ext = +q('dir').value, c = +q('chg').value;
        const B = c > 0 ? 0.25 + 0.75 * t : c < 0 ? 1 - 0.75 * t : 0.6;
        const pw = w * 0.56, cx = pw / 2, cy = h / 2, R = Math.min(pw, h) * 0.33;
        fieldMarks(ctx, 0, 0, pw, h, ext, 32, 0.12 + 0.4 * B, 2 + 3.5 * B);
        ctx.strokeStyle = col('--warn'); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
        const ind = c === 0 ? 0 : -ext * c; // +1: induced B out of page
        if (ind) {
          const sgn = ind > 0 ? 1 : -1; // +1 counterclockwise on screen
          ctx.fillStyle = col('--pos');
          for (let k = 0; k < 14; k++) { const a = (k / 14) * 2 * Math.PI + ph * sgn; ctx.beginPath(); ctx.arc(cx + R * Math.cos(a), cy - R * Math.sin(a), 3.2, 0, 7); ctx.fill(); }
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2 + Math.PI / 4, x = cx + (R + 16) * Math.cos(a), y = cy - (R + 16) * Math.sin(a), tx = -Math.sin(a) * sgn, ty = -Math.cos(a) * sgn;
            arrow(ctx, x - tx * 9, y - ty * 9, x + tx * 9, y + ty * 9, col('--pos'), 2.5, 8);
          }
          ctx.fillStyle = col('--surface'); ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 7); ctx.fill();
          zSymbol(ctx, cx, cy, 20, ind > 0, col('--accent'));
          text(ctx, 'induced B', cx, cy + 36, { color: col('--accent'), weight: 700, size: 12 });
        } else text(ctx, 'no induced current', cx, cy, { color: col('--muted'), weight: 700 });
        // reasoning panel
        const x0 = pw + 18, lines = [
          ['1. External B through the loop', ext < 0 ? 'into the page ⊗' : 'out of the page ⊙'],
          ['2. Flux is', c > 0 ? 'increasing' : c < 0 ? 'decreasing' : 'steady (not changing)'],
          ['3. Induced B points', ind ? `${ind > 0 ? 'out of' : 'into'} the page (${c > 0 ? 'against' : 'along'} B)` : 'nowhere: nothing to oppose'],
          ['4. Induced current', ind ? (ind > 0 ? 'counterclockwise' : 'clockwise') : 'none'],
        ];
        const step = (h - 24) / 4;
        lines.forEach(([a, b], i) => {
          const y = 18 + i * step;
          text(ctx, a, x0, y + 8, { align: 'left', color: col('--muted'), size: 12, weight: 600 });
          text(ctx, b, x0, y + 28, { align: 'left', color: i === 3 ? col('--pos') : i === 2 ? col('--accent') : col('--text'), size: 14, weight: 700 });
        });
        q('ro').innerHTML = `<span>External |B| <b>${B.toFixed(2)} T</b></span><span>Induced field <b>${ind ? (c > 0 ? 'opposes' : 'supports') + ' the external field' : 'none'}</b></span><span>Either way it <b>${ind ? 'opposes the change' : 'has no change to oppose'}</b></span>`;
      });
      ['dir', 'chg'].forEach((k) => q(k).addEventListener('input', () => { t = still() ? 0.5 : 0; st.request(); }));
      let stop = () => {};
      if (!still()) stop = loop((dt) => { t = (t + dt / 3) % 1; ph += dt * 1.6; st.draw(); });
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'The magnetic field into the page through this loop is increasing. What is the direction of the induced current?', fig: lenzFig(true, true),
        opts: ['Counterclockwise', 'Clockwise', 'No current', 'It alternates'], ans: 0,
        why: 'Flux into the page is growing, so the induced field points out of the page to oppose it. Out of the page at the centre means counterclockwise current.' },
      { q: 'The magnetic field out of the page through this loop is decreasing. What is the direction of the induced current?', fig: lenzFig(false, false),
        opts: ['Counterclockwise', 'Clockwise', 'No current', 'It depends on the loop\'s size'], ans: 0,
        why: 'Flux out of the page is falling, so the induced field points out of the page to keep it up. That needs a counterclockwise current.' },
      { q: 'The north pole of a bar magnet is pushed toward one end of a coil. The induced current makes that end of the coil behave like…', opts: ['a north pole, repelling the magnet', 'a south pole, attracting the magnet', 'no pole at all', 'a north pole, attracting the magnet'], ans: 0,
        why: 'The flux from the approaching N pole is increasing, so the coil opposes it by presenting a north face, which pushes back on the magnet.' },
      { q: 'The north pole of a bar magnet is pulled away from one end of a coil. The induced current makes that end of the coil behave like…', opts: ['a south pole, attracting the magnet back', 'a north pole, repelling the magnet', 'no pole at all', 'a south pole, repelling the magnet'], ans: 0,
        why: 'The flux is decreasing, so the coil tries to keep it: its near face becomes a south pole, which pulls on the departing north pole.' },
      { q: 'A loop is in a magnetic field into the page that is <b>decreasing</b>. The magnetic field produced by the induced current, at the centre of the loop, points…', opts: ['into the page, the same way as the external field', 'out of the page, opposite to the external field', 'in the plane of the loop', 'nowhere: there is no induced current'], ans: 0,
        why: 'Lenz\'s law opposes the <b>change</b>. The flux into the page is shrinking, so the induced field points into the page to make up for the loss.' },
      { q: 'Why must the induced current oppose the change in flux, rather than help it?', opts: ['Otherwise a small change would grow by itself, creating energy from nothing', 'Because charge is conserved', 'Because magnetic fields always point from N to S', 'Because resistance always opposes current'], ans: 0,
        why: 'If the induced current reinforced the change, it would run away, producing ever more current with no work done. Lenz\'s law is energy conservation: you must do work against the opposing force.' },
      { q: 'A square loop is pulled to the right out of a region of magnetic field directed into the page. While it is leaving the field, the induced current in the loop is…',
        fig: svg(300, 150, sRect(0, 10, 160, 130, 'var(--border)', 'var(--surface-2)', 1.5) + sGrid(0, 10, 160, 130, 26, true) + sRect(110, 40, 90, 70, 'var(--warn)', 'none', 4) + sA(210, 75, 270, 75, 'var(--good)', 3, 10) + sT(282, 75, 'v', { c: 'var(--good)' })),
        opts: ['clockwise', 'counterclockwise', 'zero', 'clockwise, then counterclockwise'], ans: 0,
        why: 'Less of the loop is in the field, so the flux into the page is decreasing. The induced field points into the page to oppose the loss: clockwise current.' },
      { q: 'A strong magnet dropped down a vertical copper pipe falls much more slowly than one dropped beside the pipe. Why?', opts: ['The moving magnet induces currents in the pipe whose fields oppose its motion', 'Copper is attracted to magnets like iron is', 'Air pressure in the pipe slows it down', 'The pipe blocks gravity'], ans: 0,
        why: 'Copper is not ferromagnetic. But the falling magnet changes the flux through rings of the pipe, inducing currents that (by Lenz\'s law) push up on the magnet: magnetic braking.' },
      { q: 'A metal ring rests on top of a coil around an iron core. When a switch turns on a current in the coil, the ring jumps up. This happens because…', opts: ['the ring\'s induced current makes a field opposing the coil\'s new field, so they repel', 'the ring is attracted to the iron core', 'the ring becomes charged', 'the current in the coil heats the ring'], ans: 0,
        why: 'Switching on the coil suddenly increases the flux through the ring. The ring\'s induced current opposes it, which means a field facing the coil\'s field: like poles, repulsion.' },
      (rng) => {
        const into = rng.int(0, 1) === 1, chg = rng.pick(['increasing', 'decreasing', 'steady']);
        let ans;
        if (chg === 'steady') ans = 'No current';
        else ans = (into === (chg === 'increasing')) ? 'Counterclockwise' : 'Clockwise';
        const opts = ['Clockwise', 'Counterclockwise', 'No current', 'Clockwise and counterclockwise alternately'];
        return { q: `A flat loop lies in the plane of the page in a uniform magnetic field pointing ${into ? 'into' : 'out of'} the page. The field strength is ${chg === 'steady' ? 'held constant' : chg}. What is the induced current in the loop?`,
          opts, ans: opts.indexOf(ans),
          why: chg === 'steady' ? 'A steady field means no change of flux, so no emf and no current.'
            : `Flux ${into ? 'into' : 'out of'} the page is ${chg}, so the induced field points ${(into === (chg === 'increasing')) ? 'out of' : 'into'} the page. By the right-hand grip rule that is a ${ans.toLowerCase()} current.` };
      },
      (rng) => {
        const pole = rng.pick(['north', 'south']), toward = rng.int(0, 1) === 1;
        const face = toward ? pole : pole === 'north' ? 'south' : 'north';
        const ans = `A ${face} pole, ${toward ? 'repelling' : 'attracting'} the magnet`;
        const opts = ['A north pole, repelling the magnet', 'A south pole, repelling the magnet', 'A north pole, attracting the magnet', 'A south pole, attracting the magnet'];
        return { q: `The ${pole} pole of a bar magnet is ${toward ? 'pushed toward' : 'pulled away from'} the end of a coil connected to a resistor. What does the induced current make the near end of the coil?`, opts, ans: opts.indexOf(ans),
          why: `The induced current opposes the motion that changes the flux. ${toward ? 'An approaching pole is pushed back, so the near face matches it' : 'A departing pole is held back, so the near face is the opposite pole'}: ${face}.` };
      },
    ],
  };

  // =====================================================================
  // 35. Motional emf
  // =====================================================================
  const rodFig = () => svg(300, 160, sGrid(0, 0, 300, 160, 28, true) + sLine(30, 25, 290, 25, 'var(--text)', 4) + sLine(30, 135, 290, 135, 'var(--text)', 4) + sLine(30, 25, 30, 135, 'var(--text)', 3) + sT(18, 80, 'R') +
    `<rect x="175" y="15" width="10" height="130" style="fill:var(--warn)"/>` + sA(195, 80, 255, 80, 'var(--good)', 3, 10) + sT(266, 80, 'v', { c: 'var(--good)' }) + sT(202, 38, 'top', { s: 11, c: 'var(--muted)', a: 'start' }) + sT(202, 122, 'bottom', { s: 11, c: 'var(--muted)', a: 'start' }));
  C['mg-motional'] = {
    id: 'mg-motional',
    title: 'Motional emf: a rod on rails',
    builds: 'Faraday and Lenz say a changing flux drives a current that opposes the change. Slide a rod along rails and you change the loop\'s <b>area</b>: every idea in the chain shows up in this one device.',
    big: 'A rod of length L moving at speed v across a field B has emf \\(\\varepsilon = BLv\\), driving \\(I = BLv/R\\). The field then pushes on that current with \\(F = ILB\\) <b>against the motion</b> (magnetic braking): the work you do becomes <b>electrical energy</b>.',
    core: ['m-motional'],
    lesson: 'u3-motional',
    teach(el) {
      el.innerHTML = `
<p class="lead">A metal rod slides along two rails joined by a resistor, in a field into the page. No battery anywhere, yet a current flows. This is how generators turn motion into electricity.</p>
<p><b>Two views, same answer.</b> (1) Flux: in time Δt the loop's area grows by \\(Lv\\,\\Delta t\\), so \\(\\Delta\\Phi/\\Delta t = BLv\\). (2) Force on charges: the charges in the rod move with it, so each feels \\(qvB\\) along the rod, pushing positive charge toward one end, exactly like a battery.</p>
${eq('\\[ \\varepsilon = BLv \\qquad I = \\frac{BLv}{R} \\qquad F_B = ILB = \\frac{B^2L^2v}{R} \\]', 'Moving right in a field into the page, positive charges are pushed up the rod (right-hand rule), so the current runs counterclockwise and the top end of the rod is at the higher potential.')}
<p><b>Magnetic braking.</b> The current in the rod sits in the field, so it feels \\(F = ILB\\), and by Lenz's law it points <b>against</b> the velocity. To keep the rod moving at constant speed you must push with an equal force, doing work at rate \\(Fv = I^2R\\): exactly the power the resistor turns into heat.</p>
${simBox('rod', `<label>Speed <input type="range" data-k="v" min="0" max="5" step="0.5" value="3"> <span data-k="vv"></span></label>
<label>B <input type="range" data-k="B" min="0.2" max="1" step="0.1" value="0.6"> <span data-k="Bv"></span></label>
<label>R <input type="range" data-k="R" min="1" max="10" step="1" value="2"> <span data-k="Rv"></span></label>
<label><input type="checkbox" data-k="auto"> Keep it sliding</label>`,
  'Field into the page, rod 0.50 m long, shown in slow motion. Drag the rod yourself, or let it slide back and forth. Moving right, the shaded area (and flux) grows and the current is counterclockwise; moving left it reverses. The blue force on the rod always points against v.')}
${call('mistake', 'Common mistake', 'Thinking the magnetic force pushes the rod along. It always opposes the motion; if it helped, the rod would speed up forever and create energy from nothing. Also: break the circuit and the emf BLv is still there, but with no current there is no braking force.')}
${call('ap', 'On the AP exam', 'Expect to find ε, I, the direction of the current, the force needed for constant speed, and to show that the mechanical power Fv equals the electrical power I²R.')}
${check('The rod moves at constant speed. If the speed is doubled, the power dissipated in the resistor becomes…', ['4 times as large', 'twice as large', 'the same', 'half as large'], 0, 'P = ε²/R = (BLv)²/R ∝ v². Doubling v quadruples the power (and the force needed doubles, at twice the speed).')}
`;
      const host = el.querySelector('[data-sim="rod"]'), q = q$(host), cv = host.querySelector('canvas');
      const RAIL = 1.5, SLOW = 0.25, L = 0.5;
      const s = { x: 0.75, dir: 1, vel: 0, dragging: false, tx: 0.75, last: 0.75 };
      q('auto').checked = !still();
      let geo = { x0: 0, x1: 1 };
      const st = stage(cv, 0.5, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const B = +q('B').value, R = +q('R').value, vs = +q('v').value;
        q('vv').textContent = vs + ' m/s'; q('Bv').textContent = B.toFixed(1) + ' T'; q('Rv').textContent = R + ' Ω';
        fieldMarks(ctx, 0, 0, w, h, -1, 34, 0.3);
        const yT = h * 0.2, yB = h * 0.8, x0 = w * 0.1, x1 = w * 0.96, rx = x0 + (s.x / RAIL) * (x1 - x0);
        geo = { x0, x1 };
        ctx.fillStyle = rgba(col('--warn'), 0.13); ctx.fillRect(x0, yT, rx - x0, yB - yT);
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x0, yT); ctx.lineTo(x1, yT); ctx.moveTo(x0, yB); ctx.lineTo(x1, yB); ctx.stroke();
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, yT); ctx.lineTo(x0, h * 0.38);
        for (let i = 0; i < 6; i++) ctx.lineTo(x0 + (i % 2 ? -9 : 9), h * 0.38 + ((h * 0.24) / 6) * (i + 0.5));
        ctx.lineTo(x0, h * 0.62); ctx.lineTo(x0, yB); ctx.stroke();
        text(ctx, 'R', x0 - 22, h / 2, { weight: 700 });
        ctx.fillStyle = col('--warn'); ctx.fillRect(rx - 5, yT - 10, 10, yB - yT + 20);
        const v = s.vel, emf = B * L * Math.abs(v), I = emf / R, F = I * L * B;
        if (Math.abs(v) > 0.05) {
          const d = Math.sign(v), up = d > 0;
          arrow(ctx, rx, yT - 22, rx + d * 54, yT - 22, col('--good'), 3, 10);
          text(ctx, 'v', rx + d * 66, yT - 22, { color: col('--good'), weight: 700 });
          arrow(ctx, rx + 18, up ? yB - 24 : yT + 24, rx + 18, up ? yT + 24 : yB - 24, col('--pos'), 2.5, 10);
          text(ctx, 'I', rx + 30, h * 0.36, { color: col('--pos'), weight: 700, align: 'left' });
          arrow(ctx, x0 + 26, up ? yT + 14 : yB - 14, x0 + 26, up ? yB - 14 : yT + 14, rgba(col('--pos'), 0.65), 2, 8);
          const mid = (x0 + rx) / 2;
          if (rx - x0 > 90) {
            arrow(ctx, up ? mid + 20 : mid - 20, yT + 12, up ? mid - 20 : mid + 20, yT + 12, rgba(col('--pos'), 0.65), 2, 8);
            arrow(ctx, up ? mid - 20 : mid + 20, yB - 12, up ? mid + 20 : mid - 20, yB - 12, rgba(col('--pos'), 0.65), 2, 8);
          }
          const fl = clamp(24 + F * 300, 24, 110);
          arrow(ctx, rx, h * 0.6, rx - d * fl, h * 0.6, col('--accent'), 3.5, 11);
          text(ctx, 'F', rx - d * (fl + 12), h * 0.6, { color: col('--accent'), weight: 700 });
        }
        tag(ctx, 'B into page ⊗', w - 120, h - 26, { color: col('--muted') });
        q('ro').innerHTML = `<span>v <b>${Math.abs(v).toFixed(1)} m/s</b></span><span>ε = BLv <b>${emf.toFixed(2)} V</b></span><span>I = ε/R <b>${I.toFixed(3)} A</b></span><span>F = ILB <b>${F.toFixed(3)} N</b> (opposes v)</span><span>P = I²R = Fv <b>${(I * I * R).toFixed(3)} W</b></span>`;
      });
      drag(cv, (x) => (Math.abs(x - (geo.x0 + (s.x / RAIL) * (geo.x1 - geo.x0))) < 22 ? 1 : null),
        (_, x) => { s.dragging = true; s.tx = clamp(((x - geo.x0) / (geo.x1 - geo.x0)) * RAIL, 0.1, RAIL - 0.05); },
        () => { s.dragging = false; });
      ['v', 'B', 'R'].forEach((k) => q(k).addEventListener('input', st.request));
      q('auto').addEventListener('change', st.request);
      if (still()) s.vel = +q('v').value;
      const stop = loop((dt) => {
        if (!dt) return;
        const vs = +q('v').value;
        if (s.dragging) {
          const raw = (s.tx - s.x) / (dt * SLOW);
          s.x = s.tx; s.vel += (raw - s.vel) * Math.min(1, dt * 10);
        } else if (q('auto').checked) {
          s.vel = vs * s.dir;
          s.x += s.vel * dt * SLOW;
          if (s.x > RAIL - 0.08) { s.x = RAIL - 0.08; s.dir = -1; }
          if (s.x < 0.15) { s.x = 0.15; s.dir = 1; }
        } else if (!still()) s.vel *= Math.max(0, 1 - dt * 8);
        else return;
        st.draw();
      });
      st.draw();
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      (rng) => {
        const B = rng.pick([0.2, 0.4, 0.5, 0.6, 0.8]), Lc = rng.pick([20, 25, 40, 50, 60]), v = rng.int(2, 9), e = B * (Lc / 100) * v;
        return numQ(`A ${Lc} cm metal rod slides at ${v} m/s along rails, perpendicular to a uniform ${B} T magnetic field. What emf is induced across the rod?`, e, [100, 2, 0.5], (x) => `${sig(x, 3)} V`,
          `ε = BLv = (${B})(${(Lc / 100).toFixed(2)})(${v}) = ${sig(e, 3)} V. Length in metres.`);
      },
      (rng) => {
        const B = rng.pick([0.4, 0.5, 0.6, 0.8]), L = rng.pick([0.2, 0.5]), v = rng.int(2, 6), R = rng.pick([2, 4, 5]);
        const F = (B * B * L * L * v) / R;
        return numQ(`A rod of length ${L} m slides at a constant ${v} m/s on frictionless rails in a ${B} T field. The circuit resistance is ${R} Ω. What external force is needed to keep the rod moving at constant speed?`, F,
          [R * R, 1 / (B * L), R / (B * L)], (x) => `${sig(x, 3)} N`,
          `ε = BLv = ${sig(B * L * v, 3)} V, I = ε/R = ${sig((B * L * v) / R, 3)} A, F = ILB = ${sig(F, 3)} N. At constant speed the push must balance this braking force exactly.`);
      },
      { q: 'A rod slides to the right on rails in a magnetic field directed into the page. What is the direction of the induced current in the rod?',
        fig: rodFig(),
        opts: ['Up the rod, toward the top rail (counterclockwise around the loop)', 'Down the rod, toward the bottom rail (clockwise)', 'There is no current', 'Along the rod\'s direction of motion'], ans: 0,
        why: 'The loop area and the flux into the page are increasing, so the induced field points out of the page: counterclockwise current, which goes up the rod. (Or: v right, B in, the force on + charges is up.)' },
      { q: 'In the rod-on-rails setup, the magnetic force on the current-carrying rod points…', opts: ['opposite to the rod\'s velocity', 'in the direction of the rod\'s velocity', 'along the rod', 'into the page'], ans: 0,
        why: 'Lenz\'s law: the induced current produces effects that oppose the change. The force ILB on the rod resists the motion that causes the flux change: magnetic braking.' },
      { q: 'A rod is pushed at constant speed along the rails. What happens to the work done by the pushing force?', opts: ['It becomes thermal energy in the resistor', 'It increases the rod\'s kinetic energy', 'It is stored in the magnetic field permanently', 'It is destroyed by the magnetic force'], ans: 0,
        why: 'The speed is constant, so KE does not change. The push does work at rate Fv, which equals I²R: mechanical energy becomes electrical energy, then heat in the resistor.' },
      { q: 'A rod moves to the right on rails in a field into the page, as shown. Which end of the rod is at the higher electric potential?', fig: rodFig(), opts: ['The top end', 'The bottom end', 'Both ends are at the same potential', 'It depends on the resistance'], ans: 0,
        why: 'The magnetic force on positive charges in the rod (v right, B in) points up, so positive charge piles up at the top. The rod acts like a battery with its + terminal at the top.' },
      { q: 'The resistor is removed so the circuit is open, and the rod is pushed along the rails as before. Which is true?', opts: ['There is still an emf BLv across the rod, but no current and no braking force', 'There is no emf because there is no current', 'There is current but no emf', 'The braking force doubles'], ans: 0,
        why: 'The emf comes from charges moving with the rod through B, so it is still there. With an open circuit no current flows, and with no current there is no ILB force.' },
      { q: 'A rod on frictionless rails (with the resistor connected) is given a quick push and then released. Afterwards, the rod…', opts: ['slows down gradually, decelerating less as it slows', 'keeps moving at constant speed', 'speeds up', 'stops instantly'], ans: 0,
        why: 'The braking force B²L²v/R opposes the motion and is proportional to v, so the rod slows, and as it slows the braking force shrinks. Its kinetic energy ends up as heat in the resistor.' },
      { q: 'With everything else unchanged, the magnetic field is doubled. The force needed to keep the rod moving at the same constant speed becomes…', opts: ['4 times as large', 'twice as large', 'the same', 'half as large'], ans: 0,
        why: 'F = ILB with I = BLv/R, so F = B²L²v/R ∝ B². Doubling B doubles the emf and current and doubles the field the current sits in.' },
      { q: 'Which sequence correctly explains magnetic braking of the rod?', opts: ['Motion changes the loop\'s area → flux changes → emf is induced → current flows → field pushes on the current against the motion', 'The field pushes on the rod → the rod gains charge → current flows → flux stays constant', 'Current flows from the resistor → creates a field → the field accelerates the rod', 'The rod\'s charges are at rest → no force → the rod slows by friction'], ans: 0,
        why: 'This one device uses the whole chain: flux, Faraday\'s law, Ohm\'s law, the force on a current, and Lenz\'s law (the force opposes the motion).' },
    ],
  };
})();
