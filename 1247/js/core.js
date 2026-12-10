// Innerscape 003 · 十二点四十七 · shared core: query, layout, ground function, uniforms, noise, sky GLSL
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

// ---- rng / noise (JS side)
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

// ---- the place. Metres. +z is north, +x is west (you come in at the north edge facing south, into the light).
export const EYE = 1.58;
export const BED = -0.16;                    // paddy floor under ankle-deep water (water surface is y = 0)
export const SPAWN = { x: 0.5, z: 37.3 };
export const TREE = { x: 0, z: 0, r: 1.15 };
export const BELL = { x: 3.9, z: 4.0, y: 2.12, h: 1.0 };       // y = height of the mouth above the water
export const WELL = { x: 0.5, z: 6.4, r: 0.74 };
export const BENCH = { x: -33.9, z: 19.6 };
export const STAR = { x: 24, z: -21 };       // the one star that stays put
export const RIM = 42.5;                     // where the bank starts to rise
// field ridges: [x1, z1, x2, z2]
export const RIDGES = [
  [-27, 37.6, 31, 37.2],     // north ridge: you arrive standing on it
  [0, 0, -33, 19],           // the long one, tree to the stone bench
  [0, 0, 3.5, -44],          // south
  [0, 0, 44, 8],             // west
  [-44, -8, 1.4, -17.5],     // across the south-east
  [20, 37.2, 22, 4],         // north-west
];
const WELL_H = BED - 0.06 + 0.92 * (1 - ss(3.5, 8.6, Math.hypot(WELL.x, WELL.z)));
const RL = RIDGES.map(r => Math.hypot(r[2] - r[0], r[3] - r[1]));
// signed offset from ridge i's wobbling centre line, and distance along it
export function ridgeCoord(i, x, z, out) {
  const r = RIDGES[i], L = RL[i], ux = (r[2] - r[0]) / L, uz = (r[3] - r[1]) / L;
  const t = (x - r[0]) * ux + (z - r[1]) * uz, tc = clamp(t, 0, L);
  const wob = (vnoise(tc * 0.11, i * 7.3, 11) - 0.5) * 1.5 * ss(0, 5, tc) * ss(0, 5, L - tc);
  const px = r[0] + ux * tc - uz * wob, pz = r[1] + uz * tc + ux * wob;
  out[0] = Math.hypot(x - px, z - pz); out[1] = tc;
  return out;
}
export function ridgePoint(i, t, side = 0) {
  const r = RIDGES[i], L = RL[i], ux = (r[2] - r[0]) / L, uz = (r[3] - r[1]) / L;
  const wob = (vnoise(t * 0.11, i * 7.3, 11) - 0.5) * 1.5 * ss(0, 5, t) * ss(0, 5, L - t) + side;
  return [r[0] + ux * t - uz * wob, r[1] + uz * t + ux * wob, ux, uz];
}
export const ridgeLen = i => RL[i];
const _rc = [0, 0];
export function rimU(x, z) { return Math.hypot(x, z) + (fbm(x * 0.03 + 5.1, z * 0.03 - 2.7, 2, 8) - 0.5) * 7 - RIM; }
export function groundH(x, z) {
  let h = BED + (vnoise(x * 0.35, z * 0.35, 3) - 0.5) * 0.03;
  const r = Math.hypot(x, z);
  if (r < 47) for (let i = 0; i < RIDGES.length; i++) {
    ridgeCoord(i, x, z, _rc);
    if (_rc[0] > 1.3) continue;
    const top = 0.2 + (vnoise(_rc[1] * 0.5, i * 9.1, 5) - 0.5) * 0.07, w = 0.44 + (vnoise(_rc[1] * 0.3, i * 3.3, 6) - 0.5) * 0.14;
    h = Math.max(h, top - (top - BED + 0.08) * ss(w, w + 0.46, _rc[0]));
  }
  if (r < 9.2) h = Math.max(h, BED - 0.06 + 0.92 * (1 - ss(3.5, 8.6, r)));       // the tree's mound
  const dw = Math.hypot(x - WELL.x, z - WELL.z);
  if (dw < 2.2) h = lerp(WELL_H, h, ss(1.4, 2.2, dw));                             // a level pad built up round the well
  const u = rimU(x, z);
  if (u > 0) {
    let s;
    if (u < 6) s = u * u * 0.03 + u * 0.05;
    else if (u < 42) { const tt = (u - 6) / 9, n = Math.floor(tt), f = tt - n; s = 1.38 + n * 1.0 + ss(0.72, 1, f) * 1.0 + f * 0.1; }
    else s = 5.38 + (u - 42) * 0.1;
    h = Math.max(h, BED + s);
  }
  return h;
}
// what grows where on the banks: 0 rapeseed, 1 young green, 2 bare earth, 3 bamboo/trees (top)
export function fieldKind(x, z) {
  const u = rimU(x, z);
  if (u < 0.9) return 2;
  if (u > 42) return 3;
  const a = Math.atan2(x, z);
  if (u < 6) return h2(Math.floor(a * 5.2), 0, 31) < 0.86 ? 0 : 1;
  const n = Math.floor((u - 6) / 9), k = h2(Math.floor(a * (3.1 + (n % 3))), n, 32);
  return k < 0.6 ? 0 : k < 0.9 ? 1 : 2;
}

// ---- shared uniforms
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const dir = (azDeg, elDeg) => { const a = azDeg * Math.PI / 180, e = elDeg * Math.PI / 180; return V3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
export const SUN_AZ = 11;
export const sunDir = dir;
export const G = {
  uTime: { value: 0 },
  uNoise: { value: null },
  uFlip: { value: 0 },            // 0: noon above, midnight in the water. 1: the other way round
  uUnder: { value: 0 },           // the owner's side of the water
  uSil: { value: 0 },             // 1 while drawing the mirror image (dark shapes only)
  uSkyRot: { value: 0 },          // the night sky turns, slowly
  uMoonPh: { value: 0.2 },
  uSunTop: { value: dir(SUN_AZ, 56) },
  uSunBot: { value: dir(SUN_AZ, 19) },
  uMoonTop: { value: dir(SUN_AZ, 33) },
  uMoonBot: { value: dir(SUN_AZ, -8) },
  uL1: { value: dir(SUN_AZ, 56) }, uL1c: { value: V3(1, 1, 1) },       // light from above
  uL2: { value: V3(0, -1, 0) }, uL2c: { value: V3(0, 0, 0) },          // light from the water
  uAmbT: { value: V3(0.3, 0.4, 0.5) }, uAmbB: { value: V3(0.1, 0.1, 0.1) },
  uFogC: { value: V3(0.7, 0.76, 0.8) }, uFogD: { value: 0.0026 },
  uSilC: { value: V3(0.004, 0.006, 0.012) }, uSilFogC: { value: V3(0.012, 0.02, 0.045) },
  uWind: { value: 1 },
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

// ---- GLSL shared by everything that draws sky (the dome, the water, the well)
export const GLSL_COMMON = /* glsl */`
uniform float uTime, uFlip, uUnder, uSil, uSkyRot, uMoonPh, uFogD;
uniform vec3 uSunTop, uSunBot, uMoonTop, uMoonBot, uL1, uL1c, uL2, uL2c, uAmbT, uAmbB, uFogC, uSilC, uSilFogC;
uniform sampler2D uNoise;
float fogF(float d){ float x = d * uFogD; return 1. - exp(-x * x); }
`;
export const GLSL_SKY = /* glsl */`
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 starField(vec3 d, float S, float gate){
  vec3 p = d * S, c = floor(p);
  float h = h31(c);
  vec3 o = c + .5 + (vec3(h31(c + 7.1), h31(c + 13.7), h31(c + 29.3)) - .5) * .5;
  float fw = length(fwidth(p));
  float r = max(.12, fw * 1.15), k = .12 / r;
  float m = smoothstep(r, 0., length(p - o));
  float mag = pow(h, 6.) * 2.4 + .16;
  float on = step(1. - gate, fract(h * 7.31) * .999);
  vec3 tint = mix(vec3(.74, .85, 1.), vec3(1., .80, .56), step(.88, fract(h * 13.7)));
  return tint * (m * m * k * k * mag * on);
}
vec3 moonDisc(vec3 d, vec3 md, float ph){
  const float R = .034;
  vec3 r = normalize(cross(md, vec3(0., 1., 0.))), u = cross(r, md);
  vec2 p = vec2(dot(d, r), dot(d, u)) / R; float l2 = dot(p, p);
  vec3 c = vec3(.55, .68, 1.) * exp(-sqrt(l2) * .5) * .05 * (.35 + .65 * ph);
  if (l2 < 1. && dot(d, md) > 0.) {
    vec3 n = vec3(p, sqrt(1. - l2));
    float a = (1. - ph) * 3.1416;
    vec3 L = normalize(vec3(sin(a) * .93, sin(a) * .36, cos(a)));
    float lit = smoothstep(-.03, .12, dot(n, L));
    float mar = texture2D(uNoise, p * .19 + .41).r;
    vec3 s = vec3(1., .95, .84) * (1.25 - .45 * smoothstep(.42, .68, mar));
    c = mix(c, s * (lit * 2.6 + .09) * vec3(1., 1., 1.) + vec3(.02, .03, .05), smoothstep(1., .9, l2));
  }
  return c;
}
vec3 nightSky(vec3 d, float gate){
  float cr = cos(uSkyRot), sr = sin(uSkyRot);
  vec3 q = vec3(d.x * cr - d.z * sr, d.y, d.x * sr + d.z * cr);
  float up = clamp(d.y, 0., 1.);
  vec3 col = mix(vec3(.016, .030, .070), vec3(.0035, .007, .021), pow(up, .5));
  const vec3 m = vec3(.9682, .2130, .1316);                 // the milky way lies across this axis: it comes up out of the south and over your head
  float b = dot(q, m);
  vec3 t1 = normalize(cross(m, vec3(0., 1., 0.))), t2 = cross(m, t1);
  float a = atan(dot(q, t1), dot(q, t2)) / 6.2832;
  float n1 = texture2D(uNoise, vec2(a * 3., b * .9 + .3)).r, n2 = texture2D(uNoise, vec2(a * 9., b * 2.6)).g;
  float mw = exp(-b * b * 13.) * (.3 + 1.5 * n1 * n1) * (.55 + .9 * n2);
  float lane = smoothstep(.38, .7, texture2D(uNoise, vec2(a * 5. + .37, b * 1.7 + .52)).r) * exp(-b * b * 55.);
  mw *= 1. - .8 * lane;
  col += (vec3(.050, .062, .105) * mw + vec3(.060, .042, .024) * mw * mw) * gate;
  vec3 st = starField(q, 34., gate) * 3.4 + starField(q.zxy + 3.7, 78., gate) * (1.1 + mw * 2.2);
  col += st * smoothstep(-.01, .10, d.y);
  return col;
}
vec3 daySky(vec3 d, vec3 sd, float gk){
  float up = clamp(d.y, 0., 1.);
  vec3 col = mix(vec3(.70, .84, 1.02), vec3(.06, .27, .90), pow(up, .55));
  float mu = max(dot(d, sd), 0.);
  col += vec3(1., .92, .76) * (pow(mu, 5.) * .34 * gk + pow(mu, 36.) * .7 * gk + pow(mu, 420.) * 4.);
  col += vec3(1., .96, .88) * smoothstep(.99962, .9998, mu) * 40.;
  vec2 uv = d.xz / (d.y + .2) * .10 + uTime * vec2(.0011, .0004);
  float c = texture2D(uNoise, uv).r * .62 + texture2D(uNoise, uv * 2.9 + .3).g * .38;
  float cl = smoothstep(.60, .84, c) * smoothstep(.015, .2, d.y);
  col = mix(col, vec3(1., .985, .95) * (1.4 + .6 * pow(mu, 3.) * gk), cl * .85);
  return col;
}
// what is overhead
vec3 skyTop(vec3 d){
  vec3 c = vec3(0.);
  if (uFlip < .999) c += daySky(d, uSunTop, 1.) * pow(1. - uFlip, 1.7);
  if (uFlip > .001) c += nightSky(d, smoothstep(.2, 1., uFlip)) * smoothstep(.1, .9, uFlip) + moonDisc(d, uMoonTop, uMoonPh) * smoothstep(.5, 1., uFlip);
  return c;
}
// what the water shows
vec3 skyBot(vec3 d){
  vec3 c = vec3(0.);
  if (uFlip < .999) c += (nightSky(d, 1.) + moonDisc(d, uMoonBot, uMoonPh)) * pow(1. - uFlip, 1.7);
  if (uFlip > .001) c += daySky(normalize(vec3(d.x, d.y + .22, d.z)), uSunBot, .3) * vec3(.62, .76, .96) * smoothstep(.1, .9, uFlip);
  return c;
}
float caustic(vec2 p){
  vec2 w = (texture2D(uNoise, p * .006 + uTime * .003).rg - .5) * .12;
  float a = texture2D(uNoise, p * .014 + w + uTime * vec2(.004, .002)).a, b = texture2D(uNoise, p * .021 - w - uTime * vec2(.003, .005) + .31).a;
  float c = (1. - a) * (1. - b), big = texture2D(uNoise, p * .0045 + uTime * .002).r;
  return c * c * 2.0 * (.3 + 1.4 * big * big);
}
`;
// every material ends with this: in the mirror pass, only a dark shape above the water line
export const GLSL_SIL = /* glsl */`
if (uSil > .5) { if (vWorld.y < 0.) discard; float sd = distance(vWorld, cameraPosition); float sf = 1. - exp(-sd * sd * .00009); gl_FragColor = vec4(sqrt(mix(uSilC * SILK, uSilFogC, sf)), 1.); }
`;
export const commonUniforms = extra => Object.assign({}, G, extra);

// patch a built-in material: world position varying, optional albedo noise, the mirror-pass override
export function patch(mat, opt = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSil: G.uSil, uSilC: G.uSilC, uSilFogC: G.uSilFogC, uNoiseT: G.uNoise, uFlip: G.uFlip }, opt.uniforms || {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\n' + (opt.vpars || ''))
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.)).xyz;\n#ifdef USE_INSTANCING\nvWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;\n#endif\n' + (opt.vmain || ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nuniform float uSil, uFlip; uniform vec3 uSilC, uSilFogC; uniform sampler2D uNoiseT;\n#define SILK ${(opt.silk || 1).toFixed(2)}\n` + (opt.fpars || ''))
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + (opt.albedo || ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (opt.bump ? `{ vec3 bp = vWorld * ${(opt.bumpScale || 1).toFixed(2)}; float b0 = texture2D(uNoiseT, bp.xz + bp.y * vec2(.37, .61)).g + texture2D(uNoiseT, bp.xy * 2.7 + bp.z * 1.3).b * .5;\n vec3 dpx = dFdx(vWorld), dpy = dFdy(vWorld); float bx = dFdx(b0), by = dFdy(b0); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);\n normal = normalize(abs(det) * normal - ${opt.bump.toFixed(3)} * sign(det) * (bx * r1 + by * r2)); }\n` : ''))
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + (opt.fend || '') + GLSL_SIL);
  };
  mat.customProgramCacheKey = () => 'p1247' + (opt.key || '');
  return mat;
}
