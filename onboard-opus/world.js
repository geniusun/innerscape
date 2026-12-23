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
const eggRole = i => ROLE[(i + (i >> 6) * 11) & 63];
const ROLE2 = (() => { const a = [], put = (g, n) => { for (let i = 0; i < n; i++) a.push(g); }; put(0, 25); put(1, 14); put(2, 8); put(3, 5); put(4, 3); put(5, 1); put(6, 8); const o = []; for (let i = 0; i < 64; i++) o[(i * 37) % 64] = a[i]; return o; })();
export const span = i => h1(i, 170);          // where on a wing
export const isBird = (i, way) => role(i) === 6 && (h1(i, 20) >= .64 && h1(i, 20) < .70);
export const role = i => ROLE2[(i + (i >> 6) * 11) & 63];

const GOLD = [1, .74, .36], PALE = [1, .9, .66], DEEP = [.86, .46, .16];
let ox, oy, oz, os, cr, cg, cb, ca;           // one point being written
const put = (x, y, z, s, c, k, a) => { ox = x; oy = y; oz = z; os = s; cr = c[0] * k; cg = c[1] * k; cb = c[2] * k; ca = a; };

// ---- the ball: thread wound round and round, shell inside shell. Four are seen from outside; three more, deep in, only on the way through
function egg(i, g) {
  const u = h1(i, 1), v = h1(i, 2), w = h1(i, 3);
  let R = 1, bands = 120, br = 1;
  if (g === 2 || g === 3) { R = .66; bands = 60; br = .9; } else if (g === 4) { R = .34; bands = 34; br = 1.3; } else if (g === 0 && w < .2) { R = .82; bands = 84; br = .55; } else if (g === 5) { R = 1.25 + 2.2 * w * w; bands = 30; br = .3; }
  if (i % 11 === 5) { const k = (i / 11 | 0) % 3; R = [.17, .085, .043][k]; bands = 40; br = 2.6; g = 6; }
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
  for (let i = from; i < to; i++) { egg(i, eggRole(i)); wr(i, P, C); }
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
  { zen: [.045, .34, .70], hor: [.62, .82, .90], sun: [1, .93, .76], x: .055, y: .215, r: .020 },
  { zen: [.02, .13, .22], hor: [1, .44, .13], sun: [1, .60, .24], x: .095, y: .046, r: .034 },
  { zen: [.006, .026, .066], hor: [.06, .20, .31], sun: [.80, .92, 1], x: .075, y: .200, r: .026 },
  { zen: [.03, .13, .19], hor: [.90, .60, .28], sun: [1, .82, .50], x: -.03, y: .100, r: .030 },
];
const SEAS = [{ z: [1, 1.02, .98], h: [1, 1.01, .97] }, { z: [.8, 1.1, 1.08], h: [.95, 1.06, 1.02] }, { z: [1.15, .92, .82], h: [1.1, .92, .76] }, { z: [1.05, 1.1, 1.2], h: [.90, 1.02, 1.04] }];
const COVER = { // what the land wears: [points, body] by season
  forest: [[[.62, 1, .42], [.066, .116, .044]], [[.22, .86, .46], [.034, .092, .036]], [[1, .50, .14], [.075, .045, .03]], [[.78, .92, 1], [.07, .11, .14]]],
  sea: [[[.36, .92, .80], [.02, .12, .12]], [[.16, .82, .92], [.01, .11, .16]], [[.30, .74, .74], [.02, .10, .12]], [[.62, .86, 1], [.03, .08, .13]]],
  mountain: [[[.70, .88, .50], [.074, .100, .050]], [[.50, .84, .50], [.050, .094, .046]], [[1, .62, .30], [.085, .06, .05]], [[.80, .92, 1], [.10, .14, .18]]],
  plain: [[[.66, 1, .38], [.088, .128, .040]], [[.36, .92, .38], [.050, .106, .034]], [[1, .74, .28], [.10, .065, .03]], [[.86, .94, 1], [.13, .16, .19]]],
};
const DRIFT = [[.55, -.38, .1], [.18, .22, .05], [.75, -.85, .1], [.35, -1.5, .1]];
const NAT = { // the light, five tempers: how high, how large, ring or disc
  grow: { dy: -.030, r: 1.15, beam: 0 }, warm: { dy: 0, r: 2.3, beam: 0 }, steady: { dy: .02, r: 1.25, beam: 0 }, sharp: { dy: .03, r: .5, beam: 0 }, deep: { dy: .045, r: 1.5, beam: 1 },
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
    uFog: st.step >= 2 ? { clear: .0026, rain: .0032, mist: .0085, cloud: .0028 }[sky] * (land === 'sea' ? .65 : 1) : .0036, uSea: land === 'sea' && st.step >= 1 ? 1 : 0, uWind: land === 'plain' && st.step >= 1 ? 1 : 0, uDrift: DRIFT[st.day.season],
    cLine: lerp3([1, .78, .42], L.sun, .7), night, uNight: night ? 1 : 0, uMist: st.step < 1 ? 1 : 0, uGl: on ? 1 : st.step === 2 && sky === 'clear' ? .95 : .66, uDustH: night ? 26 : 6.5, uPatch: st.step >= 1 ? (st.step >= 2 && sky === 'cloud' ? 1 : .75) : .4,
    uCl: st.step < 1 ? [.80, .47, .15] : st.step < 2 ? [.4, .55, .10] : { clear: [.42, .56, .10], rain: [.9, .45, .20], mist: [.38, .50, .12], cloud: [1, .385, .27] }[sky],   // clouds: how much, how sparse, how high they reach
    cBloom: [[.96, .79, .72], [.16, .40, .10], [.86, .34, .07], [.8, .9, 1]][st.day.season].map(v => v * [.8, .95, .8, .5, .85][st.day.part]),
    cTurf: land === 'sea' ? COVER.forest[st.day.season][1].map((v, i) => (v * .8 + [.02, .025, .02][i]) * [1.15, 1.45, 1, .5, 1.2][st.day.part]) : cov[1].map(v => v * [1.15, 1.45, 1, .5, 1.2][st.day.part]),
    cRock: lerp3(mul([.20, .19, .17], lerp3([1, 1, 1], L.sun, .5)), cov[1], .35).map(v => v * [1.1, 1.35, 1, .42, 1.1][st.day.part]),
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
export const course = (st, d) => { const c = RIV[st.a.outlet].c(d); return st.step >= 5 && st.a.way === 'deep' ? c * (1 - ss(40, 74, d)) : c; };
function thread(st, k, d) { const r = RIV[st.a.outlet], c = course(st, d); if (r.p > 1) return c + (k - 2) * (1.25 + d * .012); const o = ((k + .5) / r.n * 2 - 1); return c + r.w * (Math.sign(o) * Math.pow(Math.abs(o), 1.5) + r.b * .55 * n2(d * .05 + k * .37, k * 1.9)) * (1 + .9 * n2(Math.log(d) * 3.3, 40)); }
const RMAX = st => st.step >= 5 && st.a.way === 'high' ? 118 : 400;
function riverAt(st, x, d) { if (st.step < 4 || d > RMAX(st)) return 0; const r = RIV[st.a.outlet]; const e = 1 - .92 * ss(RMAX(st) * .5, RMAX(st) * .97, d); return 1 - ss(r.w * .8 * e, r.w * 1.5 * e, Math.abs(x - course(st, d))); }
const ridge = (x, y) => 1 - Math.abs(n2(x, y)) * 1.7;
const D0 = 7, D1 = 430, LD = Math.log(D1 / D0);
const dist = v => D0 * Math.exp(v * LD), vOf = d => Math.log(d / D0) / LD;
const PEAKS = [ // where it stands (x/d), how high (h/d), how far, how wide it sits
  [-.20, .33, 210, 1.05], [.27, .40, 170, .95], [.125, .185, 290, 1.1], [-.105, .165, 330, 1.0], [.035, .085, 410, 1.6], [-.40, .40, 150, .9], [.50, .30, 240, 1.0], [-.62, .34, 230, 1.0], [.78, .42, 180, .9], [-.90, .36, 190, .95], [1.05, .3, 220, 1],
  [-.42, .16, 62, 1.5], [.46, .13, 58, 1.6],
];
const SL = L => L === 'mountain' ? 1 : .66;      // the summit stands alone in a plain or a sea: it is slimmer there
function height(st, x, d) {
  const L = st.step >= 1 ? st.a.land : null, w = st.step >= 5 ? st.a.way : null; let h;
  const ax = Math.abs(x);
  if (!L) h = 1.2 + 5 * fbm(x * .035, d * .028, 3) * ss(6, 40, d) + 1.2 * fbm(x * .12, d * .1, 2);
  else if (L === 'sea') { h = 0; const q = Math.hypot((x - .19 * 170) / 13, (d - 175) / 20), q2 = Math.hypot((x - .115 * 150) / 4.2, (d - 150) / 6); h += 30 * Math.pow(clamp(1 - q), .8) * (.62 + .5 * ridge(x * .07, d * .06)) + 13 * Math.pow(clamp(1 - q2), .6) * (.8 + .3 * ridge(x * .2, d * .2)); if (h > .01) h -= .6; }
  else if (L === 'plain') h = fbm(x * .012, d * .012, 3) * 3.2 * ss(30, 160, d) + 9 * ss(.05, .5, fbm(x * .006 + 4, d * .006 + 8, 2)) * ss(200, 330, d);
  else if (L === 'forest') { const c = ss(4 + d * .02, 24 + d * .20, ax); h = c * (4 + d * .055) * (.55 + .9 * (fbm(x * .02 + 3, d * .02, 3) + .45)) + 26 * ss(200, 390, d) * ss(.0, .8, ridge(x * .008, d * .004)) * (.4 + .6 * c); }
  else { // mountains: named peaks, sharp ones, standing one behind another, and a gap that leaves the light a way through
    h = 0; const wx = x + 9 * n2(x * .02 + 3, d * .02), wd = d + 12 * n2(x * .018, d * .018 + 7), r2 = ridge(x * .05 + 5, d * .05), r3 = ridge(x * .13, d * .13);
    for (const p of PEAKS) { const dx = wx - p[0] * p[2], dz = (wd - p[2]) * .72, q = Math.hypot(dx, dz) / (p[1] * p[2] * p[3]); if (q >= 1) continue; const a = Math.atan2(dz, dx), k = 1 - q; h = Math.max(h, p[1] * p[2] * Math.pow(k, 1.22) * (1 + .20 * Math.pow(q, .5) * (n2(a * 1.9 + p[0] * 50, 3 + q) * 1.6)) + k * q * 4 * p[1] * p[2] * .10 * (r2 - .4) + (1 - q) * q * 5 * (r3 - .3) * 2.2); }
    h *= ss(1 + d * .012, 5 + d * .055, ax); h += fbm(x * .03, d * .03, 2) * 1.2;
  }
  if (w === 'high') { const px = x + .055 * 185, pd = d - 185, a = Math.atan2(pd, px), q = Math.hypot(px, pd * .8) * (1 + .10 * n2(x * .05, d * .05)), sl = SL(L), k = clamp(1 - q / (sl * (44 + 15 * n2(a * 1.3 + 5, 2) + 6 * n2(a * 3.7 + 2, 6)))); h = Math.max(h, 86 * (.4 + .6 * sl) * Math.pow(k, 1.28) * (1 + .5 * k * (1 - k) * n2(a * 2.6 + q * .03, q * .06)) + 26 * k * (1 - k) * (ridge(x * .06 + 3, d * .06) - .55) + 6 * k * (1 - k) * (ridge(x * .16, d * .16) - .5) - 1.5); }
  if (w === 'deep') { const gap = 8.5 + 3 * n2(d * .05, x > 0 ? 3 : 9), q = ss(gap, gap + 4.5, ax); const z = ss(82, 94, d + 6 * n2(x * .15, 4)) * (1 - ss(150, 200, d)); h = Math.max(h, q * z * (x > 0 ? 1 : .8) * (st.a.land === 'mountain' ? 1 : .82) * (38 + 26 * fbm(x * .06, d * .04 + (x > 0 ? 3 : 20), 3) + 7 * ridge(x * .16, d * .1)) * (1 - .45 * ss(12, 46, ax)) - 1); }
  if (w === 'far') for (let k = 0; k < 6; k++) { const sg = k % 2 ? -1 : 1, dk = 50 * Math.pow(1.46, k), e = (d - dk * (1 + .16 * n2(x / dk * 5 + k * 3, 7))) / (dk * .11); if (Math.abs(e) > 2.6) continue; const t = clamp((sg * x - (.012 - .03 * n2(k * 3.7, 2)) * dk) / (.44 * dk)); if (t <= 0) continue; h = Math.max(h, dk * .175 * Math.pow(t, .72) * Math.exp(-e * e * (e < 0 ? .7 : .5)) * (1 + .5 * fbm(x / dk * 9 + k * 9, d / dk * 9, 3)) - (L === 'sea' ? .5 : .1)); }
  if (w === 'root') { const q = Math.hypot(x - TREE.x, (d - TREE.d) * .8); h = mix(h, Math.max(0, h * .2) + (L === 'sea' ? 3 : 1.6) * (1 - ss(3, 15, q)), 1 - ss(12, 22, q)); }
  const r = riverAt(st, x, d); if (r) h = mix(h, L === 'sea' ? 0 : Math.min(h, .1) - .25, r);
  if (st.step >= 4 && L !== 'sea') { const c0 = RIV[st.a.outlet], q = Math.abs(x - course(st, d)), k = ss(c0.w, c0.w * 1.4 + 9 + d * .06, q); h *= mix(w === 'high' ? ss(90, 130, d) : .12, 1, k); }
  return h;
}
const GX = 214, GD = 196;
export function* field(st) {
  const kx = st.kx, H = new Float32Array(GX * GD), NX = new Float32Array(GX * GD), NZ = new Float32Array(GX * GD);
  const X = d => kx * d + 7;
  for (let j = 0; j < GD; j++) { if (j % 24 === 23) yield; const d = dist(j / (GD - 1)), w = X(d); for (let i = 0; i < GX; i++) H[j * GX + i] = height(st, (i / (GX - 1) * 2 - 1) * w, d); }
  yield; for (let j = 0; j < GD; j++) { const d = dist(j / (GD - 1)), dx = X(d) * 2 / (GX - 1), dd = d * LD / (GD - 1); for (let i = 0; i < GX; i++) { const k = j * GX + i, a = H[k - (i > 0 ? 1 : 0)], b = H[k + (i < GX - 1 ? 1 : 0)], c = H[k - (j > 0 ? GX : 0)], e = H[k + (j < GD - 1 ? GX : 0)]; let nx = (a - b) / (2 * dx), nz = (e - c) / (2 * dd); const l = 1 / Math.hypot(nx, 1, nz); NX[k] = nx * l; NZ[k] = nz * l; } }
  return { H, NX, NZ, X, sh: null, st, things: [], at(s, v, o) { const x = clamp((s + 1) / 2) * (GX - 1), y = clamp(v) * (GD - 1), i = Math.min(GX - 2, x | 0), j = Math.min(GD - 2, y | 0), u = x - i, w = y - j, k = j * GX + i, f = A => (A[k] * (1 - u) + A[k + 1] * u) * (1 - w) + (A[k + GX] * (1 - u) + A[k + GX + 1] * u) * w; o[0] = f(H); o[1] = f(NX); o[2] = f(NZ); o[3] = this.sh ? f(this.sh) : 0; return o; } };
}
// ---- trees of the forest
export function treesOf(st, F) {
  const T = [], o = [0, 0, 0]; if (st.step < 1 || st.a.land !== 'forest' && st.a.land !== 'mountain') return T; const mt = st.a.land === 'mountain';
  const far = st.step >= 5 && st.a.way === 'far', root = st.step >= 5 && st.a.way === 'root', deep = st.step >= 5 && st.a.way === 'deep';
  for (let i = 0; i < (mt ? 760 : 820); i++) {
    const v = .27 + .66 * h1(i, 30), d = dist(v), s = (h1(i, 31) * 2 - 1) * (i % 3 ? .82 : 1), x = s * F.X(d) * .98, cl = (2.2 + d * .05 + 2.4 * n2(d * .04, i % 2 ? 5 : 9)) * (1 - ss(120, 190, d));
    let h = (9 + 9 * h1(i, 32) * h1(i, 33) + 4 * h1(i, 34)) * (1 + .25 * ss(80, 20, d)); if (mt) h *= .36 + .26 * h1(i, 37);
    if (Math.abs(x) - h * .16 < cl) continue;
    if (h && st.step >= 4) { const r = RIV[st.a.outlet]; if (Math.abs(x - course(st, d)) < r.w * 1.3 + h * .16) h = 0; }
    if (h && root && (Math.hypot(x - TREE.x, d - TREE.d) < 17 || d < TREE.d && Math.abs(x / d - TREE.x / TREE.d) < .17)) h = 0;
    F.at(s, v, o); if (deep && d > 78 && d < 200) h *= o[0] > 8 ? 0 : 1; if (o[0] > (mt ? 26 : 45)) h = 0; if (mt && n2(x * .05 + 3, d * .035) < -.12) h = 0; if (o[0] < -.05) h = 0;
    T.push({ x, y: o[0], d, h, r: h * (.17 + .05 * h1(i, 35)), w: (Math.min(.55, Math.pow((h || 12) / d, 1.9)) + .010) * (Math.abs(x) - h * .2 > (st.kx - .06) * .80 * d ? .02 : 1) });
  }
  let c = 0; for (const t of T) { c += t.w; t.c = c; } T.total = c; return T;
}
// ---- the one tree
export const TREE = { x: -6.4, d: 58, h: 27 };
const LIMBS = (() => { const L = []; const grow = (p, a, len, r, lv, id) => {
  const q = [p[0] + a[0] * len, p[1] + a[1] * len, p[2] + a[2] * len]; L.push({ p, q, r, r2: r * .66, lv, len });
  if (lv >= 6) return; const n = lv === 0 ? 5 : lv < 3 ? 3 : 2;
  for (let k = 0; k < n; k++) { const t = (k + h1(id, 40 + k) * .9) / n * TAU + lv * 1.3, sp = lv === 0 ? .95 : .80; let b = [a[0] + Math.cos(t) * sp, a[1] * .75 + .10 + .30 * h1(id, 50 + k) - (lv > 2 ? .16 : 0), a[2] + Math.sin(t) * sp * .8]; const l = Math.hypot(...b); b = b.map(v => v / l); grow(q, b, len * (lv ? .74 : .82) * (.82 + .30 * h1(id, 45 + k)), r * .60, lv + 1, (id * 5 + k + 1) % 100003); }
}; grow([0, 0, 0], [.03, 1, 0], 5.6, .70, 0, 1); let c = 0; for (const l of L) { c += l.len * (l.lv < 2 ? 2.4 : 1); l.c = c; } L.total = c; return L; })();
const TIPS = LIMBS.filter(l => l.lv >= 4);
const pickC = (A, t) => { let a = 0, b = A.length - 1; t *= A.total; while (a < b) { const m = (a + b) >> 1; if (A[m].c < t) a = m + 1; else b = m; } return A[a]; };

// ---- far ridges, one behind another; low and plain at first, then the kind that goes with the land. Heights as h/d
export const RIDGES = [235, 290, 350, 415];
export function ridgeAt(st, k, dx) {
  const L = st.step >= 1 ? st.a.land : null, sx = palSun(st), q = Math.abs(dx - sx * .8), open = ss(.0, .34, q), w = n2(dx * 5 + k * 13.7, k * 3.1), v = n2(dx * 13 + k * 7.7, 9), f = n2(dx * 41 + k * 5, 21), g = 1 - Math.abs(n2(dx * 7 + k * 21, 33)) * 1.7;
  if (!L) return [.022, .030, .038, .048][k] * (.7 + .8 * w + .3 * v);
  if (L === 'sea') return k < 2 ? -.03 : (k === 2 ? .040 : .058) * ss(.10, .50, k === 2 ? -dx - .02 : q) * (1 + .9 * w + .5 * v + .12 * f) - .004;
  if (L === 'plain') return [.024, .036, .050, .070][k] * (.45 + .55 * open) * (1 + .9 * w + .35 * v + .06 * f);
  if (L === 'forest') return [.060, .090, .125, .165][k] * (.30 + .70 * open) * (1 + .8 * w + .4 * v + .10 * f);
  return [.11, .16, .215, .28][k] * (.22 + .78 * open) * (.55 + .75 * g + .3 * v + .16 * f);
}
const palSun = st => LIGHT[st.day.part].x + ((st.day.key || 0) - 2) * .008;
// ---- stones, islets, round trees: where the small things stand. s: the step they come with
export function things(st, F) {
  const O = [], o = [0, 0, 0, 0], L = st.step >= 1 ? st.a.land : null; if (!L) return O; const root = st.step >= 5 && st.a.way === 'root', deep = st.step >= 5 && st.a.way === 'deep';
  const free = (x, d, r) => !(st.step >= 4 && Math.abs(x - course(st, d)) < RIV[st.a.outlet].w * 1.25 + r) && !(root && Math.hypot(x - TREE.x, d - TREE.d) < 9 + r);
  const add = (t, sx, d, r, h, s, extra = {}) => { const x = sx * d; F.at(x / F.X(d), vOf(d), o); if (Math.abs(x) < F.X(d) && !(t === 'rock' && o[0] > (L === 'sea' ? 1.2 : 7))) O.push({ t, x, d, y: o[0], r, h, s, ...extra }); };
  if (L === 'sea') { // stacks and skerries, near ones low in a corner
    for (const [sx, d, r, h] of [[-.27, 19, .9, .8], [-.215, 21, .55, .45], [-.33, 24, 1.3, 1.6], [.30, 27, .7, .5], [-.25, 62, 2.0, 4.6], [-.20, 66, 1.0, 1.8], [-.34, 70, 2.6, 6.5], [.33, 92, 1.7, 2.6], [-.13, 128, 1.6, 2.4], [-.16, 134, 2.7, 6.2], [.02, 210, 3.2, 3.6]]) add('rock', sx, d, r, h, 1);
  } else {
    const n = { forest: 16, mountain: 30, plain: 12 }[L]; for (let i = 0; i < n; i++) { const d = 13 + 60 * Math.pow(h1(i, 110), 1.6), sx = (h1(i, 111) * 2 - 1) * .44, r = (.35 + 1.0 * Math.pow(h1(i, 112), 2.5)) * (L === 'mountain' ? 1.5 : 1); if (free(sx * d, d, r)) add('rock', sx, d, r, r * (.6 + .5 * h1(i, 113)), 1); }
    if (L === 'plain') for (let i = 0; i < 26; i++) { const c = i % 6, d = [46, 64, 88, 120, 160, 205][c] * (1 + .16 * (h1(i, 114) - .5)), sx = [-.30, .24, -.15, .31, -.24, .13][c] + (h1(i, 115) - .5) * .13, h = 4.2 + 3.6 * h1(i, 116); if (free(sx * d, d, 3) && !(deep && d > 76 && d < 205)) add('round', sx, d, h * .46, h, 1); }
  }
  if (st.step >= 4) for (let i = 0; i < 26; i++) { // stones along the bank, a few in the stream
    const d = 12 + 80 * Math.pow(h1(i, 120), 1.7), r = RIV[st.a.outlet], sg = h1(i, 121) < .5 ? -1 : 1, off = r.w * (i % 5 ? 1.15 + .5 * h1(i, 122) : .55), x = course(st, d) + sg * off, q = .22 + .55 * h1(i, 123) ** 2; if (Math.abs(x / d) < .5 && (L !== 'sea')) add('rock', x / d, d, q * (1 + d * .008), q * .7, 4); }
  if (deep) for (let i = 0; i < 14; i++) { const d = 70 + 26 * h1(i, 133), sg = i % 2 ? 1 : -1, r = .7 + 1.8 * h1(i, 134) ** 2; add('rock', sg * (8 + 9 * h1(i, 135)) / d, d, r, r * .9, 5); }
  return O;
}
// ---- bodies. Per corner: x, height before, height now, z | normal, tone | kind, aux.  kind 0 ground (aux: shade lying on it) 1 fir 2 stone 3 bark 4 far ridge 5 leaves
export function* solids(st, F, prevF, T) {
  const V = [], I = []; let K = 0, X = 0; const v = (x, y0, y, d, nx, ny, nz, w) => { V.push(x, y0, y, -d, nx, ny, nz, w, K, X); return V.length / 10 - 1; };
  const lo = .12, pal = palette(st), sx = pal.uSun[0], on = pal.uSun[3], sh = F.sh = new Float32Array(GX * GD), long = [2.6, 1.25, 2.8, 1.5, 1.8][st.day.part], O = F.things = things(st, F);
  // shade thrown towards the eye, away from the light
  const cast = (x, d, h, r, base = .1) => { const len = h * long, j0 = Math.max(0, Math.floor(vOf(Math.max(D0, d - len)) * (GD - 1))), j1 = Math.min(GD - 1, Math.ceil(vOf(d + r) * (GD - 1))); for (let j = j0; j <= j1; j++) { const dd = dist(j / (GD - 1)), t = clamp((d - dd) / len), xc = x - sx * (d - dd), w = r * (base + (1 - base) * Math.pow(1 - t, .7)) + .12, W = F.X(dd), i0 = Math.max(0, Math.floor(((xc - w * 1.5) / W + 1) / 2 * (GX - 1))), i1 = Math.min(GX - 1, Math.ceil(((xc + w * 1.5) / W + 1) / 2 * (GX - 1))); for (let i = i0; i <= i1; i++) { const q = Math.abs((i / (GX - 1) * 2 - 1) * W - xc) / w, a = (1 - ss(.55, 1.4, q)) * (1 - .55 * t); const k = j * GX + i; if (a > sh[k]) sh[k] = a; } } };
  if (on) { for (const t of T) if (t.h && t.d < 170) cast(t.x, t.d, t.h, t.r * .62); for (const t of O) if (t.t === 'round') cast(t.x, t.d, t.h, t.r, .6); else if (st.a.land !== 'sea') cast(t.x, t.d, t.h, t.r); if (st.step >= 5 && st.a.way === 'root') { cast(TREE.x, TREE.d, 9, 1.0, .9); for (let k = 0; k < 9; k++) cast(TREE.x + (k - 4) * 2.6, TREE.d - 9 - 3 * Math.abs(Math.sin(k * 2.3)), 8, 2.1, 1); } }
  yield; for (let j = 0; j < GD; j++) { if (j % 49 === 48) yield; const d = dist(j / (GD - 1)), w = F.X(d); for (let i = 0; i < GX; i++) { const k = j * GX + i, nx = F.NX[k], nz = F.NZ[k], x = (i / (GX - 1) * 2 - 1) * w; X = sh[k]; v(x, (prevF ? prevF.H[k] : 0) - lo, F.H[k] - lo, d, nx, Math.sqrt(Math.max(.01, 1 - nx * nx - nz * nz)), nz, st.a.land === 'sea' && st.step >= 1 ? ss(-.05, .55, F.H[k]) : 1 - riverAt(st, x, d)); } }
  yield; for (let j = 0; j < GD - 1; j++) for (let i = 0; i < GX - 1; i++) { const k = j * GX + i; I.push(k, k + 1, k + GX, k + 1, k + GX + 1, k + GX); }
  K = 4; const RN = 200, was0 = prevF && prevF.st, rw = st.kx + .06;
  RIDGES.forEach((d, k) => { X = k / 3; const a0 = V.length / 10; for (let i = 0; i <= RN; i++) { const dx = (i / RN * 2 - 1) * rw, h = ridgeAt(st, k, dx), h0 = was0 ? ridgeAt(prevF.st, k, dx) : h, e = .004, s = (ridgeAt(st, k, dx + e) - ridgeAt(st, k, dx - e)) / (2 * e), l = 1 / Math.hypot(s, 1), y = EYE + h * d, y0 = EYE + h0 * d; v(dx * d, -9, -9, d, -s * l, l, .3, 0); v(dx * d, y0, y, d, -s * l, l, .3, 1); } for (let i = 0; i < RN; i++) { const a = a0 + i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
  yield; const grown = prevF && prevF.hadTrees; K = 1; let tk = 0;
  for (const t of T) if (t.h) { if (++tk % 60 === 0) { yield; K = 1; }
    const near = t.d < 60, tiers = near ? 9 : 5, sd = near ? 11 : 6, b0 = t.y - .5, id = (t.x * 53) | 0; X = h1(id, 95);
    for (let q = 0; q < tiers; q++) { const y0 = t.y + t.h * (.07 + .88 * q / tiers), y1 = t.y + t.h * Math.min(1, .07 + .88 * (q + 1.75) / tiers), r = t.r * Math.pow(1 - q / tiers, .82) * .56, f0 = q / tiers, a = v(t.x, grown ? y1 : b0, y1, t.d, 0, .8, .6, f0 + .3), st0 = V.length / 10;
      for (let s = 0; s < sd; s++) { const g = s / sd * TAU + q * .7, j = .70 + .6 * h1(id + q * 31 + s * 7, 96), cx = Math.cos(g), sz = Math.sin(g), y = y0 - (j - 1) * t.r * .35; v(t.x + cx * r * j, grown ? y : b0, y, t.d - sz * r * j, cx * .95, .15, sz * .95, f0); }
      for (let s = 0; s < sd; s++) I.push(a, st0 + s, st0 + (s + 1) % sd); }
  }
  // lumps: stones, crowns of leaves
  const lump = (x, y, d, rx, ry, seed, flat, was, A = 9, B = 5, base = null) => { const a0 = V.length / 10, b0 = base === null ? y - ry * 1.4 : base; for (let j = 0; j <= B; j++) for (let s = 0; s < A; s++) { const la = (j / B - .5) * Math.PI, lo = s / A * TAU, cl = Math.cos(la), nx = Math.cos(lo) * cl, nz = Math.sin(lo) * cl, ny = Math.sin(la), k = 1 + flat * (n3(nx * 1.4 + seed * 3.1, ny * 1.4 + seed, nz * 1.4) * 1.5), yy = y + ny * ry * k; v(x + nx * rx * k, was ? yy : b0, yy, d - nz * rx * k, nx, ny, nz, clamp(ny * .5 + .5)); } for (let j = 0; j < B; j++) for (let s = 0; s < A; s++) { const a = a0 + j * A + s, b = a0 + j * A + (s + 1) % A; I.push(a, b, a + A, b, b + A, a + A); } };
  const tube = (p, q, r0, r1, sd, was, base) => { const a0 = V.length / 10; for (const [c, r] of [[p, r0], [q, r1]]) for (let s = 0; s < sd; s++) { const g = s / sd * TAU, cx = Math.cos(g), sz = Math.sin(g); v(c[0] + cx * r, was ? c[1] : base, c[1], c[2] - sz * r, cx, .15, sz, .5); } for (let s = 0; s < sd; s++) { const n = (s + 1) % sd; I.push(a0 + s, a0 + n, a0 + sd + s, a0 + n, a0 + sd + n, a0 + sd + s); } };
  yield; O.forEach((t, i) => { const was = prevF && prevF.st.step >= t.s && prevF.st.a.land === st.a.land; X = h1(i, 97);
    if (t.t === 'rock') { K = 2; const near = t.d < 40; lump(t.x, t.y + t.h * .12, t.d, t.r, t.h, i, t.h > t.r * 1.4 ? .2 : .30, was, near ? 13 : 10, near || t.h > 3 ? 9 : 5); }
    else { K = 3; tube([t.x, t.y - .3, t.d], [t.x, t.y + t.h * .5, t.d], t.h * .035, t.h * .022, 5, was, t.y - .5); K = t.bloom && st.day.season !== 3 ? 6 : 5; for (let k = 0; k < 4; k++) lump(t.x + (h1(i * 9 + k, 98) - .5) * t.r * 1.25, t.y + t.h * ((t.bloom ? .22 : .46) + .30 * h1(i * 9 + k, 99)), t.d + (k - 1.5) * .3, t.r * (.52 + .22 * h1(i * 9 + k, 94)), t.r * (.40 + .16 * h1(i * 9 + k, 93)), i * 5 + k, .22, was, 8, 5, t.y); } });
  yield; if (st.step >= 5 && st.a.way === 'root') { if (st.day.season !== 3) { K = 6; X = .5; LIMBS.forEach((l, i) => { if (l.lv === 4) { const g = h1(i, 175), r = .95 + .75 * g; lump(TREE.x + l.q[0], 1.2 + l.q[1] + .35, TREE.d + l.q[2], r * 1.25, r * .66, i * .7, .24, st.landed, 12, 7, .3); } }); }
    K = 3; X = .5; const o = [TREE.x, 1.2, TREE.d]; for (const l of LIMBS) if (l.lv < 6) tube([l.p[0] + o[0], l.p[1] + o[1], l.p[2] + o[2]], [l.q[0] + o[0], l.q[1] + o[1], l.q[2] + o[2]], l.r * (l.lv ? .9 : 1.25), l.r2 * .9, l.lv < 2 ? 9 : l.lv < 4 ? 5 : 3, st.landed, 0); }
  return [new Float32Array(V), new Uint32Array(I)];
}

const RAINBOW = [[1, .30, .10], [1, .62, .16], [.98, .92, .40], [.40, .95, .50], [.16, .80, .78], [.10, .62, .74]];

// a way up the near face, found by feel: legs of uneven length, some steep, some almost level. For each height, the first ground that high
const LEGS = (() => { const L = [[0, .1]]; let t = 0, k = 0, sg = 1; while (t < 1) { t += (.055 + .13 * h1(k, 140)) * (1 - .45 * t); L.push([Math.min(t, 1), sg * (.18 + .82 * h1(k, 141)) + .35 * (h1(k, 142) - .5)]); if (h1(k, 143) < .8) sg = -sg; k++; } return L; })();
function trail(F, id, sl) {
  const T = F.trail || (F.trail = new Map()); let r = T.get(id); if (r) return r; const o = [0, 0, 0, 0], t = .05 + .95 * id / 1500; let k = 0; while (k < LEGS.length - 2 && LEGS[k + 1][0] < t) k++; const a0 = LEGS[k], b0 = LEGS[k + 1], f = clamp((t - a0[0]) / (b0[0] - a0[0])), off = mix(a0[1], b0[1], mix(f, f * f * (3 - 2 * f), .45)), w = 7.5 * sl * Math.pow(1 - t, .75), px = -.055 * 185 + off * w + 1.4 * n2(t * 9, 4) * (1 - t) + .5 * n2(t * 31, 8) * (1 - t), H = 78 * (.4 + .6 * sl) * t + 1; let d = 185 - 47 * sl, a = 0, b = 0;
  for (; d < 184; d += .5) { a = b; b = F.at(px / F.X(d), vOf(d), o)[0]; if (b >= H) break; } if (b > a && b >= H) d -= .5 * (b - H) / (b - a); r = [px, Math.min(b, H), d - .3]; T.set(id, r); return r;
}
export function* bakeWorld(N, st, P, C, F, T) {
  const pal = palette(st), o = [0, 0, 0, 0], step = st.step, A = st.a, sn = pal.uSun, land = step >= 1 ? A.land : null, lc = land ? pal.land : lerp3(GOLD, mul(pal.land, [1, 1, 1]), .55), winter = st.day.season === 3, night = pal.night, kx = st.kx;
  const LX = sn[0] * 2.2, LY = sn[1] * .8 + .16, LN = 1 / Math.hypot(LX, LY, 1), sun = pal.cSun, on = sn[3], EY = pal.cam[1], hor = lerp3(pal.cHor, [1, .95, .85], .35);
  // points whose part has not come yet lie on the ground, in the same long lines as the rest of it
  const seam = i => { const row = 70, rw = Math.round(h1(i, 12) * row), d = dist(clamp((rw + gauss(i, 5) * .05 + 1.5 * n2(h1(i, 11) * 5, rw * .13)) / row, .02, 1)), s = h1(i, 11) * 2 - 1, x = s * F.X(d); F.at(s, vOf(d), o); put(x, o[0], -d, .026 + .00052 * d, lerp3(lerp3(lc, sun, .25), PALE, step ? 0 : .7), 1, (.35 + .8 * Math.pow(h1(rw, 78), 1.6)) * (1 - .6 * o[3]) * (step ? (land === 'sea' ? .12 : .17) : .34)); };
  const day = !night, sea = land === 'sea', rocks = F.things.filter(t => t.t === 'rock'), rounds = F.things.filter(t => t.t === 'round'), S4 = st.day.season;
  const BLOOM = [[[1, .97, .88], [1, .80, .30], [1, .62, .46]], [[1, .98, .92], [1, .84, .26], [1, .46, .26]], [[1, .80, .36], [.95, .62, .22], [.98, .90, .70]], [[.95, .98, 1], [.86, .92, .98], [1, .96, .88]]][S4], LEAF = [[.62, .95, .40], [.30, .80, .36], [1, .58, .16], [.82, .92, 1]][S4], DARK = night ? [.55, .72, .85] : mul(lerp3(pal.cZen, [.05, .08, .1], .6), [.5, .55, .5]);
  for (let i = 0; i < N; i++) {
    if ((i & 2047) === 2047) yield i;
    const g = role(i), u = h1(i, 1), v = h1(i, 2), w = h1(i, 3), q = h1(i, 4);
    if (g === 0) {
      if (land === 'forest' && w < .62 || land === 'mountain' && w < .30) { // a tree
        const t = pickC(T, h1(i, 21)); if (!t.h) { put(t.x, t.y - 1, -t.d, .02, lc, 0, 0); wr(i, P, C); continue; }
        const tone = h1((t.x * 53) | 0, 95); const nb = t.d < 50 ? 84 : t.d < 90 ? 62 : 40, id = Math.floor(Math.pow(u, .8) * nb), up = 1 - (id + .3) / nb, e = Math.pow(q, .62), a = (id & 1 ? Math.PI : 0) + (h1(id + ((t.x * 53) | 0), 91) - .42) * (id & 1 ? -1 : 1) * 1.9, cx = Math.cos(a), sz = Math.sin(a), R = t.r * Math.pow(1 - up, .82) * (.86 + .3 * h1(id + ((t.x * 97) | 0), 90)) * 1.08, r = R * e;
        if (sz < -.55 || w < .05) { const y = h1(i, 5); put(t.x + gauss(i, 8) * .05 * t.r * (1 - y), t.y + t.h * (.55 + .47 * y), -t.d + t.r * .3, .03 + .0004 * t.d, lc, .6, sz < -.55 && w >= .05 ? 0 : .4); wr(i, P, C); continue; }
        const li = on * clamp(cx * clamp((sn[0] - t.x / t.d) * 7, -1, 1) * .75 + up * .25 + .1), y = t.y + t.h * (.15 + .85 * up) - r * .40 - Math.abs(gauss(i, 5)) * .05 * R + .14 * R * e * e;
        const c = winter ? lerp3(lc, [.94, .98, 1], e * .8) : lerp3([lc[0] * .40, lc[1] * .55, lc[2] * .60], lerp3(mul(lc, [.8, .92, .8]), PALE, .12 * tone), e);
        put(t.x + cx * r, y, -(t.d - sz * r), .017 + .00050 * t.d, lerp3(c, sun, li * .34), (.22 + .55 * e * e + .50 * li * e) * (.85 + .3 * sz), .34 + .46 * e + .3 * li);
      } else {
        let rw = 0; const row = land === 'forest' ? 104 : land === 'plain' ? 120 : 220, on1 = q < .92, blade = land === 'plain' ? w < .5 : land && !sea && w > .84;
        let vv = blade ? Math.pow(v, 1.15) * .52 : v; if (land === 'mountain') vv = Math.pow(v, .50); if (land === 'sea') vv = Math.pow(v, 1.15); if (on1 && !blade) vv = ((rw = Math.round(vv * row)) + gauss(i, 5) * .05 + 1.7 * n2(u * 4, rw * .06) + .5 * n2(u * 11, rw * .17)) / row;
        const d = dist(clamp(vv, .02, 1)), s = u * 2 - 1, x = s * F.X(d); F.at(s, clamp(vv, .02, 1), o); let y = o[0]; const nx = o[1], nz = o[2], ny = Math.sqrt(Math.max(.02, 1 - nx * nx - nz * nz));
        const riv = riverAt(st, x, d), shd = 1 - .62 * o[3];
        if (blade) { // thirty points to a blade of grass
          const B = Math.floor(h1(i, 21) * 1900), bv = .03 + .44 * Math.pow(h1(B, 1), .8), bd = dist(bv), bs = h1(B, 2) * 2 - 1, bx = bs * F.X(bd), rv = riverAt(st, bx, bd); F.at(bs, bv, o); const patch = ss(-.35, .5, n2(bx * .10, bd * .07));
          const bh = (land === 'plain' ? 1 : .55) * (1.3 + 2.6 * h1(B, 3)) * (.45 + .9 * patch) * (1 - rv), t = h1(i, 9), lean = (h1(B, 4) - .3) * .9; const c = lerp3(mul(lc, [.35, .5, .42]), lc, t), bk = on * Math.exp(-Math.pow((bx / bd - sn[0]) * 4, 2));
          put(bx + lean * t * t * bh * .7 + gauss(i, 12) * .012, o[0] + bh * t, -bd, .017 + .0006 * bd, lerp3(c, sun, t * bk * .8 + .15 * on * t), (1 - .5 * o[3]) * (.10 + .75 * Math.pow(t, 1.6) + .7 * bk * t), rv > .5 ? 0 : .66);
        } else {
          let li = Math.max(0, (nx * LX + ny * LY + nz * -1 * -.25) * LN) * on; const side = Math.max(0, nx * clamp((sn[0] - x / d) * 7, -1, 1)) * on, crest = clamp(Math.abs(nx) * .6 + ny * .15);
          let c = lc, k = (.20 + .26 * crest + .55 * li + .75 * side) * (on1 ? .35 + 1.25 * Math.pow(h1(rw, 78), 1.8) : .8), al = on1 ? .66 : .3;
          const tex = .18 + 1.25 * ss(-.45, .55, n2(x * .10 + 9, d * .05) + .4 * n2(x * .4, d * .12)); k *= tex * shd;
          if (land === 'mountain' && pal.cSnow[0] > .05 || winter && land !== 'sea') { const cap = winter && land !== 'mountain' ? .6 : ss(14, 42, y) * ss(.30, .62, ny); c = lerp3(c, [.95, .98, 1], cap); k *= 1 + cap * .5; }
          if (!land) { k = (.30 + .9 * Math.pow(h1(rw, 78), 1.6)) * (.4 + .6 * tex) + .5 * Math.exp(-Math.pow(x / d / kx * 1.6, 2)) * ss(20, 300, d); al = (on1 ? .42 : .06) * clamp(k); k = 1; c = lerp3(GOLD, PALE, .6); }
          if (land === 'sea') { k = (.30 + .5 * tex * h1(i, 6)) * (y > 1 ? .8 : 1); al = .5; c = lerp3(lc, hor, .35 * ss(20, 260, d)); }
          if (riv > .2 && land) { k *= 1 - .75 * riv; }
          c = lerp3(c, sun, clamp((li + side) * (land === 'sea' ? .12 : .45)));
          if (land && !sea) al *= .72; if (land) al *= clamp(k * 2.4); const lf = y > 4 ? 1.25 : 1; put(x, y, -d, (.026 + .00052 * d) * (h1(i, 7) > .985 ? 2 : 1), c, k * lf, al);
        }
      }
    } else if (g === 1) { // the sky
      const sky = step >= 2 ? A.sky : null, D = 380;
      if (!sky || (sky === 'mist' && w < .25)) { // the threads of the upper half, lifted into arches
        const n = 34, id = Math.floor(v * n), e0 = .035 + 1.05 * Math.pow((id + .5) / n, 1.5), dx = (u * 2 - 1) * (kx + .25), wa = n2(dx * 2.4 + id * .13, id * .21) * (.03 + e0 * .10), el = e0 * (1 - (step ? .55 : .95) * Math.pow(dx / (kx + .3), 2)) + wa * (step ? 1 : .6) + gauss(i, 5) * .0009, run = ss(-.3, .5, n2(id * 5.3, dx * 5));
        put(dx * D, EY + el * D, -D, step ? .20 : .27, lerp3(hor, GOLD, step ? .3 : .75), 1, (.22 + .85 * Math.pow(h1(id, 77), 1.6)) * (.25 + .75 * run) * (sky ? .3 : step ? .45 : 1.35));
      } else if (sky === 'clear') {
        if (night) { const m = h1(i, 5), big = Math.pow(h1(i, 6), 40), dx = (u * 2 - 1) * (kx + .1), el = .01 + 1.05 * v; const band = Math.exp(-Math.pow((el - .62 - dx * .9) * 4.5, 2)) * (.5 + .5 * fbm(dx * 6, el * 6, 3) * 2); const keep = w < .16 + .5 * band; put(dx * D, EY + el * D, -D, .20 + .75 * big, m < .2 ? [1, .86, .66] : [.80, .92, 1], 1, keep ? .16 + .9 * big + .3 * Math.pow(m, 6) : 0); }
        else { // high, combed, thin
          const n = 40, id = Math.floor(v * n), dx = (u * 2 - 1) * (kx + .15), e0 = .16 + .62 * (id + .5) / n, el = e0 + .10 * dx + .035 * n2(dx * 2.2 + id * .07, id * .11) + .012 * n2(dx * 7, id * .3) + gauss(i, 5) * .0011, run = ss(.02, .5, n2(id * .23 + 5, dx * 2.1 + id * .05)) * ss(-.3, .3, n2(id * 5.1, dx * 9)); put(dx * D, EY + el * D, -D, .21, lerp3(sun, [.95, .98, 1], .7), 1, run * (.25 + .75 * Math.pow(h1(id, 43), 1.5)) * .8); }
      } else if (sky === 'rain') {
        if (w < .80) { const two = w > .66, t = two ? 1 - v : v, R = (kx < .7 ? .262 : .36) + (1 - t) * .052 + (two ? .085 : 0), a = u * Math.PI, z = t * 5.999, k = z | 0, f = z - k, c = lerp3(RAINBOW[k], RAINBOW[Math.min(5, k + 1)], f), jt = gauss(i, 5) * .0022; const cx = .0; put((cx + Math.cos(a) * (R + jt)) * D, EY + (-.012 + Math.sin(a) * (R + jt) * 1.16) * D, -D, .23, night ? lerp3(c, [.8, .92, 1], .62) : c, 1, (two ? .22 : .55) * (.4 + .6 * h1(i, 6)) * ss(0, .35, Math.sin(a) + .2)); }
        else { const x = (u * 2 - 1), d = 30 + 200 * v, n = 7; put(x * d * kx, .0 + 75 * Math.pow(h1(i, 5), 1.2), -d, .025 + .0004 * d, hor, 1, 0); }
      } else if (sky === 'mist') {
        const n = 9, id = Math.floor(v * n), d = 34 * Math.pow(1.31, id), dx = (u * 2 - 1) * (kx + .12), x = dx * d, y = 1.2 + id * .75 + (1.2 + .012 * d) * (n2(x * 9 / d + id * 7, id * 3.1) * 1.6) + gauss(i, 5) * (.35 + .008 * d), run = ss(-.35, .45, n2(dx * 5 + id * 11, id * 1.7));
        put(x, y, -d - gauss(i, 8) * 3, .050 + .0011 * d, lerp3(hor, [.94, .97, .98], .5), 1, .46 * run * (.35 + .65 * q));
      } else {
        const n = 26, id = Math.floor(v * n), dx = (u * 2 - 1) * (kx + .15), el = .42 + .5 * (id + .5) / n + .05 * n2(dx * 2.2, id * .11) + gauss(i, 5) * .0011, run = ss(.0, .5, n2(id * .3, dx * 3)); put(dx * D, EY + el * D, -D, .2, hor, 1, run * .3); // the clouds themselves are painted, not strung
      }
    } else if (g === 2) { // what stands at the end of the way
      if (step < 5) seam(i);
      else if (A.way === 'high') { // a path of light up the one summit
        if (w < .42) { const id = Math.floor(u * 1500), [px, py, pd] = trail(F, id, SL(land)); put(px + gauss(i, 5) * .30, py + .5 + gauss(i, 8) * .2, -pd, .052, lerp3(sun, PALE, .45), .9, .42 * ss(0, .12, u) * ss(-.22, .22, n2(u * 17, 3)) * (1 - .3 * u)); }
        else { const a = v * TAU, rad = 50 * SL(land) * Math.pow(u, 1.4), px = -.055 * 185 + Math.cos(a) * rad, pd = 185 - Math.sin(a) * rad * 1.2, h = F.at(px / F.X(pd), vOf(pd), o)[0]; const li = Math.max(0, o[1] * Math.sign(sn[0] + .055)); put(px, h + .15, -pd, .12, lerp3(pal.land, sun, li), .4 + li, .55 + .4 * li); }
        if (w > .80) { const a = v * TAU, r = (30 + 34 * h1(i, 5)) * SL(land), y = 34 * (.4 + .6 * SL(land)) + 5 * n2(a * 2.2, 3) + gauss(i, 8) * 2.2 * (.4 + n2(a * 3, 8) + .5), px = -.055 * 185 + Math.cos(a) * r, d = 185 - Math.sin(a) * r * .9; put(px, y, -d + (Math.sin(a) > 0 ? 0 : 0), .22, lerp3(hor, [1, .99, .95], .5), 1, .30 * ss(-.35, .4, n2(a * 2.5 + 4, 1))); } // a belt of cloud round its waist
      } else if (A.way === 'far') { // light on the edge of each long spur, and mist lying between them
        const k = Math.floor(v * 6), sg = k % 2 ? -1 : 1, dk = 50 * Math.pow(1.46, k), t = Math.pow(h1(i, 5), .8); let x = sg * dk * (.02 + .44 * t), d = dk * (1 + .16 * n2(x / dk * 5 + k * 3, 7)) + gauss(i, 8) * dk * (w < .4 ? .02 : .10); if (w < .75) { F.at(x / F.X(d), vOf(d), o); put(x, o[0] + .1, -d, .03 + .00055 * d, lerp3(lc, sun, w < .4 ? .8 : .45), w < .4 ? 1 : .55, (w < .4 ? .75 : .38) * ss(.0, .1, t)); }
        else { x = (u * 2 - 1) * dk * kx; d = dk * 1.22; put(x, 1.2 + dk * .012 * (1 + 2 * n2(x / dk * 8, k * 3)) + gauss(i, 8) * dk * .010, -d, .05 + .0011 * d, lerp3(hor, [1, 1, .97], .4), 1, .13 * ss(-.3, .4, n2(x / dk * 6 + k * 7, 4))); }
      } else if (A.way === 'deep') { // light runs down both walls, and water off one of them
        if (w < .22) { const x0 = -11.5, d = 84.5, t = Math.pow(h1(i, 5), .8), top = 27, y = top * (1 - t) + .3, sp = (.35 + 1.5 * t * t) * gauss(i, 8) * .8; put(x0 + sp + .4 * n2(t * 4, 2), y, -d + 2.5 * t + .9, .055, lerp3(hor, [1, 1, 1], .75), 1, .62 * (.5 + .5 * h1(Math.floor((sp + 3) * 9), 77))); wr(i, P, C); continue; }
        const sg = v < .5 ? -1 : 1, d = 84 + 70 * Math.pow(u, 1.3), ax = 7 + 26 * Math.pow(h1(i, 5), 1.6); const x = sg * ax, h = F.at(x / F.X(d), vOf(d), o)[0], nn = n2(x * .5, h * .06 + d * .2); put(x, h + .2, -d, .06 + .0004 * d, lerp3(lc, sun, .35 + .5 * on * clamp(.5 - sg * (sn[0] * 3))), .35 + .8 * ss(.1, .5, nn + .15), .34 * ss(3, 9, h) + .5 * ss(.0, .5, nn + .1) * ss(3, 9, h));
      } else { // one great tree
        const X = TREE.x, Y = 1.2, D = TREE.d;
        if (w < .24) { const l = pickC(LIMBS, h1(i, 21)), t = u, a = v * Math.PI, r = mix(l.r, l.r2, t) * (l.lv ? .95 : 1.25 + 1.6 * Math.pow(1 - t, 6)), cx = Math.cos(a), li = clamp(cx * Math.sign(sn[0] - X / D)); put(X + mix(l.p[0], l.q[0], t) + cx * r, Y + mix(l.p[1], l.q[1], t), -(D + mix(l.p[2], l.q[2], t)) + Math.sin(a) * r, .05, lerp3([.62, .44, .28], sun, .3 + .6 * li), .35 + li, .5 + .3 * li); }
        else if (w < .29) { const id = Math.floor(v * 13), a = id / 13 * TAU + .3, r = 1.2 + 12 * Math.pow(u, 1.2), b = a + .5 * n2(r * .3, id * 3) ; const x = X + Math.cos(b) * r, d = D - Math.sin(b) * r * .8; put(x + gauss(i, 5) * .06, F.at(x / F.X(d), vOf(d), o)[0] + .25 * (1 - u), -d, .055, lerp3(sun, PALE, .3), 1, .8 * (1 - u * .8)); }
        else if (w < .37) { const a = v * TAU, r = 3 + 13 * Math.sqrt(u), x = X + Math.cos(a) * r, d = D - Math.sin(a) * r, fall = h1(i, 6) < .12; F.at(x / F.X(d), vOf(d), o); put(x, fall ? 3 + 10 * h1(i, 7) : Math.max(o[0], -.2) + .15, -d, .062, lerp3([[1, .97, .9], [.5, .9, .4], [1, .55, .14], [.9, .96, 1]][S4], sun, .2), 1, .7 * (1 - .5 * u)); } // what has come down
        else { const l = TIPS[Math.floor(h1(i, 22) * TIPS.length)], R = 1.55 * Math.pow(u, .4), a = v * TAU, z = h1(i, 5) * 2 - 1, m = Math.sqrt(1 - z * z), nx = Math.cos(a) * m, tt = h1(i, 6), x = mix(l.p[0], l.q[0], tt) + nx * R, y = mix(l.p[1], l.q[1], tt) + z * R * .75, zz = mix(l.p[2], l.q[2], tt) + Math.sin(a) * m * R; const LF = [[.98, .93, .86], [.45, .95, .42], [1, .52, .12], [.86, .95, 1]][st.day.season], li = clamp(.45 + (x / 13) * Math.sign(sn[0] - X / D) * .5 + (y - 16) / 22); put(X + x, Y + y, -(D + zz), .105, lerp3(S4 === 0 ? lerp3(LF, [1, .80, .72], h1(i, 8) * h1(i, 9) * 1.6) : lerp3(LF, mul(LF, [.6, .75, .6]), h1(i, 8) * .8), sun, li * .25), (winter ? .4 : .72) + .55 * li, winter ? .34 : .9); }
      }
    } else if (g === 3) { // the river
      if (step < 4) seam(i);
      else { const r = RIV[A.outlet], k = Math.floor(v * r.n), d = dist(.01 + (vOf(RMAX(st)) - .015) * Math.pow(u, 1.3)), x = thread(st, k, d) + gauss(i, 5) * (.018 + .0009 * d) * (r.p > 1 ? 4.5 + 3 * n2(d * .12, k) : 1), tn = r.p > 1 ? .8 : Math.pow(h1(k, 66), 1.3) * (1 - .75 * Math.abs((k + .5) / r.n * 2 - 1)), y = Math.max(-.2, F.at(clamp(x / F.X(d), -1, 1), vOf(d), o)[0]) + .12;
        put(x, y, -d, (.026 + .0006 * d) * (h1(i, 7) > .975 ? 1.9 : 1), lerp3(lerp3(hor, sun, .55), PALE, tn), 1, (.22 + .60 * tn) * (r.p > 1 ? .62 * ss(-.35, .15, n2(d * .22 + k * 9, Math.floor(h1(i, 9) * 4) + k * 5)) : .8) * (1 - ss(RMAX(st) * .55, RMAX(st) * .95, d))); }
    } else if (g === 4) { // the light
      if (step < 3) seam(i);
      else { const D = 800, [X, Y, R] = sn, n = A.nature, wv = lerp3(sun, [1, .97, .9], .5); let dx, dy, al = .5, sz = .42;
        if (n === 'grow') { const id = Math.floor(v * 31), a = (id + .5) / 31 * Math.PI, L = .07 + .34 * Math.pow(h1(id, 51), 1.5) + .12 * Math.sin(a), r = R * 1.25 + L * u; dx = Math.cos(a) * r; dy = Math.sin(a) * r; al = .52 * Math.pow(1 - u, 1.5); dx += gauss(i, 5) * .0016 * (1 + 2 * u); }
        else if (n === 'warm') { const r = R * (1.0 + 2.2 * Math.pow(u, 1.5)), a = v * TAU; dx = Math.cos(a) * r; dy = Math.sin(a) * r; al = .30 * Math.pow(1 - u, 1.6); }
        else if (n === 'steady') { const a = u * TAU, r = R * (4.2 + 1.1 * v * v) + gauss(i, 5) * .0014; dx = Math.cos(a) * r; dy = Math.sin(a) * r; al = .26 * (1 - .8 * v) * (.45 + .55 * ss(-.3, .3, n2(Math.cos(a) * 2 + 9, Math.sin(a) * 2))); }
        else if (n === 'sharp') { const t = u * 2 - 1, s = Math.sign(t) * Math.pow(Math.abs(t), 1.7), vert = v < .42; dx = vert ? 0 : s * .17; dy = vert ? s * .10 : 0; const jt = gauss(i, 5) * .0011 * (1.8 - 1.5 * Math.abs(t)); if (vert) dx += jt; else dy += jt; al = .95 * Math.pow(1 - Math.abs(t), .8); }
        else { const a = v * TAU, r = R * (1.02 + (.22 + .9 * ss(.0, .5, n2(Math.cos(a) * 2.2 + 4, Math.sin(a) * 2.2))) * Math.pow(u, 1.8)); dx = Math.cos(a + u * .25) * r; dy = Math.sin(a + u * .25) * r; al = .28 * Math.pow(1 - u, 1.2); }
        const el = Y + dy; put((X + dx) * D, EY + el * D, -D, sz, wv, 1, el < .002 ? 0 : al); }
    } else if (g === 6) { // the small things: near, half-way and far, each come with its own answer. A point keeps its task from first to last
      const k = h1(i, 20), sg = q < .5 ? -1 : 1; const off = () => { seam(i); ca = 0; };
      if (k < .34) { if (!land) off();
        else if (sea) { const t = rocks[Math.floor(h1(i, 21) * rocks.length)], a = v * TAU, r = t.r * (1.02 + .55 * u * u) + .1 + .25 * Math.abs(gauss(i, 5)); put(t.x + Math.cos(a) * r * (1 + .2 * n2(a * 2, t.x)), .06, -t.d + Math.sin(a) * r * 1.3, .03 + .0006 * t.d, lerp3(hor, [1, 1, .97], .7), 1, .62 * (1 - .7 * u)); } // white water round the stones
        else { const id = Math.floor(h1(i, 21) * 64), cd = (8.5 + 34 * Math.pow(h1(id, 150), 1.5)) * (step >= 5 && A.way === 'high' ? 2.3 : 1), cs = (h1(id, 151) * 2 - 1) * .50, m = Math.floor(h1(i, 22) * 7), n = id * 7 + m, d = Math.max(7.2, cd + (h1(n, 152) - .5) * 3), x = cs * cd + (h1(n, 153) - .5) * 2.6; F.at(x / F.X(d), vOf(d), o); const h = (.45 + 1.15 * h1(n, 154)) * (step >= 5 && A.way === 'high' ? 1.7 : 1), le = (h1(n, 155) - .5) * .7, bad = riverAt(st, x, d) > .3 || Math.abs(cs) < .05 || winter && h1(n, 158) < .6, tn = BLOOM[Math.floor(h1(id, 156) * 3)], hd = q < .60;
          if (hd) { const a = v * TAU, r = .12 * Math.sqrt(u) * (.6 + .8 * h1(n, 157)); put(x + le * h + Math.cos(a) * r, o[0] + h + Math.sin(a) * r * .7, -d, .032 + .0006 * d, lerp3(tn, sun, .2 * on), (.55 + .45 * h1(i, 7)) * (1 - .4 * o[3]), bad ? 0 : .95); }
          else put(x + le * h * u * u, o[0] + h * u, -d, .020 + .0005 * d, mul(lc, [.8, .9, .8]), .3 + .6 * u, bad ? 0 : .6); }
      } else if (k < .46) { const r = Math.floor(v * 4), dx = (u * 2 - 1) * (kx + .05), h = ridgeAt(st, r, dx), sl = ridgeAt(st, r, dx + .006) - h, D = RIDGES[r]; put(dx * D, EYE + h * D + gauss(i, 5) * .10 - Math.abs(gauss(i, 8)) * .25, -D + .5, .10 + .0003 * D, lerp3(hor, sun, .5), .9, (sea && h < 0 ? 0 : 1) * (.16 + .8 * on * clamp(.35 + sl * 40 * Math.sign(dx - sn[0]) * -1))); }
      else if (k < .64) { if (rounds.length) { const t = rounds[Math.floor(h1(i, 21) * rounds.length)], b = Math.floor(h1(i, 22) * 4), id = F.things.indexOf(t), a = v * TAU, z = q * 2 - 1, m = Math.sqrt(1 - z * z), nx = Math.cos(a) * m, R = t.r * (.52 + .22 * h1(id * 9 + b, 94)) * (1 + .22 * u * u), Y = t.r * (.40 + .16 * h1(id * 9 + b, 93)) * (1 + .22 * u * u), x = t.x + (h1(id * 9 + b, 98) - .5) * t.r * 1.25 + nx * R, y = t.y + t.h * ((t.bloom ? .22 : .46) + .30 * h1(id * 9 + b, 99)) + z * Y, li = clamp(.35 + .5 * z + .5 * nx * Math.sign(sn[0] - t.x / t.d)); put(x, y, -t.d + Math.sin(a) * m * R, .030 + .0007 * t.d, lerp3(t.bloom ? BLOOM[0] : LEAF, sun, li * .35 * on), .35 + .8 * li, .45 + .5 * li); }
        else if (land === 'mountain') { const d = 120 + 90 * v, x = (u * 2 - 1) * d * kx; F.at(x / F.X(d), vOf(d), o); const y = 7 + 5 * n2(x * .05, d * .05) + gauss(i, 8) * 1.6; put(x, Math.max(y, o[0] * .0 + y), -d, .20, lerp3(hor, [1, 1, .97], .45), 1, .20 * ss(-.2, .45, n2(x * .035, d * .02 + 4))); } // cloud lying in the valleys
        else if (sea) { const d = 60 * Math.pow(6, v), x = (u * 2 - 1) * d * kx; put(x, .05, -d, .03 + .0005 * d, hor, 1, .5 * ss(.1, .5, n2(x / d * 5, d * .05))); } // bands of wind on the water
        else if (land === 'forest') { const d = 16 + 60 * v, id = Math.floor(u * 90), cs = (h1(id, 160) < .5 ? -1 : 1) * (.16 + .30 * h1(id, 161)), cd = 13 + 60 * Math.pow(h1(id, 162), 1.3), a = (Math.floor(v * 9) + .5) / 9 * Math.PI, r = (.7 + 1.0 * h1(id, 163)) * Math.pow(q, .7), x = cs * cd + Math.cos(a) * r; F.at(clamp(x / F.X(cd), -1, 1), vOf(cd), o); put(x, o[0] + Math.sin(a) * r * .75 + .35 * Math.sin(q * 3) - q * q * .35 + gauss(i, 5) * .02, -cd - Math.cos(a * 3) * .3, .022 + .0006 * cd, lerp3(lc, PALE, .15 * q), .35 + .6 * q, riverAt(st, x, cd) > .2 ? 0 : .7); } // fern
        else off();
      } else if (k < .70) { // birds
        const n = step < 2 ? 0 : { clear: 13, cloud: 9, rain: 6, mist: 7 }[A.sky], id = Math.floor(h1(i, 21) * 13); if (id >= n) off(); else { const side = sn[0] > .02 ? -1 : 1, a = Math.ceil(id / 2) * (id % 2 ? 1 : -1), D = 150, cx = side * .150 + a * .0155 + (h1(id, 171) - .5) * .008, cy = .235 - Math.abs(a) * .011 * (a > 0 ? 1 : .6) + (h1(id, 172) - .5) * .008, t = span(i) * 2 - 1, wd = 1.5 + .7 * h1(id, 173); put(cx * D + t * wd, EYE + cy * D + (.55 * Math.abs(t) - .30 * t * t) * wd * (.6 + .5 * h1(id, 174)), -D, .10 * (1.35 - Math.abs(t)), DARK, 1, 1.0); }
      } else if (k < .78) { if (step < 3) off(); // where the light falls: a road of it on the water, drops of it on the grass
        else if (sea) { const d = 14 * Math.pow(24, v), x = sn[0] * d + gauss(i, 5) * (.8 + d * .035); put(x, .1, -d, (.045 + .0007 * d), lerp3(sun, [1, 1, .95], .4), 1, .85 * (.3 + .7 * q)); }
        else { const d = 8 + 40 * Math.pow(v, 1.4), x = (sn[0] * .6 + (u * 2 - 1) * .40) * d; F.at(x / F.X(d), vOf(d), o); put(x, o[0] + .2 + 1.2 * q, -d, .034 + .0007 * d, lerp3(sun, [1, 1, .96], .5), 1, riverAt(st, x, d) > .2 || o[3] > .5 ? 0 : (h1(i, 7) < .10 ? .9 : 0)); }
      } else if (k < .90) { if (step < 4 || sea) { if (step < 4) off(); else { const d = 9 + 60 * v * v, x = course(st, d) + sg * RIV[A.outlet].w * (1 + .3 * u); put(x, .12, -d, .03 + .0006 * d, [1, 1, .97], 1, .4 * q); } } // reeds and rushes at the edge of the water
        else { const id = Math.floor(h1(i, 21) * 210), d = 8.5 + 46 * Math.pow(h1(id, 180), 1.5), s2 = h1(id, 181) < .5 ? -1 : 1, x = course(st, d) + s2 * RIV[A.outlet].w * (1.18 + .30 * h1(id, 182)) + (h1(id, 183) - .5) * .5, h = (.7 + 1.5 * h1(id, 184)) * (.35 + .9 * ss(-.2, .4, n2(d * .35 + s2 * 9, 6))), le = (h1(id, 185) - .5) * .8; if (Math.abs(x) > F.X(d)) off(); else { F.at(x / F.X(d), vOf(d), o); const hd = q > .72 && h1(id, 186) < .5; put(x + le * u * u * h * .6, o[0] + (hd ? h * (.86 + .16 * u) : h * u), -d, (hd ? .045 : .020) + .0006 * d, hd ? BLOOM[1] : lerp3(lc, sun, .25 * u * on), hd ? .8 : .3 + .75 * u, .78); } }
      } else { if (step < 5) off(); // birds going out over the ridges; motes in the shade of the tree; spray at the foot of the fall
        else if (A.way === 'far' || A.way === 'high') { const id = Math.floor(h1(i, 21) * 9), D = A.way === 'far' ? 230 : 160, a = Math.ceil(id / 2) * (id % 2 ? 1 : -1), t = span(i) * 2 - 1, wd = 2.0, cx = (A.way === 'far' ? -.035 : .10) + a * .013, cy = (A.way === 'far' ? .125 : .30) - Math.abs(a) * .009; put(cx * D + t * wd, EYE + cy * D + (.5 * Math.abs(t) - .28 * t * t) * wd, -D, .15 * (1.3 - Math.abs(t)), DARK, 1, .95); }
        else if (A.way === 'deep') { const a = u * Math.PI, r = 4.5 * Math.sqrt(q); put(-11 + Math.cos(a) * r, .5 + Math.sin(a) * r * .8, -80 + v * 3, .12, lerp3(hor, [1, 1, 1], .7), 1, .20 * (1 - q)); }
        else { put(TREE.x + (u * 2 - 1) * 15, 1.5 + 14 * v, -TREE.d + 14 * (q - .3), .06, lerp3(sun, BLOOM[0], .5), 1, h1(i, 7) < .16 ? .8 : 0); } }
    } else { // what drifts in the air of the season
      const c = [[1, .95, .88], [1, .9, .55], [1, .55, .16], [.95, .98, 1]][st.day.season]; put(u * 44, v * 26, -w * 50, [.055, .035, .07, .05][st.day.season] * (.7 + .6 * q), c, 1, h1(i, 5) < [.05, .03, .05, .12][st.day.season] * (st.day.part === 1 ? .45 : 1) * (step >= 1 ? 1 : 0) ? .7 : 0);
    }
    wr(i, P, C);
  }
}
