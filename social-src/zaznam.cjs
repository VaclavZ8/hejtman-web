// Záznam svislého videa: node social-src/zaznam.cjs vystup.mp4 [events.json]
// Web musí běžet lokálně (python3 -m http.server 8123 v kořeni repa), potřeba Playwright a ffmpeg.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const out = process.argv[2], eventsOut = process.argv[3], FPS = 30, W = 1080, H = 1920;
(async () => {
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 300)));
  await p.goto("http://localhost:8123/social-src/kviz.html");
  await p.waitForFunction(() => window.KVIZ_READY === true);
  const DUR = await p.evaluate(() => window.K.duration);
  if (eventsOut) { const ev = await p.evaluate(async () => (await import("/social-src/kviz.js")).EVENTS); fs.writeFileSync(eventsOut, JSON.stringify(ev)); }
  for (let i = 0; i < FPS * DUR; i++) {
    await p.evaluate((t) => window.K.render(t), i / FPS);
    const buf = await p.screenshot({ type: "jpeg", quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end(); await new Promise((r) => ff.on("close", r)); await b.close(); console.log("hotovo", out);
})();
