// Hejtman · „Dával jsi ve škole pozor?“ — svislé video (9:16) pro TikTok, Reels a Shorts.
// Stejně jako animace na úvodní stránce je celé video čistá funkce času: render(t) nakreslí snímek t (0 až DURATION s).
// Záznam do mp4 a zvuky viz README.md.
export const DURATION = 26;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeOutBack = (x) => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const mix = (a, b, k) => a + (b - a) * k;

/* ---------- scénář ---------- */
const Q_START = [1.9, 8.7, 15.5];   // začátky tří otázek
const Q_LEN = 6.8;
const T_ON = 0.4, T_LEN = 5;        // odpočet: začíná 0,4 s po příchodu otázky a trvá 5 s
const REVEAL = T_ON + T_LEN;        // vyhodnocení
const EXIT = 6.5;
const END = 22.3;

const QS = [
  { cat: "Dějiny", q: "Ve kterém roce byla založena Univerzita Karlova?", a: ["1212", "1348", "1409", "1526"], ok: 1,
    fact: "Zakládací listinu vydal Karel IV. 7. dubna 1348." },
  { cat: "Zeměpis", q: "Hlavní město Austrálie?", a: ["Sydney", "Melbourne", "Canberra", "Perth"], ok: 2,
    fact: "Ne Sydney. Canberra vznikla jako kompromis mezi Sydney a Melbourne." },
  { cat: "Česko", q: "Která řeka je nejdelší na území Česka?", a: ["Vltava", "Labe", "Morava", "Odra"], ok: 0,
    fact: "Vltava měří 430 km a je nejdelší řekou na našem území." }
];

/* události pro zvukovou stopu (zvuky.py) */
export const EVENTS = (() => {
  const e = [];
  e.push({ t: 0.1, type: "whoosh" }, { t: 0.15, type: "thud" }, { t: 0.42, type: "thud" }, { t: 0.7, type: "thud" }, { t: 1.7, type: "swoosh" });
  Q_START.forEach((s, qi) => {
    e.push({ t: s, type: "whoosh" });
    for (let i = 0; i < 4; i++) e.push({ t: s + 0.25 + 0.07 * i + 0.08, type: "pop" });
    for (let k = 0; k < 5; k++) e.push({ t: s + T_ON + k, type: k >= 3 ? "tick2" : "tick" });
    e.push({ t: s + T_ON, type: "riser", len: T_LEN });
    e.push({ t: s + REVEAL, type: "ding" });
    e.push({ t: s + EXIT, type: "swoosh" });
  });
  e.push({ t: END + 0.15, type: "boom" });
  for (let i = 0; i < 3; i++) e.push({ t: END + 0.7 + 0.12 * i, type: "pop" });
  e.push({ t: END + 1.45, type: "shimmer" }, { t: END + 1.5, type: "ding" });
  return e;
})();

const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export function createKviz(host) {
  const el = (cls, html = "", parent = host) => { const d = document.createElement("div"); d.className = cls; if (html) d.innerHTML = html; parent.append(d); return d; };
  const setText = (n, s) => { if (n.textContent !== s) n.textContent = s; };
  const ls = (l) => `<svg class="ls" viewBox="0 0 24 28"><path d="M12 1.5 22 5v9c0 6-5 10.5-10 13C7 24.5 2 20 2 14V5z" fill="#fffaf0" stroke="#b59a63" stroke-width="1.5"/><text x="12" y="18" text-anchor="middle">${l}</text></svg>`;

  const bg = el("bg"); el("shade");
  const MR = rng(31), motes = Array.from({ length: 36 }, () => { const m = el("spark"); m.style.cssText = "position:absolute;border-radius:50%;background:#E3C98A;"; return { m, x: MR() * 1080, y: MR() * 1920, sp: 18 + MR() * 40, sz: 4 + MR() * 7, ph: MR() * 6.28, sw: 10 + MR() * 30 }; });
  const pulse = el("pulse");
  const stage = el("stage");
  const ready = Promise.all(["/assets/img/malba-bitva.jpg", "/assets/img/ikona.webp"].map((src) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = src; })));

  /* hák */
  const hook = el("hook", `<div class="brand"><img src="/assets/img/ikona.webp" alt="">Hejtman</div>
    <div class="hl"><span>Dával jsi</span><span>ve škole</span><span><em>pozor?</em></span></div>
    <div class="bar"></div><div class="hsub">3 otázky · 5 vteřin na každou</div>`, stage);
  const hWords = [...hook.querySelectorAll(".hl span")], hBar = hook.querySelector(".bar"), hSub = hook.querySelector(".hsub"), hBrand = hook.querySelector(".brand");

  /* otázka */
  const q = el("q", `<div class="prog"><i><b></b></i><i><b></b></i><i><b></b></i></div>
    <div class="chips"><span class="chip c-n"></span><span class="chip c-cat"></span></div>
    <div class="card"><small><u></u>Otázka</small><p></p></div>
    ${[0, 1, 2, 3].map((i) => `<div class="tile">${ls("ABCD"[i])}<span></span><i class="ck"></i></div>`).join("")}
    <div class="fact"><small>Zápis do kroniky</small><span></span></div>
    <div class="timer"><svg viewBox="0 0 240 240"><circle class="trk" cx="120" cy="120" r="100"/><circle class="arc" cx="120" cy="120" r="100"/><text x="120" y="164">5</text><path class="okc" d="M78 124 108 154 166 92"/></svg></div>`, stage);
  const segs = [...q.querySelectorAll(".prog b")], cN = q.querySelector(".c-n"), cCat = q.querySelector(".c-cat");
  const card = q.querySelector(".card"), cardP = q.querySelector(".card p");
  const tiles = [...q.querySelectorAll(".tile")], fact = q.querySelector(".fact"), factT = q.querySelector(".fact span");
  const tm = q.querySelector(".timer"), arc = q.querySelector(".arc"), trk = q.querySelector(".trk"), tNum = q.querySelector(".timer text"), okc = q.querySelector(".okc"), tsvg = q.querySelector(".timer svg");
  const C = 2 * Math.PI * 100;
  arc.style.strokeDasharray = C; okc.style.strokeDasharray = 160;
  const sparks = Array.from({ length: 30 }, () => { const s = el("spark", "", q); s.style.opacity = 0; return s; });
  const SR = rng(5); const sparkSeed = sparks.map(() => ({ a: SR() * Math.PI * 2, v: 250 + SR() * 650, c: ["#E3C98A", "#9be0a8", "#ffffff", "#C2A15A"][(SR() * 4) | 0], s: 0.6 + SR() * 0.9 }));
  let curQ = -1;
  const BASE = 690, TH = 116, TG = 18;

  /* závěr */
  const end = el("end", `<div class="e1">Kolik jsi jich<br><em>měl správně?</em></div>
    <div class="sq"><i>?</i><i>?</i><i>?</i></div>
    <div class="e2">Napiš to do komentářů<svg viewBox="0 0 24 24"><path d="M12 4v15m0 0-6-6m6 6 6-6" fill="none" stroke="#E3C98A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <div class="cta"><img src="/assets/img/ikona.webp" alt=""><div><strong>Hejtman</strong><span>Věděním dobuď zemi</span><em>Denní výzva každý den · hejtman.eu/hrat</em></div></div>`, stage);
  const e1 = end.querySelector(".e1"), eSq = [...end.querySelectorAll(".sq i")], e2 = end.querySelector(".e2"), cta = end.querySelector(".cta");
  const flash = el("flash");

  function render(t) {
    t = clamp(t, 0, DURATION - 0.001);
    bg.style.transform = `scale(${1.06 + t * 0.004})`;
    for (const o of motes) { const y = ((o.y - o.sp * t) % 2000 + 2000) % 2000 - 40; o.m.style.cssText = `position:absolute;border-radius:50%;background:#E3C98A;width:${o.sz}px;height:${o.sz}px;left:${o.x + Math.sin(t * 0.7 + o.ph) * o.sw}px;top:${y}px;opacity:${0.15 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.3 + o.ph))};margin:0;`; }

    // otřes při vyhodnocení a na konci
    let sx = 0, sy = 0;
    const hits = [...Q_START.map((s) => s + REVEAL), END + 0.15];
    for (const h of hits) { const d = t - h; if (d > 0 && d < 0.6) { const a = 12 * Math.exp(-8 * d); sx += Math.sin(d * 70) * a; sy += Math.cos(d * 55) * a * 0.8; } }
    stage.style.transform = `translate(${sx}px,${sy}px)`;

    // --- hák ---
    const hk = smooth((t - 1.72) / 0.18);
    hook.style.display = t < 1.95 ? "block" : "none";
    if (t < 1.95) {
      hook.style.opacity = 1 - hk; hook.style.transform = `scale(${1 + 0.12 * hk})`;
      hBrand.style.opacity = smooth(t / 0.3);
      hWords.forEach((w, i) => { const k = easeOutBack((t - (0.15 + i * 0.27)) / 0.32); w.style.opacity = clamp(k * 1.6); w.style.transform = `translateY(${(1 - k) * 70}px) scale(${mix(1.35, 1, clamp(k))})`; });
      hBar.style.transform = `scaleX(${smooth((t - 0.95) / 0.4)})`;
      const sk = easeOut((t - 1.05) / 0.35); hSub.style.opacity = sk; hSub.style.transform = `translateY(${(1 - sk) * 30}px)`;
    }

    // --- otázky ---
    let qi = -1;
    Q_START.forEach((s, i) => { if (t >= s && t < s + Q_LEN) qi = i; });
    q.style.display = qi >= 0 ? "block" : "none";
    if (qi >= 0) {
      const d = QS[qi], u = t - Q_START[qi];
      if (qi !== curQ) {
        curQ = qi;
        setText(cN, `Otázka ${qi + 1} / 3`); setText(cCat, d.cat);
        cardP.innerHTML = `<b>${d.q[0]}</b>${d.q.slice(1)}`;
        cardP.style.fontSize = d.q.length < 30 ? "92px" : "";
        tiles.forEach((tl, i) => setText(tl.querySelector("span"), d.a[i]));
        setText(factT, d.fact);
      }
      const out = smooth((u - EXIT) / 0.3);
      q.style.opacity = 1 - out; q.style.transform = `translateX(${-out * 900}px)`;
      segs.forEach((b, j) => { b.style.transform = `scaleX(${j < qi ? 1 : j > qi ? 0 : clamp((u - T_ON) / T_LEN)})`; });
      const ci = easeOutBack(u / 0.45);
      card.style.opacity = clamp(ci * 1.5); card.style.transform = `translateY(${(1 - ci) * 110}px) scale(${mix(0.94, 1, clamp(ci))})`;
      const rv = u >= REVEAL, ru = u - REVEAL;
      tiles.forEach((tl, i) => {
        const e = easeOutBack((u - (0.25 + i * 0.07)) / 0.4), y0 = BASE + i * (TH + TG);
        let y = y0, op = clamp(e * 1.6), sc = 1;
        if (rv) {
          if (i === d.ok) { y = mix(y0, BASE, easeOut(ru / 0.4)); sc = 1 + 0.04 * Math.sin(clamp(ru / 0.5) * Math.PI) + 0.02; }
          else op *= 1 - smooth(ru / 0.25);
        }
        tl.style.top = `${y}px`; tl.style.opacity = op; tl.classList.toggle("ok", rv && i === d.ok);
        tl.style.transform = `translateX(${(1 - clamp(e)) * 140}px) scale(${sc})`;
      });
      const fk = easeOut((ru - 0.35) / 0.4);
      fact.style.top = `${BASE + TH + 36}px`; fact.style.opacity = rv ? fk : 0; fact.style.transform = `translateY(${(1 - fk) * 40}px)`;
      // odpočet
      const tu = u - T_ON, rem = clamp(T_LEN - tu, 0, T_LEN);
      const tk = clamp(ci * 2);
      tm.style.opacity = tk;
      if (!rv) {
        const k = Math.floor(clamp(tu, 0, T_LEN - 0.001)), p = tu < 0 ? 1 : tu - k;
        setText(tNum, String(Math.ceil(rem || 1)));
        tNum.style.display = ""; okc.style.opacity = 0;
        arc.style.strokeDashoffset = C * (1 - rem / T_LEN);
        const red = smooth((2 - rem) / 1);
        arc.style.stroke = `rgb(${Math.round(mix(227, 205, red))},${Math.round(mix(201, 70, red))},${Math.round(mix(138, 58, red))})`;
        trk.style.fill = "rgba(2,28,19,.7)";
        tsvg.style.transform = `scale(${tu >= 0 ? 1 + 0.12 * Math.exp(-7 * p) * (rem < 2 ? 1.6 : 1) : 1})`;
        pulse.style.opacity = rem < 2 && tu >= 0 ? 0.55 * Math.exp(-3.5 * p) : 0;
      } else {
        tNum.style.display = "none";
        arc.style.strokeDashoffset = 0; arc.style.stroke = "#4fb06d"; trk.style.fill = "rgba(47,122,71,.9)";
        okc.style.opacity = 1; okc.style.strokeDashoffset = 160 * (1 - easeOut(ru / 0.3));
        tsvg.style.transform = `scale(${easeOutBack(ru / 0.4) * 1.0 + (1 - clamp(ru / 0.4)) * 0})`;
        pulse.style.opacity = 0;
      }
      // jiskry z vítězné odpovědi
      sparks.forEach((s, i) => {
        const sp = sparkSeed[i], tt = ru;
        if (!rv || tt > 1.0) { s.style.opacity = 0; return; }
        const ox = 495, oy = BASE + d.ok * (TH + TG) + 58;
        s.style.left = `${ox + Math.cos(sp.a) * sp.v * tt}px`; s.style.top = `${oy + Math.sin(sp.a) * sp.v * tt * 0.7 + 700 * tt * tt}px`;
        s.style.background = sp.c; s.style.opacity = 1 - smooth(tt / 1.0); s.style.transform = `scale(${sp.s * (1 - tt * 0.5)})`;
      });
      flash.style.opacity = rv ? 0.2 * Math.exp(-16 * ru) : 0;
    } else { curQ = -1; pulse.style.opacity = 0; flash.style.opacity = t >= END + 0.15 && t < END + 0.4 ? 0.25 * Math.exp(-14 * (t - END - 0.15)) : 0; }

    // --- závěr ---
    const e = t - END;
    end.style.display = e >= 0 ? "block" : "none";
    if (e >= 0) {
      const k = easeOutBack((e - 0.15) / 0.5);
      e1.style.opacity = clamp(k * 2); e1.style.transform = `scale(${mix(1.4, 1, clamp(k))}) translateY(${(1 - clamp(k)) * 40}px)`;
      eSq.forEach((s, i) => { const kk = easeOutBack((e - 0.7 - i * 0.12) / 0.4); s.style.opacity = clamp(kk * 2); s.style.transform = `scale(${clamp(kk, 0, 1.2)}) rotate(${(1 - clamp(kk)) * -18}deg)`; });
      const k2 = easeOut((e - 1.1) / 0.4); e2.style.opacity = k2; e2.style.transform = `translateY(${(1 - k2) * 30}px)`;
      const arrow = e2.querySelector("svg"); arrow.style.transform = `translateY(${Math.sin(e * 7) * 6}px)`;
      const k3 = easeOutBack((e - 1.45) / 0.5); cta.style.opacity = clamp(k3 * 2); cta.style.transform = `translateY(${(1 - clamp(k3)) * 90}px) scale(${mix(0.94, 1, clamp(k3))})`;
    }
  }

  return { duration: DURATION, ready, render };
}
