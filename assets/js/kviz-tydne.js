/* Kvíz týdne: sada podle týdne (od pondělí, český čas), promítání pro moderátora, tisk a kopírování. */
(function () {
  "use strict";
  function shareBox(box, text, url, c, what) {
    if (window.hejtmanShareBox) window.hejtmanShareBox(box, text, url, c, what);
    else document.addEventListener("DOMContentLoaded", function () { window.hejtmanShareBox(box, text, url, c, what); });
  }
  var root = document.getElementById("kt"), el = document.getElementById("kt-data");
  if (!root || !el) return;
  var D = JSON.parse(el.textContent);
  var $ = function (n) { return document.querySelector('[data-el="' + n + '"]'); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  var iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  var utc = function (s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); };
  var current = Math.max(1, Math.floor((utc(iso) - utc(D.start)) / 864e5 / 7) + 1);
  var params = new URLSearchParams(location.search);
  var week = current;
  if (params.has("tyden")) { var w = parseInt(params.get("tyden"), 10); if (w >= 1 && w <= current) week = w; }
  var set = D.weeks[(week - 1) % D.weeks.length];
  var all = set.q.concat([set.r]);

  $("week").textContent = "Týden " + week + " · " + set.name + (week === current ? "" : " (archiv)");
  $("list").innerHTML = set.q.map(function (x) {
    return '<li><p class="q">' + esc(x[0]) + '</p><details><summary>Odpověď</summary><p><strong>' + esc(x[1]) + "</strong>. " + esc(x[2]) + "</p></details></li>";
  }).join("");
  $("roz").innerHTML = "<strong>Rozstřel:</strong> " + esc(set.r[0]) + ' <details class="inl"><summary>Odpověď</summary> <strong>' + esc(set.r[1]) + "</strong></details>";
  if (current > 1) {
    var links = [];
    for (var k = current; k >= Math.max(1, current - 7); k--) links.push('<a href="?tyden=' + k + '"' + (k === week ? ' aria-current="true"' : "") + ">" + k + "</a>");
    $("arch").innerHTML = "Předchozí týdny: " + links.join(" ");
  }
  shareBox(root.querySelector("[data-share]"), "Kvíz týdne na Hejtmanovi: " + set.name + ", 10 otázek a rozstřel. Dáme to dneska?", D.url, "kviz-tydne", "pozvánku");

  /* tisk: list pro týmy + klíč */
  $("print").innerHTML =
    '<section class="sheet"><h1>Kvíz týdne · ' + esc(set.name) + '</h1><p>Tým: ______________________________ &nbsp; Body: ______</p>' +
    set.q.map(function (_, n) { return '<div class="line">' + (n + 1) + ".</div>"; }).join("") +
    '<div class="line">Rozstřel:</div><p class="sm">Otázky: hejtman.eu/kviz-tydne · Týden ' + week + "</p></section>" +
    '<section class="sheet"><h1>Klíč pro moderátora</h1><ol>' +
    set.q.map(function (x) { return "<li>" + esc(x[0]) + " <strong>" + esc(x[1]) + "</strong><br><small>" + esc(x[2]) + "</small></li>"; }).join("") +
    "</ol><p><strong>Rozstřel:</strong> " + esc(set.r[0]) + " <strong>" + esc(set.r[1]) + "</strong></p></section>";
  root.querySelector("[data-act=print]").addEventListener("click", function () { window.print(); });

  root.querySelector("[data-act=copy]").addEventListener("click", function () {
    var t = "Kvíz týdne · " + set.name + " (hejtman.eu/kviz-tydne)\n\n" + set.q.map(function (x, n) { return (n + 1) + ". " + x[0]; }).join("\n") +
      "\nRozstřel: " + set.r[0] + "\n\nOdpovědi:\n" + set.q.map(function (x, n) { return (n + 1) + ". " + x[1]; }).join("\n") + "\nRozstřel: " + set.r[1];
    var ok = function () { $("note").textContent = "Otázky i odpovědi jsou ve schránce."; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { $("note").textContent = "Kopírování prohlížeč nepovolil."; });
  });

  /* promítání */
  var box = $("showbox"), mi = 0, rev = false, cd = null, lastFocus = null;
  function paint() {
    var x = all[mi];
    $("sn").textContent = mi < set.q.length ? "Otázka " + (mi + 1) + " z " + set.q.length : "Rozstřel";
    $("sq").textContent = x[0];
    $("sa").innerHTML = rev ? esc(x[1]) + "<small>" + esc(x[2]) + "</small>" : "";
    $("st").textContent = "";
    clearInterval(cd);
    box.querySelector("[data-act=reveal]").textContent = rev ? "Skrýt odpověď" : "Ukázat odpověď";
    box.querySelector("[data-act=prev]").disabled = mi === 0;
    box.querySelector("[data-act=next]").disabled = mi === all.length - 1;
  }
  function open() {
    lastFocus = document.activeElement; mi = 0; rev = false; box.hidden = false; document.body.classList.add("kt-on"); paint();
    box.querySelector("[data-act=next]").focus();
    if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
  }
  function close() {
    box.hidden = true; document.body.classList.remove("kt-on"); clearInterval(cd);
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
    if (lastFocus) lastFocus.focus();
  }
  root.querySelector("[data-act=show]").addEventListener("click", open);
  box.addEventListener("click", function (e) {
    var a = e.target.closest("[data-act]"); if (!a) return;
    var act = a.getAttribute("data-act");
    if (act === "close") close();
    if (act === "next" && mi < all.length - 1) { mi++; rev = false; paint(); }
    if (act === "prev" && mi > 0) { mi--; rev = false; paint(); }
    if (act === "reveal") { rev = !rev; paint(); }
    if (act === "timer") {
      var s = 30; clearInterval(cd); $("st").textContent = "Zbývá 30 s";
      cd = setInterval(function () { s--; $("st").textContent = s > 0 ? "Zbývá " + s + " s" : "Čas! Tužky dolů."; if (s <= 0) clearInterval(cd); }, 1000);
    }
  });
  document.addEventListener("keydown", function (e) {
    if (box.hidden) return;
    if (e.key === "ArrowRight") box.querySelector("[data-act=next]").click();
    else if (e.key === "ArrowLeft") box.querySelector("[data-act=prev]").click();
    else if (e.key === " ") { e.preventDefault(); box.querySelector("[data-act=reveal]").click(); }
    else if (e.key === "Escape") close();
  });
})();
