// AP Physics 2 · Magnetism and electromagnetic induction — Test yourself. Question banks; the engine is learn-test-kit.js.
(function () {
  'use strict';
  const LESSONS = window.LESSONS || (window.LESSONS = []);
  const { num, svg, lbl, chg, line, arr, dot } = window.PRTest;
  const E = 1.6e-19, ME = 9.11e-31, MP = 1.67e-27, MU0 = 4 * Math.PI * 1e-7;

  // ---------- figure helpers for fields and currents perpendicular to the page ----------
  // × (into the page) or • (out of the page) marks on a grid inside a box.
  const xMark = (x, y, s = 4.5) => `<path d="M${x - s} ${y - s}L${x + s} ${y + s}M${x + s} ${y - s}L${x - s} ${y + s}" style="stroke:var(--muted);stroke-width:1.5;opacity:.6"/>`;
  const oMark = (x, y) => `<circle cx="${x}" cy="${y}" r="2.6" style="fill:var(--muted);opacity:.6"/>`;
  function grid(x0, y0, w, h, dir, gap = 30) {
    let s = '';
    for (let y = y0 + gap / 2; y < y0 + h; y += gap) for (let x = x0 + gap / 2; x < x0 + w; x += gap) s += dir < 0 ? xMark(x, y) : oMark(x, y);
    return s;
  }
  // A wire seen end-on: ⊙ current out of the page, ⊗ current into it.
  function wire(x, y, out, label) {
    const c = out ? 'var(--pos)' : 'var(--neg)', k = 6;
    return `<circle cx="${x}" cy="${y}" r="13" style="fill:var(--surface-2);stroke:${c};stroke-width:2.2"/>` +
      (out ? `<circle cx="${x}" cy="${y}" r="3.6" style="fill:${c}"/>` : `<path d="M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}" style="stroke:${c};stroke-width:2.2"/>`) +
      (label ? lbl(x, y + 32, label, { size: 12 }) : '');
  }
  const cap = (x, y, s) => lbl(x, y, s, { size: 12, w: 500, c: 'var(--muted)' });
  // A charge drawn as a circle with "?" (sign unknown).
  const unknown = (x, y, r = 12) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:var(--warn)"/>` + lbl(x, y + 5, '?', { c: '#fff', size: 15, w: 700 });
  // Bar magnet: S on the left, N on the right (or flipped).
  function magnet(x, y, w, h, nRight = true) {
    const L = nRight ? 'S' : 'N', R = nRight ? 'N' : 'S', col = (p) => (p === 'N' ? 'var(--pos)' : 'var(--neg)');
    return `<rect x="${x}" y="${y}" width="${w / 2}" height="${h}" rx="5" style="fill:${col(L)}"/><rect x="${x + w / 2}" y="${y}" width="${w / 2}" height="${h}" rx="5" style="fill:${col(R)}"/>` +
      lbl(x + w / 4, y + h / 2 + 6, L, { c: '#fff', size: 17, w: 700 }) + lbl(x + (3 * w) / 4, y + h / 2 + 6, R, { c: '#fff', size: 17, w: 700 });
  }

  // =====================================================================
  // No-calculator bank: conceptual and proportional reasoning (AP style)
  // =====================================================================
  const NOCALC = [
    // ---- Magnets ----
    { kind: 'Conceptual', topic: 'Magnets', lesson: 'u3-magnets',
      q: 'A bar magnet with its north pole on the left is cut in half across the middle. The two halves are then held with their freshly cut faces a few millimetres apart. The halves…',
      opts: ['attract, because the two cut faces are opposite poles', 'repel, because both cut faces are north poles', 'feel no force, because a cut face is not a pole', 'repel, because both cut faces are south poles'], ans: 0,
      why: 'There are no monopoles: each half is a complete magnet. The left half keeps N on its left, so its cut face is S; the right half keeps S on its right, so its cut face is N. Opposite poles attract.' },
    { kind: 'Conceptual', topic: 'Magnets', lesson: 'u3-magnets',
      fig: svg(340, 140, `${magnet(100, 82, 140, 32, true)}${dot(170, 36, 'P')}`),
      q: 'A small compass is placed at point P, directly above the middle of the bar magnet shown. Which way does the north end of the compass needle point?',
      opts: ['Left, toward the magnet\'s S end', 'Right, toward the magnet\'s N end', 'Straight up, away from the magnet', 'Straight down, toward the magnet'], ans: 0,
      why: 'Outside the magnet, field lines run from N around to S. Above the middle they run parallel to the magnet, from the N end toward the S end: to the left. The needle\'s north end lines up with the field.' },
    { kind: 'Conceptual', topic: 'Magnets', lesson: 'u3-magnets',
      q: 'An unmagnetized iron nail is attracted to the north pole of a bar magnet. The magnet is turned around so its south pole faces the nail. The nail is now…',
      opts: ['still attracted, because its domains realign with the new field', 'repelled, because it was magnetized with a north end facing the magnet', 'not affected, because iron only responds to north poles', 'attracted only if it touches the magnet'], ans: 0,
      why: 'The magnet\'s field makes the nail\'s aligned domains grow, so the nail becomes a temporary magnet with its opposite pole facing the magnet. Flip the magnet and the domains re-align the other way, so it is still attracted.' },
    { kind: 'Conceptual', topic: 'Magnets', lesson: 'u3-magnets',
      q: 'Strongly heating or repeatedly hammering a permanent magnet weakens it. Which explanation is best?',
      opts: ['The random jostling knocks the domains out of alignment, so their fields cancel more.', 'Heat drives the magnetic charge out of the metal.', 'The north and south poles are shaken apart into separate monopoles.', 'Hammering removes electrons, so there is less moving charge.'], ans: 0,
      why: 'A magnet is strong because its domains (regions of aligned atomic current loops) point the same way. Thermal motion and shocks scramble them, so the atomic fields cancel. Nothing leaves the metal and no monopoles appear.' },
    { kind: 'Conceptual', topic: 'Magnets', lesson: 'u3-magnets',
      q: 'The north end of a compass needle points roughly toward Earth\'s geographic North Pole. What does this show?',
      opts: ['Earth\'s magnetic south pole is near the geographic North Pole.', 'Earth\'s magnetic north pole is near the geographic North Pole.', 'Earth\'s field lines start at the geographic North Pole.', 'The compass is repelled by the geographic North Pole.'], ans: 0,
      why: 'Unlike poles attract, and field lines enter a south pole. The compass\'s north end is pulled toward a magnetic south pole, so that is what sits near geographic north.' },

    // ---- Force on a moving charge ----
    { kind: 'Conceptual', topic: 'Force on a charge', lesson: 'u3-force-charge',
      fig: svg(300, 170, `${grid(0, 0, 300, 140, -1)}${chg(90, 60, 1, '', 12)}${arr(104, 60, 180, 60, 'var(--good)')}${lbl(186, 65, 'v', { a: 'start' })}${cap(150, 160, '× B into the page')}`),
      q: 'A proton moves to the right through a uniform magnetic field directed into the page, as shown. What is the direction of the magnetic force on it at this instant?',
      opts: ['Toward the top of the page', 'Toward the bottom of the page', 'Into the page', 'Out of the page'], ans: 0,
      why: 'Right-hand rule for a positive charge: fingers along v (right), curl toward B (into the page), thumb points up the page. The force is perpendicular to both v and B, so it cannot be into or out of the page.' },
    { kind: 'Conceptual', topic: 'Force on a charge', lesson: 'u3-force-charge',
      fig: svg(300, 170, `${grid(0, 0, 300, 140, 1)}${chg(150, 105, -1, '', 12)}${arr(150, 91, 150, 25, 'var(--good)')}${lbl(160, 36, 'v', { a: 'start' })}${cap(150, 160, '• B out of the page')}`),
      q: 'An electron moves toward the top of the page through a uniform magnetic field directed out of the page. What is the direction of the magnetic force on it?',
      opts: ['To the left', 'To the right', 'Toward the top of the page', 'Into the page'], ans: 0,
      why: 'For a positive charge, v up and B out of the page give a force to the right. The electron is negative, so its force is reversed: to the left.' },
    { kind: 'Conceptual', topic: 'Force on a charge', lesson: 'u3-force-charge',
      q: 'A proton moves through a region of space at constant velocity. Gravity is negligible and there is no electric field. Which must be true about the magnetic field in the region?',
      opts: ['It is zero or parallel (or antiparallel) to the proton\'s velocity.', 'It must be zero, because any magnetic field would deflect the proton.', 'It is perpendicular to the proton\'s velocity.', 'It points opposite to the velocity, slowing the proton at a constant rate.'], ans: 0,
      why: 'F = |q|vB sin θ. With no other force, constant velocity means F = 0, so either B = 0 or sin θ = 0 (v along B). A magnetic field can never slow a charge, since its force is perpendicular to v.' },
    { kind: 'Conceptual', topic: 'Force on a charge', lesson: 'u3-force-charge',
      fig: svg(370, 170, `${line(40, 28, 320, 28, { w: 4, c: 'var(--pos)' })}${lbl(332, 34, '+', { size: 18, a: 'start' })}${line(40, 132, 320, 132, { w: 4, c: 'var(--neg)' })}${lbl(332, 138, '−', { size: 18, a: 'start' })}${grid(40, 35, 280, 90, -1)}${chg(18, 65, 1, '', 10)}${arr(30, 65, 76, 65, 'var(--good)')}${arr(350, 55, 350, 110, 'var(--accent)')}${lbl(356, 88, 'E', { a: 'start', c: 'var(--accent)' })}${cap(180, 160, '× B into the page between the plates')}`),
      q: 'A proton moving right at speed v = E/B passes straight through crossed electric and magnetic fields, as shown. Which of the following would ALSO pass straight through, undeflected?',
      opts: ['An electron moving right at the same speed', 'A proton moving right at twice the speed', 'An alpha particle moving right at half the speed', 'A proton entering from the right side, moving left at the same speed'], ans: 0,
      why: 'Undeflected means qE = qvB, so v = E/B, whatever the charge or mass. An electron at that speed has both forces reversed, so they still cancel. A proton moving left has its magnetic force flipped to point the same way as the electric force, so it is deflected.' },
    { kind: 'Proportional', topic: 'Force on a charge', lesson: 'u3-force-charge',
      q: 'A charge q moving at speed v perpendicular to a field B feels a magnetic force F. A charge 2q moving at speed v/2 at 30° to a field of strength 2B feels a force of…',
      opts: ['F', '2F', 'F/2', '4F'], ans: 0,
      why: 'F = |q|vB sin θ. The factors are 2 × ½ × 2 × sin 30° = 2 × ½ × 2 × ½ = 1, so the force is still F.' },
    { kind: 'Conceptual', topic: 'Force on a charge', lesson: 'u3-force-charge',
      q: 'A small, positively charged ball hangs at rest between the poles of a strong horseshoe magnet (N pole on the left, S on the right). The magnetic force on the ball is…',
      opts: ['zero, because the ball is not moving', 'to the right, along the field from N to S', 'to the left, toward the N pole', 'up or down, perpendicular to the field'], ans: 0,
      why: 'F = |q|vB sin θ: with v = 0 there is no magnetic force at all, however strong the field. Magnetic fields only push on moving charges.' },

    // ---- Circular motion ----
    { kind: 'Conceptual', topic: 'Circular motion', lesson: 'u3-circles',
      fig: svg(300, 180, `${grid(0, 0, 300, 150, -1)}<path d="M 40 120 L 120 120 A 60 60 0 0 0 180 60" style="fill:none;stroke:var(--accent);stroke-width:2.5"/>${arr(180, 70, 180, 40, 'var(--accent)')}${unknown(30, 120, 10)}${cap(150, 170, '× B into the page')}`),
      q: 'A particle enters a uniform magnetic field directed into the page and follows the path shown (it enters moving right, then bends toward the top of the page). What is the sign of its charge?',
      opts: ['Positive', 'Negative', 'It is neutral', 'It cannot be found without knowing its speed'], ans: 0,
      why: 'The particle bends up, so the force at the entry point is up. For v to the right and B into the page, the right-hand rule gives an upward force on a positive charge. Speed only sets how tightly it bends, not which way.' },
    { kind: 'Conceptual', topic: 'Circular motion', lesson: 'u3-circles',
      fig: svg(300, 170, `${grid(0, 0, 300, 140, 1)}${chg(90, 90, -1, '', 12)}${arr(104, 90, 180, 90, 'var(--good)')}${lbl(186, 95, 'v', { a: 'start' })}${cap(150, 160, '• B out of the page')}`),
      q: 'An electron is moving to the right in a uniform magnetic field directed out of the page. Describe its subsequent motion.',
      opts: ['It bends toward the top of the page, going around a counterclockwise circle.', 'It bends toward the bottom of the page, going around a clockwise circle.', 'It continues in a straight line but speeds up.', 'It spirals inward as the field removes kinetic energy.'], ans: 0,
      why: 'For a positive charge, v right and B out of the page give a force down; for the electron it is up. Moving right and bending up means the circle runs counterclockwise. The force does no work, so the speed and radius stay constant.' },
    { kind: 'Proportional', topic: 'Circular motion', lesson: 'u3-circles',
      q: 'A proton moving at speed v in a uniform field circles with radius r. An alpha particle (charge +2e, mass ≈ 4mₚ) moving at the same speed in the same field circles with radius…',
      opts: ['2r', 'r/2', '4r', 'r'], ans: 0,
      why: 'r = mv/(|q|B). The alpha has 4 times the mass and 2 times the charge: 4/2 = 2, so its radius is 2r.' },
    { kind: 'Proportional', topic: 'Circular motion', lesson: 'u3-circles',
      q: 'A proton and an alpha particle (charge +2e, mass ≈ 4mₚ) are each accelerated from rest through the same potential difference and then enter the same uniform magnetic field, perpendicular to it. If the proton\'s radius is r, the alpha particle\'s radius is…',
      opts: ['√2 r', '2r', 'r', 'r/√2'], ans: 0,
      why: 'First qΔV = ½mv², so v = √(2qΔV/m). Then r = mv/(qB) = √(2mΔV/q)/B, which goes as √(m/q). For the alpha, m/q is 4/2 = 2 times the proton\'s, so r becomes √2 r.' },
    { kind: 'Proportional', topic: 'Circular motion', lesson: 'u3-circles',
      q: 'A proton circles in a uniform magnetic field with radius r and period T. Both its speed and the field strength are doubled. The new radius and period are…',
      opts: ['r and T/2', '2r and T', 'r/2 and T/2', 'r and T'], ans: 0,
      why: 'r = mv/(|q|B): doubling both v and B leaves r unchanged. T = 2πm/(|q|B) does not depend on speed, so doubling B halves the period.' },
    { kind: 'Proportional', topic: 'Circular motion', lesson: 'u3-circles',
      q: 'A charged particle moves in a circle of radius r in a uniform magnetic field. Its kinetic energy is then made four times larger (same field). The new radius is…',
      opts: ['2r', '4r', '16r', 'r'], ans: 0,
      why: 'K = ½mv², so four times the kinetic energy means twice the speed. r = mv/(|q|B) ∝ v, so the radius doubles.' },
    { kind: 'Conceptual', topic: 'Circular motion', lesson: 'u3-circles',
      q: 'A proton moves in a circle in a uniform magnetic field. Which quantities stay constant during its motion?',
      opts: ['Its speed and kinetic energy, but not its velocity', 'Its velocity and kinetic energy', 'Its velocity only; its speed increases as it is pulled around', 'None of them, because the magnetic force does work on it'], ans: 0,
      why: 'The magnetic force is always perpendicular to the velocity, so it does zero work: speed and kinetic energy stay fixed. The direction changes continuously, so the velocity (a vector) does not stay constant.' },

    // ---- Wires ----
    { kind: 'Conceptual', topic: 'Field of a wire', lesson: 'u3-wires',
      fig: svg(300, 170, `${wire(140, 95, true, '')}${dot(140, 35, 'P')}${dot(220, 95, 'Q')}${cap(150, 160, 'Current out of the page (•)')}`),
      q: 'A long straight wire carries current out of the page. P is directly above the wire and Q is directly to its right. What are the directions of the wire\'s magnetic field at P and at Q?',
      opts: ['P: left; Q: toward the top of the page', 'P: right; Q: toward the bottom of the page', 'P: toward the top of the page; Q: right', 'P: left; Q: toward the bottom of the page'], ans: 0,
      why: 'Right-hand grip: thumb out of the page, fingers curl counterclockwise. Going counterclockwise, the field at the top of the circle points left and at the right side points up. The field circles the wire; it does not point away from it.' },
    { kind: 'Conceptual', topic: 'Field of a wire', lesson: 'u3-wires',
      fig: svg(340, 130, `${wire(70, 55, true, 'wire 1')}${wire(270, 55, false, 'wire 2')}${dot(170, 55, 'M')}${cap(120, 118, 'd')}${cap(220, 118, 'd')}`),
      q: 'Two long parallel wires carry equal currents: wire 1 out of the page, wire 2 into the page. M is midway between them. The net magnetic field at M…',
      opts: ['points toward the top of the page', 'points toward the bottom of the page', 'is zero, because the currents are equal', 'points to the right, from wire 1 to wire 2'], ans: 0,
      why: 'Wire 1 (out, counterclockwise field) makes an upward field on its right side, where M is. Wire 2 (in, clockwise field) makes an upward field on its left side, where M is. The fields add. They would cancel only for currents in the same direction.' },
    { kind: 'Conceptual', topic: 'Field of a wire', lesson: 'u3-wires',
      q: 'Two long parallel wires carry currents in the same direction: wire A carries 2I and wire B carries I. Along the line joining them, where is the net magnetic field zero?',
      opts: ['Between the wires, closer to wire B', 'Between the wires, closer to wire A', 'Outside the wires, beyond wire B', 'Nowhere, because the currents are not equal'], ans: 0,
      why: 'For parallel currents the two fields point opposite ways between the wires, so they can cancel there. B ∝ I/r, so the zero point must be closer to the smaller current: 2I/x = I/(d − x) gives x = 2d/3 from A, i.e. d/3 from B.' },
    { kind: 'Proportional', topic: 'Field of a wire', lesson: 'u3-wires',
      fig: svg(360, 130, `${dot(60, 55, 'P')}${wire(160, 55, true, 'I')}${wire(260, 55, true, '2I')}${cap(110, 115, 'd')}${cap(210, 115, 'd')}`),
      q: 'Wire 1 carries current I and wire 2 carries 2I, both out of the page. Point P is a distance d from wire 1 and 2d from wire 2, as shown. A current I produces a field of B₀ at distance d. The net field at P is…',
      opts: ['2B₀, toward the bottom of the page', '2B₀, toward the top of the page', 'zero', 'B₀/2, toward the bottom of the page'], ans: 0,
      why: 'Wire 1: B₀ at distance d. Wire 2: twice the current at twice the distance, so also B₀. Both currents are out of the page (counterclockwise fields), and P is to the left of both, where counterclockwise points down. They add: 2B₀ down.' },
    { kind: 'Proportional', topic: 'Field of a wire', lesson: 'u3-wires',
      q: 'The magnetic field a distance r from a long wire carrying current I is B₀. What is the field a distance 3r from a wire carrying 6I?',
      opts: ['2B₀', '6B₀', '2B₀/3', '18B₀'], ans: 0,
      why: 'B = μ₀I/(2πr) ∝ I/r. Six times the current at three times the distance: 6/3 = 2. (It is 1/r, not 1/r² as for a point charge.)' },
    { kind: 'Conceptual', topic: 'Force on a wire', lesson: 'u3-wires',
      fig: svg(300, 170, `${grid(0, 0, 300, 140, -1)}${line(150, 130, 150, 10, { w: 3 })}${arr(150, 95, 150, 50, 'var(--accent)')}${lbl(157, 66, 'I', { a: 'start', c: 'var(--accent)', size: 15 })}${cap(150, 160, '× B into the page')}`),
      q: 'A straight wire carrying current toward the top of the page sits in a uniform magnetic field directed into the page. What is the direction of the magnetic force on the wire?',
      opts: ['To the left', 'To the right', 'Toward the top of the page', 'Out of the page'], ans: 0,
      why: 'F = IL × B. Fingers along I (up), curl toward B (into the page): the thumb points left. The force is perpendicular to both the wire and the field.' },
    { kind: 'Conceptual', topic: 'Force on a wire', lesson: 'u3-wires',
      fig: svg(340, 190, `${line(20, 30, 320, 30, { w: 3 })}${arr(240, 30, 290, 30, 'var(--accent)')}${lbl(265, 22, 'I', { c: 'var(--accent)' })}<rect x="110" y="70" width="120" height="90" style="fill:none;stroke:var(--text);stroke-width:2"/>${arr(150, 70, 195, 70, 'var(--accent)')}${arr(230, 100, 230, 135, 'var(--accent)')}${arr(195, 160, 150, 160, 'var(--accent)')}${arr(110, 135, 110, 100, 'var(--accent)')}${cap(170, 120, 'clockwise current')}${cap(60, 22, 'long wire')}`),
      q: 'A long straight wire carries current to the right. A rectangular loop below it, in the same plane, carries a clockwise current. What is the net magnetic force on the loop?',
      opts: ['Toward the wire', 'Away from the wire', 'Zero, because the forces on opposite sides cancel', 'To the right, along the current'], ans: 0,
      why: 'The top side carries current parallel to the wire, so it is attracted; the bottom side carries current the opposite way, so it is repelled. The top side is closer, where the field is stronger, so the attraction wins. The forces on the two short sides cancel.' },
    { kind: 'Proportional', topic: 'Force on a wire', lesson: 'u3-wires',
      q: 'Two long parallel wires exert a force F on each other. One current is doubled, the other is tripled, and the separation is tripled. The new force is…',
      opts: ['2F', '6F', '2F/3', '18F'], ans: 0,
      why: 'The field of one wire at the other goes as I₁/d, and the force on the other is I₂LB, so F ∝ I₁I₂/d. 2 × 3 / 3 = 2.' },
    { kind: 'Conceptual', topic: 'Force on a wire', lesson: 'u3-wires',
      q: 'Parallel wires A (10 A) and B (2 A) are a distance d apart. The field that A produces at B is 5 times the field that B produces at A. Yet the forces on the two wires are equal in size. Why?',
      opts: ['F = ILB: the wire sitting in the bigger field carries the smaller current, by the same factor.', 'The forces are not really equal: the force on B is 5 times larger.', 'Magnetic forces do not depend on current, only on field.', 'The larger field at B is cancelled by B\'s own field.'], ans: 0,
      why: 'Force on B: (2 A)L × (field of 10 A). Force on A: (10 A)L × (field of 2 A). Both are proportional to 10 × 2, so they are equal, as Newton\'s third law requires. A wire\'s own field never pushes on itself.' },

    // ---- Flux ----
    { kind: 'Proportional', topic: 'Flux', lesson: 'u3-flux',
      q: 'A square loop in a uniform field has flux Φ through it. The side length of the square is doubled and the field strength is halved, with the orientation unchanged. The new flux is…',
      opts: ['2Φ', 'Φ', '4Φ', 'Φ/2'], ans: 0,
      why: 'Φ = BA cos θ. Doubling the side multiplies the area by 4; halving B divides by 2. 4/2 = 2.' },
    { kind: 'Proportional', topic: 'Flux', lesson: 'u3-flux',
      q: 'A flat loop of area A is in a uniform field B. The field lines make a 30° angle with the plane of the loop. The flux through the loop is…',
      opts: ['BA/2', '(√3/2)BA', 'BA', 'zero'], ans: 0,
      why: 'In Φ = BA cos θ, θ is measured from the loop\'s normal, not its plane. 30° from the plane is 60° from the normal, and cos 60° = ½.' },
    { kind: 'Proportional', topic: 'Faraday\'s law', lesson: 'u3-induction',
      fig: svg(360, 175, `${arr(40, 135, 40, 15)}${arr(40, 135, 330, 135)}${lbl(50, 22, 'Φ', { a: 'start' })}${lbl(326, 155, 't (s)', { a: 'end', size: 12 })}${[1, 2, 3, 4, 5].map((t) => line(40 + 50 * t, 132, 40 + 50 * t, 138, { w: 1.5 }) + lbl(40 + 50 * t, 152, t, { size: 11, w: 500 })).join('')}<polyline points="40,135 140,35 240,35 290,135" style="fill:none;stroke:var(--accent);stroke-width:3"/>${lbl(80, 78, 'A', { c: 'var(--warn)', size: 14 })}${lbl(190, 27, 'B', { c: 'var(--warn)', size: 14 })}${lbl(282, 78, 'C', { c: 'var(--warn)', size: 14 })}`),
      q: 'The graph shows the magnetic flux through a coil over time. Rank the magnitude of the induced emf during intervals A (0–2 s), B (2–4 s) and C (4–5 s).',
      opts: ['C > A > B', 'A > C > B', 'B > A > C', 'A = C > B'], ans: 0,
      why: 'Induced emf is the rate of change of flux: the steepness of the graph. C falls the same amount as A rose, in half the time, so it is twice as steep. B is flat (constant flux), so its emf is zero even though the flux is largest there.' },

    // ---- Induction ----
    { kind: 'Conceptual', topic: 'Lenz\'s law', lesson: 'u3-induction',
      fig: svg(340, 150, `${magnet(30, 55, 120, 32, true)}${arr(160, 71, 205, 71, 'var(--good)')}${lbl(182, 62, 'v', { size: 12 })}<ellipse cx="270" cy="71" rx="13" ry="46" style="fill:none;stroke:var(--text);stroke-width:3"/>${cap(270, 138, 'loop')}${cap(90, 112, 'magnet')}`),
      q: 'The north pole of a bar magnet is pushed toward a wire loop, as shown. Viewed from the magnet\'s side (from the left), the induced current in the loop is…',
      opts: ['counterclockwise', 'clockwise', 'zero, because the magnet does not touch the loop', 'clockwise, then counterclockwise as the magnet gets closer'], ans: 0,
      why: 'The flux to the right through the loop is increasing, so the induced current makes a field to the left, toward the viewer: the loop\'s face toward the magnet becomes a north pole, repelling it. A current making a field toward you circulates counterclockwise.' },
    { kind: 'Conceptual', topic: 'Lenz\'s law', lesson: 'u3-induction',
      fig: svg(300, 180, `${grid(0, 0, 300, 150, -1)}<rect x="90" y="30" width="120" height="90" style="fill:none;stroke:var(--text);stroke-width:3"/>${cap(150, 170, '× B into the page, increasing')}`),
      q: 'A wire loop lies in a uniform magnetic field directed into the page. The field strength is increasing. The induced current in the loop is…',
      opts: ['counterclockwise', 'clockwise', 'zero, because the loop is not moving', 'zero, because the field is uniform'], ans: 0,
      why: 'The flux into the page is growing, so the induced current makes a field out of the page inside the loop, to oppose the change. By the right-hand rule, a current making a field out of the page runs counterclockwise. A loop does not need to move: a changing B is enough.' },
    { kind: 'Conceptual', topic: 'Induction', lesson: 'u3-induction',
      fig: svg(400, 160, `<rect x="120" y="20" width="160" height="100" style="fill:var(--accent);opacity:.08"/>${grid(120, 20, 160, 100, -1, 25)}${[95, 175, 255].map((x, i) => `<rect x="${x}" y="45" width="50" height="50" style="fill:none;stroke:var(--text);stroke-width:2.5"/>` + lbl(x + 25, 145, i + 1, { size: 14 })).join('')}${arr(20, 70, 70, 70, 'var(--good)')}${lbl(45, 62, 'v', { size: 12 })}`),
      q: 'A square loop moves to the right at constant speed through a region of uniform magnetic field (shaded). At which positions is there an induced current in the loop?',
      opts: ['1 and 3 only', '2 only', '1, 2 and 3', '3 only'], ans: 0,
      why: 'Current is induced only while the flux through the loop changes. At 1 the flux is growing as more of the loop enters; at 3 it is shrinking as the loop leaves. At 2 the loop is entirely in a uniform field, so the flux is constant and there is no current.' },
    { kind: 'Proportional', topic: 'Faraday\'s law', lesson: 'u3-induction',
      q: 'A coil in a changing magnetic field has an induced emf ε. The coil is rewound with twice as many turns, each of half the area, and the field is made to change three times as fast. The new emf is…',
      opts: ['3ε', '6ε', '3ε/2', '12ε'], ans: 0,
      why: 'ε = N A (ΔB/Δt). The factors are 2 × ½ × 3 = 3.' },
    { kind: 'Proportional', topic: 'Faraday\'s law', lesson: 'u3-induction',
      q: 'The field through a loop drops steadily from B to zero in a time t, producing an emf ε. If instead the field were reversed steadily from B to −B in a time 2t, the emf would be…',
      opts: ['ε', '2ε', 'ε/2', '4ε'], ans: 0,
      why: 'Reversing the field changes the flux by 2BA, twice the change in the first case, but it takes twice as long. ε = ΔΦ/Δt is unchanged.' },
    { kind: 'Conceptual', topic: 'Lenz\'s law', lesson: 'u3-induction',
      q: 'A bar magnet is dropped, north pole first, straight down through a horizontal copper ring. Compared with free fall, its acceleration is…',
      opts: ['less than g both while approaching and while leaving the ring', 'less than g while approaching and greater than g while leaving', 'exactly g, because copper is not magnetic', 'greater than g while approaching and less than g while leaving'], ans: 0,
      why: 'Lenz\'s law: the induced current always opposes the change. Approaching, the ring repels the magnet; leaving, the ring attracts it back. Either way the magnetic force points up, so a < g. The energy goes into heating the ring.' },
    { kind: 'Conceptual', topic: 'Induction', lesson: 'u3-induction',
      q: 'Two coils sit side by side but are not connected. Coil 1 is connected to a battery and a switch; coil 2 is connected to a galvanometer. When does the galvanometer show a current?',
      opts: ['Only briefly, just after the switch is closed and again just after it is opened', 'Steadily, for as long as the switch is closed', 'Only while the switch is open', 'Never, because no wire connects the coils'], ans: 0,
      why: 'An emf is induced only while the flux through coil 2 changes. Closing or opening the switch changes coil 1\'s current and field; a steady current makes a steady flux and no emf. The two pulses are in opposite directions.' },

    // ---- Motional emf ----
    { kind: 'Conceptual', topic: 'Motional emf', lesson: 'u3-motional',
      fig: svg(380, 175, `${grid(45, 30, 315, 100, -1, 25)}${line(40, 30, 360, 30, { w: 3 })}${line(40, 130, 360, 130, { w: 3 })}<path d="M40 30 L40 50 L30 56 L50 66 L30 76 L50 86 L30 96 L50 106 L40 112 L40 130" style="fill:none;stroke:var(--text);stroke-width:2.5"/>${lbl(22, 84, 'R', { a: 'end' })}${line(220, 22, 220, 138, { w: 5, c: 'var(--warn)' })}${arr(228, 80, 292, 80, 'var(--good)')}${lbl(298, 85, 'v', { a: 'start' })}${cap(200, 163, '× B into the page')}`),
      q: 'A metal rod slides to the right along conducting rails in a uniform magnetic field directed into the page, as shown. Which describes the induced current in the rod and the magnetic force on the rod?',
      opts: ['Current toward the top of the page; force to the left', 'Current toward the bottom of the page; force to the left', 'Current toward the top of the page; force to the right', 'Current toward the bottom of the page; force to the right'], ans: 0,
      why: 'Positive charges in the rod move right with it; v right and B into the page push them up the rod (right-hand rule). Then F = IL × B with I up and B into the page points left, opposing the motion, as Lenz\'s law requires.' },
    { kind: 'Conceptual', topic: 'Motional emf', lesson: 'u3-motional',
      q: 'A metal rod on frictionless horizontal rails (connected by a resistor) in a uniform vertical magnetic field is given a quick push and released. What happens to the rod afterward?',
      opts: ['It slows down, losing speed more and more gradually, and approaches rest.', 'It keeps moving at constant speed, since there is no friction.', 'It slows at a constant rate and stops at a definite time.', 'It speeds up, because the induced current adds energy.'], ans: 0,
      why: 'The induced current makes a retarding force F = B²L²v/R, proportional to speed. As the rod slows, the force shrinks, so the slowing becomes more gradual. The kinetic energy becomes thermal energy in the resistor.' },
    { kind: 'Proportional', topic: 'Motional emf', lesson: 'u3-motional',
      q: 'A rod is pulled at constant speed along rails connected by a resistor, in a uniform field. The applied force must deliver power P. If the rod is pulled at twice the speed, the power needed is…',
      opts: ['4P', '2P', 'P', '8P'], ans: 0,
      why: 'ε = BLv doubles, so I = ε/R doubles and the retarding force ILB doubles. Power = Fv: twice the force at twice the speed is 4P. (Equivalently P = ε²/R.)' },
    { kind: 'Proportional', topic: 'Motional emf', lesson: 'u3-motional',
      q: 'A rod slides at speed v on rails a distance L apart, in a field B, with a resistor R; the magnetic force on the rod is F. The rails are moved to half the spacing (rod shortened to match) and the field is doubled, with v and R unchanged. The magnetic force on the rod is now…',
      opts: ['F', '2F', 'F/2', '4F'], ans: 0,
      why: 'ε = BLv: (2B)(L/2) leaves the emf and the current unchanged. F = ILB: the same I times (L/2)(2B) gives the same force.' },
  ];

  // =====================================================================
  // Calculation bank: randomized numbers, typed answers, worked solutions.
  // =====================================================================
  const S = (d) => Math.sin((d * Math.PI) / 180);
  const C = (d) => Math.cos((d * Math.PI) / 180);
  const CALC = [
    (r) => { const q = r.int(2, 9), v = r.int(2, 9) * 100, B = r.pick([0.2, 0.4, 0.5, 0.8, 1.2]), th = r.pick([30, 45, 60, 90]);
      const F = q * 1e-6 * v * B * S(th);
      return { topic: 'Force on a charge', lesson: 'u3-force-charge', q: `A +${q} μC charge moves at ${v} m/s at ${th}° to a uniform ${B} T magnetic field. What is the magnitude of the magnetic force on it?`, unit: 'N', ans: F,
        sol: `F = |q|vB sin θ = (${q}×10<sup>−6</sup>)(${v})(${B})(sin ${th}°) = <b>${num(F)} N</b>.` }; },
    (r) => { const v = r.int(2, 9) * 1e6, B = r.pick([0.01, 0.02, 0.05, 0.1]);
      const a = (E * v * B) / ME;
      return { topic: 'Force on a charge', lesson: 'u3-force-charge', q: `An electron moves at ${num(v)} m/s perpendicular to a ${B} T magnetic field. What is the magnitude of its acceleration? (m<sub>e</sub> = 9.11×10<sup>−31</sup> kg)`, unit: 'm/s²', ans: a,
        sol: `F = evB = (1.6×10<sup>−19</sup>)(${num(v)})(${B}) = ${num(E * v * B)} N, so a = F/m = <b>${num(a)} m/s²</b>, directed toward the centre of its circle.` }; },
    (r) => { const v = r.int(2, 9) * 1e5, B = r.pick([0.05, 0.1, 0.2, 0.25, 0.5]);
      const R = (MP * v) / (E * B);
      return { topic: 'Circular motion', lesson: 'u3-circles', q: `A proton moves at ${num(v)} m/s perpendicular to a uniform ${B} T magnetic field. What is the radius of its circular path, in cm? (m<sub>p</sub> = 1.67×10<sup>−27</sup> kg)`, unit: 'cm', ans: R * 100,
        sol: `|q|vB = mv²/r, so r = mv/(|q|B) = (1.67×10<sup>−27</sup>)(${num(v)})/[(1.6×10<sup>−19</sup>)(${B})] = ${num(R)} m = <b>${num(R * 100)} cm</b>.` }; },
    (r) => { const dV = r.pick([200, 500, 1000, 2000, 5000]), B = r.pick([0.1, 0.2, 0.25, 0.5]);
      const v = Math.sqrt((2 * E * dV) / MP), R = (MP * v) / (E * B);
      return { topic: 'Circular motion', lesson: 'u3-circles', q: `A proton is accelerated from rest through ${dV} V and then enters a uniform ${B} T magnetic field at right angles. What is the radius of its path, in cm? (m<sub>p</sub> = 1.67×10<sup>−27</sup> kg)`, unit: 'cm', ans: R * 100,
        sol: `Step 1, energy: ½mv² = qΔV, so v = √(2qΔV/m) = √(2 × 1.6×10<sup>−19</sup> × ${dV}/1.67×10<sup>−27</sup>) = ${num(v)} m/s.<br>Step 2, circle: r = mv/(qB) = (1.67×10<sup>−27</sup>)(${num(v)})/[(1.6×10<sup>−19</sup>)(${B})] = ${num(R)} m = <b>${num(R * 100)} cm</b>.` }; },
    (r) => { const B = r.pick([0.1, 0.2, 0.4, 0.5, 0.8, 1.0]);
      const T = (2 * Math.PI * MP) / (E * B);
      return { topic: 'Circular motion', lesson: 'u3-circles', q: `A proton circles in a uniform ${B} T magnetic field. How long does one lap take, in nanoseconds? (m<sub>p</sub> = 1.67×10<sup>−27</sup> kg)`, unit: 'ns', ans: T * 1e9,
        sol: `T = 2πr/v = 2πm/(|q|B) = 2π(1.67×10<sup>−27</sup>)/[(1.6×10<sup>−19</sup>)(${B})] = ${num(T)} s = <b>${num(T * 1e9)} ns</b>. The speed cancels out.` }; },
    (r) => { const R = r.pick([5, 8, 10, 12, 20]), B = r.pick([0.05, 0.1, 0.2, 0.3]), heavy = r() < 0.5;
      const m = heavy ? 4 * MP : MP, q = heavy ? 2 * E : E, v = (q * B * (R / 100)) / m;
      return { topic: 'Circular motion', lesson: 'u3-circles', q: `${heavy ? 'An alpha particle (charge +2e, mass 4m<sub>p</sub>)' : 'A proton'} moves in a circle of radius ${R} cm in a uniform ${B} T magnetic field. What is its speed? (m<sub>p</sub> = 1.67×10<sup>−27</sup> kg)`, unit: 'm/s', ans: v,
        sol: `r = mv/(|q|B), so v = |q|Br/m = (${heavy ? '2 × ' : ''}1.6×10<sup>−19</sup>)(${B})(${R / 100})/(${heavy ? '4 × ' : ''}1.67×10<sup>−27</sup>) = <b>${num(v)} m/s</b>.` }; },
    (r) => { const dV = r.pick([100, 200, 300, 500, 1000]), d = r.pick([2, 4, 5, 10]), B = r.pick([0.01, 0.02, 0.05, 0.1]);
      const Ef = dV / (d / 1000), v = Ef / B;
      return { topic: 'Force on a charge', lesson: 'u3-force-charge', q: `In a velocity selector, two parallel plates ${d} mm apart have a potential difference of ${dV} V, and a ${B} T magnetic field is perpendicular to both the electric field and the beam. At what speed do charged particles pass through undeflected?`, unit: 'm/s', ans: v,
        sol: `E = ΔV/d = ${dV}/(${d}×10<sup>−3</sup>) = ${num(Ef)} V/m. Undeflected when qE = qvB, so v = E/B = ${num(Ef)}/${B} = <b>${num(v)} m/s</b>, for any charge or mass.` }; },
    (r) => { const I = r.int(2, 30), d = r.pick([1, 2, 4, 5, 10, 20]);
      const B = (MU0 * I) / (2 * Math.PI * (d / 100));
      return { topic: 'Field of a wire', lesson: 'u3-wires', q: `A long straight wire carries ${I} A. What is the magnitude of its magnetic field ${d} cm from the wire, in microtesla (μT)?`, unit: 'μT', ans: B * 1e6,
        sol: `B = μ₀I/(2πr) = (4π×10<sup>−7</sup>)(${I})/(2π × ${d / 100}) = ${num(B)} T = <b>${num(B * 1e6)} μT</b>.` }; },
    (r) => { const I1 = r.int(2, 12), d = r.pick([10, 20, 30, 40]), a = r.pick([0.25, 0.5]) * d, same = r() < 0.5; let I2 = r.int(2, 12);
      const b = d - a; if (same && Math.abs(I1 / a - I2 / b) < 1e-9) I2++;
      const B1 = (MU0 * I1) / (2 * Math.PI * (a / 100)), B2 = (MU0 * I2) / (2 * Math.PI * (b / 100)), Bn = same ? Math.abs(B1 - B2) : B1 + B2;
      return { topic: 'Field of a wire', lesson: 'u3-wires', q: `Two long parallel wires ${d} cm apart carry ${I1} A and ${I2} A in ${same ? 'the same direction' : 'opposite directions'}. Point P lies between them, ${a} cm from the ${I1} A wire. What is the magnitude of the net magnetic field at P, in μT?`, unit: 'μT', ans: Bn * 1e6,
        sol: `B₁ = μ₀I₁/(2πr₁) = (2×10<sup>−7</sup>)(${I1})/${a / 100} = ${num(B1 * 1e6)} μT; B₂ = (2×10<sup>−7</sup>)(${I2})/${b / 100} = ${num(B2 * 1e6)} μT. Between the wires, ${same ? 'parallel currents make opposite fields, so subtract' : 'opposite currents make fields in the same direction, so add'}: B = <b>${num(Bn * 1e6)} μT</b>.` }; },
    (r) => { const I1 = r.int(2, 20), I2 = r.int(2, 20), d = r.pick([1, 2, 5, 10]), L = r.pick([0.5, 1, 2, 3]);
      const F = (MU0 * I1 * I2 * L) / (2 * Math.PI * (d / 100));
      return { topic: 'Force on a wire', lesson: 'u3-wires', q: `Two long parallel wires ${d} cm apart carry ${I1} A and ${I2} A. What is the magnitude of the magnetic force on a ${L} m length of either wire?`, unit: 'N', ans: F,
        sol: `Field of wire 1 at wire 2: B = μ₀I₁/(2πd) = ${num((MU0 * I1) / (2 * Math.PI * (d / 100)))} T. Force on wire 2: F = I₂LB = μ₀I₁I₂L/(2πd) = (2×10<sup>−7</sup>)(${I1})(${I2})(${L})/${d / 100} = <b>${num(F)} N</b>. The same force (third-law pair) acts on wire 1.` }; },
    (r) => { const I = r.int(2, 15), L = r.pick([10, 20, 25, 40, 50]), B = r.pick([0.05, 0.1, 0.2, 0.4, 0.6]), th = r.pick([30, 45, 60, 90]);
      const F = I * (L / 100) * B * S(th);
      return { topic: 'Force on a wire', lesson: 'u3-wires', q: `A ${L} cm length of wire carries ${I} A at ${th}° to a uniform ${B} T magnetic field. What is the magnitude of the magnetic force on it?`, unit: 'N', ans: F,
        sol: `F = ILB sin θ = (${I})(${L / 100})(${B})(sin ${th}°) = <b>${num(F)} N</b>.` }; },
    (r) => { const I = r.int(5, 50), d = r.pick([1, 2, 5]), v = r.int(1, 9) * 1e6;
      const B = (MU0 * I) / (2 * Math.PI * (d / 100)), F = E * v * B;
      return { topic: 'Force on a charge', lesson: 'u3-wires', q: `An electron moves at ${num(v)} m/s parallel to a long straight wire carrying ${I} A, at a distance of ${d} cm from it. What is the magnitude of the magnetic force on the electron?`, unit: 'N', ans: F,
        sol: `Step 1: B = μ₀I/(2πr) = (2×10<sup>−7</sup>)(${I})/${d / 100} = ${num(B)} T. The wire's field circles the wire, so it is perpendicular to the electron's velocity.<br>Step 2: F = evB = (1.6×10<sup>−19</sup>)(${num(v)})(${num(B)}) = <b>${num(F)} N</b>.` }; },
    (r) => { const R = r.pick([5, 8, 10, 12, 15]), B = r.pick([0.2, 0.3, 0.5, 0.8]), th = r.pick([0, 30, 45, 60]);
      const A = Math.PI * Math.pow(R / 100, 2), Phi = B * A * C(th);
      return { topic: 'Flux', lesson: 'u3-flux', q: `A circular loop of radius ${R} cm sits in a uniform ${B} T magnetic field. The field makes an angle of ${th}° with the loop's normal (the line perpendicular to its face). What is the magnetic flux through the loop, in milliwebers (mWb)?`, unit: 'mWb', ans: Phi * 1000,
        sol: `A = πr² = π(${R / 100})² = ${num(A)} m². Φ = BA cos θ = (${B})(${num(A)})(cos ${th}°) = ${num(Phi)} Wb = <b>${num(Phi * 1000)} mWb</b>.` }; },
    (r) => { const N = r.pick([10, 20, 50, 100, 200]), s = r.pick([5, 10, 20]), B1 = r.pick([0.1, 0.2, 0.3]), B2 = B1 + r.pick([0.2, 0.4, 0.5]), t = r.pick([0.1, 0.2, 0.5]);
      const A = Math.pow(s / 100, 2), emf = (N * A * (B2 - B1)) / t;
      return { topic: 'Faraday\'s law', lesson: 'u3-induction', q: `A square coil of ${N} turns, ${s} cm on a side, is perpendicular to a magnetic field that rises steadily from ${B1} T to ${num(B2)} T in ${t} s. What is the magnitude of the induced emf?`, unit: 'V', ans: emf,
        sol: `A = (${s / 100})² = ${num(A)} m², ΔB = ${num(B2 - B1)} T. |ε| = N A ΔB/Δt = (${N})(${num(A)})(${num(B2 - B1)})/${t} = <b>${num(emf)} V</b>.` }; },
    (r) => { const N = r.pick([20, 50, 100]), R = r.pick([2, 4, 5, 10]), A = r.pick([0.01, 0.02, 0.04]), B = r.pick([0.2, 0.4, 0.5, 0.6]), t = r.pick([0.05, 0.1, 0.2]);
      const emf = (N * A * 2 * B) / t, I = emf / R;
      return { topic: 'Faraday\'s law', lesson: 'u3-induction', q: `A ${N}-turn coil of area ${A} m² and total resistance ${R} Ω sits face-on to a ${B} T magnetic field. The field is reversed steadily (to ${B} T in the opposite direction) in ${t} s. What is the induced current, in amperes?`, unit: 'A', ans: I,
        sol: `Reversing the field changes the flux through each turn by ΔΦ = 2BA = 2(${B})(${A}) = ${num(2 * B * A)} Wb. |ε| = NΔΦ/Δt = (${N})(${num(2 * B * A)})/${t} = ${num(emf)} V. I = ε/R = ${num(emf)}/${R} = <b>${num(I)} A</b>.` }; },
    (r) => { const N = r.pick([10, 25, 50, 100]), A = r.pick([0.01, 0.02, 0.05]), B = r.pick([0.1, 0.2, 0.4, 0.5]), t = r.pick([0.02, 0.05, 0.1, 0.25]);
      const emf = (N * B * A) / t;
      return { topic: 'Faraday\'s law', lesson: 'u3-induction', q: `A ${N}-turn coil of area ${A} m² starts face-on to a uniform ${B} T field and is rotated a quarter turn, until its plane is parallel to the field, in ${t} s. What is the average induced emf?`, unit: 'V', ans: emf,
        sol: `Face-on: Φ = BA = ${num(B * A)} Wb per turn. Edge-on (normal at 90°): Φ = 0. |ε| = NΔΦ/Δt = (${N})(${num(B * A)})/${t} = <b>${num(emf)} V</b>.` }; },
    (r) => { const B = r.pick([0.2, 0.4, 0.5, 0.8, 1.2]), L = r.pick([10, 20, 25, 40, 50]), v = r.int(2, 12);
      const emf = B * (L / 100) * v;
      return { topic: 'Motional emf', lesson: 'u3-motional', q: `A ${L} cm metal rod moves at ${v} m/s perpendicular to itself and to a uniform ${B} T magnetic field. What emf is induced between its ends?`, unit: 'V', ans: emf,
        sol: `ε = BLv = (${B})(${L / 100})(${v}) = <b>${num(emf)} V</b>.` }; },
    (r) => { const B = r.pick([0.2, 0.4, 0.5, 0.8]), L = r.pick([20, 25, 40, 50]), v = r.int(2, 10), R = r.pick([0.5, 1, 2, 4]);
      const emf = B * (L / 100) * v, I = emf / R, F = I * (L / 100) * B, P = F * v;
      return { topic: 'Motional emf', lesson: 'u3-motional', q: `A ${L} cm rod slides at a constant ${v} m/s along frictionless rails connected by a ${R} Ω resistor, in a uniform ${B} T field perpendicular to the rails. How much power must the pulling force supply to keep the speed constant, in watts?`, unit: 'W', ans: P,
        sol: `ε = BLv = (${B})(${L / 100})(${v}) = ${num(emf)} V. I = ε/R = ${num(I)} A. Retarding force F = ILB = (${num(I)})(${L / 100})(${B}) = ${num(F)} N. Constant speed means F<sub>pull</sub> = F, so P = Fv = (${num(F)})(${v}) = <b>${num(P)} W</b>. Check: ε²/R = ${num((emf * emf) / R)} W, all dissipated in the resistor.` }; },
    (r) => { const B = r.pick([0.25, 0.5, 0.8, 1.0]), L = r.pick([20, 40, 50]), R = r.pick([2, 5, 10]), I = r.pick([0.1, 0.2, 0.5]);
      const v = (I * R) / (B * (L / 100));
      return { topic: 'Motional emf', lesson: 'u3-motional', q: `A rod ${L} cm long slides along rails connected by a ${R} Ω resistor, in a uniform ${B} T field perpendicular to the rails. How fast must it move for the current to be ${I} A?`, unit: 'm/s', ans: v,
        sol: `I = ε/R = BLv/R, so v = IR/(BL) = (${I})(${R})/[(${B})(${L / 100})] = <b>${num(v)} m/s</b>.` }; },
  ];

  LESSONS.push(PRTest.lesson({
    unit: 3, order: 99, id: 'u3-test', title: 'Test yourself: magnetism and induction', store: 'u3test',
    scope: 'everything from magnets and the force on moving charges to Faraday\'s law and motional emf',
    help: 'Use μ₀ = 4π×10<sup>−7</sup> T·m/A, e = 1.6×10<sup>−19</sup> C, m<sub>p</sub> = 1.67×10<sup>−27</sup> kg, m<sub>e</sub> = 9.11×10<sup>−31</sup> kg.',
    NOCALC, CALC,
  }));
  window.PR_U3_TEST = { NOCALC, CALC };
})();
