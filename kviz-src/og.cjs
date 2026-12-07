// Vyrobí obrázky pro sdílení (1200×630) do assets/img/og/. Spuštění z kořene repa:
//   node kviz-src/og.cjs   (Playwright musí být dostupný)
const { chromium } = require("playwright");
const fs = require("fs");
const FONT = "data:font/woff2;base64," + fs.readFileSync("assets/fonts/grenze-gotisch-700.woff2").toString("base64");
const A_EXT = "data:font/woff2;base64," + fs.readFileSync("assets/fonts/alegreya-latin-ext-400-normal.woff2").toString("base64");
const A_LAT = "data:font/woff2;base64," + fs.readFileSync("assets/fonts/alegreya-latin-400-normal.woff2").toString("base64");
const ICON = "data:image/webp;base64," + fs.readFileSync("assets/img/ikona.webp").toString("base64");
const items = [
  ["kviz", "Kvízy zdarma", "Dějepis · zeměpis · slepá mapa"],
  ["kviz-ceske-dejiny", "Kvíz z českých dějin", "20 otázek · od Přemyslovců po rok 1993"],
  ["kviz-zemepis-cesko", "Kvíz ze zeměpisu Česka", "20 otázek · hory, řeky, kraje a města"],
  ["kviz-hlavni-mesta-evropy", "Hlavní města Evropy", "20 otázek · dáš všechny?"],
  ["kviz-vanocni-kviz", "Vánoční kvíz", "15 otázek o českých zvycích"],
  ["slepa-mapa-kraje", "Slepá mapa krajů ČR", "Najdeš všech 14 krajů? Hra na čas"],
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
(async () => {
  fs.mkdirSync("assets/img/og", { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [file, title, sub] of items) {
    await p.setContent(`<!doctype html><html><head><style>
      @font-face{font-family:G;src:url(${FONT})}
      @font-face{font-family:A;src:url(${A_EXT});unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F}
      @font-face{font-family:A;src:url(${A_LAT});unicode-range:U+0000-00FF,U+2000-206F}
      body{margin:0;width:1200px;height:630px;background:radial-gradient(circle at 75% 40%,#0d3b2e,#022419 70%);font-family:A,Georgia,serif;color:#F5EFDD;display:flex;align-items:center;}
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
  await b.close();
  console.log("og hotovo", items.length);
})();
