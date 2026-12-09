// Náhled snímků: node social-src/nahled.cjs 0.8,3,7.5 -> /tmp/kviz-<t>.png
const { chromium } = require("playwright");
const times = (process.argv[2] || "0.9,3,7.6").split(",").map(Number);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 300)));
  await p.goto("http://localhost:8123/social-src/kviz.html");
  await p.waitForFunction(() => window.KVIZ_READY === true);
  for (const t of times) { await p.evaluate((t) => window.K.render(t), t); await p.screenshot({ path: `/tmp/kviz-${t}.png` }); }
  await b.close();
})();
