/* Denní hry na mapě Česka: Denní mapa, Kde to je?, Erb dne, Ze vzduchu.
   Data jsou v <script id="denni-data"> (vyrábí tools-src/denni/build.py). Stav se ukládá jen v prohlížeči. */
(function () {
  "use strict";
  function shareBox(box, text, url, c, what) {
    if (window.hejtmanShareBox) window.hejtmanShareBox(box, text, url, c, what);
    else document.addEventListener("DOMContentLoaded", function () { window.hejtmanShareBox(box, text, url, c, what); });
  }
  function ready(fn) {
    if (window.hejtmanShareBox) fn(); else document.addEventListener("DOMContentLoaded", fn);
  }
  var root = document.getElementById("denni");
  var dataEl = document.getElementById("denni-data");
  if (!root || !dataEl) return;
  var D = JSON.parse(dataEl.textContent);
  var MAXT = 6, RADIUS = D.radius || 12;
  var q = function (s) { return root.querySelector(s); };
  var NS = "http://www.w3.org/2000/svg";
  var sv = function (t, a) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); return e; };
  var fmtKm = function (km) { return km < 10 ? km.toLocaleString("cs-CZ", { maximumFractionDigits: 1 }) : String(Math.round(km)); };

  /* ---------- den podle českého času ---------- */
  function pragueDate(d) {
    var p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit" }).format(d || new Date());
    return p; // RRRR-MM-DD
  }
  function dayNumber(iso) {
    var a = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
    var s = Date.UTC(+D.start.slice(0, 4), +D.start.slice(5, 7) - 1, +D.start.slice(8, 10));
    return Math.max(1, Math.round((a - s) / 864e5) + 1);
  }
  var today = dayNumber(pragueDate());
  var params = new URLSearchParams(location.search);
  var day = today;
  if (params.has("den")) { var w = parseInt(params.get("den"), 10); if (w >= 1 && w <= today) day = w; }
  /* Výzva od kamaráda: ?v=<den>.<barvy tipů>. Odkaz nese jen číslo dne a barvy tipů (1 zelená až 4 červená),
     žádné jméno ani souřadnice. Platí jen dohraná hra: končí trefou, nebo má šest tipů. */
  var vm = /^(\d{1,4})\.((?:[2-4]{0,5}1)|(?:[2-4]{6}))$/.exec(params.get("v") || "");
  if (vm && (+vm[1] < 1 || +vm[1] > today)) vm = null;
  if (vm) day = +vm[1];
  var item = D.items[D.order[(day - 1) % D.order.length]];

  /* ---------- projekce mapy (stejná jako v kraje.json) ---------- */
  var K = Math.cos(49.8 * Math.PI / 180), LON0 = 12.05, LAT1 = 51.10, S = 1000 / ((18.90 - 12.05) * K);
  var proj = function (la, lo) { return [(lo - LON0) * K * S, (LAT1 - la) * S]; };
  var unproj = function (x, y) { return [LAT1 - y / S, x / (K * S) + LON0]; };
  var rad = Math.PI / 180;
  function dist(a, b) {
    var dl = (b[0] - a[0]) * rad, dn = (b[1] - a[1]) * rad;
    var h = Math.pow(Math.sin(dl / 2), 2) + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.pow(Math.sin(dn / 2), 2);
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
  function bearing(a, b) {
    var y = Math.sin((b[1] - a[1]) * rad) * Math.cos(b[0] * rad);
    var x = Math.cos(a[0] * rad) * Math.sin(b[0] * rad) - Math.sin(a[0] * rad) * Math.cos(b[0] * rad) * Math.cos((b[1] - a[1]) * rad);
    return (Math.atan2(y, x) / rad + 360) % 360;
  }
  function dest(la, lo, brg, km) { // bod ve vzdálenosti km a směru brg od [la, lo]
    var d = km / 6371, t = brg * rad, p1 = la * rad;
    var p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(t));
    var l2 = lo * rad + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    return [p2 / rad, l2 / rad];
  }
  var ARROWS = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];
  var DIRS = ["na sever", "na severovýchod", "na východ", "na jihovýchod", "na jih", "na jihozápad", "na západ", "na severozápad"];
  var oct = function (b) { return Math.round(b / 45) % 8; };
  function grade(km) {
    if (km <= RADIUS) return { sq: "🟩", cls: "g1", word: "Trefa" };
    if (km <= 50) return { sq: "🟨", cls: "g2", word: "Blízko" };
    if (km <= 120) return { sq: "🟧", cls: "g3", word: "Daleko" };
    return { sq: "🟥", cls: "g4", word: "Úplně jinde" };
  }

  /* ---------- uložený stav ---------- */
  var KEY = "hejtman:" + D.slug + ":";
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) { /* soukromý režim */ } }
  };
  var guesses = store.get("den-" + day, []);
  // Kdo už hrál, nepotřebuje úvodní vysvětlení: hra je hned nahoře.
  if ((store.get("stats", {}).played || 0) > 0) document.body.classList.add("d-back");
  var done = false, won = false;
  var gradeDigit = function (km) { return km <= RADIUS ? 1 : km <= 50 ? 2 : km <= 120 ? 3 : 4; };
  var myDigits = function () { return guesses.map(function (g) { return gradeDigit(g[2]); }).join(""); };
  var rival = store.get("vyzva-" + day, null);
  if (typeof rival !== "string" || !/^(?:[2-4]{0,5}1|[2-4]{6})$/.test(rival)) rival = null;
  if (vm && vm[2] !== myDigits()) { rival = vm[2]; store.set("vyzva-" + day, rival); } // vlastní odkaz není výzva
  var rivalScore = function () { return /1$/.test(rival) ? rival.length : 7; }; // 7 = nenašel

  /* ---------- mapa: zoom, posun, špendlík ---------- */
  var map = q("svg.dmapa");
  var H = +map.getAttribute("data-h");
  var full = { x: 0, y: 0, w: 1000, h: H };
  var vb = { x: 0, y: 0, w: 1000, h: H };
  var marks = sv("g", { "class": "marks" });
  var pinG = sv("g", { "class": "pin" });
  map.appendChild(marks); map.appendChild(pinG);
  var pending = null, freshArc = false;
  function applyVB() {
    vb.w = Math.min(full.w, Math.max(full.w / 6, vb.w)); vb.h = vb.w * H / 1000;
    vb.x = Math.min(full.w - vb.w, Math.max(0, vb.x)); vb.y = Math.min(full.h - vb.h, Math.max(0, vb.y));
    map.setAttribute("viewBox", vb.x + " " + vb.y + " " + vb.w + " " + vb.h);
    q("[data-act=out]").disabled = vb.w >= full.w - 0.5;
    q("[data-act=in]").disabled = vb.w <= full.w / 6 + 0.5;
    // Nepřiblížená mapa nechá stránku rolovat prstem; přiblížená se prstem posouvá.
    map.style.touchAction = vb.w >= full.w - 0.5 ? "pan-y" : "none";
    draw();
  }
  function zoomAt(f, cx, cy) {
    if (cx == null) { cx = vb.x + vb.w / 2; cy = vb.y + vb.h / 2; }
    var nw = Math.min(full.w, Math.max(full.w / 6, vb.w / f)), k = nw / vb.w;
    vb.x = cx - (cx - vb.x) * k; vb.y = cy - (cy - vb.y) * k; vb.w = nw; applyVB();
  }
  function toSvg(cx, cy) {
    var r = map.getBoundingClientRect();
    return [vb.x + (cx - r.left) / r.width * vb.w, vb.y + (cy - r.top) / r.height * vb.h];
  }
  var pointers = {}, gesture = null;
  map.addEventListener("pointerdown", function (e) {
    pointers[e.pointerId] = [e.clientX, e.clientY];
    map.setPointerCapture(e.pointerId);
    var ids = Object.keys(pointers);
    if (ids.length === 1) gesture = { type: "tap", sx: e.clientX, sy: e.clientY, vx: vb.x, vy: vb.y };
    else if (ids.length === 2) {
      var a = pointers[ids[0]], b = pointers[ids[1]];
      gesture = { type: "pinch", d: Math.hypot(a[0] - b[0], a[1] - b[1]), w: vb.w, c: toSvg((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) };
    }
  });
  map.addEventListener("pointermove", function (e) {
    if (!pointers[e.pointerId] || !gesture) return;
    pointers[e.pointerId] = [e.clientX, e.clientY];
    var r = map.getBoundingClientRect();
    if (gesture.type === "pinch") {
      var ids = Object.keys(pointers); if (ids.length < 2) return;
      var a = pointers[ids[0]], b = pointers[ids[1]];
      var nd = Math.hypot(a[0] - b[0], a[1] - b[1]);
      var nw = gesture.w * gesture.d / nd, k = nw / vb.w;
      vb.x = gesture.c[0] - (gesture.c[0] - vb.x) * k; vb.y = gesture.c[1] - (gesture.c[1] - vb.y) * k; vb.w = nw; applyVB();
      return;
    }
    var dx = e.clientX - gesture.sx, dy = e.clientY - gesture.sy;
    if (gesture.type === "tap" && Math.hypot(dx, dy) > 8) gesture.type = vb.w < full.w - 0.5 ? "pan" : "drag";
    if (gesture.type === "pan") {
      vb.x = gesture.vx - dx / r.width * vb.w; vb.y = gesture.vy - dy / r.height * vb.h; applyVB();
    }
  });
  function up(e) {
    if (!pointers[e.pointerId]) return;
    delete pointers[e.pointerId];
    if (gesture && gesture.type === "tap" && Object.keys(pointers).length === 0 && !done) {
      var p = toSvg(e.clientX, e.clientY); setPending(p[0], p[1]);
    }
    if (Object.keys(pointers).length === 0) gesture = null;
  }
  map.addEventListener("pointerup", up);
  map.addEventListener("pointercancel", function (e) { delete pointers[e.pointerId]; gesture = null; });
  map.addEventListener("dblclick", function (e) { e.preventDefault(); });
  map.addEventListener("keydown", function (e) {
    if (done) return;
    var step = (e.shiftKey ? 40 : 10) * vb.w / 1000;
    var p = pending || [vb.x + vb.w / 2, vb.y + vb.h / 2];
    var mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (mv) { e.preventDefault(); setPending(p[0] + mv[0], p[1] + mv[1]); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (pending) confirmGuess(); else setPending(p[0], p[1]); }
    else if (e.key === "+" || e.key === "=") zoomAt(1.6, p[0], p[1]);
    else if (e.key === "-") zoomAt(1 / 1.6);
  });
  q("[data-act=in]").addEventListener("click", function () { zoomAt(1.6, pending && pending[0], pending && pending[1]); });
  q("[data-act=out]").addEventListener("click", function () { zoomAt(1 / 1.6); });
  q("[data-act=guess]").addEventListener("click", confirmGuess);

  function setPending(x, y) {
    pending = [Math.min(1000, Math.max(0, x)), Math.min(H, Math.max(0, y))];
    var btn = q("[data-act=guess]");
    btn.disabled = false; btn.textContent = "Tipnout sem (" + (guesses.length + 1) + ". pokus)";
    draw();
  }
  function draw() {
    // u = kolik jednotek mapy je jeden pixel obrazovky; značky tak mají na telefonu i počítači stejnou velikost
    var wpx = map.getBoundingClientRect().width || 700;
    var u = vb.w / wpx, fs = (wpx < 520 ? 12.5 : 14) * u;
    marks.innerHTML = ""; pinG.innerHTML = "";
    // Oblouk ukazuje, kde hledané místo leží: ve vzdálenosti tipu a v oznámeném směru (osmina kruhu).
    // Hráč tak nemusí odhadovat kilometry na mapě bez měřítka.
    if (!done) guesses.forEach(function (g, i) {
      var c = oct(g[3]) * 45, pts = [];
      for (var a = -22.5; a <= 22.5; a += 2.5) { var dd = dest(g[0], g[1], c + a, g[2]), pp = proj(dd[0], dd[1]); pts.push(pp[0].toFixed(1) + "," + pp[1].toFixed(1)); }
      var last = i === guesses.length - 1;
      marks.appendChild(sv("path", { d: "M" + pts.join("L"), "clip-path": "url(#czclip)", "class": "arc " + grade(g[2]).cls + (last ? " last" + (freshArc ? " new" : "") : "") }));
    });
    guesses.forEach(function (g, i) {
      var p = proj(g[0], g[1]), gr = grade(g[2]);
      marks.appendChild(sv("circle", { cx: p[0], cy: p[1], r: 6.5 * u, "class": "gm " + gr.cls }));
      var right = p[0] > vb.x + vb.w * 0.72;
      var t = sv("text", { x: p[0] + (right ? -10 : 10) * u, y: p[1] + fs * 0.35, "font-size": fs, "class": "gl", "text-anchor": right ? "end" : "start" });
      t.textContent = (i + 1) + ". " + fmtKm(g[2]) + " km"; marks.appendChild(t);
    });
    if (done) {
      var p = proj(item.la, item.lo);
      marks.appendChild(sv("circle", { cx: p[0], cy: p[1], r: (RADIUS / 111.2 * S), "class": "zone" }));
      marks.appendChild(sv("circle", { cx: p[0], cy: p[1], r: 5 * u, "class": "tgt" }));
      var low = p[1] - vb.y < 40 * u;
      var t2 = sv("text", { x: Math.min(vb.x + vb.w - 70 * u, Math.max(vb.x + 70 * u, p[0])), y: p[1] + (low ? 26 : -14) * u, "font-size": fs * 1.15, "class": "tl" });
      t2.textContent = item.n; marks.appendChild(t2);
    } else if (pending) {
      var x = pending[0], y = pending[1];
      pinG.appendChild(sv("circle", { cx: x, cy: y, r: 8 * u, "class": "pc" }));
      pinG.appendChild(sv("path", { d: "M" + (x - 14 * u) + "," + y + "h" + (28 * u) + "M" + x + "," + (y - 14 * u) + "v" + (28 * u), "class": "px" }));
    }
  }
  window.addEventListener("resize", draw);

  /* ---------- obrázek (fotka, znak, letecký snímek) ---------- */
  var pic = q(".dpic"), img = pic && pic.querySelector("img"), credit = q(".dcredit");
  var ZOOM = [4.2, 3.1, 2.3, 1.7, 1.3, 1, 1];
  function wms(level) {
    var half = D.okna[Math.min(level, D.okna.length - 1)];
    var x = item.lo * 20037508.34 / 180;
    var y = Math.log(Math.tan((90 + item.la) * Math.PI / 360)) * 6378137;
    var hx = half * 1000 / Math.cos(item.la * rad), hy = hx * 3 / 4;
    return D.wms + "?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=0&STYLES=&CRS=EPSG:3857&FORMAT=image/jpeg&WIDTH=800&HEIGHT=600&BBOX=" +
      [x - hx, y - hy, x + hx, y + hy].map(function (v) { return v.toFixed(0); }).join(",");
  }
  function setupPic() {
    if (!pic) return;
    var fail = function () { pic.classList.add("err"); pic.querySelector(".ph").textContent = "Obrázek se teď nepodařilo načíst. Hrát můžeš dál, nápovědy pomohou."; };
    img.addEventListener("load", function () { pic.classList.add("ok"); pic.classList.remove("err"); });
    if (D.mode === "vzduch") {
      img.onerror = fail;
      credit.innerHTML = 'Ortofoto: <a href="https://geoportal.cuzk.gov.cz/" target="_blank" rel="noopener">© ČÚZK</a>, licence <a href="https://creativecommons.org/licenses/by/4.0/deed.cs" target="_blank" rel="noopener">CC BY 4.0</a>';
      return;
    }
    var srcs = item.img.slice(), i = 0;
    img.onerror = function () { i++; if (i < srcs.length) img.src = srcs[i]; else fail(); };
    img.src = srcs[0];
    credit.innerHTML = (D.mode === "erb" ? "Znak: " : "Foto: ") + esc(item.aut) + ", " +
      (item.licUrl ? '<a href="' + esc(item.licUrl) + '" target="_blank" rel="noopener">' + esc(item.lic) + "</a>" : esc(item.lic)) + ", Wikimedia Commons";
  }
  function updatePic() {
    if (!pic) return;
    var level = done ? MAXT : guesses.length;
    if (D.mode === "foto") {
      var z = ZOOM[level];
      img.style.transform = "scale(" + z + ")";
      q(".dzoom").textContent = z > 1 ? "Výřez " + Math.round(100 / z) + " % fotky" : "Celá fotka";
    } else if (D.mode === "vzduch") {
      var lv = done ? D.okna.length - 1 : Math.min(level, D.okna.length - 1);
      var u = wms(lv);
      if (img.getAttribute("src") !== u) { pic.classList.remove("ok"); img.src = u; }
      q(".dzoom").textContent = "Šířka záběru " + (D.okna[lv] * 2).toLocaleString("cs-CZ") + " km";
      if (!done && lv + 1 < D.okna.length) { var pre = new Image(); pre.src = wms(lv + 1); }
    }
    if (done && item.src) credit.innerHTML += ' · <a href="' + esc(item.src) + '" target="_blank" rel="noopener">zdroj</a>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- nápovědy ---------- */
  function hint() {
    var m = guesses.length, h = [];
    if (D.mode === "erb") {
      if (m >= 1) h.push(item.kraj);
      if (m >= 2) h.push("začíná na „" + item.n.charAt(0) + "“, " + item.n.replace(/[\s-]/g, "").length + " písmen");
      if (m >= 4) h.push(item.n.split("").map(function (c, i) { return i === 0 || /[\s-]/.test(c) || i % 3 === 0 ? c : "_"; }).join(" "));
    } else {
      if (m >= 2) h.push(item.kraj);
      if (m >= 4 && item.near) h.push(item.near);
      if (m >= 3 && item.tip) h.push(item.tip);
    }
    return h.length ? "Nápověda: " + h.join(" · ") : "";
  }

  /* ---------- hra ---------- */
  function confirmGuess() {
    if (!pending || done) return;
    var ll = unproj(pending[0], pending[1]);
    var km = dist(ll, [item.la, item.lo]);
    guesses.push([+ll[0].toFixed(4), +ll[1].toFixed(4), km, bearing(ll, [item.la, item.lo])]);
    store.set("den-" + day, guesses);
    pending = null;
    render(true);
  }
  function render(fresh) {
    var last = guesses[guesses.length - 1];
    won = !!last && last[2] <= RADIUS;
    done = won || guesses.length >= MAXT;
    var slots = root.querySelectorAll(".dtries li");
    slots.forEach(function (li, i) {
      var g = guesses[i];
      li.className = g ? grade(g[2]).cls : "";
      li.textContent = g ? (g[2] <= RADIUS ? "✓" : ARROWS[oct(g[3])]) : "";
      li.setAttribute("aria-label", g ? (i + 1) + ". pokus: " + (g[2] <= RADIUS ? "trefa" : fmtKm(g[2]) + " km " + DIRS[oct(g[3])]) : (i + 1) + ". pokus");
    });
    var list = q(".dlist");
    list.innerHTML = guesses.map(function (g, i) {
      return "<li><span>" + (i + 1) + ". tip</span><span>" + (g[2] <= RADIUS ? "Trefa!" : fmtKm(g[2]) + " km " + DIRS[oct(g[3])]) + "</span></li>";
    }).join("");
    var fb = q(".dfeed");
    fb.textContent = last && !done ? grade(last[2]).word + ": " + fmtKm(last[2]) + " km " + DIRS[oct(last[3])] + ". Hledej na oblouku." : "";
    freshArc = !!fresh; renderRival();
    root.classList.toggle("is-done", done);
    q(".dhint").textContent = done ? "" : hint();
    var btn = q("[data-act=guess]");
    btn.disabled = true;
    btn.textContent = done ? "Hotovo" : "Klepni na mapu, kam tipuješ";
    q(".dplay").hidden = done;
    draw(); updatePic(); freshArc = false;
    if (done) finish(fresh);
    else if (fresh && window.matchMedia("(max-width:820px)").matches) q(pic ? ".dleft" : ".dpanel").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- výzva, série, čtyřboj ---------- */
  function renderRival() {
    var el = document.querySelector(".dvyzva"); if (!el) return;
    if (!rival || done) { el.hidden = true; return; }
    var t = rivalScore();
    el.innerHTML = "<strong>Máš výzvu.</strong>" +
      '<span class="dsq" aria-hidden="true">' + rival.split("").map(function (d) { return '<i class="g' + d + '"></i>'; }).join("") + "</span> " +
      "<span>" + (t === 7 ? "Soupeř tohle místo na šest pokusů nenašel. Najdeš ho?" : t === 1 ? "Soupeř to trefil napoprvé. Vyrovnáš to?" : "Soupeř to trefil na " + t + ". pokus. Dáš to líp?") + "</span>";
    // Kdo přišel z výzvy, má ji vidět jako první věc na stránce.
    var h1 = document.querySelector(".page-h1");
    if (h1 && el.parentNode !== h1.parentNode) h1.parentNode.insertBefore(el, h1);
    el.hidden = false;
  }
  function dayState(slug, d) { // dohraný den: { won, n }, jinak null
    try {
      var g = JSON.parse(localStorage.getItem("hejtman:" + slug + ":den-" + d) || "[]");
      if (!g.length) return null;
      if (g[g.length - 1][2] <= RADIUS) return { won: true, n: g.length };
      return g.length >= MAXT ? { won: false, n: g.length } : null;
    } catch (e) { return null; }
  }
  var WD = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];
  function weekRow() { // tento týden od pondělí: trefa s počtem pokusů, prohra, nebo prázdný den
    var s0 = Date.UTC(+D.start.slice(0, 4), +D.start.slice(5, 7) - 1, +D.start.slice(8, 10));
    var mon = today - (new Date(s0 + (today - 1) * 864e5).getUTCDay() + 6) % 7, h = "";
    for (var d = mon; d < mon + 7; d++) {
      var st = d >= 1 && d <= today ? dayState(D.slug, d) : null;
      h += '<li class="' + (st ? (st.won ? "w" : "l") : "") + (d === today ? " now" : "") + '"><span>' + WD[d - mon] + "</span><b>" + (st ? (st.won ? st.n : "×") : "") + "</b></li>";
    }
    return '<ol class="dweek" aria-label="Tento týden">' + h + "</ol>";
  }
  var dny = function (n) { return n === 1 ? "1 den" : n >= 2 && n <= 4 ? n + " dny" : n + " dní"; };
  function seal(txt, cls) { // vosková pečeť s číslem pokusu, motiv z ikony hry
    var pts = [];
    for (var i = 0; i < 96; i++) { var a = i / 96 * 2 * Math.PI, r = 29 + 2.2 * Math.cos(a * 12); pts.push((32 + r * Math.cos(a)).toFixed(1) + "," + (32 + r * Math.sin(a)).toFixed(1)); }
    return '<svg class="dseal ' + cls + '" viewBox="0 0 64 64" width="72" height="72" aria-hidden="true"><polygon points="' + pts.join(" ") + '"/><circle cx="32" cy="32" r="21.5"/><text x="32" y="43" text-anchor="middle">' + txt + "</text></svg>";
  }

  function finish(fresh) {
    var stats = store.get("stats", { played: 0, wins: 0, streak: 0, best: 0, last: 0, dist: [0, 0, 0, 0, 0, 0, 0] });
    if (fresh && stats.lastDay !== day && day === today) {
      stats.played++; stats.lastDay = day;
      if (won) { stats.wins++; stats.streak = stats.last === day - 1 ? stats.streak + 1 : 1; stats.best = Math.max(stats.best, stats.streak); stats.dist[guesses.length - 1]++; }
      else { stats.streak = 0; stats.dist[6]++; }
      stats.last = won ? day : stats.last;
      store.set("stats", stats);
    }
    var n = guesses.length;
    var squares = guesses.map(function (g) { return grade(g[2]).sq; }).join("");
    var best = Math.min.apply(null, guesses.map(function (g) { return g[2]; }));
    // Sdílený text je zároveň výzva: odkaz nese výsledek, příjemce uvidí, co má překonat.
    var text = "Hejtman · " + D.name + " #" + day + "\n" + squares + " " + (won ? n : "X") + "/" + MAXT + "\n" +
      (won ? (n === 1 ? "Vyrovnáš to?" : "Dáš to líp?") : "Nejblíž " + fmtKm(best) + " km. Dáš to ty?");
    var url = D.url + "vyzva/" + (won ? n : "x") + "/?v=" + day + "." + myDigits();

    var duel = "";
    if (rival) {
      var mine = won ? n : 7, their = rivalScore(), dt, dc;
      if (mine < their) { dc = "win"; dt = their === 7 ? "Souboj je tvůj. Soupeř místo nenašel, ty máš " + mine + "/6." : "Souboj je tvůj: " + mine + "/6 proti " + their + "/6."; }
      else if (mine === their) { dc = "tie"; dt = mine === 7 ? "Remíza. Místo nenašel nikdo z vás." : "Remíza: oba " + mine + "/6."; }
      else { dc = "loss"; dt = mine === 7 ? "Souboj vyhrál soupeř, trefil na " + their + ". pokus." : "Souboj vyhrál soupeř: " + their + "/6 proti tvým " + mine + "/6."; }
      duel = '<p class="dduel ' + dc + '">' + dt + " Pošli výsledek zpátky.</p>";
    }

    // Čtyřboj: víc denních her dohromady (jen když je jich zapnuto víc než jedna). Trefa napoprvé je za 6 bodů, každý další pokus o bod míň.
    var cDone = 0, cPts = 0, chips = "";
    (D.hry || []).forEach(function (h) {
      var st = dayState(h[0], today);
      if (st) { cDone++; cPts += st.won ? 7 - st.n : 0; }
      if (!st) chips += '<a href="/' + h[0] + '/">' + esc(h[1]) + "</a>";
    });
    var cAll = (D.hry || []).length;
    var ctyr = cDone >= cAll
      ? '<p class="dctyr-t">Čtyřboj je hotový: <strong>' + cPts + " z " + cAll * 6 + ' bodů</strong>. <a href="/denni-hry/#ctyrboj">Sdílet čtyřboj</a></p>'
      : '<p class="dctyr-t">Dnešní čtyřboj: ' + cDone + " ze " + cAll + " her, zatím <strong>" + cPts + (cPts === 1 ? " bod" : cPts >= 2 && cPts <= 4 ? " body" : " bodů") + "</strong>. Zbývá:</p>";

    var maxD = Math.max.apply(null, stats.dist.concat([1]));
    var bars = stats.dist.map(function (c, i) {
      var mine = won ? i === n - 1 : i === 6;
      return '<li class="' + (mine ? (won ? "me" : "me x") : "") + '"><span>' + (i < 6 ? i + 1 : "×") + '</span><b style="width:' + Math.max(8, c / maxD * 100) + '%">' + c + "</b></li>";
    }).join("");
    var end = q(".dend");
    end.innerHTML =
      '<div class="dres">' + seal(won ? n : "×", (won ? "" : "lost") + (fresh ? " stamp" : "")) +
        '<div><p class="dend-t">' + (won ? (n === 1 ? "Napoprvé!" : "Trefa na " + n + ". pokus") : "Tentokrát to nevyšlo") + "</p>" +
        '<p class="dres-p">' + esc(item.n) + ", " + esc(item.kraj) + "</p></div></div>" +
      duel +
      '<div class="dshare" data-share></div>' +
      (day === today
        ? '<div class="dstreak"><p class="dstreak-t">' + (stats.streak > 0 ? "Série: <strong>" + dny(stats.streak) + "</strong> v řadě" : "Dnes bez trefy, série začíná zítra znovu.") + "</p>" + weekRow() + "</div>" +
          (cAll > 1 ? '<div class="dctyr">' + ctyr + (cDone < cAll ? '<p class="dmore-l">' + chips + "</p>" : "") + "</div>" : "") +
          '<p class="dnext">Další ' + esc(D.unit) + ' za <strong data-el="cd"></strong>.</p>'
        : '<p class="dnext">Tohle je starší kolo. <a href="' + location.pathname + '">Zahraj si dnešní</a></p>') +
      '<div class="dapp" data-app hidden><p>' + (day === today ? "Další kolo je až zítra. " : "") + 'V aplikaci <strong>Hejtman</strong> hraješ hned: tipuješ na mapě a odpovídáš na otázky z dějin a zeměpisu, o kraje proti kamarádům i živým soupeřům. Zdarma.</p></div>' +
      '<details class="dstat"><summary>Statistiky</summary>' +
        '<dl class="dstats"><div><dt>Odehráno</dt><dd>' + stats.played + "</dd></div><div><dt>Výhry</dt><dd>" + (stats.played ? Math.round(stats.wins / stats.played * 100) : 0) + ' %</dd></div><div><dt>Série</dt><dd>' + stats.streak + "</dd></div><div><dt>Nejdelší</dt><dd>" + stats.best + "</dd></div></dl>" +
        '<p class="dsub">Na kolik pokusů hádáš</p><ol class="dbars">' + bars + "</ol></details>";
    ready(function () { // tlačítka obchodů už web.js označil kampaní
      var st = document.querySelector(".kviz-cta .stores"), app = end.querySelector("[data-app]");
      if (st && app) { app.appendChild(st.cloneNode(true)); app.hidden = false; }
    });
    end.hidden = false;
    shareBox(end.querySelector("[data-share]"), text, url, D.slug, { share: "Vyzvat kamarády", copy: "Zkopírovat výzvu" });
    tickCountdown();
    if (fresh) end.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  function tickCountdown() {
    var el = q("[data-el=cd]"); if (!el) return;
    var now = new Date();
    var parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Prague", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(now);
    var g = function (t) { return +parts.find(function (p) { return p.type === t; }).value; };
    var left = 86400 - (g("hour") * 3600 + g("minute") * 60 + g("second"));
    var hh = Math.floor(left / 3600), mm = Math.floor(left % 3600 / 60), ss = left % 60;
    el.textContent = hh + ":" + String(mm).padStart(2, "0") + ":" + String(ss).padStart(2, "0");
    if (left <= 1) setTimeout(function () { location.reload(); }, 1500);
    setTimeout(tickCountdown, 1000);
  }

  /* ---------- archiv: posledních 14 dní ---------- */
  var arch = q(".darch");
  if (arch && today > 1) {
    var links = [];
    for (var d = today; d >= Math.max(1, today - 13); d--) {
      var g = store.get("den-" + d, []);
      var st = g.length ? (g[g.length - 1][2] <= RADIUS ? "✓" : g.length >= MAXT ? "×" : "…") : "";
      links.push('<a href="?den=' + d + '"' + (d === day ? ' aria-current="true"' : "") + ">#" + d + (st ? " " + st : "") + "</a>");
    }
    arch.innerHTML = "<span>Předchozí dny:</span> " + links.join(" ");
  }

  if (D.ask.indexOf("{n}") >= 0) q(".dask").innerHTML = esc(D.ask).replace("{n}", "<strong>" + esc(item.n) + "</strong>");
  q(".dnum").textContent = "Kolo " + day + (day === today ? "" : " (archiv)");
  root.hidden = false;
  var ns = document.getElementById("denni-noscript"); if (ns) ns.hidden = true;
  setupPic(); applyVB(); render(false);
})();
