/* Společné chování webu: tlačítka obchodů podle zařízení, označení zdroje a sdílení výsledků. */
(function () {
  "use strict";

  // Kampaňové odkazy App Store fungují jen s „provider tokenem“ z App Store Connect
  // (Analytika aplikace → Kampaně → vygenerovat odkaz, číslo za pt=). Prázdné = bez označení.
  var APP_STORE_PROVIDER_TOKEN = "";

  // Měření návštěvnosti bez cookies (Umami Cloud, umami.is): nic neukládá do prohlížeče, proto nepotřebuje lištu.
  // ID webu je v Umami → Settings → Websites → Edit → Website ID. Prázdné = nic se nenačte.
  // Měří jen ostrý web, ne náhledy na Vercelu ani localhost.
  var UMAMI_WEBSITE_ID = "";
  if (UMAMI_WEBSITE_ID && location.hostname === "hejtman.eu") {
    var um = document.createElement("script");
    um.defer = true;
    um.src = "https://cloud.umami.is/script.js";
    um.setAttribute("data-website-id", UMAMI_WEBSITE_ID);
    um.setAttribute("data-domains", "hejtman.eu");
    document.head.appendChild(um);
  }
  function track(name, data) {
    if (window.umami && typeof window.umami.track === "function") window.umami.track(name, data);
  }

  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);

  function campaignOf(el) {
    var box = el.closest("[data-campaign]");
    if (box) return box.getAttribute("data-campaign");
    var path = location.pathname.replace(/^\/|\/$/g, "").replace(/\//g, "-");
    return path || "uvod";
  }

  function decorate(a) {
    var c = "web-" + campaignOf(a);
    var href = a.getAttribute("href");
    if (/play\.google\.com/.test(href) && href.indexOf("referrer=") < 0) {
      a.href = href + "&referrer=" + encodeURIComponent("utm_source=hejtman.eu&utm_medium=web&utm_campaign=" + c);
    } else if (/apps\.apple\.com/.test(href) && APP_STORE_PROVIDER_TOKEN && href.indexOf("ct=") < 0) {
      a.href = href + (href.indexOf("?") < 0 ? "?" : "&") + "pt=" + APP_STORE_PROVIDER_TOKEN + "&ct=" + encodeURIComponent(c.slice(0, 40)) + "&mt=8";
    }
  }

  document.querySelectorAll('a[href*="play.google.com"], a[href*="apps.apple.com"]').forEach(function (a) {
    decorate(a);
    // Na telefonu nech jen obchod, který dává smysl. Na počítači ukaž oba.
    var store = /apps\.apple\.com/.test(a.href) ? "ios" : "android";
    if ((isIOS && store === "android") || (isAndroid && store === "ios")) a.hidden = true;
  });

  // „Stáhnout hru“ v horní liště: na telefonu vede rovnou do obchodu, na počítači na úvodní stránku k oběma obchodům.
  document.querySelectorAll("a[data-get]").forEach(function (a) {
    if (!isIOS && !isAndroid) return;
    a.setAttribute("data-campaign", campaignOf(a) + "-lista");
    a.setAttribute("href", isIOS ? "https://apps.apple.com/app/id6791612459" : "https://play.google.com/store/apps/details?id=cz.hejtman.app");
    decorate(a);
  });

  // Kliknutí do obchodu: kolik lidí z webu odešlo stáhnout hru a odkud.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href*="play.google.com"], a[href*="apps.apple.com"]');
    if (a) track("Do obchodu", { obchod: /apps\.apple\.com/.test(a.href) ? "App Store" : "Google Play", stranka: campaignOf(a) });
  });

  /* Sdílení: na telefonu systémový panel, jinde zkopírování do schránky. */
  window.hejtmanShare = function (text, url, button) {
    var full = text + "\n" + url;
    if (navigator.share) {
      navigator.share({ text: text, url: url }).catch(function () {});
      return;
    }
    var done = function () {
      if (!button) return;
      var old = button.textContent;
      button.textContent = "Zkopírováno, vlož kamarádům";
      setTimeout(function () { button.textContent = old; }, 2400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(full).then(done, function () { window.prompt("Zkopíruj a pošli:", full); });
    } else {
      window.prompt("Zkopíruj a pošli:", full);
    }
  };

  /* Sdílecí panel výsledku: náhled textu, systémové sdílení (telefon), WhatsApp, Facebook, X, Messenger a kopírování.
     Text nese odkaz přímo v sobě, aby ho aplikace neztratily. Facebook umí jen odkaz, náhled bere z og: značek stránky. */
  window.hejtmanShareBox = function (box, text, url, campaign, what) {
    if (!box) return;
    // what: co se sdílí („výsledek“, „pozvánku“), nebo přímo popisky { share: …, copy: … }
    var lab = what && what.share ? what : { share: "Sdílet " + (what || "výsledek"), copy: "Zkopírovat " + (what || "výsledek") };
    var tagged = url + (url.indexOf("?") < 0 ? "?" : "&") + "utm_source=sdileni&utm_medium=social&utm_campaign=" + encodeURIComponent(campaign || "web");
    var full = text + "\n" + url;
    var enc = encodeURIComponent;
    var links = [
      ["WhatsApp", "https://wa.me/?text=" + enc(full)],
      ["Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + enc(tagged)],
      ["X", "https://x.com/intent/post?text=" + enc(full)],
      ["Messenger", "fb-messenger://share/?link=" + enc(tagged)]
    ];
    box.innerHTML = '<pre class="share-preview"></pre><div class="share-row"></div><p class="share-note" role="status"></p>';
    box.querySelector(".share-preview").textContent = full;
    var row = box.querySelector(".share-row"), note = box.querySelector(".share-note");
    function btn(label, cls, onClick) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "share-btn " + cls; b.textContent = label;
      b.addEventListener("click", onClick); row.appendChild(b); return b;
    }
    function copy() {
      var ok = function () { note.textContent = "Zkopírováno. Vlož to kamarádům nebo do příspěvku."; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(full).then(ok, fallback);
      else fallback();
      function fallback() {
        var t = document.createElement("textarea"); t.value = full; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
        document.body.appendChild(t); t.select();
        try { document.execCommand("copy"); ok(); } catch (e) { note.textContent = "Označ text výše a zkopíruj ho."; }
        document.body.removeChild(t);
      }
    }
    if (navigator.share) btn(lab.share, "main", function () { navigator.share({ text: full }).catch(function () {}); });
    else btn(lab.copy, "main", copy);
    links.forEach(function (l) {
      if (l[0] === "Messenger" && !(isIOS || isAndroid)) return; // odkaz otevírá aplikaci Messenger, na počítači ji nemáme
      var a = document.createElement("a");
      a.className = "share-btn net"; a.textContent = l[0]; a.href = l[1]; a.target = "_blank"; a.rel = "noopener";
      row.appendChild(a);
    });
    if (navigator.share) btn("Kopírovat", "net", copy);
  };

  /* Hodnost podle výsledku, stejné tituly jako ve hře. */
  window.hejtmanRank = function (ratio) {
    if (ratio >= 1) return ["Hejtman", "Bezchybně. Takového znalce by chtěl každý král."];
    if (ratio >= 0.8) return ["Hradní pán", "Výborně. Pár otázek tě potrápilo, ale hrad je tvůj."];
    if (ratio >= 0.6) return ["Pán", "Dobrý výsledek. Ještě kousek a budeš vládnout."];
    if (ratio >= 0.4) return ["Rytíř", "Slušný základ. Zkus to znovu a dobuď víc."];
    if (ratio >= 0.2) return ["Vladyka", "Začátek bývá těžký. Napodruhé to půjde líp."];
    return ["Zeman", "Každý hejtman někde začínal. Zkus to znovu."];
  };
})();
