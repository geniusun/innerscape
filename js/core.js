// Innerscape 001 · 铁砂桌 · shared core: config, constants, uniforms, noise
import * as THREE from '../vendor/three.module.js';
export { THREE };

const q = new URLSearchParams(location.search);
export const QUERY = q;
export const SHOT = q.get('shot');
export const CAM = q.get('cam');
export const HUD = q.get('hud') !== '0';
export const TOUCH = q.has('touch') || (!SHOT && (matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0));
export const LOW = q.has('low') || (TOUCH && !q.has('high'));

// ---- world constants. 1 unit ≈ 3 mm; the walker's eye sits 1.6 units up (a grain of rice standing).
export const EYE = 1.6;
export const LAMP = new THREE.Vector3(0.74, 0.56, -0.46).normalize();     // towards the desk lamp (the one "sun"), ~32° up
export const WINDOW = new THREE.Vector3(-0.62, 0.48, 0.62).normalize();   // towards the cool window
export const DISH_R = 126;          // flat floor radius; the wall curves up beyond it
export const WALK_R = 119;
export const POLE_A = new THREE.Vector3(0, 7, 20), POLE_B = new THREE.Vector3(0, 7, -20);   // in the stone's frame
export const STONE = { ax: 28, az: 30, h: 38 };
export const ARC_R = 42.5, ARC_W = 2.6, ARC_HALF = 0.38;   // the hand-polished arc on the dish floor (centre azimuth = +z)
export const RING_R = 37, RING_TUBE = 1.8;
export const GATES = [{ z: 84, r: 6 }, { z: 71, r: 6 }, { z: 58, r: 6 }];
export const BELT = [51, 91], PATH_W = 3.0;
export const ROT_TARGET = -0.95;     // how far the stone must be turned for the forest to line up

// ---- shared uniforms
export const G = {
  uTime: { value: 0 },
  uNoise: { value: null },
  uRot: { value: 0 },                               // stone / forest rotation
  uMess: { value: 1 },                              // disorder of the forest (0 = lined up)
  uFinger: { value: new THREE.Vector4(0, -99, 0, 0) },  // xyz + strength
  uGate: { value: [new THREE.Vector4(0, GATES[0].z, GATES[0].r, 0), new THREE.Vector4(0, GATES[1].z, GATES[1].r, 0), new THREE.Vector4(0, GATES[2].z, GATES[2].r, 0)] },
  uComb: { value: null },                           // RG = combed lean, A = cleared
  uLieR: { value: 0 },                              // radius of the lying-down wave front
  uSpin: { value: 0 },                              // record rotation
  uRoad: { value: 0 },
  uArcGlow: { value: 0 },
  uWalker: { value: new THREE.Vector3(0, 0, 0) },      // x, z of the walker, strength: tufts part round his feet
};

// ---- rng / noise (JS side)
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function h2(x, y, s) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177);
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}
const sm = t => t * t * (3 - 2 * t);
export function vnoise(x, y, s = 0, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
  const w = period ? (v => ((v % period) + period) % period) : (v => v);
  const a = h2(w(xi), w(yi), s), b = h2(w(xi + 1), w(yi), s), c = h2(w(xi), w(yi + 1), s), d = h2(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
export function fbm(x, y, oct = 4, s = 0) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += a * vnoise(x * f, y * f, s + i * 17); a *= 0.5; f *= 2.03; }
  return v;
}
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- tileable noise texture: R,G = fbm at two scales, B = fine grain, A = voronoi edge distance
function makeNoiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4);
  const tfbm = (x, y, base, s) => {
    let v = 0, a = 0.5, f = base, n = 0;
    for (let i = 0; i < 5; i++) { v += a * vnoise(x * f / N, y * f / N, s + i * 7, f); n += a; a *= 0.5; f *= 2; }
    return v / n;
  };
  const C = 12, r = rng(77), pts = [];
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) pts.push([(i + 0.15 + r() * 0.7) / C * N, (j + 0.15 + r() * 0.7) / C * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    data[o] = Math.min(255, Math.max(0, (tfbm(x, y, 4, 1) - 0.5) * 1.7 + 0.5) * 255);
    data[o + 1] = Math.min(255, Math.max(0, (tfbm(x, y, 8, 91) - 0.5) * 1.7 + 0.5) * 255);
    data[o + 2] = vnoise(x * 96 / N, y * 96 / N, 5, 96) * 0.7 * 255 + h2(x, y, 9) * 0.3 * 255;
    const ci = Math.floor(x / N * C), cj = Math.floor(y / N * C);
    let f1 = 1e9, f2 = 1e9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = (ci + di + C) % C, jj = (cj + dj + C) % C, p = pts[jj * C + ii];
      let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y);
      dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy);
      const d = Math.hypot(dx, dy);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    data[o + 3] = Math.min(255, (f2 - f1) / (N / C) * 1.6 * 255);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
G.uNoise.value = makeNoiseTexture();

// ---- the lodestone as a height field (in its own frame). Walkable, so it has to be a function.
// A rounded lump, broken along a few flat planes the way a struck rock breaks, with a gully up its +z end.
const CUTS = [[0.026, 0.005, 1.16], [-0.030, 0.008, 1.22], [0.010, -0.021, 1.20], [-0.007, 0.017, 1.30], [0.034, -0.012, 1.42], [-0.022, -0.018, 1.26],
  [0.050, 0.022, 1.62], [-0.046, -0.030, 1.60], [0.018, -0.052, 1.70], [-0.052, 0.012, 1.68], [0.036, 0.040, 1.85]];
export function stoneLocalH(x, z) {
  if (Math.abs(x) > STONE.ax + 5 || Math.abs(z) > STONE.az + 5) return 0;
  const wx = x + (fbm(z * 0.06 + 1.3, x * 0.03, 3, 21) - 0.5) * 6, wz = z + (fbm(x * 0.055 - 2.1, z * 0.03, 3, 22) - 0.5) * 5;
  const e = Math.pow(Math.pow(Math.abs(wx) / STONE.ax, 2.2) + Math.pow(Math.abs(wz) / STONE.az, 2.2), 1 / 2.2);
  if (e >= 1) return 0;
  let h = Math.pow(1 - Math.pow(e, 2.7), 0.46);
  for (const c of CUTS) h = Math.min(h, c[2] - c[0] * x - c[1] * z);
  h = Math.min(h, 0.84 + 0.06 * (1 - e));
  const n1 = fbm(x * 0.11 + 3.1, z * 0.11 - 1.7, 4, 5), n2 = vnoise(x * 0.45, z * 0.45, 8);
  const edge = ss(0.0, 0.3, h) * (1 - ss(0.80, 0.88, h));
  h += edge * ((n1 - 0.5) * 0.07 + (n2 - 0.5) * 0.012);
  h -= ss(0.80, 0.88, h) * 0.025 * vnoise(x * 0.21 + 4, z * 0.21, 14);
  // the way up: a gully worn into the near end
  const rx = x - 2.0 * Math.sin(z * 0.2 + 0.5), mask = ss(7.0, 3.6, Math.abs(rx)) * ss(1, 5, z);
  if (mask > 0) { const ramp = clamp((STONE.az - 1.5 - z) / (STONE.az - 2.5), 0, 0.9) + (n2 - 0.5) * 0.010; h = h * (1 - mask) + Math.min(h, ramp) * mask; }
  h += 0.10 * Math.exp(-(x * x + z * z) / 34);          // the very top: a small bare knob, room for one
  return Math.max(0, h) * STONE.h;
}
const _c = { c: 1, s: 0, a: 0 };
export function stoneH(x, z) {
  const a = G.uRot.value; if (a !== _c.a) { _c.a = a; _c.c = Math.cos(a); _c.s = Math.sin(a); }
  return stoneLocalH(x * _c.c - z * _c.s, x * _c.s + z * _c.c);
}
// dish profile: flat floor, then the wall curving up to a lip
export function dishY(r) {
  if (r <= DISH_R) return 0;
  const t = Math.min((r - DISH_R) / 30, 0.985);
  return 30 * (1 - Math.sqrt(1 - t * t));
}
export function groundH(x, z) { return Math.max(dishY(Math.hypot(x, z)), stoneH(x, z)); }
