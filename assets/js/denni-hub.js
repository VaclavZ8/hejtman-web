/* Rozcestník denních her: u každé hry dnešní stav a dohromady „denní čtyřboj“.
   Čte jen to, co si hry uložily v prohlížeči (hejtman:<hra>:den-<číslo>). Nic se nikam neposílá. */
(function () {
  "use strict";
  var root = document.getElementById("ctyrboj"), dataEl = document.getElementById("ctyr-data");
  if (!root || !dataEl) return;
  var HRY = JSON.parse(dataEl.textContent); // [[slug, název, znak do sdílení], …]
  var MAXT = 6, RADIUS = 12, start = root.getAttribute("data-start");
  var iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  var utc = function (s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); };
  var today = Math.max(1, Math.round((utc(iso) - utc(start)) / 864e5) + 1);
  var body = function (n) { return n === 1 ? "1 bod" : n >= 2 && n <= 4 ? n + " body" : n + " bodů"; };

  function state(slug) { // { won, n, open } nebo null, když hráč dnes ještě nezačal
    try {
      var g = JSON.parse(localStorage.getItem("hejtman:" + slug + ":den-" + today) || "[]");
      if (!Array.isArray(g) || !g.length) return null;
      var won = g[g.length - 1][2] <= RADIUS;
      return { won: won, n: g.length, open: !won && g.length < MAXT };
    } catch (e) { return null; }
  }

  function render() {
    var done = 0, pts = 0, parts = [];
    HRY.forEach(function (h) {
      var a = root.querySelector('a[data-slug="' + h[0] + '"]'), st = state(h[0]);
      if (!a) return;
      var el = a.querySelector("[data-el=stav]"), cls = "", txt = "Hrát dnešní kolo";
      if (st && st.open) { cls = "open"; txt = "Rozehráno, dohraj to"; }
      else if (st && st.won) { cls = "won"; txt = (st.n === 1 ? "Napoprvé" : st.n + ". pokus") + ", " + body(7 - st.n); done++; pts += 7 - st.n; }
      else if (st) { cls = "lost"; txt = "Nevyšlo, 0 bodů"; done++; }
      a.className = cls;
      if (st && !st.open) a.setAttribute("data-n", st.won ? st.n : "×"); else a.removeAttribute("data-n");
      el.textContent = txt;
      parts.push(h[2] + (st && !st.open ? (st.won ? st.n : "X") : "–") + "/6");
    });
    var sum = root.querySelector("[data-el=sum]"), all = HRY.length;
    sum.textContent = done === 0 ? "Čtyři hry, jedno skóre. Začni kteroukoli." :
      done < all ? done + " ze " + all + " her, zatím " + body(pts) + " z " + all * 6 : "Hotovo: " + body(pts) + " z " + all * 6;
    root.classList.toggle("is-all", done === all);
    var box = root.querySelector("[data-el=share]");
    if (done === all && box.hidden) {
      var text = "Hejtman · Denní čtyřboj #" + today + "\n" + parts.join(" ") + "\n" + body(pts) + " z " + all * 6 + ". Dáš víc?";
      box.hidden = false;
      var go = function () { window.hejtmanShareBox(box, text, "https://hejtman.eu/denni-hry/", "ctyrboj", { share: "Vyzvat kamarády", copy: "Zkopírovat výzvu" }); };
      if (window.hejtmanShareBox) go(); else document.addEventListener("DOMContentLoaded", go);
    }
  }
  render();
  // Návrat tlačítkem zpět z rozehrané hry: stránka se vezme z paměti, stav je potřeba přečíst znovu.
  window.addEventListener("pageshow", function (e) { if (e.persisted) render(); });
})();
