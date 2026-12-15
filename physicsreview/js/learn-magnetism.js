// AP Physics 2 · Unit 3 — Magnetism and electromagnetic induction.
// Visual, first-principles lessons. Pushes lesson objects onto window.LESSONS.
(function () {
  'use strict';
  const LESSONS = window.LESSONS || (window.LESSONS = []);
  const { col, clamp, rgba, sci, eq, call, check, arrow, text, roundRect, axes, plot, stage, drag, loop } = window.PRKit;
  const MU0 = 4 * Math.PI * 1e-7;
  const q$ = (host) => (k) => host.querySelector(`[data-k="${k}"]`);
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Field into (dir < 0) or out of (dir > 0) the page, drawn as a grid of × or •.
  function fieldMarks(ctx, x0, y0, w, h, dir, gap = 34, alpha = 0.45) {
    ctx.strokeStyle = rgba(col('--muted'), alpha); ctx.fillStyle = rgba(col('--muted'), alpha); ctx.lineWidth = 1.4;
    for (let y = y0 + gap / 2; y < y0 + h; y += gap) for (let x = x0 + gap / 2; x < x0 + w; x += gap) {
      if (dir < 0) { ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 7); ctx.fill(); }
    }
  }
  // Out-of-page (⊙) or into-page (⊗) symbol for a vector perpendicular to the screen.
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
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // =====================================================================
  // 1. Magnets and magnetic fields
  // =====================================================================
  LESSONS.push({
    unit: 3, order: 1, id: 'u3-magnets', title: 'Magnets, poles, and magnetic fields',
    render(el) {
      el.innerHTML = `
<p class="lead">Electric charges come in two kinds that can be pulled apart. Magnetism looks similar at first, with north and south poles, but there is one huge difference: you can never get a north pole on its own. That single fact, and the reason behind it, sets up the whole unit.</p>

<h2>Poles and field lines</h2>
<p>Every magnet has a <b>north</b> and a <b>south</b> pole. Like poles repel and unlike poles attract. A magnet fills the space around it with a <b>magnetic field</b> \\(\\vec B\\), measured in <b>teslas</b> (T). A compass needle is a tiny magnet: it swings until its north end points along \\(\\vec B\\).</p>
<p>Field lines leave the <b>north</b> pole, curve around, and enter the <b>south</b> pole. Inside the magnet they keep going from south back to north, so every line is a <b>closed loop</b>. Lines bunch together where the field is strong, near the poles.</p>

<div class="sim" data-sim="mag">
  <canvas></canvas>
  <div class="sim-controls">
    <label><input type="checkbox" data-k="lines" checked> Show field arrows</label>
    <button class="btn small" data-k="flip">Flip the magnet</button>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Drag the compass anywhere. Its red end is its north pole and always lines up with the field. Near the poles the arrows are dark (strong field); far away they fade.</div>
</div>

<h2>No magnetic monopoles</h2>
<p>Cut a bar magnet in half and you do not get a separate north and south. You get <b>two smaller magnets</b>, each with both poles. Cut again: same thing, all the way down to single atoms. No one has ever found an isolated magnetic pole (a "monopole").</p>
<p>Why? Because magnetic fields are not made by "magnetic charge" at all. They are made by <b>moving electric charge</b>. In a bar magnet, the moving charges are electrons orbiting and spinning inside each atom, so every atom is a tiny loop of current, and every loop has both a north and a south side.</p>

<h2>Why some materials are magnetic</h2>
<p>In most materials those atomic magnets point every which way and cancel. In <b>ferromagnetic</b> materials (iron, nickel, cobalt), neighbouring atoms line up in regions called <b>domains</b>. An unmagnetized nail has domains pointing in random directions. Put it near a magnet and the domains aligned with the field grow, so the nail becomes a magnet itself and is attracted. That is why a magnet picks up paper clips but not aluminium foil.</p>
<p>Earth is also a magnet. A compass's north end points roughly toward geographic north, which means Earth's magnetic <b>south</b> pole is near the geographic North Pole.</p>

${call('idea', 'The big idea', 'Magnetic fields come from <b>moving charges</b>. That is why poles always come in pairs: there is no "magnetic charge" to separate.')}
${call('mistake', 'Common mistakes', '<ul><li>Thinking a magnet attracts all metals. Only ferromagnetic ones (iron, nickel, cobalt) are strongly attracted.</li><li>Thinking a static electric charge feels a force from a magnet. It does not: magnetic forces only act on <b>moving</b> charges (next lesson).</li></ul>')}
${call('ap', 'On the AP exam', 'Expect to sketch field lines around a bar magnet (out of N, into S, closed loops) and to explain what happens when a magnet is cut, using domains or atomic current loops.')}
${check('A bar magnet is cut in half across its middle. What do you get?', ['An isolated north pole and an isolated south pole', 'Two magnets, each with a north and a south pole', 'Two unmagnetized pieces', 'One magnet and one piece of plain iron'], 1, 'There are no monopoles. Each piece is still made of aligned atomic current loops, so each piece has both poles.')}
${check('Which way does the north end of a compass point when it is placed right next to the north pole of a bar magnet?', ['Toward the magnet\'s north pole', 'Away from the magnet\'s north pole', 'Perpendicular to the magnet', 'It does not move'], 1, 'Field lines point away from a north pole, and the compass\'s north end lines up with the field. (Like poles repel, too.)')}
`;
      const host = el.querySelector('[data-sim="mag"]'), q = q$(host), cv = host.querySelector('canvas');
      const s = { cx: 0.78, cy: 0.3, flip: 1 };
      let geo = null;
      function field(x, y) { // two-pole model of the magnet, returns B (arbitrary units) in screen axes
        let bx = 0, by = 0;
        for (const p of geo.poles) {
          const dx = x - p.x, dy = y - p.y, r2 = dx * dx + dy * dy + 60, r = Math.sqrt(r2);
          bx += (p.s * dx) / (r2 * r); by += (p.s * dy) / (r2 * r);
        }
        return [bx, by];
      }
      const st = stage(cv, 0.55, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const mw = Math.min(220, w * 0.36), mh = 46, mx = w / 2 - mw / 2, my = h / 2 - mh / 2;
        geo = { poles: [{ x: mx + 14, y: h / 2, s: -s.flip }, { x: mx + mw - 14, y: h / 2, s: s.flip }] }; // s=+1: north (field points away)
        if (q('lines').checked) {
          const g = 30;
          for (let y = g / 2; y < h; y += g) for (let x = g / 2; x < w; x += g) {
            if (x > mx - 6 && x < mx + mw + 6 && y > my - 6 && y < my + mh + 6) continue;
            const [bx, by] = field(x, y), m = Math.hypot(bx, by);
            if (!m) continue;
            const a = clamp(0.15 + Math.log10(m * 1e6) * 0.18, 0.12, 0.9);
            arrow(ctx, x - (bx / m) * 8, y - (by / m) * 8, x + (bx / m) * 8, y + (by / m) * 8, rgba(col('--text'), a), 1.4, 5);
          }
        }
        const left = s.flip > 0 ? 'S' : 'N', right = s.flip > 0 ? 'N' : 'S';
        ctx.fillStyle = left === 'N' ? col('--pos') : col('--neg'); roundRect(ctx, mx, my, mw / 2, mh, 6); ctx.fill();
        ctx.fillStyle = right === 'N' ? col('--pos') : col('--neg'); roundRect(ctx, mx + mw / 2, my, mw / 2, mh, 6); ctx.fill();
        text(ctx, left, mx + mw / 4, h / 2, { color: '#fff', size: 20, weight: 700 });
        text(ctx, right, mx + (3 * mw) / 4, h / 2, { color: '#fff', size: 20, weight: 700 });
        // compass
        const px = s.cx * w, py = s.cy * h, [bx, by] = field(px, py), m = Math.hypot(bx, by) || 1, ux = bx / m, uy = by / m;
        ctx.fillStyle = col('--surface'); ctx.strokeStyle = col('--text'); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 26, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col('--pos'); ctx.beginPath(); ctx.moveTo(px + ux * 20, py + uy * 20); ctx.lineTo(px - uy * 6, py + ux * 6); ctx.lineTo(px + uy * 6, py - ux * 6); ctx.fill();
        ctx.fillStyle = col('--muted'); ctx.beginPath(); ctx.moveTo(px - ux * 20, py - uy * 20); ctx.lineTo(px - uy * 6, py + ux * 6); ctx.lineTo(px + uy * 6, py - ux * 6); ctx.fill();
        q('ro').innerHTML = `<span>Compass north points <b>${Math.abs(ux) > Math.abs(uy) ? (ux > 0 ? 'right' : 'left') : (uy > 0 ? 'down' : 'up')}</b></span><span>Relative field strength <b>${Math.round(m * 4e5)}</b></span>`;
      });
      drag(cv, (x, y) => (Math.hypot(x - s.cx * st.w, y - s.cy * st.h) < 34 ? 1 : null), (_, x, y) => { s.cx = clamp(x / st.w, 0.05, 0.95); s.cy = clamp(y / st.h, 0.07, 0.93); st.request(); });
      q('lines').addEventListener('change', st.request);
      q('flip').addEventListener('click', () => { s.flip *= -1; st.request(); });
      st.draw();
      return () => st.destroy();
    },
  });

  // =====================================================================
  // 2. Magnetic force on a moving charge
  // =====================================================================
  LESSONS.push({
    unit: 3, order: 2, id: 'u3-force-charge', title: 'The magnetic force on a moving charge',
    render(el) {
      el.innerHTML = `
<p class="lead">An electric field pushes on any charge, moving or not. A magnetic field is pickier: it ignores charges that sit still and pushes only on charges that move across it. And it pushes sideways, at right angles to both the motion and the field.</p>

${eq('\\[ F_B = |q|\\,v\\,B\\,\\sin\\theta \\]', 'where \\(F_B\\) = magnetic force (N); \\(q\\) = charge (C); \\(v\\) = speed (m/s); \\(B\\) = field strength (T); \\(\\theta\\) = angle between \\(\\vec v\\) and \\(\\vec B\\).')}
<p>Three consequences jump out:</p>
<ul>
<li><b>Stationary charge, no force.</b> If \\(v = 0\\), then \\(F_B = 0\\) however strong the field.</li>
<li><b>Moving along the field, no force.</b> If \\(\\vec v\\) is parallel or antiparallel to \\(\\vec B\\), \\(\\sin\\theta = 0\\).</li>
<li><b>Moving straight across the field, maximum force</b>: \\(F_B = |q|vB\\) at \\(\\theta = 90°\\).</li>
</ul>

<h2>Which way? The right-hand rule</h2>
<p>The force is perpendicular to <b>both</b> \\(\\vec v\\) and \\(\\vec B\\). For a <b>positive</b> charge: point your fingers along \\(\\vec v\\), curl them toward \\(\\vec B\\), and your thumb gives \\(\\vec F\\). (Or: flat hand, fingers along \\(\\vec B\\), thumb along \\(\\vec v\\), palm pushes in the direction of \\(\\vec F\\).) For a <b>negative</b> charge, the force is the <b>opposite</b> way.</p>

<div class="sim" data-sim="fq">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Field <select data-k="b"><option value="in">into the page</option><option value="out">out of the page</option><option value="right">to the right</option></select></label>
    <label>Charge <select data-k="q"><option value="1">positive</option><option value="-1">negative</option></select></label>
    <label>Direction of v <input type="range" data-k="ang" min="0" max="355" step="5" value="0"> <span data-k="angv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Green: velocity. Blue: magnetic force. With the field into or out of the page, v is always perpendicular to B, so the force is always the full |q|vB. Switch the field to "to the right" and sweep v: the force (now pointing into or out of the page) shrinks to zero when v lines up with B.</div>
</div>

${call('idea', 'The big idea', 'Magnetic fields <b>push only on moving charges</b>, always sideways: perpendicular to both v and B.')}
${call('analogy', 'Analogy', 'Think of B as a current in a river that only affects boats that are moving across it. A boat sitting still, or one motoring straight along the current, feels nothing sideways.')}
${call('mistake', 'Common mistakes', '<ul><li>Forgetting to flip the direction for a negative charge (electrons!).</li><li>Drawing the magnetic force along the field, like an electric force. It is always perpendicular to B.</li></ul>')}
${call('ap', 'On the AP exam', 'Direction questions with the field into or out of the page are very common. Practise the right-hand rule until it is automatic, then flip it for electrons.')}
${check('A proton moves to the right across the page through a magnetic field that points into the page. The force on it points…', ['toward the top of the page', 'toward the bottom of the page', 'to the left', 'into the page'], 0, 'Fingers right (v), curl into the page (B): thumb points up the page. Set it up in the sim to check.')}
${check('An electron moves parallel to a uniform magnetic field. The magnetic force on it is…', ['maximum', 'zero', 'opposite to its velocity', 'along its velocity'], 1, 'θ = 0, so sin θ = 0. Only motion across the field feels a force.')}
`;
      const host = el.querySelector('[data-sim="fq"]'), q = q$(host), cv = host.querySelector('canvas');
      const st = stage(cv, 0.55, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const bsel = q('b').value, sq = +q('q').value, a = (+q('ang').value * Math.PI) / 180;
        q('angv').textContent = q('ang').value + '°';
        const B = bsel === 'in' ? [0, 0, -1] : bsel === 'out' ? [0, 0, 1] : [1, 0, 0];
        const v = [Math.cos(a), Math.sin(a), 0];
        const F = cross(v, B).map((c) => c * sq);
        if (bsel === 'right') {
          for (let y = 30; y < h; y += 44) arrow(ctx, 16, y, w - 16, y, rgba(col('--muted'), 0.45), 1.4, 8);
          text(ctx, 'B →', w - 30, 16, { color: col('--muted'), weight: 700 });
        } else { fieldMarks(ctx, 0, 0, w, h, B[2]); text(ctx, bsel === 'in' ? 'B into page (×)' : 'B out of page (•)', w - 12, 16, { align: 'right', color: col('--muted'), weight: 700 }); }
        const cx = w / 2, cy = h / 2, L = Math.min(w, h) * 0.32;
        arrow(ctx, cx, cy, cx + v[0] * L, cy - v[1] * L, col('--good'), 3.5, 12);
        text(ctx, 'v', cx + v[0] * (L + 16), cy - v[1] * (L + 16), { color: col('--good'), weight: 700, size: 15 });
        const Fin = Math.hypot(F[0], F[1]);
        if (Fin > 0.02) {
          arrow(ctx, cx, cy, cx + F[0] * L, cy - F[1] * L, col('--accent'), 3.5, 12);
          text(ctx, 'F', cx + F[0] * (L + 16), cy - F[1] * (L + 16), { color: col('--accent'), weight: 700, size: 15 });
        } else if (Math.abs(F[2]) > 0.02) {
          zSymbol(ctx, cx + 64, cy - 54, 8 + 10 * Math.abs(F[2]), F[2] > 0, col('--accent'));
          text(ctx, `F ${F[2] > 0 ? 'out of' : 'into'} page`, cx + 64, cy - 54 - 30, { color: col('--accent'), weight: 700 });
        }
        charge(ctx, cx, cy, sq);
        const mag = Math.hypot(...F);
        const theta = bsel === 'right' ? Math.round((Math.acos(clamp(v[0], -1, 1)) * 180) / Math.PI) : 90;
        q('ro').innerHTML = `<span>θ between v and B = <b>${theta}°</b></span><span>sin θ = <b>${mag.toFixed(2)}</b></span><span>Force = <b>${mag < 0.01 ? 'zero' : mag > 0.99 ? 'maximum, |q|vB' : (mag * 100).toFixed(0) + '% of |q|vB'}</b></span>`;
      });
      ['b', 'q', 'ang'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => st.destroy();
    },
  });

  // =====================================================================
  // 3. Circular motion in a magnetic field
  // =====================================================================
  LESSONS.push({
    unit: 3, order: 3, id: 'u3-circles', title: 'Charges circling in a magnetic field',
    render(el) {
      el.innerHTML = `
<p class="lead">Because the magnetic force is always perpendicular to the velocity, it can never speed a charge up or slow it down. It can only turn it. A force that keeps turning an object without changing its speed is exactly what circular motion needs.</p>

<h2>Magnetic force does no work</h2>
<p>Work is \\(W = Fd\\cos\\phi\\). The magnetic force is always at \\(90°\\) to the motion, so \\(\\cos 90° = 0\\): <b>the magnetic force does zero work</b>, and the charge's kinetic energy never changes.</p>

<h2>The radius of the circle</h2>
<p>For a charge moving perpendicular to a uniform field, the magnetic force is the centripetal force:</p>
${eq('\\[ |q|vB = \\frac{mv^2}{r} \\quad\\Longrightarrow\\quad r = \\frac{mv}{|q|B} \\]', 'Faster or heavier charges make bigger circles; stronger fields or bigger charges make tighter ones.')}
<p>The time for one lap is \\(T = 2\\pi r / v = 2\\pi m/(|q|B)\\). The speed cancels: a faster charge runs a bigger circle in the <b>same time</b>.</p>

<div class="sim" data-sim="orb">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Particle <select data-k="p"><option value="p">proton</option><option value="e">electron</option><option value="a">alpha particle</option></select></label>
    <label>Field <select data-k="d"><option value="-1">into the page</option><option value="1">out of the page</option></select></label>
    <label>Speed <input type="range" data-k="v" min="1" max="5" step="0.5" value="3"> <span data-k="vv"></span></label>
    <label>B <input type="range" data-k="B" min="10" max="100" step="5" value="40"> <span data-k="Bv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Green: velocity. Blue: magnetic force, always toward the centre. The drawing rescales for each particle (an electron's circle is about 1800 times smaller than a proton's); read the real radius below.</div>
</div>

${call('idea', 'The big idea', 'Magnetic forces <b>change direction, not speed</b>. A charge moving across a uniform field goes in a circle of radius r = mv/(|q|B).')}
${call('mistake', 'Common mistakes', '<ul><li>Saying the magnetic field speeds the particle up. Its speed and kinetic energy never change.</li><li>Thinking a faster particle takes longer to go around. The period does not depend on speed.</li></ul>')}
${call('ap', 'On the AP exam', 'Mass spectrometers and "which way does it curve" questions are classics. Combine the right-hand rule (which way it bends) with r = mv/(|q|B) (how tightly).')}
${check('A charged particle circles in a uniform magnetic field. Its speed is doubled. The radius…', ['halves', 'stays the same', 'doubles', 'quadruples'], 2, 'r = mv/(|q|B) ∝ v.')}
${check('How much work does the magnetic field do on the particle during one full lap?', ['|q|vB × 2πr', 'mv²', 'Zero', 'It depends on the direction of B'], 2, 'The force is always perpendicular to the motion, so W = 0 at every instant.')}
`;
      const host = el.querySelector('[data-sim="orb"]'), q = q$(host), cv = host.querySelector('canvas');
      const P = { p: { m: 1.67e-27, q: 1.6e-19, n: 'proton' }, e: { m: 9.11e-31, q: -1.6e-19, n: 'electron' }, a: { m: 6.64e-27, q: 3.2e-19, n: 'alpha particle' } };
      let ang = -Math.PI / 2;
      const geom = () => {
        const p = P[q('p').value], v = +q('v').value * 1e5, B = +q('B').value / 1000, dz = +q('d').value;
        const r = (p.m * v) / (Math.abs(p.q) * B), rmax = (p.m * 5e5) / (Math.abs(p.q) * 0.01), T = (2 * Math.PI * p.m) / (Math.abs(p.q) * B);
        return { p, v, B, r, rmax, T, w: -Math.sign(p.q) * dz }; // +1 = counterclockwise
      };
      const st = stage(cv, 0.6, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const g = geom();
        q('vv').textContent = q('v').value + '×10⁵ m/s'; q('Bv').textContent = (+q('B').value / 1000).toFixed(3) + ' T';
        fieldMarks(ctx, 0, 0, w, h, +q('d').value, 38, 0.35);
        const R = clamp((g.r / g.rmax) * Math.min(w, h) * 1.1, 12, Math.min(w, h) / 2 - 24), cx = w / 2, cy = h / 2;
        ctx.setLineDash([5, 6]); ctx.strokeStyle = rgba(col('--text'), 0.5); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        const x = cx + R * Math.cos(ang), y = cy - R * Math.sin(ang);
        const vx = -Math.sin(ang) * g.w, vy = Math.cos(ang) * g.w; // physics axes
        arrow(ctx, x, y, x + vx * 44, y - vy * 44, col('--good'), 3, 11);
        arrow(ctx, x, y, x - Math.cos(ang) * Math.min(42, R * 0.8), y + Math.sin(ang) * Math.min(42, R * 0.8), col('--accent'), 3, 11);
        charge(ctx, x, y, g.p.q);
        text(ctx, g.w > 0 ? 'counterclockwise' : 'clockwise', 12, h - 14, { align: 'left', color: col('--muted'), weight: 600 });
        const len = (r) => (r >= 1 ? r.toFixed(2) + ' m' : r >= 0.01 ? (r * 100).toFixed(1) + ' cm' : (r * 1000).toFixed(2) + ' mm');
        const per = (t) => (t >= 1e-6 ? (t * 1e6).toFixed(2) + ' μs' : (t * 1e9).toFixed(2) + ' ns');
        q('ro').innerHTML = `<span>r = mv/(|q|B) = <b>${len(g.r)}</b></span><span>T = 2πm/(|q|B) = <b>${per(g.T)}</b></span><span>Speed stays <b>${q('v').value}×10⁵ m/s</b></span>`;
      });
      ['p', 'd', 'v', 'B'].forEach((k) => q(k).addEventListener('input', st.request));
      const stop = loop((dt) => { if (still()) return; const g = geom(); ang += g.w * dt * 1.4 * (+q('B').value / 40); st.draw(); });
      st.draw();
      return () => { stop(); st.destroy(); };
    },
  });

  // =====================================================================
  // 4. Currents make fields, and fields push on currents
  // =====================================================================
  LESSONS.push({
    unit: 3, order: 4, id: 'u3-wires', title: 'Currents make fields, and fields push on currents',
    render(el) {
      el.innerHTML = `
<p class="lead">A current is just a stream of moving charges. So two things follow straight away: a current makes a magnetic field around it, and a current sitting in someone else's field feels a force. Put two wires side by side and both happen at once.</p>

<h2>The field around a long straight wire</h2>
${eq('\\[ B = \\frac{\\mu_0 I}{2\\pi r} \\]', 'where \\(I\\) = current (A); \\(r\\) = distance from the wire (m); \\(\\mu_0 = 4\\pi\\times10^{-7}\\ \\text{T·m/A}\\).')}
<p>The field lines are <b>circles around the wire</b>. Right-hand grip rule: thumb along the current, fingers curl the way \\(\\vec B\\) goes. Double the distance and the field halves.</p>

<h2>The force on a current in a field</h2>
${eq('\\[ F = I L B \\sin\\theta \\]', 'where \\(L\\) = length of wire in the field (m) and \\(\\theta\\) = angle between the wire (current direction) and \\(\\vec B\\). Same right-hand rule as for a positive charge, with the current playing the part of \\(\\vec v\\).')}

<h2>Two wires</h2>
<p>Wire 1's field reaches wire 2 and pushes on its current, and vice versa. Working through the right-hand rules gives a short rule: <b>parallel currents attract, opposite currents repel</b>. The two forces are equal and opposite (Newton's third law), even if the currents are different.</p>

<div class="sim" data-sim="wires">
  <canvas></canvas>
  <div class="sim-controls">
    <label>I₁ <input type="range" data-k="i1" min="-20" max="20" step="1" value="10"> <span data-k="i1v"></span></label>
    <label>I₂ <input type="range" data-k="i2" min="-20" max="20" step="1" value="10"> <span data-k="i2v"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Both wires run straight out of the screen toward you (•) or into it (×), depending on the sign of the current. Drag either wire. Arrows show the combined field; blue arrows on the wires show the force on each. Set the currents opposite and the wires push apart.</div>
</div>

${call('idea', 'The big idea', '<b>Moving charges create magnetic fields</b>, and magnetic fields push on <b>moving charges</b>. A wire does both.')}
${call('mistake', 'Common mistakes', '<ul><li>Drawing the field of a wire as lines pointing away from it, like an electric field. They circle it.</li><li>Assuming the wire with the bigger current feels the bigger force. The forces are a third-law pair: equal size.</li></ul>')}
${call('ap', 'On the AP exam', 'Know the direction of the field at a point near one or two wires, and where the net field can be zero (between the wires for parallel currents; outside them for opposite currents).')}
${check('Two long parallel wires carry currents in the same direction. They…', ['attract', 'repel', 'feel no force', 'twist to be perpendicular'], 0, 'Parallel currents attract. Try it in the sim with both currents positive.')}
${check('A long wire carries 10 A. The magnetic field 5.0 cm away is about…', ['2.0 × 10⁻⁶ T', '4.0 × 10⁻⁵ T', '4.0 × 10⁻⁴ T', '1.3 × 10⁻⁴ T'], 1, 'B = μ₀I/(2πr) = (4π×10⁻⁷)(10)/(2π×0.050) = 4.0 × 10⁻⁵ T.')}
`;
      const host = el.querySelector('[data-sim="wires"]'), q = q$(host), cv = host.querySelector('canvas');
      const wires = [{ x: 0.36, y: 0.5 }, { x: 0.64, y: 0.5 }];
      const MPP = 0.2 / 300; // metres per pixel: 300 px = 20 cm
      const st = stage(cv, 0.6, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const I = [+q('i1').value, +q('i2').value];
        q('i1v').textContent = I[0] + ' A'; q('i2v').textContent = I[1] + ' A';
        const pos = wires.map((p) => [p.x * w, p.y * h]);
        const Bat = (x, y, skip) => { // physics axes (y up), tesla
          let bx = 0, by = 0;
          pos.forEach(([wx, wy], i) => {
            if (i === skip || !I[i]) return;
            const dx = (x - wx) * MPP, dy = -(y - wy) * MPP, r2 = dx * dx + dy * dy;
            if (r2 < 1e-6) return;
            const k = (MU0 * I[i]) / (2 * Math.PI * r2); // z-hat × r-hat / r
            bx += -dy * k; by += dx * k;
          });
          return [bx, by];
        };
        const g = 28;
        for (let y = g / 2; y < h; y += g) for (let x = g / 2; x < w; x += g) {
          if (pos.some(([wx, wy]) => Math.hypot(x - wx, y - wy) < 20)) continue;
          const [bx, by] = Bat(x, y, -1), m = Math.hypot(bx, by);
          if (m < 1e-9) continue;
          const a = clamp(0.12 + (Math.log10(m) + 6) * 0.3, 0.1, 0.85);
          arrow(ctx, x - (bx / m) * 8, y + (by / m) * 8, x + (bx / m) * 8, y - (by / m) * 8, rgba(col('--text'), a), 1.3, 5);
        }
        const d = Math.hypot(pos[1][0] - pos[0][0], pos[1][1] - pos[0][1]) * MPP;
        const B12 = I[0] ? (MU0 * Math.abs(I[0])) / (2 * Math.PI * d) : 0;
        const FL = Math.abs(I[1]) * B12;
        pos.forEach(([wx, wy], i) => {
          const [bx, by] = Bat(wx, wy, i); // field from the other wire
          const fx = -I[i] * by, fy = I[i] * bx; // F/L = I ẑ × B
          const m = Math.hypot(fx, fy);
          if (m > 0) arrow(ctx, wx, wy, wx + (fx / m) * 54, wy - (fy / m) * 54, col('--accent'), 3.5, 12);
          ctx.fillStyle = col('--surface'); ctx.beginPath(); ctx.arc(wx, wy, 15, 0, 7); ctx.fill();
          if (I[i]) zSymbol(ctx, wx, wy, 13, I[i] > 0, I[i] > 0 ? col('--pos') : col('--neg'));
          else { ctx.strokeStyle = col('--muted'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(wx, wy, 13, 0, 7); ctx.stroke(); }
          text(ctx, `wire ${i + 1}`, wx, wy + 28, { color: col('--muted'), weight: 600 });
        });
        const rel = !I[0] || !I[1] ? 'no force (one current is zero)' : I[0] * I[1] > 0 ? 'attract (parallel currents)' : 'repel (opposite currents)';
        q('ro').innerHTML = `<span>Separation <b>${(d * 100).toFixed(1)} cm</b></span><span>B from wire 1 at wire 2 <b>${sci(B12)} T</b></span><span>Force per metre on each <b>${sci(FL)} N/m</b></span><span>The wires <b>${rel}</b></span>`;
      });
      drag(cv, (x, y) => { const i = wires.findIndex((p) => Math.hypot(x - p.x * st.w, y - p.y * st.h) < 26); return i < 0 ? null : i; },
        (i, x, y) => { wires[i].x = clamp(x / st.w, 0.05, 0.95); wires[i].y = clamp(y / st.h, 0.08, 0.92); st.request(); });
      ['i1', 'i2'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => st.destroy();
    },
  });

  // =====================================================================
  // 5. Magnetic flux
  // =====================================================================
  LESSONS.push({
    unit: 3, order: 5, id: 'u3-flux', title: 'Magnetic flux: how much field goes through a loop',
    render(el) {
      el.innerHTML = `
<p class="lead">To understand induction we need one more quantity: how much magnetic field passes <em>through</em> a loop of wire. Picture the field lines as arrows and count how many pierce the loop. That count is the flux.</p>
${eq('\\[ \\Phi_B = B A \\cos\\theta \\]', 'where \\(\\Phi_B\\) = magnetic flux (T·m², called webers, Wb); \\(A\\) = area of the loop (m²); \\(\\theta\\) = angle between \\(\\vec B\\) and the loop\'s <b>normal</b> (the line sticking straight out of its face).')}
<p>The flux is biggest when the field goes <b>straight through</b> the face (\\(\\theta = 0\\)) and <b>zero</b> when the loop is edge-on to the field (\\(\\theta = 90°\\)), because then no lines pass through it.</p>

<div class="sim" data-sim="flux">
  <canvas></canvas>
  <div class="sim-controls">
    <label>B <input type="range" data-k="B" min="0.1" max="1" step="0.05" value="0.5"> <span data-k="Bv"></span></label>
    <label>Loop tilt θ <input type="range" data-k="t" min="0" max="90" step="1" value="0"> <span data-k="tv"></span></label>
    <label>Loop side <input type="range" data-k="s" min="0.1" max="0.4" step="0.01" value="0.3"> <span data-k="sv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">You are looking along the field, which points into the screen (×). Tilting the square loop about its vertical axis makes it look narrower from here: fewer field lines pass through it, exactly by cos θ. The highlighted crosses are the field lines going through.</div>
</div>

<p>Three ways to change the flux: change \\(B\\), change the area \\(A\\), or change the angle \\(\\theta\\). The next lesson shows why that matters: <b>any</b> of them makes a current flow.</p>
${call('idea', 'The big idea', 'Flux counts the field passing <b>through</b> a loop: Φ = BA cos θ. It changes if B, A or the angle changes.')}
${call('mistake', 'Common mistake', 'Measuring θ from the plane of the loop instead of from its normal. A loop facing the field head-on has θ = 0 and maximum flux.')}
${check('A loop is turned from facing the field head-on until it is edge-on to the field. Its flux…', ['stays the same', 'goes from maximum to zero', 'goes from zero to maximum', 'doubles'], 1, 'cos 0° = 1 (maximum), cos 90° = 0 (no lines pass through).')}
`;
      const host = el.querySelector('[data-sim="flux"]'), q = q$(host), cv = host.querySelector('canvas');
      const st = stage(cv, 0.55, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const B = +q('B').value, th = (+q('t').value * Math.PI) / 180, side = +q('s').value;
        q('Bv').textContent = B.toFixed(2) + ' T'; q('tv').textContent = q('t').value + '°'; q('sv').textContent = side.toFixed(2) + ' m';
        const ppm = Math.min(w, h) * 1.9, half = (side * ppm) / 2, hw = half * Math.cos(th), cx = w / 2, cy = h / 2;
        const gap = clamp(36 - B * 22, 13, 32);
        for (let y = gap / 2; y < h; y += gap) for (let x = gap / 2; x < w; x += gap) {
          const inside = Math.abs(x - cx) < hw && Math.abs(y - cy) < half;
          ctx.strokeStyle = inside ? col('--accent') : rgba(col('--muted'), 0.4); ctx.lineWidth = inside ? 2 : 1.3;
          ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke();
        }
        ctx.fillStyle = rgba(col('--accent'), 0.1); ctx.fillRect(cx - hw, cy - half, 2 * hw, 2 * half);
        ctx.strokeStyle = col('--warn'); ctx.lineWidth = 5; ctx.strokeRect(cx - hw, cy - half, 2 * hw, 2 * half);
        ctx.strokeStyle = rgba(col('--warn'), 0.4); ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.strokeRect(cx - half, cy - half, 2 * half, 2 * half); ctx.setLineDash([]);
        const A = side * side, phi = B * A * Math.cos(th);
        q('ro').innerHTML = `<span>A = <b>${A.toFixed(3)} m²</b></span><span>cos θ = <b>${Math.cos(th).toFixed(2)}</b></span><span>Φ = BA cos θ = <b>${phi.toFixed(4)} Wb</b></span>`;
      });
      ['B', 't', 's'].forEach((k) => q(k).addEventListener('input', st.request));
      st.draw();
      return () => st.destroy();
    },
  });

  // =====================================================================
  // 6. Faraday's law and Lenz's law
  // =====================================================================
  LESSONS.push({
    unit: 3, order: 6, id: 'u3-induction', title: "Faraday's law and Lenz's law: changing flux makes current",
    render(el) {
      el.innerHTML = `
<p class="lead">A magnet sitting next to a loop of wire does nothing. Move it, and a current flows. The current flows only while the flux is <em>changing</em>, and it always flows the way that fights the change. Those two sentences are Faraday's law and Lenz's law.</p>

${eq('\\[ \\varepsilon = -N\\frac{\\Delta\\Phi_B}{\\Delta t} \\]', 'where \\(\\varepsilon\\) = induced emf (V); \\(N\\) = number of turns; \\(\\Delta\\Phi_B/\\Delta t\\) = rate of change of flux (Wb/s). The current is then \\(I = \\varepsilon/R\\).')}
<p><b>Faraday:</b> the faster the flux changes, the bigger the emf. A steady flux, however large, induces nothing.</p>
<p><b>Lenz</b> (the minus sign): the induced current makes its own magnetic field that <b>opposes the change</b> in flux. Push a north pole toward a loop and the loop turns its near face into a north pole to push back. Pull it away and the near face becomes a south pole to pull it back.</p>

<div class="sim" data-sim="ind">
  <canvas></canvas>
  <div class="sim-controls">
    <button class="btn small" data-k="flip">Flip the magnet</button>
    <button class="btn small primary" data-k="auto">Wave it automatically</button>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">Drag the magnet toward and away from the coil. The graph shows the flux through the coil (orange) and the induced emf (blue), which is the slope of the flux. Hold the magnet still: no emf, even right next to the coil.</div>
</div>

<h2>A recipe for Lenz's law</h2>
<ol>
<li>Which way does the external field point through the loop?</li>
<li>Is the flux increasing or decreasing?</li>
<li>Increasing: the induced field points <b>opposite</b> to the external field. Decreasing: <b>the same way</b>, to prop it up.</li>
<li>Use the right-hand grip rule to turn that induced field into a current direction.</li>
</ol>

${call('idea', 'The big idea', 'A <b>changing</b> magnetic flux induces an emf (Faraday), and the induced current <b>opposes the change</b> (Lenz). This is energy conservation: you have to do work against that push to make electricity.')}
${call('analogy', 'Analogy', 'The loop is stubborn about its flux. Whatever you do to it, it pushes back to keep things the way they were.')}
${call('mistake', 'Common mistakes', '<ul><li>"The induced field opposes the magnet\'s field." It opposes the <b>change</b>. When the flux is decreasing, the induced field points the same way as the magnet\'s.</li><li>Expecting a current from a strong but steady field.</li></ul>')}
${call('ap', 'On the AP exam', 'Questions show a magnet or loop moving and ask for the direction of the induced current, or show a graph of Φ against t and ask you to sketch ε (the negative slope).')}
${check('The north pole of a magnet is pushed toward a loop. Seen from the magnet\'s side, the induced current is…', ['clockwise', 'counterclockwise', 'zero', 'alternating'], 1, 'The loop makes its near face a north pole to repel the magnet. A field pointing toward you means counterclockwise current as you see it.')}
${check('A 0.20 m × 0.20 m loop is perpendicular to a 0.50 T field that drops to zero in 0.10 s. The average emf is…', ['0.020 V', '0.10 V', '0.20 V', '1.0 V'], 2, 'ΔΦ = (0.50)(0.040) = 0.020 Wb; ε = 0.020/0.10 = 0.20 V.')}
`;
      const host = el.querySelector('[data-sim="ind"]'), q = q$(host), cv = host.querySelector('canvas');
      const s = { x: 0.3, pole: 1, auto: false, t: 0, hist: [], last: 0.3 };
      const flux = (x) => s.pole / Math.pow(1 + Math.pow((0.62 - x - 0.07) / 0.12, 2), 1.5);
      const st = stage(cv, 0.62, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const top = h * 0.58, coilX = w * 0.62, my = top * 0.55;
        const mw = Math.min(150, w * 0.24), mh = 36, mx = s.x * w - mw;
        const near = s.pole > 0 ? 'N' : 'S', far = s.pole > 0 ? 'S' : 'N';
        ctx.fillStyle = far === 'N' ? col('--pos') : col('--neg'); roundRect(ctx, mx, my - mh / 2, mw / 2, mh, 5); ctx.fill();
        ctx.fillStyle = near === 'N' ? col('--pos') : col('--neg'); roundRect(ctx, mx + mw / 2, my - mh / 2, mw / 2, mh, 5); ctx.fill();
        text(ctx, far, mx + mw / 4, my, { color: '#fff', weight: 700, size: 16 }); text(ctx, near, mx + (3 * mw) / 4, my, { color: '#fff', weight: 700, size: 16 });
        const last = s.hist[s.hist.length - 1] || { phi: 0, emf: 0 };
        // coil, seen side-on
        ctx.strokeStyle = col('--warn'); ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(coilX, my, 14, top * 0.36, 0, 0, 7); ctx.stroke();
        const e = last.emf, thr = 0.02;
        if (Math.abs(e) > thr) {
          // induced field: opposite to the change. +x = to the right.
          const indRight = e > 0; // emf sign chosen so e>0 means flux (to the right) decreasing
          arrow(ctx, indRight ? coilX - 34 : coilX + 34, my, indRight ? coilX + 34 : coilX - 34, my, col('--accent'), 3, 10);
          const face = indRight ? 'S' : 'N';
          text(ctx, `near face: ${face}`, coilX, my - top * 0.36 - 14, { color: col('--accent'), weight: 700 });
          text(ctx, `seen from the magnet: ${indRight ? 'clockwise' : 'counterclockwise'}`, coilX, my + top * 0.36 + 16, { color: col('--accent'), weight: 600, size: 12 });
        } else text(ctx, 'no induced current', coilX, my + top * 0.36 + 16, { color: col('--muted'), weight: 600, size: 12 });
        // graph
        const box = { x: 46, y: top + 14, w: w - 60, h: h - top - 24 };
        const ax = axes(ctx, box, { xMax: 120, yMin: -1.2, yMax: 1.2, yLabel: 'flux (orange), emf (blue)', xLabel: 'time →' });
        const H = s.hist;
        plot(ctx, ax, (i) => (H[Math.round(i)] ? H[Math.round(i)].phi : 0), Math.max(1, H.length - 1), col('--warn'), 2, Math.max(1, H.length - 1));
        plot(ctx, ax, (i) => (H[Math.round(i)] ? clamp(H[Math.round(i)].emf, -1.2, 1.2) : 0), Math.max(1, H.length - 1), col('--accent'), 2, Math.max(1, H.length - 1));
        q('ro').innerHTML = `<span>Flux through coil <b>${(flux(s.x) * 100).toFixed(0)}%</b> of max</span><span>Flux is <b>${Math.abs(e) < thr ? 'steady' : (e > 0) === (s.pole > 0) ? 'decreasing' : 'increasing'}</b></span><span>Induced emf <b>${Math.abs(e) < thr ? 'zero' : (Math.abs(e) * 100).toFixed(0) + '% of scale'}</b></span>`;
      });
      drag(cv, (x, y) => (y < st.h * 0.58 && Math.abs(x - s.x * st.w) < 170 ? 1 : null), (_, x) => { s.auto = false; s.x = clamp((x + Math.min(150, st.w * 0.24) / 2) / st.w, 0.26, 0.55); });
      q('flip').addEventListener('click', () => { s.pole *= -1; s.hist = []; });
      q('auto').addEventListener('click', () => { s.auto = !s.auto; q('auto').textContent = s.auto ? 'Stop' : 'Wave it automatically'; });
      const stop = loop((dt) => {
        s.t += dt;
        if (s.auto) s.x = 0.405 + 0.145 * Math.sin(s.t * 1.6);
        const phi = flux(s.x), prev = flux(s.last);
        const emf = dt > 0 ? -((phi - prev) / dt) * 0.45 : 0;
        s.last = s.x;
        s.hist.push({ phi, emf }); if (s.hist.length > 121) s.hist.shift();
        st.draw();
      });
      st.draw();
      return () => { stop(); st.destroy(); };
    },
  });

  // =====================================================================
  // 7. Motional emf
  // =====================================================================
  LESSONS.push({
    unit: 3, order: 7, id: 'u3-motional', title: 'Motional emf: a rod sliding on rails',
    render(el) {
      el.innerHTML = `
<p class="lead">Slide a metal rod along two rails in a magnetic field and the rectangle of rail, rod and resistor changes area. Changing area means changing flux, so a current flows. You can also see it charge by charge: the electrons in the rod are moving through a field, so they feel qvB along the rod.</p>
${eq('\\[ \\varepsilon = BLv \\]', 'where \\(L\\) = length of the rod between the rails (m), \\(v\\) = its speed (m/s). From Faraday: \\(\\Delta\\Phi/\\Delta t = B\\,\\Delta A/\\Delta t = B L v\\).')}
<p>The induced current runs through the rod, which is a current in a field, so the rod feels \\(F = ILB\\). By Lenz's law that force <b>opposes the motion</b>. To keep the rod moving at constant speed you must push, and the power you supply, \\(Fv\\), is exactly the power the resistor turns into heat, \\(I^2R\\).</p>

<div class="sim" data-sim="rod">
  <canvas></canvas>
  <div class="sim-controls">
    <label>Speed <input type="range" data-k="v" min="0" max="6" step="0.5" value="4"> <span data-k="vv"></span></label>
    <label>B <input type="range" data-k="B" min="0.1" max="1" step="0.05" value="0.6"> <span data-k="Bv"></span></label>
    <label>R <input type="range" data-k="R" min="0.5" max="5" step="0.5" value="2"> <span data-k="Rv"></span></label>
  </div>
  <div class="sim-readout" data-k="ro"></div>
  <div class="sim-caption">The field points into the screen. The rod is 0.50 m long and turns round at each end. Watch the current reverse when the rod reverses: moving right, the area grows; moving left, it shrinks. The blue arrow on the rod is the magnetic force, always against the motion.</div>
</div>

${call('idea', 'The big idea', 'Motional emf ε = BLv comes from changing area. The induced force always <b>opposes the motion</b>, so the electrical energy comes from the work you do.')}
${call('ap', 'On the AP exam', 'A favourite multi-part free-response: find ε, I, the direction of the current (Lenz), the retarding force ILB, and show that Fv = I²R.')}
${check('A rod moves right on rails in a field into the page. The magnetic force on the rod points…', ['right', 'left', 'into the page', 'there is no force'], 1, 'Lenz\'s law: the force opposes the motion. You can check with F = IL × B: current up the rod, field into the page, force to the left.')}
`;
      const host = el.querySelector('[data-sim="rod"]'), q = q$(host), cv = host.querySelector('canvas');
      const s = { x: 0.45, dir: 1 };
      const st = stage(cv, 0.52, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const v = +q('v').value, B = +q('B').value, R = +q('R').value, L = 0.5;
        q('vv').textContent = v + ' m/s'; q('Bv').textContent = B.toFixed(2) + ' T'; q('Rv').textContent = R + ' Ω';
        fieldMarks(ctx, 0, 0, w, h, -1, 34, 0.3);
        const yT = h * 0.2, yB = h * 0.8, x0 = w * 0.1, x1 = w * 0.95, rx = x0 + (x1 - x0) * s.x;
        ctx.strokeStyle = col('--text'); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x0, yT); ctx.lineTo(x1, yT); ctx.moveTo(x0, yB); ctx.lineTo(x1, yB); ctx.stroke();
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, yT); ctx.lineTo(x0, h * 0.38);
        for (let i = 0; i < 6; i++) ctx.lineTo(x0 + (i % 2 ? -9 : 9), h * 0.38 + ((h * 0.24) / 6) * (i + 0.5));
        ctx.lineTo(x0, h * 0.62); ctx.lineTo(x0, yB); ctx.stroke();
        text(ctx, 'R', x0 - 20, h / 2, { weight: 700 });
        ctx.fillStyle = rgba(col('--warn'), 0.12); ctx.fillRect(x0, yT, rx - x0, yB - yT);
        ctx.fillStyle = col('--warn'); ctx.fillRect(rx - 5, yT - 8, 10, yB - yT + 16);
        const vel = v * s.dir, emf = B * L * Math.abs(vel), I = emf / R, F = I * L * B;
        if (v > 0) {
          arrow(ctx, rx, yT - 22, rx + s.dir * 50, yT - 22, col('--good'), 3, 10);
          text(ctx, 'v', rx + s.dir * 62, yT - 22, { color: col('--good'), weight: 700 });
          const up = s.dir > 0; // moving right: current up the rod (counterclockwise loop)
          arrow(ctx, rx + 18, up ? yB - 20 : yT + 20, rx + 18, up ? yT + 20 : yB - 20, col('--pos'), 2.5, 10);
          text(ctx, 'I', rx + 30, h / 2, { color: col('--pos'), weight: 700, align: 'left' });
          arrow(ctx, x0 + 26, up ? yT + 12 : yB - 12, x0 + 26, up ? yB - 12 : yT + 12, rgba(col('--pos'), 0.6), 2, 8);
          arrow(ctx, rx, h / 2, rx - s.dir * clamp(F * 120, 14, 80), h / 2, col('--accent'), 3.5, 11);
        }
        q('ro').innerHTML = `<span>ε = BLv = <b>${emf.toFixed(2)} V</b></span><span>I = ε/R = <b>${I.toFixed(2)} A</b>${v > 0 ? ` (${s.dir > 0 ? 'counterclockwise' : 'clockwise'})` : ''}</span><span>F = ILB = <b>${F.toFixed(3)} N</b>, against v</span><span>Fv = I²R = <b>${(F * v).toFixed(3)} W</b></span>`;
      });
      ['v', 'B', 'R'].forEach((k) => q(k).addEventListener('input', st.request));
      const stop = loop((dt) => {
        if (still()) { st.draw(); return; }
        s.x += s.dir * (+q('v').value) * dt * 0.06;
        if (s.x > 0.95) { s.x = 0.95; s.dir = -1; } if (s.x < 0.2) { s.x = 0.2; s.dir = 1; }
        st.draw();
      });
      st.draw();
      return () => { stop(); st.destroy(); };
    },
  });
})();
