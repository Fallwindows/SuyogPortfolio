// Mastery path engine: two sequential concept chains with a short test per concept.
// A concept unlocks only when the one before it is passed; each section ends in a checkpoint
// test that mixes questions from the whole section. Progress lives in this browser's localStorage.
//
// Concept content contract (see path-thermo.js etc.): window.PR_PATH_CONCEPTS[id] = {
//   id, title, builds (HTML: how it builds on the previous concept), big (HTML: the core statement),
//   core: [core-idea ids], lesson: 'lesson id' (optional "go deeper" link),
//   teach(el) → optional cleanup fn   (short explanation + at least one visual/sim),
//   quiz: [ {q, opts, ans, why, fig?} | (rng) => {q, opts, ans, why, fig?} ]   (at least 7)
// }
// Classic script, loaded after pr.js, learn-kit.js, path-chain.js and the content files.
window.PRPath = (function () {
  'use strict';
  const CHAIN = window.PR_PATH;
  const C = window.PR_PATH_CONCEPTS || {};
  const TEST_N = 5, TEST_PASS = 4; // concept test: 5 questions, pass with 4
  const CP_N = 8, CP_PASS = 6;     // checkpoint: 8 questions, pass with 6
  const STORE = PR.key('path');
  const esc = PR.esc;

  // ---------- the chain, flattened ----------
  // node = { id, kind: 'concept' | 'checkpoint', track, section, idx (within track), n (concept number) }
  const NODES = [], BY = {}, TRACKS = {};
  CHAIN.tracks.forEach((t) => {
    TRACKS[t.id] = t;
    t.nodes = [];
    let n = 0;
    t.sections.forEach((s, si) => {
      s.ids.forEach((id) => {
        const node = { id, kind: 'concept', track: t.id, section: s, n: ++n };
        t.nodes.push(node);
      });
      const last = si === t.sections.length - 1;
      t.nodes.push({
        id: 'cp-' + s.id, kind: 'checkpoint', track: t.id, section: s,
        title: last && t.sections.length > 1 ? `${t.name} final test` : last ? `${s.name} final test` : `${s.name} checkpoint`,
      });
    });
    t.nodes.forEach((node, i) => { node.idx = i; NODES.push(node); BY[node.id] = node; });
  });
  const titleOf = (node) => (node.kind === 'checkpoint' ? node.title : (C[node.id] && C[node.id].title) || node.id);
  const conceptNodes = (t) => TRACKS[t].nodes.filter((n) => n.kind === 'concept');

  // ---------- state ----------
  function load() {
    try { const s = JSON.parse(localStorage.getItem(STORE) || '{}'); return s && typeof s === 'object' ? s : {}; } catch (e) { return {}; }
  }
  function save(s) { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {} }
  let S = load();
  S.c = S.c || {}; S.tot = S.tot || { right: 0, asked: 0 };

  const rec = (id) => S.c[id] || null;
  const passed = (id) => !!(S.c[id] && S.c[id].pass);
  function unlocked(node) {
    if (node.idx === 0) return true;
    return passed(TRACKS[node.track].nodes[node.idx - 1].id);
  }
  function status(node) { return passed(node.id) ? 'done' : unlocked(node) ? 'open' : 'locked'; }
  function stars(node) {
    const r = rec(node.id);
    if (!r || !r.pass) return 0;
    return r.best >= r.of ? 3 : r.best >= r.of - 1 ? 2 : 1;
  }
  function points(node) {
    const r = rec(node.id);
    if (!r || !r.pass) return 0;
    const base = node.kind === 'checkpoint' ? 250 : 100;
    return base + (r.best >= r.of ? (node.kind === 'checkpoint' ? 100 : 50) : 0) + (r.firstTry ? 25 : 0);
  }
  function nextNode(trackId) { return TRACKS[trackId].nodes.find((n) => !passed(n.id)) || null; }
  function trackStats(trackId) {
    const nodes = TRACKS[trackId].nodes;
    const done = nodes.filter((n) => passed(n.id)).length;
    return { done, total: nodes.length, pct: Math.round((100 * done) / nodes.length), points: nodes.reduce((a, n) => a + points(n), 0) };
  }
  function allStats() {
    const done = NODES.filter((n) => passed(n.id)).length;
    const concepts = NODES.filter((n) => n.kind === 'concept');
    return {
      done, total: NODES.length, pct: Math.round((100 * done) / NODES.length),
      concepts: concepts.filter((n) => passed(n.id)).length, conceptTotal: concepts.length,
      points: NODES.reduce((a, n) => a + points(n), 0),
      perfect: NODES.filter((n) => stars(n) === 3).length,
      acc: S.tot.asked ? Math.round((100 * S.tot.right) / S.tot.asked) : null,
    };
  }
  const RANKS = [[0, 'Newcomer'], [300, 'Apprentice'], [1000, 'Experimenter'], [2200, 'Analyst'], [3800, 'Theorist'], [5600, 'Physicist'], [7500, 'AP master']];
  const rankOf = (p) => { let r = RANKS[0]; RANKS.forEach((x) => { if (p >= x[0]) r = x; }); const nx = RANKS[RANKS.indexOf(r) + 1]; return { name: r[1], next: nx ? nx[0] : null, nextName: nx ? nx[1] : null, from: r[0] }; };

  function record(node, score, of) {
    const r = S.c[node.id] || { tries: 0, best: 0, of, pass: false };
    const wasPassed = r.pass;
    r.tries++; r.of = of;
    r.best = Math.max(r.best, score);
    const ok = score >= (node.kind === 'checkpoint' ? CP_PASS : TEST_PASS);
    if (ok && !r.pass) { r.pass = true; r.firstTry = r.tries === 1; r.day = Date.now(); }
    S.c[node.id] = r;
    save(S);
    if (ok && !wasPassed && node.kind === 'concept' && window.PRCore && C[node.id] && C[node.id].core) {
      try { PRCore.introduce(C[node.id].core.filter((id) => PRCore.BY_ID[id])); } catch (e) {}
    }
    return { ok, first: ok && !wasPassed };
  }

  // ---------- question building ----------
  function shuffle(a, rnd) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function realize(item, rng) {
    const q = typeof item === 'function' ? item(rng) : item;
    // shuffle options, keep track of the answer
    const order = shuffle(q.opts.map((_, i) => i), rng);
    return { q: q.q, fig: q.fig || '', why: q.why || '', opts: order.map((i) => q.opts[i]), ans: order.indexOf(q.ans) };
  }
  function draw(node) {
    const rng = PR.rng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    if (node.kind === 'concept') {
      const pool = (C[node.id] && C[node.id].quiz) || [];
      return shuffle(pool, rng).slice(0, TEST_N).map((it) => Object.assign(realize(it, rng), { from: node.id }));
    }
    // checkpoint: spread questions across the section's concepts
    const ids = shuffle(node.section.ids.filter((id) => C[id] && C[id].quiz && C[id].quiz.length), rng);
    const out = [];
    const used = {};
    for (let k = 0; out.length < CP_N && k < CP_N * 4; k++) {
      const id = ids[k % ids.length];
      const pool = C[id].quiz;
      used[id] = used[id] || shuffle(pool.map((_, i) => i), rng);
      const i = used[id].shift();
      if (i == null) continue;
      out.push(Object.assign(realize(pool[i], rng), { from: id }));
    }
    return shuffle(out, rng);
  }

  // ---------- markup ----------
  const LOCK = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1zm2 0h6V7a3 3 0 0 0-6 0v3z"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const starRow = (k) => `<span class="pp-stars" aria-label="${k} of 3 stars">${[1, 2, 3].map((i) => `<i class="${i <= k ? 'on' : ''}">★</i>`).join('')}</span>`;
  const href = (node) => '#' + (node.kind === 'checkpoint' ? 'cp/' : 'c/') + node.id;

  function ring(pct, label, size = 76) {
    const r = size / 2 - 7, c = 2 * Math.PI * r;
    return `<svg class="pp-ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="bg"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
      <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle">${label}</text></svg>`;
  }

  function segBar(trackId) {
    const t = TRACKS[trackId];
    return `<div class="pp-seg" role="img" aria-label="${trackStats(trackId).done} of ${t.nodes.length} steps passed">${t.nodes
      .map((n) => `<a href="${href(n)}" class="${status(n)} ${n.kind === 'checkpoint' ? 'cp' : ''}" title="${esc(titleOf(n))}"></a>`).join('')}</div>`;
  }

  function scoreboard() {
    const a = allStats(), rk = rankOf(a.points);
    const toNext = rk.next ? `<span class="muted">${rk.next - a.points} pts to ${rk.nextName}</span>` : '<span class="muted">Top rank</span>';
    const rankPct = rk.next ? Math.round((100 * (a.points - rk.from)) / (rk.next - rk.from)) : 100;
    return `<section class="pp-board" aria-label="Your progress">
      <div class="pp-board-top">
        <div class="pp-stat big"><span class="lbl">Mastery points</span><b>${a.points.toLocaleString('en-US')}</b></div>
        <div class="pp-stat"><span class="lbl">Rank</span><b>${rk.name}</b><span class="pp-mini"><i style="width:${rankPct}%"></i></span>${toNext}</div>
        <div class="pp-stat"><span class="lbl">Concepts mastered</span><b>${a.concepts}<small> / ${a.conceptTotal}</small></b></div>
        <div class="pp-stat"><span class="lbl">Perfect tests</span><b>${a.perfect}</b></div>
        <div class="pp-stat"><span class="lbl">Accuracy</span><b>${a.acc == null ? '–' : a.acc + '%'}</b></div>
      </div>
      <div class="pp-tracks">${CHAIN.tracks.map((t) => {
        const s = trackStats(t.id), nx = nextNode(t.id);
        return `<div class="pp-track-row"><a class="pp-track-name" href="#${t.id}">${esc(t.name)}</a>${segBar(t.id)}<span class="pp-track-pct mono">${s.pct}%</span>${nx ? `<a class="btn small" href="${href(nx)}">Next: ${esc(titleOf(nx))}</a>` : '<span class="pill good">Complete</span>'}</div>`;
      }).join('')}</div>
    </section>`;
  }

  // ---------- views ----------
  const main = () => document.getElementById('path');
  let cleanup = null;
  function teardown() { if (typeof cleanup === 'function') { try { cleanup(); } catch (e) {} } cleanup = null; }

  function viewHome(el) {
    el.innerHTML = `${scoreboard()}
      <section class="hero pp-hero"><h1>Mastery path</h1>
      <p>Two chains of core concepts. Each one builds on the one before it. Learn the idea with the visual, pass a five-question test (four right), and the next concept unlocks. Each section ends with a checkpoint that mixes everything in it.</p></section>
      <div class="hub-grid">${CHAIN.tracks.map((t) => {
        const s = trackStats(t.id), nx = nextNode(t.id);
        return `<a class="card pp-track-card" href="#${t.id}">
          <div class="pp-track-card-head">${ring(s.pct, s.pct + '%')}<div><h2>${esc(t.name)}</h2><p class="muted">${conceptNodes(t.id).length} concepts · ${t.sections.length} ${t.sections.length === 1 ? 'test' : 'checkpoints'}</p></div></div>
          <p class="muted">${t.blurb}</p>
          <p class="pp-cta">${nx ? (s.done ? 'Continue: ' : 'Start: ') + esc(titleOf(nx)) + ' →' : 'Complete. Review any concept →'}</p></a>`;
      }).join('')}</div>`;
  }

  function viewTrack(el, trackId) {
    const t = TRACKS[trackId], s = trackStats(trackId);
    let html = `${scoreboard()}<div class="pp-crumbs"><a href="#">Mastery path</a> / ${esc(t.name)}</div>
      <section class="pp-track-head">${ring(s.pct, s.pct + '%', 92)}<div><h1>${esc(t.name)}</h1><p class="muted">${t.blurb}</p>
      <p class="muted mono">${s.done} of ${s.total} steps passed · ${s.points.toLocaleString('en-US')} pts</p></div></section>`;
    t.sections.forEach((sec) => {
      if (t.sections.length > 1) html += `<h2 class="pp-sec">${esc(sec.name)}</h2>`;
      html += '<ol class="pp-chain">';
      t.nodes.filter((n) => n.section === sec).forEach((n) => {
        const st = status(n), c = C[n.id];
        const icon = st === 'done' ? CHECK : st === 'locked' ? LOCK : n.kind === 'checkpoint' ? '★' : n.n;
        const sub = n.kind === 'checkpoint' ? `${CP_N} questions from every concept above · pass with ${CP_PASS}` : (c && c.big) || '';
        const inner = `<span class="pp-dot">${icon}</span><span class="pp-node-body"><span class="pp-node-title">${n.kind === 'concept' ? `<span class="muted mono">${n.n}.</span> ` : ''}${esc(titleOf(n))}</span><span class="pp-node-sub">${st === 'locked' ? 'Locked · pass the step above to open it' : sub}</span></span>${st === 'done' ? starRow(stars(n)) : st === 'open' ? '<span class="pill u2">Up next</span>' : ''}`;
        html += `<li class="pp-node ${st} ${n.kind}">${st === 'locked' ? `<div class="pp-node-link">${inner}</div>` : `<a class="pp-node-link" href="${href(n)}">${inner}</a>`}</li>`;
      });
      html += '</ol>';
    });
    html += `<div class="pp-reset"><button class="btn small" type="button" data-reset="${t.id}">Reset ${esc(t.short)} progress</button></div>`;
    el.innerHTML = html;
    PR.math(el);
    const rb = el.querySelector('[data-reset]');
    rb.addEventListener('click', () => {
      if (!rb.classList.contains('arm')) { rb.classList.add('arm'); rb.textContent = 'Click again to erase this track\'s progress'; return; }
      t.nodes.forEach((n) => { delete S.c[n.id]; });
      save(S); render();
    });
  }

  function lockedView(el, node) {
    const prev = TRACKS[node.track].nodes[node.idx - 1];
    el.innerHTML = `${scoreboard()}<div class="pp-crumbs"><a href="#">Mastery path</a> / <a href="#${node.track}">${esc(TRACKS[node.track].name)}</a></div>
      <section class="card pp-locked"><div class="pp-lock-big">${LOCK}</div><h1>${esc(titleOf(node))}</h1>
      <p class="muted">This builds on <b>${esc(titleOf(prev))}</b>. Pass that test first and this opens.</p>
      <p><a class="btn primary" href="${href(nextNode(node.track) || prev)}">Go to ${esc(titleOf(nextNode(node.track) || prev))} →</a></p></section>`;
  }

  function viewConcept(el, node) {
    if (!unlocked(node)) return lockedView(el, node);
    const t = TRACKS[node.track], c = C[node.id];
    const prev = t.nodes[node.idx - 1], next = t.nodes[node.idx + 1];
    const r = rec(node.id);
    el.innerHTML = `${scoreboard()}<div class="pp-crumbs"><a href="#">Mastery path</a> / <a href="#${t.id}">${esc(t.name)}</a>${t.sections.length > 1 ? ' / ' + esc(node.section.name) : ''}</div>
      <div class="kicker">Concept ${node.n} of ${conceptNodes(t.id).length} · ${esc(node.section.name)}</div>
      <h1>${c ? c.title : esc(node.id)}</h1>
      ${prev && c && c.builds ? `<div class="pp-builds"><span class="pp-builds-tag">Builds on</span><a href="${href(prev)}">${esc(titleOf(prev))}</a><span>${c.builds}</span></div>` : ''}
      ${c && c.big ? `<div class="callout idea"><div class="title">Core concept</div>${c.big}</div>` : ''}
      <div class="pp-teach"></div>
      ${c && c.lesson ? `<p class="pp-deeper"><a href="${PR.path}/learn.html#${c.lesson}">Go deeper: open the full lesson →</a></p>` : ''}
      <section class="pp-test" id="test"></section>
      <div class="lesson-nav">${prev ? `<a href="${href(prev)}"><small>← Builds on</small>${esc(titleOf(prev))}</a>` : '<span></span>'}${next ? (passed(node.id) ? `<a href="${href(next)}" style="text-align:right"><small>Next →</small>${esc(titleOf(next))}</a>` : `<span class="pp-next-locked" style="text-align:right"><small>${LOCK} Unlocks after this test</small>${esc(titleOf(next))}</span>`) : '<span></span>'}</div>`;
    const teach = el.querySelector('.pp-teach');
    if (c && typeof c.teach === 'function') {
      try { cleanup = c.teach(teach); } catch (e) { teach.innerHTML = `<p class="feedback bad">This visual failed to load: ${esc(e.message)}</p>`; console.error(e); }
    } else teach.innerHTML = '<p class="muted">Content for this concept is coming.</p>';
    PR.math(el);
    PR.wireChecks(teach);
    testIntro(el.querySelector('#test'), node, r);
  }

  function viewCheckpoint(el, node) {
    if (!unlocked(node)) return lockedView(el, node);
    const t = TRACKS[node.track];
    const next = t.nodes[node.idx + 1];
    el.innerHTML = `${scoreboard()}<div class="pp-crumbs"><a href="#">Mastery path</a> / <a href="#${t.id}">${esc(t.name)}</a></div>
      <div class="kicker">Checkpoint · ${esc(node.section.name)}</div><h1>${esc(node.title)}</h1>
      <p class="lead muted">${CP_N} questions drawn from every concept in this section. Pass with ${CP_PASS}. ${next ? `Passing opens <b>${esc(titleOf(next))}</b>.` : 'Passing completes the track.'}</p>
      <div class="pp-cp-list">${node.section.ids.map((id) => `<a class="pill" href="#c/${id}">${esc(titleOf(BY[id]))}</a>`).join(' ')}</div>
      <section class="pp-test" id="test"></section>`;
    testIntro(el.querySelector('#test'), node, rec(node.id));
  }

  function testIntro(box, node, r) {
    const n = node.kind === 'checkpoint' ? CP_N : TEST_N, need = node.kind === 'checkpoint' ? CP_PASS : TEST_PASS;
    const pool = node.kind === 'checkpoint' ? node.section.ids.reduce((a, id) => a + ((C[id] && C[id].quiz) || []).length, 0) : ((C[node.id] && C[node.id].quiz) || []).length;
    const done = r && r.pass;
    box.innerHTML = `<div class="pp-test-head"><div><h2>${node.kind === 'checkpoint' ? 'Checkpoint test' : 'Concept test'}</h2>
      <p class="muted">${n} questions, drawn fresh from a pool of ${pool} each time. Get ${need} right to pass.</p></div>
      ${done ? `<div class="pp-test-done">${starRow(stars(node))}<span class="muted">Best ${r.best}/${r.of} · ${r.tries} ${r.tries === 1 ? 'try' : 'tries'}</span></div>` : r ? `<div class="pp-test-done"><span class="muted">Best so far ${r.best}/${r.of} · ${r.tries} ${r.tries === 1 ? 'try' : 'tries'}</span></div>` : ''}</div>
      <button class="btn primary" type="button" data-start>${done ? 'Retake for more stars' : r ? 'Try again' : 'Start the test'}</button>`;
    box.querySelector('[data-start]').addEventListener('click', () => runTest(box, node));
  }

  function runTest(box, node) {
    const qs = draw(node);
    const need = node.kind === 'checkpoint' ? CP_PASS : TEST_PASS;
    let i = 0, right = 0;
    const missed = [];
    box.classList.add('running');
    function pips() { return `<div class="pp-pips">${qs.map((_, k) => `<i class="${k < i ? (qs[k].ok ? 'ok' : 'bad') : k === i ? 'cur' : ''}"></i>`).join('')}</div>`; }
    function showQ() {
      const q = qs[i];
      box.innerHTML = `<div class="pp-q-top"><span class="muted mono">Question ${i + 1} of ${qs.length}</span>${pips()}<span class="muted mono">${right} right · need ${need}</span></div>
        ${node.kind === 'checkpoint' ? `<div class="pp-q-from muted">From: ${esc(titleOf(BY[q.from]))}</div>` : ''}
        <div class="pp-q">${q.q}</div>${q.fig ? `<div class="pp-fig">${q.fig}</div>` : ''}
        <div class="pp-opts">${q.opts.map((o, k) => `<button type="button" data-k="${k}"><span class="pp-key">${'ABCDE'[k]}</span><span>${o}</span></button>`).join('')}</div>
        <div class="pp-why" hidden></div>
        <div class="pp-q-foot"><button class="btn primary" type="button" data-next hidden>${i === qs.length - 1 ? 'See result' : 'Next question'}</button></div>`;
      PR.math(box);
      const btns = box.querySelectorAll('.pp-opts button');
      btns.forEach((b) => b.addEventListener('click', () => {
        if (box.querySelector('.pp-opts.answered')) return;
        box.querySelector('.pp-opts').classList.add('answered');
        const k = +b.dataset.k, ok = k === q.ans;
        q.ok = ok; if (ok) right++; else missed.push(q);
        S.tot.asked++; if (ok) S.tot.right++; save(S);
        b.classList.add(ok ? 'right' : 'wrong'); btns[q.ans].classList.add('right');
        const why = box.querySelector('.pp-why');
        why.innerHTML = `<b>${ok ? 'Right.' : 'Not quite.'}</b> ${q.why}`; why.hidden = false;
        why.className = 'pp-why ' + (ok ? 'ok' : 'bad');
        PR.math(why);
        const nb = box.querySelector('[data-next]'); nb.hidden = false; nb.focus();
        box.querySelector('.pp-q-top').outerHTML = `<div class="pp-q-top"><span class="muted mono">Question ${i + 1} of ${qs.length}</span>${pips().replace('class="cur"', `class="${ok ? 'ok' : 'bad'}"`)}<span class="muted mono">${right} right · need ${need}</span></div>`;
      }));
      box.querySelector('[data-next]').addEventListener('click', () => { i++; if (i < qs.length) showQ(); else finish(); });
      box.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    function finish() {
      const res = record(node, right, qs.length);
      const t = TRACKS[node.track], next = t.nodes[node.idx + 1];
      box.classList.remove('running');
      box.innerHTML = `<div class="pp-result ${res.ok ? 'ok' : 'bad'}">
        <div class="pp-score">${ring(Math.round((100 * right) / qs.length), `${right}/${qs.length}`, 96)}</div>
        <div><h2>${res.ok ? (right === qs.length ? 'Perfect. Concept mastered.' : 'Passed. Concept mastered.') : 'Not yet.'}</h2>
        <p class="muted">${res.ok ? (res.first ? `+${points(node)} mastery points.` : 'Your best score is kept.') + (next ? ` <b>${esc(titleOf(next))}</b> is unlocked.` : ' You finished this track.') : `You needed ${need}. Read the explanations below, look at the visual again, then retake it: the questions change each time.`}</p>
        <div class="pp-result-btns">${res.ok && next ? `<a class="btn primary" href="${href(next)}">Next: ${esc(titleOf(next))} →</a>` : ''}${res.ok && !next ? `<a class="btn primary" href="#${t.id}">See your ${esc(t.short)} path →</a>` : ''}<button class="btn" type="button" data-again>${res.ok ? 'Retake' : 'Retake the test'}</button></div></div></div>
        ${missed.length ? `<div class="pp-missed"><h3>Review what you missed</h3>${missed.map((q) => `<div class="pp-miss"><div class="pp-q">${q.q}</div>${q.fig ? `<div class="pp-fig">${q.fig}</div>` : ''}<p><b>Answer:</b> ${q.opts[q.ans]}</p><p class="muted">${q.why}</p>${node.kind === 'checkpoint' ? `<a href="#c/${q.from}">Revisit ${esc(titleOf(BY[q.from]))} →</a>` : ''}</div>`).join('')}</div>` : ''}`;
      PR.math(box);
      box.querySelector('[data-again]').addEventListener('click', () => runTest(box, node));
      const board = document.querySelector('.pp-board');
      if (board) { board.outerHTML = scoreboard(); }
      const nav = document.querySelector('.pp-next-locked');
      if (res.ok && nav && next) nav.outerHTML = `<a href="${href(next)}" style="text-align:right"><small>Next →</small>${esc(titleOf(next))}</a>`;
      if (res.first) celebrate();
      box.scrollIntoView({ block: 'start' });
    }
    showQ();
  }

  function celebrate() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const wrap = document.createElement('div');
    wrap.className = 'pp-confetti';
    const cols = ['--accent', '--good', '--warn', '--pos'];
    for (let k = 0; k < 60; k++) {
      const i = document.createElement('i');
      i.style.left = Math.random() * 100 + '%';
      i.style.background = `var(${cols[k % cols.length]})`;
      i.style.animationDelay = Math.random() * 0.4 + 's';
      i.style.animationDuration = 1.6 + Math.random() * 1.2 + 's';
      i.style.transform = `rotate(${Math.random() * 360}deg)`;
      wrap.appendChild(i);
    }
    document.body.appendChild(wrap);
    setTimeout(() => wrap.remove(), 3400);
  }

  function render() {
    teardown();
    const el = main();
    const h = decodeURIComponent(location.hash.slice(1));
    const [kind, id] = h.split('/');
    if (TRACKS[kind]) viewTrack(el, kind);
    else if ((kind === 'c' || kind === 'cp') && BY[id]) (BY[id].kind === 'checkpoint' ? viewCheckpoint : viewConcept)(el, BY[id]);
    else viewHome(el);
    window.scrollTo(0, 0);
  }

  function start() {
    if (!document.getElementById('path')) return;
    window.addEventListener('hashchange', render);
    render();
  }

  return { CHAIN, NODES, BY, TRACKS, C, TEST_N, TEST_PASS, CP_N, CP_PASS, load, passed, unlocked, status, stars, points, allStats, trackStats, nextNode, draw, realize, start, render, STORE };
})();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => window.PRPath.start()); else window.PRPath.start();
