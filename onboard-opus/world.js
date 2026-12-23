// where every point of light stands, for each state of the world. One cloud of points; bake() only moves and recolours it.
// eye level is y = EYE, the ground is around y = 0, depth runs to -z.
export const EYE = 8, EGG_Z = 30, EGG_R = 7.3;   // the ball: EGG_R across, seen from EGG_Z away
const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// ---- noise
const PM = new Uint8Array(512), GR = new Float32Array(256);
{ let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PM[i] = p[i & 255]; for (let i = 0; i < 256; i++) GR[i] = r() * 2 - 1; }
export function n2(x, y) { const X = Math.floor(x), Y = Math.floor(y), a = X & 255, b = Y & 255; let u = x - X, v = y - Y; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); const A = PM[a] + b, B = PM[a + 1] + b; const p = GR[PM[A]], q = GR[PM[B]], r = GR[PM[A + 1]], s = GR[PM[B + 1]]; return p + (q - p) * u + (r + (s - r) * u - p - (q - p) * u) * v; }
export function fbm(x, y, o) { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * n2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; }
function n3(x, y, z) { return (n2(x + z * 1.7, y - z * 1.3) + n2(y * 1.1 + 31, z * 1.1 + x * .7) + n2(z + 71, x * 1.2 - y * .8)) * .6; }
// ---- fixed randoms per point: the k-th random of point i is always the same, so any prefix of the cloud is a thinned copy of all of it
export const h1 = (i, k) => { let h = Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(k + 11, 0x85EBCA77); h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B); h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35); h = Math.imul(h ^ (h >>> 16), 0x27D4EB2F); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const gauss = (i, k) => (h1(i, k) + h1(i, k + 1) + h1(i, k + 2) - 1.5) * 1.1;
// ---- which part each point plays
export const G = { ground: 0, sky: 1, land: 2, river: 3, sun: 4, dust: 5 };
const ROLE = (() => { const a = []; const put = (g, n) => { for (let i = 0; i < n; i++) a.push(g); }; put(0, 29); put(1, 17); put(2, 8); put(3, 5); put(4, 3); put(5, 2); const o = []; for (let i = 0; i < 64; i++) o[(i * 37) % 64] = a[i]; return o; })();
export const role = i => ROLE[(i + (i >> 6) * 11) & 63];

const GOLD = [1, .74, .36], PALE = [1, .9, .66], DEEP = [.86, .46, .16];
let ox, oy, oz, os, cr, cg, cb, ca;           // one point being written
const put = (x, y, z, s, c, k, a) => { ox = x; oy = y; oz = z; os = s; cr = c[0] * k; cg = c[1] * k; cb = c[2] * k; ca = a; };

// ---- the ball: thread wound round and round, shell inside shell. Four are seen from outside; three more, deep in, only on the way through
function egg(i, g) {
  const u = h1(i, 1), v = h1(i, 2), w = h1(i, 3);
  let R = 1, bands = 120, br = 1;
  if (g === 2 || g === 3) { R = .66; bands = 60; br = .9; } else if (g === 4) { R = .34; bands = 34; br = 1.3; } else if (g === 0 && w < .2) { R = .82; bands = 84; br = .55; } else if (g === 5) { R = 1.25 + 2.2 * w * w; bands = 30; br = .3; }
  if (i % 13 === 5) { const k = (i / 13 | 0) % 3; R = [.17, .085, .043][k]; bands = 36; br = 1.1; g = 6; }
  let s = 2 * u - 1; if (g === 0) s = -Math.abs(s); if (g === 1) s = Math.abs(s);
  const lon = v * TAU;
  let lat = Math.asin(s);
  // snapped to threads, and the threads wander together, so they never tangle
  const id = Math.round(lat / Math.PI * bands), on = h1(i, 4) < .9 && g !== 5;
  if (on) lat = id * Math.PI / bands + gauss(i, 5) * .0022 / R;
  const cx = Math.cos(lon), sx = Math.sin(lon), cl = Math.cos(lat);
  const wob = n3(cx * .75 + 3, sx * .75 + R * 5, lat * .8), wo2 = n3(cx * 1.7 + 9, sx * 1.7, lat * 1.5 + R * 3);
  const l2 = clamp(lat + (wob * .56 + wo2 * .10) * cl, -1.565, 1.565);
  const r = EGG_R * R * (1 + .02 * wo2 + (on ? 0 : gauss(i, 8) * .02));
  // some threads are bright, most are faint; each breaks and joins along its length
  const tone = Math.pow(h1(id + 900, 7 + g % 2), 2.6), run = ss(-.3, .55, n2(id * 7.3 + R * 40, lon * 1.1) + .25 * n2(id * 3.1, lon * 5));
  const th = on ? (.16 + .84 * tone) * (.25 + .75 * run) : .14;
  const hot = h1(i, 9) > .992 ? 2.4 : 1;
  const c = th > .55 ? PALE : w > .45 ? GOLD : DEEP;
  put(Math.cos(l2) * cx * r, Math.sin(l2) * r, Math.cos(l2) * sx * r, (g === 5 ? .02 : g === 6 ? .03 * R : .024) * (.8 + .5 * h1(i, 10)) * (hot > 1 ? 2 : 1), c, 1, br * th * 1.05 * hot);
}
export function bakeEgg(N, P, C, from = 0, to = N) {
  for (let i = from; i < to; i++) { egg(i, role(i)); wr(i, P, C); }
}
function wr(i, P, C) {
  const p = i * 4; P[p] = ox; P[p + 1] = oy; P[p + 2] = oz; P[p + 3] = os;
  C[p] = clamp(cr) * 255; C[p + 1] = clamp(cg) * 255; C[p + 2] = clamp(cb) * 255; C[p + 3] = clamp(ca * .5) * 255;
}

// ================================================================ the world
const mul = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// light by the hour: dawn, midday, dusk, night, not given
const LIGHT = [
  { zen: [.04, .19, .30], hor: [.98, .56, .38], sun: [1, .72, .46], x: -.10, y: .055, r: .030 },
  { zen: [.03, .30, .62], hor: [.46, .82, .94], sun: [1, .95, .80], x: .035, y: .205, r: .022 },
  { zen: [.02, .13, .22], hor: [1, .44, .13], sun: [1, .60, .24], x: .095, y: .046, r: .034 },
  { zen: [.006, .026, .066], hor: [.06, .20, .31], sun: [.80, .92, 1], x: .075, y: .200, r: .026 },
  { zen: [.03, .13, .19], hor: [.90, .60, .28], sun: [1, .82, .50], x: -.03, y: .100, r: .030 },
];
const SEAS = [{ z: [1, 1.06, .95], h: [.96, 1.03, .92] }, { z: [.8, 1.1, 1.08], h: [.95, 1.06, 1.02] }, { z: [1.15, .92, .82], h: [1.1, .92, .76] }, { z: [1.05, 1.1, 1.2], h: [.90, 1.02, 1.04] }];
const COVER = { // what the land wears: [points, body] by season
  forest: [[[.62, 1, .42], [.05, .13, .06]], [[.22, .86, .46], [.015, .10, .05]], [[1, .50, .14], [.075, .045, .03]], [[.78, .92, 1], [.07, .11, .14]]],
  sea: [[[.36, .92, .80], [.02, .12, .12]], [[.16, .82, .92], [.01, .11, .16]], [[.30, .74, .74], [.02, .10, .12]], [[.62, .86, 1], [.03, .08, .13]]],
  mountain: [[[.62, .86, .62], [.06, .10, .08]], [[.42, .80, .66], [.04, .09, .08]], [[1, .62, .30], [.085, .06, .05]], [[.80, .92, 1], [.10, .14, .18]]],
  plain: [[[.66, 1, .38], [.08, .14, .04]], [[.36, .92, .38], [.03, .12, .04]], [[1, .74, .28], [.10, .065, .03]], [[.86, .94, 1], [.13, .16, .19]]],
};
const DRIFT = [[.55, -.38, .1], [.18, .22, .05], [.75, -.85, .1], [.35, -1.5, .1]];
const NAT = { // the light, five tempers: how high, how large, ring or disc
  grow: { dy: -.030, r: 1.15, beam: 0 }, warm: { dy: 0, r: 2.3, beam: 0 }, steady: { dy: .02, r: 1.25, beam: 0 }, sharp: { dy: .03, r: .5, beam: 0 }, deep: { dy: .02, r: 2.0, beam: 1 },
};
export function palette(st) {
  const L = LIGHT[st.day.part], S = SEAS[st.day.season], sky = st.a.sky, land = st.a.land || 'plain', cov = COVER[land][st.day.season], night = st.day.part === 3;
  let zen = mul(L.zen, S.z), hor = mul(L.hor, S.h);
  if (st.step >= 2) {
    if (sky === 'rain') { zen = mul(zen, [.55, .7, .75]); hor = mul(hor, [.95, .98, 1]); }
    if (sky === 'mist') { const g = (hor[0] + hor[1] + hor[2]) / 3; hor = lerp3(hor, [g * .97, g * 1.03, g], .25); zen = lerp3(zen, hor, .22); }
    if (sky === 'cloud') zen = mul(zen, [.95, .95, .95]);
  }
  const n = NAT[st.a.nature] || NAT.steady, on = st.step >= 3 ? 1 : 0;
  const snow = st.day.season === 3 ? [.8, .92, 1] : land === 'mountain' && st.day.season !== 1 ? [.75, .82, .86] : [0, 0, 0];
  return {
    cZen: zen, cHor: hor, cSun: L.sun, uSun: [L.x + ((st.day.key || 0) - 2) * .008, Math.max(.012, L.y + n.dy), L.r * n.r, on], uBeam: on * n.beam, land: cov[0], uLitK: land === 'forest' ? .45 : 1.1, cGround: cov[1].map(v => v * [1.15, 1.45, 1, .5, 1.2][st.day.part]), cSnow: snow.map(v => v * (night ? .5 : 1)),
    uFog: st.step >= 2 ? { clear: .0023, rain: .0028, mist: .0085, cloud: .0026 }[sky] * (land === 'sea' ? .65 : 1) : .0036, uSea: land === 'sea' && st.step >= 1 ? 1 : 0, uWind: land === 'plain' && st.step >= 1 ? 1 : 0, uDrift: DRIFT[st.day.season],
    cLine: lerp3([1, .78, .42], L.sun, .7), night,
    cam: st.step < 1 ? [0, EYE, 0] : st.step >= 5 ? { high: [0, 25, 0], far: [0, 7, 0], deep: [0, 5, -10], root: [0, 6.5, 0], none: [0, 8, 0] }[st.a.way] : [0, { forest: 8, sea: 7, mountain: 10, plain: 5.2 }[land], 0],
    shift: st.step >= 5 ? { high: .17, far: .02, deep: -.10, root: -.08, none: 0 }[st.a.way] : st.step >= 1 ? { forest: .0, sea: .04, mountain: -.08, plain: -.06 }[land] : 0,
  };
}

// ---- the river: x at distance d, for each strand
const RIV = { // c: the course, w: half its breadth, n: threads, b: how much they braid, p: how many separate streams
  say: { w: 3.2, n: 34, b: .8, p: 1, c: d => 1.6 * Math.sin(d * .016 + .4) }, write: { w: 1.0, n: 11, b: 1.5, p: 1, c: d => 7.5 * Math.sin(Math.log(d) * 4.4 + .6) * Math.min(1, d / 34) },
  move: { w: 3.6, n: 24, b: 2.6, p: 1, c: d => 2.4 * Math.sin(Math.log(d) * 3 + 1) }, make: { w: 1.3, n: 16, b: .7, p: 1, c: d => { const t = Math.log(d) * 2.1, f = t - Math.floor(t), k = Math.floor(t) % 2 ? 1 - 2 * f : 2 * f - 1; return (d * .075 + 1.6) * Math.sign(k) * Math.pow(Math.abs(k), .8); } },
  draw: { w: 2.0, n: 26, b: .8, p: 1, c: d => (d * .28 + 2) * Math.cos(Math.min(3.0, Math.log(d / 8) * .95)) * .6 }, sing: { w: 4.6, n: 5, b: 0, p: 5, c: d => 2.4 * Math.sin(Math.log(d) * 7) },
};
const course = (st, d) => { const c = RIV[st.a.outlet].c(d); return st.step >= 5 && st.a.way === 'deep' ? c * (1 - ss(40, 74, d)) : c; };
function thread(st, k, d) { const r = RIV[st.a.outlet], c = course(st, d); if (r.p > 1) return c + (k - 2) * (1.25 + d * .012); const o = ((k + .5) / r.n * 2 - 1); return c + r.w * (Math.sign(o) * Math.pow(Math.abs(o), 1.5) + r.b * .55 * n2(d * .05 + k * .37, k * 1.9)) * (1 + .9 * n2(Math.log(d) * 3.3, 40)); }
const RMAX = st => st.step >= 5 && st.a.way === 'high' ? 118 : 400;
function riverAt(st, x, d) { if (st.step < 4 || d > RMAX(st)) return 0; const r = RIV[st.a.outlet]; return 1 - ss(r.w * .8, r.w * 1.5, Math.abs(x - course(st, d))); }
const ridge = (x, y) => 1 - Math.abs(n2(x, y)) * 1.7;
const D0 = 7, D1 = 430, LD = Math.log(D1 / D0);
const dist = v => D0 * Math.exp(v * LD), vOf = d => Math.log(d / D0) / LD;
const PEAKS = [ // where it stands (x/d), how high (h/d), how far, how wide it sits
  [-.20, .33, 210, 1.05], [.27, .40, 170, .95], [.125, .185, 290, 1.1], [-.105, .165, 330, 1.0], [.035, .085, 410, 1.6], [-.40, .40, 150, .9], [.50, .30, 240, 1.0], [-.62, .34, 230, 1.0], [.78, .42, 180, .9], [-.90, .36, 190, .95], [1.05, .3, 220, 1],
  [-.42, .16, 62, 1.5], [.46, .13, 58, 1.6],
];
export const STONES = [...Array(8).keys()].map(k => ({ d: 26 * Math.pow(1.42, k), k }));
const SL = L => L === 'mountain' ? 1 : .66;      // the summit stands alone in a plain or a sea: it is slimmer there
function height(st, x, d) {
  const L = st.step >= 1 ? st.a.land : null, w = st.step >= 5 ? st.a.way : null; let h;
  const ax = Math.abs(x);
  if (!L) h = fbm(x * .03, d * .03, 2) * .8;
  else if (L === 'sea') { h = 0; const q = Math.hypot((x - .19 * 170) / 13, (d - 175) / 20), q2 = Math.hypot((x - .115 * 150) / 4.2, (d - 150) / 6); h += 30 * Math.pow(clamp(1 - q), .8) * (.62 + .5 * ridge(x * .07, d * .06)) + 13 * Math.pow(clamp(1 - q2), .6) * (.8 + .3 * ridge(x * .2, d * .2)); if (h > .01) h -= .6; }
  else if (L === 'plain') h = fbm(x * .012, d * .012, 3) * 3.2 * ss(30, 160, d) + 9 * ss(.05, .5, fbm(x * .006 + 4, d * .006 + 8, 2)) * ss(200, 330, d);
  else if (L === 'forest') { const c = ss(4 + d * .02, 24 + d * .20, ax); h = c * (4 + d * .055) * (.55 + .9 * (fbm(x * .02 + 3, d * .02, 3) + .45)) + 26 * ss(200, 390, d) * ss(.0, .8, ridge(x * .008, d * .004)) * (.4 + .6 * c); }
  else { // mountains: named peaks, sharp ones, standing one behind another, and a gap that leaves the light a way through
    h = 0; const wx = x + 9 * n2(x * .02 + 3, d * .02), wd = d + 12 * n2(x * .018, d * .018 + 7), r2 = ridge(x * .05 + 5, d * .05), r3 = ridge(x * .13, d * .13);
    for (const p of PEAKS) { const dx = wx - p[0] * p[2], dz = (wd - p[2]) * .72, q = Math.hypot(dx, dz) / (p[1] * p[2] * p[3]); if (q >= 1) continue; const a = Math.atan2(dz, dx), k = 1 - q; h = Math.max(h, p[1] * p[2] * Math.pow(k, 1.22) * (1 + .20 * Math.pow(q, .5) * (n2(a * 1.9 + p[0] * 50, 3 + q) * 1.6)) + k * q * 4 * p[1] * p[2] * .10 * (r2 - .4) + (1 - q) * q * 5 * (r3 - .3) * 2.2); }
    h *= ss(1 + d * .012, 5 + d * .055, ax); h += fbm(x * .03, d * .03, 2) * 1.2;
  }
  if (w === 'high') { const px = x + .055 * 185, pd = d - 185, a = Math.atan2(pd, px), q = Math.hypot(px, pd * .8) * (1 + .10 * n2(x * .05, d * .05)), sl = SL(L), k = clamp(1 - q / (sl * (44 + 15 * n2(a * 1.6 + 5, 2) + 13 * n2(a * 3.7 + 2, 6)))); h = Math.max(h, 86 * (.4 + .6 * sl) * Math.pow(k, 1.28) * (1 + .5 * k * (1 - k) * n2(a * 2.6 + q * .03, q * .06)) + 26 * k * (1 - k) * (ridge(x * .06 + 3, d * .06) - .55) + 9 * k * (1 - k) * (ridge(x * .16, d * .16) - .5) - 1.5); }
  if (w === 'deep') { const gap = 8.5 + 3 * n2(d * .05, x > 0 ? 3 : 9), q = ss(gap, gap + 4.5, ax); const z = ss(82, 94, d + 6 * n2(x * .15, 4)) * (1 - ss(150, 200, d)); h = Math.max(h, q * z * (x > 0 ? 1 : .8) * (st.a.land === 'mountain' ? 1 : .82) * (38 + 26 * fbm(x * .06, d * .04 + (x > 0 ? 3 : 20), 3) + 7 * ridge(x * .16, d * .1)) * (1 - .45 * ss(12, 46, ax)) - 1); }
  if (w === 'root') { const q = Math.hypot(x - TREE.x, (d - TREE.d) * .8); h = mix(h, Math.max(0, h * .2) + (L === 'sea' ? 3 : 1.6) * (1 - ss(3, 15, q)), 1 - ss(12, 22, q)); }
  const r = riverAt(st, x, d); if (r) h = mix(h, L === 'sea' ? 0 : Math.min(h, .1) - .25, r);
  if (st.step >= 4 && L !== 'sea') { const c0 = RIV[st.a.outlet], q = Math.abs(x - course(st, d)), k = ss(c0.w, c0.w * 1.4 + 9 + d * .06, q); h *= mix(w === 'high' ? ss(90, 130, d) : .12, 1, k); }
  return h;
}
const GX = 150, GD = 190;
export function field(st) {
  const kx = st.kx, H = new Float32Array(GX * GD), NX = new Float32Array(GX * GD), NZ = new Float32Array(GX * GD);
  const X = d => kx * d + 7;
  for (let j = 0; j < GD; j++) { const d = dist(j / (GD - 1)), w = X(d); for (let i = 0; i < GX; i++) H[j * GX + i] = height(st, (i / (GX - 1) * 2 - 1) * w, d); }
  for (let j = 0; j < GD; j++) { const d = dist(j / (GD - 1)), dx = X(d) * 2 / (GX - 1), dd = d * LD / (GD - 1); for (let i = 0; i < GX; i++) { const k = j * GX + i, a = H[k - (i > 0 ? 1 : 0)], b = H[k + (i < GX - 1 ? 1 : 0)], c = H[k - (j > 0 ? GX : 0)], e = H[k + (j < GD - 1 ? GX : 0)]; let nx = (a - b) / (2 * dx), nz = (e - c) / (2 * dd); const l = 1 / Math.hypot(nx, 1, nz); NX[k] = nx * l; NZ[k] = nz * l; } }
  return { H, NX, NZ, X, at(s, v, o) { const x = clamp((s + 1) / 2) * (GX - 1), y = clamp(v) * (GD - 1), i = Math.min(GX - 2, x | 0), j = Math.min(GD - 2, y | 0), u = x - i, w = y - j, k = j * GX + i, f = A => (A[k] * (1 - u) + A[k + 1] * u) * (1 - w) + (A[k + GX] * (1 - u) + A[k + GX + 1] * u) * w; o[0] = f(H); o[1] = f(NX); o[2] = f(NZ); return o; } };
}
// ---- trees of the forest
export function treesOf(st, F) {
  const T = [], o = [0, 0, 0]; if (st.step < 1 || st.a.land !== 'forest') return T;
  const far = st.step >= 5 && st.a.way === 'far', root = st.step >= 5 && st.a.way === 'root', deep = st.step >= 5 && st.a.way === 'deep';
  for (let i = 0; i < 820; i++) {
    const v = .27 + .66 * h1(i, 30), d = dist(v), s = (h1(i, 31) * 2 - 1) * (i % 3 ? .82 : 1), x = s * F.X(d) * .98, cl = (2.2 + d * .05 + 2.4 * n2(d * .04, i % 2 ? 5 : 9)) * (1 - ss(120, 190, d));
    let h = (9 + 9 * h1(i, 32) * h1(i, 33) + 4 * h1(i, 34)) * (1 + .25 * ss(80, 20, d));
    if (Math.abs(x) - h * .16 < cl) continue;
    if (h && st.step >= 4) { const r = RIV[st.a.outlet]; if (Math.abs(x - course(st, d)) < r.w * 1.3 + h * .16) h = 0; }
    if (h && far && Math.abs(Math.abs(x) - stoneX(d)) < 3.4) h = 0;
    if (h && root && (Math.hypot(x - TREE.x, d - TREE.d) < 17 || d < TREE.d && Math.abs(x / d - TREE.x / TREE.d) < .17)) h = 0;
    F.at(s, v, o); if (deep && d > 78 && d < 200) h *= o[0] > 8 ? 0 : 1; if (o[0] > 45) h = 0;
    T.push({ x, y: o[0], d, h, r: h * (.17 + .05 * h1(i, 35)), w: (Math.min(.55, Math.pow((h || 12) / d, 1.9)) + .010) * (Math.abs(x) - h * .2 > (st.kx - .06) * .80 * d ? .02 : 1) });
  }
  let c = 0; for (const t of T) { c += t.w; t.c = c; } T.total = c; return T;
}
const stoneX = d => 4.9 + d * .022;
// ---- the one tree
export const TREE = { x: -6.4, d: 58, h: 27 };
const LIMBS = (() => { const L = []; const grow = (p, a, len, r, lv, id) => {
  const q = [p[0] + a[0] * len, p[1] + a[1] * len, p[2] + a[2] * len]; L.push({ p, q, r, r2: r * .66, lv, len });
  if (lv >= 6) return; const n = lv === 0 ? 5 : lv < 3 ? 3 : 2;
  for (let k = 0; k < n; k++) { const t = (k + h1(id, 40 + k) * .9) / n * TAU + lv * 1.3, sp = lv === 0 ? .95 : .80; let b = [a[0] + Math.cos(t) * sp, a[1] * .75 + .10 + .30 * h1(id, 50 + k) - (lv > 2 ? .16 : 0), a[2] + Math.sin(t) * sp * .8]; const l = Math.hypot(...b); b = b.map(v => v / l); grow(q, b, len * (lv ? .74 : .82) * (.82 + .30 * h1(id, 45 + k)), r * .60, lv + 1, (id * 5 + k + 1) % 100003); }
}; grow([0, 0, 0], [.03, 1, 0], 5.6, .70, 0, 1); let c = 0; for (const l of L) { c += l.len * (l.lv < 2 ? 2.4 : 1); l.c = c; } L.total = c; return L; })();
const TIPS = LIMBS.filter(l => l.lv >= 4);
const pickC = (A, t) => { let a = 0, b = A.length - 1; t *= A.total; while (a < b) { const m = (a + b) >> 1; if (A[m].c < t) a = m + 1; else b = m; } return A[a]; };

// ---- bodies: they are dark, and only hide what is behind them
export function solids(st, F, prevF, T) {
  if (st.step < 1) return [null, null];
  const V = [], I = []; const v = (x, y0, y, d, nx, ny, nz, w) => { V.push(x, y0, y, -d, nx, ny, nz, w); return V.length / 8 - 1; };
  const lo = .12;
  for (let j = 0; j < GD; j++) { const d = dist(j / (GD - 1)), w = F.X(d); for (let i = 0; i < GX; i++) { const k = j * GX + i, nx = F.NX[k], nz = F.NZ[k]; v((i / (GX - 1) * 2 - 1) * w, (prevF ? prevF.H[k] : 0) - lo, F.H[k] - lo, d, nx, Math.sqrt(Math.max(.01, 1 - nx * nx - nz * nz)), nz, ss(.2, 5, F.H[k])); } }
  for (let j = 0; j < GD - 1; j++) for (let i = 0; i < GX - 1; i++) { const k = j * GX + i; I.push(k, k + 1, k + GX, k + 1, k + GX + 1, k + GX); }
  const grown = prevF && prevF.hadTrees;
  for (const t of T) if (t.h) {
    const near = t.d < 60, tiers = near ? 6 : 4, sd = near ? 9 : 6, b0 = t.y - .5;
    for (let q = 0; q < tiers; q++) { const y0 = t.y + t.h * (.10 + .84 * q / tiers), y1 = t.y + t.h * Math.min(1, .10 + .84 * (q + 1.55) / tiers), r = t.r * Math.pow(1 - q / tiers, .85) * .46, a = v(t.x, grown ? y1 : b0, y1, t.d, 0, .8, .6, 1), st0 = V.length / 8;
      for (let s = 0; s < sd; s++) { const g = s / sd * TAU + q * .7, cx = Math.cos(g), sx = Math.sin(g); v(t.x + cx * r, grown ? y0 : b0, y0, t.d - sx * r, cx * .9, .3, sx * .9, 1); }
      for (let s = 0; s < sd; s++) I.push(a, st0 + s, st0 + (s + 1) % sd); }
  }
  if (st.step >= 5) {
    const was = st.landed, tube = (p, q, r0, r1, sd, base) => { const a0 = V.length / 8; for (const [c, r] of [[p, r0], [q, r1]]) for (let s = 0; s < sd; s++) { const g = s / sd * TAU, cx = Math.cos(g), sx = Math.sin(g); v(c[0] + cx * r, was ? c[1] : base, c[1], c[2] - sx * r, cx, .15, sx, 1); } for (let s = 0; s < sd; s++) { const n = (s + 1) % sd; I.push(a0 + s, a0 + n, a0 + sd + s, a0 + n, a0 + sd + n, a0 + sd + s); } };
    if (st.a.way === 'root') { const o = [TREE.x, 1.2, TREE.d]; for (const l of LIMBS) if (l.lv < 6) tube([l.p[0] + o[0], l.p[1] + o[1], l.p[2] + o[2]], [l.q[0] + o[0], l.q[1] + o[1], l.q[2] + o[2]], l.r * (l.lv ? .9 : 1.25), l.r2 * .9, l.lv < 2 ? 9 : l.lv < 4 ? 5 : 3, 0); }
    if (st.a.way === 'far') { const oo = [0, 0, 0]; for (const s of STONES) for (const sg of [-1, 1]) { const x = sg * stoneX(s.d), g = Math.max(-.2, F.at(x / F.X(s.d), vOf(s.d), oo)[0]), h = stoneH(s, sg); const a0 = V.length / 8, w = .62, th = .4;
      for (const [y, k] of [[g - 1, 1], [g + h, .74]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v(x + a * w * k, was ? y : g - 1, y + (y > g ? a * sg * .35 : 0), s.d + b * th * k, a * .7, .1, -b * .7, 1);
      for (let q = 0; q < 4; q++) { const n = (q + 1) % 4; I.push(a0 + q, a0 + n, a0 + 4 + q, a0 + n, a0 + 4 + n, a0 + 4 + q); } I.push(a0 + 4, a0 + 5, a0 + 6, a0 + 4, a0 + 6, a0 + 7); } }
  }
  return [new Float32Array(V), new Uint32Array(I)];
}
const stoneH = (s, sg) => 8.4 + 2.6 * h1(s.k * 2 + (sg > 0 ? 1 : 0), 71);

// ---- clouds: heaps of balls, flat underneath
const CLOUDS = (() => { const C = [], O = [[-.185, .185, .15], [.20, .265, .17], [.0, .40, .16], [-.36, .34, .16], [.46, .16, .17], [-.62, .22, .2], [.72, .34, .2], [-.95, .30, .2], [1.02, .20, .18], [-.02, .098, .055], [.27, .10, .06]];
  O.forEach(([x, y, w], c) => { for (let k = 0; k < 26; k++) { const t = (k + .5) / 26 * 2 - 1 + .06 * (h1(c * 50 + k, 80) - .5), up = Math.pow(1 - t * t, .8), r = w * (.10 + .20 * up * (.5 + .5 * h1(c * 50 + k, 81))); C.push({ x: x + t * w * .95, y: y + up * w * .52 * h1(c * 50 + k, 82) + r * .5, z: (h1(c * 50 + k, 83) - .5) * w * .5, r, c0: c, b: y }); } });
  return C; })();
export const cloudsIn = kx => { const L = CLOUDS.filter(p => Math.abs(p.x) - p.r < kx + .04); let c = 0; for (const p of L) { c += p.r * p.r; p.c = c; } L.total = c; return L; };
const RAINBOW = [[1, .30, .10], [1, .62, .16], [.98, .92, .40], [.40, .95, .50], [.16, .80, .78], [.10, .62, .74]];

// switchbacks on the near face, tighter as they rise: for each height, the first ground that high
function trail(F, id, sl) {
  const T = F.trail || (F.trail = new Map()); let r = T.get(id); if (r) return r; const o = [0, 0, 0], t = .06 + .94 * id / 1500, n = 9, z = Math.pow(t, .9) * n, tri = Math.sin((z - .5) * Math.PI), w = 5 * sl * Math.pow(1 - t, .9), px = -.055 * 185 + tri * w * .8 + 1.5 * n2(t * 6, 4) * (1 - t), H = 78 * (.4 + .6 * sl) * t + 1; let d = 185 - 47 * sl, a = 0, b = 0;
  for (; d < 184; d += .5) { a = b; b = F.at(px / F.X(d), vOf(d), o)[0]; if (b >= H) break; } if (b > a && b >= H) d -= .5 * (b - H) / (b - a); r = [px, Math.min(b, H), d - .3]; T.set(id, r); return r;
}
export function* bakeWorld(N, st, P, C, F, T) {
  const pal = palette(st), o = [0, 0, 0], step = st.step, A = st.a, sn = pal.uSun, land = step >= 1 ? A.land : null, lc = land ? pal.land : lerp3(GOLD, mul(pal.land, [1, 1, 1]), .55), winter = st.day.season === 3, night = pal.night, kx = st.kx;
  const LX = sn[0] * 2.2, LY = sn[1] * .8 + .16, LN = 1 / Math.hypot(LX, LY, 1), sun = pal.cSun, on = sn[3], EY = pal.cam[1], hor = lerp3(pal.cHor, [1, .95, .85], .35);
  const CL = cloudsIn(kx); const seam = i => { const d = 300, x = gauss(i, 11) * d * kx * .75, y = EY + gauss(i, 13) * gauss(i, 16) * 2.2; put(x, y, -d, .11, lerp3(sun, PALE, h1(i, 14)), 1, step ? .20 - .02 * step : .32); };
  for (let i = 0; i < N; i++) {
    if ((i & 8191) === 8191) yield i;
    const g = role(i), u = h1(i, 1), v = h1(i, 2), w = h1(i, 3), q = h1(i, 4);
    if (g === 0) {
      if (land === 'forest' && w < .70) { // a tree
        const t = pickC(T, h1(i, 21)); if (!t.h) { put(t.x, t.y - 1, -t.d, .02, lc, 0, 0); wr(i, P, C); continue; }
        const nb = t.d < 50 ? 84 : t.d < 90 ? 62 : 40, id = Math.floor(Math.pow(u, .8) * nb), up = 1 - (id + .3) / nb, e = Math.pow(q, .62), a = (id & 1 ? Math.PI : 0) + (h1(id + ((t.x * 53) | 0), 91) - .42) * (id & 1 ? -1 : 1) * 1.9, cx = Math.cos(a), sz = Math.sin(a), R = t.r * Math.pow(1 - up, .82) * (.86 + .3 * h1(id + ((t.x * 97) | 0), 90)) * 1.08, r = R * e;
        if (sz < -.55 || w < .05) { const y = h1(i, 5); put(t.x + gauss(i, 8) * .05 * t.r * (1 - y), t.y + t.h * (.55 + .47 * y), -t.d + t.r * .3, .03 + .0004 * t.d, lc, .6, sz < -.55 && w >= .05 ? 0 : .4); wr(i, P, C); continue; }
        const li = on * clamp(cx * clamp((sn[0] - t.x / t.d) * 7, -1, 1) * .75 + up * .25 + .1), y = t.y + t.h * (.15 + .85 * up) - r * .40 - Math.abs(gauss(i, 5)) * .05 * R + .14 * R * e * e;
        const c = winter ? lerp3(lc, [.94, .98, 1], e * .8) : lerp3([lc[0] * .45, lc[1] * .6, lc[2] * .62], lerp3(lc, PALE, .12), e);
        put(t.x + cx * r, y, -(t.d - sz * r), .017 + .00050 * t.d, lerp3(c, sun, li * .34), (.24 + .72 * e * e + .55 * li * e) * (.85 + .3 * sz), .40 + .60 * e + .3 * li);
      } else {
        let rw = 0; const row = land === 'forest' ? 104 : land === 'plain' ? 120 : 220, on1 = q < .92, blade = land === 'plain' && w < .5;
        let vv = blade ? Math.pow(v, 1.15) * .52 : v; if (land === 'mountain') vv = Math.pow(v, .50); if (land === 'sea') vv = Math.pow(v, 1.15); if (on1 && !blade) vv = ((rw = Math.round(vv * row)) + gauss(i, 5) * .05 + 1.7 * n2(u * 4, rw * .06) + .5 * n2(u * 11, rw * .17)) / row;
        const d = dist(clamp(vv, .02, 1)), s = u * 2 - 1, x = s * F.X(d); F.at(s, clamp(vv, .02, 1), o); let y = o[0]; const nx = o[1], nz = o[2], ny = Math.sqrt(Math.max(.02, 1 - nx * nx - nz * nz));
        const riv = riverAt(st, x, d);
        if (blade) { // thirty points to a blade of grass
          const B = Math.floor(h1(i, 21) * 1900), bv = .03 + .44 * Math.pow(h1(B, 1), .8), bd = dist(bv), bs = h1(B, 2) * 2 - 1, bx = bs * F.X(bd), rv = riverAt(st, bx, bd); F.at(bs, bv, o); const patch = ss(-.35, .5, n2(bx * .10, bd * .07));
          const bh = (1.3 + 2.6 * h1(B, 3)) * (.45 + .9 * patch) * (1 - rv), t = h1(i, 9), lean = (h1(B, 4) - .3) * .9; const c = lerp3(mul(lc, [.35, .5, .42]), lc, t), bk = on * Math.exp(-Math.pow((bx / bd - sn[0]) * 4, 2));
          put(bx + lean * t * t * bh * .7 + gauss(i, 12) * .012, o[0] + bh * t, -bd, .017 + .0006 * bd, lerp3(c, sun, t * bk * .8 + .15 * on), .10 + .75 * Math.pow(t, 1.6) + .7 * bk * t, rv > .5 ? 0 : .62);
        } else {
          let li = Math.max(0, (nx * LX + ny * LY + nz * -1 * -.25) * LN) * on; const side = Math.max(0, nx * clamp((sn[0] - x / d) * 7, -1, 1)) * on, crest = clamp(Math.abs(nx) * .6 + ny * .15);
          let c = lc, k = (.20 + .26 * crest + .55 * li + .75 * side) * (on1 ? .35 + 1.25 * Math.pow(h1(rw, 78), 1.8) : .8), al = on1 ? .66 : .3;
          const tex = .18 + 1.25 * ss(-.45, .55, n2(x * .10 + 9, d * .05) + .4 * n2(x * .4, d * .12)); k *= tex;
          if (land === 'mountain' && pal.cSnow[0] > .05 || winter && land !== 'sea') { const cap = winter && land !== 'mountain' ? .6 : ss(14, 42, y) * ss(.30, .62, ny); c = lerp3(c, [.95, .98, 1], cap); k *= 1 + cap * .5; }
          if (!land) { k = (.30 + .9 * Math.pow(h1(rw, 78), 1.6)) * (.4 + .6 * tex) + .5 * Math.exp(-Math.pow(x / d / kx * 1.6, 2)) * ss(20, 300, d); al = on1 ? .75 : .25; }
          if (land === 'sea') { k = (.30 + .5 * tex * h1(i, 6)) * (y > 1 ? .8 : 1); al = .5; c = lerp3(lc, hor, .35 * ss(20, 260, d)); }
          if (riv > .2 && land) { k *= 1 - .75 * riv; }
          c = lerp3(c, sun, clamp((li + side) * (land === 'sea' ? .12 : .45)));
          const lf = y > 4 ? 1.25 : 1; put(x, y, -d, (.026 + .00052 * d) * (h1(i, 7) > .985 ? 2 : 1), c, k * lf, al);
        }
      }
    } else if (g === 1) { // the sky
      const sky = step >= 2 ? A.sky : null, D = 380;
      if (!sky || (sky === 'mist' && w < .25)) { // the threads of the upper half, lifted into arches
        const n = 34, id = Math.floor(v * n), e0 = .035 + 1.05 * Math.pow((id + .5) / n, 1.5), dx = (u * 2 - 1) * (kx + .25), wa = n2(dx * 2.4 + id * .13, id * .21) * (.03 + e0 * .10), el = e0 * (1 - .55 * Math.pow(dx / (kx + .3), 2)) + wa + gauss(i, 5) * .0009, run = ss(-.3, .5, n2(id * 5.3, dx * 5));
        put(dx * D, EY + el * D, -D, .20, lerp3(hor, GOLD, clamp(.6 - e0)), 1, (.22 + .85 * Math.pow(h1(id, 77), 1.6)) * (.25 + .75 * run) * (sky ? .3 : step ? .6 : 1));
      } else if (sky === 'clear') {
        if (night) { const m = h1(i, 5), big = Math.pow(h1(i, 6), 40), dx = (u * 2 - 1) * (kx + .1), el = .01 + 1.05 * v; const band = Math.exp(-Math.pow((el - .62 - dx * .9) * 4.5, 2)) * (.5 + .5 * fbm(dx * 6, el * 6, 3) * 2); const keep = w < .16 + .5 * band; put(dx * D, EY + el * D, -D, .20 + .75 * big, m < .2 ? [1, .86, .66] : [.80, .92, 1], 1, keep ? .16 + .9 * big + .3 * Math.pow(m, 6) : 0); }
        else { const n = 46, id = Math.floor(v * n), th = (id + .5 + .6 * h1(id, 41)) / n * TAU, r = .07 + 1.25 * Math.pow(u, .9), b = th + .10 * n2(r * 2.2, id * .9) + gauss(i, 5) * .0022 / r * (.4 + h1(id, 44)); const el = sn[1] + Math.sin(b) * r, dx = sn[0] + Math.cos(b) * r; const run = ss(-.05, .5, n2(id * 3.7, r * 3.4)); put(dx * D, EY + el * D, -D, .21, lerp3(sun, [.85, .97, 1], clamp(r * 1.6)), 1, el < .012 ? 0 : (.30 + 1.1 * Math.pow(h1(id, 43), 1.5)) * run * ss(.05, .2, r) * ss(1.4, .5, r)); }
      } else if (sky === 'rain') {
        if (w < .74) { const t = v, R = (kx < .7 ? .262 : .36) + (1 - t) * .052, a = u * Math.PI, z = t * 5.999, k = z | 0, f = z - k, c = lerp3(RAINBOW[k], RAINBOW[Math.min(5, k + 1)], f), jt = gauss(i, 5) * .0022; const cx = .0; put((cx + Math.cos(a) * (R + jt)) * D, EY + (-.012 + Math.sin(a) * (R + jt) * 1.16) * D, -D, .23, night ? lerp3(c, [.8, .92, 1], .62) : c, 1, .50 * (.4 + .6 * h1(i, 6)) * ss(0, .35, Math.sin(a) + .2)); }
        else { const x = (u * 2 - 1), d = 30 + 200 * v, n = 7; put(x * d * kx, .0 + 75 * Math.pow(h1(i, 5), 1.2), -d, .025 + .0004 * d, hor, 1, w > .93 ? .34 : 0); }
      } else if (sky === 'mist') {
        const n = 9, id = Math.floor(v * n), d = 34 * Math.pow(1.31, id), dx = (u * 2 - 1) * (kx + .12), x = dx * d, y = 1.2 + id * .75 + (1.2 + .012 * d) * (n2(x * 9 / d + id * 7, id * 3.1) * 1.6) + gauss(i, 5) * (.35 + .008 * d), run = ss(-.35, .45, n2(dx * 5 + id * 11, id * 1.7));
        put(x, y, -d - gauss(i, 8) * 3, .050 + .0011 * d, lerp3(hor, [.94, .97, .98], .5), 1, .46 * run * (.35 + .65 * q));
      } else {
        const b = pickC(CL, h1(i, 21)), a = u * TAU, z = v, m = Math.sqrt(1 - z * z), nx = Math.cos(a) * m, ny = Math.sin(a) * m, bump = 1 + .10 * n2(nx * 3 + b.x * 40, ny * 3 + b.y * 40); const x = b.x + nx * b.r * bump, zz = b.z + z * b.r; let y = b.y + ny * b.r * bump, hid = 0;
        for (let k = b.c0 * 26, e = k + 26; k < e; k++) { const o2 = CLOUDS[k]; if (o2 === b) continue; const dx = x - o2.x, dy = y - o2.y, q2 = dx * dx + dy * dy, r2 = o2.r * o2.r; if (q2 < r2 && o2.z + Math.sqrt(r2 - q2) > zz + .003) { hid = 1; break; } }
        if (y < b.b) { y = b.b + (y - b.b) * .10; }
        const lx = sn[0] - x, ly = (on ? sn[1] : .6) - y, l = Math.hypot(lx, ly) + .02, rim = 1 - z, li = clamp((nx * lx + ny * ly) / l * .62 + .30), c = lerp3(lerp3(hor, [.72, .82, .88], night ? .1 : .45), lerp3(sun, [1, .98, .94], .5), li);
        put(x * D, EY + y * D, -D, .30, c, (night ? .45 : .62) + .7 * li, hid ? 0 : (.30 + .70 * li) * (.55 + .75 * rim) * ss(b.b - .004, b.b + .02, y + .02));
      }
    } else if (g === 2) { // what stands at the end of the way
      if (step < 5) seam(i);
      else if (A.way === 'high') { // a path of light up the one summit
        if (w < .42) { const id = Math.floor(u * 1500), [px, py, pd] = trail(F, id, SL(land)); put(px + gauss(i, 5) * .20, py + .5 + gauss(i, 8) * .14, -pd, .066, lerp3(sun, PALE, .55), 1, .55 * ss(0, .12, u)); }
        else { const a = v * TAU, rad = 50 * SL(land) * Math.pow(u, 1.4), px = -.055 * 185 + Math.cos(a) * rad, pd = 185 - Math.sin(a) * rad * 1.2, h = F.at(px / F.X(pd), vOf(pd), o)[0]; const li = Math.max(0, o[1] * Math.sign(sn[0] + .055)); put(px, h + .15, -pd, .12, lerp3(pal.land, sun, li), .4 + li, .55 + .4 * li); }
      } else if (A.way === 'far') { const s = STONES[Math.min(7, Math.floor(Math.pow(u, 1.5) * 8))], sg = v < .5 ? -1 : 1, x0 = sg * stoneX(s.d), h = stoneH(s, sg), gy = Math.max(-.2, F.at(x0 / F.X(s.d), vOf(s.d), o)[0]), t = q, k = 1 - .26 * t, e = h1(i, 5), f = h1(i, 6); let a, b, br;
        if (e < .5) { a = (f < .5 ? -1 : 1); b = -1; br = a * Math.sign(sn[0] - x0 / s.d) > 0 ? 1 : .35; } else if (e < .62) { a = f * 2 - 1; b = -1; br = .5; put(x0 + a * .62 * .74, gy + h + a * sg * .35, -s.d + .4, .045 + .0006 * s.d, sun, 1, .8); wr(i, P, C); continue; } else { const c = Math.floor(f * 6); a = (c + .5) / 3 - 1; b = -1; br = .20 * h1(s.k * 9 + c, 72); }
        put(x0 + a * .64 * k, gy + h * t + t * a * sg * .35, -s.d + .43 * k, .036 + .0006 * s.d, lerp3(lc, sun, .4 + .5 * br), .5 + br, .25 + .6 * br);
      } else if (A.way === 'deep') { // light runs down both walls
        const sg = v < .5 ? -1 : 1, d = 84 + 70 * Math.pow(u, 1.3), ax = 7 + 26 * Math.pow(h1(i, 5), 1.6); const x = sg * ax, h = F.at(x / F.X(d), vOf(d), o)[0], t = 1, nn = n2(x * .5, h * .06 + d * .2); put(x, h + .2, -d, .06 + .0004 * d, lerp3(lc, sun, .35 + .5 * on * clamp(.5 - sg * (sn[0] * 3))), .35 + .8 * ss(.1, .5, nn + .15), .34 * ss(3, 9, h) + .5 * ss(.0, .5, nn + .1) * ss(3, 9, h));
      } else { // one great tree
        const X = TREE.x, Y = 1.2, D = TREE.d;
        if (w < .24) { const l = pickC(LIMBS, h1(i, 21)), t = u, a = v * Math.PI, r = mix(l.r, l.r2, t) * (l.lv ? .95 : 1.25 + 1.6 * Math.pow(1 - t, 6)), cx = Math.cos(a), li = clamp(cx * Math.sign(sn[0] - X / D)); put(X + mix(l.p[0], l.q[0], t) + cx * r, Y + mix(l.p[1], l.q[1], t), -(D + mix(l.p[2], l.q[2], t)) + Math.sin(a) * r, .05, lerp3([.62, .44, .28], sun, .3 + .6 * li), .35 + li, .5 + .3 * li); }
        else if (w < .32) { const id = Math.floor(v * 13), a = id / 13 * TAU + .3, r = 1.2 + 12 * Math.pow(u, 1.2), b = a + .5 * n2(r * .3, id * 3) ; const x = X + Math.cos(b) * r, d = D - Math.sin(b) * r * .8; put(x + gauss(i, 5) * .06, F.at(x / F.X(d), vOf(d), o)[0] + .25 * (1 - u), -d, .055, lerp3(sun, PALE, .3), 1, .8 * (1 - u * .8)); }
        else { const l = TIPS[Math.floor(h1(i, 22) * TIPS.length)], R = 1.05 * Math.sqrt(u), a = v * TAU, z = h1(i, 5) * 2 - 1, m = Math.sqrt(1 - z * z), nx = Math.cos(a) * m, tt = h1(i, 6), x = mix(l.p[0], l.q[0], tt) + nx * R, y = mix(l.p[1], l.q[1], tt) + z * R * .75, zz = mix(l.p[2], l.q[2], tt) + Math.sin(a) * m * R; const LF = [[.98, .93, .86], [.45, .95, .42], [1, .52, .12], [.86, .95, 1]][st.day.season], li = clamp(.45 + (x / 13) * Math.sign(sn[0] - X / D) * .5 + (y - 16) / 22); put(X + x, Y + y, -(D + zz), .066, lerp3(LF, sun, li * .35), (winter ? .4 : .5) + .85 * li, winter ? .34 : .55 + .4 * li); }
      }
    } else if (g === 3) { // the river
      if (step < 4) seam(i);
      else { const r = RIV[A.outlet], k = Math.floor(v * r.n), d = dist(.01 + (vOf(RMAX(st)) - .015) * Math.pow(u, 1.3)), x = thread(st, k, d) + gauss(i, 5) * (.018 + .0009 * d), tn = r.p > 1 ? .8 : Math.pow(h1(k, 66), 1.3) * (1 - .75 * Math.abs((k + .5) / r.n * 2 - 1)), y = Math.max(-.2, F.at(clamp(x / F.X(d), -1, 1), vOf(d), o)[0]) + .12;
        put(x, y, -d, (.026 + .0006 * d) * (h1(i, 7) > .975 ? 1.9 : 1), lerp3(lerp3(hor, sun, .55), PALE, tn), 1, (.30 + .70 * tn) * (r.p > 1 ? 1 : .85)); }
    } else if (g === 4) { // the light
      if (step < 3) seam(i);
      else { const D = 800, [X, Y, R] = sn, n = A.nature, wv = lerp3(sun, [1, .97, .9], .5); let dx, dy, al = .5, sz = .42;
        if (n === 'grow') { const id = Math.floor(v * 31), a = (id + .5) / 31 * Math.PI, L = .07 + .34 * Math.pow(h1(id, 51), 1.5) + .12 * Math.sin(a), r = R * 1.25 + L * u; dx = Math.cos(a) * r; dy = Math.sin(a) * r; al = .75 * Math.pow(1 - u, 1.1); dx += gauss(i, 5) * .0009; }
        else if (n === 'warm') { const r = R * (1.02 + 1.9 * Math.pow(u, 2.4)), a = v * TAU; dx = Math.cos(a) * r; dy = Math.sin(a) * r; al = .5 * Math.pow(1 - u, 1.6); }
        else if (n === 'steady') { const id = v < .6 ? 0 : 1, r = R * [1.75, 2.9][id] + gauss(i, 5) * .0010, a = u * TAU; dx = Math.cos(a) * r; dy = Math.sin(a) * r; al = [.62, .28][id]; }
        else if (n === 'sharp') { const t = u * 2 - 1, s = Math.sign(t) * Math.pow(Math.abs(t), 1.7), vert = v < .42; dx = vert ? 0 : s * .34; dy = vert ? s * .22 : 0; const jt = gauss(i, 5) * .0011 * (1.6 - Math.abs(t)); if (vert) dx += jt; else dy += jt; al = .95 * Math.pow(1 - Math.abs(t), .8); }
        else { const a = v * TAU, r = R * (1.0 + (.16 + .9 * ss(.0, .5, n2(Math.cos(a) * 2.2 + 4, Math.sin(a) * 2.2))) * Math.pow(u, 1.8)); dx = Math.cos(a + u * .25) * r; dy = Math.sin(a + u * .25) * r; al = .8 * Math.pow(1 - u, 1.2); }
        const el = Y + dy; put((X + dx) * D, EY + el * D, -D, sz, wv, 1, el < .002 ? 0 : al); }
    } else { // what drifts in the air of the season
      const c = [[1, .95, .88], [1, .9, .55], [1, .55, .16], [.95, .98, 1]][st.day.season]; put(u * 44, v * 26, -w * 50, [.055, .035, .07, .05][st.day.season] * (.7 + .6 * q), c, 1, h1(i, 5) < [.05, .03, .05, .12][st.day.season] * (st.day.part === 1 ? .45 : 1) * (step >= 1 ? 1 : 0) ? .7 : 0);
    }
    wr(i, P, C);
  }
}
