// Mastery path · Electric force, field and potential (concepts 8–14): concept content. See path-engine.js for the contract.
(function () {
  'use strict';
  const C = window.PR_PATH_CONCEPTS;
  const { col, clamp, rgba, eq, call, check, arrow, text, tag, roundRect, axes, plot, stage, loop, drag } = window.PRKit;
  const sig = (x, n = 3) => window.PR.sig(x, n);
  // HTML number formatting (same as PRKit.sci, but safe to call where only window.PR exists)
  function sci(x, n = 3) {
    if (x === 0) return '0';
    if (!isFinite(x)) return '∞';
    const ax = Math.abs(x), minus = (v) => String(v).replace('-', '−');
    if (ax >= 0.01 && ax < 1e4) return minus(sig(x, n));
    let e = Math.floor(Math.log10(ax)), m = sig(x / Math.pow(10, e), n);
    if (Math.abs(m) >= 10) { m = sig(m / 10, n); e += 1; }
    return `${minus(m)}×10<sup>${minus(e)}</sup>`;
  }
  const q$ = (host) => (k) => host.querySelector(`[data-k="${k}"]`);
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- constants (AP values) ----------
  const K = 9.0e9, EPS0 = 8.85e-12, QE = 1.6e-19, ME = 9.11e-31, MP = 1.67e-27, MA = 6.64e-27;
  const lerp = (a, b, t) => a + (b - a) * t;
  const fV0 = (V) => (Math.abs(V) < 0.05 ? '0' : String(sig(V, 3)));

  // A charge: red disc with "+" or blue disc with "−".
  function chargeDot(ctx, x, y, q, r = 12, alpha = 1) {
    if (alpha <= 0) return;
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
  function ring(ctx, x, y, r = 9) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.lineWidth = 2.2; ctx.strokeStyle = col('--accent'); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fillStyle = col('--accent'); ctx.fill();
  }

  // numeric options: correct value first, then distinct distractors val×factor (fallback factors guarantee 4)
  function numOpts(val, facs, fmt) {
    const o = [fmt(val)];
    for (const k of facs.concat([10, 0.1, 3, 1 / 3, 5, 0.2, 100, 0.01])) {
      const s = fmt(val * k);
      if (!o.includes(s)) o.push(s);
      if (o.length === 4) break;
    }
    return o;
  }
  const u = (unit) => (x) => `${sci(x, 3)} ${unit}`;
  const uniq4 = (arr) => { const o = []; arr.forEach((s) => { if (o.length < 4 && !o.includes(s)) o.push(s); }); return o; };

  // ---------- inline SVG helpers for quiz figures ----------
  const sT = (x, y, s, o = '') => `<text x="${x}" y="${y}" font-size="13" style="fill:var(--text)" ${o}>${s}</text>`;
  const sM = (x, y, s, o = '') => `<text x="${x}" y="${y}" font-size="12" style="fill:var(--muted)" ${o}>${s}</text>`;
  const sQ = (x, y, s, r = 13) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:var(${s > 0 ? '--pos' : '--neg'})"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="${r > 9 ? 16 : 12}" font-weight="700" style="fill:var(--surface)">${s > 0 ? '+' : '−'}</text>`;
  function sA(x1, y1, x2, y2, c = 'var(--text)', w = 2, hd = 8) {
    const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    const bx = x2 - ux * hd, by = y2 - uy * hd;
    const p = `${x2},${y2} ${(bx - uy * hd * 0.5).toFixed(1)},${(by + ux * hd * 0.5).toFixed(1)} ${(bx + uy * hd * 0.5).toFixed(1)},${(by - ux * hd * 0.5).toFixed(1)}`;
    return `<line x1="${x1}" y1="${y1}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" style="stroke:${c};stroke-width:${w}"/><polygon points="${p}" style="fill:${c}"/>`;
  }
  const svg = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

  // =====================================================================
  // 8. Conductors in equilibrium
  // =====================================================================
  C['es-conductors-eq'] = {
    id: 'es-conductors-eq',
    title: 'Conductors in equilibrium',
    builds: 'Field lines showed that a field pushes on <i>any</i> charge sitting in it. A metal is full of free electrons, so wherever there is a field inside the metal, electrons move, and they keep moving until they have cancelled that field.',
    big: 'In electrostatic equilibrium the field <b>inside the material of a conductor is zero</b>. Any <b>excess charge sits on the outer surface</b>, the field just outside is <b>perpendicular to the surface</b>, and a closed metal shell <b>shields</b> the space inside it from outside fields.',
    core: ['es-cond-eq'],
    lesson: 'u1-conductors-eq',
    teach(el) {
      el.innerHTML = `
<p class="lead">Put a metal rod in a field and its free electrons get shoved. They pile up on one side, leave the other side positive, and those surface charges make a field of their own that exactly cancels the outside field in the metal. Then everything stops.</p>
<p>The argument is one line long: if there were any field inside the metal, the free electrons there would feel \\(F = qE\\) and move. "Equilibrium" means nothing moves. So in equilibrium, <b>E = 0 inside the metal</b>. Three facts follow:</p>
<ul>
<li><b>Excess charge goes to the outer surface.</b> Like charges repel and spread as far apart as they can.</li>
<li><b>Just outside, E is perpendicular to the surface.</b> A sideways component would slide surface charges along the surface, so it can't survive.</li>
<li><b>A hollow conductor shields its cavity.</b> The field is zero in the metal and in an empty cavity, whatever happens outside (a Faraday cage).</li>
</ul>
<div class="sim" data-sim="ceq">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Outside field <input type="range" data-k="E" min="0" max="1000" step="50" value="600"> <span data-k="Ev"></span></label>
    <label>Extra charge <input type="range" data-k="Q" min="-3" max="3" step="1" value="0"> <span data-k="Qv"></span></label>
    <label><input type="checkbox" data-k="hol"> Hollow (cavity inside)</label>
    <button class="btn small primary" data-k="go">Replay: let electrons settle</button>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Cross-section of a long metal rod in a field that points right. Watch the arrows inside the metal (accent color) shrink to nothing as − charge gathers on the left face and + on the right. Drag the ringed probe: just outside the surface, the field leaves at 0° from the normal.</div>
</div>
<p>For a charged conducting sphere, the charge spreads evenly over the surface, so from outside it acts like a point charge at the center: \\(E = kQ/r^2\\) for \\(r \\ge R\\) and \\(E = 0\\) inside. The field is strongest right at the surface.</p>
${call('mistake', 'Common mistake', '"E = 0 inside, so the conductor has no charge." No: the conductor can carry lots of charge, all of it on the surface. That surface charge is exactly what <i>makes</i> E = 0 inside. And E = 0 only inside the <b>metal</b> (and empty cavities), not everywhere near the conductor.')}
${call('ap', 'On the AP exam', 'A classic: "Where is the field of a charged hollow metal sphere largest?" Just outside the surface, not at the center. Another: a charge +q hanging inside a neutral metal can induces −q on the inner wall and +q on the outer wall.')}
${check('A solid metal sphere carries +6 nC. Where is that charge, once everything has settled?', ['Spread evenly through the volume', 'At the center', 'On the outer surface', 'Half at the center, half on the surface'], 2, 'The excess charges repel each other and move until E = 0 inside the metal. That only happens when they all sit on the outer surface.')}`;
      const host = el.querySelector('[data-sim="ceq"]');
      const q = q$(host), cv = host.querySelector('canvas'), ro = host.querySelector('.sim-readout');
      const s = { E0: 600, Q: 0, hol: false, t: still() ? 1 : 0 };
      const probe = { x: 0, y: 0, set: false };
      let cx = 0, cy = 0, a = 1;
      const Es = () => s.Q * 280; // field just outside from the excess charge (N/C)
      function field(x, y) {
        const dx = (x - cx) / a, dy = (y - cy) / a, r2 = dx * dx + dy * dy;
        if (r2 < 1) return { ex: (1 - s.t) * s.E0, ey: 0, where: s.hol && r2 < 0.3 ? 'cavity' : 'metal' };
        const r4 = r2 * r2;
        let ex = s.E0 + s.t * s.E0 * (dx * dx - dy * dy) / r4, ey = s.t * s.E0 * (2 * dx * dy) / r4;
        const r = Math.sqrt(r2); ex += (Es() / r) * (dx / r); ey += (Es() / r) * (dy / r);
        return { ex, ey, where: 'out', dx, dy, r };
      }
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        cx = w / 2; cy = h / 2; a = h * 0.3;
        if (!probe.set) { probe.x = cx + a * 1.12; probe.y = cy - a * 0.35; probe.set = true; }
        // metal
        ctx.beginPath(); ctx.arc(cx, cy, a, 0, Math.PI * 2);
        ctx.fillStyle = rgba(col('--muted'), 0.2); ctx.fill(); ctx.strokeStyle = col('--muted'); ctx.lineWidth = 2; ctx.stroke();
        if (s.hol) {
          ctx.beginPath(); ctx.arc(cx, cy, a * Math.sqrt(0.3), 0, Math.PI * 2);
          ctx.fillStyle = col('--surface-2'); ctx.fill(); ctx.strokeStyle = col('--muted'); ctx.lineWidth = 1.5; ctx.stroke();
          text(ctx, 'cavity', cx, cy + a * 0.38, { size: 11, color: col('--muted') });
        }
        // arrow grid
        const g = Math.max(30, w / 20), Eref = 900;
        for (let y = g / 2; y < h; y += g) for (let x = g / 2; x < w; x += g) {
          const f = field(x, y), m = Math.hypot(f.ex, f.ey);
          if (m < 3) continue;
          const dd = Math.hypot(x - cx, y - cy) / a;
          if (dd > 0.9 && dd < 1.12) continue;
          const L = g * 0.66 * Math.min(1.2, Math.sqrt(m / Eref));
          const ux = f.ex / m, uy = f.ey / m, inM = f.where !== 'out';
          arrow(ctx, x - ux * L / 2, y - uy * L / 2, x + ux * L / 2, y + uy * L / 2, inM ? col('--accent') : rgba(col('--text'), 0.5), inM ? 2 : 1.3, 6);
        }
        // surface charge: sigma ∝ E just outside = 2E0 cosθ · t + Es
        const N = 40;
        for (let i = 0; i < N; i++) {
          const th = (i / N) * Math.PI * 2;
          const sg = s.t * 2 * s.E0 * Math.cos(th) + Es();
          const m = Math.abs(sg) / 1400;
          if (m < 0.06) continue;
          chargeDot(ctx, cx + a * 0.94 * Math.cos(th), cy + a * 0.94 * Math.sin(th), Math.sign(sg), clamp(3 + 5 * m, 3, 8), clamp(0.35 + m, 0, 1));
        }
        tag(ctx, 'outside field points right →', 8, 6, { size: 11 });
        // probe
        ring(ctx, probe.x, probe.y);
        const f = field(probe.x, probe.y), m = Math.hypot(f.ex, f.ey);
        let extra = '';
        if (f.where === 'out' && f.r < 1.25 && m > 1) {
          const ang = Math.acos(clamp(Math.abs((f.ex * f.dx + f.ey * f.dy) / (m * f.r)), 0, 1)) * 180 / Math.PI;
          extra = `<span>angle between E and the surface normal: <b>${ang.toFixed(0)}°</b></span>`;
        }
        const insideE = (1 - s.t) * s.E0;
        ro.innerHTML = `<span>Probe: <b>${f.where === 'out' ? 'outside' : f.where === 'cavity' ? 'in the cavity' : 'inside the metal'}</b></span><span>|E| at probe = <b>${m.toFixed(0)} N/C</b></span>${extra}<span>E inside metal = <b>${insideE.toFixed(0)} N/C</b>${s.t >= 1 ? ' (equilibrium)' : ' (electrons still moving)'}</span>`;
      }
      const st = stage(cv, 0.5, draw);
      const upd = () => {
        s.E0 = +q('E').value; s.Q = +q('Q').value; s.hol = q('hol').checked;
        q('Ev').textContent = `${s.E0} N/C`; q('Qv').textContent = s.Q === 0 ? 'none' : (s.Q > 0 ? '+' : '−') + Math.abs(s.Q) + ' units';
        st.request();
      };
      ['E', 'Q', 'hol'].forEach((k) => (q(k).oninput = q(k).onchange = upd));
      q('go').onclick = () => { s.t = still() ? 1 : 0; st.request(); };
      upd();
      drag(cv, (x, y) => (Math.hypot(probe.x - x, probe.y - y) < 22 ? probe : null), (p, x, y) => { p.x = clamp(x, 4, st.w - 4); p.y = clamp(y, 4, st.h - 4); st.request(); });
      const stop = loop((dt) => { if (s.t < 1) { s.t = Math.min(1, s.t + dt / 2.2); st.draw(); } });
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'Why must the electric field be zero inside the metal of a conductor in electrostatic equilibrium?',
        opts: ['If it weren\'t, free electrons would feel a force and move, so it would not be equilibrium', 'Metals block electric fields the way walls block light', 'Conductors have no charge inside them, and only charge makes a field', 'The positive nuclei exactly cancel the electrons at every point'],
        ans: 0, why: 'A field means a force on the free electrons, and a force means motion. Equilibrium (nothing moving) therefore requires E = 0 in the metal. The surface charges that build up are what cancel the outside field.' },
      { q: 'A hollow metal sphere carries charge +Q. At which point is the electric field strongest?',
        fig: svg(320, 170, `<circle cx="120" cy="85" r="62" style="fill:none;stroke:var(--muted);stroke-width:10;opacity:.45"/>
          <circle cx="120" cy="85" r="3.5" style="fill:var(--text)"/>${sT(127, 80, 'A')}
          <circle cx="150" cy="70" r="3.5" style="fill:var(--text)"/>${sT(157, 66, 'B')}
          <circle cx="190" cy="85" r="3.5" style="fill:var(--text)"/>${sT(186, 105, 'C')}
          <circle cx="280" cy="85" r="3.5" style="fill:var(--text)"/>${sT(276, 105, 'D')}
          ${sM(70, 165, 'metal shell, total charge +Q')}`),
        opts: ['C, just outside the surface', 'A, at the center', 'B, inside near the wall', 'D, far outside'],
        ans: 0, why: 'Inside the shell (A and B) the field is zero. Outside, E = kQ/r² falls with distance, so it is largest just outside the surface.' },
      { q: 'Excess charge placed on an isolated metal object ends up…',
        opts: ['on its outer surface', 'spread uniformly through its volume', 'concentrated at its center', 'wherever it was first touched'],
        ans: 0, why: 'The excess charges repel and spread out as far as they can, which puts them all on the outer surface. (On an insulator, they would stay where they were put.)' },
      { q: 'In electrostatic equilibrium, the electric field just outside the surface of a charged conductor is…',
        opts: ['perpendicular to the surface', 'parallel to the surface', 'zero', 'at 45° to the surface'],
        ans: 0, why: 'Any component along the surface would push the surface charges sideways and they would move. In equilibrium only the perpendicular part can remain.' },
      { q: 'A charged, teardrop-shaped metal object is in equilibrium. Where is the charge per area (and the field just outside) greatest?',
        fig: svg(320, 150, `<path d="M60 75 C60 30 140 30 190 60 L270 75 L190 90 C140 120 60 120 60 75 Z" style="fill:var(--surface);stroke:var(--text);stroke-width:2"/>
          ${sT(268, 62, 'P')}<circle cx="270" cy="75" r="3.5" style="fill:var(--text)"/>
          ${sT(42, 80, 'R')}<circle cx="60" cy="75" r="3.5" style="fill:var(--text)"/>
          ${sT(140, 30, 'S')}<circle cx="140" cy="43" r="3.5" style="fill:var(--text)"/>
          ${sT(120, 82, 'T')}<circle cx="135" cy="76" r="3.5" style="fill:var(--text)"/>`),
        opts: ['At the sharp point P', 'At the broad end R', 'Along the flat-ish side S', 'At T, inside the metal'],
        ans: 0, why: 'Charge crowds where the surface curves most sharply, so the field is strongest at the point (that is how lightning rods work). Inside the metal, at T, E = 0.' },
      { q: 'A small charge +q hangs on an insulating thread inside a neutral, hollow metal can without touching it. What charges appear on the can\'s inner and outer surfaces?',
        opts: ['−q on the inner surface, +q on the outer surface', '+q on the inner surface, −q on the outer surface', 'No charge on either surface; the can is neutral', '−q on the inner surface and nothing on the outer surface'],
        ans: 0, why: 'The field inside the metal must be zero, so the field lines from +q must end on −q gathered on the inner wall. The can is neutral overall, so +q is left on the outer surface.' },
      { q: 'Why is a person inside a metal-bodied car relatively safe when lightning strikes the car?',
        opts: ['Charge stays on the outer metal shell, and the field inside a closed conductor is (nearly) zero', 'The rubber tires insulate the car from the ground', 'The metal absorbs the charge and stores it as heat', 'Lightning cannot strike metal objects'],
        ans: 0, why: 'The car body acts like a Faraday cage: the charge flows over its outer surface and the field inside stays near zero. The tires are not the reason (lightning crosses kilometers of air).' },
      { q: 'An uncharged metal sphere is placed in a uniform external electric field. Once equilibrium is reached, what is the net electric force on the sphere and the field inside it?',
        opts: ['Net force zero; field inside zero', 'Net force along the field; field inside zero', 'Net force zero; field inside equals the external field', 'Net force against the field; field inside doubled'],
        ans: 0, why: 'Induced −and + charges are equal, and in a uniform field they feel equal and opposite forces, so the net force is zero. They arrange themselves so the field inside the metal is zero.' },
      (rng) => {
        const Q = rng.int(2, 9), R = rng.pick([10, 20, 25, 40]), r1 = R / 2, r2 = rng.pick([2, 3]) * R;
        const Eo = (K * Q * 1e-9) / Math.pow(r2 / 100, 2), ER = (K * Q * 1e-9) / Math.pow(R / 100, 2), Ei = (K * Q * 1e-9) / Math.pow(r1 / 100, 2);
        const f = (x) => `${sig(x, 3)} N/C`;
        return {
          q: `A metal sphere of radius ${R} cm carries ${Q} nC. What is the field magnitude at ${r1} cm and at ${r2} cm from its center? (k = 9.0×10<sup>9</sup> N·m²/C²)`,
          opts: uniq4([`0 and ${f(Eo)}`, `${f(Ei)} and ${f(Eo)}`, `0 and ${f(ER)}`, `${f(ER)} and ${f(Eo)}`, `0 and ${f(Eo * 2)}`]),
          ans: 0, why: `Inside the metal E = 0. Outside, the sphere acts like a point charge at its center: E = kQ/r² = (9.0×10<sup>9</sup>)(${Q}×10<sup>−9</sup>)/(${r2 / 100})² = ${f(Eo)}.`,
        };
      },
      (rng) => {
        const Es = rng.int(2, 9) * 100, n = rng.pick([2, 3, 4]);
        return {
          q: `Just outside the surface of a charged conducting sphere of radius R, the field is ${Es} N/C. What is the field at a distance ${n}R from the center?`,
          opts: numOpts(Es / (n * n), [n, n * n, n * n * n], (x) => `${sig(x, 3)} N/C`),
          ans: 0, why: `Outside, E = kQ/r², so going from R to ${n}R divides E by ${n}² = ${n * n}: ${Es}/${n * n} = ${sig(Es / (n * n), 3)} N/C.`,
        };
      },
    ],
  };

  // =====================================================================
  // 9. Uniform fields
  // =====================================================================
  C['es-uniform-field'] = {
    id: 'es-uniform-field',
    title: 'Uniform fields: charges move like projectiles',
    builds: 'Charge on a conductor spreads evenly over a flat surface. Two such large plates, one +Q and one −Q, give straight, evenly spaced field lines between them: by the field-line rule, that is a field with the same strength and direction everywhere.',
    big: 'Between parallel plates the field is <b>uniform</b>, so a charge feels a <b>constant force F = qE</b> and a <b>constant acceleration a = qE/m</b>. It moves like a projectile on a <b>parabola</b>: positive charges accelerate along E, negative charges opposite E.',
    core: ['es-uniform'],
    lesson: 'u1-uniform-field',
    teach(el) {
      el.innerHTML = `
<p class="lead">A ball rolled off a table keeps its sideways speed and picks up a constant downward acceleration. A charge fired between two charged plates does exactly the same thing, with qE/m playing the role of g.</p>
<p>Between large parallel plates, E has the same value everywhere (only the edges "fringe"). A constant field means a constant force, and Newton's second law turns that into a constant acceleration:</p>
${eq('\\[ F = qE, \\qquad a = \\frac{qE}{m} \\]', 'where \\(q\\) = charge (C), \\(E\\) = field (N/C), \\(m\\) = mass (kg). A positive charge accelerates along \\(\\vec E\\); a negative charge accelerates opposite to \\(\\vec E\\).')}
<p>Fire a particle in parallel to the plates and the motion splits in two, just like projectile motion: constant velocity along the plates, constant acceleration across them.</p>
${eq('\\[ x = v_0 t, \\qquad y = \\tfrac12 a t^2, \\qquad t_{\\text{inside}} = \\frac{L}{v_0} \\]', 'where \\(v_0\\) = entry speed (m/s), \\(L\\) = plate length (m), \\(y\\) = sideways deflection (m). The path is a parabola inside the plates and a straight line after it leaves.')}
<div class="sim" data-sim="uni">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Particle <select data-k="p"><option value="e">Electron (−e)</option><option value="p" selected>Proton (+e)</option><option value="a">Alpha (+2e, 4 m<sub>p</sub>)</option></select></label>
    <label>E <input type="range" data-k="E" min="0" max="20000" step="250" value="6000"> <span data-k="Ev"></span></label>
    <label>Field <select data-k="dir"><option value="1">points down</option><option value="-1">points up</option></select></label>
    <label>Speed <input type="range" data-k="v" min="0" max="1" step="0.005" value="0.55"> <span data-k="vv"></span></label>
    <button class="btn small primary" data-k="fire">Fire ▸</button>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Plates 10 cm long, 4 cm apart. The dashed curve previews the path; "Fire" plays it in slow motion. Compare proton and alpha at the same speed: twice the charge but four times the mass, so half the acceleration and half the deflection. The electron uses a much faster speed range: with 1/1836 of the proton's mass it bends enormously.</div>
</div>
<p>Gravity is negligible here: an electron in a 5000 N/C field feels \\(eE \\approx 8\\times10^{-16}\\) N, about \\(10^{14}\\) times its weight.</p>
${call('mistake', 'Common mistake', 'Thinking the particle "follows the field lines." The field lines are straight across the gap, but the particle curves: the field sets its <b>acceleration</b>, not its velocity. Also check the sign every time: electrons accelerate <b>opposite</b> to E.')}
${call('ap', 'On the AP exam', 'A proton and an electron between the same plates feel forces of the <b>same magnitude</b> (same |q|) in opposite directions, but the electron\'s acceleration is about 1836 times larger. Expect "what happens to the deflection if E (or v<sub>0</sub>) doubles?"')}
${check('A beam of protons is deflected 3 mm passing through the plates. The entry speed is doubled (nothing else changes). The deflection becomes…', ['0.75 mm', '1.5 mm', '3 mm', '6 mm'], 0, 'Time inside, L/v₀, is halved. The deflection ½at² depends on t², so it drops to ¼: 0.75 mm.')}`;
      const host = el.querySelector('[data-sim="uni"]');
      const q = q$(host), cv = host.querySelector('canvas'), ro = host.querySelector('.sim-readout');
      const L = 0.1, D = 0.04;
      const P = { e: { q: -QE, m: ME, name: 'electron', v: [2e6, 8e7] }, p: { q: QE, m: MP, name: 'proton', v: [5e4, 2e6] }, a: { q: 2 * QE, m: MA, name: 'alpha particle', v: [5e4, 2e6] } };
      const s0 = { p: 'p', E: 6000, dir: 1, v: 3e5 };
      let anim = still() ? -1 : 0;
      function path() {
        const pp = P[s0.p];
        const a = (pp.q * s0.E * s0.dir) / pp.m; // + = downward on screen
        const v = s0.v, tL = L / v, yL = 0.5 * a * tL * tL;
        let hit = null;
        if (Math.abs(yL) > D / 2) { const th = Math.sqrt(D / Math.abs(a)); hit = { x: v * th }; }
        return { a, v, tL, yL, hit, F: Math.abs(pp.q) * s0.E, m: pp.m };
      }
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        const sc = (0.6 * w) / L, x0 = 0.14 * w, yc = h / 2;
        const top = yc - (D / 2) * sc, bot = yc + (D / 2) * sc;
        const n = Math.round(3 + (12 * s0.E) / 20000);
        if (s0.E > 0) for (let i = 0; i < n; i++) {
          const x = x0 + ((i + 0.5) / n) * L * sc;
          const a1 = s0.dir > 0 ? top + 6 : bot - 6, a2 = s0.dir > 0 ? bot - 6 : top + 6;
          arrow(ctx, x, a1, x, a2, rgba(col('--muted'), 0.55), 1.2, 7);
        }
        const pc = s0.dir > 0 ? '--pos' : '--neg', nc = s0.dir > 0 ? '--neg' : '--pos';
        ctx.fillStyle = col(pc); ctx.fillRect(x0, top - 8, L * sc, 6);
        ctx.fillStyle = col(nc); ctx.fillRect(x0, bot + 2, L * sc, 6);
        text(ctx, s0.dir > 0 ? '+ + + + + + +' : '− − − − − − −', x0 + (L * sc) / 2, top - 18, { color: col(pc), weight: 700 });
        text(ctx, s0.dir > 0 ? '− − − − − − −' : '+ + + + + + +', x0 + (L * sc) / 2, bot + 20, { color: col(nc), weight: 700 });
        text(ctx, 'E', x0 + L * sc + 14, yc, { color: col('--muted'), weight: 700 });
        const xs = 0.95 * w;
        ctx.fillStyle = col('--border'); ctx.fillRect(xs, 6, 5, h - 12);
        text(ctx, 'screen', xs - 4, 14, { align: 'right', size: 11, color: col('--muted') });
        const R = path(), pts = [], xEnd = R.hit ? R.hit.x : L;
        for (let i = 0; i <= 60; i++) { const x = (xEnd * i) / 60, t = x / R.v; pts.push([x0 + x * sc, yc + 0.5 * R.a * t * t * sc]); }
        if (!R.hit) { const vy = R.a * R.tL, t2 = (xs - (x0 + L * sc)) / sc / R.v; pts.push([xs, yc + (R.yL + vy * t2) * sc]); }
        ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = col('--accent'); ctx.lineWidth = 1.6;
        ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], clamp(p[1], -10, h + 10)) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); ctx.restore();
        ctx.fillStyle = col('--muted'); ctx.fillRect(x0 - 0.1 * w, yc - 5, 0.07 * w, 10);
        const qs = P[s0.p].q > 0 ? 1 : -1;
        if (anim >= 0) {
          const f = Math.min(1, anim) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), fr = f - k;
          const pA = pts[k], pB = pts[k + 1];
          chargeDot(ctx, lerp(pA[0], pB[0], fr), clamp(lerp(pA[1], pB[1], fr), 4, h - 4), qs, 7);
        } else chargeDot(ctx, x0, yc, qs, 7);
        const name = P[s0.p].name;
        ro.innerHTML = `<span>F = qE = <b>${sci(R.F)} N</b></span><span>a = qE/m = <b>${sci(Math.abs(R.a))} m/s²</b> ${R.a === 0 ? '' : R.a > 0 ? '(down)' : '(up)'}</span>` +
          (R.hit ? `<span>${name} <b>hits the ${R.a > 0 ? 'bottom' : 'top'} plate</b> at x = <b>${(R.hit.x * 100).toFixed(1)} cm</b></span>`
            : `<span>time inside <b>${sci(R.tL)} s</b></span><span>deflection at exit <b>${(Math.abs(R.yL) * 1000).toFixed(2)} mm</b></span>`);
      }
      const st = stage(cv, 0.5, draw);
      const vOf = () => { const [lo, hi] = P[s0.p].v; return lo * Math.pow(hi / lo, +q('v').value); };
      const upd = () => {
        s0.p = q('p').value; s0.E = +q('E').value; s0.dir = +q('dir').value; s0.v = vOf();
        q('Ev').textContent = `${s0.E} N/C`; q('vv').innerHTML = `${sci(s0.v, 2)} m/s`;
        anim = -1; st.request();
      };
      ['p', 'E', 'dir', 'v'].forEach((k) => (q(k).oninput = q(k).onchange = upd));
      upd();
      if (!still()) anim = 0;
      q('fire').onclick = () => { anim = still() ? 1 : 0; st.request(); };
      const stop = loop((dt) => { if (anim >= 0 && anim < 1) { anim = Math.min(1, anim + dt / 1.8); st.draw(); } });
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'An electron enters the region between two charged plates moving horizontally, as shown. Which describes its path while between the plates?',
        fig: svg(340, 150, `<rect x="80" y="22" width="200" height="7" style="fill:var(--pos)"/><rect x="80" y="121" width="200" height="7" style="fill:var(--neg)"/>
          ${sT(180, 17, '+ + + + + + +', 'text-anchor="middle"')}${sT(180, 145, '− − − − − − −', 'text-anchor="middle"')}
          ${sQ(40, 75, -1, 9)}${sA(52, 75, 92, 75, 'var(--accent)')}${sM(40, 100, 'v₀', 'text-anchor="middle"')}`),
        opts: ['A parabola curving up toward the + plate', 'A parabola curving down toward the − plate', 'A straight line (the force is perpendicular to v)', 'A circular arc toward the + plate'],
        ans: 0, why: 'E points from + to − (down), and a negative charge is pushed opposite to E, so the force is up. A constant force across the motion gives constant acceleration: a parabola, just like a projectile. (A circle needs a force that turns with the velocity.)' },
      { q: 'A proton and an electron are released from rest between the same two parallel plates. Compared with the proton, the electron experiences…',
        opts: ['the same magnitude of force, but a much larger acceleration', 'a much larger force and a much larger acceleration', 'the same force and the same acceleration', 'a smaller force but a larger acceleration'],
        ans: 0, why: 'F = qE, and both have |q| = e, so the force magnitudes match (directions are opposite). a = F/m, and the electron is about 1836 times lighter, so its acceleration is about 1836 times larger.' },
      { q: 'A beam of protons passes through parallel plates and is deflected sideways by 2.0 mm. If the field between the plates is doubled, the deflection becomes…',
        opts: ['4.0 mm', '8.0 mm', '1.0 mm', '2.8 mm'],
        ans: 0, why: 'The time inside (L/v₀) is unchanged. The deflection y = ½at² and a = qE/m ∝ E, so doubling E doubles the deflection.' },
      { q: 'A proton and an alpha particle (charge +2e, mass ≈ 4m<sub>p</sub>) enter the same plates with the same speed. How does the alpha particle\'s deflection compare with the proton\'s?',
        opts: ['Half as large', 'Twice as large', 'The same', 'One quarter as large'],
        ans: 0, why: 'Same speed means same time inside. a = qE/m: the alpha has 2× the charge but 4× the mass, so half the acceleration and therefore half the deflection.' },
      { q: 'While a charged particle is between the plates (field perpendicular to the plates), what happens to the component of its velocity parallel to the plates?',
        opts: ['It stays constant', 'It increases steadily', 'It decreases steadily', 'It drops to zero at the exit'],
        ans: 0, why: 'The force qE is entirely perpendicular to the plates, so nothing changes the parallel component, exactly like the horizontal velocity of a projectile.' },
      { q: 'The field between the plates points up, as shown. A particle enters moving horizontally and curves downward. What is the sign of its charge?',
        fig: svg(340, 150, `<rect x="80" y="22" width="200" height="6" style="fill:var(--muted)"/><rect x="80" y="122" width="200" height="6" style="fill:var(--muted)"/>
          ${[110, 150, 190, 230].map((x) => sA(x, 112, x, 40, 'var(--muted)', 1.5)).join('')}${sT(258, 80, 'E')}
          <path d="M30 70 L80 70 Q180 70 270 112" style="fill:none;stroke:var(--accent);stroke-width:2.5;stroke-dasharray:6 4"/>
          <circle cx="30" cy="70" r="7" style="fill:var(--muted)"/>${sT(30, 55, '?', 'text-anchor="middle"')}`),
        opts: ['Negative', 'Positive', 'Neutral', 'Cannot tell without knowing its mass'],
        ans: 0, why: 'It accelerates downward, opposite to E (up). Only a negative charge feels a force opposite to the field. Mass changes how much it bends, not which way.' },
      { q: 'Why is gravity usually ignored for an electron moving between charged plates?',
        opts: ['Its weight is many orders of magnitude smaller than the electric force on it', 'Electrons have no mass', 'The plates shield it from gravity', 'Gravity only acts on neutral objects'],
        ans: 0, why: 'In a typical field of thousands of N/C, eE is around 10<sup>−16</sup> N, while the electron\'s weight is about 10<sup>−29</sup> N, roughly 10<sup>14</sup> times smaller.' },
      (rng) => {
        const E = rng.int(2, 12) * 500, a = (QE * E) / MP;
        return {
          q: `A proton is in a uniform field of ${E} N/C. What is the magnitude of its acceleration? (e = 1.6×10<sup>−19</sup> C, m<sub>p</sub> = 1.67×10<sup>−27</sup> kg)`,
          opts: uniq4([u('m/s²')(a), u('m/s²')((QE * E) / ME), u('N')(QE * E), u('m/s²')(a * 2), u('m/s²')(a / 2)]),
          ans: 0, why: `a = eE/m<sub>p</sub> = (1.6×10<sup>−19</sup>)(${E})/(1.67×10<sup>−27</sup>) = ${sci(a, 3)} m/s². Using the electron's mass gives the electron's (much bigger) acceleration; eE alone is the force, not the acceleration.`,
        };
      },
      (rng) => {
        const E = rng.int(1, 5) * 100, v = rng.int(2, 6) * 1e5, Lc = rng.pick([5, 8, 10]);
        const a = (QE * E) / MP, t = Lc / 100 / v, y = 0.5 * a * t * t;
        return {
          q: `A proton enters ${Lc} cm long plates moving at ${sci(v, 2)} m/s parallel to them. The field between the plates is ${E} N/C. How far sideways has it moved when it leaves? (e/m<sub>p</sub> = 9.6×10<sup>7</sup> C/kg)`,
          opts: numOpts(y, [2, 0.5, 4], (x) => `${sig(x * 1000, 3)} mm`),
          ans: 0, why: `a = eE/m = ${sci(a, 3)} m/s²; t = L/v₀ = ${sci(t, 3)} s; y = ½at² = ${sig(y * 1000, 3)} mm. Forgetting the ½ doubles the answer.`,
        };
      },
    ],
  };

  // =====================================================================
  // 10. Electric potential energy
  // =====================================================================
  C['es-potential-energy'] = {
    id: 'es-potential-energy',
    title: 'Electric potential energy',
    builds: 'In a uniform field a charge feels a constant force qE, exactly like a weight mg. A constant force acting over a distance does work, and for a conservative force that work is stored as potential energy: qEd plays the role of mgh.',
    big: 'The electric force is conservative, so the work it does is <b>W<sub>field</sub> = −ΔU</b>. For two point charges <b>U = kq₁q₂/r</b>, signs included: <b>like charges have U &gt; 0</b>, growing as they get closer; <b>unlike charges have U &lt; 0</b>. Left alone, charges move toward <b>lower U</b> and the lost U becomes kinetic energy.',
    core: ['es-pe'],
    lesson: 'u1-potential-energy',
    teach(el) {
      el.innerHTML = `
<p class="lead">Lift a book and you store energy in the book–Earth system. Push two like charges together and you store energy the same way. Let go, and it comes back out as motion.</p>
<p>In a uniform field, moving a positive charge a distance \\(d\\) <b>against</b> \\(\\vec E\\) is like lifting a mass: \\(\\Delta U = qEd\\). Moving it <b>with</b> the field, the field does positive work and U drops. For a negative charge everything flips.</p>
<p>For two point charges, the energy of the pair is</p>
${eq('\\[ U_E = k\\frac{q_1 q_2}{r} \\]', 'where \\(q_1, q_2\\) = charges <b>with their signs</b> (C), \\(r\\) = separation (m), \\(k = 9.0\\times10^9\\) N·m²/C². U = 0 when the charges are infinitely far apart. Note \\(1/r\\), not \\(1/r^2\\).')}
<ul>
<li><b>Like charges: U &gt; 0</b>, a hill that gets steeper as r shrinks. Released, they fly apart (U → K).</li>
<li><b>Unlike charges: U &lt; 0</b>, a well. Released, they fall together. To separate them you must <b>add</b> energy.</li>
<li>With only electric forces doing work, \\(K_i + U_i = K_f + U_f\\). Several charges: add \\(kq_iq_j/r_{ij}\\) over every <b>pair</b>.</li>
</ul>
<div class="sim" data-sim="pe">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Q (fixed) <input type="range" data-k="Q" min="-4" max="4" step="1" value="3"> <span data-k="Qv"></span></label>
    <label>q (movable) <input type="range" data-k="q" min="-4" max="4" step="1" value="2"> <span data-k="qv"></span></label>
    <button class="btn small primary" data-k="go">Release from rest</button>
    <button class="btn small" data-k="stop">Stop</button>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Drag q left and right (you are moving it against or with the electric force), then release it (mass 50 g, shown in slow motion). Bottom: U versus r, drawn directly under the track. The dot rolls along the curve like a ball on a hill; the dashed line is the total energy, which never changes.</div>
</div>
${call('mistake', 'Common mistake', 'Dropping the signs. In Coulomb\'s law we used magnitudes and found directions separately, but in \\(U = kq_1q_2/r\\) the signs <b>are</b> the physics: they tell you whether you have a hill (repulsion) or a well (attraction). Also: U falls off as \\(1/r\\), so tripling r divides U by 3, not 9.')}
${call('ap', 'On the AP exam', 'Common tasks: total U of three charges (sum the three pairs), what happens to U when r changes, and speed of a released charge from \\(K_i + U_i = K_f + U_f\\). Energy bar charts are a favorite on free response.')}
${check('A proton and an electron are pulled farther apart. The potential energy of the pair…', ['increases (becomes less negative)', 'decreases (becomes more negative)', 'stays the same', 'becomes positive'], 0, 'U = k(+e)(−e)/r is negative, and a larger r brings it closer to zero, which is an increase. You did positive work pulling them apart, and it was stored.')}`;
      const host = el.querySelector('[data-sim="pe"]');
      const q = q$(host), cv = host.querySelector('canvas'), ro = host.querySelector('.sim-readout');
      const RMIN = 0.05, RMAX = 0.6, M = 0.05, SLOW = 0.25;
      const s0 = { Q: 3, q: 2, r: 0.2, v: 0, run: false, msg: '' };
      const Uof = (r) => (K * s0.Q * s0.q * 1e-12) / r;
      let X0 = 0, X1 = 0;
      const xOf = (r) => X0 + (r / RMAX) * (X1 - X0);
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        X0 = 0.08 * w; X1 = 0.7 * w;
        const ay = h * 0.2;
        ctx.strokeStyle = col('--border'); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(X0 - 20, ay); ctx.lineTo(X1 + 10, ay); ctx.stroke();
        const rad = (qq) => (qq === 0 ? 6 : 8 + 2.5 * Math.sqrt(Math.abs(qq)));
        chargeDot(ctx, X0, ay, s0.Q, rad(s0.Q));
        text(ctx, `Q = ${s0.Q} μC`, X0, ay - 24, { size: 11, color: col('--muted') });
        chargeDot(ctx, xOf(s0.r), ay, s0.q, rad(s0.q));
        text(ctx, `q = ${s0.q} μC`, xOf(s0.r), ay - 24, { size: 11, weight: 600 });
        // force arrow on q
        const F = (K * s0.Q * s0.q * 1e-12) / (s0.r * s0.r);
        if (F !== 0) { const L = clamp(Math.sqrt(Math.abs(F)) * 14, 10, 60) * Math.sign(F); arrow(ctx, xOf(s0.r), ay + 22, xOf(s0.r) + L, ay + 22, col('--accent'), 2, 7); text(ctx, 'F', xOf(s0.r) + L + Math.sign(L) * 9, ay + 22, { size: 11, color: col('--accent'), weight: 700 }); }
        text(ctx, `r = ${s0.r.toFixed(2)} m`, (X0 + xOf(s0.r)) / 2, ay + 22, { size: 11, color: col('--muted') });
        // U(r) graph, aligned with the track
        const box = { x: X0, y: h * 0.4, w: X1 - X0, h: h * 0.54 };
        const Um = Math.max(1e-6, Math.abs(K * s0.Q * s0.q * 1e-12) / 0.1);
        const ax = axes(ctx, box, { xMax: RMAX, yMin: -Um, yMax: Um, yLabel: 'U (J)', xLabel: 'r (m)' });
        if (s0.Q * s0.q !== 0) {
          ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
          plot(ctx, { X: (t) => ax.X(t + RMIN), Y: ax.Y }, (t) => Uof(t + RMIN), RMAX - RMIN, col(s0.Q * s0.q > 0 ? '--pos' : '--neg'), 2.2);
          const Et = Uof(s0.r) + 0.5 * M * s0.v * s0.v;
          ctx.setLineDash([5, 4]); ctx.strokeStyle = col('--accent'); ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(box.x, ax.Y(Et)); ctx.lineTo(box.x + box.w, ax.Y(Et)); ctx.stroke(); ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(ax.X(s0.r), ax.Y(clamp(Uof(s0.r), -Um * 1.05, Um * 1.05)), 6, 0, 7); ctx.fillStyle = col('--accent'); ctx.fill();
          ctx.restore();
        } else text(ctx, 'one charge is zero: no interaction, U = 0', box.x + box.w / 2, box.y + box.h / 2 - 14, { size: 12, color: col('--muted') });
        // energy bars on the right
        const U = Uof(s0.r), Kk = 0.5 * M * s0.v * s0.v, Et = U + Kk;
        const ref = Math.max(Math.abs(U), Kk, Math.abs(Et), 1e-6);
        const bx = 0.77 * w, bw = Math.min(34, 0.045 * w), gap = bw * 0.55, base = h * 0.62, hm = h * 0.3;
        ctx.strokeStyle = col('--muted'); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(bx - 6, base); ctx.lineTo(bx + 3 * (bw + gap) - gap + 6, base); ctx.stroke();
        [['K', Kk, '--good'], ['U', U, U >= 0 ? '--pos' : '--neg'], ['total', Et, '--accent']].forEach(([lab, val, c], i) => {
          const x = bx + i * (bw + gap), hh = (val / ref) * hm;
          ctx.fillStyle = col(c); ctx.fillRect(x, base - Math.max(hh, 0), bw, Math.abs(hh));
          text(ctx, lab, x + bw / 2, hh < 0 ? base - 10 : base + 12, { size: 11, color: col('--muted') });
        });
        text(ctx, 'energy bars', bx - 6, h * 0.24, { align: 'left', size: 11, color: col('--muted'), weight: 600 });
        ro.innerHTML = `<span>U = kQq/r = <b>${U >= 0 ? '+' : ''}${sci(U)} J</b></span><span>K = <b>${sci(Kk)} J</b></span><span>speed = <b>${Math.abs(s0.v).toFixed(2)} m/s</b></span><span>${s0.Q * s0.q > 0 ? 'like charges: U &gt; 0 (a hill)' : s0.Q * s0.q < 0 ? 'unlike charges: U &lt; 0 (a well)' : 'no interaction'}</span>${s0.msg ? `<span><b>${s0.msg}</b></span>` : ''}`;
      }
      const st = stage(cv, 0.55, draw);
      const upd = () => {
        s0.Q = +q('Q').value; s0.q = +q('q').value;
        q('Qv').textContent = `${s0.Q > 0 ? '+' : ''}${s0.Q} μC`; q('qv').textContent = `${s0.q > 0 ? '+' : ''}${s0.q} μC`;
        s0.run = false; s0.v = 0; s0.msg = ''; st.request();
      };
      ['Q', 'q'].forEach((k) => (q(k).oninput = upd));
      upd();
      function finishStill() { // reduced motion: jump to the end state using energy conservation
        const F = Uof(s0.r);
        const rEnd = s0.Q * s0.q > 0 ? RMAX : RMIN;
        const Kf = F - Uof(rEnd);
        s0.r = rEnd; s0.v = Math.sqrt(Math.max(0, 2 * Kf / M)) * (s0.Q * s0.q > 0 ? 1 : -1);
        s0.msg = s0.Q * s0.q > 0 ? 'pushed apart: U turned into K' : 'pulled together: U turned into K';
      }
      q('go').onclick = () => {
        s0.v = 0; s0.msg = '';
        if (s0.Q * s0.q === 0) { s0.msg = 'no force: it just sits there'; st.request(); return; }
        if (still()) { finishStill(); st.request(); return; }
        s0.run = true;
      };
      q('stop').onclick = () => { s0.run = false; s0.v = 0; st.request(); };
      drag(cv, (x, y) => (Math.abs(x - xOf(s0.r)) < 22 && Math.abs(y - st.h * 0.2) < 26 ? 1 : null), (_, x) => {
        s0.run = false; s0.v = 0; s0.msg = ''; s0.r = clamp(((x - X0) / (X1 - X0)) * RMAX, RMIN + 0.02, RMAX); st.request();
      });
      const stop = loop((dt) => {
        if (!s0.run) return;
        const h = (dt * SLOW) / 10;
        for (let i = 0; i < 10; i++) {
          const F = (K * s0.Q * s0.q * 1e-12) / (s0.r * s0.r);
          s0.v += (F / M) * h; s0.r += s0.v * h;
          if (s0.r >= RMAX) { s0.r = RMAX; s0.run = false; s0.msg = 'reached the end of the track'; break; }
          if (s0.r <= RMIN) { s0.r = RMIN; s0.run = false; s0.msg = 'collided with Q'; break; }
        }
        st.draw();
      });
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'Two charges are held a distance r apart; the potential energy of the pair is U. If the separation is tripled, the potential energy becomes…',
        opts: ['U/3', 'U/9', '3U', '9U'],
        ans: 0, why: 'U = kq₁q₂/r goes as 1/r, so tripling r divides U by 3. (The force, which goes as 1/r², would be divided by 9.)' },
      { q: 'Two positive charges are held near each other and then released. As they fly apart, the electric potential energy of the pair…',
        opts: ['decreases, and their kinetic energy increases', 'increases, and their kinetic energy increases', 'stays the same, since energy is conserved', 'decreases, and their kinetic energy decreases'],
        ans: 0, why: 'For like charges U = kq₁q₂/r is positive and shrinks as r grows. The total K + U is conserved, so the lost U shows up as kinetic energy.' },
      { q: 'The graph shows the potential energy U of a two-charge system versus their separation r. What kind of charges are they, and if released from rest what happens?',
        fig: svg(320, 170, `<line x1="40" y1="20" x2="40" y2="160" style="stroke:var(--muted);stroke-width:1.5"/><line x1="40" y1="40" x2="300" y2="40" style="stroke:var(--muted);stroke-width:1.5"/>
          ${sT(16, 26, 'U')}${sT(290, 30, 'r')}${sM(22, 44, '0')}
          <path d="M58 158 C70 110 95 80 140 62 S240 46 300 43" style="fill:none;stroke:var(--neg);stroke-width:2.5"/>`),
        opts: ['Unlike charges; they move closer together', 'Like charges; they move apart', 'Unlike charges; they move apart', 'Like charges; they move closer together'],
        ans: 0, why: 'U is negative everywhere and becomes more negative at small r: that is a well, which means attraction (opposite signs). Systems move toward lower U, which here is smaller r.' },
      { q: 'A positive charge moves a distance d in the same direction as a uniform electric field. Which is true?',
        opts: ['The field does positive work and the potential energy decreases', 'The field does negative work and the potential energy increases', 'The field does positive work and the potential energy increases', 'No work is done because E is uniform'],
        ans: 0, why: 'The force on a + charge is along E, so moving along E means the force and displacement point the same way: positive work. W<sub>field</sub> = −ΔU, so U decreases (like a ball falling).' },
      { q: 'An electron moves a short distance in the direction <i>opposite</i> to a uniform electric field. The electric potential energy of the electron–field system…',
        opts: ['decreases', 'increases', 'stays the same', 'is zero throughout'],
        ans: 0, why: 'The force on an electron is opposite to E. Moving opposite to E is therefore moving along the force, so the field does positive work and U decreases. Negative charges flip the "uphill" direction.' },
      { q: 'Three equal-magnitude charges sit at the corners of an equilateral triangle of side s: two are +q and one is −q. What is the total electric potential energy of the system?',
        fig: svg(260, 170, `<polygon points="130,30 50,150 210,150" style="fill:none;stroke:var(--muted);stroke-width:1.5;stroke-dasharray:5 4"/>
          ${sQ(130, 30, -1)}${sQ(50, 150, 1)}${sQ(210, 150, 1)}${sT(130, 166, 's', 'text-anchor="middle"')}${sT(78, 86, 's')}${sT(176, 86, 's')}`),
        opts: ['−kq²/s', '+kq²/s', '−3kq²/s', 'Zero'],
        ans: 0, why: 'There are three pairs. The + + pair gives +kq²/s; each of the two + − pairs gives −kq²/s. Sum: +1 − 2 = −kq²/s.' },
      (rng) => {
        const q1 = rng.pick([-1, 1]) * rng.int(1, 6), q2 = rng.pick([-1, 1]) * rng.int(1, 6), r = rng.pick([0.1, 0.2, 0.3, 0.5]);
        const U = (K * q1 * q2 * 1e-12) / r;
        const f = (x) => `${x > 0 ? '+' : ''}${sci(x, 3)} J`;
        return {
          q: `A ${q1 > 0 ? '+' : '−'}${Math.abs(q1)} μC charge and a ${q2 > 0 ? '+' : '−'}${Math.abs(q2)} μC charge are ${r} m apart. What is the electric potential energy of the pair? (k = 9.0×10<sup>9</sup> N·m²/C²)`,
          opts: numOpts(U, [-1, 1 / r, -1 / r], f),
          ans: 0, why: `U = kq₁q₂/r = (9.0×10<sup>9</sup>)(${q1}×10<sup>−6</sup>)(${q2}×10<sup>−6</sup>)/${r} = ${f(U)}. Keep the signs: ${q1 * q2 > 0 ? 'like charges give positive U' : 'unlike charges give negative U'}. Dividing by r² would be the force formula, not energy.`,
        };
      },
      (rng) => {
        const Q = rng.int(2, 6), qq = rng.int(1, 4), r = rng.pick([0.1, 0.2, 0.25, 0.3]), mg = rng.pick([2, 5, 10, 20]);
        const U = (K * Q * qq * 1e-12) / r, v = Math.sqrt((2 * U) / (mg / 1000));
        return {
          q: `A +${Q} μC charge is fixed in place. A +${qq} μC charge of mass ${mg} g is released from rest ${r} m away. How fast is it moving when it is very far away? (k = 9.0×10<sup>9</sup> N·m²/C²)`,
          opts: numOpts(v, [Math.SQRT1_2, Math.SQRT2, v], (x) => `${sig(x, 3)} m/s`),
          ans: 0, why: `All of U<sub>i</sub> = kQq/r = ${sig(U, 3)} J becomes kinetic energy (U → 0 far away). ½mv² = ${sig(U, 3)} J gives v = √(2U/m) = ${sig(v, 3)} m/s.`,
        };
      },
      (rng) => {
        const qq = rng.int(2, 9), E = rng.int(2, 9) * 100, dc = rng.pick([2, 4, 5, 8]);
        const dU = qq * 1e-6 * E * dc / 100;
        return {
          q: `A +${qq} μC charge is moved ${dc} cm <i>against</i> a uniform ${E} N/C field. What is the change in electric potential energy?`,
          opts: uniq4([`${'+' + sci(dU, 3)} J`, `−${sci(dU, 3)} J`, `+${sci(dU * 100, 3)} J`, `+${sci((qq * 1e-6 * E) / (dc / 100), 3)} J`, '0 J']),
          ans: 0, why: `Moving a + charge against the field is like lifting a mass: ΔU = qEd = (${qq}×10<sup>−6</sup>)(${E})(${dc / 100}) = +${sci(dU, 3)} J. Remember to convert cm to m.`,
        };
      },
    ],
  };

  // =====================================================================
  // 11. Electric potential
  // =====================================================================
  C['es-potential'] = {
    id: 'es-potential',
    title: 'Electric potential and voltage',
    builds: 'Potential energy U = kQq/r depends on both charges. Divide out the charge q you are moving and what is left, kQ/r, depends only on the source charge and the location: a "height" for every point in space.',
    big: '<b>Electric potential V = U/q</b> (volts, 1 V = 1 J/C) is a <b>scalar</b> set by the source charges: <b>V = kQ/r</b> for a point charge, and potentials from several charges <b>add as signed numbers</b>. Moving through a potential difference changes energy by <b>ΔU = qΔV</b>: <b>positive charges move toward lower V, negative charges toward higher V</b>, and <b>ΔK = −qΔV</b>.',
    core: ['es-V', 'es-fv'],
    lesson: 'u1-potential',
    teach(el) {
      el.innerHTML = `
<p class="lead">Field is force per charge; potential is energy per charge. Potential turns the whole space around some charges into a landscape: red hills around positive charges, blue pits around negative ones.</p>
${eq('\\[ V = \\frac{U}{q}, \\qquad V = k\\frac{Q}{r}, \\qquad \\Delta U = q\\,\\Delta V \\]', 'where \\(V\\) = potential (V = J/C), \\(Q\\) = source charge <b>with sign</b> (C), \\(r\\) = distance from it (m), \\(q\\) = charge being moved (C). V = 0 far away from all charges.')}
<p>Because V is a <b>scalar</b>, combining several charges is easy: add \\(kQ_i/r_i\\) as signed numbers, no components needed. That is why V can be zero where E is not (halfway between +Q and −Q), and E can be zero where V is not (halfway between two +Q).</p>
<p>Charges "roll downhill" in <b>energy</b>. Since \\(U = qV\\), a positive charge moves toward lower V, while a negative charge, for which the landscape is upside down, moves toward <b>higher</b> V. With only electric forces doing work, \\(\\Delta K = -q\\Delta V\\): an electron accelerated through +100 V gains \\(100\\) eV \\(= 1.6\\times10^{-17}\\) J.</p>
<div class="sim" data-sim="vmap">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Q₁ <input type="range" data-k="q1" min="-4" max="4" step="1" value="3"> <span data-k="q1v"></span></label>
    <label>Q₂ <input type="range" data-k="q2" min="-4" max="4" step="1" value="-2"> <span data-k="q2v"></span></label>
    <label>Test charge <select data-k="t"><option value="1">+1 nC</option><option value="-1">−1 nC</option></select></label>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Color = potential: red is high (+V), blue is low (−V), background color is V ≈ 0. The view is 1 m wide. Drag the charges and the ringed probe. The arrow on the probe shows which way the test charge is pushed: a + test charge heads for lower V (toward blue), a − test charge heads for higher V (toward red).</div>
</div>
${call('mistake', 'Common mistake', 'Treating potential like a vector, or dropping its sign. Potentials from several charges add as plain signed numbers: +30 V and −30 V make 0 V, even though the fields there add up to something nonzero. And V = kQ/r goes as 1/r, not 1/r².')}
${call('ap', 'On the AP exam', 'Expect "rank the potential at points A, B, C," "where is V = 0 but E ≠ 0," and speed-from-voltage problems: \\(\\tfrac12 mv^2 = |q\\Delta V|\\) for a charge starting from rest.')}
${check('An electron is released from rest near a point where V = −50 V and a point where V = +50 V. Which way does it start to move?', ['Toward the +50 V point', 'Toward the −50 V point', 'It stays put', 'Depends on its mass'], 0, 'Negative charges move toward higher potential: for them U = qV is lowest where V is highest.')}`;
      const host = el.querySelector('[data-sim="vmap"]');
      const q = q$(host), cv = host.querySelector('canvas'), ro = host.querySelector('.sim-readout');
      const ch = [{ x: 0.33, y: 0.25, q: 3 }, { x: 0.67, y: 0.25, q: -2 }];
      const probe = { x: 0.5, y: 0.12 };
      let tq = 1, img = null, imgW = 0, dirty = true;
      const off = document.createElement('canvas');
      function Vat(x, y) { // x, y in m; Q in nC
        let V = 0, ex = 0, ey = 0;
        ch.forEach((c) => { if (!c.q) return; const dx = x - c.x, dy = y - c.y, r = Math.max(0.012, Math.hypot(dx, dy)); V += (K * c.q * 1e-9) / r; const e = (K * c.q * 1e-9) / (r * r * r); ex += e * dx; ey += e * dy; });
        return { V, ex, ey };
      }
      function rebuild(w, h) {
        const cs = 4, gw = Math.ceil(w / cs), gh = Math.ceil(h / cs);
        off.width = gw; off.height = gh;
        const octx = off.getContext('2d'), id = octx.createImageData(gw, gh);
        const P = window.PRKit.rgbOf(col('--pos')), N = window.PRKit.rgbOf(col('--neg')), B = window.PRKit.rgbOf(col('--surface-2'));
        for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
          const V = Vat(((i + 0.5) * cs) / w, ((j + 0.5) * cs) / w).V, t = Math.tanh(V / 120), T = t > 0 ? P : N, a = Math.abs(t) * 0.85, k = 4 * (j * gw + i);
          id.data[k] = B[0] + (T[0] - B[0]) * a; id.data[k + 1] = B[1] + (T[1] - B[1]) * a; id.data[k + 2] = B[2] + (T[2] - B[2]) * a; id.data[k + 3] = 255;
        }
        octx.putImageData(id, 0, 0); dirty = false; imgW = w; img = off;
      }
      function draw(ctx, w, h) {
        if (dirty || imgW !== w) rebuild(w, h);
        ctx.clearRect(0, 0, w, h);
        ctx.imageSmoothingEnabled = true; ctx.drawImage(img, 0, 0, w, h);
        ch.forEach((c, i) => { chargeDot(ctx, c.x * w, c.y * w, c.q, c.q ? 13 : 9); text(ctx, `Q${i ? '₂' : '₁'}`, c.x * w, c.y * w + 24, { size: 11, weight: 600 }); });
        const px = probe.x * w, py = probe.y * w, f = Vat(probe.x, probe.y), m = Math.hypot(f.ex, f.ey);
        if (m > 1) { const L = clamp(Math.log10(m) * 12, 14, 54) * tq; arrow(ctx, px, py, px + (f.ex / m) * L, py + (f.ey / m) * L, col('--text'), 2.2, 8); }
        ring(ctx, px, py, 10);
        tag(ctx, `V = ${fV0(f.V)} V`, clamp(px + 14, 4, w - 100), clamp(py - 30, 4, h - 24), { size: 12 });
        const parts = ch.map((c, i) => { const r = Math.hypot(probe.x - c.x, probe.y - c.y); return `V${i ? '₂' : '₁'} = ${c.q >= 0 ? '+' : ''}${sig((K * c.q * 1e-9) / Math.max(0.012, r), 3)} V`; });
        const U = tq * 1e-9 * f.V;
        ro.innerHTML = `<span>${parts.join(' &nbsp; ')}</span><span>V = V₁ + V₂ = <b>${fV0(f.V)} V</b></span><span>U = qV = <b>${U >= 0 ? '+' : ''}${sci(U)} J</b> for the ${tq > 0 ? '+' : '−'}1 nC test charge</span><span>it is pushed toward <b>${tq > 0 ? 'lower' : 'higher'} V</b></span>`;
      }
      const st = stage(cv, 0.5, draw);
      st.onTheme = () => { dirty = true; };
      const upd = () => {
        ch[0].q = +q('q1').value; ch[1].q = +q('q2').value; tq = +q('t').value;
        q('q1v').textContent = `${ch[0].q > 0 ? '+' : ''}${ch[0].q} nC`; q('q2v').textContent = `${ch[1].q > 0 ? '+' : ''}${ch[1].q} nC`;
        dirty = true; st.request();
      };
      ['q1', 'q2', 't'].forEach((k) => (q(k).oninput = q(k).onchange = upd));
      upd();
      drag(cv, (x, y) => {
        const w = st.w;
        if (Math.hypot(probe.x * w - x, probe.y * w - y) < 18) return 'p';
        const i = ch.findIndex((c) => Math.hypot(c.x * w - x, c.y * w - y) < 18);
        return i >= 0 ? i : null;
      }, (it, x, y) => {
        const w = st.w, X = clamp(x / w, 0.02, 0.98), Y = clamp(y / w, 0.02, st.h / w - 0.02);
        if (it === 'p') { probe.x = X; probe.y = Y; } else { ch[it].x = X; ch[it].y = Y; dirty = true; }
        st.request();
      });
      return () => { st.destroy(); };
    },
    quiz: [
      { q: 'Charges +Q and −Q are a distance d apart. At the midpoint M between them, which is true?',
        fig: svg(320, 110, `${sQ(60, 55, 1)}${sQ(260, 55, -1)}<line x1="75" y1="55" x2="245" y2="55" style="stroke:var(--muted);stroke-dasharray:4 4"/>
          <circle cx="160" cy="55" r="4" style="fill:var(--text)"/>${sT(155, 42, 'M')}${sM(160, 95, 'd', 'text-anchor="middle"')}`),
        opts: ['V = 0 but E ≠ 0 (E points toward −Q)', 'V = 0 and E = 0', 'V ≠ 0 and E = 0', 'V ≠ 0 and E points toward +Q'],
        ans: 0, why: 'Potentials add as signed numbers: +kQ/(d/2) and −kQ/(d/2) cancel, so V = 0. Fields are vectors: both point from + toward −, so they add instead of cancel.' },
      { q: 'Two equal positive charges +Q are a distance d apart. At the midpoint between them…',
        opts: ['E = 0, but V = 4kQ/d', 'E = 0 and V = 0', 'V = 0, but E ≠ 0', 'E and V are both nonzero'],
        ans: 0, why: 'The two fields are equal and opposite, so E = 0. The potentials are both positive, kQ/(d/2) each, so they add to 4kQ/d.' },
      { q: 'A positive charge and an electron are each released from rest in a region where the potential varies. Which statement is correct?',
        opts: ['The positive charge moves toward lower V; the electron moves toward higher V', 'Both move toward lower V', 'Both move toward higher V', 'The positive charge moves toward higher V; the electron toward lower V'],
        ans: 0, why: 'Each moves toward lower potential energy U = qV. For q > 0 that is lower V; for q < 0, U is lowest where V is highest.' },
      { q: 'Points 1, 2 and 3 are at distances r, 2r and 3r from a charge −Q. Rank the potentials at those points from highest to lowest.',
        fig: svg(340, 100, `${sQ(40, 50, -1)}<line x1="55" y1="50" x2="320" y2="50" style="stroke:var(--muted);stroke-dasharray:4 4"/>
          ${[[120, '1'], [200, '2'], [280, '3']].map(([x, l]) => `<circle cx="${x}" cy="50" r="4" style="fill:var(--text)"/>${sT(x - 4, 38, l)}`).join('')}
          ${sM(80, 80, 'r', 'text-anchor="middle"')}${sM(160, 80, '2r', 'text-anchor="middle"')}${sM(240, 80, '3r', 'text-anchor="middle"')}`),
        opts: ['V₃ > V₂ > V₁', 'V₁ > V₂ > V₃', 'V₁ = V₂ = V₃', 'V₂ > V₁ > V₃'],
        ans: 0, why: 'V = k(−Q)/r is negative and most negative close to the charge. −kQ/3r is closest to zero, so point 3 has the highest potential.' },
      { q: 'At distance r from a point charge the potential is V₀ and the field magnitude is E₀. At distance 2r they are…',
        opts: ['V₀/2 and E₀/4', 'V₀/4 and E₀/2', 'V₀/2 and E₀/2', 'V₀/4 and E₀/4'],
        ans: 0, why: 'V = kQ/r falls as 1/r (halves), while E = kQ/r² falls as 1/r² (quarters).' },
      { q: 'An electron moves from a point where V = +200 V to a point where V = +50 V, with only the electric force acting. Its kinetic energy…',
        opts: ['decreases by 150 eV', 'increases by 150 eV', 'decreases by 250 eV', 'does not change'],
        ans: 0, why: 'ΔK = −qΔV = −(−e)(50 − 200 V) = −150 eV. Electrons naturally move toward higher V; dragging one toward lower V costs it kinetic energy.' },
      (rng) => {
        let q1 = rng.int(1, 6), q2 = -rng.int(1, 6), r1 = rng.pick([0.1, 0.2, 0.3]), r2 = rng.pick([0.15, 0.25, 0.4, 0.5]);
        let V1 = (K * q1 * 1e-9) / r1, V2 = (K * q2 * 1e-9) / r2;
        if (Math.abs(V1 + V2) < 1) { q1 += 1; V1 = (K * q1 * 1e-9) / r1; }
        const V = V1 + V2, f = (x) => `${x > 0 ? '+' : ''}${sig(x, 3)} V`;
        return {
          q: `Point P is ${r1} m from a +${q1} nC charge and ${r2} m from a −${-q2} nC charge. What is the electric potential at P? (k = 9.0×10<sup>9</sup> N·m²/C²)`,
          opts: uniq4([f(V), f(V1 - V2), f(-V), f((K * q1 * 1e-9) / (r1 * r1) + (K * q2 * 1e-9) / (r2 * r2)), f(2 * V), f(V / 2)]),
          ans: 0, why: `V = kQ₁/r₁ + kQ₂/r₂ = ${f(V1)} + (${f(V2)}) = ${f(V)}. Potential is a scalar: add with signs, no components.`,
        };
      },
      (rng) => {
        const dV = rng.int(2, 20) * 50, v = Math.sqrt((2 * QE * dV) / MP);
        return {
          q: `A proton starts from rest and is accelerated through a potential difference of ${dV} V. What is its final speed? (e = 1.6×10<sup>−19</sup> C, m<sub>p</sub> = 1.67×10<sup>−27</sup> kg)`,
          opts: uniq4([u('m/s')(v), u('m/s')(v * Math.SQRT2), u('m/s')(v / Math.SQRT2), u('m/s')(Math.sqrt((2 * QE * dV) / ME)), u('m/s')(v * v)]),
          ans: 0, why: `ΔK = |q|ΔV = (1.6×10<sup>−19</sup>)(${dV}) = ${sci(QE * dV, 3)} J = ½mv², so v = √(2eΔV/m) = ${sci(v, 3)} m/s.`,
        };
      },
      (rng) => {
        const qq = rng.pick([-1, 1]) * rng.int(1, 5), VA = rng.int(1, 8) * 10, VB = rng.int(1, 8) * 10 + 5;
        const W = qq * 1e-6 * (VB - VA), f = (x) => `${x > 0 ? '+' : ''}${sci(x, 3)} J`;
        return {
          q: `How much work must an external agent do to move a ${qq > 0 ? '+' : '−'}${Math.abs(qq)} μC charge slowly from point A (V = ${VA} V) to point B (V = ${VB} V)?`,
          opts: uniq4([f(W), f(-W), f(qq * 1e-6 * (VA + VB)), f(qq * 1e-6 * VB), f(2 * W)]),
          ans: 0, why: `Moving slowly (no change in K), the external work equals the change in U: W = qΔV = (${qq}×10<sup>−6</sup>)(${VB} − ${VA}) = ${f(W)}.`,
        };
      },
      { q: 'Which is equivalent to one volt?',
        opts: ['One joule per coulomb', 'One newton per coulomb', 'One coulomb per joule', 'One joule per second'],
        ans: 0, why: 'V = U/q, so 1 V = 1 J/C. N/C is the unit of field (and equals V/m); J/s is the watt.' },
    ],
  };

  // =====================================================================
  // 12. Equipotentials and E = ΔV/d
  // =====================================================================
  C['es-equipotentials'] = {
    id: 'es-equipotentials',
    title: 'Equipotentials and E = ΔV/d',
    builds: 'Potential gave every point a "height." Join the points of equal height and you get contour lines (equipotentials); the field is simply how steeply that landscape slopes downhill.',
    big: '<b>Equipotentials are perpendicular to field lines</b>, and <b>E points toward lower V</b>. The field strength is the slope of V: <b>|E| = |ΔV|/d</b>, so <b>closer-spaced equipotentials mean a stronger field</b>. Moving a charge <b>along an equipotential takes no work</b>.',
    core: ['es-equi'],
    lesson: 'u1-equipotentials',
    teach(el) {
      el.innerHTML = `
<p class="lead">On a hiking map, contour lines join points of equal height, and the steepest way down is always straight across the contours. Equipotentials are the contour lines of electric potential, and the field is the "steepest way down."</p>
<ul>
<li><b>No work along an equipotential.</b> ΔV = 0 there, so \\(W = q\\Delta V = 0\\). That means the force (and E) has no component along it: <b>E is perpendicular to every equipotential.</b></li>
<li><b>E points downhill</b>, from high V to low V.</li>
<li><b>Spacing tells strength.</b> Draw equipotentials at equal steps of ΔV. Where they bunch together, V changes quickly with distance, so E is strong.</li>
</ul>
${eq('\\[ |E| = \\frac{|\\Delta V|}{d} \\]', 'where \\(\\Delta V\\) = potential difference (V) between two equipotentials a perpendicular distance \\(d\\) apart (m). This gives the unit V/m, which is the same as N/C. In a uniform field (parallel plates) it is exact; elsewhere it gives the average field over \\(d\\).')}
<div class="sim" data-sim="eqp">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Setup <select data-k="pre"><option value="dip">Dipole (+Q, −Q)</option><option value="one">Single +Q</option><option value="two">Two +Q</option><option value="pl">Parallel plates</option></select></label>
    <label><input type="checkbox" data-k="fl" checked> Field lines</label>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Dashed accent curves: equipotentials every 15 V (every 20 V for the plates). Solid gray curves: field lines. Drag the charges and the ringed probe. Wherever you put the probe, its E arrow crosses the dashed curve at a right angle, and the readout's ΔV/d estimate matches |E|.</div>
</div>
${call('mistake', 'Common mistake', 'Confusing "V is large" with "E is large." E depends on how fast V <b>changes</b>, not on V itself. Inside a charged metal sphere, V is large but constant, so E = 0. Halfway between +Q and −Q, V = 0 but E is large.')}
${call('ap', 'On the AP exam', 'You will be shown an equipotential map and asked where E is strongest (closest spacing), which way it points (toward lower V), or how much work it takes to move a charge between two lines (\\(W = q\\Delta V\\), independent of path).')}
${check('A charge is carried all the way around one closed equipotential line. How much work does the electric field do on it?', ['Zero', 'Positive', 'Negative', 'Depends on the length of the path'], 0, 'Every point on the path has the same V, so ΔV = 0 and W = −qΔV = 0, no matter how long the path is.')}`;
      const host = el.querySelector('[data-sim="eqp"]');
      const q = q$(host), cv = host.querySelector('canvas'), ro = host.querySelector('.sim-readout');
      const PRE = {
        dip: [{ x: 0.33, y: 0.25, q: 2 }, { x: 0.67, y: 0.25, q: -2 }],
        one: [{ x: 0.5, y: 0.25, q: 2 }],
        two: [{ x: 0.33, y: 0.25, q: 2 }, { x: 0.67, y: 0.25, q: 2 }],
      };
      let pre = 'dip', ch = PRE.dip.map((c) => ({ ...c })), showFL = true;
      const probe = { x: 0.5, y: 0.4 };
      const PL = { x1: 0.3, x2: 0.7, y1: 0.06, y2: 0.44, V: 100 };
      function fV(x, y) {
        if (pre === 'pl') {
          const inY = y > PL.y1 && y < PL.y2;
          if (x <= PL.x1) return { V: PL.V, ex: 0, ey: 0 };
          if (x >= PL.x2) return { V: 0, ex: 0, ey: 0 };
          return { V: PL.V * (PL.x2 - x) / (PL.x2 - PL.x1), ex: inY ? PL.V / (PL.x2 - PL.x1) : 0, ey: 0 };
        }
        let V = 0, ex = 0, ey = 0;
        ch.forEach((c) => { const dx = x - c.x, dy = y - c.y, r = Math.max(0.01, Math.hypot(dx, dy)); V += (K * c.q * 1e-9) / r; const e = (K * c.q * 1e-9) / (r * r * r); ex += e * dx; ey += e * dy; });
        return { V, ex, ey };
      }
      function contours(ctx, w, h, levels) {
        const cs = 6, gw = Math.ceil(w / cs) + 1, gh = Math.ceil(h / cs) + 1, G = new Float32Array(gw * gh);
        for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) G[j * gw + i] = fV((i * cs) / w, (j * cs) / w).V;
        ctx.save(); ctx.strokeStyle = col('--accent'); ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
        ctx.beginPath();
        levels.forEach((L) => {
          for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
            const a = G[j * gw + i], b = G[j * gw + i + 1], c = G[(j + 1) * gw + i + 1], d = G[(j + 1) * gw + i];
            const idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
            if (idx === 0 || idx === 15) continue;
            const x0 = i * cs, y0 = j * cs, P = [];
            const t = (p, q2) => (L - p) / (q2 - p);
            if ((a > L) !== (b > L)) P.push([x0 + t(a, b) * cs, y0]);
            if ((b > L) !== (c > L)) P.push([x0 + cs, y0 + t(b, c) * cs]);
            if ((d > L) !== (c > L)) P.push([x0 + t(d, c) * cs, y0 + cs]);
            if ((a > L) !== (d > L)) P.push([x0, y0 + t(a, d) * cs]);
            for (let k = 0; k + 1 < P.length; k += 2) { ctx.moveTo(P[k][0], P[k][1]); ctx.lineTo(P[k + 1][0], P[k + 1][1]); }
          }
        });
        ctx.stroke(); ctx.restore();
      }
      function fieldLines(ctx, w, h) {
        ctx.save(); ctx.strokeStyle = rgba(col('--text'), 0.45); ctx.lineWidth = 1.3;
        ch.filter((c) => c.q > 0).forEach((c) => {
          const n = 14;
          for (let k = 0; k < n; k++) {
            const an = (k / n) * Math.PI * 2 + 0.11;
            let x = c.x * w + Math.cos(an) * 12, y = c.y * w + Math.sin(an) * 12;
            ctx.beginPath(); ctx.moveTo(x, y);
            let mid = null;
            for (let s = 0; s < 600; s++) {
              const f = fV(x / w, y / w), m = Math.hypot(f.ex, f.ey);
              if (m === 0) break;
              x += (f.ex / m) * 4; y += (f.ey / m) * 4; ctx.lineTo(x, y);
              if (s === 22) mid = [x, y, f.ex / m, f.ey / m];
              if (x < -5 || y < -5 || x > w + 5 || y > h + 5) break;
              if (ch.some((o) => o.q < 0 && Math.hypot(o.x * w - x, o.y * w - y) < 10)) break;
            }
            ctx.stroke();
            if (mid) arrow(ctx, mid[0] - mid[2] * 6, mid[1] - mid[3] * 6, mid[0] + mid[2] * 3, mid[1] + mid[3] * 3, rgba(col('--text'), 0.6), 1.3, 7);
          }
        });
        ctx.restore();
      }
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        const step = pre === 'pl' ? 20 : 15;
        const levels = [];
        if (pre === 'pl') for (let v = 10; v < PL.V; v += 20) levels.push(v);
        else for (let v = -150; v <= 150; v += step) levels.push(v === 0 ? 1e-9 : v);
        if (pre === 'pl') {
          ctx.save(); ctx.strokeStyle = col('--accent'); ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
          levels.forEach((v) => { const x = (PL.x2 - (v / PL.V) * (PL.x2 - PL.x1)) * w; ctx.beginPath(); ctx.moveTo(x, PL.y1 * w); ctx.lineTo(x, PL.y2 * w); ctx.stroke(); text(ctx, `${v} V`, x, PL.y2 * w + 12, { size: 10, color: col('--accent') }); });
          ctx.restore();
          if (showFL) for (let k = 0; k < 7; k++) { const y = (PL.y1 + ((k + 0.5) / 7) * (PL.y2 - PL.y1)) * w; arrow(ctx, PL.x1 * w + 8, y, PL.x2 * w - 8, y, rgba(col('--text'), 0.45), 1.3, 7); }
          ctx.fillStyle = col('--pos'); ctx.fillRect(PL.x1 * w - 8, PL.y1 * w, 8, (PL.y2 - PL.y1) * w);
          ctx.fillStyle = col('--neg'); ctx.fillRect(PL.x2 * w, PL.y1 * w, 8, (PL.y2 - PL.y1) * w);
          text(ctx, `${PL.V} V`, PL.x1 * w - 26, PL.y1 * w + 10, { size: 11, weight: 600, color: col('--pos') });
          text(ctx, '0 V', PL.x2 * w + 24, PL.y1 * w + 10, { size: 11, weight: 600, color: col('--neg') });
        } else {
          contours(ctx, w, h, levels);
          if (showFL) fieldLines(ctx, w, h);
          ch.forEach((c) => chargeDot(ctx, c.x * w, c.y * w, c.q, 12));
        }
        const px = probe.x * w, py = probe.y * w, f = fV(probe.x, probe.y), m = Math.hypot(f.ex, f.ey);
        if (m > 0.5) { const L = clamp(Math.log10(m) * 14, 16, 56); arrow(ctx, px, py, px + (f.ex / m) * L, py + (f.ey / m) * L, col('--text'), 2.4, 9); }
        ring(ctx, px, py, 10);
        tag(ctx, `V = ${fV0(f.V)} V`, clamp(px + 14, 4, w - 100), clamp(py - 30, 4, h - 24), { size: 12 });
        const dCm = m > 0.5 ? (100 * step) / m : Infinity;
        ro.innerHTML = `<span>V at probe = <b>${fV0(f.V)} V</b></span><span>|E| = <b>${sig(m, 3)} V/m</b></span>` +
          (m > 0.5 ? `<span>next ${step} V line is about <b>${dCm < 100 ? dCm.toFixed(1) : '&gt;100'} cm</b> away along E, so ΔV/d ≈ <b>${sig(step / (dCm / 100), 3)} V/m</b></span><span>E points toward <b>lower V</b></span>` : '<span>E ≈ 0 here: V is (nearly) constant around the probe</span>');
      }
      const st = stage(cv, 0.5, draw);
      q('pre').onchange = () => { pre = q('pre').value; if (pre !== 'pl') ch = PRE[pre].map((c) => ({ ...c })); else ch = []; probe.x = 0.5; probe.y = pre === 'pl' ? 0.25 : 0.4; st.request(); };
      q('fl').onchange = () => { showFL = q('fl').checked; st.request(); };
      st.request();
      drag(cv, (x, y) => {
        const w = st.w;
        if (Math.hypot(probe.x * w - x, probe.y * w - y) < 18) return 'p';
        const i = ch.findIndex((c) => Math.hypot(c.x * w - x, c.y * w - y) < 18);
        return i >= 0 ? i : null;
      }, (it, x, y) => {
        const w = st.w, X = clamp(x / w, 0.02, 0.98), Y = clamp(y / w, 0.02, st.h / w - 0.02);
        if (it === 'p') { probe.x = X; probe.y = Y; } else { ch[it].x = X; ch[it].y = Y; }
        st.request();
      });
      return () => { st.destroy(); };
    },
    quiz: [
      { q: 'The dashed lines are equipotentials. In which direction does the electric field point at P?',
        fig: svg(340, 150, `${[60, 130, 200, 270].map((x, i) => `<line x1="${x}" y1="20" x2="${x}" y2="120" style="stroke:var(--accent);stroke-width:2;stroke-dasharray:6 4"/>${sT(x, 140, `${40 - 10 * i} V`, 'text-anchor="middle"')}`).join('')}
          <circle cx="165" cy="70" r="4" style="fill:var(--text)"/>${sT(172, 64, 'P')}`),
        opts: ['To the right, toward the lower-V lines', 'To the left, toward the higher-V lines', 'Up, along the equipotentials', 'Down, along the equipotentials'],
        ans: 0, why: 'E is perpendicular to equipotentials and points toward lower potential: from the 40 V side toward the 10 V side, i.e. to the right.' },
      { q: 'Equipotential lines drawn at equal steps of ΔV are shown. At which point is the electric field strongest?',
        fig: svg(340, 150, `${[30, 110, 170, 210, 236, 254, 268].map((x) => `<line x1="${x}" y1="20" x2="${x}" y2="110" style="stroke:var(--accent);stroke-width:2;stroke-dasharray:6 4"/>`).join('')}
          ${[[70, 'A'], [140, 'B'], [190, 'C'], [261, 'D']].map(([x, l]) => `<circle cx="${x}" cy="65" r="4" style="fill:var(--text)"/>${sT(x - 4, 132, l)}`).join('')}`),
        opts: ['D', 'A', 'B', 'C'],
        ans: 0, why: '|E| = |ΔV|/d. With equal ΔV between neighboring lines, the field is strongest where the lines are closest together, at D.' },
      { q: 'How much work does the electric field do on a 3 μC charge moved 5 cm along an equipotential surface?',
        opts: ['Zero', '15 μJ', 'It depends on the field strength there', 'It depends on whether the charge moves with or against E'],
        ans: 0, why: 'Along an equipotential ΔV = 0, so W = −qΔV = 0. The field is perpendicular to the motion the whole way.' },
      { q: 'At every point where a field line crosses an equipotential, the angle between them is…',
        opts: ['90°', '0° (they run parallel)', '45°', 'It varies from point to point'],
        ans: 0, why: 'If E had a component along an equipotential, moving along it would take work, which contradicts ΔV = 0. So E (and its field lines) is always perpendicular to equipotentials.' },
      { q: 'Around a single positive point charge, equipotentials are drawn at equal steps of ΔV (say every 10 V). How are they arranged?',
        opts: ['Concentric circles that get farther apart moving outward', 'Concentric circles equally spaced', 'Concentric circles that get closer together moving outward', 'Straight lines radiating from the charge'],
        ans: 0, why: 'V = kQ/r changes fast near the charge and slowly far away, so equal ΔV steps need bigger and bigger distances outward. That matches E = kQ/r² weakening with distance.' },
      { q: 'The surface of a charged metal object in electrostatic equilibrium is…',
        opts: ['an equipotential, with E perpendicular to it', 'an equipotential, with E parallel to it', 'not an equipotential, since charge is crowded at points', 'at zero potential'],
        ans: 0, why: 'E = 0 inside the metal, so no work is needed to move a charge anywhere in or on it: the whole conductor is at one potential. That is why E just outside is perpendicular to the surface. Its potential need not be zero.' },
      (rng) => {
        const dV = rng.int(2, 15) * 10, dc = rng.pick([2, 4, 5, 8, 10]), E = dV / (dc / 100);
        return {
          q: `Two equipotential surfaces, ${dV} V apart in potential, are parallel planes separated by ${dc} cm. What is the magnitude of the (uniform) field between them?`,
          opts: numOpts(E, [0.01, (dc / 100) * (dc / 100), 2], (x) => `${sig(x, 3)} V/m`),
          ans: 0, why: `|E| = |ΔV|/d = ${dV} V / ${dc / 100} m = ${sig(E, 3)} V/m. Using d in cm instead of m gives an answer 100 times too small.`,
        };
      },
      (rng) => {
        const qq = rng.pick([-1, 1]) * rng.int(2, 6), VA = rng.pick([30, 40, 50, 60]), VB = rng.pick([0, 10, 20]);
        const W = -qq * 1e-6 * (VB - VA), f = (x) => `${x > 0 ? '+' : ''}${sig(x * 1e6, 3)} μJ`;
        return {
          q: `A ${qq > 0 ? '+' : '−'}${Math.abs(qq)} μC charge moves from the ${VA} V equipotential to the ${VB} V equipotential. How much work does the electric field do on it?`,
          opts: uniq4([f(W), f(-W), f(qq * 1e-6 * (VA + VB)), f(qq * 1e-6 * VA), f(2 * W)]),
          ans: 0, why: `W<sub>field</sub> = −qΔV = −(${qq} μC)(${VB} − ${VA} V) = ${f(W)}. ${W > 0 ? 'Positive: the charge moved the way the field pushes it.' : 'Negative: the charge was moved against the push of the field.'} The path does not matter.`,
        };
      },
      (rng) => {
        const V = rng.int(3, 12) * 10, dc = rng.pick([2, 4, 5, 10]), xc = rng.pick([0.25, 0.5, 0.75]) * dc;
        const Vx = (V * xc) / dc;
        return {
          q: `Parallel plates ${dc} cm apart are held at 0 V and ${V} V. What is the potential at a point ${sig(xc, 3)} cm from the 0 V plate?`,
          opts: uniq4([`${sig(Vx, 3)} V`, `${sig(V - Vx, 3)} V`, `${V} V`, `${sig(V / 2, 3)} V`, `${sig(Vx * 2, 3)} V`, '0 V']),
          ans: 0, why: `The field between plates is uniform, so V rises steadily across the gap: V = (${V} V)(${sig(xc, 3)}/${dc}) = ${sig(Vx, 3)} V. Equipotentials are evenly spaced planes parallel to the plates.`,
        };
      },
    ],
  };

  // =====================================================================
  // 13. Capacitors
  // =====================================================================
  C['es-capacitors'] = {
    id: 'es-capacitors',
    title: 'Capacitors store charge and energy',
    builds: 'Two parallel plates make a uniform field, and E = ΔV/d ties that field to the potential difference across the gap. A capacitor is exactly that pair of plates, used to hold charge and energy.',
    big: 'A capacitor holds <b>+Q and −Q</b> on two plates with <b>Q = CΔV</b>, where <b>C = κε₀A/d</b> depends only on <b>geometry and material</b>. The field between the plates is uniform, <b>E = ΔV/d</b>, and the stored energy is <b>U = ½QΔV</b>. While connected to a battery, <b>ΔV stays fixed</b>; once isolated, <b>Q stays fixed</b>.',
    core: ['es-cap'],
    lesson: 'u1-capacitors',
    teach(el) {
      el.innerHTML = `
<p class="lead">Connect two metal plates to a battery and it moves electrons from one plate to the other until the plates' potential difference matches its own. The plates end up with +Q and −Q, and a uniform field between them stores energy.</p>
${eq('\\[ C = \\frac{Q}{\\Delta V}, \\qquad C = \\kappa\\,\\varepsilon_0\\frac{A}{d}, \\qquad U_C = \\tfrac12 Q\\,\\Delta V = \\tfrac12 C(\\Delta V)^2 \\]', 'where \\(Q\\) = charge on <b>each</b> plate (C), \\(\\Delta V\\) = potential difference (V), \\(A\\) = plate area (m²), \\(d\\) = gap (m), \\(\\kappa\\) = dielectric constant (1 for vacuum/air), \\(\\varepsilon_0 = 8.85\\times10^{-12}\\) C²/(N·m²). C is in farads (F = C/V).')}
<ul>
<li><b>Bigger A</b>: same charge spread thinner, weaker field, smaller ΔV, so more charge per volt.</li>
<li><b>Smaller d</b>: the same field over a shorter gap gives a smaller ΔV (from \\(\\Delta V = Ed\\)), so more charge per volt.</li>
<li><b>Dielectric</b>: its molecules polarize and partly cancel the field, so C rises by κ.</li>
<li>The ½ in \\(U\\): the first charge moved across almost no voltage, the last across the full ΔV, so on average half.</li>
</ul>
<div class="sim" data-sim="cap">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Area <input type="range" data-k="A" min="50" max="400" step="10" value="100"> <span data-k="Av"></span></label>
    <label>Gap <input type="range" data-k="d" min="1" max="10" step="0.5" value="2"> <span data-k="dv"></span></label>
    <label>κ <input type="range" data-k="k" min="1" max="6" step="0.5" value="1"> <span data-k="kv"></span></label>
    <label>Battery <input type="range" data-k="V" min="1" max="12" step="0.5" value="6"> <span data-k="Vv"></span></label>
    <label><input type="checkbox" data-k="con" checked> Battery connected</label>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Plate charges are drawn in proportion to Q, and the number of field arrows in proportion to E (field-line density). Try it connected: double the gap and Q halves. Then disconnect and do the same: Q is trapped, so ΔV doubles and E stays put.</div>
</div>
${call('mistake', 'Common mistake', '"C depends on Q or ΔV." It doesn\'t: C is set by A, d and κ alone. Q = CΔV tells you Q from C. And before reasoning about any change, ask first: <b>is the battery still connected?</b> Connected fixes ΔV; disconnected fixes Q.')}
${call('ap', 'On the AP exam', 'Expect ratio questions ("twice the area and twice the gap": same C) and connected-vs-isolated tables: which of C, Q, ΔV, E and U go up, down, or stay the same.')}
${check('A capacitor is charged, disconnected from the battery, and then its plates are pulled farther apart. The voltage across it…', ['increases', 'decreases', 'stays the same', 'drops to zero'], 0, 'Disconnected, so Q is fixed. A larger d lowers C, and ΔV = Q/C goes up. (E = Q/ε₀A is unchanged, and ΔV = Ed grows with d.)')}`;
      const host = el.querySelector('[data-sim="cap"]');
      const q = q$(host), cv = host.querySelector('canvas'), ro = host.querySelector('.sim-readout');
      const s = { A: 100, d: 2, k: 1, Vb: 6, con: true, Qfix: 0 };
      const Qref = (EPS0 * 0.01 / 0.002) * 6, Eref = 3000;
      const calc = () => {
        const Cc = (s.k * EPS0 * s.A * 1e-4) / (s.d * 1e-3);
        const Q = s.con ? Cc * s.Vb : s.Qfix, V = Q / Cc;
        return { C: Cc, Q, V, E: V / (s.d * 1e-3), U: 0.5 * Q * V };
      };
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        const R = calc();
        const cx = 0.4 * w, cy = 0.42 * h, ph = h * (0.18 + 0.52 * Math.sqrt(s.A / 400)), g = 16 + s.d * 0.032 * w;
        const xl = cx - g / 2, xr = cx + g / 2, yt = cy - ph / 2, yb = cy + ph / 2;
        if (s.k > 1) {
          ctx.fillStyle = rgba(col('--accent'), 0.08 + 0.05 * (s.k - 1)); ctx.fillRect(xl, yt, g, ph);
          text(ctx, `κ = ${s.k}`, cx, yb + 12, { size: 11, color: col('--accent'), weight: 600 });
        }
        // field arrows: count ∝ E
        const nE = clamp(Math.round((R.E / Eref) * 6), 0, 22);
        for (let i = 0; i < nE; i++) { const y = yt + ((i + 0.5) / nE) * ph; arrow(ctx, xl + 4, y, xr - 4, y, rgba(col('--text'), 0.5), 1.3, 6); }
        ctx.fillStyle = col('--pos'); ctx.fillRect(xl - 8, yt, 8, ph);
        ctx.fillStyle = col('--neg'); ctx.fillRect(xr, yt, 8, ph);
        const nQ = clamp(Math.round((R.Q / Qref) * 7), 0, 30);
        for (let i = 0; i < nQ; i++) {
          const y = yt + ((i + 0.5) / nQ) * ph;
          chargeDot(ctx, xl - 15, y, 1, 5); chargeDot(ctx, xr + 15, y, -1, 5);
        }
        // wires + battery
        const by = 0.88 * h, bx = cx;
        ctx.strokeStyle = col('--muted'); ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(xl - 4, yb); ctx.lineTo(xl - 4, by); ctx.lineTo(bx - 8, by);
        ctx.moveTo(xr + 4, yb); ctx.lineTo(xr + 4, by);
        if (s.con) ctx.lineTo(bx + 6, by); else { ctx.lineTo(bx + 34, by); ctx.moveTo(bx + 34, by); ctx.lineTo(bx + 52, by - 14); }
        ctx.stroke();
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(bx - 8, by - 14); ctx.lineTo(bx - 8, by + 14); ctx.stroke();
        ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(bx + 6, by - 8); ctx.lineTo(bx + 6, by + 8); ctx.stroke();
        text(ctx, '+', bx - 18, by - 16, { size: 12, weight: 700, color: col('--pos') });
        text(ctx, `${s.Vb} V${s.con ? '' : ' (disconnected)'}`, bx, by + 26 > h - 6 ? by - 24 : by + 24, { size: 11, color: col('--muted') });
        // side panel numbers
        const tx = 0.72 * w;
        const rows = [['C', `${sig(R.C * 1e12, 3)} pF`], ['Q', `${sig(R.Q * 1e12, 3)} pC`], ['ΔV', `${sig(R.V, 3)} V`], ['E', `${sig(R.E, 3)} V/m`], ['U', `${sig(R.U * 1e12, 3)} pJ`]];
        rows.forEach(([k, v], i) => { text(ctx, k, tx, 0.16 * h + i * 0.15 * h, { align: 'left', size: 13, weight: 700, color: col('--muted') }); text(ctx, v, tx + 34, 0.16 * h + i * 0.15 * h, { align: 'left', size: 14, weight: 600 }); });
        ro.innerHTML = `<span>C = κε₀A/d = <b>${sig(R.C * 1e12, 3)} pF</b></span><span>${s.con ? 'connected: <b>ΔV fixed</b> by the battery' : 'isolated: <b>Q fixed</b>, nowhere for it to go'}</span><span>Q = CΔV = <b>${sig(R.Q * 1e12, 3)} pC</b></span><span>U = ½QΔV = <b>${sci(R.U)} J</b></span>`;
      }
      const st = stage(cv, 0.5, draw);
      const upd = () => {
        const before = calc();
        s.A = +q('A').value; s.d = +q('d').value; s.k = +q('k').value; s.Vb = +q('V').value;
        const con = q('con').checked;
        if (s.con && !con) s.Qfix = before.Q;
        if (!s.con && con) q('V').disabled = false;
        s.con = con; q('V').disabled = !con;
        q('Av').textContent = `${s.A} cm²`; q('dv').textContent = `${s.d} mm`; q('kv').textContent = s.k; q('Vv').textContent = `${s.Vb} V`;
        st.request();
      };
      ['A', 'd', 'k', 'V', 'con'].forEach((k) => (q(k).oninput = q(k).onchange = upd));
      upd();
      return () => { st.destroy(); };
    },
    quiz: [
      { q: 'A capacitor stays connected to a battery while a dielectric with κ = 3 is slid between its plates. The charge on each plate…',
        opts: ['triples', 'stays the same', 'drops to one third', 'increases ninefold'],
        ans: 0, why: 'Connected means ΔV is fixed by the battery. C triples, so Q = CΔV triples: the battery pushes extra charge on.' },
      { q: 'Capacitor 2 has twice the plate area and twice the plate separation of capacitor 1 (same dielectric). Compared with C₁, C₂ is…',
        opts: ['the same', 'twice as large', 'four times as large', 'half as large'],
        ans: 0, why: 'C = κε₀A/d. Doubling A doubles C and doubling d halves it, so the two changes cancel.' },
      { q: 'A charged capacitor is disconnected from its battery, and its plate separation is then doubled. Which is true?',
        opts: ['E between the plates stays the same and the stored energy doubles', 'E halves and the stored energy halves', 'E doubles and the stored energy stays the same', 'Q halves and ΔV stays the same'],
        ans: 0, why: 'Isolated: Q is fixed, so E = Q/(ε₀A) is unchanged. C halves, so U = Q²/2C doubles; the extra energy is the work you did pulling the attracting plates apart.' },
      { q: 'A capacitor stays connected to a battery while its plate separation is halved. The field between the plates…',
        opts: ['doubles', 'stays the same', 'halves', 'quadruples'],
        ans: 0, why: 'Connected, so ΔV is fixed, and E = ΔV/d. Halving d doubles E. (The battery adds charge: C doubled, so Q doubled too.)' },
      { q: 'The graph shows ΔV versus Q while a capacitor is charged. What does the shaded area represent?',
        fig: svg(300, 170, `<line x1="40" y1="150" x2="270" y2="150" style="stroke:var(--muted);stroke-width:1.5"/><line x1="40" y1="150" x2="40" y2="15" style="stroke:var(--muted);stroke-width:1.5"/>
          <polygon points="40,150 230,150 230,40" style="fill:var(--accent);opacity:.25"/><line x1="40" y1="150" x2="250" y2="28" style="stroke:var(--accent);stroke-width:2.5"/>
          ${sT(262, 166, 'Q')}${sT(14, 22, 'ΔV')}${sM(230, 166, 'Q₀', 'text-anchor="middle"')}<line x1="230" y1="150" x2="230" y2="40" style="stroke:var(--muted);stroke-dasharray:3 3"/>`),
        opts: ['The energy stored in the capacitor, ½Q₀ΔV₀', 'The capacitance', 'The charge stored', 'The field between the plates'],
        ans: 0, why: 'Moving a small charge dq across ΔV takes ΔV·dq of work, so the total work is the area under the ΔV–Q line: a triangle, ½Q₀ΔV₀. The slope of the line is 1/C.' },
      { q: 'Four parallel-plate capacitors (same dielectric) are drawn to scale. Which has the largest capacitance?',
        fig: svg(380, 140, `${[[20, 60, 30, '1'], [110, 30, 30, '2'], [190, 60, 12, '3'], [290, 30, 12, '4']].map(([x, ph, g, l]) => `<rect x="${x}" y="${70 - ph}" width="6" height="${2 * ph}" style="fill:var(--pos)"/><rect x="${x + 6 + g}" y="${70 - ph}" width="6" height="${2 * ph}" style="fill:var(--neg)"/>${sT(x + 9 + g / 2, 136, l, 'text-anchor="middle"')}`).join('')}
          ${sM(300, 22, 'plate height ∝ area')}`),
        opts: ['3 (large area, small gap)', '1 (large area, large gap)', '4 (small area, small gap)', '2 (small area, large gap)'],
        ans: 0, why: 'C = κε₀A/d is largest for the biggest area and the smallest gap: capacitor 3.' },
      { q: 'A capacitor is said to "hold a charge Q." What are the charges on its two plates?',
        opts: ['+Q on one plate and −Q on the other (net zero)', '+Q on each plate', '+Q/2 on each plate', '+Q on one plate and 0 on the other'],
        ans: 0, why: 'Charging just moves charge from one plate to the other through the circuit, so the plates carry equal and opposite charges. Q means the magnitude on each plate.' },
      (rng) => {
        const Cu = rng.pick([2, 4, 5, 10, 20, 50]), V = rng.pick([3, 6, 9, 12, 20, 24]);
        const U = 0.5 * Cu * 1e-6 * V * V;
        return {
          q: `A ${Cu} μF capacitor is charged to ${V} V. How much energy does it store?`,
          opts: uniq4([u('J')(U), u('J')(2 * U), u('J')(0.5 * Cu * 1e-6 * V), u('J')(U * 1e6), u('J')(U / 2)]),
          ans: 0, why: `U = ½CΔV² = ½(${Cu}×10<sup>−6</sup> F)(${V} V)² = ${sci(U, 3)} J. Forgetting the ½ doubles it; forgetting to square ΔV gives ½CΔV.`,
        };
      },
      (rng) => {
        const A = rng.pick([20, 50, 100, 200, 400]), d = rng.pick([0.5, 1, 2, 4]), k = rng.pick([1, 1, 2, 3]);
        const Cc = (k * EPS0 * A * 1e-4) / (d * 1e-3);
        return {
          q: `A parallel-plate capacitor has plates of area ${A} cm² separated by ${d} mm${k > 1 ? `, filled with a dielectric of κ = ${k}` : ' of air'}. What is its capacitance? (ε₀ = 8.85×10<sup>−12</sup> C²/N·m²)`,
          opts: numOpts(Cc, [1e4, 1e-3, d * d * 1e-6 * 1e3], (x) => `${sig(x * 1e12, 3)} pF`),
          ans: 0, why: `C = κε₀A/d = (${k})(8.85×10<sup>−12</sup>)(${A}×10<sup>−4</sup> m²)/(${d}×10<sup>−3</sup> m) = ${sig(Cc * 1e12, 3)} pF. Convert cm² to m² (×10<sup>−4</sup>) and mm to m (×10<sup>−3</sup>).`,
        };
      },
    ],
  };

  // =====================================================================
  // 14. The battery
  // =====================================================================
  C['es-battery'] = {
    id: 'es-battery',
    title: 'The battery: a charge elevator',
    builds: 'A capacitor holds a potential difference only until its charge drains away. A battery is the device that <i>keeps</i> a potential difference: it does work on charge to lift it back "uphill" every time.',
    big: 'A battery\'s <b>emf ε is the work it does per unit charge</b> (1 V = 1 J/C) moving charge from its − terminal to its + terminal. It <b>maintains a potential difference</b>; it <b>does not create or use up charge</b>. Connect an external path and charge flows from <b>high V to low V</b> through it, and the battery lifts it back up.',
    core: ['es-battery'],
    lesson: 'u1-battery',
    teach(el) {
      el.innerHTML = `
<p class="lead">A roller coaster needs a chain lift to haul cars back to the top. In electricity that job belongs to the battery: it lifts charge to a higher potential, and the charge then "rolls down" through whatever you connect.</p>
<p>Chemical reactions inside a battery push positive charge toward the + terminal and negative charge toward the − terminal, until the terminals reach a fixed potential difference, the <b>emf</b> ε. A 9 V battery does 9 J of work on every coulomb that passes through it.</p>
${eq('\\[ \\varepsilon = \\frac{W_{\\text{battery}}}{q} \\qquad \\Delta U = q\\,\\varepsilon \\]', 'where \\(\\varepsilon\\) = emf (V = J/C), \\(W_{\\text{battery}}\\) = work the battery does on charge \\(q\\) passing through it (J).')}
<ul>
<li><b>Battery = chain lift</b>: potential rises by ε going from − to + inside it.</li>
<li><b>Wires = flat track</b>: good wires lose (almost) no potential.</li>
<li><b>Resistor or bulb = the drop</b>: potential falls by ε, and \\(q\\varepsilon\\) of energy leaves as heat and light.</li>
<li>All the way around, the rises equal the drops. That is the seed of the <b>loop rule</b> for circuits.</li>
</ul>
<div class="sim" data-sim="bat">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Battery ε <input type="range" data-k="V" min="1.5" max="12" step="0.5" value="6"> <span data-k="Vv"></span></label>
    <label><input type="checkbox" data-k="sw" checked> Switch closed</label>
  </div>
  <div class="sim-readout"></div>
  <div class="sim-caption">Left: the circuit, with + charges (conventional current) moving around. Right: the potential at each point of the loop, unrolled. The same charges ride up the battery "elevator" and roll down the resistor. Open the switch: the flow stops, but the battery still holds ε, now entirely across the gap in the switch. The number of charges never changes.</div>
</div>
${call('mistake', 'Common mistake', '"A battery is a tank of charge that gets used up." The charge that flows was already in the wires; it goes around and comes back (charge is conserved). What runs out is the battery\'s <b>chemical energy</b>. Also, with no closed path, charge only piles up briefly and then the flow stops.')}
${call('ap', 'On the AP exam', 'Conventional current leaves the + terminal and flows through the external circuit from high V to low V; electrons in the wire actually drift the other way. Expect "energy given to a charge q by a battery of emf ε" (qε) and potential-versus-position sketches around a loop.')}
${check('How much energy does a 12 V battery give to 3 C of charge that passes through it?', ['36 J', '4 J', '0.25 J', '12 J'], 0, 'ε is energy per charge: 12 J/C × 3 C = 36 J.')}`;
      const host = el.querySelector('[data-sim="bat"]');
      const q = q$(host), cv = host.querySelector('canvas'), ro = host.querySelector('.sim-readout');
      const s = { e: 6, sw: true, ph: 0 };
      const NQ = 16, SW = 0.375;
      let L = null;
      function pos(t) { // t in [0,1) around the loop: battery up, top wire right, resistor down, bottom wire left
        t = ((t % 1) + 1) % 1;
        const { x0, x1, y0, y1 } = L;
        if (t < 0.25) return [x0, lerp(y1, y0, t / 0.25)];
        if (t < 0.5) return [lerp(x0, x1, (t - 0.25) / 0.25), y0];
        if (t < 0.75) return [x1, lerp(y0, y1, (t - 0.5) / 0.25)];
        return [lerp(x1, x0, (t - 0.75) / 0.25), y1];
      }
      function Vof(t) {
        t = ((t % 1) + 1) % 1;
        if (t < 0.25) return s.e * (t / 0.25);
        if (!s.sw) return t < SW ? s.e : 0;
        if (t < 0.5) return s.e;
        if (t < 0.75) return s.e * (1 - (t - 0.5) / 0.25);
        return 0;
      }
      function draw(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        L = { x0: 0.08 * w, x1: 0.4 * w, y0: 0.14 * h, y1: 0.86 * h };
        const { x0, x1, y0, y1 } = L, my = (y0 + y1) / 2;
        // wires
        ctx.strokeStyle = col('--muted'); ctx.lineWidth = 2.5; ctx.beginPath();
        ctx.moveTo(x0, my - 14); ctx.lineTo(x0, y0);
        const sx = lerp(x0, x1, (SW - 0.25) / 0.25);
        ctx.lineTo(sx - 12, y0);
        if (s.sw) ctx.lineTo(sx + 12, y0); else { ctx.moveTo(sx - 12, y0); ctx.lineTo(sx + 8, y0 - 16); ctx.moveTo(sx + 12, y0); }
        ctx.lineTo(x1, y0); ctx.lineTo(x1, my - 40);
        ctx.moveTo(x1, my + 40); ctx.lineTo(x1, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, my + 6);
        ctx.stroke();
        // resistor zigzag
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x1, my - 40);
        for (let i = 1; i <= 8; i++) ctx.lineTo(x1 + (i % 2 ? 10 : -10), my - 40 + i * 10);
        ctx.lineTo(x1, my + 40); ctx.stroke();
        text(ctx, 'resistor', x1 + 16, my, { align: 'left', size: 11, color: col('--muted') });
        // battery: long (+) plate on top, short (−) plate below
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 - 16, my - 14); ctx.lineTo(x0 + 16, my - 14); ctx.stroke();
        ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0 - 8, my + 6); ctx.lineTo(x0 + 8, my + 6); ctx.stroke();
        text(ctx, '+', x0 + 24, my - 18, { size: 13, weight: 700, color: col('--pos') });
        text(ctx, '−', x0 + 24, my + 10, { size: 13, weight: 700, color: col('--neg') });
        text(ctx, `${s.e} V`, x0 + 30, my - 2, { align: 'left', size: 11, color: col('--muted') });
        text(ctx, s.sw ? 'switch' : 'switch (open)', sx, y0 - 22, { size: 11, color: col('--muted') });
        // profile panel
        const box = { x: 0.52 * w, y: 0.12 * h, w: 0.45 * w, h: 0.72 * h };
        const ax = axes(ctx, box, { xMax: 1, yMin: -1, yMax: 13, yLabel: 'V (volts)' });
        [['battery', 0.125], ['wire', 0.375], ['resistor', 0.625], ['wire', 0.875]].forEach(([lab, t]) => text(ctx, lab, ax.X(t), box.y + box.h + 12, { size: 10, color: col('--muted') }));
        ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = col('--border'); ctx.lineWidth = 1;
        [0.25, 0.5, 0.75].forEach((t) => { ctx.beginPath(); ctx.moveTo(ax.X(t), box.y); ctx.lineTo(ax.X(t), box.y + box.h); ctx.stroke(); });
        ctx.restore();
        ctx.strokeStyle = col('--accent'); ctx.lineWidth = 2.6; ctx.beginPath();
        for (let i = 0; i <= 400; i++) { const t = (i / 400) * 0.9999, X = ax.X(t), Y = ax.Y(Vof(t)); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
        ctx.stroke();
        arrow(ctx, ax.X(0.06), ax.Y(0.5), ax.X(0.06), ax.Y(Math.max(1.6, s.e - 0.5)), col('--good'), 2, 7);
        text(ctx, `+${s.e} J/C`, ax.X(0.03), ax.Y(s.e) - 12, { align: 'left', size: 11, color: col('--good'), weight: 700 });
        if (s.sw) text(ctx, `−${s.e} J/C`, ax.X(0.66), ax.Y(s.e / 2) - 14, { align: 'left', size: 11, color: col('--bad'), weight: 700 });
        else text(ctx, `all ${s.e} V across the gap`, ax.X(SW) + 6, ax.Y(s.e / 2), { align: 'left', size: 11, color: col('--bad'), weight: 700 });
        // charges
        for (let i = 0; i < NQ; i++) {
          const t = i / NQ + s.ph;
          const [px, py] = pos(t);
          chargeDot(ctx, px, py, 1, 5);
          chargeDot(ctx, ax.X(((t % 1) + 1) % 1), ax.Y(Vof(t)), 1, 4, 0.85);
        }
        ro.innerHTML = `<span>emf ε = <b>${s.e} V</b> = ${s.e} J of work per coulomb</span>` +
          (s.sw ? `<span>each coulomb <b>gains ${s.e} J</b> in the battery and <b>gives ${s.e} J</b> to the resistor</span>` : '<span><b>no current</b>; the battery still maintains ε between its terminals</span>') +
          `<span>charges in the loop: <b>${NQ}</b> (none created, none used up)</span>`;
      }
      const st = stage(cv, 0.5, draw);
      const upd = () => { s.e = +q('V').value; s.sw = q('sw').checked; q('Vv').textContent = `${s.e} V`; st.request(); };
      ['V', 'sw'].forEach((k) => (q(k).oninput = q(k).onchange = upd));
      upd();
      const stop = still() ? () => {} : loop((dt) => { if (s.sw) { s.ph = (s.ph + dt * 0.012 * s.e) % 1; st.draw(); } });
      return () => { stop(); st.destroy(); };
    },
    quiz: [
      { q: 'What does a battery actually supply to a circuit?',
        opts: ['Energy: it does work on charges already present, keeping a potential difference between its terminals', 'Charge: it stores electrons and releases them into the wires until it is empty', 'Current: it always pushes the same current through any circuit', 'Resistance: it limits how fast charge can flow'],
        ans: 0, why: 'The charges that flow were already in the wires; they go around and come back. The battery does work on them (ε joules per coulomb), using up its chemical energy, not its charge.' },
      { q: 'A 9.0 V battery moves charge from its − terminal to its + terminal. How much work does it do per coulomb?',
        opts: ['9.0 J', '0.11 J', '9.0 N', '81 J'],
        ans: 0, why: 'emf is work per unit charge: 9.0 V = 9.0 J/C.' },
      { q: 'The graph shows the potential at each point as you go once around a simple battery–resistor loop. Which segment is the resistor?',
        fig: svg(340, 160, `<line x1="30" y1="140" x2="320" y2="140" style="stroke:var(--muted);stroke-width:1.5"/><line x1="30" y1="140" x2="30" y2="15" style="stroke:var(--muted);stroke-width:1.5"/>
          <polyline points="30,120 100,120 170,40 240,40 310,120" style="fill:none;stroke:var(--accent);stroke-width:3"/>
          ${sT(60, 112, 'A')}${sT(128, 74, 'B')}${sT(200, 32, 'C')}${sT(280, 74, 'D')}${sT(10, 24, 'V')}${sM(300, 156, 'position')}`),
        opts: ['D (potential falls)', 'B (potential rises)', 'A (potential stays low)', 'C (potential stays high)'],
        ans: 0, why: 'Going along the current, potential drops across a resistor (charge "rolls downhill" and gives up energy). B, where V rises, is the battery; A and C are wires.' },
      { q: 'In the external circuit connected to a battery, conventional current flows…',
        opts: ['from the + terminal through the circuit to the − terminal (high V to low V)', 'from the − terminal through the circuit to the + terminal (low V to high V)', 'out of both terminals toward the middle of the circuit', 'only inside the battery, not in the external circuit'],
        ans: 0, why: 'Positive charges move toward lower V, so in the external path conventional current goes from + (high V) to − (low V). Inside the battery, it is lifted back from − to +.' },
      { q: 'In a metal wire connected to a battery, which way do the electrons actually drift through the external circuit?',
        opts: ['From the − terminal toward the + terminal (toward higher V)', 'From the + terminal toward the − terminal (toward lower V)', 'They do not move; only positive charges flow', 'Back and forth with no net direction'],
        ans: 0, why: 'Negative charges move toward higher potential. So electrons drift from the − terminal through the wires toward the + terminal, opposite to conventional current. The energy bookkeeping comes out the same.' },
      { q: 'A battery is connected to an uncharged capacitor, as shown. What happens?',
        fig: svg(300, 150, `<line x1="60" y1="30" x2="240" y2="30" style="stroke:var(--muted);stroke-width:2.5"/><line x1="60" y1="120" x2="240" y2="120" style="stroke:var(--muted);stroke-width:2.5"/>
          <line x1="60" y1="30" x2="60" y2="62" style="stroke:var(--muted);stroke-width:2.5"/><line x1="60" y1="80" x2="60" y2="120" style="stroke:var(--muted);stroke-width:2.5"/>
          <line x1="40" y1="62" x2="80" y2="62" style="stroke:var(--text);stroke-width:3"/><line x1="50" y1="80" x2="70" y2="80" style="stroke:var(--text);stroke-width:6"/>${sT(88, 66, 'ε')}
          <line x1="240" y1="30" x2="240" y2="66" style="stroke:var(--muted);stroke-width:2.5"/><line x1="240" y1="78" x2="240" y2="120" style="stroke:var(--muted);stroke-width:2.5"/>
          <line x1="215" y1="66" x2="265" y2="66" style="stroke:var(--text);stroke-width:3"/><line x1="215" y1="78" x2="265" y2="78" style="stroke:var(--text);stroke-width:3"/>${sT(272, 76, 'C')}`),
        opts: ['Charge flows briefly, then stops when the capacitor\'s ΔV equals ε', 'Charge flows forever at a constant rate', 'No charge ever flows because there is a gap between the plates', 'Charge flows until the battery runs out of charge'],
        ans: 0, why: 'The battery moves charge from one plate to the other until the capacitor\'s potential difference matches ε. Then there is no net push around the loop, and the flow stops. No charge crosses the gap.' },
      { q: 'A battery is connected to a light bulb through wires of negligible resistance. Compared with the battery\'s emf, the potential difference across the bulb is…',
        opts: ['equal to ε', 'half of ε', 'zero, since the wires carry all the voltage', 'twice ε'],
        ans: 0, why: 'Going around a closed loop you return to the same potential, so the total rises equal the total drops. The battery rises by ε, the wires drop nothing, so the bulb must drop all of ε.' },
      (rng) => {
        const e = rng.pick([1.5, 3, 4.5, 6, 9, 12]), Q = rng.int(2, 40) * 5;
        const W = e * Q, f = (x) => `${sig(x, 3)} J`;
        return {
          q: `A ${e} V battery moves ${Q} C of charge through a circuit. How much work does the battery do on that charge?`,
          opts: uniq4([f(W), f(Q / e), f(e / Q), f(W / 2), f(2 * W)]),
          ans: 0, why: `ε is work per coulomb, so W = qε = (${Q} C)(${e} J/C) = ${f(W)}.`,
        };
      },
      (rng) => {
        const e = rng.pick([1.5, 3, 6, 9, 12, 24]), W = QE * e;
        return {
          q: `How much energy does a ${e} V battery give to a single electron (charge magnitude 1.6×10<sup>−19</sup> C) that passes through it?`,
          opts: uniq4([u('J')(W), `${e} J`, u('J')(e / QE), u('J')(W / 2), u('J')(W * 1e3)]),
          ans: 0, why: `ΔU = qε = (1.6×10<sup>−19</sup> C)(${e} V) = ${sci(W, 3)} J (that is ${e} eV). ${e} J would be the energy per <i>coulomb</i>, not per electron.`,
        };
      },
    ],
  };
})();
