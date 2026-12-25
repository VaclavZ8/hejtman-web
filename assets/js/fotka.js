/* Fotka k vlastní otázce (/fotka/#TAJEMSTVI).
   Odkaz vytvoří hra (RPC create_question_photo_link), platí půl hodiny, jednou a jen pro jednu otázku.
   Stránka se nikam nepřihlašuje: volá jen open_question_photo_link a upload_question_photo_by_link.
   Klíč níže je veřejný publikovatelný klíč, stejný jako v aplikaci; přístup hlídají funkce v databázi.
   Zmenšování fotky je stejné jako ve hře (src/lib/questionPhotoFit.ts), překreslením z ní zmizí i místo a čas. */
(function () {
  "use strict";
  var SUPABASE_URL = "https://msvxejoltlcbnahxeciq.supabase.co";
  var SUPABASE_KEY = "sb_publishable_sVG8DG-P1EsPc9yjne2aPA_9bq0UnyP";
  var STEPS = [[1080, 0.72], [1080, 0.55], [800, 0.55], [640, 0.45]];
  var BYTES_TARGET = 170000, BYTES_MAX = 262144;
  var TIMEOUT_MS = 45000;

  var EXPIRED = "Odkaz už neplatí. Vrať se do hry a klepni u otázky znovu na fotku.";
  var MESSAGES = {
    link_expired: EXPIRED,
    invalid_photo: "Tuhle fotku se nepodařilo uložit. Zkus jinou.",
    photos_full: "Víc fotek se nevejde (60 v sadě, 200 celkem). Některou nejdřív ve hře odeber.",
    question_not_found: "Tahle otázka už ve hře není.",
    restricted: "Tvorba sad je pro tenhle účet dočasně omezená.",
    rate_limited: "Fotek bylo najednou moc. Zkus to za chvíli."
  };
  var OFFLINE = "Nepodařilo se spojit se hrou. Zkontroluj připojení a zkus to znovu.";

  function $(id) { return document.getElementById(id); }
  function show(id, on) { $(id).hidden = !on; }
  function say(id, text) { $(id).textContent = text || ""; show(id, !!text); }

  var token = location.hash.replace(/^#/, "");
  var photo = null;
  window.addEventListener("hashchange", function () { location.reload(); });

  function rpc(name, args) {
    var stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, TIMEOUT_MS);
    return fetch(SUPABASE_URL + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
      body: JSON.stringify(args),
      signal: stop.signal
    }).then(function (res) {
      if (!res.ok) throw new Error("http");
      return res.json();
    }).finally(function () { clearTimeout(timer); });
  }

  function end(title, text) {
    photo = null;
    ["send", "pick", "again", "note", "error"].forEach(function (id) { show(id, false); });
    $("title").textContent = title;
    say("text", text);
    $("title").focus();
  }

  function openLink() {
    if (!/^[0-9a-f]{64}$/.test(token)) { end("Tady nic není", "Fotku k otázce přidáš ve hře: Vytvořit hru, Vlastní sada a u otázky Přidat fotku."); return; }
    show("again", false); say("error", "");
    $("title").textContent = "Načítám otázku…";
    rpc("open_question_photo_link", { p_token: token }).then(function (data) {
      if (!data || typeof data.prompt !== "string") { end("Tudy už to nepůjde", EXPIRED); return; }
      $("title").textContent = data.prompt;
      show("pick", true); show("note", true);
    }, function () {
      $("title").textContent = "Otázka se nenačetla";
      say("error", OFFLINE); show("again", true);
    });
  }

  function bytes(base64) { return Math.floor(base64.length * 3 / 4) - (/==$/.test(base64) ? 2 : /=$/.test(base64) ? 1 : 0); }

  /* Zmenšuje, dokud se fotka nevejde; null = nejde otevřít, "big" = nevejde se ani nejmenší */
  function shrink(image) {
    var canvas = document.createElement("canvas"), context = canvas.getContext("2d"), last = null;
    if (!context || !image.naturalWidth || !image.naturalHeight) return null;
    for (var i = 0; i < STEPS.length; i++) {
      var scale = Math.min(1, STEPS[i][0] / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.imageSmoothingQuality = "high";
      context.fillStyle = "#ffffff"; // průhledný obrázek by v JPEG zčernal
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      last = { base64: canvas.toDataURL("image/jpeg", STEPS[i][1]).split(",")[1] || "", width: canvas.width, height: canvas.height };
      if (bytes(last.base64) <= BYTES_TARGET) return last;
    }
    return bytes(last.base64) <= BYTES_MAX ? last : "big";
  }

  function choose(file) {
    if (!file) return;
    say("error", "");
    var url = URL.createObjectURL(file), image = new Image();
    image.onload = function () {
      var ready = null;
      try { ready = shrink(image); } catch (e) { ready = null; }
      URL.revokeObjectURL(url);
      if (!ready || ready === "big") {
        say("error", ready ? "Fotka je moc velká. Zkus jinou nebo ji ořízni." : "Tuhle fotku se nepodařilo otevřít. Zkus jinou.");
        return;
      }
      photo = ready;
      $("preview").src = "data:image/jpeg;base64," + photo.base64;
      show("preview", true); show("send", true);
      $("pick").textContent = "Vybrat jinou"; $("pick").className = "second";
    };
    image.onerror = function () {
      URL.revokeObjectURL(url);
      say("error", "Tuhle fotku se nepodařilo otevřít. Zkus jinou.");
    };
    image.src = url;
  }

  function send() {
    if (!photo) return;
    say("error", "");
    $("send").disabled = $("pick").disabled = true;
    $("send").textContent = "Přidávám…";
    rpc("upload_question_photo_by_link", { p_token: token, p_jpeg: photo.base64, p_width: photo.width, p_height: photo.height }).then(function (data) {
      if (data && data.status === "saved") { end("Hotovo, fotka je u otázky", "Zavři tohle okno a vrať se do hry."); return; }
      var code = data && data.error;
      if (code === "link_expired" || code === "question_not_found") { show("preview", false); end("Tudy už to nepůjde", MESSAGES[code]); return; }
      say("error", MESSAGES[code] || MESSAGES.invalid_photo);
    }, function () { say("error", OFFLINE); }).then(function () {
      $("send").disabled = $("pick").disabled = false;
      $("send").textContent = "Přidat k otázce";
    });
  }

  $("pick").addEventListener("click", function () { $("file").value = ""; $("file").click(); });
  $("file").addEventListener("change", function () { choose($("file").files[0]); });
  $("send").addEventListener("click", send);
  $("again").addEventListener("click", openLink);
  openLink();
})();
