// 小满的 Innerscape — poster. One still frame, accumulated (AA + lens DOF + soft sun + volumetric light).
import * as THREE from '../vendor/three.module.js';

const Q = new URLSearchParams(location.search);
const SCALE = parseFloat(Q.get('s') || '1');
const W = Math.round(1080 * SCALE), H = Math.round(1920 * SCALE);
const NFRAMES = parseInt(Q.get('n') || '64');
const LINE = ['船造在山顶。', '船头朝着云。'];

// ---------- utils ----------
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(20261211);
const rr = (a, b) => a + (b - a) * R();
function hash2(x, y) { let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y, o = 4) { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return s; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; }
  v(p, n, c, uv) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.uv.push(uv ? uv[0] : 0, uv ? uv[1] : 0); }
  tri(a, b, c, n, ca, cb, cc) { this.v(a, n, ca); this.v(b, n, cb || ca); this.v(c, n, cc || ca); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); return g; }
}

// ---------- world layout ----------
const SUN = new THREE.Vector3(parseFloat(Q.get('sx') || '0.0'), parseFloat(Q.get('sy') || '0.455'), -1).normalize();
const FOLN = new THREE.Vector3(0, 0.45, 0).add(SUN.clone().multiplyScalar(0.9)).normalize(); // thin-foliage normal: takes backlight
const GAPS = parseFloat(Q.get('gaps') || '0.17');
const CANOE_YAW = parseFloat(Q.get('yaw') || '-1.0');
function groundH(x, z) {
  const d = Math.hypot(x, z);
  const flat = smooth(6, 16, d);
  const dx = Math.abs(x - 1.5 * Math.sin(z * 0.05));
  let h = -Math.pow(Math.max(0, dx - 4.5), 1.35) * 0.22;                   // a ridge spine: both flanks fall away
  h += (fbm(x * 0.045 + 7.3, z * 0.045 + 1.7, 4) - 0.5) * 2.6 * flat;
  h += (fbm(x * 0.4, z * 0.4, 2) - 0.5) * 0.10 * (0.3 + 0.7 * flat);
  const back = Math.max(0, -z - 9); h -= Math.pow(back, 1.3) * 0.10;       // and the ridge ends behind the boat
  const front = Math.max(0, z - 3); h -= front * 0.03;                     // lens sits a little below the keel
  return h;
}
const BCA = Math.cos(CANOE_YAW), BSA = Math.sin(CANOE_YAW);
const nearBoat = (x, z, k = 1) => Math.hypot((BCA * x - BSA * z) / (6.8 * k), (BSA * x + BCA * z) / (3.0 * k)) < 1;

// ---------- renderer ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(parseFloat(Q.get('fov') || '64'), W / H, 0.2, 9000);
const CAM = new THREE.Vector3(parseFloat(Q.get('cx') || '1.2'), 0, parseFloat(Q.get('cz') || '10.2'));
CAM.y = groundH(CAM.x, CAM.z) + parseFloat(Q.get('cy') || '0.8');
const LOOK = new THREE.Vector3(parseFloat(Q.get('lx') || '1.65'), parseFloat(Q.get('ly') || '3.7'), 0);
const FOCUS = new THREE.Vector3(1.5, 2.0, 3.0);
camera.position.copy(CAM); camera.lookAt(LOOK); camera.updateMatrixWorld();
const BASEQ = camera.quaternion.clone();

// ---------- sky (shared GLSL) ----------
const SKY = `
uniform vec3 sunDir;
vec3 skyCol(vec3 d){
  float mu = max(dot(d, sunDir), 0.);
  float h = clamp(d.y, -0.2, 1.);
  vec3 zen = vec3(0.012,0.085,0.19), hor = vec3(1.0,0.50,0.20)*0.85;
  vec3 c = mix(hor, zen, pow(smoothstep(-0.02,0.55,h),0.62));
  c += vec3(1.0,0.50,0.18)*(pow(mu,8.)*0.25 + pow(mu,80.)*1.6 + pow(mu,900.)*6.);
  c += vec3(1.0,0.85,0.62)*smoothstep(0.99990,0.99997,mu)*900.;
  return c;
}`;
// environment for reflections / ambient: sky seen from under a canopy
{
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { sunDir: { value: SUN } },
    vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: SKY + `varying vec3 d; void main(){ vec3 n = normalize(d); vec3 c = min(skyCol(n), vec3(14.));
      c = mix(c, vec3(0.34,0.21,0.10), smoothstep(0.02,-0.15,n.y));                 // forest floor bounce
      gl_FragColor = vec4(c,1.); }` })));
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(s, 0.02).texture; scene.environmentIntensity = 1.1;
}

// ---------- lights ----------
const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.60, 0.30), 9);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
const SC = sun.shadow.camera; SC.left = -34; SC.right = 34; SC.top = 34; SC.bottom = -34; SC.near = 1; SC.far = 420;
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 1.5;
scene.add(sun, sun.target);
const lcam = new THREE.OrthographicCamera(-110, 110, 110, -110, 1, 520);
const SUNC = new THREE.Vector3(0, 0, -6);

// ---------- canvas textures ----------
function tex(w, h, draw, rep, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
function barkDraw(x, w, h, gray) {
  x.fillStyle = gray ? '#808080' : '#4a3a2e'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const px = R() * w, py = R() * h, len = 20 + R() * 140, lw = 1 + R() * 5, k = R();
    const v = gray ? Math.floor(30 + k * 190) : 0;
    x.strokeStyle = gray ? `rgba(${v},${v},${v},0.5)` : (k < 0.55 ? `rgba(18,12,9,${0.35 + R() * 0.4})` : `rgba(${120 + R() * 50},${95 + R() * 40},${72 + R() * 30},${0.18 + R() * 0.25})`);
    x.lineWidth = lw; x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + rr(-6, 6), py + len * 0.3, px + rr(-6, 6), py + len * 0.6, px + rr(-8, 8), py + len); x.stroke();
    if (py + len > h) { x.beginPath(); x.moveTo(px, py - h); x.lineTo(px + rr(-8, 8), py + len - h); x.stroke(); }
  }
  if (!gray) for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${70 + R() * 40},${95 + R() * 40},${50 + R() * 20},${0.10 + R() * 0.12})`; x.beginPath(); x.ellipse(R() * w, R() * h, 6 + R() * 22, 10 + R() * 40, 0, 0, 7); x.fill(); }
}
function groundDraw(x, w, h, gray) {
  x.fillStyle = gray ? '#707070' : '#30241a'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const g = Math.floor(R() * 60); x.fillStyle = gray ? `rgba(${90 + g},${90 + g},${90 + g},0.25)` : `rgba(${30 + R() * 30},${22 + R() * 22},${12 + R() * 14},0.35)`; x.beginPath(); x.ellipse(R() * w, R() * h, 20 + R() * 70, 20 + R() * 60, R() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < 16000; i++) {
    const px = R() * w, py = R() * h, a = R() * 6.28, l = 5 + R() * 13, k = R();
    const v = Math.floor(60 + k * 180);
    x.strokeStyle = gray ? `rgba(${v},${v},${v},0.6)` : `rgba(${95 + k * 90},${58 + k * 58},${26 + k * 30},${0.35 + R() * 0.45})`;
    x.lineWidth = 0.8 + R() * 0.9; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  for (let i = 0; i < 140; i++) { const px = R() * w, py = R() * h, a = R() * 6.28, l = 20 + R() * 60; x.strokeStyle = gray ? 'rgba(230,230,230,0.7)' : `rgba(${50 + R() * 40},${38 + R() * 25},${26 + R() * 16},0.9)`; x.lineWidth = 1.5 + R() * 2.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
}
function stripDraw(x, w, h) { // cedar strips, lengthwise = canvas x
  const N = 22, sh = h / N;
  for (let i = 0; i < N; i++) {
    const accent = (i === 3 || i === N - 4);
    const hue = 24 + R() * 6, sat = 30 + R() * 7, li = 23 + R() * 6;
    let px = -R() * 300;
    while (px < w) { const len = 500 + R() * 900; x.fillStyle = `hsl(${hue + rr(-3, 3)},${sat}%,${li + rr(-4, 4)}%)`; x.fillRect(px, i * sh, len, sh + 1); px += len; }
    for (let k = 0; k < 70; k++) { x.strokeStyle = `rgba(${R() < 0.5 ? '40,18,6' : '255,200,140'},${0.05 + R() * 0.10})`; x.lineWidth = 0.6 + R(); const yy = i * sh + R() * sh, x0 = R() * w; x.beginPath(); x.moveTo(x0, yy); x.lineTo(x0 + 80 + R() * 500, yy + rr(-1.2, 1.2)); x.stroke(); }
    x.fillStyle = 'rgba(12,5,2,0.85)'; x.fillRect(0, i * sh, w, 5); x.fillStyle = 'rgba(255,205,150,0.16)'; x.fillRect(0, i * sh + 5, w, 3);
  }
}
function plankDraw(x, w, h, base, gray) {
  x.fillStyle = gray ? '#808080' : base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const k = R(), v = Math.floor(50 + k * 170); x.strokeStyle = gray ? `rgba(${v},${v},${v},0.4)` : `rgba(${k < 0.5 ? '30,22,16' : '210,190,160'},${0.06 + R() * 0.16})`; x.lineWidth = 0.6 + R() * 1.6; const yy = R() * h, x0 = R() * w; x.beginPath(); x.moveTo(x0, yy); x.bezierCurveTo(x0 + 60, yy + rr(-3, 3), x0 + 160, yy + rr(-3, 3), x0 + 200 + R() * 300, yy + rr(-4, 4)); x.stroke(); }
}
const tBark = tex(512, 1024, (x, w, h) => barkDraw(x, w, h, false), [3, 9]);
const tBarkB = tex(512, 1024, (x, w, h) => barkDraw(x, w, h, true), [3, 9], false);
const tGround = tex(1024, 1024, (x, w, h) => groundDraw(x, w, h, false), [85, 85]);
const tGroundB = tex(1024, 1024, (x, w, h) => groundDraw(x, w, h, true), [85, 85], false);
const tStrip = tex(2048, 1024, stripDraw);
const tAsh = tex(512, 128, (x, w, h) => plankDraw(x, w, h, '#b9976a'));
const tWalnut = tex(512, 128, (x, w, h) => plankDraw(x, w, h, '#4a2c1a'));
const tOld = tex(512, 128, (x, w, h) => plankDraw(x, w, h, '#8d7f6c'));
const tOldB = tex(512, 128, (x, w, h) => plankDraw(x, w, h, '', true), null, false);

function tex2(w, h, draw) { // colour + bump drawn together so every mark lines up
  const ca = document.createElement('canvas'), cb = document.createElement('canvas'); ca.width = cb.width = w; ca.height = cb.height = h;
  draw(ca.getContext('2d'), cb.getContext('2d'), w, h);
  return [ca, cb].map((c, i) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; });
}
function hullDraw(x, b, w, h) { // 22 strakes; rows run sheer -> keel -> sheer. Tarred below, the newest strake still raw
  const N = 22, sh = h / N;
  b.fillStyle = '#808080'; b.fillRect(0, 0, w, h);
  const both = fn => { fn(x, 0); fn(b, 1); };
  for (let i = 0; i < N; i++) {
    const k = i < 11 ? 10 - i : i - 11, y0 = i * sh, up = i < 11, raw = k === 10, half = k === 9;
    x.save(); b.save(); both(c => { c.beginPath(); c.rect(0, y0, w, sh); c.clip(); });
    let px = -R() * 1200;
    while (px < w) {
      const len = 1500 + R() * 1700, hue = raw ? 33 + R() * 5 : 17 + R() * 11, sat = raw ? 44 + R() * 8 : 30 + R() * 16, li = raw ? 45 + R() * 7 : (half ? 25 : 15 + k * 0.9) + R() * 6, gv = 118 + R() * 18 | 0, sk = rr(-22, 22);
      x.fillStyle = `hsl(${hue},${sat}%,${li}%)`; b.fillStyle = `rgb(${gv},${gv},${gv})`;
      both(c => { c.beginPath(); c.moveTo(px, y0); c.lineTo(px + len, y0); c.lineTo(px + len + sk, y0 + sh); c.lineTo(px + sk, y0 + sh); c.fill(); });
      both((c, m) => { c.strokeStyle = m ? '#181818' : 'rgba(5,2,1,0.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(px, y0); c.lineTo(px + sk, y0 + sh); c.stroke(); });
      if (!raw) for (let q = 0; q < 2; q++) { const nx = px + 16 + q * 26 + sk * 0.5, ny = y0 + sh * (0.3 + 0.4 * R()); both((c, m) => { c.fillStyle = m ? '#e8e8e8' : 'rgba(150,84,48,0.9)'; c.beginPath(); c.arc(nx, ny, 3.2, 0, 7); c.fill(); }); }
      px += len;
    }
    // grain
    for (let g = 0; g < 300; g++) {
      const yy = y0 + R() * sh, x0 = R() * w - 300, len = 250 + R() * 1300, dark = R() < 0.55, a = (raw ? 0.10 : 0.07) + R() * 0.16, lw = 0.6 + R() * 2.0, d1 = rr(-5, 5), d2 = rr(-5, 5), d3 = rr(-7, 7);
      both((c, m) => { c.strokeStyle = m ? (dark ? `rgba(30,30,30,${a * 2.2})` : `rgba(215,215,215,${a * 1.6})`) : (dark ? `rgba(9,4,2,${a * 1.7})` : `rgba(${raw ? '255,228,176' : '200,120,70'},${raw ? a : a * 0.45})`); c.lineWidth = lw; c.beginPath(); c.moveTo(x0, yy); c.bezierCurveTo(x0 + len * 0.33, yy + d1, x0 + len * 0.66, yy + d2, x0 + len, yy + d3); c.stroke(); });
    }
    // knots
    for (let g = 0, ng = 1 + (R() * 3 | 0); g < ng; g++) { const cx = R() * w, cy = y0 + sh * rr(0.25, 0.75), rx = 9 + R() * 14, ry = rx * rr(0.45, 0.7); for (let q = 4; q >= 0; q--) both((c, m) => { c.strokeStyle = m ? 'rgba(40,40,40,0.5)' : 'rgba(6,3,1,0.45)'; c.fillStyle = m ? 'rgba(70,70,70,0.4)' : (raw ? 'rgba(70,36,14,0.5)' : 'rgba(5,2,1,0.5)'); c.lineWidth = 1.5; c.beginPath(); c.ellipse(cx, cy, rx * (1 + q * 0.55), ry * (1 + q * 0.4), 0, 0, 7); if (!q) c.fill(); else c.stroke(); }); }
    if (!raw) {
      // sun-bleached and rubbed places, tar laid on unevenly
      for (let g = 0; g < 26; g++) { x.fillStyle = `rgba(${170 + R() * 40},${140 + R() * 30},${110 + R() * 30},${0.03 + R() * 0.07})`; x.beginPath(); x.ellipse(R() * w, y0 + R() * sh, 60 + R() * 260, 6 + R() * 22, rr(-0.03, 0.03), 0, 7); x.fill(); }
      for (let g = 0; g < 40; g++) { const bx = R() * w, by = y0 + R() * sh, bl = 150 + R() * 500; x.strokeStyle = `rgba(3,2,1,${(half ? 0.10 : 0.16) + R() * 0.22})`; x.lineWidth = 8 + R() * 22; x.lineCap = 'round'; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + bl, by + rr(-6, 6)); x.stroke(); }
      // runs: tar and the green that copper leaves, always toward the keel
      for (let g = 0; g < 34; g++) { const dx = R() * w, dl = (12 + R() * R() * 70) * (up ? 1 : -1), ys = up ? y0 : y0 + sh, green = R() < 0.4; x.strokeStyle = green ? `rgba(58,104,84,${0.10 + R() * 0.16})` : `rgba(2,1,0,${0.25 + R() * 0.35})`; x.lineWidth = 2 + R() * 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(dx, ys); x.lineTo(dx + rr(-2, 2), ys + dl); x.stroke(); }
    } else {
      // pencil station marks and plane tracks on the raw strake
      for (let px2 = 40 + R() * 100; px2 < w; px2 += 330 + R() * 30) { x.strokeStyle = 'rgba(40,28,18,0.55)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(px2, y0 + 6); x.lineTo(px2 + rr(-3, 3), y0 + sh - 6); x.stroke(); x.beginPath(); x.moveTo(px2 - 10, y0 + sh * 0.5); x.lineTo(px2 + 12, y0 + sh * 0.5 + rr(-4, 4)); x.stroke(); }
      for (let g = 0; g < 30; g++) { const bx = R() * w, by = y0 + R() * sh; both((c, m) => { c.strokeStyle = m ? 'rgba(160,160,160,0.25)' : 'rgba(255,236,190,0.10)'; c.lineWidth = 14 + R() * 10; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + 300 + R() * 500, by + rr(-5, 5)); c.stroke(); }); }
      for (let g = 0; g < 10; g++) { x.fillStyle = `rgba(60,40,25,${0.05 + R() * 0.08})`; x.beginPath(); x.ellipse(R() * w, y0 + R() * sh, 30 + R() * 90, 10 + R() * 20, 0, 0, 7); x.fill(); }
    }
    x.restore(); b.restore();
  }
  // plank edges: worn arris with chips; shadow and old tar in the land beneath
  for (let i = 0; i < N; i++) {
    const up = i < 11, ye = up ? (i + 1) * sh : i * sh, dir = up ? 1 : -1; if (i === 10 || i === 11) continue;
    x.fillStyle = 'rgba(2,1,0,0.88)'; x.fillRect(0, Math.min(ye, ye + dir * sh * 0.11), w, sh * 0.11); x.fillStyle = 'rgba(2,1,0,0.42)'; x.fillRect(0, Math.min(ye + dir * sh * 0.11, ye + dir * sh * 0.27), w, sh * 0.16);
    { const yr = ye - dir * sh * 0.12, rawRow = i === 0 || i === N - 1;
      for (let px = rr(0, 60); px < w; px += 112 + rr(-9, 9)) { const ry = yr + rr(-2.5, 2.5), dl = 12 + R() * 34, ga = 0.10 + R() * 0.22;
        if (!rawRow) { x.fillStyle = `rgba(64,116,96,${ga})`; x.fillRect(px - 2.5, Math.min(ry, ry + dir * dl), 5, dl); }
        both((c, m) => { c.fillStyle = m ? '#f6f6f6' : (rawRow ? 'rgb(206,122,74)' : 'rgb(128,74,46)'); c.beginPath(); c.arc(px, ry, 6.5, 0, 7); c.fill(); c.strokeStyle = m ? '#2a2a2a' : 'rgba(4,2,1,0.85)'; c.lineWidth = 1.6; c.stroke(); });
        x.fillStyle = 'rgba(255,196,150,0.55)'; x.beginPath(); x.arc(px - 1.6, ry - 1.6, 2.2, 0, 7); x.fill(); } }
    for (let px = 0; px < w;) { const len = 50 + R() * 380; if (R() < 0.86) { x.fillStyle = `rgba(${180 + R() * 50},${120 + R() * 40},${70 + R() * 30},${0.18 + R() * 0.34})`; x.fillRect(px, Math.min(ye, ye - dir * (2 + R() * 3)), len, 2 + R() * 3); } else both((c, m) => { c.fillStyle = m ? '#303030' : 'rgba(3,1,0,0.9)'; c.beginPath(); c.ellipse(px + len / 2, ye - dir * 2, 4 + R() * 12, 3 + R() * 5, 0, 0, 7); c.fill(); }); px += len; }
  }
}
// ---------- ground ----------
{
  const g = new THREE.PlaneGeometry(260, 260, 300, 300); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); p.setY(i, groundH(x, z));
    const m = fbm(x * 0.21 + 3, z * 0.21 + 9, 3), moss = smooth(0.50, 0.66, m) * smooth(2.6, 5.5, Math.hypot(x, z));
    const b = 0.75 + fbm(x * 0.6, z * 0.6, 2) * 0.6;
    col[i * 3] = b * (1 - moss) + moss * 0.42; col[i * 3 + 1] = b * (1 - moss) + moss * 0.85; col[i * 3 + 2] = b * (1 - moss) + moss * 0.25;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tGround, bumpMap: tGroundB, bumpScale: 1.2, roughness: 0.95, vertexColors: true }));
  m.receiveShadow = true; m.castShadow = true; scene.add(m);
}

// ---------- far mountains: real relief on a polar grid, shaded; the comp pass drowns them in air ----------
{
  const rid = (x, z, o) => { let s = 0, a = 0.5, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(2 * vnoise(x, z) - 1); n *= n; s += a * n * w; w = Math.min(1, n * 1.5 + 0.3); x = x * 2.07 + 13.1; z = z * 2.07 + 7.7; a *= 0.5; } return s; };
  const PEAKS = [[parseFloat(Q.get('px') || '420'), parseFloat(Q.get('pz') || '-1500'), parseFloat(Q.get('ph') || '430'), 400], [1100, -3000, 600, 700], [-700, -2400, 420, 520], [-150, -4200, 700, 800]];
  const mH = (x, z) => {
    const wx = x + 420 * (fbm(x * 0.0009 + 4.1, z * 0.0009 + 1.3, 3) - 0.5), wz = z + 420 * (fbm(x * 0.0009 + 9.4, z * 0.0009 + 6.6, 3) - 0.5);
    const h = rid(wx * 0.00046 + 2.3, wz * 0.00046 + 5.1, 8), env = 0.30 + 0.95 * fbm(x * 0.00017 + 1.7, z * 0.00017 + 3.3, 2);
    const dd = Math.hypot(x, z); let y = -380 + 1150 * h * env * (0.30 + 0.70 * smooth(700, 3600, dd));
    for (const pk of PEAKS) y += pk[2] * Math.exp(-((x - pk[0]) ** 2 + (z - pk[1]) ** 2) / (pk[3] * pk[3])) * (0.5 + 1.0 * h);
    y -= 700 * smooth(560, 280, Math.hypot(x, z));
    return y;
  };
  const NR = 460, NA = 620, R0 = 260, R1 = 8200, A0 = -0.95, A1 = 0.95, pos = new Float32Array((NR + 1) * (NA + 1) * 3), idx = [], Hh = new Float32Array((NR + 1) * (NA + 1));
  const lr = Math.log(R1 / R0);
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const r = R0 * Math.exp(lr * i / NR), a = A0 + (A1 - A0) * j / NA, x = Math.sin(a) * r, z = -Math.cos(a) * r, y = mH(x, z), k = i * (NA + 1) + j; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; Hh[k] = y; }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  // sun shadow per vertex, marched through the grid
  const look = (x, z) => { const r = Math.hypot(x, z), a = Math.atan2(x, -z), fi = Math.log(r / R0) / lr * NR, fj = (a - A0) / (A1 - A0) * NA; if (fi < 0 || fi >= NR || fj < 0 || fj >= NA) return -1e4; const i = fi | 0, j = fj | 0, u = fi - i, v = fj - j, k = i * (NA + 1) + j; return (Hh[k] * (1 - v) + Hh[k + 1] * v) * (1 - u) + (Hh[k + NA + 1] * (1 - v) + Hh[k + NA + 2] * v) * u; };
  const shd = new Float32Array(Hh.length), sh = Math.hypot(SUN.x, SUN.z);
  for (let k = 0; k < Hh.length; k++) { const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2]; let occ = 0, t = 14 + 0.012 * Math.hypot(x, z); for (let s = 0; s < 26; s++) { const hx = x + SUN.x / sh * t, hz = z + SUN.z / sh * t, hy = y + SUN.y / sh * t; occ = Math.max(occ, (look(hx, hz) - hy) / (t * 0.06)); if (occ >= 1) break; t *= 1.22; } shd[k] = 1 - Math.min(1, Math.max(0, occ)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('shd', new THREE.BufferAttribute(shd, 1)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { sunDir: { value: SUN } },
    vertexShader: `attribute float shd; varying vec3 vP, vN; varying float vS; void main(){ vP = position; vN = normal; vS = shd; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `precision highp float; varying vec3 vP, vN; varying float vS; uniform vec3 sunDir;
    float h3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
      return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y), mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y), f.z); }
    float fb(vec3 p){ return n3(p)*0.5 + n3(p*2.1+3.)*0.25 + n3(p*4.3+7.)*0.125 + n3(p*8.9+1.)*0.0625; }
    void main(){
      vec3 N = normalize(vN); if(N.y < 0.) N = -N;
      float dC = length(vP); float sc = 0.012*clamp(900./dC, 0.15, 1.5);
      vec3 q = vP*sc; float e = 0.35; float n0 = fb(q);
      vec3 gr = vec3(fb(q+vec3(e,0,0))-n0, fb(q+vec3(0,e,0))-n0, fb(q+vec3(0,0,e))-n0)/e;
      float slope = 1. - N.y;
      N = normalize(N - (gr - N*dot(gr,N))*(0.5+1.6*smoothstep(0.1,0.5,slope)));
      float warp = n3(vP*0.0035)*2.4 + n3(vP*0.011)*0.6;
      float strata = n3(vec3(vP.y*0.055 + warp*3., 1.3, 4.1))*0.65 + n3(vec3(vP.y*0.21 + warp*7., 5.1, 0.7))*0.35;
      vec3 rock = mix(vec3(0.13,0.115,0.105), vec3(0.36,0.31,0.27), strata)*(0.7+0.6*n0);
      vec3 scree = vec3(0.30,0.27,0.24)*(0.8+0.4*n0);
      rock = mix(scree, rock, smoothstep(0.18,0.42,slope));
      float tl = vP.y + 150.*(n3(vP*0.005)-0.5) + 60.*(n0-0.5);
      float tree = smoothstep(60., -60., tl)*smoothstep(0.62,0.38,slope);
      float meadow = smoothstep(190., 40., tl)*smoothstep(0.34,0.14,slope)*(1.-tree);
      vec3 alb = mix(rock, vec3(0.10,0.115,0.045), meadow*0.8);
      alb = mix(alb, vec3(0.022,0.040,0.022)*(0.6+0.8*n3(vP*0.08)), tree);
      float ndl = max(dot(N, sunDir), 0.);
      vec3 c = alb*(vec3(1.0,0.60,0.30)*2.9*ndl*vS + vec3(0.10,0.17,0.28)*0.50*(0.35+0.65*N.y) + vec3(1.0,0.5,0.22)*0.09);
      gl_FragColor = vec4(c, 1.);
    }` }));
  m.layers.set(1); m.frustumCulled = false; scene.add(m); camera.layers.enable(1);
}

// ---------- conifers ----------
function spray(g, B, az, L, droop, curl, Wd, col0, col1, segs = 11, nrm = null) {
  const dh = [Math.cos(az), 0, Math.sin(az)], lat = [-dh[2], 0, dh[0]];
  const P = t => [B[0] + dh[0] * L * t, B[1] + (-droop * t + curl * t * t) * L, B[2] + dh[2] * L * t];
  const n = nrm || [dh[0] * 0.35, 0.9, dh[2] * 0.35];
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs, a = P(t0), b = P(t1), tm = (t0 + t1) / 2 + 0.06;
    const w = Wd * L * Math.pow(Math.sin(Math.PI * Math.min(1, t0 * 0.9 + 0.12)), 0.7) * rr(0.7, 1.2), m = P(Math.min(1, tm + 0.12));
    const l = [m[0] + lat[0] * w, m[1] - w * 0.25, m[2] + lat[2] * w], r = [m[0] - lat[0] * w, m[1] - w * 0.25, m[2] - lat[2] * w];
    const a2 = P(Math.max(0, t0 - 0.01)), b2 = P(t0 + (t1 - t0) * 0.72), dy = rr(-0.3, 0.1) * w;
    l[1] += dy; r[1] += rr(-0.3, 0.1) * w;
    g.tri(a2, b2, l, n, col0, col0, col1); g.tri(a2, r, b2, n, col0, col1, col0);
    g.tri(a, b, [b[0] + lat[0] * 0.012, b[1] - 0.012, b[2] + lat[2] * 0.012], n, col0);
  }
  const tip = P(1.08), q = P(0.85); g.tri(q, [tip[0] + lat[0] * 0.02, tip[1], tip[2] + lat[2] * 0.02], [q[0] + lat[0] * 0.1 * L * Wd, q[1], q[2] + lat[2] * 0.1 * L * Wd], n, col0, col1, col0);
}
function crownGeo(Ht, cs, Lmax, step) {
  const g = new Geo();
  for (let y = Ht * cs; y < Ht * 0.985; y += step * rr(0.8, 1.2)) {
    const k = (y - Ht * cs) / (Ht * (1 - cs)), L = Lmax * (Math.pow(1 - k, 0.85) * 0.92 + 0.08) * Math.min(1, 0.45 + k * 5);
    const nb = 7 + (R() * 3 | 0), a0 = R() * 6.28;
    for (let j = 0; j < nb; j++) {
      const d = 0.02 + R() * 0.035, c0 = [d, d * 2.1, d * 0.9], c1 = [d * 1.5, d * 2.9, d * 1.0];
      spray(g, [0, y, 0], a0 + j * 6.283 / nb + rr(-0.3, 0.3), L * rr(0.75, 1.15), rr(0.25, 0.6), rr(0.15, 0.4), 0.42, c0, c1, 9);
    }
  }
  return g.build();
}
function trunkGeo() {
  const g = new THREE.CylinderGeometry(0.3, 1, 1, 18, 40, true); g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); const f = 1 + 0.75 * Math.exp(-y / 0.022) * (0.7 + 0.5 * Math.sin(a * 5 + 1.3)) + 0.05 * Math.sin(a * 3 + y * 40); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); }
  g.computeVertexNormals(); return g;
}
const mBark = new THREE.MeshStandardMaterial({ map: tBark, bumpMap: tBarkB, bumpScale: 5, roughness: 0.93 });
const mNeedle = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
const trees = [];
{
  const hero = [];
  const saz = new THREE.Vector2(SUN.x, SUN.z).normalize();
  hero.forEach(t => trees.push({ x: t[0], z: t[1], r: t[2], h: t[3] }));
  let tries = 0;
  while (trees.length < 380 && tries++ < 40000) {
    const x = rr(-80, 110), z = rr(-130, 16);
    const gh = groundH(x, z); if (gh > -3) continue;
    if (x > -6 && z > -70) continue; if (R() < 0.45) continue;               // firs only down the left flank; the bow side stays open
    const dmin = z > -30 ? 3.2 : 2.4; if (trees.some(t => Math.hypot(t.x - x, t.z - z) < dmin)) continue;
    if (fbm(x * 0.05 + 40, z * 0.05, 2) < 0.30) continue;
    trees.push({ x, z, r: rr(0.2, 0.4), h: rr(13, 24) });
  }
  const tg = trunkGeo(), im = new THREE.InstancedMesh(tg, mBark, trees.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  trees.forEach((t, i) => { e.set(rr(-0.02, 0.02), R() * 6.28, rr(-0.02, 0.02)); q.setFromEuler(e); M.compose(new THREE.Vector3(t.x, groundH(t.x, t.z) - 0.15, t.z), q, new THREE.Vector3(t.r, t.h, t.r)); im.setMatrixAt(i, M); t.q = q.clone(); });
  im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  const variants = [crownGeo(30, 0.46, 3.5, 0.5), crownGeo(30, 0.6, 3.6, 0.55), crownGeo(30, 0.4, 3.8, 0.5)];
  trees.forEach((t, i) => { t.v = Math.hypot(t.x - CAM.x, t.z - CAM.z) < 30 ? 1 : (i % 2) * 2; });
  variants.forEach((cg, vi) => {
    const list = trees.filter(t => t.v === vi), cm = new THREE.InstancedMesh(cg, mNeedle, list.length);
    list.forEach((t, i) => { const s = t.h / 30; M.compose(new THREE.Vector3(t.x, groundH(t.x, t.z) - 0.15, t.z), t.q, new THREE.Vector3(s * rr(0.9, 1.15), s, s * rr(0.9, 1.15))); cm.setMatrixAt(i, M); });
    cm.castShadow = cm.receiveShadow = true; cm.frustumCulled = false; scene.add(cm);
  });
  {
    const bg = new THREE.ConeGeometry(1, 1, 9, 5); bg.translate(0, 0.5, 0); const bp = bg.attributes.position;
    for (let i = 0; i < bp.count; i++) { const f = 0.75 + 0.5 * hash2(i * 3.1, 7.7); bp.setX(i, bp.getX(i) * f); bp.setZ(i, bp.getZ(i) * f); }
    const bm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
    const bl = new THREE.InstancedMesh(bg, bm, trees.length);
    trees.forEach((t, i) => { const s = t.h / 30; M.compose(new THREE.Vector3(t.x, groundH(t.x, t.z) + t.h * 0.44, t.z), t.q, new THREE.Vector3(2.7 * s * rr(0.7, 1.2), t.h * 0.58, 2.7 * s * rr(0.7, 1.2))); bl.setMatrixAt(i, M); });
    bl.castShadow = true; bl.frustumCulled = false; bl.renderOrder = -5; scene.add(bl);
  }
  // young firs: crown to the ground, human scale
  const yg = [crownGeo(6, 0.06, 1.5, 0.3), crownGeo(6, 0.1, 1.25, 0.26)];
  yg.forEach((cg, vi) => {
    const n = 34, cm = new THREE.InstancedMesh(cg, mNeedle, n); let i = 0, tr = 0;
    while (i < n && tr++ < 5000) {
      const x = rr(-30, 30), z = rr(-45, 6); if (nearBoat(x, z, 1.25) || x > -4.5) continue;
      const s = rr(0.35, 1.2); e.set(0, R() * 6.28, 0); q.setFromEuler(e); M.compose(new THREE.Vector3(x, groundH(x, z) - 0.05, z), q, new THREE.Vector3(s, s, s)); cm.setMatrixAt(i++, M);
    }
    cm.castShadow = cm.receiveShadow = true; cm.frustumCulled = false; scene.add(cm);
  });
}

// ---------- undergrowth: grass, ferns, saplings ----------
const fN = [FOLN.x, FOLN.y, FOLN.z];
const mFol = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
function scatter(geo, n, accept, scaleFn, mat = mFol, shadow = true) {
  const im = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let i = 0, tr = 0;
  while (i < n && tr++ < n * 60) { const pt = accept(); if (!pt) continue; const s = scaleFn(pt); e.set(0, R() * 6.28, 0); q.setFromEuler(e); M.compose(new THREE.Vector3(pt[0], groundH(pt[0], pt[1]) + (pt[2] || 0), pt[1]), q, new THREE.Vector3(s, s * rr(0.8, 1.25), s)); im.setMatrixAt(i++, M); }
  im.count = i; im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im;
}
{
  const g = new Geo();
  for (let b = 0; b < 13; b++) {
    const a = R() * 6.28, lean = rr(0.05, 0.5), hgt = rr(0.10, 0.5), bx = rr(-0.05, 0.05), bz = rr(-0.05, 0.05), wd = rr(0.0018, 0.004);
    const dx = Math.cos(a), dz = Math.sin(a), lx = -dz * wd, lz = dx * wd, c0 = [0.02, 0.045, 0.01], c1 = [0.09, 0.17, 0.03], c2 = [0.20, 0.28, 0.05];
    const P = t => [bx + dx * lean * hgt * t * t, hgt * t, bz + dz * lean * hgt * t * t];
    const p0 = P(0), p1 = P(0.5), p2 = P(1);
    g.tri([p0[0] - lx, p0[1], p0[2] - lz], [p0[0] + lx, p0[1], p0[2] + lz], [p1[0] + lx * 0.8, p1[1], p1[2] + lz * 0.8], fN, c0, c0, c1);
    g.tri([p0[0] - lx, p0[1], p0[2] - lz], [p1[0] + lx * 0.8, p1[1], p1[2] + lz * 0.8], [p1[0] - lx * 0.8, p1[1], p1[2] - lz * 0.8], fN, c0, c1, c1);
    g.tri([p1[0] - lx * 0.8, p1[1], p1[2] - lz * 0.8], [p1[0] + lx * 0.8, p1[1], p1[2] + lz * 0.8], p2, fN, c1, c1, c2);
  }
  const work = (x, z) => nearBoat(x, z, 0.85);
  scatter(g.build(), 30000, () => { const a = R() * 6.28, d = Math.pow(R(), 0.6) * 26, x = CAM.x + Math.cos(a) * d * 0.8, z = 1 + Math.sin(a) * d; if (z > CAM.z + 1) return null; if (work(x, z) && R() < 0.97) return null; if (fbm(x * 0.35 + 11, z * 0.35, 3) < 0.47) return null; return [x, z]; }, () => rr(0.3, 0.9), mFol, false);
  // ferns
  const f = new Geo();
  for (let k = 0; k < 9; k++) spray(f, [0, 0.02, 0], k * 0.7 + rr(-0.2, 0.2), rr(0.55, 0.9), -rr(0.9, 1.5), -rr(0.9, 1.3), 0.22, [0.06, 0.14, 0.03], [0.30, 0.48, 0.08], 7, fN);
  scatter(f.build(), 700, () => { const x = rr(-22, 22), z = rr(-30, 8.2); if (nearBoat(x, z, 1.1) || (x > 2 && z < 6)) return null; if (Math.abs(x - CAM.x) < 0.8 && z > 5) return null; if (fbm(x * 0.2 + 5, z * 0.2 + 2, 3) < 0.5) return null; return [x, z]; }, () => rr(0.6, 1.3));
  // saplings: bright young leaves take the backlight
  const sp = new Geo(), up = [0, 1, 0];
  const stemC = [0.05, 0.04, 0.03];
  const tube = (a, b, r) => { for (let k = 0; k < 4; k++) { const a0 = k * 1.5708, a1 = a0 + 1.5708, o0 = [Math.cos(a0) * r, 0, Math.sin(a0) * r], o1 = [Math.cos(a1) * r, 0, Math.sin(a1) * r]; const n = [Math.cos(a0 + 0.78), 0, Math.sin(a0 + 0.78)]; sp.tri([a[0] + o0[0], a[1], a[2] + o0[2]], [a[0] + o1[0], a[1], a[2] + o1[2]], [b[0] + o1[0] * 0.7, b[1], b[2] + o1[2] * 0.7], n, stemC); sp.tri([a[0] + o0[0], a[1], a[2] + o0[2]], [b[0] + o1[0] * 0.7, b[1], b[2] + o1[2] * 0.7], [b[0] + o0[0] * 0.7, b[1], b[2] + o0[2] * 0.7], n, stemC); } };
  tube([0, 0, 0], [0.1, 2.6, 0.05], 0.018);
  for (let b = 0; b < 13; b++) {
    const y = 0.7 + b * 0.15, a = b * 2.4, L = rr(0.5, 1.0) * (1 - b / 22), e = [0.1 * y / 2.6 + Math.cos(a) * L, y + L * 0.45, Math.sin(a) * L]; tube([0.1 * y / 2.6, y, 0], e, 0.007);
    for (let l = 0; l < 34; l++) { const t = 0.25 + R() * 0.8, c = [0.1 * y / 2.6 + (e[0] - 0.1 * y / 2.6) * t + rr(-0.09, 0.09), y + (e[1] - y) * t + rr(-0.08, 0.08), e[2] * t + rr(-0.09, 0.09)], s = rr(0.018, 0.032), aa = R() * 6.28, tl = rr(-0.5, 0.5); const u = [Math.cos(aa) * s, tl * s, Math.sin(aa) * s], v = [-Math.sin(aa) * s * 0.6, s * 0.7, Math.cos(aa) * s * 0.6]; const g0 = rr(0.8, 1.2), col = [0.30 * g0, 0.50 * g0, 0.07], col2 = [0.50 * g0, 0.62 * g0, 0.12];
      sp.tri([c[0] - u[0], c[1] - u[1], c[2] - u[2]], [c[0] + v[0], c[1] + v[1], c[2] + v[2]], [c[0] + u[0], c[1] + u[1], c[2] + u[2]], fN, col, col2, col2); sp.tri([c[0] - u[0], c[1] - u[1], c[2] - u[2]], [c[0] + u[0], c[1] + u[1], c[2] + u[2]], [c[0] - v[0], c[1] - v[1], c[2] - v[2]], fN, col, col2, col); }
  }
  const fixed = []; let fi = 0;
  scatter(sp.build(), 26, () => { if (fi < fixed.length) return fixed[fi++]; const x = rr(-24, 24), z = rr(-36, 3); if (nearBoat(x, z, 1.3) || x > -5 ) return null; return [x, z]; }, () => rr(0.7, 1.5));
}

// ---------- rocks ----------
{
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 0.78 + 0.5 * fbm(x * 1.3 + 5, y * 1.3 + z * 1.7, 3); p.setXYZ(i, x * d, y * d * 0.62, z * d); }
  g.computeVertexNormals(); const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const ms = smooth(0.35, 0.8, n.getY(i) + (fbm(p.getX(i) * 3, p.getZ(i) * 3, 2) - 0.5) * 0.6); col[i * 3] = 0.20 * (1 - ms) + 0.10 * ms; col[i * 3 + 1] = 0.20 * (1 - ms) + 0.19 * ms; col[i * 3 + 2] = 0.21 * (1 - ms) + 0.04 * ms; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, bumpMap: tGroundB, bumpScale: 2 });
  const spots = [[-3.6, 8.6, 0.55], [-2.4, 6.4, 0.22], [-4, -12, 1.6]]; let si = 0;
  scatter(g, spots.length, () => spots[si], pt => { const s = spots[si++][2]; return s; }, mat);
}

// ---------- cloud sea below the ridge ----------
{
  const NR = 150, NA = 240, pos = [], idx = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) {
    const r = 30 * Math.exp(i * 0.0385), a = j / NA * 6.2832, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const big = fbm(x * 0.0011 + 3.1, z * 0.0011 + 8.2, 4), mid = fbm(x * 0.006 + 1.7, z * 0.006 + 4.4, 4), sm = fbm(x * 0.03, z * 0.03, 3);
    const y = -58 + 70 * (big - 0.5) + 30 * Math.pow(mid, 1.6) + 5 * sm * Math.min(1, 300 / r) - Math.max(0, 60 - r) * 0.5;
    pos.push(x, Math.min(y, -9), z);
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b = i * NA + (j + 1) % NA, c = a + NA, d = b + NA; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(0.80, 0.82, 0.86), roughness: 1, emissive: new THREE.Color(0.05, 0.09, 0.15), side: THREE.DoubleSide }));
  m.frustumCulled = false; scene.add(m);
}

// ---------- the boat: clinker-built, eleven metres, on keel blocks on the ridge ----------
const boat = new THREE.Group();
const KEEL_Y = 0.62;
{
  const L = 11.6, Bm = 1.75, D = 1.45, NS = 140, NG = 110, NSTR = 11, RAKE = parseFloat(Q.get('rake') || '1.7');
  const wS = s => Bm * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), s > 0 ? 2.3 : 2.5)), s > 0 ? 0.86 : 0.78);
  const sheer = s => D + (s > 0 ? 2.5 : 1.0) * Math.pow(Math.abs(s), 2.6);
  const keel = s => (s > 0 ? 0.14 : 0.28) * Math.pow(Math.abs(s), 4);
  const pt = (s, u) => { const au = Math.abs(u), th = au * Math.PI / 2, w = wS(s), k = keel(s), sh = sheer(s), as = Math.abs(s), e1 = 0.62 + 0.4 * s * s + (s > 0 ? 0.6 * s * s * s : 0); const yf = 1 - Math.pow(Math.max(0, Math.cos(th)), 1.7); const z = Math.sign(u) * w * Math.pow(Math.sin(th), e1), y = k + (sh - k) * yf; const x = s * L / 2 + (s > 0 ? RAKE * Math.pow(yf, 1.1) * Math.pow(as, 6) : -0.95 * au * au * Math.pow(as, 10)); return [x, y, z]; };
  const nrm = (s, u) => { const e = 2e-3, a = pt(Math.min(.9995, s + e), u), b = pt(Math.max(-.9995, s - e), u), c = pt(s, Math.min(1, u + e)), d = pt(s, Math.max(-1, u - e)); const A = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], B = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(v => v / l); if (n[2] * Math.sign(u) * Math.abs(u) - n[1] * (1 - Math.abs(u)) < 0) n = n.map(v => -v); return n; };
  // the planking is not finished: the last strake is hung only forward, the one below stops a little further aft
  const CUT10 = parseFloat(Q.get('c10') || '0.84'), CUT9 = parseFloat(Q.get('c9') || '0.75');
  const has = (s, k) => k < 9 || (k === 9 ? s > CUT9 : s > CUT10);
  const grid = (off, flip, lap) => {
    const pos = [], uv = [], idx = [], cols = 2 * NG + 1, per = NG / NSTR;
    for (let i = 0; i <= NS; i++) for (let j = 0; j < cols; j++) { const s = (i / NS) * 2 - 1, u = (j / NG) - 1, p = pt(s * 0.9995, u); pos.push(p[0], p[1], p[2]); uv.push(i / NS, j / (cols - 1)); }
    for (let i = 0; i < NS; i++) for (let j = 0; j < cols - 1; j++) { const k = Math.min(NSTR - 1, Math.floor(Math.abs(j + 0.5 - NG) / per)); if (!has(((i + 0.5) / NS) * 2 - 1, k)) continue; const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1; if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const j = i % cols, ii = (i / cols) | 0, au = Math.abs(j / NG - 1), kk = Math.floor(au * NSTR + 1e-6), f = (au * NSTR + 1e-6) % 1, saw = au >= 0.999 ? 1 : (f < 0.88 ? f / 0.88 : (1 - f) / 0.12);
      const wob = 0.004 * Math.sin(ii * 0.37 + kk * 2.1) + 0.003 * Math.sin(ii * 1.3 + kk * 5.3);          // no plank lies perfectly fair
      const o = off + lap * saw + (lap ? wob : 0);
      p.setXYZ(i, p.getX(i) + n.getX(i) * o, p.getY(i) + n.getY(i) * o * 0.4, p.getZ(i) + n.getZ(i) * o);
    }
    g.computeVertexNormals();
    return g;
  };
  const tHull = tex2(4096, 2048, hullDraw);
  tHull[0].repeat.set(2, 1); tHull[1].repeat.set(2, 1);
  const mHull = new THREE.MeshPhysicalMaterial({ map: tHull[0], bumpMap: tHull[1], bumpScale: parseFloat(Q.get('hb') || '3'), roughness: 0.62, clearcoat: 0.14, clearcoatRoughness: 0.45, envMapIntensity: 1.0 });
  const outer = new THREE.Mesh(grid(0, true, -0.036), mHull), inner = new THREE.Mesh(grid(0.036, false, 0), mHull);
  boat.add(outer, inner);
  const mAsh = new THREE.MeshPhysicalMaterial({ map: tAsh, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  const mWal = new THREE.MeshPhysicalMaterial({ map: tWalnut, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.35 });
  const mOld = new THREE.MeshStandardMaterial({ map: tOld, bumpMap: tOldB, bumpScale: 2, roughness: 0.9 });
  const mFrame = new THREE.MeshStandardMaterial({ map: tAsh, color: new THREE.Color(0.8, 0.72, 0.62), roughness: 0.8 });
  const mCu = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.93, 0.50, 0.30), metalness: 1, roughness: 0.38, bumpMap: tOldB, bumpScale: 1.5 });
  // rails: a finished gunwale where the last strake is on, a tacked ribband where it is not
  const rail = (s0, s1, sec, mat, sd, rep) => {
    const pos = [], uv = [], idx = [], n = Math.max(8, Math.round(NS * (s1 - s0) / 2));
    for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, p = pt(s, sd); const q = pt(Math.min(0.9995, s + 0.01), sd), tx = q[0] - p[0], tz = q[2] - p[2], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl * sd, nz = tx / tl * sd; sec.forEach((c, k) => { pos.push(p[0] + nx * c[0], p[1] + c[1], p[2] + nz * c[0] * sd); uv.push(i / n * rep, k / 4); }); }
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4, c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat.clone()); m.material.side = THREE.DoubleSide; boat.add(m);
  };
  for (const sd of [-1, 1]) {
    rail(CUT10 - 0.02, 0.9995, [[-0.08, 0.035], [0.07, 0.035], [0.07, -0.10], [-0.08, -0.10]], mAsh, sd, 8);
    rail(-0.9995, CUT10 - 0.02, [[-0.035, 0.0], [0.035, 0.0], [0.035, -0.06], [-0.035, -0.06]], mOld, sd, 6);
  }
  // sawn frames; where the planking stops they stand untrimmed above the sheer
  for (let s = -0.9; s < 0.93; s += 0.05) {
    const pts = [], open = s < CUT10 - 0.03;
    for (let k = -20; k <= 20; k++) { const u = k / 20, p = pt(s, u), n = nrm(s, u || 1e-4), o = 0.085; pts.push(new THREE.Vector3(p[0] - n[0] * o, p[1] - n[1] * o * 0.5, p[2] - n[2] * o)); }
    if (open) { const a = pts[0], b = pts[pts.length - 1], h = 0.16 + 0.14 * hash2(s * 31, 2); pts.unshift(new THREE.Vector3(a.x, a.y + h, a.z * 1.01)); pts.push(new THREE.Vector3(b.x, b.y + h * 0.8, b.z * 1.01)); }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.042, 5), mFrame); boat.add(m);
  }
  // copper rivets along every lap
  {
    const list = [];
    for (let k = 1; k < NSTR && Q.has('riv'); k++) for (const sd of [-1, 1]) for (let x = -L / 2 * 0.97; x < L / 2 * 0.985; x += 0.165) { const s = x / (L / 2) + rr(-0.003, 0.003); if (!has(s, k)) continue; const u = sd * (k + 0.085) / NSTR, p = pt(s, u), n = nrm(s, u); list.push([p[0] + n[0] * 0.001, p[1] + n[1] * 0.001, p[2] + n[2] * 0.001]); }
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0115, 7, 5), mCu, list.length), M = new THREE.Matrix4();
    list.forEach((p, i) => { M.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, M); }); im.frustumCulled = false; boat.add(im);
  }
  // sternpost, keel
  const tube = (pts, r, mat) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), 80, r, 8), mat); m.scale.z = 0.75; boat.add(m); return m; };
  {
    const sd = -1, pts = []; for (let k = 0; k <= 20; k++) { const p = pt(sd * 0.9995, k / 20); pts.push([p[0] + sd * 0.05, p[1], 0]); }
    const a = pts[19], b = pts[20], dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy);
    pts.push([b[0] + dx / dl * 0.3, b[1] + dy / dl * 0.3, 0]);
    tube(pts, 0.085, mWal);
  }
  { const pts = []; for (let k = 0; k <= 40; k++) { const s = (k / 40) * 2 - 1, p = pt(s * 0.9995, 0); pts.push([p[0], p[1] - 0.07, 0]); } tube(pts, 0.095, mWal); }
  // the stem: one blade from forefoot to far above the sheer, cut on a slant, its edge shod in copper
  {
    const sp = u => { const p = pt(0.9995, u); return [p[0], p[1]]; };
    const M = 28, lead = [], trail = [], cuIn = [], cuOut = []; let T = [0, 1], N = [1, 0], top;
    for (let k = 0; k <= M; k++) { const u = 0.06 + 0.94 * k / M, a = sp(Math.max(0, u - 0.01)), b = sp(Math.min(1, u + 0.01)), p = sp(u), l = Math.hypot(b[0] - a[0], b[1] - a[1]); T = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; N = [T[1], -T[0]]; const wl = 0.07 + 0.11 * u; lead.push([p[0] + N[0] * wl, p[1] + N[1] * wl]); trail.push([p[0] - N[0] * 0.07, p[1] - N[1] * 0.07]); if (u > 0.12) { cuOut.push([p[0] + N[0] * (wl + 0.004), p[1] + N[1] * (wl + 0.004)]); cuIn.push([p[0] + N[0] * (wl - 0.05), p[1] + N[1] * (wl - 0.05)]); } top = p; }
    const Hb = parseFloat(Q.get('hbl') || '1.9'), K = 24;
    for (let k = 1; k <= K; k++) { const t = k / K, c = [top[0] + T[0] * Hb * t, top[1] + T[1] * Hb * t], wl = 0.18 + 0.05 * t; lead.push([c[0] + N[0] * wl, c[1] + N[1] * wl]); if (t <= 0.78) { const tw = 0.07 + 0.52 * smooth(0, 0.2, t) * (1 - 0.62 * t / 0.78); trail.push([c[0] - N[0] * tw, c[1] - N[1] * tw]); } if (t < 0.97) { cuOut.push([c[0] + N[0] * (wl + 0.004), c[1] + N[1] * (wl + 0.004)]); cuIn.push([c[0] + N[0] * (wl - 0.05), c[1] + N[1] * (wl - 0.05)]); } }
    const mk = (a, b, depth, mat, bev) => { const shp = new THREE.Shape(); a.forEach((p, i) => i ? shp.lineTo(p[0], p[1]) : shp.moveTo(p[0], p[1])); for (let i = b.length - 1; i >= 0; i--) shp.lineTo(b[i][0], b[i][1]); const g = new THREE.ExtrudeGeometry(shp, { depth, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 1 }); g.translate(0, 0, -depth / 2); const m = new THREE.Mesh(g, mat); boat.add(m); return m; };
    const tBl = tex(1024, 512, (x, w, h) => plankDraw(x, w, h, '#5b3a22')), tBlB = tex(1024, 512, (x, w, h) => plankDraw(x, w, h, '', true), null, false);
    for (const t of [tBl, tBlB]) { t.repeat.set(0.45, 1.6); t.rotation = -Math.atan2(T[1], T[0]); }
    mk(lead, trail, 0.12, new THREE.MeshPhysicalMaterial({ map: tBl, bumpMap: tBlB, bumpScale: 2.5, roughness: 0.6, clearcoat: 0.12, clearcoatRoughness: 0.5 }), 0.014);
    mk(cuOut, cuIn, 0.156, mCu, 0);
  }
  // keel blocks, shores, ladder
  const beam = (a, b, th, mat, w = th) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = new THREE.Mesh(new THREE.BoxGeometry(th, d.length(), w), mat); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); boat.add(m); return m; };
  for (const sx of [-3.4, -1.15, 1.15, 3.4]) {
    const top = keel(sx / (L / 2)) - 0.15, hh = top + KEEL_Y + 0.1;
    for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(k % 2 ? 0.9 : 0.34, hh / 3 - 0.004, k % 2 ? 0.3 : 0.8), mOld); m.position.set(sx, -KEEL_Y - 0.1 + hh / 3 * (k + 0.5), 0); m.rotation.y = rr(-0.06, 0.06); boat.add(m); }
  }
  for (const s of [-0.55, -0.05, 0.40]) for (const sd of [-1, 1]) {
    const top = pt(s, sd * 0.62), w = Math.abs(top[2]);
    beam([top[0] + rr(-0.1, 0.1), -KEEL_Y - 0.1, sd * (w + 1.15)], [top[0], top[1] - 0.02, sd * (w - 0.02)], 0.10, mOld);
  }
  {
    const sd = parseFloat(Q.get('lad') || '1'), s = parseFloat(Q.get('ls') || '0.70'), top = pt(s, sd), w = Math.abs(top[2]);
    for (const o of [-0.21, 0.21]) beam([top[0] + o, -KEEL_Y - 0.05, sd * (w + 1.0)], [top[0] + o, top[1] + 0.55, sd * (w - 0.17)], 0.045, mAsh, 0.07);
    const f = [top[0], -KEEL_Y - 0.05, sd * (w + 1.0)], t = [top[0], top[1] + 0.55, sd * (w - 0.17)];
    for (let k = 1; k <= 8; k++) { const q = k / 9.2, y = f[1] + (t[1] - f[1]) * q, z = f[2] + (t[2] - f[2]) * q; const m = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.028, 0.04), mAsh); m.position.set(top[0], y, z); boat.add(m); }
  }
  boat.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  const BX = parseFloat(Q.get('bx') || '-3.0'); boat.position.set(BCA * BX, KEEL_Y + groundH(0, 0), -BSA * BX); boat.rotation.y = CANOE_YAW;
  scene.add(boat);
  // bounce off the lit ground onto the shadow side
  const fill = new THREE.DirectionalLight(new THREE.Color(1.0, 0.62, 0.38), parseFloat(Q.get('fill') || '1.5')); fill.position.set(-6, 0.5, 9); scene.add(fill);
  // shavings on the ground under the boat
  const sg = new Geo(), turns = 1.3, n = 12, rad = 0.011, wd = 0.007, c = [0.36, 0.28, 0.17];
  for (let i = 0; i < n; i++) { const a0 = i / n * turns * 6.283, a1 = (i + 1) / n * turns * 6.283, x0 = i / n * 0.03, x1 = (i + 1) / n * 0.03; const A = [x0, rad + Math.cos(a0) * rad, Math.sin(a0) * rad], B = [x0 + wd, A[1], A[2]], C = [x1, rad + Math.cos(a1) * rad, Math.sin(a1) * rad], Dd = [x1 + wd, C[1], C[2]]; sg.tri(A, C, B, fN, c); sg.tri(B, C, Dd, fN, c); }
  const mSh = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  scatter(sg.build(), 1000, () => { const g1 = (R() + R() + R() - 1.5), g2 = (R() + R() + R() - 1.5); const lx = g1 * 5.5, lz = g2 * 1.9; return [BCA * lx + BSA * lz, -BSA * lx + BCA * lz, 0.002]; }, () => rr(0.5, 1.2), mSh, false);
}

// ---------- motes in the lit air over the boat ----------
{
  const U = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), V = SUN.clone().cross(U), n = 50, pos = new Float32Array(n * 3), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) { do { p.set(0.6, 2.0, 4).addScaledVector(SUN, rr(-9, 9)).addScaledVector(U, rr(-5, 5)).addScaledVector(V, rr(-3, 3)); } while (p.y < groundH(p.x, p.z) + 0.15); pos.set([p.x, p.y, p.z], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(1.0, 0.78, 0.5).multiplyScalar(2.2), size: Math.max(1, 1.6 * SCALE), sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.layers.set(1); pts.frustumCulled = false; scene.add(pts);
}

// ---------- render targets & passes ----------
const HF = THREE.HalfFloatType;
const rtScene = new THREE.WebGLRenderTarget(W, H, { type: HF, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
const rtLight = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) });
rtLight.depthTexture.minFilter = rtLight.depthTexture.magFilter = THREE.NearestFilter;
const rtAcc = new THREE.WebGLRenderTarget(W, H, { type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : HF, depthBuffer: false });
const bw = W >> 2, bh = H >> 2;
const rtB = [0, 1, 2, 3, 4, 5].map(i => new THREE.WebGLRenderTarget(i < 2 ? bw : i < 4 ? bw >> 2 : bw >> 4, i < 2 ? bh : i < 4 ? bh >> 2 : bh >> 4, { type: HF, depthBuffer: false }));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsScene = new THREE.Scene();
const fsMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`;
const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });

const FOGK = parseFloat(Q.get('fog') || '1');
const mComp = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
  uniforms: { tColor: { value: rtScene.texture }, tDepth: { value: rtScene.depthTexture }, tShadow: { value: rtLight.depthTexture }, projInv: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, lightVP: { value: new THREE.Matrix4() }, camPos: { value: new THREE.Vector3() }, sunDir: { value: SUN }, seed: { value: 0 }, wgt: { value: 1 / NFRAMES }, fogK: { value: FOGK }, tCloud: { value: null }, sunK: { value: parseFloat(Q.get('shaft') || '7') } },
  vertexShader: VS,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tColor, tDepth, tShadow; uniform mat4 projInv, camWorld, lightVP; uniform vec3 camPos; uniform sampler2D tCloud; uniform float seed, wgt, fogK, sunK;
  ${SKY}
  float h3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y), mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y), f.z); }
  float shadowAt(vec3 p){ vec4 l = lightVP*vec4(p,1.); vec3 c = l.xyz*0.5+0.5; if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.) return 1.0; return step(c.z-0.0015, texture2D(tShadow,c.xy).r); }
  float hg(float mu, float g){ float g2=g*g; return (1.-g2)/pow(1.+g2-2.*g*mu,1.5)*0.0796; }
  void main(){
    float d = texture2D(tDepth, vUv).r; vec4 ndc = vec4(vUv*2.-1., d*2.-1., 1.); vec4 vp = projInv*ndc; vp /= vp.w; vec3 P = (camWorld*vp).xyz;
    vec3 dir = normalize(P-camPos); bool isSky = d >= 0.99999; float dist = isSky ? 6000. : length(P-camPos);
    vec3 col = isSky ? skyCol(dir) : texture2D(tColor, vUv).rgb;
    if(isSky){ vec4 cl = texture2D(tCloud, vUv); col = col*cl.a + cl.rgb; }
    float mu = dot(dir, sunDir); float ph = 0.55*hg(mu,0.80) + 0.45*hg(mu,0.25);
    vec3 sunL = vec3(1.0,0.60,0.30)*sunK*ph; vec3 amb = vec3(0.10,0.30,0.44)*0.30;
    float tmax = min(dist, 130.); const int NSTEP = 14; float dt = tmax/float(NSTEP);
    float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)) + seed*7.31)*43758.5453);
    float T = 1.; vec3 sc = vec3(0.);
    for(int i=0;i<NSTEP;i++){ float t = (float(i)+jit)*dt; vec3 p = camPos + dir*t;
      float dens = 0.0010*fogK*exp(-max(p.y+2.,0.)*0.030)*(0.45+1.1*n3(p*vec3(0.10,0.16,0.10)+vec3(3.,0.,1.)));
      float sh = shadowAt(p);
      sc += T*(sunL*sh + amb)*dens*dt; T *= exp(-dens*dt); }
    if(!isSky && dist > tmax){ float far = dist - tmax; float Tf = exp(-far*0.00035*mix(4.0, 0.5, smoothstep(-90., 120., P.y))); vec3 fc = skyCol(normalize(vec3(dir.x, 0.05, dir.z)))*0.80; fc = min(fc, vec3(3.)); col = col*Tf + fc*(1.-Tf); }
    col = col*T + sc;
    gl_FragColor = vec4(min(col, vec3(60.))*wgt, wgt);
  }` });
const mCopy = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, k: { value: 1 }, thr: { value: 0 } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float k, thr; void main(){ vec3 c = texture2D(t,vUv).rgb*k; float l = dot(c, vec3(0.3,0.6,0.1)); c *= smoothstep(thr, thr*2.5+0.001, l); gl_FragColor = vec4(c,1.); }` });
const mBlur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t,vUv).rgb*0.227; c += (texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*0.316; c += (texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*0.0703; gl_FragColor = vec4(c,1.); }` });
const EXPO = parseFloat(Q.get('ev') || '1');
const mFinal = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { t: { value: rtAcc.texture }, b1: { value: rtB[0].texture }, b2: { value: rtB[2].texture }, b3: { value: rtB[4].texture }, k: { value: 1 }, expo: { value: EXPO }, res: { value: new THREE.Vector2(W, H) } }, vertexShader: VS,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D t, b1, b2, b3; uniform float k, expo; uniform vec2 res;
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.); }
  float hsh(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }
  void main(){
    vec3 c = texture2D(t, vUv).rgb*k;
    vec3 bl = texture2D(b1,vUv).rgb*0.5 + texture2D(b2,vUv).rgb*0.9 + texture2D(b3,vUv).rgb*vec3(1.3,1.0,0.8);
    c += bl*0.045;
    vec2 q = vUv-0.5; float r2 = dot(q*vec2(0.85,1.0), q*vec2(0.85,1.0)); c *= mix(1., 0.42, smoothstep(0.10,0.62,r2));
    c *= mix(1., 0.35, smoothstep(0.24, 0.0, vUv.y)); c *= mix(1., 0.55, smoothstep(0.62, 1.0, vUv.y));
    c *= expo*0.62;
    c = aces(c*vec3(1.0,0.98,0.96));
    float l = dot(c, vec3(0.2126,0.7152,0.0722));
    c = mix(vec3(l), c, 1.32);
    c += vec3(-0.030,0.010,0.040)*(1.-smoothstep(0.,0.55,l));           // teal in the shadows
    c *= mix(vec3(1.), vec3(1.06,1.0,0.88), smoothstep(0.35,0.95,l));     // warm in the highlights
    c = mix(c, c*c*(3.-2.*c), 0.6);                                        // print contrast
    c = pow(max(c,0.), vec3(1./2.2));
    float g = (hsh(gl_FragCoord.xy)+hsh(gl_FragCoord.xy*1.7+3.1)-1.)*0.030; c += g*(1.-0.6*l);
    gl_FragColor = vec4(c,1.);
  }` });
function pass(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }

// ---------- sky clouds: a real volume, marched once from the lens position (they are at infinity for this lens) ----------
const CS = parseFloat(Q.get('cs') || '0.5'), CW = Math.round(W * CS), CH = Math.round(H * CS), CPASS = parseInt(Q.get('cq') || '6');
const rtCloud = new THREE.WebGLRenderTarget(CW, CH, { type: HF, depthBuffer: false });
const mCloud = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
  uniforms: { projInv: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, camPos: { value: new THREE.Vector3() }, sunDir: { value: SUN }, seed: { value: 0 }, wgt: { value: 1 / CPASS }, cov: { value: parseFloat(Q.get('cov') || '0.35') }, cbase: { value: parseFloat(Q.get('cb') || '1500') }, coff: { value: new THREE.Vector2(parseFloat(Q.get('cox') || '0'), parseFloat(Q.get('coz') || '0')) } },
  vertexShader: VS,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform mat4 projInv, camWorld; uniform vec3 camPos; uniform float seed, wgt, cov, cbase; uniform vec2 coff;
  ${SKY}
  float h3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y), mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y), f.z); }
  float hg(float mu, float g){ float g2=g*g; return (1.-g2)/pow(1.+g2-2.*g*mu,1.5)*0.0796; }
  const float THICK = 1300.; const float CIR = 0.0;
  float dens(vec3 p, bool hi){
    float hN = (p.y - cbase)/THICK; if(hN < 0. || hN > 1.) return 0.;
    p.xz += coff;
    float cm = n3(vec3(p.x/4300.+4., 1.5, p.z/4300.+2.))*0.62 + n3(vec3(p.x/1700.+7., 3.5, p.z/1700.))*0.38;
    vec3 q = p*vec3(1.,1.5,1.)/640.;
    q += 0.55*vec3(n3(q*0.6+3.), 0., n3(q*0.6+11.));
    float shape = (n3(q)*0.5 + n3(q*2.03+5.)*0.27 + n3(q*4.1+9.)*0.14)/0.91;
    float prof = smoothstep(0., 0.10, hN)*smoothstep(1.0, 0.25 + 0.5*cm, hN);
    float d = shape*0.9 + (cm - 0.5)*1.5 - (1. - cov) - (1. - prof)*0.55;
    if(d <= 0.) return 0.;
    if(hi) d -= (1. - smoothstep(0., 0.30, d))*0.26*(n3(q*8.7+2.)*0.55 + n3(q*18.+6.)*0.30 + n3(q*37.)*0.15);
    return max(d, 0.)*0.045;
  }
  void main(){
    vec4 vp = projInv*vec4(vUv*2.-1., 1., 1.); vp /= vp.w; vec3 dir = normalize((camWorld*vec4(vp.xyz, 0.)).xyz);
    vec3 acc = vec3(0.); float T = 1.;
    if(dir.y > 0.012){
      float t0 = cbase/dir.y, t1 = min((cbase+THICK)/dir.y, 70000.);
      float mu = dot(dir, sunDir);
      float ph = min(mix(hg(mu, 0.78), hg(mu, -0.15), 0.35)*12.566, 3.6);
      vec3 haze = min(skyCol(normalize(vec3(dir.x, 0.03, dir.z))), vec3(4.))*0.8;
      vec3 sunC = vec3(1.0, 0.44, 0.17)*3.0, ambT = vec3(0.10, 0.16, 0.30)*0.60, ambB = vec3(1.0, 0.40, 0.20)*0.14;
      if(t0 < 70000.){
        const int NSTP = 36; float dt = (t1 - t0)/float(NSTP);
        float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)) + seed*7.31)*43758.5453);
        for(int i=0;i<NSTP;i++){ if(T < 0.02) break; float t = t0 + (float(i)+jit)*dt; vec3 p = camPos + dir*t;
          float d = dens(p, true);
          if(d > 0.){
            float tau = 0., sl = 55.; vec3 lp = p;
            for(int j=0;j<5;j++){ lp += sunDir*sl; tau += dens(lp, false)*sl; sl *= 1.75; }
            float hN = (p.y - cbase)/THICK;
            float E = exp(-tau) + 0.30*exp(-tau*0.20);
            vec3 Lc = sunC*E*(0.30 + 0.70*ph)*(1. - exp(-d*90. - tau*1.5)*0.55) + ambT*(0.35 + 0.65*hN) + ambB*(1. - hN);
            float fade = exp(-t*0.000035);
            Lc = mix(haze, Lc, fade);
            float a = 1. - exp(-d*dt);
            acc += T*a*Lc; T *= 1. - a; }
        }
      }
      // high ice cloud far above, combed by wind
      float th = 9000./dir.y; vec2 cp = (camPos.xz + dir.xz*th)/9000. + coff/9000.;
      vec2 w2 = cp + 0.5*vec2(n3(vec3(cp*0.4, 1.)), n3(vec3(cp*0.4, 7.)));
      float ci = n3(vec3(w2.x*0.5+w2.y*0.35, w2.y*1.9-w2.x*0.6, 2.))*0.5 + n3(vec3(w2.x*1.1+w2.y*0.8, w2.y*5.3-w2.x*1.5, 5.))*0.3 + n3(vec3(w2.x*2.4, w2.y*17., 8.))*0.2;
      float ca = smoothstep(0.55, 0.9, ci)*CIR*smoothstep(0.03, 0.16, dir.y)*exp(-th*0.000012);
      vec3 cc = vec3(1.0, 0.56, 0.36)*(0.9 + 3.0*pow(max(mu, 0.), 6.));
      acc += T*ca*cc; T *= 1. - ca;
    }
    gl_FragColor = vec4(acc, T)*wgt;
  }` });
{
  camera.position.copy(CAM); camera.quaternion.copy(BASEQ); camera.clearViewOffset(); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const u = mCloud.uniforms; u.projInv.value.copy(camera.projectionMatrixInverse); u.camWorld.value.copy(camera.matrixWorld); u.camPos.value.copy(camera.position);
  renderer.setRenderTarget(rtCloud); renderer.setClearColor(0x000000, 0); renderer.clear();
  const tc0 = performance.now();
  for (let i = 0; i < CPASS; i++) { u.seed.value = i + 1; pass(mCloud, rtCloud); }
  renderer.getContext().finish(); console.log('clouds', Math.round(performance.now() - tc0), 'ms');
}
mComp.uniforms.tCloud.value = rtCloud.texture;
// ---------- accumulate ----------
const right = new THREE.Vector3(), upv = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), sd = new THREE.Vector3(), PV = new THREE.Matrix4();
const APERTURE = parseFloat(Q.get('ap') || '0.014');
function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }
let frame = 0;
renderer.setRenderTarget(rtAcc); renderer.setClearColor(0x000000, 0); renderer.clear();
function step() {
  const i = frame + 1, jx = halton(i, 2) - 0.5, jy = halton(i, 3) - 0.5;
  // lens
  const a = halton(i, 5) * 6.283, rad = Math.sqrt(halton(i, 7)) * APERTURE;
  camera.quaternion.copy(BASEQ); right.set(1, 0, 0).applyQuaternion(BASEQ); upv.set(0, 1, 0).applyQuaternion(BASEQ);
  camera.position.copy(CAM).addScaledVector(right, Math.cos(a) * rad).addScaledVector(upv, Math.sin(a) * rad);
  v0.copy(FOCUS).sub(CAM).normalize(); v1.copy(FOCUS).sub(camera.position).normalize(); tmpQ.setFromUnitVectors(v0, v1); camera.quaternion.premultiply(tmpQ);
  camera.setViewOffset(W, H, jx, jy, W, H); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  // sun disc
  const b = halton(i, 11) * 6.283, sr = Math.sqrt(halton(i, 13)) * 0.012;
  v0.set(1, 0, 0).cross(SUN).normalize(); v1.copy(SUN).cross(v0);
  sd.copy(SUN).addScaledVector(v0, Math.cos(b) * sr).addScaledVector(v1, Math.sin(b) * sr).normalize();
  sun.position.copy(SUNC).addScaledVector(sd, 200); sun.target.position.copy(SUNC); sun.target.updateMatrixWorld(); sun.shadow.needsUpdate = true;
  lcam.position.copy(sun.position); lcam.lookAt(SUNC); lcam.updateMatrixWorld(); lcam.updateProjectionMatrix();
  // light depth for the air
  scene.overrideMaterial = depthMat; renderer.setRenderTarget(rtLight); renderer.clear(); renderer.render(scene, lcam); scene.overrideMaterial = null;
  // scene
  renderer.setRenderTarget(rtScene); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // air + accumulate
  const u = mComp.uniforms; u.projInv.value.copy(camera.projectionMatrixInverse); u.camWorld.value.copy(camera.matrixWorld); u.camPos.value.copy(camera.position);
  PV.multiplyMatrices(lcam.projectionMatrix, lcam.matrixWorldInverse); u.lightVP.value.copy(PV); u.seed.value = i;
  pass(mComp, rtAcc);
  frame++;
  present();
}
function present() {
  const k = NFRAMES / frame;
  mCopy.uniforms.t.value = rtAcc.texture; mCopy.uniforms.k.value = k; mCopy.uniforms.thr.value = 1.2; pass(mCopy, rtB[0]);
  const blur = (src, tmp, w, h) => { mBlur.uniforms.t.value = src.texture; mBlur.uniforms.d.value.set(1 / w, 0); pass(mBlur, tmp); mBlur.uniforms.t.value = tmp.texture; mBlur.uniforms.d.value.set(0, 1 / h); pass(mBlur, src); };
  blur(rtB[0], rtB[1], bw, bh);
  mCopy.uniforms.t.value = rtB[0].texture; mCopy.uniforms.k.value = 1; mCopy.uniforms.thr.value = 0; pass(mCopy, rtB[2]); blur(rtB[2], rtB[3], bw >> 2, bh >> 2); blur(rtB[2], rtB[3], bw >> 2, bh >> 2);
  mCopy.uniforms.t.value = rtB[2].texture; pass(mCopy, rtB[4]); blur(rtB[4], rtB[5], bw >> 4, bh >> 4); blur(rtB[4], rtB[5], bw >> 4, bh >> 4);
  mFinal.uniforms.k.value = k; pass(mFinal, null);
}

// ---------- type ----------
const tc = document.getElementById('type'); tc.width = 1080; tc.height = 1920;
function drawType() {
  const x = tc.getContext('2d'); x.clearRect(0, 0, 1080, 1920);
  if (Q.has('notext')) return;
  const serif = '"Noto Serif SC","Songti SC","STSong","SimSun",serif', lat = '"Cormorant Garamond","Noto Serif SC",serif';
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.shadowColor = 'rgba(10,14,12,0.55)'; x.shadowBlur = 28;
  x.fillStyle = 'rgba(247,236,214,0.96)';
  x.font = `300 104px ${serif}`; x.letterSpacing = '34px'; x.fillText('小满的', 540 + 17, 262);
  x.font = `300 43px ${lat}`; x.letterSpacing = '31px'; x.fillText('INNERSCAPE', 540 + 15, 338);
  x.shadowBlur = 18; x.fillStyle = 'rgba(244,234,214,0.93)';
  x.font = `400 35px ${serif}`; x.letterSpacing = '11px';
  x.fillText(LINE[0], 540 + 5, 1742); x.fillText(LINE[1], 540 + 5, 1804);
}
function shot() { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(canvas, 0, 0); x.drawImage(tc, 0, 0, W, H); return c.toDataURL('image/png'); }
(async () => { try { await Promise.race([Promise.all([document.fonts.load('300 104px "Noto Serif SC"', '小满的' + LINE.join('')), document.fonts.load('300 43px "Cormorant Garamond"', 'INNERSCAPE')]), new Promise(r => setTimeout(r, 6000))]); } catch (e) { } drawType(); window.TYPE_READY = true; })();

const t0 = performance.now();
function loop() {
  step();
  if (frame < NFRAMES) requestAnimationFrame(loop);
  else { console.log('done', NFRAMES, 'frames', Math.round(performance.now() - t0), 'ms'); const fin = () => { if (!window.TYPE_READY) return setTimeout(fin, 100); window.SHOT = shot(); }; fin(); }
}
requestAnimationFrame(loop);
