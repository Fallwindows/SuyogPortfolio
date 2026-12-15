// Core-idea repetition: spaced review of the one-line truths in core-ideas.js.
// Each idea sits in a Leitner box 0–5; "Got it" moves it up a box and pushes its next review
// further out, "Not yet" sends it back to box 0 for today. State lives in this browser only.
// Classic script, loaded after pr.js and core-ideas.js: attaches window.PRCore.
window.PRCore = (function () {
  'use strict';
  const IDEAS = window.PR_CORE || [];
  const BY_ID = Object.fromEntries(IDEAS.map((i) => [i.id, i]));
  const GAP = [0, 1, 2, 4, 7, 15]; // days until the next review, by box

  // Days since epoch in the viewer's local time zone.
  function today() {
    const d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(PR.key('core')) || '{}') || {}; } catch (e) { return {}; }
  }
  function save(s) {
    try { localStorage.setItem(PR.key('core'), JSON.stringify(s)); } catch (e) {}
  }
  function seenLessons() {
    try { return new Set(JSON.parse(localStorage.getItem(PR.key('seen')) || '[]')); } catch (e) { return new Set(); }
  }

  const forLesson = (lessonId) => IDEAS.filter((i) => i.lessons.includes(lessonId));
  const forUnit = (unit) => IDEAS.filter((i) => i.unit === unit);

  // An idea joins the review cycle once a lesson that teaches it has been opened.
  function introduce(ids) {
    const s = load(), t = today();
    let changed = false;
    ids.forEach((id) => { if (!s[id]) { s[id] = { box: 0, due: t + 1, n: 0 }; changed = true; } });
    if (changed) save(s);
  }
  // Catch up ideas from lessons opened before this feature existed.
  function sync() {
    const seen = seenLessons();
    introduce(IDEAS.filter((i) => i.lessons.some((l) => seen.has(l))).map((i) => i.id));
  }

  function rate(id, ok) {
    const s = load(), t = today();
    const cur = s[id] || { box: 0, due: t, n: 0 };
    const box = ok ? Math.min(GAP.length - 1, cur.box + 1) : 0;
    s[id] = { box, due: t + (ok ? GAP[box] : 0), n: (cur.n || 0) + 1 };
    save(s);
    updateBadges();
    return s[id];
  }

  // Ideas due now, most overdue first; optionally leave out one lesson's own ideas.
  function due(exceptLesson) {
    const s = load(), t = today();
    return IDEAS.filter((i) => s[i.id] && s[i.id].due <= t && !(exceptLesson && i.lessons.includes(exceptLesson)))
      .sort((a, b) => s[a.id].due - s[b.id].due || s[a.id].box - s[b.id].box);
  }
  const level = (id) => (load()[id] || { box: -1 }).box; // -1 = not met yet

  // ---------- markup ----------
  function card(idea, o = {}) {
    const info = PR.unitInfo(idea.unit);
    return `<div class="recall${o.big ? ' big' : ''}" data-id="${idea.id}">
      ${o.tag === false ? '' : `<div class="recall-tag">${PR.esc(info.course.replace('AP ', ''))} · Unit ${info.n}</div>`}
      <div class="recall-ask">${idea.ask}</div>
      <button class="btn small recall-show" type="button">Say it out loud, then show the answer</button>
      <div class="recall-say">${idea.say}</div>
      <div class="recall-rate"><span class="muted">Did you have it?</span>
        <button class="btn small" type="button" data-ok="1">Got it</button>
        <button class="btn small" type="button" data-ok="0">Not yet</button></div>
      <div class="recall-done muted"></div>
    </div>`;
  }
  function plural(n, w) { return `${n} ${w}${n === 1 ? '' : 's'}`; }
  function whenText(st) {
    const d = st.due - today();
    return d <= 0 ? 'It comes back later today.' : d === 1 ? 'Next review: tomorrow.' : `Next review: in ${d} days.`;
  }

  // Event delegation for every .recall card inside root. onRate(id, ok) is optional.
  function wire(root, onRate) {
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      const c = e.target.closest('.recall');
      if (!b || !c || !root.contains(c)) return;
      if (b.classList.contains('recall-show')) { c.classList.add('shown'); const g = c.querySelector('[data-ok="1"]'); if (g) g.focus(); return; }
      if (b.dataset.ok == null || c.classList.contains('rated')) return;
      const ok = b.dataset.ok === '1';
      const st = rate(c.dataset.id, ok);
      c.classList.add('rated', ok ? 'ok' : 'miss');
      c.querySelector('.recall-done').textContent = (ok ? 'Nice. ' : 'Read it once more, out loud. ') + whenText(st);
      if (onRate) onRate(c.dataset.id, ok);
    });
  }

  // Called by learn.js for each lesson: warm-up before, core ideas at the top, say-it-back at the end.
  function decorate(lesson, body, main) {
    const mine = forLesson(lesson.id);
    const warm = due(lesson.id).slice(0, 3);
    if (warm.length) {
      const w = document.createElement('section');
      w.className = 'core-warm';
      w.innerHTML = `<div class="core-head"><b>Warm-up: ${plural(warm.length, 'idea')} from earlier</b><span class="muted">Answer from memory before you start. Repeating these is what makes them stick.</span></div>${warm.map((i) => card(i)).join('')}`;
      main.insertBefore(w, body);
      wire(w);
    }
    if (mine.length) {
      const top = document.createElement('section');
      top.className = 'core-box';
      top.innerHTML = `<div class="core-head"><b>Core ${mine.length === 1 ? 'idea' : 'ideas'} in this lesson</b><span class="muted">Everything below builds to ${mine.length === 1 ? 'this' : 'these'}. You will be asked to say ${mine.length === 1 ? 'it' : 'them'} back at the end, and again over the next few days.</span></div><ul>${mine.map((i) => `<li>${i.say}</li>`).join('')}</ul>`;
      main.insertBefore(top, body);
      const end = document.createElement('section');
      end.className = 'core-end';
      end.innerHTML = `<h2>Say it back</h2><p class="muted">Cover the lesson. Answer each one out loud, then check.</p>${mine.map((i) => card(i, { tag: false })).join('')}<p class="core-more"><a href="${PR.path}/review.html">Open your review deck →</a></p>`;
      body.after(end);
      wire(end);
      introduce(mine.map((i) => i.id));
    }
    updateBadges();
  }

  // Inline related ideas (used by the duel after a round): statements only, no rating.
  function strip(lessonId) {
    const mine = forLesson(lessonId);
    if (!mine.length) return '';
    return `<div class="core-box compact"><div class="core-head"><b>Core ${mine.length === 1 ? 'idea' : 'ideas'} behind this problem</b></div><ul>${mine.map((i) => `<li>${i.say}</li>`).join('')}</ul></div>`;
  }

  function updateBadges() {
    const n = due().length;
    document.querySelectorAll('[data-review-count]').forEach((el) => { el.textContent = n ? String(n) : ''; el.hidden = !n; });
  }

  sync();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', updateBadges); else updateBadges();

  return { IDEAS, BY_ID, GAP, today, load, forLesson, forUnit, due, level, rate, card, wire, decorate, strip, introduce, sync, updateBadges, plural };
})();
