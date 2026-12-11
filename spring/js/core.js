// Innerscape 005 · 先绿的那一块 · shared core: query, layout, ground function, uniforms, GLSL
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

// ---- the place. Metres. The pool is the origin; +z is downhill (south, toward where the poster is taken from), -z climbs the mountain.
export const EYE = 1.56;
export const POOL = { x: 0, z: 0, r: 2.05, y: -0.06, deep: 0.62 };
export const GREEN_R = 28;
export const CABIN = { x: -14.5, z: 16.5, yaw: Math.atan2(14.5, -16.5) };      // the door looks at the pool
export const YARD = { x: -6, z: 7, r: 27 };
export const CRAG = { x: 2, z: -35, h: 6.6 };
export const RAMP = { x: 2, z0: -20.6, z1: -31.8, w: 1.0 };
export const CAIRN = { x: -38, z: -40, h: 10.2 };
export const OLDTREE = { x: 45, z: -21 };
export const MEET = { x: 24, z: 40 };                       // where the warm trickle meets the cold creek
export const BLOSSOM = { x: 3.6, z: -3.1 };
export const STREAM = [[1.5, 1.5], [3.6, 4.6], [8.5, 9.5], [12.5, 17.5], [18.5, 26.5], [22.5, 35], [24, 40], [26, 52], [20, 70], [28, 96], [18, 132], [34, 172], [26, 222], [44, 282], [40, 345]];
export const CREEK = [[74, -6], [56, 10], [40, 24], [30, 34], [24, 40]];
export const PATH = [[-19.5, 14.5], [-26, 10.5], [-32.5, 4.5], [-38.5, -8], [-41.5, -22], [-40, -32], [-38, -39]];
export const GATE_S = Math.PI * 0.5, GATE_N = -1.2723, GAP_W = 2.9;      // angles round the yard (atan2(z, x) from YARD centre)
export const wallPt = a => [YARD.x + Math.cos(a) * YARD.r * (1 + 0.06 * Math.sin(a * 3 + 1)), YARD.z + Math.sin(a) * YARD.r * (1 + 0.06 * Math.sin(a * 3 + 1))];
export const yardAng = (x, z) => Math.atan2(z - YARD.z, x - YARD.x);
export const yardR = a => YARD.r * (1 + 0.06 * Math.sin(a * 3 + 1));
const angOf = p => Math.atan2(p[1] - YARD.z, p[0] - YARD.x);
export const GAP_E = angOf([16.4, 23.4]);                                      // the stream goes out under the wall here
export const OPENINGS = [[GATE_S, 1.1], [GATE_N, 0.75], [GAP_E, 1.5], [angOf([-32.5, 4.5]), 1.3]];      // [angle, half-width in metres]
export const OLDWALL = (() => { const a = angOf([-32.5, 4.5]) - 0.24; return { a, x: wallPt(a)[0], z: wallPt(a)[1] }; })();

export function polyDist(P, x, z, out) {      // distance to a polyline, and how far along (0..1 of its segments)
  let best = 1e9, bt = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const ax = P[i][0], az = P[i][1], bx = P[i + 1][0] - ax, bz = P[i + 1][1] - az;
    const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1), d = Math.hypot(x - ax - bx * t, z - az - bz * t);
    if (d < best) { best = d; bt = (i + t) / (P.length - 1); }
  }
  if (out) out[0] = bt;
  return best;
}
export const edgeR = (x, z) => { const a = Math.atan2(z, x); return 66 + 5 * Math.sin(a * 3 + 0.7) + 3 * Math.sin(a * 7 + 2); };
export const gully = (x, z) => 1 - Math.abs(2 * vnoise(x * 0.0095 + vnoise(z * 0.004, x * 0.004, 21) * 2.2, z * 0.0022, 22) - 1);
const RID = [[25, 0], [200, 80], [340, 44], [570, 195], [730, 135], [1010, 350], [1500, 230]];
export function groundH(x, z) {
  const r = Math.hypot(x, z), s = -z + x * x * 0.004;
  const bank = 10 * ss(24, 52, s);
  const shelf = -z * 0.022 + (fbm(x * 0.045 + 9, z * 0.045, 3) - 0.5) * 1.4;
  let h = shelf;
  const w = 1 - ss(46, 118, r);
  if (w < 1) {
    const u = -z, wf = ss(70, 420, r);
    let M;
    if (u <= 25) { M = -240 * ss(25, 430, z); if (z > 430) M += 300 * ss(430, 700, z) + 0.15 * Math.max(0, z - 700); }
    else {
      const uw = u + (fbm(x * 0.0026 + 1.7, z * 0.0011, 3, 61) - 0.5) * 240 * ss(60, 320, u);
      let i = 0; while (i < RID.length - 2 && uw > RID[i + 1][0]) i++;
      const ha = RID[i][1] * (i ? 0.62 + 0.5 * vnoise(x * 0.0017, i * 9.3, 60) + 0.26 * vnoise(x * 0.0061, i * 5.1, 63) : 1), hb = RID[i + 1][1] * (0.62 + 0.5 * vnoise(x * 0.0017, (i + 1) * 9.3, 60) + 0.26 * vnoise(x * 0.0061, (i + 1) * 5.1, 63));
      M = lerp(ha, hb, ss(RID[i][0], RID[i + 1][0], uw));
    }
    M += (fbm(x * 0.0021 + 3, z * 0.0021 + 7, 3) - 0.5) * 110 * wf + (fbm(x * 0.012, z * 0.012, 4, 5) - 0.5) * 26 * ss(60, 200, r);
    const g = gully(x, z);
    M -= g * g * 34 * wf;
    h = lerp(M, shelf, w);
  }
  h += bank;
  if (r < 100) {
    if (r < 7.5) { h = lerp(h, 0.02, 1 - ss(3.6, 7.5, r)); if (r < POOL.r + 0.4) h -= (POOL.deep + 0.06) * (1 - ss(POOL.r - 1.0, POOL.r + 0.25, r)); }
    const hb = h;
    let d = Math.hypot(x - CRAG.x, z - CRAG.z);
    if (d < 6) h = lerp(h, CRAG.h + (vnoise(x * 1.3, z * 1.3, 4) - 0.5) * 0.25, 1 - ss(2.7, 5.0, d));
    if (z < RAMP.z0 + 0.4 && z > RAMP.z1 - 0.2 && Math.abs(x - RAMP.x) < RAMP.w + 0.5) {
      const t = clamp((RAMP.z0 - z) / (RAMP.z0 - RAMP.z1), 0, 1);
      h = lerp(h, lerp(hb, CRAG.h, t), 1 - ss(RAMP.w, RAMP.w + 0.45, Math.abs(x - RAMP.x)));
    }
    d = Math.hypot(x - CAIRN.x, z - CAIRN.z);
    if (d < 9) h = lerp(h, CAIRN.h, 1 - ss(3, 9, d));
    if (x > 14 && z > -14) { d = polyDist(CREEK, x, z); if (d < 2.4) h -= 0.42 * (1 - ss(0.5, 2.4, d)); }
    if (x > 0 && z > 0 && r > 3 && z < 64) { d = polyDist(STREAM, x, z); if (d < 0.9) h -= 0.13 * (1 - ss(0.12, 0.9, d)); }
  }
  return h;
}

// ---- shared uniforms
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const AW = { cx: 0, cz: 150, size: 720 }, DYN = { size: 176, n: 256 };
export const G = {
  uTime: { value: 0 }, uNoise: { value: null }, uAwake: { value: null }, uDyn: { value: null },
  uSun: { value: V3(-0.2, 0.96, -0.16).normalize() }, uKey: { value: V3(-0.62, 0.5, -0.6).normalize() }, uSunC: { value: V3(1, 1, 1) },
  uSkyC: { value: V3(0.5, 0.55, 0.6) }, uGndC: { value: V3(0.1, 0.1, 0.1) },
  uFogC: { value: V3(0.7, 0.74, 0.76) }, uFog: { value: new THREE.Vector4(0.0012, 60, -40, 0.00035) },      // height-fog density, falloff height, base y, flat haze
  uVeil: { value: 0 }, uBand: { value: V3(0.5, -85, 150) },                                                 // strata: strength, low band y, high band y
  uBeam: { value: new THREE.Vector4(-0.21, -0.17, 4.6, 1) },                                              // tilt x,z per metre of height; radius at the ground; intensity
  uBeamC: { value: V3(1, 0.86, 0.6) },
  uGreenR: { value: GREEN_R }, uPulse: { value: 0 }, uFlow: { value: 0 }, uWake: { value: 0 }, uWet: { value: 0 }, uWind: { value: 1 },
  uLeafC: { value: V3(0.36, 0.5, 0.12) },
};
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
      const p = pts[((cj + dj + C) % C) * C + (ci + di + C) % C];
      let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy);
      const d = Math.hypot(dx, dy); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    data[o + 3] = Math.min(255, (f2 - f1) / (N / C) * 1.6 * 255);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
G.uNoise.value = makeNoiseTexture();

// where the mountain wakes when the water is let go: R = how far down the stream (0..1), G = how strongly
export const streamLen = (() => { let L = 0; for (let i = 0; i < STREAM.length - 1; i++) L += Math.hypot(STREAM[i + 1][0] - STREAM[i][0], STREAM[i + 1][1] - STREAM[i][1]); return L; })();
function makeAwake() {
  const N = 512, data = new Uint8Array(N * N * 4), o = [0];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = AW.cx + (i / N - 0.5) * AW.size, z = AW.cz + (j / N - 0.5) * AW.size, k = (j * N + i) * 4;
    const d = polyDist(STREAM, x, z, o), t = o[0];
    const wid = (5 + 15 * ss(0.05, 0.5, t)) * (0.4 + 1.2 * vnoise(x * 0.03, z * 0.03, 41));
    data[k] = t * 255; data[k + 1] = (1 - ss(wid * 0.2, wid, d)) * 255; data[k + 2] = (1 - ss(0.4, 2.2 + t * 3, d)) * 255; data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
G.uAwake.value = makeAwake();
// the yard's own memory: R = worn path, G = extra green (where she touched, where friends walked), B = shade under things, A = water on the ground
export const dyn = (() => {
  const n = DYN.n, data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) data[i * 4 + 2] = 255;
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const splat = (ch, x, z, rad, v, mode = 0) => {      // mode 0: max, 1: add, 2: min (darken)
    const cx = (x / DYN.size + 0.5) * n, cz = (z / DYN.size + 0.5) * n, pr = rad / DYN.size * n, R = Math.ceil(pr);
    for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(n - 1, Math.ceil(cz + R)); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(n - 1, Math.ceil(cx + R)); i++) {
      const d = Math.hypot(i - cx, j - cz) / pr; if (d >= 1) continue;
      const k = (j * n + i) * 4 + ch, a = (1 - d * d) * (1 - d * d) * v * 255;
      data[k] = mode === 0 ? Math.max(data[k], a) : mode === 1 ? Math.min(255, data[k] + a) : Math.min(data[k], 255 - a);
    }
    tex.needsUpdate = true;
  };
  const read = (ch, x, z) => { const i = Math.round((x / DYN.size + 0.5) * n), j = Math.round((z / DYN.size + 0.5) * n); return i < 0 || j < 0 || i >= n || j >= n ? 0 : data[(j * n + i) * 4 + ch] / 255; };
  return { tex, data, splat, read };
})();
G.uDyn.value = dyn.tex;

export const GL = /* glsl */`
uniform float uTime, uVeil, uGreenR, uPulse, uFlow, uWake, uWet, uWind;
uniform vec3 uKey, uSun, uSunC, uSkyC, uGndC, uFogC, uBand, uBeamC, uLeafC;
uniform vec4 uFog, uBeam;
uniform sampler2D uNoise, uAwake, uDyn;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec4 dynAt(vec2 p){ vec2 uv = p / ${DYN.size.toFixed(1)} + .5; vec2 e = step(vec2(0.), uv) * step(uv, vec2(1.)); return mix(vec4(0., 0., 1., 0.), texture2D(uDyn, uv), e.x * e.y); }
vec4 awakeAt(vec2 p){ vec2 uv = (p - vec2(${AW.cx.toFixed(1)}, ${AW.cz.toFixed(1)})) / ${AW.size.toFixed(1)} + .5; vec2 e = step(vec2(0.), uv) * step(uv, vec2(1.)); return texture2D(uAwake, uv) * e.x * e.y; }
float greenAt(vec2 p){
  float n = texture2D(uNoise, p * .011 + .3).r, n2 = texture2D(uNoise, p * .05).g, r = length(p);
  float R = uGreenR * (.74 + .5 * n) + (n2 - .5) * 5.;
  float g = 1. - smoothstep(R - 6., R + 3., r);
  vec4 a = awakeAt(p);
  g = max(g, a.g * (.25 + 1.1 * n) * (.6 + .6 * n2) * smoothstep(a.r - .012, a.r + .012, uFlow) * step(.002, uFlow));
  return clamp(max(g, dynAt(p).g), 0., 1.);
}
float beamAt(vec3 p){ vec2 c = p.xz - uBeam.xy * p.y; float R = uBeam.z + max(p.y, 0.) * .02; return (1. - smoothstep(R * .62, R * 1.12, length(c))) * uBeam.w; }
vec3 light(vec3 alb, vec3 n, vec3 wp, float ao, float sunK){
  float hemi = n.y * .5 + .5;
  vec3 l = mix(uGndC, uSkyC, hemi) * ao;
  l += uSunC * (max(dot(n, uSun), 0.) * .75 + .25) * sunK * ao;
  l += (uSunC + uSkyC) * max(dot(n, uKey), 0.) * .55 * ao;
  l += uBeamC * beamAt(wp) * (max(dot(n, normalize(vec3(uBeam.x, 1., uBeam.y))), 0.) * .8 + .2) * .5;
  float cl = texture2D(uNoise, wp.xz * .0006 + vec2(.27, .1)).r;
  l *= mix(1., mix(.36, 1.12, smoothstep(.3, .62, cl)), smoothstep(90., 300., length(wp.xz))) * (1. - .6 * smoothstep(500., 700., wp.z));
  return alb * l;
}
vec3 fog(vec3 col, vec3 wp){
  vec3 v = wp - cameraPosition; float d = length(v);
  float k = v.y / uFog.y, a = uFog.x * exp(-(cameraPosition.y - uFog.z) / uFog.y);
  float integ = abs(k) < .001 ? d : d * (1. - exp(-k)) / k;
  float od = a * integ + d * (uFog.w + uVeil);
  float far = 1. - exp(-d * .0032);
  float nz = texture2D(uNoise, wp.xz * .0011 + uTime * .0006).r;
  float b1 = (wp.y - uBand.y) / 26., b2 = (wp.y - uBand.z) / 18.;
  od += uBand.x * far * (exp(-b1 * b1) * (.5 + 1.6 * nz) + exp(-b2 * b2) * (.25 + 1.5 * (1. - nz)) * .7);
  float f = 1. - exp(-od);
  vec3 fc = uFogC + uSunC * pow(max(dot(normalize(v), uSun), 0.), 6.) * .22;
  return mix(col, fc, f);
}
`;
export const mat = (o) => { const { u, vs, fs, ...rest } = o; return new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, G, u || {}), vertexShader: vs.replace('//GL', GL), fragmentShader: fs.replace('//GL', GL) }, rest)); };
