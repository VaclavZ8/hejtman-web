/* Odstoupení od smlouvy (/odstoupeni/), § 1830a OZ: vyplnit → zkontrolovat → „Potvrdit odstoupení od smlouvy“ → potvrzení k uložení.
   Zapisuje přes RPC public.submit_withdrawal, nic jiného nečte. Klíč je veřejný, stejný jako v aplikaci.
   Úspěch se ukáže jen po potvrzení serverem. Stránka se záměrně neměří. */
(function () {
  "use strict";
  var SUPABASE_URL = "https://msvxejoltlcbnahxeciq.supabase.co";
  var SUPABASE_KEY = "sb_publishable_sVG8DG-P1EsPc9yjne2aPA_9bq0UnyP";
  var MAIL = "vaclav@dyzi.cz";
  function $(id) { return document.getElementById(id); }
  var form = $("od-form"), check = $("od-check"), done = $("od-done"), statusEl = $("od-status"), confirmBtn = $("od-confirm");
  if (!form) return;
  var platform = new URLSearchParams(location.search).get("platforma");
  var receipt = "";

  function val(id) { return String($(id).value || "").trim(); }
  function setErr(id, bad) {
    $(id + "-err").hidden = !bad;
    if (bad) { $(id).setAttribute("aria-invalid", "true"); $(id).setAttribute("aria-errormessage", id + "-err"); }
    else $(id).removeAttribute("aria-invalid");
    return bad;
  }
  var RULES = {
    "od-name": function (v) { return v.length >= 2; },
    "od-product": function (v) { return !!v; },
    "od-ref": function (v) { return v.length >= 3; },
    "od-email": function (v) { return /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]{2,}$/.test(v); }
  };
  Object.keys(RULES).forEach(function (id) {
    $(id).addEventListener("input", function () { if ($(id).getAttribute("aria-invalid")) setErr(id, false); });
  });
  function show(el) {
    [form, check, done].forEach(function (part) { part.hidden = part !== el; });
    if (el !== form) el.focus();
    el.scrollIntoView({ block: "start" });
  }
  function setStatus(text, isErr) { statusEl.textContent = text; statusEl.className = "hl-status" + (isErr ? " err" : ""); }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var bad = Object.keys(RULES).filter(function (id) { return setErr(id, !RULES[id](val(id))); });
    if (bad.length) { $(bad[0]).focus(); return; }
    var product = $("od-product");
    $("od-summary").textContent = val("od-name") + " odstupuje od smlouvy: " + product.options[product.selectedIndex].text +
      ", nákup " + val("od-ref") + ". Potvrzení pošleme na " + val("od-email") + ".";
    setStatus("");
    show(check);
  });
  $("od-edit").addEventListener("click", function () { show(form); $("od-name").focus(); });

  confirmBtn.addEventListener("click", function () {
    confirmBtn.disabled = $("od-edit").disabled = true;
    setStatus("Odesílám…");
    fetch(SUPABASE_URL + "/rest/v1/rpc/submit_withdrawal", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY },
      body: JSON.stringify({ p_full_name: val("od-name"), p_product: val("od-product"), p_purchase_ref: val("od-ref"), p_email: val("od-email"),
        p_platform: /^(android|ios|web)$/.test(platform || "") ? platform : null })
    }).then(function (res) {
      if (!res.ok) throw new Error("http " + res.status);
      return res.json();
    }).then(function (r) {
      receipt = ["Potvrzení o přijetí odstoupení od smlouvy č. " + r.number,
        "Přijato: " + new Date(r.receivedAt).toLocaleString("cs-CZ", { timeZone: "Europe/Prague", dateStyle: "long", timeStyle: "medium" }),
        "", r.statement, "", "Spotřebitel: " + r.fullName, "E-mail: " + r.email,
        "Příjemce: DyZi s.r.o., IČO 21365792, Zd. Fibicha 1637/40, 370 08 České Budějovice, " + MAIL].join("\n");
      $("od-receipt").textContent = receipt;
      show(done);
    }).catch(function () {
      setStatus("Odstoupení se nepodařilo odeslat. Zkuste to prosím znovu, nebo ho pošlete e-mailem na " + MAIL + ".", true);
    }).then(function () { confirmBtn.disabled = $("od-edit").disabled = false; });
  });

  $("od-save").addEventListener("click", function () {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + receipt], { type: "text/plain;charset=utf-8" }));
    a.download = "hejtman-odstoupeni.txt";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  });
})();
