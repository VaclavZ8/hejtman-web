/* Hlášení chyb a přání (/nahlasit-chybu/).
   Odesílá přímo do Supabase přes RPC public.submit_bug_report (jen zápis, nic nečte).
   Klíč níže je veřejný publikovatelný klíč, stejný jako v aplikaci; přístup hlídá funkce v databázi.
   Hráč vyplní jen druh, text a nepovinně e-mail. Systém a verzi hry nese odkaz z aplikace
   (?platforma=android|ios|web&verze=1.1.1, případně &typ=prani) a odešlou se bez ptaní. */
(function () {
  "use strict";
  var SUPABASE_URL = "https://msvxejoltlcbnahxeciq.supabase.co";
  var SUPABASE_KEY = "sb_publishable_sVG8DG-P1EsPc9yjne2aPA_9bq0UnyP";
  var MIN_MS = 3000; // rychleji než za 3 s formulář vyplní jen robot

  var form = document.getElementById("hl-form");
  if (!form) return;
  var main = form.closest("main");
  var done = document.getElementById("hl-done");
  var send = document.getElementById("hl-send");
  var statusEl = document.getElementById("hl-status");
  var started = Date.now();

  function $(id) { return document.getElementById(id); }
  function val(name) { var el = form.elements[name]; return el ? String(el.value || "").trim() : ""; }

  /* Chyba / přání: přepne popisky a schová pole jen pro chyby */
  function applyKind() {
    var kind = val("kind") || "chyba";
    main.setAttribute("data-kind", kind);
    form.querySelectorAll("[data-" + kind + "]").forEach(function (el) {
      var text = el.getAttribute("data-" + kind);
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") el.placeholder = text; else el.textContent = text;
    });
  }
  form.querySelectorAll("input[name=kind]").forEach(function (r) { r.addEventListener("change", applyKind); });

  /* Z odkazu v aplikaci: systém a verze hry, hráč je nevyplňuje */
  var q = new URLSearchParams(location.search);
  if (q.get("typ") === "prani") form.querySelector("input[value=prani]").checked = true;
  var platform = /^(android|ios|web)$/.test(q.get("platforma") || "") ? q.get("platforma") : null;
  var version = (q.get("verze") || "").replace(/[^0-9A-Za-z.\- ()]/g, "").slice(0, 40) || null;
  applyKind();

  /* Kontrola polí: chyba se ukáže u pole, fokus na první špatné */
  function setErr(id, bad) {
    var input = $(id), err = $(id + "-err");
    if (bad) { input.setAttribute("aria-invalid", "true"); if (err) { err.hidden = false; input.setAttribute("aria-errormessage", id + "-err"); } }
    else { input.removeAttribute("aria-invalid"); if (err) err.hidden = true; }
    return bad;
  }
  function validate() {
    var email = val("email");
    var bad = [
      setErr("hl-desc", val("description").length < 5) && "hl-desc",
      setErr("hl-email", !!email && !/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]{2,}$/.test(email)) && "hl-email"
    ].filter(Boolean);
    if (bad.length) $(bad[0]).focus();
    return !bad.length;
  }
  ["hl-desc", "hl-email"].forEach(function (id) {
    $(id).addEventListener("input", function () { if ($(id).getAttribute("aria-invalid")) setErr(id, false); });
    $(id).addEventListener("change", function () { if ($(id).getAttribute("aria-invalid")) setErr(id, false); });
  });

  function setStatus(text, isErr) { statusEl.textContent = text; statusEl.className = "hl-status" + (isErr ? " err" : ""); }

  var MESSAGES = {
    rate_limited: "Zprávy teď přichází moc rychle za sebou. Zkuste to prosím za pár minut.",
    too_many_links: "V textu je moc odkazů. Nechte prosím nejvýš pět.",
    invalid_email: "Tahle e-mailová adresa nevypadá úplně správně."
  };

  function showDone(kind, withMail) {
    $("hl-done-text").textContent = kind === "prani"
      ? "Děkujeme, že jste si našli chvilku. Přání máme zapsané."
      : "Děkujeme, že jste si našli chvilku. Podíváme se na to.";
    $("hl-done-mail").hidden = !withMail;
    form.hidden = true;
    main.querySelectorAll(".hl-lead").forEach(function (el) { el.hidden = true; });
    done.hidden = false;
    done.focus();
    done.scrollIntoView({ block: "start" });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    setStatus("");
    if (!validate()) return;
    var kind = val("kind") || "chyba";

    // Past na roboty: vyplněné skryté pole nebo podezřele rychlé odeslání → tváříme se, že je hotovo
    if (val("web") || Date.now() - started < MIN_MS) { showDone(kind, false); return; }

    var body = {
      p_kind: kind,
      p_description: val("description"),
      p_email: val("email") || null,
      p_platform: platform,
      p_app_version: version
    };

    send.disabled = true;
    setStatus("Odesílám…");
    fetch(SUPABASE_URL + "/rest/v1/rpc/submit_bug_report", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (res.ok) { showDone(kind, !!body.p_email); return; }
      return res.json().catch(function () { return {}; }).then(function (err) {
        var code = err && err.message;
        setStatus(MESSAGES[code] || "Zprávu se nepodařilo odeslat. Zkuste to prosím znovu, nebo napište na vaclav@dyzi.cz.", true);
      });
    }).catch(function () {
      setStatus("Nejste připojeni k internetu? Zprávu se nepodařilo odeslat, text zůstal ve formuláři.", true);
    }).then(function () { send.disabled = false; });
  });

  $("hl-again").addEventListener("click", function () {
    form.elements.description.value = "";
    started = Date.now();
    done.hidden = true;
    form.hidden = false;
    main.querySelectorAll(".hl-lead").forEach(function (el) { el.hidden = false; });
    setStatus("");
    $("hl-desc").focus();
  });
})();
