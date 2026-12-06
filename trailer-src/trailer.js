// Hejtman · animace ze hry v three.js.
// Celý film je čistá funkce času: render(t) vykreslí snímek t (0 až DURATION sekund).
// Stejné volání používá přehrávač na stránce i záznam do mp4 (viz README.md).
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight, PointLight,
  Mesh, Group, Shape, Path, Vector2, Vector3, ExtrudeGeometry, MeshStandardMaterial, MeshBasicMaterial,
  PlaneGeometry, BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, RingGeometry, InstancedMesh,
  Object3D, Points, BufferGeometry, BufferAttribute, ShaderMaterial, AdditiveBlending, CanvasTexture,
  Sprite, SpriteMaterial, QuadraticBezierCurve3, ACESFilmicToneMapping, SRGBColorSpace, DoubleSide,
  LineLoop, LineBasicMaterial, DynamicDrawUsage
} from "three";
import { REGIONS } from "./mapdata.js";

export const DURATION = 24;

/* ---------- pomocné funkce ---------- */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const easeOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
const easeOutBack = (k) => { k = clamp(k); const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const easeOutBounce = (k) => {
  k = clamp(k);
  if (k < 1 / 2.75) return 7.5625 * k * k;
  if (k < 2 / 2.75) { k -= 1.5 / 2.75; return 7.5625 * k * k + 0.75; }
  if (k < 2.5 / 2.75) { k -= 2.25 / 2.75; return 7.5625 * k * k + 0.9375; }
  k -= 2.625 / 2.75; return 7.5625 * k * k + 0.984375;
};
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------- barvy (z tokens.ts hry) ---------- */
const HOUSE = {
  red: { name: "Ty", hex: 0xa43b32, light: 0xff9a86 },
  blue: { name: "Opat", hex: 0x2c5f8a, light: 0x8cc4f5 },
  green: { name: "Maršálek", hex: 0x3f8a52, light: 0x9be0a8 }
};
const NEUTRAL = new Color(0xe9dfc4);
const SIDE = (c) => c.clone().multiplyScalar(0.55);

/* ---------- mapa → svět ---------- */
const S = 0.019, CX = 500, CY = 285, H0 = 0.22;
const wx = (x) => (x - CX) * S;
const wz = (y) => (y - CY) * S;
const pole = {};
for (const [id, r] of Object.entries(REGIONS)) pole[id] = new Vector3(wx(r.pole[0]), 0, wz(r.pole[1]));

/* ---------- scénář ---------- */
// Útok: z kraje `from` do kraje `to`. V okamžiku dopadu kraj změní majitele.
const IMPACT_DELAY = 0.55;
const attacks = [
  { from: "plzensko", to: "zatecko", o: "red", launch: 6.9, label: "+1 000" },
  { from: "brnensko", to: "bechynsko", o: "blue", launch: 9.15 },
  { from: "plzensko", to: "chebsko", o: "red", launch: 10.05 },
  { from: "hradecko", to: "chrudimsko", o: "green", launch: 10.95, pin: true },
  { from: "zatecko", to: "kourimsko", o: "red", launch: 11.85 },
  { from: "kourimsko", to: "jihlavsko", o: "red", launch: 12.75 },
  { from: "chrudimsko", to: "olomoucko", o: "green", launch: 13.65 },
  // dobývání hradu v Brněnsku: tři útoky, tři věže
  { from: "jihlavsko", to: "brnensko", o: "red", launch: 15.35, hit: 0 },
  { from: "jihlavsko", to: "brnensko", o: "red", launch: 16.65, hit: 1 },
  { from: "jihlavsko", to: "brnensko", o: "red", launch: 17.95, hit: 2 },
  // vítězství
  { from: "kourimsko", to: "prazsko", o: "red", launch: 20.6 },
  { from: "kourimsko", to: "boleslavsko", o: "red", launch: 20.9 },
  { from: "brnensko", to: "hradistsko", o: "red", launch: 21.2 }
];
for (const a of attacks) a.impact = a.launch + IMPACT_DELAY;

const flips = [
  { t: 2.7, r: "plzensko", o: "red" }, { t: 3.0, r: "brnensko", o: "blue" }, { t: 3.3, r: "hradecko", o: "green" }
];
for (const a of attacks) {
  // hrad padá až třetím zásahem; první dva útoky kraj nezískají
  if (a.hit === 0 || a.hit === 1) continue;
  flips.push({ t: a.impact, r: a.to, o: a.o });
}
const flipsBy = {};
for (const f of flips) (flipsBy[f.r] ||= []).push(f);
for (const k in flipsBy) flipsBy[k].sort((a, b) => a.t - b.t);

const castles = [
  { id: "c-red", region: "plzensko", o: "red", tIn: 2.0 },
  { id: "c-blue", region: "brnensko", o: "blue", tIn: 2.3, hits: [15.9, 17.2, 18.5], tDead: 18.5 },
  { id: "c-green", region: "hradecko", o: "green", tIn: 2.6 },
  { id: "c-red2", region: "brnensko", o: "red", tIn: 19.5 }
];
const PIN = { region: "chrudimsko", t: 11.1 };
const CROWN = { region: "kourimsko", t: 21.6 };

const shakes = [];
for (const a of attacks) shakes.push({ t: a.impact, amp: a.hit != null ? 0.25 : 0.07 });
shakes.push({ t: 18.5, amp: 0.4 }, { t: CROWN.t, amp: 0.06 });
for (const c of castles) shakes.push({ t: c.tIn + 0.7, amp: 0.07 });

/* kamera: [čas, pozice, cíl, zorný úhel] */
const CAM = [
  [0.0, [-11, 1.7, 9.5], [0, 0, 0.4], 40],
  [3.0, [-3.5, 9.5, 9.5], [0, 0, 0.4], 38],
  [4.2, [-6.5, 6.8, 6.4], [-4.8, 0, -0.3], 36],
  [7.6, [-5.2, 5.2, 5.2], [-4.6, 0, -1.4], 34],
  [8.8, [3.6, 12.8, 10.6], [1.6, 0, 0.5], 45],
  [11.0, [4.5, 8.2, 6.2], [2.2, 0, 0], 38],
  [13.2, [2.0, 12.2, 10.4], [1.4, 0, 0.5], 45],
  [14.6, [1.2, 4.4, 8.6], [2.6, 0.2, 2.1], 34],
  [17.0, [5.6, 3.5, 6.3], [3.2, 0.5, 2.7], 32],
  [18.9, [2.0, 3.1, 6.7], [3.2, 0.4, 2.7], 32],
  [20.2, [0, 10.0, 12.0], [0, 0.3, 0.6], 40],
  [22.3, [-5.2, 6.4, 7.6], [-1.5, 1.9, 0], 36],
  [24.0, [-11, 3.6, 9.8], [-0.8, 0.8, 0], 40]
];
const camState = { p: new Vector3(), l: new Vector3(), fov: 40 };
function cameraAt(t) {
  let i = 0;
  while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
  const [t0, p0, l0, f0] = CAM[i], [t1, p1, l1, f1] = CAM[i + 1];
  // Catmull-Rom mezi sousedy, ať pohyb plyne bez zastavení v klíčových bodech
  const k = clamp((t - t0) / (t1 - t0));
  const pm = CAM[Math.max(0, i - 1)], pn = CAM[Math.min(CAM.length - 1, i + 2)];
  const cr = (a, b, c, d, u) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  const eased = mix(k, smooth(k), 0.5);
  for (let n = 0; n < 3; n++) {
    camState.p.setComponent(n, cr(pm[1][n], p0[n], p1[n], pn[1][n], eased));
    camState.l.setComponent(n, cr(pm[2][n], l0[n], l1[n], pn[2][n], eased));
  }
  camState.fov = mix(f0, f1, smooth(k));
  return camState;
}

/* ---------- textury ---------- */
function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
function tableTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d"), r = g.createRadialGradient(256, 256, 20, 256, 256, 256);
  r.addColorStop(0, "#1d5240"); r.addColorStop(0.55, "#0e3025"); r.addColorStop(1, "#04130d");
  g.fillStyle = r; g.fillRect(0, 0, 512, 512);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

/* ---------- částice (jiskry a prach), poloha je funkce času v shaderu ---------- */
const PV = `
uniform float uTime, uScale, uG;
attribute vec3 aVel; attribute float aT0, aLife, aSize; attribute vec3 aColor;
varying vec3 vColor; varying float vA;
void main(){
  float dt = uTime - aT0;
  vColor = aColor;
  if (dt < 0. || dt > aLife) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; vA = 0.; return; }
  vec3 p = position + aVel * dt; p.y -= 0.5 * uG * dt * dt; p.y = max(p.y, 0.24);
  float k = dt / aLife;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uScale * (1. - k * .6) / (-mv.z);
  vA = 1. - k;
}`;
const PF = `
uniform float uAlpha; varying vec3 vColor; varying float vA;
void main(){
  float d = length(gl_PointCoord - .5);
  float a = smoothstep(.5, .1, d) * vA * uAlpha;
  if (a < .01) discard;
  gl_FragColor = vec4(vColor, a);
  #include <colorspace_fragment>
}`;
function particleSystem(list, { additive, g, alpha }) {
  const n = list.length, pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), col = new Float32Array(n * 3),
    t0 = new Float32Array(n), life = new Float32Array(n), size = new Float32Array(n);
  list.forEach((p, i) => {
    pos.set(p.pos, i * 3); vel.set(p.vel, i * 3); col.set([p.col.r, p.col.g, p.col.b], i * 3);
    t0[i] = p.t0; life[i] = p.life; size[i] = p.size;
  });
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("aVel", new BufferAttribute(vel, 3));
  geo.setAttribute("aColor", new BufferAttribute(col, 3));
  geo.setAttribute("aT0", new BufferAttribute(t0, 1));
  geo.setAttribute("aLife", new BufferAttribute(life, 1));
  geo.setAttribute("aSize", new BufferAttribute(size, 1));
  const mat = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 500 }, uG: { value: g }, uAlpha: { value: alpha } },
    vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false,
    blending: additive ? AdditiveBlending : 1
  });
  const pts = new Points(geo, mat); pts.frustumCulled = false; return pts;
}

/* ---------- hrad ---------- */
const boxG = new BoxGeometry(1, 1, 1);
const cylG = new CylinderGeometry(1, 1, 1, 12);
const coneG = new ConeGeometry(1, 1, 12);
const pyrG = new ConeGeometry(1, 1, 4); pyrG.rotateY(Math.PI / 4);
function part(geo, mat, sx, sy, sz, x, y, z) {
  const m = new Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); return m;
}
function makeCastle(hex) {
  const stone = new MeshStandardMaterial({ color: 0xdccfae, roughness: 0.9 });
  const dark = new MeshStandardMaterial({ color: 0x3a2c1c, roughness: 0.9 });
  const roof = new MeshStandardMaterial({ color: hex, roughness: 0.55, emissive: new Color(hex).multiplyScalar(0.12) });
  const g = new Group();
  const body = new Group(); g.add(body);
  body.add(part(boxG, stone, 1.2, 0.26, 0.8, 0, 0.13, 0));
  const keep = new Group(); keep.position.set(0, 0.26, -0.14); body.add(keep);
  keep.add(part(boxG, stone, 0.54, 0.82, 0.5, 0, 0.41, 0));
  keep.add(part(pyrG, roof, 0.46, 0.5, 0.46, 0, 1.07, 0));
  const pole = part(cylG, dark, 0.012, 0.5, 0.012, 0, 1.58, 0); keep.add(pole);
  const flag = new Mesh(new PlaneGeometry(0.34, 0.2), new MeshStandardMaterial({ color: hex, side: DoubleSide, roughness: 0.6, emissive: new Color(hex).multiplyScalar(0.25) }));
  flag.position.set(0.17, 1.72, 0); keep.add(flag);
  const towers = [];
  [-0.5, 0, 0.5].forEach((x, i) => {
    const t = new Group(); t.position.set(x, 0.26, 0.28); body.add(t);
    t.add(part(cylG, stone, 0.15, 0.52, 0.15, 0, 0.26, 0));
    t.add(part(coneG, roof, 0.2, 0.3, 0.2, 0, 0.67, 0));
    if (i === 1) t.add(part(boxG, dark, 0.2, 0.2, 0.05, 0, 0.1, 0.14));
    towers.push(t);
  });
  g.scale.setScalar(0.92);
  return { group: g, body, keep, flag, towers };
}

/* ---------- koruna ---------- */
function makeCrown() {
  const sh = new Shape();
  sh.moveTo(-0.5, 0); sh.lineTo(0.5, 0); sh.lineTo(0.58, 0.58); sh.lineTo(0.3, 0.3); sh.lineTo(0, 0.78);
  sh.lineTo(-0.3, 0.3); sh.lineTo(-0.58, 0.58); sh.closePath();
  const geo = new ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  geo.translate(0, 0, -0.08);
  const gold = new MeshStandardMaterial({ color: 0xe8bd54, metalness: 0.75, roughness: 0.28, emissive: 0x6a4a10, emissiveIntensity: 0.6 });
  const g = new Group(); g.add(new Mesh(geo, gold));
  const ball = new SphereGeometry(0.075, 14, 10);
  [[-0.58, 0.62], [0, 0.82], [0.58, 0.62]].forEach(([x, y]) => { const b = new Mesh(ball, gold); b.position.set(x, y, 0); g.add(b); });
  const band = new Mesh(new BoxGeometry(1.08, 0.12, 0.2), new MeshStandardMaterial({ color: 0xa43b32, roughness: 0.4, metalness: 0.2 }));
  band.position.set(0, 0.06, 0); g.add(band);
  return g;
}

/* ---------- přehrávač ---------- */
export function createTrailer(host, opts = {}) {
  const pixelRatio = opts.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 1.5);
  const canvas = document.createElement("canvas");
  canvas.className = "tr-canvas";
  host.prepend(canvas);
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.preserve });
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  scene.background = new Color(0x04130d);
  scene.fog = new Fog(0x04130d, 22, 48);
  const camera = new PerspectiveCamera(40, 16 / 9, 0.1, 80);

  scene.add(new HemisphereLight(0xfff1d6, 0x0d3a2c, 1.15));
  const sun = new DirectionalLight(0xffe2b0, 2.5); sun.position.set(-8, 14, 7); scene.add(sun);
  const rim = new DirectionalLight(0x8fb8ff, 0.7); rim.position.set(9, 6, -9); scene.add(rim);
  const flash = new PointLight(0xffd9a0, 0, 9, 1.6); scene.add(flash);
  const crownLight = new PointLight(0xffd36a, 0, 14, 1.4); scene.add(crownLight);

  const table = new Mesh(new PlaneGeometry(70, 46), new MeshBasicMaterial({ map: tableTexture() }));
  table.rotation.x = -Math.PI / 2; table.position.y = -0.02; scene.add(table);

  const glow = glowTexture();

  /* kraje */
  const regions = {};
  const center = new Vector3(0, 0, 0);
  for (const [id, r] of Object.entries(REGIONS)) {
    const shapes = [], loops = [];
    for (const rings of r.shapes) {
      if (rings[0].length < 16) continue; // drobný zbytek obrysu
      const toPts = (flat) => { const p = []; for (let i = 0; i < flat.length; i += 2) p.push(new Vector2(wx(flat[i]), -wz(flat[i + 1]))); return p; };
      const sh = new Shape(toPts(rings[0]));
      for (let k = 1; k < rings.length; k++) sh.holes.push(new Path(toPts(rings[k])));
      shapes.push(sh);
      rings.forEach((flat) => {
        const arr = new Float32Array((flat.length / 2) * 3);
        for (let i = 0; i < flat.length; i += 2) arr.set([wx(flat[i]), 1.002, wz(flat[i + 1])], (i / 2) * 3);
        const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(arr, 3));
        loops.push(new LineLoop(g, new LineBasicMaterial({ color: 0x2b2113, transparent: true, opacity: 0.6 })));
      });
    }
    const geo = new ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false, curveSegments: 1 });
    geo.rotateX(-Math.PI / 2);
    const cap = new MeshStandardMaterial({ color: NEUTRAL, roughness: 0.8, metalness: 0.02 });
    const side = new MeshStandardMaterial({ color: SIDE(NEUTRAL), roughness: 0.85 });
    const group = new Group();
    group.add(new Mesh(geo, [cap, side]));
    loops.forEach((l) => group.add(l));
    scene.add(group);
    const dist = Math.hypot(pole[id].x - center.x, pole[id].z - center.z);
    regions[id] = { id, group, cap, side, delay: 0.1 + dist * 0.2, x: wx(r.pole[0]) };
  }

  /* hrady */
  const castleObjs = castles.map((c) => {
    const k = makeCastle(HOUSE[c.o].hex);
    k.group.position.copy(pole[c.region]);
    scene.add(k.group);
    return { ...c, ...k };
  });
  const rubble = part(boxG, new MeshStandardMaterial({ color: 0x8b7f66, roughness: 1 }), 1.1, 0.12, 0.8, pole.brnensko.x, 0, pole.brnensko.z);
  scene.add(rubble);

  /* trosky */
  const debris = [];
  const stoneMatD = new MeshStandardMaterial({ color: 0xcfc2a0, roughness: 0.95 });
  const R = rng(7);
  const addDebris = (t0, at, n, speed, up) => {
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, s = speed * (0.4 + R());
      debris.push({ t0, p: at.clone(), v: new Vector3(Math.cos(a) * s, up * (0.6 + R()), Math.sin(a) * s), r: new Vector3(R() * 9, R() * 9, R() * 9), size: 0.05 + R() * 0.08, life: 1.6 + R() * 0.6 });
    }
  };
  const towerSpot = (castle, i) => new Vector3(pole[castle.region].x + (i - 1) * 0.46, H0 + 0.5, pole[castle.region].z + 0.26);
  const blue = castles.find((c) => c.hits);
  blue.hits.forEach((t, i) => addDebris(t, towerSpot(blue, i), 12, 1.6, 3.4));
  addDebris(18.5, new Vector3(pole.brnensko.x, H0 + 0.7, pole.brnensko.z), 42, 2.4, 4.2);
  const debrisMesh = new InstancedMesh(boxG, stoneMatD, debris.length);
  debrisMesh.instanceMatrix.setUsage(DynamicDrawUsage); debrisMesh.frustumCulled = false; scene.add(debrisMesh);
  const dummy = new Object3D();

  /* částice */
  const sparkList = [], dustList = [];
  const P = rng(11);
  const burst = (list, t0, at, n, speed, up, colors, size, life) => {
    for (let i = 0; i < n; i++) {
      const a = P() * Math.PI * 2, s = speed * (0.3 + P() * 0.9);
      list.push({ t0: t0 + P() * 0.05, pos: [at.x, at.y, at.z], vel: [Math.cos(a) * s, up * (0.5 + P()), Math.sin(a) * s],
        col: colors[(P() * colors.length) | 0], size: size * (0.6 + P() * 0.8), life: life * (0.7 + P() * 0.6) });
    }
  };
  const gold = new Color(0xffd36a), pale = new Color(0xfff0c0), dustC = new Color(0xb9ab8c);
  for (const a of attacks) {
    const at = pole[a.to].clone(); at.y = H0 + 0.1;
    const hc = new Color(HOUSE[a.o].light);
    burst(sparkList, a.impact, at, a.hit != null ? 18 : 30, 2.4, 3.4, [hc, gold, pale], 0.14, 1.1);
    burst(dustList, a.impact, at, 8, 0.9, 0.7, [dustC], 0.7, 1.5);
  }
  for (const c of castles) {
    const at = pole[c.region].clone(); at.y = H0 + 0.1;
    burst(dustList, c.tIn + 0.7, at, 14, 1.2, 0.6, [dustC], 0.9, 1.5);
  }
  blue.hits.forEach((t, i) => { const at = towerSpot(blue, i); burst(dustList, t, at, 14, 1.3, 1.2, [dustC], 0.9, 1.8); burst(sparkList, t, at, 10, 2, 3, [gold, pale], 0.12, 1); });
  burst(dustList, 18.5, new Vector3(pole.brnensko.x, H0 + 0.4, pole.brnensko.z), 34, 2, 1.6, [dustC], 0.95, 2.2);
  burst(sparkList, 18.5, new Vector3(pole.brnensko.x, H0 + 0.6, pole.brnensko.z), 30, 3, 4, [gold, pale], 0.14, 1.2);
  const cp = new Vector3(pole.kourimsko.x, 3.0, pole.kourimsko.z);
  for (let i = 0; i < 160; i++) {
    const a = P() * Math.PI * 2, s = 0.6 + P() * 1.8;
    sparkList.push({ t0: CROWN.t + 0.2 + P() * 2.1, pos: [cp.x, cp.y - 0.2, cp.z], vel: [Math.cos(a) * s, 1.4 + P() * 2.4, Math.sin(a) * s],
      col: [gold, pale, new Color(HOUSE.red.light)][(P() * 3) | 0], size: 0.09 + P() * 0.09, life: 1.4 + P() * 0.8 });
  }
  const moteList = [], M = rng(23);
  for (let i = 0; i < 120; i++) moteList.push({ t0: -5 + M() * 29, pos: [(M() - 0.5) * 20, 0.6 + M() * 3, (M() - 0.5) * 11], vel: [0.05 + M() * 0.1, 0.08 + M() * 0.12, (M() - 0.5) * 0.1],
    col: new Color(M() > 0.4 ? 0xffe2a0 : 0xbfe0c8), size: 0.05 + M() * 0.07, life: 4 + M() * 3 });
  const motes = particleSystem(moteList, { additive: true, g: 0, alpha: 0.55 });
  const sparks = particleSystem(sparkList, { additive: true, g: 5.5, alpha: 1 });
  const dust = particleSystem(dustList, { additive: false, g: -0.4, alpha: 0.26 });
  scene.add(motes, dust, sparks);

  /* útoky: kometa, prstence, záblesk */
  const glowMats = {};
  for (const k of Object.keys(HOUSE)) glowMats[k] = new SpriteMaterial({ map: glow, color: HOUSE[k].light, transparent: true, blending: AdditiveBlending, depthWrite: false });
  const goldMat = new SpriteMaterial({ map: glow, color: 0xffe3a0, transparent: true, blending: AdditiveBlending, depthWrite: false });
  const attackObjs = attacks.map((a) => {
    const from = pole[a.from].clone(), to = pole[a.to].clone();
    from.y = H0 + 0.5; to.y = H0 + 0.15;
    const mid = from.clone().lerp(to, 0.5); mid.y = Math.max(2.2, from.distanceTo(to) * 0.55);
    const curve = new QuadraticBezierCurve3(from, mid, to);
    const trail = Array.from({ length: 11 }, () => { const s = new Sprite(glowMats[a.o]); s.visible = false; scene.add(s); return s; });
    const ring = new Mesh(new RingGeometry(0.26, 0.3, 56), new MeshBasicMaterial({ color: HOUSE[a.o].light, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.position.set(to.x, H0 + 0.04, to.z); scene.add(ring);
    const ring2 = ring.clone(); ring2.material = ring.material.clone(); scene.add(ring2);
    const fl = new Sprite(goldMat.clone()); fl.visible = false; fl.position.set(to.x, H0 + 0.4, to.z); scene.add(fl);
    return { a, curve, trail, ring, ring2, fl, to };
  });
  const landRings = castles.map((c) => {
    const r = new Mesh(new RingGeometry(0.3, 0.36, 48), new MeshBasicMaterial({ color: 0xfff0c0, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
    r.rotation.x = -Math.PI / 2; r.visible = false; r.position.set(pole[c.region].x, H0 + 0.04, pole[c.region].z); scene.add(r); return r;
  });

  /* špendlík mapové otázky */
  const pin = new Group();
  const pinMat = new MeshStandardMaterial({ color: 0xfff6dc, roughness: 0.35, emissive: 0xffd36a, emissiveIntensity: 0.55 });
  const cone = part(coneG, pinMat, 0.15, 0.55, 0.15, 0, 0.275, 0); cone.rotation.x = Math.PI;
  pin.add(cone, part(new SphereGeometry(1, 20, 14), pinMat, 0.2, 0.2, 0.2, 0, 0.62, 0));
  pin.visible = false; scene.add(pin);
  const pinRings = [0, 1, 2].map(() => {
    const r = new Mesh(new RingGeometry(0.28, 0.33, 56), new MeshBasicMaterial({ color: 0xffe9b0, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
    r.rotation.x = -Math.PI / 2; r.visible = false; r.position.set(pole[PIN.region].x, H0 + 0.05, pole[PIN.region].z); scene.add(r); return r;
  });

  /* koruna */
  const crown = makeCrown(); crown.visible = false; scene.add(crown);
  const crownGlow = new Sprite(goldMat.clone()); crownGlow.visible = false; scene.add(crownGlow);

  /* ---------- překryvy ---------- */
  const el = (cls, html = "", parent = host) => { const d = document.createElement("div"); d.className = cls; if (html) d.innerHTML = html; parent.append(d); return d; };
  const hex = (h) => "#" + HOUSE[h].hex.toString(16).padStart(6, "0");
  const shield = (color, cls = "") => `<svg class="tr-sh ${cls}" viewBox="0 0 24 28"><path d="M12 1.5 22 5v9c0 6-5 10.5-10 13C7 24.5 2 20 2 14V5z" fill="${color}" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/></svg>`;
  const letterShield = (l) => `<svg class="tr-ls" viewBox="0 0 24 28"><path d="M12 1.5 22 5v9c0 6-5 10.5-10 13C7 24.5 2 20 2 14V5z" fill="#fffaf0" stroke="#b59a63" stroke-width="1.5"/><text x="12" y="18" text-anchor="middle">${l}</text></svg>`;
  const mapSvg = (() => {
    let d = "";
    for (const [id, r] of Object.entries(REGIONS)) {
      const p = r.shapes.map((rings) => rings.map((f) => { let o = "M" + f[0] + " " + f[1]; for (let i = 2; i < f.length; i += 2) o += "L" + f[i] + " " + f[i + 1]; return o + "Z"; }).join("")).join("");
      d += `<path data-r="${id}" d="${p}" fill-rule="evenodd"/>`;
    }
    return `<svg class="tr-map" viewBox="40 20 920 530">${d}<g class="tr-pinsvg"><circle class="tr-ping" r="40"/><path d="M0 0c-14-22-24-32-24-48a24 24 0 0 1 48 0c0 16-10 26-24 48z" transform="translate(0 0)"/><circle cy="-48" r="9"/></g></svg>`;
  })();
  const ui = {
    vignette: el("tr-vignette"),
    cap: el("tr-cap", `<strong></strong><span></span>`),
    hud: el("tr-hud", Object.entries(HOUSE).map(([k, h]) => `<div class="tr-house" data-h="${k}"><i style="background:${hex(k)}"></i><b>${h.name}</b><em>0</em></div>`).join("")),
    phone: el("tr-phone", `<div class="tr-bezel"><div class="tr-screen">
      <div class="tr-status"><span>9:41</span><i class="tr-island"></i><span class="tr-bat"></span></div>
      <div class="tr-body">
        <p class="tr-kolo"></p><p class="tr-title"></p><p class="tr-vs"></p><p class="tr-sub"></p>
        <div class="tr-t"><i></i></div>
        <div class="tr-qcard"><small><u></u>Vyhodnocení</small><p></p></div>
        <div class="tr-mapq"><small><u></u>Mapová otázka</small><p></p>${mapSvg}</div>
        <ol class="tr-ans">${[0, 1, 2, 3].map((i) => `<li>${letterShield("ABCD"[i])}<span></span><b class="tr-chk"></b><em class="tr-x"></em><span class="tr-seals"><i></i><i></i></span></li>`).join("")}</ol>
        <div class="tr-confirm">Potvrdit špendlík</div><div class="tr-fb"><small></small><strong></strong><hr><small>Zápis do kroniky</small><p></p></div>
      </div></div></div>`),
    def: el("tr-def", `<small>Obrana hradu</small><div><i></i><i></i><i></i></div>`),
    pts: el("tr-pts"),
    end: opts.endCard ? el("tr-end", `<img src="/assets/img/ikona.webp" alt="" width="120" height="120"><strong>Hejtman</strong><span>Věděním dobuď zemi</span><em>App Store · Google Play</em>`) : null,
    fade: el("tr-fade")
  };
  const q$ = (sel) => ui.phone.querySelector(sel);
  const capMain = ui.cap.querySelector("strong"), capSub = ui.cap.querySelector("span");
  const dom = { kolo: q$(".tr-kolo"), title: q$(".tr-title"), vs: q$(".tr-vs"), sub: q$(".tr-sub"), timer: q$(".tr-t i"), qcard: q$(".tr-qcard"), qtext: q$(".tr-qcard p"),
    mapq: q$(".tr-mapq"), mapqText: q$(".tr-mapq p"), ans: [...ui.phone.querySelectorAll(".tr-ans li")], fb: q$(".tr-fb"), confirm: q$(".tr-confirm"), fbHead: q$(".tr-fb small"), fbMain: q$(".tr-fb strong"), fbFact: q$(".tr-fb p"),
    pin: q$(".tr-pinsvg"), ping: q$(".tr-ping"), screen: q$(".tr-screen") };
  const mapPaths = Object.fromEntries([...ui.phone.querySelectorAll(".tr-map path[data-r]")].map((p) => [p.dataset.r, p]));
  const defTowers = [...ui.def.querySelectorAll("i")];
  const hudRows = Object.fromEntries([...ui.hud.querySelectorAll(".tr-house")].map((e) => [e.dataset.h, e.querySelector("em")]));

  const CAPS = [
    [0.5, 3.5, "Čtrnáct krajů čeká na pána", "Kraje Koruny české"],
    [3.8, 8.4, "Odpověz správně, získej území", "Každá otázka je tah"],
    [8.7, 14.2, "Tři rody, jedna koruna", "Soupeři nespí"],
    [14.5, 19.7, "Tři útoky a hrad padne", "Dlouhá hra o hrady"],
    [20.4, opts.endCard ? 22.6 : 23.4, "Věděním dobuď zemi", "Hejtman"]
  ];
  // Otázky jako ve hře: hlavička, otázka, čtyři odpovědi, vyhodnocení a zápis do kroniky.
  const HN = { red: "Tvůj rod", blue: "Rod Opat", green: "Rod Maršálek" };
  const QS = [
    { t0: 4.1, rev: 6.2, pick: 1, ok: 1, o: "red", foe: "green", kolo: "KOLO 1/10 · Dějiny", title: "Boj o Žatecko", sub: "Výsledek tvého útoku",
      q: "Ve kterém roce byla založena Univerzita Karlova?", a: ["1212", "1348", "1409", "1526"], fact: "Univerzitu Karlovu založil Karel IV. roku 1348." },
    { t0: 8.6, rev: 9.1, pick: 1, ok: 1, o: "blue", kolo: "KOLO 2/10 · Zeměpis", title: "Boj o Bechyňsko", sub: "Útok rodu Opat",
      q: "Hlavní město Rakouska?", a: ["Salzburg", "Vídeň", "Linec", "Štýrský Hradec"], fact: "Vídeň leží na Dunaji." },
    { t0: 9.5, rev: 10.0, pick: 0, ok: 0, o: "red", kolo: "KOLO 3/10 · Příroda", title: "Boj o Chebsko", sub: "Výsledek tvého útoku",
      q: "Nejvyšší hora České republiky?", a: ["Sněžka", "Lysá hora", "Praděd", "Radhošť"], fact: "Sněžka měří 1 603 metrů." },
    { t0: 10.4, rev: 11.0, o: "green", map: "chrudimsko", kolo: "KOLO 4/10 · Mapa", title: "Boj o Chrudimsko", sub: "Útok rodu Maršálek", q: "Kde leží Chrudimsko?", fact: "Špendlík padl přesně do cíle." },
    { t0: 11.3, rev: 11.8, pick: 1, ok: 1, o: "red", kolo: "KOLO 5/10 · Zeměpis", title: "Boj o Kouřimsko", sub: "Výsledek tvého útoku",
      q: "Která řeka protéká Prahou?", a: ["Labe", "Vltava", "Odra", "Morava"], fact: "Vltava je nejdelší řeka v Česku." },
    { t0: 12.2, rev: 12.7, pick: 1, ok: 1, o: "red", kolo: "KOLO 6/10 · Dějiny", title: "Boj o Jihlavsko", sub: "Výsledek tvého útoku",
      q: "V jakém roce byla bitva na Bílé hoře?", a: ["1526", "1620", "1648", "1415"], fact: "Bitva se odehrála 8. listopadu 1620." },
    { t0: 13.1, rev: 13.6, pick: 0, ok: 0, o: "green", kolo: "KOLO 7/10 · Dějiny", title: "Boj o Olomoucko", sub: "Útok rodu Maršálek",
      q: "Kdo dal založit Karlův most?", a: ["Karel IV.", "Václav IV.", "Jan Lucemburský", "Přemysl Otakar II."], fact: "Základní kámen byl položen roku 1357." }
  ];
  let curQ = -1;
  const win = (t, a, b, f = 0.3) => smooth((t - a) / f) * (1 - smooth((t - (b - f)) / f));
  const setText = (node, s) => { if (node.textContent !== s) node.textContent = s; };
  const setCls = (node, cls, on) => node.classList.toggle(cls, on);
  const pinPos = REGIONS[PIN.region].pole;

  function overlays(t, counts) {
    // titulky
    const c = CAPS.find((x) => t >= x[0] && t < x[1]);
    if (c) { const w = win(t, c[0], c[1], 0.35); setText(capMain, c[2]); setText(capSub, c[3]); ui.cap.style.opacity = w; ui.cap.style.transform = `translateY(${(1 - w) * 10}px)`; }
    else ui.cap.style.opacity = 0;
    for (const k in hudRows) setText(hudRows[k], String(counts[k]));
    ui.hud.style.opacity = smooth((t - 2.6) / 0.5) * (1 - smooth((t - (opts.endCard ? 22.5 : 23.3)) / 0.4));
    // telefon s otázkou jako ve hře
    const pw = win(t, 3.8, 14.3, 0.5), pin = easeOutBack((t - 3.8) / 0.7), out = smooth((t - 13.9) / 0.4);
    ui.phone.style.opacity = clamp(pw * 1.4);
    const bob = Math.sin(t * 1.6) * 0.8;
    ui.phone.style.transform = `translate3d(${(1 - Math.min(pin, 1)) * 60 + out * 40}%, ${bob}%, 0) rotateY(${-14 + Math.sin(t * 0.9) * 2.5}deg) rotateX(${3 + Math.cos(t * 1.1)}deg)`;
    if (pw > 0.001) {
      let qi = 0; QS.forEach((q, i) => { if (t >= q.t0) qi = i; });
      const q = QS[qi];
      if (qi !== curQ) {
        curQ = qi;
        setText(dom.kolo, q.kolo); setText(dom.title, q.title); setText(dom.sub, q.sub);
        dom.vs.innerHTML = q.foe ? `${shield(hex(q.o))}<svg class="tr-sw" viewBox="0 0 24 24"><path d="M5 19 19 5m-3 0h3v3M5 5l14 14" stroke="#58645C" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>${shield(hex(q.foe))}<span>Rod Dubských</span>` : `${shield(hex(q.o))}<span>${HN[q.o]}</span>`;
        const text = q.q;
        dom.qtext.innerHTML = `<b>${text[0]}</b>${text.slice(1)}`;
        dom.mapqText.innerHTML = `<b>${text[0]}</b>${text.slice(1)}`;
        setCls(dom.qcard, "off", !!q.map); setCls(dom.mapq, "on", !!q.map); setCls(ui.phone.querySelector(".tr-ans"), "off", !!q.map);
        if (!q.map) dom.ans.forEach((li, i) => setText(li.querySelector("span"), q.a[i]));
        for (const id in mapPaths) setCls(mapPaths[id], "hit", false);
      }
      const rev = t >= q.rev, aim = !rev && t >= q.rev - 0.25;
      dom.timer.style.width = `${100 - 55 * clamp((t - q.t0) / (q.rev - q.t0 + 0.2))}%`;
      dom.ans.forEach((li, i) => { setCls(li, "pick", !q.map && aim && i === q.pick); setCls(li, "ok", !q.map && rev && i === q.ok); setCls(li, "dim", !q.map && rev && i !== q.ok); });
      setCls(dom.fb, "on", rev);
      setCls(dom.confirm, "on", !!q.map && !rev && t >= q.t0 + 0.7);
      setText(dom.fbHead, q.o === "red" ? "Tvoje odpověď" : "Odpověď soupeře"); setText(dom.fbMain, q.map ? "Přesně" : "Správně"); setText(dom.fbFact, q.fact);
      if (q.map) {
        setCls(mapPaths[q.map], "hit", rev);
        const k = clamp((t - (q.t0 + 0.25)) / 0.5), drop = (1 - k * k) * 190;
        dom.pin.setAttribute("transform", `translate(${pinPos[0]} ${pinPos[1] - drop})`);
        dom.pin.style.opacity = k > 0 ? 1 : 0;
        const pg = clamp((t - (q.t0 + 0.75)) / 0.6); dom.ping.setAttribute("r", String(30 + pg * 150)); dom.ping.style.opacity = pg > 0 && pg < 1 ? 1 - pg : 0;
      }
    }
    // obrana hradu
    ui.def.style.opacity = win(t, 14.6, 19.4, 0.3);
    defTowers.forEach((d, i) => setCls(d, "down", t > blue.hits[i] + 0.02));
    // body za odpověď
    const pl = attacks.find((a) => a.label && t >= a.impact && t < a.impact + 1.2);
    if (pl) { const u = (t - pl.impact) / 1.2; setText(ui.pts, pl.label); ui.pts.style.opacity = 1 - smooth((u - 0.5) / 0.5); ui.pts.style.transform = `translateY(${-u * 36}px)`; } else ui.pts.style.opacity = 0;
    // závěrečná karta (jen v záznamu pro sítě)
    if (ui.end) { const e = smooth((t - 22.75) / 0.45); ui.end.style.opacity = e; ui.end.style.transform = `scale(${0.94 + 0.06 * e})`; }
    // prolnutí
    ui.fade.style.opacity = Math.max(1 - smooth(t / 0.45), opts.endCard ? 0 : smooth((t - (DURATION - 0.5)) / 0.45));
  }

  /* ---------- snímek ---------- */
  let lastT = -1;
  function render(t) {
    t = ((t % DURATION) + DURATION) % DURATION;
    // kraje
    const counts = { red: 0, blue: 0, green: 0 };
    for (const id in regions) {
      const r = regions[id];
      const rise = easeOutBack((t - r.delay) / 1.0);
      let h = H0 * Math.max(0.001, rise);
      let target = NEUTRAL, flashK = 0, flashCol = null;
      const list = flipsBy[id] || [];
      let cur = null, prev = null;
      for (const f of list) { if (f.t <= t) { prev = cur; cur = f; } }
      if (cur) {
        counts[cur.o]++;
        const col = new Color(HOUSE[cur.o].hex), before = prev ? new Color(HOUSE[prev.o].hex) : NEUTRAL;
        const dt = t - cur.t, k = smooth(dt / 0.35);
        target = before.clone().lerp(col, k);
        flashK = Math.max(0, 1 - dt / 0.7); flashCol = new Color(HOUSE[cur.o].light);
        if (dt < 0.9) h += H0 * 1.5 * Math.exp(-4.5 * dt) * Math.abs(Math.sin(dt * 9));
      }
      // vlna vítězství
      const wv = t - (22.4 + (r.x + 9) / 18 * 1.1);
      if (cur && cur.o === "red" && wv > 0 && wv < 0.9) h += H0 * 0.9 * Math.sin((wv / 0.9) * Math.PI);
      r.group.visible = rise > 0.002;
      r.group.scale.y = h; r.h = h;
      r.cap.color.copy(target); r.side.color.copy(SIDE(target));
      if (flashCol) { r.cap.emissive.copy(flashCol).multiplyScalar(flashK * 0.22); } else r.cap.emissive.setScalar(0);
    }
    // hrady
    for (const c of castleObjs) {
      const dt = t - c.tIn;
      const g = c.group, base = regions[c.region].h;
      if (dt < 0 || (c.tDead && t > c.tDead + 0.75)) { g.visible = false; continue; }
      g.visible = true;
      const k = clamp(dt / 0.7);
      g.position.y = base + (1 - easeOutBounce(k)) * 3.2;
      g.scale.setScalar(0.92 * mix(0.75, 1, easeOut(k)));
      c.flag.rotation.y = Math.sin(t * 5 + c.tIn) * 0.35;
      c.towers.forEach((tw, i) => {
        const hit = c.hits ? c.hits[i] : 1e9, hd = t - hit;
        if (hd > 0) { const q = smooth(hd / 0.3); tw.scale.y = mix(1, 0.12, q); tw.rotation.z = (i - 1 || 0.6) * 0.35 * q; tw.position.y = 0.26 - 0.08 * q; }
        else { tw.scale.y = 1; tw.rotation.z = 0; tw.position.y = 0.26; }
      });
      if (c.tDead && t > c.tDead) { const q = clamp((t - c.tDead) / 0.6); c.keep.scale.y = mix(1, 0.08, q); c.body.scale.y = mix(1, 0.25, q); }
    }
    rubble.visible = t > 18.55 && t < 19.9;
    if (rubble.visible) rubble.position.y = regions.brnensko.h + 0.06;
    // útoky
    let flashAmt = 0, flashAt = null;
    for (const o of attackObjs) {
      const a = o.a, p = (t - a.launch) / IMPACT_DELAY, vis = p >= 0 && p < 1;
      o.trail.forEach((s, i) => {
        s.visible = vis;
        if (vis) { const u = clamp(p - i * 0.045, 0, 1); s.position.copy(o.curve.getPoint(u)); s.scale.setScalar(mix(0.85, 0.08, i / 10)); }
      });
      const di = t - a.impact;
      const big = a.hit != null ? 1.5 : 1;
      o.ring.visible = di > 0 && di < 0.9;
      if (o.ring.visible) { o.ring.scale.setScalar(1 + easeOut(di / 0.9) * 6 * big); o.ring.material.opacity = (1 - di / 0.9) * 0.9; }
      o.ring2.visible = di > 0.12 && di < 1.2;
      if (o.ring2.visible) { o.ring2.scale.setScalar(1 + easeOut((di - 0.12) / 1.1) * 9 * big); o.ring2.material.opacity = (1 - (di - 0.12) / 1.1) * 0.5; }
      o.fl.visible = di > 0 && di < 0.5;
      if (o.fl.visible) { o.fl.scale.setScalar(2.6 * big * (1 - di / 0.5) + 0.4); o.fl.material.opacity = 0.75 * (1 - di / 0.5); }
      if (di > 0 && di < 0.22) { const f = 1 - di / 0.22; if (f > flashAmt) { flashAmt = f; flashAt = o.to; } }
    }
    for (const c of castles) {
      const dt = t - (c.tIn + 0.7);
      const f = 1 - dt / 0.6;
      if (f > 0 && dt > 0 && f > flashAmt * 0.5) { /* dopad hradu jen prstencem */ }
    }
    landRings.forEach((r, i) => { const dt = t - (castles[i].tIn + 0.7); r.visible = dt > 0 && dt < 0.9; if (r.visible) { r.scale.setScalar(1 + easeOut(dt / 0.9) * 5); r.material.opacity = (1 - dt / 0.9) * 0.7; } });
    // záblesk světla při dopadu
    if (flashAt) { flash.position.set(flashAt.x, 1.4, flashAt.z); flash.intensity = flashAmt * flashAmt * 5; } else flash.intensity = 0;
    // špendlík
    const pdt = t - PIN.t;
    pin.visible = pdt > -0.8 && pdt < 1.5;
    if (pin.visible) {
      const k = clamp((pdt + 0.8) / 0.8);
      pin.position.set(pole[PIN.region].x, regions[PIN.region].h + (1 - k * k) * 4.2, pole[PIN.region].z);
      pin.rotation.y = t * 3; pin.scale.setScalar(mix(1.2, 1, k));
    }
    pinRings.forEach((r, i) => { const d = pdt - i * 0.18; r.visible = d > 0 && d < 0.9; if (r.visible) { r.scale.setScalar(1 + easeOut(d / 0.9) * 7); r.material.opacity = (1 - d / 0.9) * 0.9; } });
    // koruna
    const cdt = t - CROWN.t;
    crown.visible = crownGlow.visible = cdt > 0;
    if (cdt > 0) {
      const k = easeOutBack(cdt / 1.0);
      crown.position.set(pole[CROWN.region].x, regions[CROWN.region].h + 0.6 + k * 2.3 + Math.sin(t * 2.2) * 0.08, pole[CROWN.region].z);
      crown.rotation.y = -0.43 + Math.sin(cdt * 1.5) * 0.45; crown.scale.setScalar(Math.max(0.01, k) * 2.1);
      crownGlow.position.copy(crown.position); crownGlow.position.y += 0.5; crownGlow.scale.setScalar(5.4 + Math.sin(t * 4) * 0.4);
      crownGlow.material.opacity = 0.85 * smooth(cdt / 0.6) * (1 - smooth((t - 23.3) / 0.6));
      crownLight.position.copy(crown.position); crownLight.intensity = 38 * smooth(cdt / 0.7) * (1 - smooth((t - 23.3) / 0.6));
    } else crownLight.intensity = 0;
    // trosky
    debris.forEach((d, i) => {
      const dt = t - d.t0;
      if (dt < 0 || dt > d.life) { dummy.scale.setScalar(0); dummy.position.set(0, -9, 0); }
      else {
        const y = Math.max(d.p.y + d.v.y * dt - 5 * dt * dt, H0 + 0.04), floor = y <= H0 + 0.041;
        const mv = floor ? Math.min(dt, (d.v.y + Math.sqrt(d.v.y * d.v.y + 10 * Math.max(0, d.p.y - H0))) / 10) : dt;
        dummy.position.set(d.p.x + d.v.x * mv, y, d.p.z + d.v.z * mv);
        dummy.rotation.set(d.r.x * (floor ? mv : dt), d.r.y * (floor ? mv : dt), d.r.z * (floor ? mv : dt));
        dummy.scale.setScalar(d.size * (1 - smooth((dt - (d.life - 0.5)) / 0.5)));
      }
      dummy.updateMatrix(); debrisMesh.setMatrixAt(i, dummy.matrix);
    });
    debrisMesh.instanceMatrix.needsUpdate = true;
    // kamera
    const cs = cameraAt(t);
    const aspect = camera.aspect, wide = 16 / 9;
    const pull = aspect < wide ? 1 + 0.62 * (wide / aspect - 1) : 1;
    camera.position.copy(cs.l).addScaledVector(new Vector3().subVectors(cs.p, cs.l), pull);
    let sx = Math.sin(t * 1.3) * 0.03, sy = Math.cos(t * 1.7) * 0.02;
    for (const s of shakes) { const d = t - s.t; if (d > 0 && d < 1) { const a = s.amp * Math.exp(-7 * d); sx += Math.sin(d * 63) * a; sy += Math.cos(d * 51) * a * 0.8; } }
    camera.position.x += sx; camera.position.y += sy;
    camera.lookAt(cs.l);
    camera.fov = cs.fov + (flashAmt > 0 ? flashAmt * 0 : 0) + (shakes.some((s) => t > s.t && t < s.t + 0.25 && s.amp > 0.2) ? -2 : 0);
    camera.updateProjectionMatrix();
    // částice
    const scale = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    for (const sys of [sparks, dust, motes]) { sys.material.uniforms.uTime.value = t; sys.material.uniforms.uScale.value = scale; }
    overlays(t, counts);
    renderer.render(scene, camera);
    lastT = t;
  }

  function resize() {
    const w = host.clientWidth || 960, h = host.clientHeight || 540;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    host.classList.toggle("tr-narrow", w / h < 1.1);
    if (lastT >= 0) render(lastT);
  }
  const ro = new ResizeObserver(resize); ro.observe(host);
  resize();

  let raf = 0, playing = false, t0 = 0, offset = opts.startAt ?? 0;
  const loop = (now) => { if (!playing) return; render(offset + (now - t0) / 1000); raf = requestAnimationFrame(loop); };
  return {
    duration: DURATION,
    render,
    play() { if (playing) return; playing = true; t0 = performance.now(); raf = requestAnimationFrame(loop); },
    pause() { if (!playing) return; playing = false; offset = lastT < 0 ? 0 : lastT; cancelAnimationFrame(raf); },
    get playing() { return playing; },
    dispose() { playing = false; cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); canvas.remove(); }
  };
}
