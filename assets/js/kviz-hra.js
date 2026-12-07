/* Hratelný kvíz: otázky jedna po druhé, výsledek s hodností a sdílením.
   Data jsou v <script id="kviz-data">, statický seznam otázek pod hrou zůstává pro vyhledávače. */
(function () {
  "use strict";
  var host = document.getElementById("hra");
  var dataEl = document.getElementById("kviz-data");
  if (!host || !dataEl) return;
  var D = JSON.parse(dataEl.textContent);
  var L = ["A", "B", "C", "D"];
  var i = 0, score = 0, order = [];
  host.hidden = false;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function start() {
    i = 0; score = 0;
    order = D.q.map(function (_, k) { return k; });
    for (var k = order.length - 1; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)); var t = order[k]; order[k] = order[j]; order[j] = t; }
    show();
    host.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function show() {
    var q = D.q[order[i]];
    host.innerHTML = "";
    var top = el("div", "hra-top");
    top.appendChild(el("span", "hra-n", "Otázka " + (i + 1) + " / " + D.q.length));
    top.appendChild(el("span", "hra-s", "Správně: " + score));
    host.appendChild(top);
    var bar = el("div", "hra-bar"); var fill = el("span"); fill.style.width = (i / D.q.length * 100) + "%"; bar.appendChild(fill); host.appendChild(bar);
    host.appendChild(el("p", "hra-q", q.q));
    var opts = el("div", "hra-opts");
    q.o.forEach(function (text, k) {
      var b = el("button", "hra-opt");
      b.type = "button";
      b.appendChild(el("b", null, L[k]));
      b.appendChild(el("span", null, text));
      b.addEventListener("click", function () { answer(k, opts, q); });
      opts.appendChild(b);
    });
    host.appendChild(opts);
    var first = opts.querySelector("button");
    if (first && i > 0) first.focus({ preventScroll: true });
  }

  function answer(k, opts, q) {
    var buttons = opts.querySelectorAll("button");
    buttons.forEach(function (b, n) {
      b.disabled = true;
      if (n === q.ok) b.classList.add("ok");
      else if (n === k) b.classList.add("bad");
    });
    var right = k === q.ok;
    if (right) score++;
    var fb = el("div", "hra-fb " + (right ? "ok" : "bad"));
    fb.appendChild(el("strong", null, right ? "Správně! " : "Vedle. Správně je " + L[q.ok] + ") " + q.o[q.ok] + ". "));
    fb.appendChild(document.createTextNode(q.f));
    host.appendChild(fb);
    var next = el("button", "btn", i + 1 < D.q.length ? "Další otázka" : "Ukázat výsledek");
    next.type = "button";
    next.addEventListener("click", function () { i++; if (i < D.q.length) show(); else end(); });
    host.appendChild(next);
    next.focus({ preventScroll: true });
    host.querySelector(".hra-s").textContent = "Správně: " + score;
  }

  function end() {
    var r = window.hejtmanRank ? window.hejtmanRank(score / D.q.length) : ["", ""];
    host.innerHTML = "";
    var box = el("div", "hra-end");
    box.appendChild(el("p", "hra-kicker", "Tvůj výsledek"));
    box.appendChild(el("p", "hra-score", score + " / " + D.q.length));
    box.appendChild(el("p", "hra-rank", "Hodnost: " + r[0]));
    box.appendChild(el("p", "hra-verdict", r[1]));
    // Sdílení: náhled textu, WhatsApp, Facebook, X, Messenger a kopírování (web.js)
    var sh = el("div", "hra-share");
    box.appendChild(sh);
    window.hejtmanShareBox(sh, "Hejtman · " + D.share + "\n" + score + "/" + D.q.length + " · hodnost " + r[0] + "\nDáš víc?", D.url, (D.url.split("/").filter(Boolean).pop() || "kviz"));
    var row = el("div", "hra-row");
    var again = el("button", "btn ghost", "Hrát znovu");
    again.type = "button";
    again.addEventListener("click", start);
    row.appendChild(again);
    box.appendChild(row);
    var cta = el("p", "hra-app");
    cta.innerHTML = "Ve hře <strong>Hejtman</strong> rozhodují takové otázky o dobytí krajů proti živým soupeřům.";
    box.appendChild(cta);
    var stores = document.querySelector(".kviz-cta .stores");
    if (stores) box.appendChild(stores.cloneNode(true));
    host.appendChild(box);
  }

  host.addEventListener("click", function (e) {
    var t = e.target.closest("[data-act='start']");
    if (t) start();
  });
})();
