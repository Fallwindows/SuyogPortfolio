// FRQ practice: AP Physics 2–style free-response questions with self-scoring guides.
// Data in frq-u1.js … frq-u4.js (window.PR_FRQ). Each part has a prompt, a box for your answer
// (saved in this browser), and a scoring guide: tick the points you earned and the score adds up.
// Views: #  (list, filter by unit)  ·  #q/<id>  (one question)  ·  #exam/<ids>  (timed 4-question set)
window.PRFrq = (function () {
  'use strict';
  const ALL = (window.PR_FRQ || []).slice();
  const BY = Object.fromEntries(ALL.map((f) => [f.id, f]));
  const TYPES = {
    MR: { name: 'Mathematical Routines', pts: 10, min: 25, what: 'Derive symbolically, calculate, then reason about the result or a student\'s claim.' },
    TBR: { name: 'Translation Between Representations', pts: 12, min: 25, what: 'Draw a diagram, derive an equation, sketch a graph, and show they all agree.' },
    LAB: { name: 'Experimental Design and Analysis', pts: 10, min: 25, what: 'Design a procedure, linearize and graph data, use the slope, discuss error.' },
    QQT: { name: 'Qualitative/Quantitative Translation', pts: 10, min: 25, what: 'Argue in words without equations, derive an expression, connect the two.' },
  };
  const TORDER = ['MR', 'TBR', 'LAB', 'QQT'];
  const UNITS = [1, 2, 3, 4];
  const uname = (u) => PR.unitInfo(u).name;
  const esc = PR.esc;
  const KEY = PR.key('frq');
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  let S = load(); S.a = S.a || {}; S.pts = S.pts || {}; S.best = S.best || {}; S.exams = S.exams || [];
  const total = (f) => f.parts.reduce((a, p) => a + p.points, 0);
  const sorted = ALL.slice().sort((a, b) => a.unit - b.unit || TORDER.indexOf(a.type) - TORDER.indexOf(b.type) || a.id.localeCompare(b.id));

  const main = () => document.getElementById('frq');
  let timer = null;
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }

  // ---------- markup ----------
  const typePill = (t) => `<span class="pill frq-t frq-t-${t.toLowerCase()}" title="${TYPES[t].name}">${t}</span>`;
  function card(f) {
    const b = S.best[f.id];
    return `<a class="frq-card" href="#q/${f.id}">
      <div class="frq-card-top">${typePill(f.type)}</div>
      <div class="frq-card-title">${f.title}</div>
      <div class="frq-card-foot"><span class="muted">${TYPES[f.type].name} · ${total(f)} pts</span>${b != null ? `<span class="frq-best ${b / total(f) >= 0.7 ? 'good' : ''}">Best ${b}/${total(f)}</span>` : ''}</div></a>`;
  }

  function questionHTML(f, k) {
    return `<article class="frq-q" data-id="${f.id}">
      <div class="frq-q-head">${k != null ? `<span class="frq-num">${k + 1}</span>` : ''}<div><div class="frq-kicker">${typePill(f.type)} ${TYPES[f.type].name} · ${total(f)} points · ${esc(uname(f.unit))}</div><h2>${f.title}</h2></div></div>
      <div class="frq-stem">${f.stem}</div>${f.fig ? `<div class="frq-fig">${f.fig}</div>` : ''}
      ${f.parts.map((p, i) => `<section class="frq-part" data-p="${i}">
        <div class="frq-part-q"><span class="frq-label">${p.label}</span><div>${p.q}<span class="frq-pts">${p.points} ${p.points === 1 ? 'pt' : 'pts'}</span></div></div>
        ${p.fig ? `<div class="frq-fig">${p.fig}</div>` : ''}
        <textarea class="frq-ans" rows="4" placeholder="Your answer. For sketches and diagrams, draw on paper." data-k="${f.id}|${i}">${esc(S.a[f.id + '|' + i] || '')}</textarea>
        <div class="frq-guide" hidden>
          <div class="frq-model"><div class="frq-gt">Model answer</div>${p.answer}</div>
          <div class="frq-rubric"><div class="frq-gt">Scoring guide <span class="muted">· tick each point you earned</span></div>
          ${p.rubric.map((r, j) => `<label class="frq-crit"><input type="checkbox" data-c="${f.id}|${i}|${j}" data-pts="${r.pts}" ${(S.pts[f.id] || {})[i + '|' + j] ? 'checked' : ''}><span class="frq-cpts">${r.pts}</span><span>${r.text}</span></label>`).join('')}</div>
        </div></section>`).join('')}
      <div class="frq-score-bar" hidden><span>Your score</span><b class="frq-score" data-score="${f.id}">0</b><span class="muted">/ ${total(f)}</span><button class="btn small" type="button" data-clear="${f.id}">Clear ticks</button></div>
    </article>`;
  }

  function scoreOf(f) {
    const got = S.pts[f.id] || {};
    return f.parts.reduce((a, p, i) => a + p.rubric.reduce((b, r, j) => b + (got[i + '|' + j] ? r.pts : 0), 0), 0);
  }
  function refreshScore(root, f) {
    const sc = scoreOf(f);
    const el = root.querySelector(`[data-score="${f.id}"]`);
    if (el) el.textContent = sc;
    if (Object.keys(S.pts[f.id] || {}).length) { S.best[f.id] = Math.max(S.best[f.id] || 0, sc); }
    save(S);
    return sc;
  }

  function wire(root, list, onScore) {
    root.addEventListener('input', (e) => {
      const t = e.target.closest('.frq-ans');
      if (t) { S.a[t.dataset.k] = t.value; save(S); }
    });
    root.addEventListener('change', (e) => {
      const c = e.target.closest('input[data-c]');
      if (!c) return;
      const [id, i, j] = c.dataset.c.split('|');
      S.pts[id] = S.pts[id] || {};
      if (c.checked) S.pts[id][i + '|' + j] = 1; else delete S.pts[id][i + '|' + j];
      refreshScore(root, BY[id]);
      if (onScore) onScore();
    });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-clear]');
      if (!b) return;
      S.pts[b.dataset.clear] = {}; save(S);
      root.querySelectorAll(`input[data-c^="${b.dataset.clear}|"]`).forEach((x) => { x.checked = false; });
      refreshScore(root, BY[b.dataset.clear]);
      if (onScore) onScore();
    });
    list.forEach((f) => refreshScore(root, f));
  }
  function reveal(root) {
    root.querySelectorAll('.frq-guide, .frq-score-bar').forEach((g) => { g.hidden = false; });
    root.classList.add('scoring');
    PR.math(root);
  }

  function fmtTime(s) { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); }
  function clock(el, seconds, onEnd) {
    stopTimer();
    const end = Date.now() + seconds * 1000;
    const tick = () => { const left = (end - Date.now()) / 1000; el.textContent = fmtTime(left); el.classList.toggle('low', left < 300); if (left <= 0) { stopTimer(); el.textContent = '0:00'; if (onEnd) onEnd(); } };
    tick(); timer = setInterval(tick, 1000);
  }

  // ---------- views ----------
  let filter = 'all';
  function viewHome(el) {
    const shown = sorted.filter((f) => filter === 'all' || f.unit === +filter);
    const done = ALL.filter((f) => S.best[f.id] != null);
    el.innerHTML = `<section class="hero frq-hero"><h1>Free-response practice</h1>
      <p>AP Physics 2–style free-response questions for electrostatics, circuits, magnetism and thermodynamics, with the four question types the exam uses. Write your answers, then open the scoring guide, tick the points you earned, and your score adds up. Answers and scores are saved in this browser.</p></section>
      <div class="frq-types">${TORDER.map((t) => `<div class="frq-type">${typePill(t)}<div><b>${TYPES[t].name}</b> <span class="muted">· ${TYPES[t].pts} pts</span><div class="muted">${TYPES[t].what}</div></div></div>`).join('')}</div>
      <section class="card frq-exam-cta"><div><h2>Timed practice exam</h2><p class="muted">One question of each type, 100 minutes on the clock, like the real free-response section (${TORDER.map((t) => TYPES[t].pts).reduce((a, b) => a + b)} points). Score it yourself at the end.</p>
      <div class="frq-exam-units"><span class="muted">Units:</span>${UNITS.map((u) => `<label><input type="checkbox" data-eu="${u}" checked> ${esc(uname(u))}</label>`).join('')}</div></div>
      <button class="btn primary" type="button" data-exam>Start a practice exam</button></section>
      ${S.exams.length ? `<p class="muted frq-history">Past exams: ${S.exams.slice(-5).map((x) => `<span class="mono">${x.score}/${x.of}</span>`).join(' · ')}</p>` : ''}
      <div class="frq-filter" role="tablist">${['all', ...UNITS].map((u) => `<button type="button" role="tab" data-f="${u}" aria-selected="${String(filter) === String(u)}">${u === 'all' ? 'All units' : esc(uname(u))}</button>`).join('')}</div>
      <p class="muted frq-count">${shown.length} questions · ${done.length} of ${ALL.length} scored</p>
      ${(filter === 'all' ? UNITS : [+filter]).map((u) => `<h2 class="frq-unit-h">${esc(PR.unitName(u))}</h2><div class="frq-grid">${shown.filter((f) => f.unit === u).map(card).join('')}</div>`).join('')}
      <section class="card frq-how"><h2>How to score yourself</h2><ul>
        <li>Answer every part fully before you open the guide. On the real exam you must show your work and justify claims in words.</li>
        <li>Award a point only if your answer says what the criterion asks for. A correct number without the required reasoning does not earn a reasoning point.</li>
        <li>If you made an early mistake, later parts can still earn points when they are correct for your earlier answer ("consistent with part (a)"), unless the guide says otherwise.</li>
        <li>Sketch parts: draw on paper, then compare with the model sketch.</li></ul></section>`;
    PR.math(el);
    el.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.f; viewHome(el); }));
    el.querySelector('[data-exam]').addEventListener('click', () => {
      const us = [...el.querySelectorAll('[data-eu]:checked')].map((c) => +c.dataset.eu);
      const pool = ALL.filter((f) => us.includes(f.unit));
      const pick = TORDER.map((t) => { const c = pool.filter((f) => f.type === t); return c.length ? c[Math.floor(Math.random() * c.length)] : null; }).filter(Boolean);
      if (!pick.length) return;
      location.hash = 'exam/' + pick.map((f) => f.id).join(',');
    });
  }

  function viewQuestion(el, f) {
    const i = sorted.indexOf(f), prev = sorted[i - 1], next = sorted[i + 1];
    el.innerHTML = `<div class="frq-crumbs"><a href="#">Free-response practice</a> / ${esc(uname(f.unit))}</div>
      <div class="frq-toolbar"><span class="muted">Suggested time: ${TYPES[f.type].min} minutes</span><button class="btn small" type="button" data-timer>Start a ${TYPES[f.type].min}-minute timer</button><span class="frq-clock mono" hidden></span></div>
      ${questionHTML(f)}
      <div class="frq-actions"><button class="btn primary" type="button" data-reveal>Show the scoring guide</button></div>
      <div class="lesson-nav">${prev ? `<a href="#q/${prev.id}"><small>← Previous</small>${prev.title}</a>` : '<span></span>'}${next ? `<a href="#q/${next.id}" style="text-align:right"><small>Next →</small>${next.title}</a>` : '<span></span>'}</div>`;
    PR.math(el);
    wire(el, [f]);
    const btn = el.querySelector('[data-reveal]');
    btn.addEventListener('click', () => { reveal(el); btn.parentElement.remove(); stopTimer(); el.querySelector('.frq-guide').scrollIntoView({ block: 'center' }); });
    el.querySelector('[data-timer]').addEventListener('click', (e) => { const c = el.querySelector('.frq-clock'); c.hidden = false; e.target.remove(); clock(c, TYPES[f.type].min * 60); });
  }

  function viewExam(el, ids) {
    const list = ids.map((id) => BY[id]).filter(Boolean);
    const of = list.reduce((a, f) => a + total(f), 0);
    // fresh attempt: clear previous answers and ticks for these questions
    list.forEach((f) => { delete S.pts[f.id]; f.parts.forEach((_, i) => { delete S.a[f.id + '|' + i]; }); });
    save(S);
    el.innerHTML = `<div class="frq-crumbs"><a href="#">Free-response practice</a> / Practice exam</div>
      <div class="frq-exam-bar"><div><b>Practice exam</b> <span class="muted">· ${list.length} questions · ${of} points</span></div><span class="frq-clock mono" data-clock></span><button class="btn primary small" type="button" data-finish>Finish and score</button></div>
      ${list.map((f, k) => questionHTML(f, k)).join('')}
      <div class="frq-exam-total" hidden><div class="frq-pct"><b data-total>0</b><small>/ ${of}</small></div><div><b>Tick the points you earned in each scoring guide.</b><div class="muted">Your total updates as you go and is saved when you leave.</div></div></div>`;
    PR.math(el);
    const upd = () => {
      const sc = list.reduce((a, f) => a + scoreOf(f), 0);
      const t = el.querySelector('[data-total]'); if (t) t.textContent = sc;
      const last = S.exams[S.exams.length - 1];
      if (last && last.ids === ids.join(',')) { last.score = sc; save(S); }
    };
    wire(el, list, upd);
    const finish = () => {
      stopTimer();
      reveal(el);
      S.exams.push({ ids: ids.join(','), score: 0, of, day: Date.now() }); save(S);
      el.querySelector('.frq-exam-total').hidden = false;
      const fb = el.querySelector('[data-finish]'); if (fb) fb.remove();
      el.querySelector('.frq-q').scrollIntoView({ block: 'start' });
    };
    el.querySelector('[data-finish]').addEventListener('click', finish);
    clock(el.querySelector('[data-clock]'), 100 * 60, finish);
  }

  function render() {
    stopTimer();
    const el = main();
    const h = decodeURIComponent(location.hash.slice(1));
    const [kind, arg] = h.split('/');
    if (kind === 'q' && BY[arg]) viewQuestion(el, BY[arg]);
    else if (kind === 'exam' && arg) viewExam(el, arg.split(','));
    else viewHome(el);
    window.scrollTo(0, 0);
  }
  function start() { if (!main()) return; window.addEventListener('hashchange', render); render(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  return { ALL, TYPES, render, scoreOf };
})();
