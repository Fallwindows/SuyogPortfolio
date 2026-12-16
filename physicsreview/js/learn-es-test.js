// AP Physics 2 · Electrostatics — 1.16 Test yourself.
// An AP-style end-of-unit test with two modes: "No calculator" (conceptual and proportional
// reasoning, multiple choice) and "Calculation" (randomized numbers, typed numeric answers with
// worked solutions). Pushes one lesson object onto window.LESSONS; best scores live in localStorage.
(function () {
  'use strict';
  const LESSONS = window.LESSONS || (window.LESSONS = []);
  const K = 9.0e9, E = 1.6e-19, EPS0 = 8.85e-12, ME = 9.11e-31, MP = 1.67e-27;
  const STORE = () => PR.key('u1test');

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

  // =====================================================================
  // No-calculator bank: conceptual and proportional reasoning (AP style)
  // kind: 'Conceptual' | 'Proportional'; topic: short name; lesson: id for "review this" links
  // =====================================================================
  const NOCALC = [
    { kind: 'Conceptual', topic: 'Charge', lesson: 'u1-charge',
      q: 'A neutral glass rod is rubbed with silk and becomes positively charged. Which best describes what happened?',
      opts: ['Electrons moved from the rod to the silk.', 'Protons moved from the silk to the rod.', 'Positive charge was created in the rod by friction.', 'Electrons moved from the silk to the rod.'], ans: 0,
      why: 'Only electrons move in ordinary charging; protons are locked in nuclei. The rod is positive because it lost electrons, and the silk gained exactly that many, so total charge is conserved.' },
    { kind: 'Conceptual', topic: 'Charge', lesson: 'u1-charge',
      q: 'Which of the following could NOT be the net charge on an object?',
      opts: ['2.4 × 10⁻¹⁹ C', '3.2 × 10⁻¹⁹ C', '−4.8 × 10⁻¹⁹ C', '1.6 × 10⁻¹⁸ C'], ans: 0,
      why: 'Charge is quantized: every net charge is a whole number times e = 1.6 × 10⁻¹⁹ C. 2.4 × 10⁻¹⁹ C is 1.5e, which is impossible. The others are 2e, −3e and 10e.' },
    { kind: 'Conceptual', topic: 'Charging', lesson: 'u1-charging',
      fig: svg(340, 120, `<rect x="40" y="44" width="110" height="30" rx="6" style="fill:var(--muted);opacity:.35"/>${lbl(95, 64, 'neutral', { size: 12 })}${lbl(95, 100, 'small neutral object', { size: 12, w: 500 })}<rect x="200" y="40" width="120" height="38" rx="8" style="fill:var(--neg);opacity:.85"/>${lbl(260, 64, '− − − − −', { c: '#fff', size: 15, w: 700 })}${lbl(260, 100, 'negatively charged rod', { size: 12, w: 500 })}`),
      q: 'A negatively charged rod is brought near (not touching) a small, neutral piece of paper. What happens?',
      opts: ['The paper is attracted, because it becomes polarized.', 'Nothing, because the paper has no net charge.', 'The paper is repelled, because it gains electrons from the rod.', 'The paper is attracted, because it becomes positively charged.'], ans: 0,
      why: 'The rod pushes the paper\'s electrons slightly away, so the near side is a little positive and the far side a little negative. The near side is closer, so attraction beats repulsion. The paper stays neutral overall.' },
    { kind: 'Conceptual', topic: 'Charging', lesson: 'u1-charging',
      q: 'A negatively charged rod is held near a neutral metal sphere. The sphere is briefly grounded, then the ground wire is removed, and then the rod is taken away. The sphere ends up…',
      opts: ['positive', 'negative', 'neutral', 'positive on the near side and negative on the far side, neutral overall'], ans: 0,
      why: 'Charging by induction gives the opposite sign. The rod pushes electrons down the ground wire. With the wire removed, they cannot come back, so the sphere is left short of electrons: positive.' },
    { kind: 'Conceptual', topic: 'Conductors', lesson: 'u1-conductors-eq',
      q: 'Extra negative charge is placed on a solid metal sphere. After equilibrium is reached, where is the excess charge and what is the field inside?',
      opts: ['On the outer surface; E = 0 inside', 'Spread evenly through the volume; E = 0 inside', 'On the outer surface; E points inward inside', 'At the center; E points outward inside'], ans: 0,
      why: 'In a conductor at equilibrium the charges have stopped moving, so the field inside must be zero. The excess charges push each other as far apart as possible: onto the outer surface.' },
    { kind: 'Conceptual', topic: 'Conductors', lesson: 'u1-conductors',
      q: 'Two identical metal spheres carry charges +6 nC and −2 nC. They are touched together and then separated. What is the charge on each?',
      opts: ['+2 nC each', '+4 nC each', '+3 nC and −1 nC', '+8 nC each'], ans: 0,
      why: 'Total charge is conserved: +6 + (−2) = +4 nC. Identical conductors share it equally: +2 nC each.' },
    { kind: 'Proportional', topic: 'Coulomb\'s law', lesson: 'u1-coulomb',
      q: 'Two point charges exert a force F on each other. The distance between them is tripled. The new force is…',
      opts: ['F/9', 'F/3', '3F', 'F/6'], ans: 0,
      why: 'Coulomb\'s law is inverse square: F ∝ 1/r². Tripling r divides F by 3² = 9.' },
    { kind: 'Proportional', topic: 'Coulomb\'s law', lesson: 'u1-coulomb',
      q: 'Two point charges exert a force F on each other. One charge is doubled, the other is tripled, and the separation is doubled. The new force is…',
      opts: ['3F/2', '6F', '3F', '3F/4'], ans: 0,
      why: 'F ∝ q₁q₂/r². The charges multiply F by 2 × 3 = 6; doubling r divides by 4. 6/4 = 3/2.' },
    { kind: 'Conceptual', topic: 'Coulomb\'s law', lesson: 'u1-coulomb',
      fig: svg(340, 90, `${chg(90, 42, 1, '+4q', 22)}${chg(250, 42, 1, '+q', 13)}`),
      q: 'Sphere A has charge +4q and sphere B has charge +q. How does the force of A on B compare with the force of B on A?',
      opts: ['Equal in size and opposite in direction', 'The force on B is 4 times larger', 'The force on A is 4 times larger', 'Equal in size and in the same direction'], ans: 0,
      why: 'Newton\'s third law: the forces form an interaction pair, always equal and opposite, whatever the charges. Both depend on the product q₁q₂.' },
    { kind: 'Conceptual', topic: 'Superposition', lesson: 'u1-superposition',
      fig: svg(360, 120, `${chg(60, 60, 1, '+Q')}${chg(300, 60, 1, '+Q')}${dot(180, 60, 'P')}${lbl(120, 100, 'd', { w: 500 })}${lbl(240, 100, 'd', { w: 500 })}`),
      q: 'Two equal positive charges are placed as shown. At point P, exactly halfway between them, the electric field is…',
      opts: ['zero, and the potential is not zero', 'zero, and the potential is zero', 'not zero, and the potential is zero', 'not zero, and the potential is not zero'], ans: 0,
      why: 'The two fields are equal in size and opposite in direction, so they cancel: E = 0. Potentials are scalars and both are positive, so they add: V = 2kQ/d, not zero.' },
    { kind: 'Conceptual', topic: 'Superposition', lesson: 'u1-superposition',
      fig: svg(360, 120, `${chg(60, 60, 1, '+Q')}${chg(300, 60, -1, '−Q')}${dot(180, 60, 'P')}`),
      q: 'Charges +Q and −Q are placed as shown. At the midpoint P, which is true?',
      opts: ['E points right and V = 0', 'E = 0 and V = 0', 'E points left and V = 0', 'E points right and V > 0'], ans: 0,
      why: 'The + charge pushes a positive test charge right; the − charge pulls it right too, so the fields add and point right. The potentials kQ/d and −kQ/d cancel: V = 0.' },
    { kind: 'Conceptual', topic: 'Superposition', lesson: 'u1-superposition',
      fig: svg(360, 120, `${chg(80, 60, 1, '+Q')}${chg(200, 60, 1, '+4Q')}${lbl(140, 100, 'd', { w: 500 })}`),
      q: 'Charges +Q and +4Q are a distance d apart. Where on the line through them is the electric field zero?',
      opts: ['Between them, d/3 from +Q', 'Between them, d/3 from +4Q', 'Between them, at the midpoint', 'To the left of +Q'], ans: 0,
      why: 'For like charges the fields point opposite ways between them, so the zero is between, nearer the smaller charge. kQ/x² = k(4Q)/(d − x)² gives d − x = 2x, so x = d/3 from +Q.' },
    { kind: 'Conceptual', topic: 'Electric field', lesson: 'u1-field',
      q: 'An electron is placed at a point where the electric field points east. The force on the electron points…',
      opts: ['west', 'east', 'north', 'there is no force, because the field is defined for positive charges only'], ans: 0,
      why: 'F = qE. The field direction is the force direction on a positive charge; a negative charge feels a force opposite to E.' },
    { kind: 'Proportional', topic: 'Electric field', lesson: 'u1-field',
      q: 'At a distance r from a point charge Q the field has magnitude E. What is the field at distance r/2 from a charge 2Q?',
      opts: ['8E', '4E', '2E', 'E'], ans: 0,
      why: 'E = kQ/r². Doubling Q doubles E; halving r multiplies E by 4. 2 × 4 = 8.' },
    { kind: 'Proportional', topic: 'Electric field', lesson: 'u1-field',
      q: 'A small test charge q at point P feels force F. It is replaced by a test charge 3q at the same point. What happens to the force and to the field at P?',
      opts: ['The force triples; the field is unchanged.', 'Both triple.', 'The force is unchanged; the field triples.', 'Both are unchanged.'], ans: 0,
      why: 'The field at P is made by the other charges, not by the test charge: E = F/q stays the same. The force F = qE scales with the test charge.' },
    { kind: 'Conceptual', topic: 'Field lines', lesson: 'u1-field-lines',
      fig: svg(360, 150, `${[-50, -25, 0, 25, 50].map((dy) => `<path d="M 50 ${75 + dy * 0.3} Q 180 ${75 + dy * 2.2} 310 ${75 + dy * 0.3}" style="fill:none;stroke:var(--muted);stroke-width:1.5"/>`).join('')}${chg(40, 75, 1, '')}${chg(320, 75, -1, '')}${dot(180, 75, 'A')}${dot(180, 136, 'B')}`),
      q: 'The diagram shows field lines between two charges. How does the field at A compare with the field at B?',
      opts: ['Stronger at A, because the lines are closer together there', 'Stronger at B, because it is farther from the lines', 'The same, because both points are halfway between the charges', 'Zero at both points'], ans: 0,
      why: 'The density of field lines shows the field strength. The lines are crowded near A and spread out near B.' },
    { kind: 'Conceptual', topic: 'Uniform field', lesson: 'u1-uniform-field',
      fig: svg(340, 150, `${line(40, 25, 300, 25, { w: 4, c: 'var(--pos)' })}${lbl(320, 30, '+', { size: 18 })}${line(40, 125, 300, 125, { w: 4, c: 'var(--neg)' })}${lbl(320, 130, '−', { size: 18 })}${arr(20, 75, 70, 75, 'var(--accent)')}${lbl(45, 66, 'v₀', { size: 12 })}`),
      q: 'An electron enters the space between charged parallel plates moving horizontally, as shown. Ignoring gravity, its path between the plates is…',
      opts: ['a parabola curving toward the top (+) plate', 'a parabola curving toward the bottom (−) plate', 'a straight line', 'a circular arc toward the + plate'], ans: 0,
      why: 'The field points from + to −, i.e. downward. The electron feels a constant force opposite E: upward. Constant force perpendicular to v₀ gives projectile-like (parabolic) motion.' },
    { kind: 'Proportional', topic: 'Uniform field', lesson: 'u1-uniform-field',
      q: 'A proton and an electron are released from rest in the same uniform field. Compared with the electron, the proton has…',
      opts: ['the same size force and a much smaller acceleration', 'a much larger force and the same acceleration', 'the same size force and the same acceleration', 'a smaller force and a smaller acceleration'], ans: 0,
      why: 'Both have charge of size e, so |F| = eE is the same (opposite directions). The proton is about 1800 times more massive, so a = F/m is about 1800 times smaller.' },
    { kind: 'Conceptual', topic: 'Potential energy', lesson: 'u1-potential-energy',
      q: 'Two positive charges are held close together and then released. As they fly apart, the electric potential energy of the system…',
      opts: ['decreases while their kinetic energy increases', 'increases while their kinetic energy increases', 'decreases while their kinetic energy decreases', 'stays constant'], ans: 0,
      why: 'Like charges have U = kq₁q₂/r > 0, which shrinks as r grows. Energy is conserved, so the lost potential energy becomes kinetic energy.' },
    { kind: 'Proportional', topic: 'Potential energy', lesson: 'u1-potential-energy',
      q: 'Two charges separated by r have electric potential energy U. The separation is changed to 4r. The potential energy becomes…',
      opts: ['U/4', 'U/16', '4U', 'U/2'], ans: 0,
      why: 'U = kq₁q₂/r goes as 1/r, not 1/r². Four times the distance gives a quarter of the energy. (The force would be 1/16.)' },
    { kind: 'Conceptual', topic: 'Potential energy', lesson: 'u1-potential-energy',
      q: 'A proton and an electron are held a small distance apart. How much work must an external agent do to pull them farther apart (slowly)?',
      opts: ['Positive work, because the system\'s potential energy increases toward zero', 'Negative work, because the potential energy decreases', 'Zero work, because the forces are internal', 'Positive work, because the potential energy becomes more negative'], ans: 0,
      why: 'For opposite charges U = kq₁q₂/r is negative and rises toward 0 as r grows. Raising U takes positive external work, like lifting a ball out of a well.' },
    { kind: 'Conceptual', topic: 'Potential', lesson: 'u1-potential',
      q: 'A positive charge and a negative charge are released from rest in an electric field. Which way does each move in terms of potential?',
      opts: ['Positive toward lower V; negative toward higher V', 'Both toward lower V', 'Both toward higher V', 'Positive toward higher V; negative toward lower V'], ans: 0,
      why: 'Released charges lose potential energy, U = qV. For q > 0 that means moving to lower V; for q < 0, U decreases when V increases.' },
    { kind: 'Proportional', topic: 'Potential', lesson: 'u1-potential',
      q: 'The potential at distance r from a point charge is V. What is the potential at distance 3r?',
      opts: ['V/3', 'V/9', '3V', 'V'], ans: 0,
      why: 'V = kQ/r goes as 1/r. Three times the distance gives one third of the potential.' },
    { kind: 'Conceptual', topic: 'Potential', lesson: 'u1-potential',
      fig: svg(360, 160, `${chg(70, 80, 1, '+2Q')}${chg(290, 80, -1, '−Q')}${dot(180, 80, 'X')}${dot(70, 22, 'W')}${dot(290, 22, 'Y')}`),
      q: 'Rank the electric potential at points W, X and Y (W is just above +2Q, Y is just above −Q, X is the midpoint).',
      opts: ['V_W > V_X > V_Y', 'V_Y > V_X > V_W', 'V_X > V_W > V_Y', 'V_W = V_Y > V_X'], ans: 0,
      why: 'Potential is high near positive charge and low near negative charge. W is right next to +2Q (large positive V), Y is right next to −Q (negative V), and X is in between with V = k(2Q − Q)/d > 0 but smaller than at W.' },
    { kind: 'Proportional', topic: 'Potential difference', lesson: 'u1-potential-difference',
      q: 'A proton accelerated from rest through a potential difference ΔV reaches speed v. What speed does it reach through 4ΔV?',
      opts: ['2v', '4v', '16v', '√2 v'], ans: 0,
      why: '½mv² = qΔV, so v ∝ √ΔV. Four times ΔV gives √4 = 2 times the speed.' },
    { kind: 'Proportional', topic: 'Potential difference', lesson: 'u1-potential-difference',
      q: 'An alpha particle (charge +2e, mass ≈ 4mₚ) and a proton are each accelerated from rest through the same potential difference. Compared with the proton, the alpha particle gains…',
      opts: ['twice the kinetic energy and a smaller speed', 'the same kinetic energy and a smaller speed', 'twice the kinetic energy and the same speed', 'half the kinetic energy and a smaller speed'], ans: 0,
      why: 'ΔK = qΔV, so double the charge means double the kinetic energy. v = √(2qΔV/m): the charge doubles but the mass quadruples, so v is 1/√2 of the proton\'s.' },
    { kind: 'Conceptual', topic: 'Equipotentials', lesson: 'u1-equipotentials',
      fig: svg(360, 150, `${[60, 120, 180, 240, 300].map((x, i) => line(x, 20, x, 130, { c: 'var(--accent)', dash: true }) + lbl(x, 145, `${50 - 10 * i} V`, { size: 12, w: 500 })).join('')}${dot(90, 60, 'A')}${dot(90, 110, 'B')}${dot(270, 60, 'C')}`),
      q: 'Dashed lines are equipotentials. Which statement is correct?',
      opts: ['The field points to the right, and no work is needed to move a charge from A to B.', 'The field points to the left, and no work is needed to move a charge from A to B.', 'The field points up, along the equipotentials.', 'The field is strongest at C because C has the lowest potential.'], ans: 0,
      why: 'Field lines are perpendicular to equipotentials and point toward lower V: here, to the right. A and B are on the same equipotential, so ΔU = qΔV = 0. Even spacing means the field is uniform, so it is the same size at C.' },
    { kind: 'Proportional', topic: 'Equipotentials', lesson: 'u1-equipotentials',
      q: 'Equipotential lines that differ by 10 V are 2 cm apart in region 1 and 1 cm apart in region 2. How does the field in region 2 compare with region 1?',
      opts: ['Twice as strong', 'Half as strong', 'The same', 'Four times as strong'], ans: 0,
      why: 'E = ΔV/Δx. Same ΔV over half the distance means twice the field. Closely spaced equipotentials mean a strong field.' },
    { kind: 'Proportional', topic: 'Capacitors', lesson: 'u1-capacitors',
      q: 'A parallel-plate capacitor stays connected to a battery while its plate separation is doubled. What happens to the charge on the plates?',
      opts: ['It is halved.', 'It doubles.', 'It is unchanged.', 'It is quartered.'], ans: 0,
      why: 'C = ε₀A/d halves when d doubles. The battery holds ΔV fixed, so Q = CΔV halves too.' },
    { kind: 'Proportional', topic: 'Capacitors', lesson: 'u1-capacitors',
      q: 'A charged parallel-plate capacitor is disconnected from its battery, then its plate separation is doubled. What happens to the potential difference and the stored energy?',
      opts: ['Both double.', 'Both are halved.', 'ΔV doubles; the energy is unchanged.', 'ΔV is unchanged; the energy doubles.'], ans: 0,
      why: 'Isolated, so Q stays fixed. C halves, so ΔV = Q/C doubles and U = ½QΔV doubles. The extra energy comes from the work done pulling the attracting plates apart.' },
    { kind: 'Conceptual', topic: 'Capacitors', lesson: 'u1-capacitors',
      q: 'A dielectric slab is slid between the plates of a capacitor that is connected to a battery. Which quantities increase?',
      opts: ['Capacitance and charge', 'Capacitance only', 'Potential difference and charge', 'Capacitance, and the field between the plates'], ans: 0,
      why: 'The dielectric multiplies C by κ. The battery fixes ΔV, so Q = CΔV rises. With ΔV and d fixed, E = ΔV/d stays the same.' },
    { kind: 'Conceptual', topic: 'Battery', lesson: 'u1-battery',
      q: 'What does a battery do in a circuit?',
      opts: ['It does work on charges to maintain a potential difference between its terminals.', 'It supplies new charge that is used up in the circuit.', 'It stores a fixed amount of current.', 'It creates an electric field only inside itself.'], ans: 0,
      why: 'A battery is a charge elevator: chemical energy lifts charge to higher potential. It does not create charge, and current is not used up.' },
  ];

  // =====================================================================
  // Calculation bank: randomized numbers, typed answers, worked solutions.
  // Each generator (rng) → { topic, lesson, q, unit, ans (number), tol?, sol (HTML), signed? }
  // =====================================================================
  const CALC = [
    (r) => { const q1 = r.int(2, 9), q2 = r.int(2, 9), d = r.pick([10, 15, 20, 25, 30, 40]);
      const F = (K * q1 * 1e-6 * q2 * 1e-6) / Math.pow(d / 100, 2);
      return { topic: 'Coulomb\'s law', lesson: 'u1-coulomb', q: `Two small spheres carry +${q1} μC and −${q2} μC, ${d} cm apart. What is the magnitude of the electric force between them?`, unit: 'N', ans: F,
        sol: `F = k|q₁q₂|/r² = (9.0×10<sup>9</sup>)(${q1}×10<sup>−6</sup>)(${q2}×10<sup>−6</sup>)/(${d / 100})² = <b>${num(F)} N</b> (attractive).` }; },
    (r) => { const n = r.int(2, 9) * Math.pow(10, r.int(9, 12));
      const q = n * E;
      return { topic: 'Charge', lesson: 'u1-charge', q: `A neutral object has ${num(n)} electrons removed. What is its charge, in coulombs?`, unit: 'C', ans: q, signed: true,
        sol: `Removing electrons leaves it positive: q = +Ne = (${num(n)})(1.6×10<sup>−19</sup>) = <b>+${num(q)} C</b>.` }; },
    (r) => { const Q = r.int(2, 9), d = r.pick([10, 20, 30, 50]);
      const Ef = (K * Q * 1e-9) / Math.pow(d / 100, 2);
      return { topic: 'Electric field', lesson: 'u1-field', q: `What is the magnitude of the electric field ${d} cm from a point charge of +${Q} nC?`, unit: 'N/C', ans: Ef,
        sol: `E = kQ/r² = (9.0×10<sup>9</sup>)(${Q}×10<sup>−9</sup>)/(${d / 100})² = <b>${num(Ef)} N/C</b>, pointing away from the charge.` }; },
    (r) => { const Ef = r.int(2, 9) * 1000;
      const a = (E * Ef) / ME;
      return { topic: 'Electric field', lesson: 'u1-uniform-field', q: `An electron is in a uniform electric field of ${num(Ef)} N/C. What is the magnitude of its acceleration? (m<sub>e</sub> = 9.11×10<sup>−31</sup> kg)`, unit: 'm/s²', ans: a,
        sol: `a = F/m = eE/m = (1.6×10<sup>−19</sup>)(${num(Ef)})/(9.11×10<sup>−31</sup>) = <b>${num(a)} m/s²</b>, opposite the field.` }; },
    (r) => { const q1 = r.int(2, 6), Q2 = q1 + r.int(1, 3), d = r.pick([20, 40, 60]);
      const x = d / 2 / 100;
      const Enet = (K * (Q2 - q1) * 1e-9) / (x * x);
      return { topic: 'Superposition', lesson: 'u1-superposition', q: `A +${q1} nC charge sits at x = 0 and a +${Q2} nC charge sits at x = ${d} cm. What is the magnitude of the net electric field at the midpoint?`, unit: 'N/C', ans: Enet,
        sol: `Both are positive, so at the midpoint their fields point in opposite directions. Each is ${d / 2} cm away: E<sub>net</sub> = k(q₂ − q₁)/r² = (9.0×10<sup>9</sup>)(${Q2 - q1}×10<sup>−9</sup>)/(${x})² = <b>${num(Enet)} N/C</b>, pointing toward the +${q1} nC charge (away from the larger one).` }; },
    (r) => { const ratio = r.pick([4, 9, 16, 25]), d = r.pick([30, 60, 90, 120]), q1 = r.int(1, 3);
      const s = Math.sqrt(ratio), x = d / (1 + s);
      return { topic: 'Superposition', lesson: 'u1-superposition', q: `Charge +${q1} μC is at x = 0 and charge +${q1 * ratio} μC is at x = ${d} cm. How far from the +${q1} μC charge is the electric field zero? (Give the distance in cm.)`, unit: 'cm', ans: x,
        sol: `Between like charges the fields oppose. Set kq₁/x² = k(${ratio}q₁)/(${d} − x)²: (${d} − x)/x = √${ratio} = ${s}, so x = ${d}/${1 + s} = <b>${num(x)} cm</b>, closer to the smaller charge.` }; },
    (r) => { const q1 = r.int(2, 8), q2 = r.int(2, 8), d = r.pick([5, 10, 20, 30]), like = r() < 0.5;
      const U = (K * q1 * 1e-6 * (like ? 1 : -1) * q2 * 1e-6) / (d / 100);
      return { topic: 'Potential energy', lesson: 'u1-potential-energy', q: `What is the electric potential energy of a +${q1} μC charge and a ${like ? '+' : '−'}${q2} μC charge separated by ${d} cm? (Include the sign.)`, unit: 'J', ans: U, signed: true,
        sol: `U = kq₁q₂/r = (9.0×10<sup>9</sup>)(${q1}×10<sup>−6</sup>)(${like ? '' : '−'}${q2}×10<sup>−6</sup>)/${d / 100} = <b>${num(U)} J</b>. ${like ? 'Positive: like charges.' : 'Negative: opposite charges are bound.'}` }; },
    (r) => { const q1 = r.int(2, 6), q2 = r.int(2, 6), r1 = r.pick([40, 50, 60]), r2 = r.pick([10, 15, 20]);
      const W = K * q1 * 1e-6 * q2 * 1e-6 * (1 / (r2 / 100) - 1 / (r1 / 100));
      return { topic: 'Potential energy', lesson: 'u1-potential-energy', q: `Two positive charges, +${q1} μC and +${q2} μC, start ${r1} cm apart. How much work must an external force do to push them slowly to ${r2} cm apart?`, unit: 'J', ans: W,
        sol: `W<sub>ext</sub> = ΔU = kq₁q₂(1/r<sub>f</sub> − 1/r<sub>i</sub>) = (9.0×10<sup>9</sup>)(${q1}×10<sup>−6</sup>)(${q2}×10<sup>−6</sup>)(1/${r2 / 100} − 1/${r1 / 100}) = <b>${num(W)} J</b>.` }; },
    (r) => { const q1 = r.int(2, 8), r1 = r.pick([10, 20, 30]), r2 = r.pick([20, 40, 50]); let q2 = r.int(1, 8); if (q1 * r2 === q2 * r1) q2++;
      const V = K * ((q1 * 1e-9) / (r1 / 100) - (q2 * 1e-9) / (r2 / 100));
      return { topic: 'Potential', lesson: 'u1-potential', q: `Point P is ${r1} cm from a +${q1} nC charge and ${r2} cm from a −${q2} nC charge. What is the electric potential at P? (Include the sign; V = 0 far away.)`, unit: 'V', ans: V, signed: true,
        sol: `Potentials add as signed numbers: V = k(q₁/r₁ + q₂/r₂) = (9.0×10<sup>9</sup>)(${q1}×10<sup>−9</sup>/${r1 / 100} − ${q2}×10<sup>−9</sup>/${r2 / 100}) = <b>${num(V)} V</b>.` }; },
    (r) => { const dV = r.pick([100, 200, 500, 1000, 2000, 5000]);
      const v = Math.sqrt((2 * E * dV) / MP);
      return { topic: 'Potential difference', lesson: 'u1-potential-difference', q: `A proton starts from rest and is accelerated through a potential difference of ${dV} V. What is its final speed? (m<sub>p</sub> = 1.67×10<sup>−27</sup> kg)`, unit: 'm/s', ans: v,
        sol: `½mv² = qΔV, so v = √(2qΔV/m) = √(2 × 1.6×10<sup>−19</sup> × ${dV} / 1.67×10<sup>−27</sup>) = <b>${num(v)} m/s</b>.` }; },
    (r) => { const dV = r.pick([50, 150, 300, 600, 1200]);
      const Kj = E * dV;
      return { topic: 'Potential difference', lesson: 'u1-potential-difference', q: `An electron starts from rest and moves from a point at 0 V to a point at +${dV} V. How much kinetic energy does it gain, in joules?`, unit: 'J', ans: Kj,
        sol: `ΔK = −qΔV = −(−1.6×10<sup>−19</sup>)(${dV}) = <b>${num(Kj)} J</b>. The negative electron speeds up moving toward higher potential.` }; },
    (r) => { const q = r.int(2, 9), V1 = r.pick([20, 50, 80, 120]), V2 = r.pick([-40, -10, 0, 10]);
      const W = q * 1e-6 * (V1 - V2);
      return { topic: 'Potential difference', lesson: 'u1-potential-difference', q: `A +${q} μC charge moves from a point at ${V1} V to a point at ${V2} V. How much work does the electric field do on it? (Include the sign.)`, unit: 'J', ans: W, signed: true,
        sol: `W<sub>field</sub> = −ΔU = −qΔV = −(${q}×10<sup>−6</sup>)(${V2} − ${V1}) = <b>${num(W)} J</b>. Positive: a positive charge moving to lower V is pushed along by the field.` }; },
    (r) => { const dV = r.pick([6, 9, 12, 24, 120, 300]), d = r.pick([2, 3, 4, 5, 8]);
      const Ef = dV / (d / 1000);
      return { topic: 'Equipotentials', lesson: 'u1-equipotentials', q: `Two parallel plates ${d} mm apart have a potential difference of ${dV} V. What is the magnitude of the field between them?`, unit: 'V/m', ans: Ef,
        sol: `In a uniform field E = ΔV/d = ${dV}/(${d}×10<sup>−3</sup>) = <b>${num(Ef)} V/m</b> (same as N/C).` }; },
    (r) => { const V1 = r.pick([10, 20, 30]), step = r.pick([5, 10]), dx = r.pick([1, 2, 4, 5]);
      const Ef = step / (dx / 100);
      return { topic: 'Equipotentials', lesson: 'u1-equipotentials', q: `Evenly spaced equipotential lines are labeled ${V1 + 2 * step} V, ${V1 + step} V and ${V1} V, and neighboring lines are ${dx} cm apart. What is the magnitude of the electric field?`, unit: 'V/m', ans: Ef,
        sol: `E = ΔV/Δx = ${step} V / ${dx / 100} m = <b>${num(Ef)} V/m</b>, pointing from the ${V1 + 2 * step} V line toward the ${V1} V line.` }; },
    (r) => { const A = r.pick([0.01, 0.02, 0.04, 0.05]), d = r.pick([1, 2, 4, 5]);
      const C = (EPS0 * A) / (d / 1000);
      return { topic: 'Capacitors', lesson: 'u1-capacitors', q: `A parallel-plate capacitor has plates of area ${A} m² separated by ${d} mm of air. What is its capacitance? (ε₀ = 8.85×10<sup>−12</sup> F/m)`, unit: 'F', ans: C,
        sol: `C = ε₀A/d = (8.85×10<sup>−12</sup>)(${A})/(${d}×10<sup>−3</sup>) = <b>${num(C)} F</b> (about ${num(C * 1e12)} pF).` }; },
    (r) => { const C = r.pick([2, 4, 5, 10, 22, 47]), V = r.pick([6, 9, 12, 20, 50]);
      const U = 0.5 * C * 1e-6 * V * V;
      return { topic: 'Capacitors', lesson: 'u1-capacitors', q: `A ${C} μF capacitor is charged to ${V} V. How much energy does it store?`, unit: 'J', ans: U,
        sol: `Q = CΔV = ${num(C * V)} μC, and U = ½QΔV = ½CΔV² = ½(${C}×10<sup>−6</sup>)(${V})² = <b>${num(U)} J</b>.` }; },
    (r) => { const C = r.pick([3, 5, 8, 12]), V = r.pick([6, 9, 12, 24]);
      const Q = C * 1e-6 * V;
      return { topic: 'Capacitors', lesson: 'u1-capacitors', q: `A ${C} μF capacitor is connected to a ${V} V battery. How much charge is on its positive plate?`, unit: 'C', ans: Q,
        sol: `Q = CΔV = (${C}×10<sup>−6</sup>)(${V}) = <b>${num(Q)} C</b>.` }; },
    (r) => { const Ef = r.pick([500, 1000, 2000]), L = r.pick([2, 3, 4]), v0 = r.pick([1, 2, 3]) * 1e7;
      const t = L / 100 / v0, y = 0.5 * ((E * Ef) / ME) * t * t;
      return { topic: 'Uniform field', lesson: 'u1-uniform-field', q: `An electron enters a uniform field of ${Ef} N/C moving at ${num(v0)} m/s, perpendicular to the field. The plates are ${L} cm long. How far is it deflected sideways by the time it leaves? (Give the answer in mm.)`, unit: 'mm', ans: y * 1000,
        sol: `Time between plates: t = L/v₀ = ${L / 100}/${num(v0)} = ${num(t)} s. Sideways acceleration a = eE/m = ${num((E * Ef) / ME)} m/s². y = ½at² = ${num(y)} m = <b>${num(y * 1000)} mm</b>.` }; },
  ];

  // ---------- test session ----------
  function load() { try { return JSON.parse(localStorage.getItem(STORE()) || '{}') || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(STORE(), JSON.stringify(s)); } catch (e) {} }
  function shuffle(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function buildSet(mode, n, rng) {
    if (mode === 'nocalc') {
      return shuffle(NOCALC, rng).slice(0, n).map((it) => {
        const order = shuffle(it.opts.map((_, i) => i), rng);
        return Object.assign({}, it, { opts: order.map((i) => it.opts[i]), ans: order.indexOf(it.ans) });
      });
    }
    const gens = shuffle(CALC, rng);
    return Array.from({ length: Math.min(n, gens.length) }, (_, i) => Object.assign({ kind: 'Calculation' }, gens[i](rng)));
  }

  LESSONS.push({
    unit: 1, order: 16, id: 'u1-test', title: 'Test yourself: electrostatics',
    render(el) {
      const st = { mode: 'nocalc', n: 10, set: [], done: false };
      el.innerHTML = `
<p class="lead">An AP-style check on everything from charge to capacitors. Pick a mode: <b>No calculator</b> is conceptual and proportional reasoning (multiple choice, like the AP multiple-choice section). <b>Calculation</b> gives you randomized numbers to work out and type in, like the AP free-response section. Every answer comes with an explanation or a worked solution.</p>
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
        const b = load()[st.mode];
        q('best').innerHTML = b ? `Best in this mode: <b>${b.best}%</b> · ${b.tries} ${b.tries === 1 ? 'attempt' : 'attempts'}` : 'No attempts in this mode yet.';
      }
      function newSet() {
        const rng = PR.rng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
        st.set = buildSet(st.mode, st.n, rng); st.done = false;
        el.querySelectorAll('.et-mode').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === st.mode)));
        q('n').querySelectorAll('option').forEach((o) => { o.disabled = st.mode === 'calc' && +o.value > CALC.length; });
        q('help').innerHTML = st.mode === 'calc'
          ? 'Use k = 9.0×10<sup>9</sup> N·m²/C², e = 1.6×10<sup>−19</sup> C. Type numbers like <span class="mono">3.6e-3</span> or <span class="mono">3.6x10^-3</span>. Answers within 3% count. Include a minus sign when the question asks for the sign.'
          : 'Reason it out without a calculator: compare, rank, and use how quantities scale (double r, quarter F). Answer them all, then check.';
        list.innerHTML = st.set.map((it, i) => `<li class="et-q" data-i="${i}">
          <div class="et-tag"><span class="pill ${it.kind === 'Proportional' ? 'u1' : 'u2'}">${it.kind}</span> <span class="muted">${it.topic}</span></div>
          <div class="et-stem">${it.q}</div>${it.fig ? `<div class="et-fig">${it.fig}</div>` : ''}
          ${st.mode === 'nocalc'
            ? `<div class="et-opts">${it.opts.map((o, k) => `<label><input type="radio" name="et${i}" value="${k}"><span class="et-key">${'ABCD'[k]}</span><span>${o}</span></label>`).join('')}</div>`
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
        const s = load(); const b = s[st.mode] || { best: 0, tries: 0 };
        b.tries++; b.best = Math.max(b.best, pct); s[st.mode] = b; save(s);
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
  });

  // exposed for tests
  window.PR_U1_TEST = { NOCALC, CALC, parse, close, buildSet };
})();
