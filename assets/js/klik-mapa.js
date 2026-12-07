/* Klikací slepé mapy na čas: státy Evropy a řeky Česka. Data v <script id="kmapa-data">. */
(function () {
  "use strict";
  function shareBox(box, text, url, c) {
    if (window.hejtmanShareBox) window.hejtmanShareBox(box, text, url, c);
    else document.addEventListener("DOMContentLoaded", function () { window.hejtmanShareBox(box, text, url, c); });
  }
  var root = document.getElementById("kmapa"), el = document.getElementById("kmapa-data");
  if (!root || !el) return;
  var D = JSON.parse(el.textContent), kind = root.getAttribute("data-kind");
  var svg = root.querySelector("svg");
  var $ = function (n) { return root.querySelector('[data-el="' + n + '"]'); };
  var NS = "http://www.w3.org/2000/svg";
  var shapes = {};
  root.querySelectorAll("[data-id]").forEach(function (s) { shapes[s.getAttribute("data-id")] = s; });
  var names = {}; D.targets.forEach(function (t) { names[t.id] = t.n; });
  var count = D.modes[0][1], order = [], i = 0, ok = 0, miss = 0, t0 = 0, timer = null, lock = false, running = false;
  var fmt = function (s) { return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

  /* Volba počtu */
  var modes = root.querySelector(".km-modes");
  if (D.modes.length > 1) {
    D.modes.forEach(function (m, k) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = m[0]; b.setAttribute("aria-pressed", k === 0);
      b.addEventListener("click", function () {
        count = m[1]; modes.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); start();
      });
      modes.appendChild(b);
    });
  }

  /* Malé státy: kroužek, aby se do nich dalo trefit i na telefonu */
  if (kind === "evropa") {
    requestAnimationFrame(function () {
      D.targets.forEach(function (t) {
        var s = shapes[t.id]; if (!s) return;
        var bb = s.getBBox();
        if (bb.width * bb.height < 1300) {
          var c = document.createElementNS(NS, "circle");
          c.setAttribute("cx", bb.x + bb.width / 2); c.setAttribute("cy", bb.y + bb.height / 2);
          c.setAttribute("r", Math.min(13, Math.max(9, Math.max(bb.width, bb.height) / 2 + 3)));
          c.setAttribute("class", "ring"); c.setAttribute("data-ring", t.id);
          svg.appendChild(c);
        }
      });
    });
  }

  function idOf(target) {
    var n = target.closest("[data-ring]");
    if (n) return n.getAttribute("data-ring");
    n = target.closest("[data-id]");
    return n ? n.getAttribute("data-id") : null;
  }
  svg.addEventListener("click", function (e) {
    var id = idOf(e.target);
    if (id && names[id]) pick(id);
  });
  if (kind === "reky") {
    svg.addEventListener("mouseover", function (e) { var g = e.target.closest(".rv"); if (g) g.classList.add("hov"); });
    svg.addEventListener("mouseout", function (e) { var g = e.target.closest(".rv"); if (g) g.classList.remove("hov"); });
  }

  function mark(id, cls) {
    var s = shapes[id]; if (s) s.classList.add(cls);
    var r = svg.querySelector('[data-ring="' + id + '"]'); if (r) r.classList.add(cls);
    if (kind === "reky") label(id);
  }
  function flash(id) {
    var s = shapes[id]; if (!s) return;
    s.classList.add("miss"); setTimeout(function () { s.classList.remove("miss"); }, 700);
  }
  function label(id) {
    var g = shapes[id], p = g.querySelector(".rvis"), L = p.getTotalLength();
    var kr = svg.querySelectorAll(".kraj"), pt = p.getPointAtLength(L / 2);
    var fr = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8];
    for (var k = 0; k < fr.length; k++) {
      var c = p.getPointAtLength(L * fr[k]), sp = svg.createSVGPoint(); sp.x = c.x; sp.y = c.y;
      if (Array.prototype.some.call(kr, function (x) { return x.isPointInFill(sp); })) { pt = c; break; }
    }
    var t = document.createElementNS(NS, "text");
    t.setAttribute("x", pt.x + 6); t.setAttribute("y", pt.y - 6); t.setAttribute("class", "rlab"); t.textContent = names[id];
    svg.querySelector(".labels").appendChild(t);
  }

  function start() {
    running = true; lock = false;
    var pool = D.targets.map(function (t) { return t.id; });
    for (var k = pool.length - 1; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)); var x = pool[k]; pool[k] = pool[j]; pool[j] = x; }
    order = pool.slice(0, count); i = 0; ok = 0; miss = 0;
    Object.keys(shapes).forEach(function (id) { shapes[id].classList.remove("good", "show", "miss"); });
    svg.querySelectorAll(".ring").forEach(function (r) { r.classList.remove("good", "show"); });
    var lb = svg.querySelector(".labels"); if (lb) lb.innerHTML = "";
    $("end").hidden = true;
    root.querySelector("[data-act=start]").textContent = "Začít znovu";
    clearInterval(timer); t0 = Date.now();
    timer = setInterval(function () { $("time").textContent = fmt(Math.round((Date.now() - t0) / 1000)); }, 500);
    show();
  }
  function show() {
    $("prompt").innerHTML = "Najdi: <strong>" + names[order[i]] + "</strong>";
    $("ok").textContent = ok + " z " + order.length;
    $("feed").textContent = ""; $("feed").className = "km-feed";
  }
  function pick(id) {
    if (!running || lock) return;
    var want = order[i];
    if (id === want) {
      if (miss === 0) ok++;
      mark(want, miss === 0 ? "good" : "show");
      $("feed").textContent = miss === 0 ? "Správně!" : "Ano, tady."; $("feed").className = "km-feed ok";
      next(500);
    } else {
      miss++; flash(id);
      $("feed").textContent = "Tohle je " + names[id] + "."; $("feed").className = "km-feed bad";
      if (miss >= 2) { mark(want, "show"); $("feed").textContent = "Tohle je " + names[id] + ". " + names[want] + " teď svítí žlutě."; next(1500); }
    }
    $("ok").textContent = ok + " z " + order.length;
  }
  function next(delay) {
    lock = true;
    setTimeout(function () { lock = false; miss = 0; i++; if (i < order.length) show(); else end(); }, delay);
  }
  function end() {
    running = false; clearInterval(timer);
    var sec = Math.round((Date.now() - t0) / 1000);
    $("prompt").textContent = "Hotovo!";
    var text = "Hejtman · " + D.title + "\n" + ok + " z " + order.length + " " + D.unit + " napoprvé za " + fmt(sec);
    var e = $("end");
    e.innerHTML = '<p class="dend-t">' + ok + " z " + order.length + " napoprvé · " + fmt(sec) + '</p><div data-share></div>';
    e.hidden = false;
    shareBox(e.querySelector("[data-share]"), text, D.url, D.slug);
    e.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  root.querySelector("[data-act=start]").addEventListener("click", start);
})();
