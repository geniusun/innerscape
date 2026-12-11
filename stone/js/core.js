// Innerscape · 出水石 · shared core: query, layout of the garden, ground function, uniforms, noise, GLSL shared by everything
import * as THREE from '../../vendor/three.module.js';
export { THREE };

const q = new URLSearchParams(location.search);
export const QUERY = q;
export const SHOT = q.get('shot');
export const TOUCH = q.has('touch') || (!SHOT && (matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0));
export const LOW = q.has('low') || (TOUCH && !q.has('high'));

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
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

// ---- the place. Metres. +x east, +z south. The stone is at the origin. You come in at the north-west, looking south-east, towards where the sun will come up.
const D2R = Math.PI / 180;
export const EYE = 1.62;
export const R_FENCE = 42, DOME = 1.5;
export const VIEW_ANG = 38 * D2R;                         // spawn -> stone, measured from east towards south
export const SUN_ANG = 15 * D2R;                          // the sun's compass direction, same measure
export const AZ = [Math.cos(SUN_ANG), Math.sin(SUN_ANG)];
export const RIDGE_D = 150, RIDGE_H = 29.2;               // the east hill: its crest stands 11 degrees up from the stone
export const SPAWN = { x: -Math.cos(VIEW_ANG) * 32, z: -Math.sin(VIEW_ANG) * 32 };
export const GATE = { x: -Math.cos(VIEW_ANG) * R_FENCE, z: -Math.sin(VIEW_ANG) * R_FENCE, ang: Math.atan2(-Math.sin(VIEW_ANG), -Math.cos(VIEW_ANG)) };
// the stone's own frame: a runs from the high end (-4.5) to the low end (+4.5), b across it (+b is the north flank)
const SA = 140 * D2R;
export const U = [Math.cos(SA), Math.sin(SA)], V = [-Math.sin(SA), Math.cos(SA)];      // +b looks north
export const toWorld = (a, b) => [a * U[0] + b * V[0], a * U[1] + b * V[1]];
export const toLocal = (x, z) => [x * U[0] + z * U[1], x * V[0] + z * V[1]];
export const MOUND_H = 0.95;
export const SPRING = { a: -2.3, b: 0.9 }, BASIN = { a: 3.5, b: 0.0, r: 0.4 };
// the channel worn into the stone, spring to basin, in plan (a, b); then the three ways out of the basin
export const CHANNEL = [[-2.3, 0.9], [-1.0, 1.75], [0.4, 1.95], [1.8, 1.5], [2.9, 0.65], [3.5, 0.0]];
export const OUTS = [[[3.5, 0], [4.15, -0.12], [4.95, -0.12]], [[3.5, 0], [3.82, 0.6], [4.15, 1.5]], [[3.5, 0], [3.8, -0.62], [4.1, -1.55]]];
export const ROOT = [[-3.05, 0.35], [-2.2, 1.0], [-1.2, 1.6], [-0.75, 2.3]];      // the root that lies across the channel
export const TREE = { a: -3.05, b: 0.35 };

// three streams: where each leaves the foot of the stone, the way it first runs, the way it ends up running, and how far it gets
function mkPath(p0, h0, h1, len, seed, aim) {
  const pts = [[p0[0], p0[1]]]; let x = p0[0], z = p0[1];
  for (let s = 0.5; s <= len + 1e-6; s += 0.5) {
    if (aim) h1 = Math.atan2(aim[1] - z, aim[0] - x);
    let dh = h1 - h0; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const h = h0 + dh * ss(1.5, 7, s) + (Math.sin(s * 0.31 + seed) * 0.42 + Math.sin(s * 0.83 + seed * 2.1) * 0.2) * ss(3, 8, s) * (aim ? ss(0, 6, Math.hypot(aim[0] - x, aim[1] - z) - 3) : 1);
    x += Math.cos(h) * 0.5; z += Math.sin(h) * 0.5; pts.push([x, z]);
  }
  return pts;
}
const SP_A = toWorld(4.95, -0.12), SP_B = toWorld(4.15, 1.5), SP_C = toWorld(4.1, -1.55);
export const STREAMS = [
  { id: 'a', pts: mkPath(SP_A, 160 * D2R, 0, 42, 1.3, [SPAWN.x * 1.3 + 0.616 * 3.5, SPAWN.z * 1.3 - 0.788 * 3.5]), base: 34.5 },      // the long one: it comes to meet you
  { id: 'b', pts: mkPath(SP_B, 236 * D2R, 272 * D2R, 26, 4.1), base: 22 },                          // north: half of it is lost in the washed-out earth
  { id: 'c', pts: mkPath(SP_C, 100 * D2R, 84 * D2R, 28, 2.6), base: 24 },                          // south
];
export const GULLY = (() => { const p = STREAMS[1].pts; return [p[2][0], p[2][1], p[9][0], p[9][1]]; })();
// the bit of dry earth under the stone's north overhang
export const EAVE = (() => { const w = toWorld(1.55, 2.25); return { x: w[0], z: w[1], a: 1.55, b: 2.25 }; })();
// the lump of wet earth beside the gully that can be pressed in
export const LUMP = (() => { const p = STREAMS[1].pts, i = 6, dx = p[7][0] - p[5][0], dz = p[7][1] - p[5][1], l = Math.hypot(dx, dz); return { x: p[i][0] - dz / l * 0.72, z: p[i][1] + dx / l * 0.72 }; })();

const segD = (x, z, x0, z0, x1, z1) => { const dx = x1 - x0, dz = z1 - z0, t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - x0 - dx * t, z - z0 - dz * t); };
export { segD };
export const ST8 = { fill: 0 };                           // how much of the gully has been pressed shut (0..1): the ground function reads it
export function moundD(x, z) { const a = x * U[0] + z * U[1], b = x * V[0] + z * V[1], an = Math.atan2(b, a); return Math.hypot(a * 0.75, b * 1.08) * (1 + 0.06 * Math.sin(an * 3 + 1) + 0.04 * Math.sin(an * 5 + 2.2)); }
export function groundH(x, z) {
  const r2 = x * x + z * z;
  let h = DOME * (1 - r2 / (R_FENCE * R_FENCE));
  if (r2 > 2500) { const r = Math.sqrt(r2); h -= (r - 50) * 0.16 * ss(50, 120, r); }      // outside the fence the hillside falls away faster
  if (r2 < 100) {
    const d = moundD(x, z);
    h += MOUND_H * (1 - ss(2.4, 5.8, d));
    const g = segD(x, z, GULLY[0], GULLY[1], GULLY[2], GULLY[3]);
    if (g < 1.2) h -= 0.4 * (1 - ST8.fill) * Math.exp(-g * g / 0.13) * ss(2.4, 3.4, d) * (1 - ss(5.0, 5.9, d));
  }
  return h;
}

// ---- shared uniforms
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const sunDir = el => { const e = el * D2R; return V3(AZ[0] * Math.cos(e), Math.sin(e), AZ[1] * Math.cos(e)); };
export const G = {
  uTime: { value: 0 },
  uNoise: { value: null }, uShade: { value: null }, uWet: { value: null }, uText: { value: null }, uEarth: { value: null },
  uSun: { value: sunDir(7) }, uSunC: { value: V3(2.8, 2.38, 1.85) },
  uAz: { value: new THREE.Vector2(AZ[0], AZ[1]) },
  uTermH: { value: 10 }, uTermK: { value: 0.12 },       // the edge of the hill's shadow, as a plane: lit above it
  uGlow: { value: 0 },                                    // 0 at the start, 1 with the sun fully in
  uAmbT: { value: V3(0.54, 0.66, 0.86) }, uAmbB: { value: V3(0.33, 0.35, 0.25) },
  uFogC: { value: V3(0.78, 0.84, 0.88) }, uFogD: { value: 0.005 },
  uFill: { value: 0 }, uGul: { value: new THREE.Vector4(GULLY[0], GULLY[1], GULLY[2], GULLY[3]) },
  uUV: { value: new THREE.Vector4(U[0], U[1], V[0], V[1]) },
  uFlow: { value: 0.55 },
  uGust: { value: new THREE.Vector4(0, 0, 1, 0) }, uGustT: { value: -99 },      // a breath of wind over the moss: from x, z, heading (cos, sin); when it set off                                 // how freely the basin lets water through
  uPatch: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(999, 999, 1, 0)) },   // moss writing: centre x, z, cos, sin of its baseline
  uPatchK: { value: [0, 1, 2, 3].map(() => new THREE.Vector2(0, 0)) },            // shown (0..1), has anything
};

// ---- tileable noise texture: R,G = fbm at two scales, B = fine grain, A = voronoi edge distance
function makeNoiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4);
  const tfbm = (x, y, base, s) => { let v = 0, a = 0.5, f = base, n = 0; for (let i = 0; i < 5; i++) { v += a * vnoise(x * f / N, y * f / N, s + i * 7, f); n += a; a *= 0.5; f *= 2; } return v / n; };
  const C = 12, r = rng(77), pts = [];
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) pts.push([(i + 0.15 + r() * 0.7) / C * N, (j + 0.15 + r() * 0.7) / C * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    data[o] = clamp((tfbm(x, y, 4, 1) - 0.5) * 1.7 + 0.5, 0, 1) * 255;
    data[o + 1] = clamp((tfbm(x, y, 8, 91) - 0.5) * 1.7 + 0.5, 0, 1) * 255;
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

export const GL = /* glsl */`
uniform float uTime, uFogD, uTermH, uTermK, uGlow, uFill, uFlow;
uniform vec3 uSun, uSunC, uAmbT, uAmbB, uFogC;
uniform vec2 uAz;
uniform vec4 uGul, uUV, uGust; uniform float uGustT;
uniform sampler2D uNoise, uShade, uWet;
float fogF(float d){ float x = d * uFogD; return 1. - exp(-x * x); }
vec3 skyAmb(vec3 n){ return mix(uAmbB, uAmbT, n.y * .5 + .5) * (.86 - .34 * dot(n.xz, uAz) * (1. - .5 * uGlow)); }      // open sky to the west, a dark hill to the east
float termLit(vec3 p){ return smoothstep(-.15, .65, p.y - (uTermH + dot(p.xz, uAz) * uTermK)); }
vec3 skyCol(vec3 d){
  float up = clamp(d.y, 0., 1.);
  vec3 c = mix(vec3(.60, .74, .93), vec3(.13, .33, .78), pow(up, .55));
  float tw = dot(normalize(d.xz + 1e-5), uAz) * .5 + .5, low = exp(-up * 5.5);
  c = mix(c, vec3(1.25, .98, .66), exp(-up * 3.4) * pow(tw, 2.5) * (.66 + .3 * uGlow));
  c = mix(c, vec3(.83, .72, .80), low * pow(1. - tw, 2.) * .34);
  float mu = max(dot(d, uSun), 0.);
  c += vec3(1., .80, .52) * (pow(mu, 7.) * .30 + pow(mu, 60.) * .7) * (.45 + .75 * uGlow);
  return c;
}
vec3 fogged(vec3 c, vec3 p){
  vec3 v = p - cameraPosition; float d = length(v);
  float mu = max(dot(v / d, uSun), 0.);
  vec3 fc = uFogC + vec3(1., .72, .42) * pow(mu, 5.) * (.25 + .45 * uGlow);
  return mix(c, fc, fogF(d));
}
float moundD(vec2 p){ float a = dot(p, uUV.xy), b = dot(p, uUV.zw), an = atan(b, a); return length(vec2(a * .75, b * 1.08)) * (1. + .06 * sin(an * 3. + 1.) + .04 * sin(an * 5. + 2.2)); }
float segD(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * t); }
float groundH(vec2 p){
  float r2 = dot(p, p);
  float h = ${DOME.toFixed(2)} * (1. - r2 / ${(R_FENCE * R_FENCE).toFixed(1)});
  if (r2 > 2500.) { float r = sqrt(r2); h -= (r - 50.) * .16 * smoothstep(50., 120., r); }
  if (r2 < 100.) {
    float d = moundD(p);
    h += ${MOUND_H.toFixed(2)} * (1. - smoothstep(2.4, 5.8, d));
    float g = segD(p, uGul.xy, uGul.zw);
    h -= .4 * (1. - uFill) * exp(-g * g / .13) * smoothstep(2.4, 3.4, d) * (1. - smoothstep(5., 5.9, d));
  }
  return h;
}
float gustAt(vec2 p){ vec2 q = p - uGust.xy; float d = length(q), t = uTime - uGustT, f = t * 7.; return smoothstep(2.6, 0., abs(d - f)) * smoothstep(.55, .95, dot(q / max(d, .01), uGust.zw)) * smoothstep(4.2, 1.2, t) * smoothstep(.5, 2., d); }
float caustic(vec2 p){
  vec2 w = (texture2D(uNoise, p * .05 + uTime * .013).rg - .5) * .16;
  float a = texture2D(uNoise, p * .11 + w + uTime * vec2(.021, .012)).a, b = texture2D(uNoise, p * .16 - w - uTime * vec2(.017, .024) + .31).a;
  float c = (1. - a) * (1. - b);
  return smoothstep(.5, .95, c) * 2.2;
}
`;
export const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
export const U_ = extra => Object.assign({}, G, extra);
