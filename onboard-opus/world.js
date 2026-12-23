// where every point of light stands, for each state of the world. One cloud of points; bake() only moves and recolours it.
// eye level is y = EYE, the ground is around y = 0, depth runs to -z.
export const EYE = 8, EGG_Z = 30, EGG_R = 7.3;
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
export const h1 = (i, k) => { let h = (Math.imul(i + 1, 374761393) + Math.imul(k + 1, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const gauss = (i, k) => (h1(i, k) + h1(i, k + 1) + h1(i, k + 2) - 1.5) * 1.1;
// ---- which part each point plays
export const G = { ground: 0, sky: 1, land: 2, river: 3, sun: 4, dust: 5 };
const ROLE = (() => { const a = []; const put = (g, n) => { for (let i = 0; i < n; i++) a.push(g); }; put(0, 28); put(1, 20); put(2, 5); put(3, 5); put(4, 3); put(5, 3); const o = []; for (let i = 0; i < 64; i++) o[(i * 37) % 64] = a[i]; return o; })();
export const role = i => ROLE[(i + (i >> 6) * 11) & 63];

const GOLD = [1, .74, .36], PALE = [1, .9, .66], DEEP = [.86, .46, .16];
let ox, oy, oz, os, cr, cg, cb, ca;           // one point being written
const put = (x, y, z, s, c, k, a) => { ox = x; oy = y; oz = z; os = s; cr = c[0] * k; cg = c[1] * k; cb = c[2] * k; ca = a; };

// ---- the chaos: thread wound round and round, three shells deep. Positions are about its own centre
function egg(i, g) {
  const u = h1(i, 1), v = h1(i, 2), w = h1(i, 3);
  let R = 1, bands = 120, br = 1;
  if (g === 2 || g === 3) { R = .66; bands = 60; br = .9; } else if (g === 4) { R = .34; bands = 34; br = 1.3; } else if (g === 0 && w < .2) { R = .82; bands = 84; br = .55; } else if (g === 5) { R = 1.25 + 2.2 * w * w; bands = 30; br = .3; }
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
  put(Math.cos(l2) * cx * r, Math.sin(l2) * r, Math.cos(l2) * sx * r, (g === 5 ? .02 : .024) * (.8 + .5 * h1(i, 10)) * (hot > 1 ? 2 : 1), c, 1, br * th * 1.05 * hot);
}
export function bakeEgg(N, P, C, from = 0, to = N) {
  for (let i = from; i < to; i++) { egg(i, role(i)); wr(i, P, C); }
}
function wr(i, P, C) {
  const p = i * 4; P[p] = ox; P[p + 1] = oy; P[p + 2] = oz; P[p + 3] = os;
  C[p] = clamp(cr) * 255; C[p + 1] = clamp(cg) * 255; C[p + 2] = clamp(cb) * 255; C[p + 3] = clamp(ca * .5) * 255;
}
