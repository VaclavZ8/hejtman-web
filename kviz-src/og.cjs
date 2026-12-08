// Vyrobí obrázky pro sdílení (1200×630) do assets/img/og/. Spuštění z kořene repa:
//   node kviz-src/og.cjs   (Playwright musí být dostupný)
const { chromium } = require("playwright");
const fs = require("fs");
const FONT = "data:font/woff2;base64," + fs.readFileSync("assets/fonts/grenze-gotisch-700.woff2").toString("base64");
const A_EXT = "data:font/woff2;base64," + fs.readFileSync("assets/fonts/alegreya-latin-ext-400-normal.woff2").toString("base64");
const A_LAT = "data:font/woff2;base64," + fs.readFileSync("assets/fonts/alegreya-latin-400-normal.woff2").toString("base64");
const ICON = "data:image/webp;base64," + fs.readFileSync("assets/img/ikona.webp").toString("base64");
// Malby pod denními hrami (assets/img/denni/): obrázek vpravo pod zeleným závojem.
const ART = { "denni-hry": "denni-mapa", "denni-mapa": "denni-mapa", "denni-foto": "kde-to-je", "denni-erb": "erb-dne",
  "denni-vzduch": "ze-vzduchu", "kviz-tydne": "kviz-tydne", "slepa-mapa-evropa": "slepa-mapa-evropy", "slepa-mapa-reky": "reky-ceska",
  "slepa-mapa-kraje": "slepe-mapy", "slepe-mapy": "slepa-mapa-evropy", "kviz-ceske-dejiny": "ceske-dejiny", "kviz-zemepis-cesko": "zemepis-cesko",
  "kviz-hlavni-mesta-evropy": "hlavni-mesta-evropy", "kviz-vanocni-kviz": "vanocni-kviz" };
const art = (file) => ART[file] ? "data:image/webp;base64," + fs.readFileSync(`assets/img/denni/${ART[file]}.webp`).toString("base64") : null;
const items = [
  ["kviz", "Kvízy zdarma", "Dějepis · zeměpis · slepá mapa"],
  ["kviz-ceske-dejiny", "Kvíz z českých dějin", "20 otázek · od Přemyslovců po rok 1993"],
  ["kviz-zemepis-cesko", "Kvíz ze zeměpisu Česka", "20 otázek · hory, řeky, kraje a města"],
  ["kviz-hlavni-mesta-evropy", "Hlavní města Evropy", "20 otázek · dáš všechny?"],
  ["kviz-vanocni-kviz", "Vánoční kvíz", "15 otázek o českých zvycích"],
  ["slepa-mapa-kraje", "Slepá mapa krajů ČR", "Najdeš všech 14 krajů? Hra na čas"],
  ["slepe-mapy", "Slepé mapy online", "Kraje Česka · státy Evropy · řeky"],
  ["pro-ucitele", "Hejtman pro učitele", "Kvízy, slepá mapa a vlastní otázky"],
  ["denni-hry", "Denní hry o Česku", "Mapa · fotky · znaky · letecké snímky"],
  ["denni-mapa", "Denní mapa", "Najdeš dnešní místo na mapě Česka?"],
  ["denni-foto", "Kde to je?", "Poznáš místo v Česku z kousku fotky?"],
  ["denni-erb", "Erb dne", "Poznáš české město podle znaku?"],
  ["denni-vzduch", "Ze vzduchu", "Poznáš místo v Česku z letadla?"],
  ["kviz-tydne", "Kvíz týdne", "10 nových otázek každé pondělí"],
  ["slepa-mapa-evropa", "Slepá mapa Evropy", "Kolik států najdeš na čas?"],
  ["slepa-mapa-reky", "Řeky Česka", "Najdeš Vltavu, Odru i Svitavu?"],
];
// node kviz-src/og.cjs slepe-mapy … vyrobí jen vyjmenované obrázky (bez náhledů výzev). Bez jmen vyrobí všechny.
const ONLY = process.argv.slice(2);
(async () => {
  fs.mkdirSync("assets/img/og", { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [file, title, sub] of items) {
    if (ONLY.length && !ONLY.includes(file)) continue;
    await p.setContent(`<!doctype html><html><head><style>
      @font-face{font-family:G;src:url(${FONT})}
      @font-face{font-family:A;src:url(${A_EXT});unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F}
      @font-face{font-family:A;src:url(${A_LAT});unicode-range:U+0000-00FF,U+2000-206F}
      body{margin:0;width:1200px;height:630px;background:${art(file) ? `linear-gradient(90deg,rgba(2,36,25,.97) 0%,rgba(2,36,25,.9) 38%,rgba(2,36,25,.45) 75%,rgba(2,36,25,.25) 100%),url(${art(file)}) 70% 45%/cover` : "radial-gradient(circle at 75% 40%,#0d3b2e,#022419 70%)"};font-family:A,Georgia,serif;color:#F5EFDD;display:flex;align-items:center;}
      .in{padding:0 80px;display:flex;gap:56px;align-items:center}
      img{width:220px;height:220px;border-radius:22%;box-shadow:0 20px 50px rgba(0,0,0,.5)}
      h1{font-family:G,Georgia,serif;font-size:84px;line-height:1;margin:0 0 18px;color:#F5EFDD}
      p{font-size:38px;margin:0;color:#E3C98A}
      .u{position:absolute;bottom:40px;left:80px;font-size:26px;color:#B9C6BC;letter-spacing:.04em}
      .s{position:absolute;inset:0;border:10px solid #C2A15A;opacity:.35}
    </style></head><body><div class="s"></div><div class="in"><img src="${ICON}"><div><h1>${title}</h1><p>${sub}</p></div></div><div class="u">hejtman.eu · vědomostní hra o zemích Koruny české</div></body></html>`, { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `assets/img/og/${file}.jpg`, type: "jpeg", quality: 82 });
  }
  // Náhledy výzev: /<hra>/vyzva/<výsledek>/ má vlastní obrázek s pečetí a výsledkem odesílatele (4 hry × 7 výsledků).
  const pts = [];
  for (let i = 0; i < 96; i++) { const a = i / 96 * 2 * Math.PI, r = 29 + 2.2 * Math.cos(a * 12); pts.push((32 + r * Math.cos(a)).toFixed(1) + "," + (32 + r * Math.sin(a)).toFixed(1)); }
  let nv = 0;
  for (const [slug, name] of ONLY.length ? [] : [["denni-mapa", "Denní mapa"], ["kde-to-je", "Kde to je?"], ["erb-dne", "Erb dne"], ["ze-vzduchu", "Ze vzduchu"]]) {
    for (const r of ["1", "2", "3", "4", "5", "6", "x"]) {
      const lost = r === "x", n = lost ? 6 : +r;
      const head = lost ? "Šest pokusů nestačilo" : r === "1" ? "Trefa napoprvé" : `Trefa na ${r}. pokus`;
      const ask = lost ? "Dáš to ty?" : r === "1" ? "Vyrovnáš to?" : "Dáš to líp?";
      let sq = "";
      for (let i = 0; i < 6; i++) sq += `<i class="${i >= n ? "e" : !lost && i === n - 1 ? "g" : "m"}"></i>`;
      await p.setContent(`<!doctype html><html><head><style>
        @font-face{font-family:G;src:url(${FONT})}
        @font-face{font-family:A;src:url(${A_EXT});unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F}
        @font-face{font-family:A;src:url(${A_LAT});unicode-range:U+0000-00FF,U+2000-206F}
        body{margin:0;width:1200px;height:630px;background:radial-gradient(circle at 24% 46%,#0f4334,#022419 62%);font-family:A,Georgia,serif;color:#F5EFDD;display:flex;align-items:center;}
        .in{padding:0 76px;display:flex;gap:60px;align-items:center}
        svg{width:330px;height:330px;flex:none;transform:rotate(-7deg);filter:drop-shadow(0 14px 22px rgba(0,0,0,.5))}
        polygon{fill:${lost ? "#7C7767" : "#A43B32"}} circle{fill:${lost ? "#68634F" : "#8E2F27"};stroke:${lost ? "#9A9584" : "#C4584E"};stroke-width:1.2}
        text{font-family:G,Georgia,serif;font-weight:700;font-size:30px;fill:#F5EFDD}
        .g{font-size:40px;color:#E3C98A;margin:0 0 6px}
        h1{font-family:G,Georgia,serif;font-size:86px;line-height:1;margin:0 0 14px}
        .q{font-family:G,Georgia,serif;font-size:60px;line-height:1;color:#E3C98A;margin:0 0 30px}
        .sq{display:flex;gap:10px} .sq i{width:52px;height:52px;border-radius:10px;box-sizing:border-box}
        .sq .m{background:#B9B29A} .sq .g{background:#4C9A61} .sq .e{border:3px solid #5B7166}
        .u{position:absolute;bottom:38px;left:76px;font-size:26px;color:#B9C6BC}
        .s{position:absolute;inset:0;border:10px solid #C2A15A;opacity:.35}
      </style></head><body><div class="s"></div><div class="in"><svg viewBox="0 0 64 64"><polygon points="${pts.join(" ")}"/><circle cx="32" cy="32" r="21.5"/><text x="32" y="43" text-anchor="middle">${lost ? "×" : r}</text></svg>
      <div><p class="g">${name}</p><h1>${head}</h1><p class="q">${ask}</p><div class="sq">${sq}</div></div></div><div class="u">hejtman.eu, každý den nové kolo zdarma</div></body></html>`, { waitUntil: "networkidle" });
      await p.evaluate(() => document.fonts.ready);
      await p.screenshot({ path: `assets/img/og/vyzva-${slug}-${r}.jpg`, type: "jpeg", quality: 80 });
      nv++;
    }
  }
  await b.close();
  console.log("og hotovo", items.length, "+ výzvy", nv);
})();
