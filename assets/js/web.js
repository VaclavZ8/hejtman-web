/* Společné chování webu: tlačítka obchodů podle zařízení, označení zdroje a sdílení výsledků. */
(function () {
  "use strict";

  // Kampaňové odkazy App Store fungují jen s „provider tokenem“ z App Store Connect
  // (Analytika aplikace → Kampaně → vygenerovat odkaz, číslo za pt=). Prázdné = bez označení.
  var APP_STORE_PROVIDER_TOKEN = "";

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
