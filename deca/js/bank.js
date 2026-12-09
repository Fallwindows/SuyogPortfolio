/* DECA Hospitality question bank: practice, mock exam, missed review */
(function () {
  "use strict";
  var DH = window.DH;
  var BANK = DH.bank;
  function $(id) { return document.getElementById(id); }
  function hide(id) { $(id).classList.add("hidden"); }
  function unhide(id) { $(id).classList.remove("hidden"); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------- per-question stats in localStorage ---------- */
  var KEY = PR.key("bank");
  var stats = {};
  try { stats = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { stats = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(stats)); } catch (e) {} }
  function record(q, right) {
    var s = stats[q.id] || { n: 0, c: 0, w: 0 };
    s.n++; if (right) s.c++;
    s.w = right ? 0 : 1; // 1 = last attempt wrong
    stats[q.id] = s;
    save();
  }
  function missed() { return BANK.filter(function (q) { return stats[q.id] && stats[q.id].w; }); }

  /* ---------- areas in blueprint order ---------- */
  var weight = {};
  DH.blueprint.forEach(function (r) { weight[r[0]] = r[2]; });
  var areas = [];
  BANK.forEach(function (q) { if (areas.indexOf(q.t) < 0) areas.push(q.t); });
  areas.sort(function (a, b) { return (weight[b] || 0) - (weight[a] || 0) || a.localeCompare(b); });

  $("bankTotal").textContent = BANK.length;
  areas.forEach(function (a) {
    var o = el("option", null, a + " (" + BANK.filter(function (q) { return q.t === a; }).length + ")");
    o.value = a;
    $("areaSel").appendChild(o);
  });

  function renderStats() {
    var tb = document.querySelector("#statTable tbody");
    tb.textContent = "";
    var tn = 0, tc = 0;
    areas.forEach(function (a) {
      var qs = BANK.filter(function (q) { return q.t === a; });
      var n = 0, c = 0;
      qs.forEach(function (q) { var s = stats[q.id]; if (s) { n += s.n; c += s.c; } });
      tn += n; tc += c;
      var tr = el("tr");
      tr.appendChild(el("td", null, a));
      tr.appendChild(el("td", "n", String(qs.length)));
      tr.appendChild(el("td", "n", String(n)));
      tr.appendChild(el("td", "n", String(c)));
      var td = el("td");
      if (n) {
        var pct = Math.round(c / n * 100);
        var bar = el("div", "wbar"); bar.style.width = pct + "%";
        if (pct < 70) bar.style.background = "var(--warn)";
        td.appendChild(bar);
        td.appendChild(el("span", "muted", pct + "%"));
      } else td.appendChild(el("span", "muted", "—"));
      tr.appendChild(td);
      tb.appendChild(tr);
    });
    var tr = el("tr");
    tr.appendChild(el("th", null, "Total"));
    tr.appendChild(el("th", "n", String(BANK.length)));
    tr.appendChild(el("th", "n", String(tn)));
    tr.appendChild(el("th", "n", String(tc)));
    tr.appendChild(el("th", null, tn ? Math.round(tc / tn * 100) + "%" : "—"));
    tb.appendChild(tr);
    $("missedCount").textContent = missed().length;
  }

  function mode() { return document.querySelector("input[name=mode]:checked").value; }
  function updateNote() {
    var m = mode();
    $("areaSel").disabled = m === "exam";
    $("setupNote").textContent = m === "exam"
      ? "Mock exam ignores the area filter and samples every area in proportion to the state-level blueprint. Pace yourself at under a minute per question."
      : m === "missed" ? "Get a missed question right and it drops off this list." : "";
  }
  Array.prototype.forEach.call(document.querySelectorAll("input[name=mode]"), function (r) {
    r.addEventListener("change", updateNote);
  });

  /* ---------- build a run ---------- */
  function blueprintSample(n) {
    var pool = {};
    areas.forEach(function (a) { pool[a] = shuffle(BANK.filter(function (q) { return q.t === a; })); });
    var total = areas.reduce(function (s, a) { return s + (weight[a] || 1); }, 0);
    var picks = [], rema = [];
    areas.forEach(function (a) {
      var exact = n * (weight[a] || 1) / total;
      var k = Math.min(Math.floor(exact), pool[a].length);
      picks = picks.concat(pool[a].splice(0, k));
      rema.push([exact - Math.floor(exact), a]);
    });
    rema.sort(function (x, y) { return y[0] - x[0]; });
    var i = 0;
    while (picks.length < n && i < rema.length * 4) {
      var a = rema[i % rema.length][1];
      if (pool[a].length) picks.push(pool[a].shift());
      i++;
    }
    return shuffle(picks);
  }

  var run = null, timer = null;
  function start() {
    var m = mode(), len = Number($("lenSel").value), area = $("areaSel").value, qs;
    if (m === "exam") qs = blueprintSample(len || BANK.length);
    else {
      qs = m === "missed" ? missed() : BANK.slice();
      if (area !== "all") qs = qs.filter(function (q) { return q.t === area; });
      qs = shuffle(qs.slice());
      if (len) qs = qs.slice(0, len);
    }
    if (!qs.length) { $("setupNote").textContent = m === "missed" ? "No missed questions in this area. Nice." : "No questions match."; return; }
    run = {
      mode: m, qs: qs, i: 0, t0: Date.now(),
      ans: qs.map(function () { return null; }),
      order: qs.map(function (q) { return shuffle(q.c.map(function (_, k) { return k; })); })
    };
    hide("setup"); hide("stats"); hide("results"); unhide("run");
    clearInterval(timer);
    timer = setInterval(tick, 1000); tick();
    show();
  }
  function tick() {
    if (!run) return;
    var s = Math.floor((Date.now() - run.t0) / 1000);
    $("rTimer").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function show() {
    var q = run.qs[run.i], a = run.ans[run.i], exam = run.mode === "exam";
    var revealed = !exam && a !== null;
    $("rArea").textContent = q.t + (q.pi ? " · " + q.pi : "");
    $("rCount").textContent = (run.i + 1) + " / " + run.qs.length;
    $("rText").textContent = q.q;
    var box = $("rChoices"); box.textContent = "";
    run.order[run.i].forEach(function (ci, k) {
      var b = el("button", null, String.fromCharCode(65 + k) + ". " + q.c[ci]);
      b.type = "button";
      if (revealed) {
        b.disabled = true;
        if (ci === q.a) b.classList.add("right");
        else if (ci === a) b.classList.add("wrong");
      } else if (a === ci) b.classList.add("picked");
      b.addEventListener("click", function () { pick(ci); });
      box.appendChild(b);
    });
    var ex = $("rExplain");
    if (revealed) { ex.textContent = (a === q.a ? "Correct. " : "Not quite. ") + q.e; ex.classList.remove("hidden"); }
    else ex.classList.add("hidden");
    var done = run.ans.filter(function (x) { return x !== null; }).length;
    if (exam) $("rScore").textContent = done + " answered";
    else {
      var right = run.ans.filter(function (x, k) { return x !== null && x === run.qs[k].a; }).length;
      $("rScore").textContent = right + " / " + done + " correct";
    }
    $("rPrev").disabled = run.i === 0;
    $("rNext").textContent = run.i + 1 < run.qs.length ? "Next →" : (exam ? "Submit" : "Finish");
    dots();
  }
  function dots() {
    var d = $("rDots"); d.textContent = "";
    if (run.qs.length > 100) return;
    run.qs.forEach(function (q, k) {
      var b = el("button", null, String(k + 1)); b.type = "button";
      var a = run.ans[k];
      if (k === run.i) b.classList.add("cur");
      if (a !== null) b.classList.add(run.mode === "exam" ? "done" : (a === q.a ? "ok" : "no"));
      b.addEventListener("click", function () { run.i = k; show(); });
      d.appendChild(b);
    });
  }
  function pick(ci) {
    var q = run.qs[run.i];
    if (run.mode === "exam") { run.ans[run.i] = ci; show(); return; }
    if (run.ans[run.i] !== null) return;
    run.ans[run.i] = ci;
    record(q, ci === q.a);
    show();
    $("rNext").focus();
  }
  function next() {
    if (run.i + 1 < run.qs.length) { run.i++; show(); return; }
    if (run.mode === "exam") {
      var blank = run.ans.filter(function (x) { return x === null; }).length;
      if (blank && !window.confirm(blank + " question(s) unanswered. Submit anyway?")) return;
    }
    finish();
  }
  function finish() {
    clearInterval(timer);
    if (run.mode === "exam") run.qs.forEach(function (q, k) { if (run.ans[k] !== null) record(q, run.ans[k] === q.a); });
    var per = {}, right = 0, answered = 0;
    run.qs.forEach(function (q, k) {
      var a = run.ans[k];
      if (run.mode !== "exam" && a === null) return;
      per[q.t] = per[q.t] || [0, 0];
      per[q.t][1]++; answered++;
      if (a === q.a) { per[q.t][0]++; right++; }
    });
    var secs = Math.floor((Date.now() - run.t0) / 1000);
    $("resHead").textContent = "Score: " + right + " / " + answered + (answered ? " (" + Math.round(right / answered * 100) + "%)" : "") +
      " · " + Math.floor(secs / 60) + "m " + (secs % 60) + "s";
    var tb = document.querySelector("#resTable tbody"); tb.textContent = "";
    Object.keys(per).sort(function (a, b) { return per[a][0] / per[a][1] - per[b][0] / per[b][1]; }).forEach(function (a) {
      var tr = el("tr");
      tr.appendChild(el("td", null, a));
      tr.appendChild(el("td", "n", String(per[a][0])));
      tr.appendChild(el("td", "n", String(per[a][1])));
      tr.appendChild(el("td", "n", Math.round(per[a][0] / per[a][1] * 100) + "%"));
      tb.appendChild(tr);
    });
    var rv = $("resReview"); rv.textContent = "";
    var wrong = 0;
    run.qs.forEach(function (q, k) {
      var a = run.ans[k];
      if (a === q.a || (a === null && run.mode !== "exam")) return;
      wrong++;
      var d = el("div", "rev");
      d.appendChild(el("div", "q", q.q));
      d.appendChild(el("div", "yours", "Your answer: " + (a === null ? "(blank)" : q.c[a])));
      d.appendChild(el("div", "right", "Correct: " + q.c[q.a]));
      d.appendChild(el("div", "why", q.e));
      rv.appendChild(d);
    });
    if (!wrong) rv.appendChild(el("p", "muted", "Nothing to review. Every answer was right."));
    hide("run"); unhide("results");
    $("results").scrollIntoView({ block: "start" });
    run = null;
  }
  function backToSetup() {
    clearInterval(timer); run = null;
    hide("run"); hide("results"); unhide("setup"); unhide("stats");
    renderStats();
  }

  $("go").addEventListener("click", start);
  $("rNext").addEventListener("click", next);
  $("rPrev").addEventListener("click", function () { if (run.i) { run.i--; show(); } });
  $("rQuit").addEventListener("click", function () {
    if (run.mode === "exam") { if (window.confirm("Submit the exam now?")) finish(); }
    else finish();
  });
  $("resAgain").addEventListener("click", backToSetup);
  $("resetStats").addEventListener("click", function () {
    if (!window.confirm("Clear all saved answers and accuracy for this bank?")) return;
    stats = {}; save(); renderStats();
  });
  document.addEventListener("keydown", function (e) {
    if (!run || e.target.tagName === "SELECT") return;
    var k = e.key.toUpperCase();
    if ("ABCD".indexOf(k) >= 0 && k.length === 1) {
      var ci = run.order[run.i]["ABCD".indexOf(k)];
      if (ci !== undefined) pick(ci);
    } else if (e.key === "ArrowRight" || e.key === "Enter") { if (e.target.tagName !== "BUTTON" || e.key !== "Enter") next(); }
    else if (e.key === "ArrowLeft" && run.i) { run.i--; show(); }
  });

  var hashArea = decodeURIComponent(location.hash.slice(1));
  if (hashArea && areas.indexOf(hashArea) >= 0) $("areaSel").value = hashArea;
  updateNote();
  renderStats();
})();
