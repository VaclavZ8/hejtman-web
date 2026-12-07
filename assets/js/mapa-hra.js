/* Slepá mapa krajů: najdi kraj podle názvu nebo podle krajského města, na čas. */
(function () {
  "use strict";
  var root = document.getElementById("mapa-hra");
  var dataEl = document.getElementById("mapa-data");
  if (!root || !dataEl) return;
  var D = JSON.parse(dataEl.textContent);
  var svg = root.querySelector("svg");
  var $ = function (name) { return root.querySelector('[data-el="' + name + '"]'); };
  var mode = "kraj", order = [], i = 0, score = 0, t0 = 0, timer = null, locked = false, playing = false;

  function byCity(k) { return k.slug === "praha" || k.slug === "stredocesky" ? null : k; }

  function setMode(m) {
    mode = m;
    root.querySelectorAll("[data-mode]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.mode === m)); });
    svg.classList.toggle("show-names", m === "ucit");
    stop();
    $("end").hidden = true;
    $("prompt").innerHTML = m === "ucit"
      ? "Prohlédni si názvy krajů, pak zkus <strong>Najdi kraj</strong>."
      : m === "mesto" ? "Ukaž kraj, jehož krajským městem je zadané město. Klikni na <strong>Spustit</strong>."
      : "Klikni na <strong>Spustit</strong> a hledej kraje na mapě.";
    $("round").textContent = ""; $("time").textContent = "";
  }

  function stop() {
    playing = false; clearInterval(timer);
    svg.querySelectorAll(".kraj").forEach(function (p) { p.classList.remove("ok", "bad", "hint", "done"); });
  }

  function start() {
    if (mode === "ucit") setMode("kraj");
    stop();
    var pool = D.kraje.filter(function (k) { return mode === "kraj" || byCity(k); });
    order = pool.slice();
    for (var k = order.length - 1; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)); var t = order[k]; order[k] = order[j]; order[j] = t; }
    i = 0; score = 0; playing = true; locked = false; t0 = Date.now();
    $("end").hidden = true;
    timer = setInterval(tick, 250);
    ask();
    root.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function tick() { $("time").textContent = "· " + ((Date.now() - t0) / 1000).toFixed(0) + " s"; }

  function ask() {
    var k = order[i];
    $("round").textContent = (i + 1) + " / " + order.length;
    $("prompt").innerHTML = mode === "mesto"
      ? "Ve kterém kraji je krajským městem <strong>" + k.city + "</strong>?"
      : "Klikni na: <strong>" + k.name + "</strong>";
  }

  function pick(slug) {
    if (!playing || locked) return;
    var k = order[i];
    var target = svg.querySelector("#k-" + k.slug);
    var clicked = svg.querySelector("#k-" + slug);
    if (slug === k.slug) {
      score++;
      target.classList.add("ok");
    } else {
      clicked.classList.add("bad");
      target.classList.add("hint");
    }
    locked = true;
    setTimeout(function () {
      clicked.classList.remove("bad");
      target.classList.remove("ok", "hint");
      target.classList.add("done");
      locked = false;
      i++;
      if (i < order.length) ask(); else end();
    }, slug === k.slug ? 450 : 1300);
  }

  function end() {
    playing = false; clearInterval(timer);
    var secs = Math.round((Date.now() - t0) / 1000);
    var r = window.hejtmanRank ? window.hejtmanRank(score / order.length) : ["", ""];
    var box = $("end");
    box.innerHTML = "";
    var p = function (cls, text) { var e = document.createElement("p"); e.className = cls; e.textContent = text; box.appendChild(e); return e; };
    p("hra-kicker", mode === "mesto" ? "Krajská města" : "Kraje ČR");
    p("hra-score", score + " / " + order.length + " za " + secs + " s");
    p("hra-rank", "Hodnost: " + r[0]);
    p("hra-verdict", r[1]);
    var row = document.createElement("div"); row.className = "hra-row";
    var share = document.createElement("button"); share.type = "button"; share.className = "btn"; share.textContent = "Poslat výsledek kamarádům";
    share.addEventListener("click", function () {
      var what = mode === "mesto" ? "krajská města" : "kraje ČR";
      window.hejtmanShare("🗺️ Slepá mapa, " + what + ": " + score + "/" + order.length + " za " + secs + " s. Dáš to rychleji?", D.url, share);
    });
    var again = document.createElement("button"); again.type = "button"; again.className = "btn ghost"; again.textContent = "Hrát znovu";
    again.addEventListener("click", start);
    row.appendChild(share); row.appendChild(again); box.appendChild(row);
    var cta = p("hra-app", "");
    cta.innerHTML = "Ve hře <strong>Hejtman</strong> kraje dobýváš správnými odpověďmi proti živým soupeřům.";
    var stores = document.querySelector(".kviz-cta .stores");
    if (stores) box.appendChild(stores.cloneNode(true));
    box.hidden = false;
    $("prompt").innerHTML = "Hotovo! Zkus to znovu nebo přepni režim.";
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  svg.addEventListener("click", function (e) {
    var path = e.target.closest(".kraj");
    if (path) pick(path.dataset.slug);
  });
  root.addEventListener("click", function (e) {
    var m = e.target.closest("[data-mode]");
    if (m) { setMode(m.dataset.mode); return; }
    var a = e.target.closest("[data-act]");
    if (!a) return;
    if (a.dataset.act === "start") start();
    if (a.dataset.act === "print") { setMode("kraj"); window.print(); }
  });
})();
