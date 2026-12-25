/* Měření návštěvnosti bez cookies (Umami Cloud, umami.is): nic neukládá do prohlížeče, proto nepotřebuje lištu.
   ID webu je v Umami → Settings → Websites → Edit → Website ID. Prázdné = nic se nenačte.
   Měří jen ostrý web, ne náhledy ani localhost. Kliknutí do App Storu a Google Play se počítá jako událost „Do obchodu“. */
(function () {
  "use strict";
  var UMAMI_WEBSITE_ID = "392ddf92-5a32-407b-bf29-406c8ba4395f";
  if (!UMAMI_WEBSITE_ID || location.hostname !== "hejtman.eu") return;
  var um = document.createElement("script");
  um.defer = true;
  um.src = "https://cloud.umami.is/script.js";
  um.setAttribute("data-website-id", UMAMI_WEBSITE_ID);
  um.setAttribute("data-domains", "hejtman.eu");
  // Adresa pozvánky (/p/?k=KOD) nese osobní kód hráče: do měření jde jen /p/ bez parametrů.
  // Kód přímo v cestě (/p/KOD končí na stránce 404) se neměří vůbec.
  if (/^\/p(\/|$)/.test(location.pathname)) {
    if (!/^\/p\/?(index\.html)?$/.test(location.pathname)) return;
    um.setAttribute("data-exclude-search", "true");
    um.setAttribute("data-exclude-hash", "true");
  }
  document.head.appendChild(um);

  // Kliknutí na hru v prohlížeči.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="https://hra.hejtman.eu"]');
    if (!a || !window.umami || typeof window.umami.track !== "function") return;
    window.umami.track("Hrát v prohlížeči", { stranka: location.pathname.split("/").filter(Boolean)[0] || "uvod" });
  });

  // Kliknutí do obchodu: kolik lidí z webu odešlo stáhnout hru a z které stránky.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href*="play.google.com"], a[href*="apps.apple.com"]');
    if (!a || !window.umami || typeof window.umami.track !== "function") return;
    var stranka = location.pathname.split("/").filter(Boolean)[0] || "uvod";
    window.umami.track("Do obchodu", { obchod: /apps\.apple\.com/.test(a.href) ? "App Store" : "Google Play", stranka: stranka });
  });
})();
