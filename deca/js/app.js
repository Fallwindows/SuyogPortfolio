/* DECA Hospitality guide: blueprint table, quiz, flashcards, glossary, TOC highlight */
(function () {
  "use strict";
  var DH = window.DH;
  function $(id) { return document.getElementById(id); }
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
  function store(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; }
  }

  /* ---------- blueprint ---------- */
  var tbody = document.querySelector("#bpTable tbody");
  var max = Math.max.apply(null, DH.blueprint.map(function (r) { return r[2]; }));
  DH.blueprint.forEach(function (r) {
    var tr = el("tr");
    tr.appendChild(el("td", null, r[0]));
    [1, 2, 3].forEach(function (i) { tr.appendChild(el("td", "n", String(r[i]))); });
    var td = el("td");
    var bar = el("div", "bar");
    bar.style.width = (r[2] / max * 100) + "%";
    td.appendChild(bar);
    tr.appendChild(td);
    tbody.appendChild(tr);
  });

  /* ---------- quiz ---------- */
  var areaSel = $("quizArea");
  var areas = [];
  DH.questions.forEach(function (q) { if (areas.indexOf(q.t) < 0) areas.push(q.t); });
  areas.forEach(function (a) {
    var n = DH.questions.filter(function (q) { return q.t === a; }).length;
    var o = el("option", null, a + " (" + n + ")");
    o.value = a;
    areaSel.appendChild(o);
  });
  areaSel.options[0].textContent = "All areas (" + DH.questions.length + ")";

  var deck = [], idx = 0, score = 0, answered = false;
  function bestKey() { return "deca-hosp-best-" + areaSel.value; }
  function showBest() {
    var b = store(bestKey());
    $("quizBest").textContent = b ? "Best: " + b : "";
  }
  areaSel.addEventListener("change", showBest);
  showBest();

  function startQuiz() {
    var area = areaSel.value;
    deck = shuffle(DH.questions.filter(function (q) { return area === "all" || q.t === area; }).slice());
    idx = 0; score = 0;
    $("quizBox").hidden = false;
    renderQ();
    $("quizBox").scrollIntoView({ block: "nearest" });
  }
  function renderQ() {
    answered = false;
    var q = deck[idx];
    $("qArea").textContent = q.t;
    $("qCount").textContent = "Question " + (idx + 1) + " of " + deck.length;
    $("qText").textContent = q.q;
    $("qExplain").hidden = true;
    $("qNext").hidden = true;
    $("qScore").textContent = "Score: " + score + " / " + idx;
    var box = $("qChoices");
    box.textContent = "";
    var order = shuffle(q.c.map(function (_, i) { return i; }));
    order.forEach(function (ci, k) {
      var b = el("button", "choice", String.fromCharCode(65 + k) + ". " + q.c[ci]);
      b.type = "button";
      b.dataset.ci = ci;
      b.addEventListener("click", function () { answer(ci); });
      box.appendChild(b);
    });
  }
  function answer(ci) {
    if (answered) return;
    answered = true;
    var q = deck[idx];
    var right = ci === q.a;
    if (right) score++;
    Array.prototype.forEach.call($("qChoices").children, function (b) {
      var c = Number(b.dataset.ci);
      b.disabled = true;
      if (c === q.a) b.classList.add("right");
      else if (c === ci) b.classList.add("wrong");
    });
    var ex = $("qExplain");
    ex.textContent = (right ? "Correct. " : "Not quite. ") + q.e;
    ex.hidden = false;
    $("qScore").textContent = "Score: " + score + " / " + (idx + 1);
    var next = $("qNext");
    next.hidden = false;
    next.textContent = idx + 1 < deck.length ? "Next →" : "Finish";
    next.focus();
  }
  function nextQ() {
    if (idx + 1 < deck.length) { idx++; renderQ(); return; }
    var pct = Math.round(score / deck.length * 100);
    var prev = store(bestKey());
    var prevPct = prev ? parseInt(prev.split("(")[1], 10) : -1;
    if (pct > prevPct) store(bestKey(), score + "/" + deck.length + " (" + pct + "%)");
    showBest();
    $("qArea").textContent = "Done";
    $("qCount").textContent = "";
    $("qText").textContent = "You scored " + score + " out of " + deck.length + " (" + pct + "%).";
    $("qChoices").textContent = "";
    $("qExplain").hidden = true;
    $("qNext").hidden = true;
    $("qScore").textContent = pct >= 80 ? "Strong. Try another area or restart for a new order." : "Reread the topic notes for your misses, then try again.";
  }
  $("quizStart").addEventListener("click", startQuiz);
  $("qNext").addEventListener("click", nextQ);

  /* ---------- flashcards ---------- */
  var cards = DH.flash.slice(), fi = 0, flipped = false;
  var card = $("flashCard");
  function renderCard() {
    card.textContent = "";
    var c = cards[fi];
    if (flipped) card.appendChild(el("div", "back", c[1]));
    else card.appendChild(el("b", null, c[0]));
    $("flashCount").textContent = (fi + 1) + " / " + cards.length + (flipped ? " · back" : " · front");
  }
  function move(d) { fi = (fi + d + cards.length) % cards.length; flipped = false; renderCard(); }
  card.addEventListener("click", function () { flipped = !flipped; renderCard(); });
  card.addEventListener("keydown", function (e) {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); flipped = !flipped; renderCard(); }
    else if (e.key === "ArrowRight") move(1);
    else if (e.key === "ArrowLeft") move(-1);
  });
  $("flashPrev").addEventListener("click", function () { move(-1); });
  $("flashNext").addEventListener("click", function () { move(1); });
  $("flashShuffle").addEventListener("click", function () { shuffle(cards); fi = 0; flipped = false; renderCard(); });
  renderCard();

  /* ---------- glossary ---------- */
  var gloss = DH.flash.concat(DH.glossaryExtra).slice().sort(function (a, b) {
    return a[0].toLowerCase().localeCompare(b[0].toLowerCase());
  });
  var list = $("glossList");
  function renderGloss(f) {
    f = (f || "").toLowerCase().trim();
    list.textContent = "";
    gloss.forEach(function (g) {
      if (f && (g[0] + " " + g[1]).toLowerCase().indexOf(f) < 0) return;
      var item = el("div", "gloss-item");
      item.appendChild(el("b", null, g[0]));
      item.appendChild(el("span", null, g[1]));
      list.appendChild(item);
    });
    if (!list.children.length) list.appendChild(el("p", "note", "No matching terms."));
  }
  $("glossSearch").addEventListener("input", function (e) { renderGloss(e.target.value); });
  renderGloss("");

  /* ---------- TOC highlight ---------- */
  var links = Array.prototype.slice.call(document.querySelectorAll("#toc a"));
  var targets = links.map(function (a) { return document.querySelector(a.getAttribute("href")); });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var i = targets.indexOf(en.target);
        links.forEach(function (l) { l.classList.remove("active"); });
        if (i >= 0) links[i].classList.add("active");
      });
    }, { rootMargin: "-80px 0px -70% 0px" });
    targets.forEach(function (t) { if (t) io.observe(t); });
  }
})();
