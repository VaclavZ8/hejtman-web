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
  var dragged = false;
  svg.addEventListener("click", function (e) {
    if (dragged) { dragged = false; return; } // konec posouvání mapy není tip
    var id = idOf(e.target);
    if (id && names[id]) pick(id);
  });

  /* Evropa: přiblížení tlačítky nebo dvěma prsty a posun tažením, aby šly trefit i malé státy na telefonu */
  if (kind === "evropa") {
    var b0 = svg.viewBox.baseVal, full = { w: b0.width, h: b0.height }, vb = { x: 0, y: 0, w: b0.width }, MAXZ = 5;
    var wrap = document.createElement("div"); wrap.className = "km-wrap";
    svg.parentNode.insertBefore(wrap, svg); wrap.appendChild(svg);
    var zb = document.createElement("div"); zb.className = "dzoombtns";
    zb.innerHTML = '<button type="button" data-z="in" aria-label="Přiblížit">+</button><button type="button" data-z="out" aria-label="Oddálit">−</button>';
    wrap.appendChild(zb);
    var tip = document.createElement("p"); tip.className = "km-tip";
    tip.textContent = "Malé státy si přibliž tlačítkem plus nebo dvěma prsty. Přiblíženou mapu posuneš tažením.";
    wrap.parentNode.insertBefore(tip, wrap.nextSibling);
    var apply = function () {
      vb.w = Math.min(full.w, Math.max(full.w / MAXZ, vb.w)); var h = vb.w * full.h / full.w;
      vb.x = Math.min(full.w - vb.w, Math.max(0, vb.x)); vb.y = Math.min(full.h - h, Math.max(0, vb.y));
      svg.setAttribute("viewBox", vb.x + " " + vb.y + " " + vb.w + " " + h);
      var z = vb.w < full.w - 0.5;
      svg.style.touchAction = z ? "none" : "pan-y";
      svg.classList.toggle("zoomed", z);
      zb.querySelector("[data-z=out]").disabled = !z;
      zb.querySelector("[data-z=in]").disabled = vb.w <= full.w / MAXZ + 0.5;
    };
    var toSvg = function (cx, cy) {
      var r = svg.getBoundingClientRect();
      return [vb.x + (cx - r.left) / r.width * vb.w, vb.y + (cy - r.top) / r.height * (vb.w * full.h / full.w)];
    };
    var zoomAt = function (f, c) {
      if (!c) c = [vb.x + vb.w / 2, vb.y + vb.w * full.h / full.w / 2];
      var nw = Math.min(full.w, Math.max(full.w / MAXZ, vb.w / f)), k = nw / vb.w;
      vb.x = c[0] - (c[0] - vb.x) * k; vb.y = c[1] - (c[1] - vb.y) * k; vb.w = nw; apply();
    };
    zb.addEventListener("click", function (e) {
      var b = e.target.closest("[data-z]"); if (b) zoomAt(b.getAttribute("data-z") === "in" ? 1.7 : 1 / 1.7);
    });
    var pts = {}, g = null;
    svg.addEventListener("pointerdown", function (e) {
      pts[e.pointerId] = [e.clientX, e.clientY]; dragged = false;
      var ids = Object.keys(pts);
      if (ids.length === 1) g = { t: "tap", sx: e.clientX, sy: e.clientY, vx: vb.x, vy: vb.y };
      else if (ids.length === 2) {
        var a = pts[ids[0]], b = pts[ids[1]];
        g = { t: "pinch", d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, w: vb.w, c: toSvg((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) };
        dragged = true;
      }
    });
    svg.addEventListener("pointermove", function (e) {
      if (!pts[e.pointerId] || !g) return;
      pts[e.pointerId] = [e.clientX, e.clientY];
      if (g.t === "pinch") {
        var ids = Object.keys(pts); if (ids.length < 2) return;
        var a = pts[ids[0]], b = pts[ids[1]];
        var nw = g.w * g.d / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1), k = nw / vb.w;
        vb.x = g.c[0] - (g.c[0] - vb.x) * k; vb.y = g.c[1] - (g.c[1] - vb.y) * k; vb.w = nw; apply();
        return;
      }
      var dx = e.clientX - g.sx, dy = e.clientY - g.sy, r = svg.getBoundingClientRect();
      if (g.t === "tap" && Math.hypot(dx, dy) > 8 && vb.w < full.w - 0.5) { g.t = "pan"; dragged = true; try { svg.setPointerCapture(e.pointerId); } catch (x) { /* nevadí */ } }
      if (g.t === "pan") { vb.x = g.vx - dx / r.width * vb.w; vb.y = g.vy - dy / r.height * (vb.w * full.h / full.w); apply(); }
    });
    var up = function (e) { delete pts[e.pointerId]; if (!Object.keys(pts).length) g = null; };
    svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
    apply();
  }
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
