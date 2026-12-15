// 小满的 Innerscape — world, part one: the poster frame, then walk the cut up to her door. (scene from poster f/g): one straight cut up a spring mountain, noon light only on that line.
import * as THREE from '../vendor/three.module.js';
import { buildHouse, solidFrag, HOUSE, IN } from './house.js';
import { makeTextures } from './tex.js';

const PAGE0 = performance.now();
const Q = new URLSearchParams(location.search);
const qf = (k, d) => parseFloat(Q.get(k) || d);
const SCALE = qf('s', 1);
const W = Math.round(1080 * SCALE), H = Math.round(1920 * SCALE);
const NFRAMES = parseInt(Q.get('n') || '12');
const LINE = ['整座山', '只有这一条是直的'];
const DBGNAN = Q.has('dbgnan');   // ?dbgnan=1: guards off, bad pixels (NaN / Inf / negative / too hot) painted magenta, window.__nan() counts them

// ---------- utils ----------
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(20261212);
const rr = (a, b) => a + (b - a) * R();
function hash2(x, y) { let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y, o = 4) { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return s; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.a = []; this.cur = [0, 0]; this.aux = [0, 0, 0]; }
  v(p, n, c, uv, a) { a = a || this.aux; this.a.push(a[0], a[1], a[2]); this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.uv.push(uv ? uv[0] : this.cur[0], uv ? uv[1] : this.cur[1]); }
  tri(a, b, c, n, ca, cb, cc) { this.v(a, n, ca); this.v(b, n, cb || ca); this.v(c, n, cc || ca); }
  quad(a, b, c, d, col) { // a,b,c,d counter-clockwise; flat normal
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; const n = [nx / l, ny / l, nz / l];
    this.tri(a, b, c, n, col); this.tri(a, c, d, n, col);
  }
  box(x0, x1, y0, y1, z0, z1, col, topCol) {
    const P = (x, y, z) => [x, y, z], dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), dz = Math.abs(z1 - z0), keep = this.aux;
    this.aux = [dx >= dy && dx >= dz ? 0 : (dy >= dz ? 1 : 2), (x0 * 7.31 + y0 * 3.17 + z0 * 5.73) % 1, 3];   // which way the grain runs
    this.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), topCol || col); // top
    this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), col);           // bottom
    this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), col);           // +z
    this.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), col);           // -z
    this.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), col);           // +x
    this.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), col);           // -x
    this.aux = keep;
  }
  // extrude a convex polygon (x,y pairs, counter-clockwise seen from +z) from z0 to z1
  extr(poly, z0, z1, col, frontCol) {
    const n = poly.length;
    for (let i = 1; i < n - 1; i++) {
      this.tri([poly[0][0], poly[0][1], z1], [poly[i][0], poly[i][1], z1], [poly[i + 1][0], poly[i + 1][1], z1], [0, 0, 1], frontCol || col);
      this.tri([poly[0][0], poly[0][1], z0], [poly[i + 1][0], poly[i + 1][1], z0], [poly[i][0], poly[i][1], z0], [0, 0, -1], col);
    }
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; this.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], col); }
  }
  // cylinder along arbitrary axis from A to B
  cyl(A, B, r0, r1, seg, col, capCol) {
    const ax = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]); const len = ax.length(); ax.normalize();
    const t = Math.abs(ax.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(ax, t).normalize(), w = new THREE.Vector3().crossVectors(ax, u);
    const pt = (base, r, a) => [base[0] + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r, base[1] + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r, base[2] + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r];
    const nn = a => [u.x * Math.cos(a) + w.x * Math.sin(a), u.y * Math.cos(a) + w.y * Math.sin(a), u.z * Math.cos(a) + w.z * Math.sin(a)];
    const wr = Math.max(1, Math.round(6.2832 * r0)), sd = (A[0] * 3.7 + A[2] * 1.9) % 1, keep = this.aux;
    const cp = (r, a) => [Math.cos(a) * r, Math.sin(a) * r, 1 + sd * .5];
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832;
      const p00 = pt(A, r0, a0), p01 = pt(A, r0, a1), p10 = pt(B, r1, a0), p11 = pt(B, r1, a1);
      const s00 = [i / seg * wr + sd, sd * 3, 2], s01 = [(i + 1) / seg * wr + sd, sd * 3, 2], s10 = [s00[0], len + sd * 3, 2], s11 = [s01[0], len + sd * 3, 2];
      this.v(p00, nn(a0), col, null, s00); this.v(p11, nn(a1), col, null, s11); this.v(p10, nn(a0), col, null, s10);     // wound so the wall faces out (u, w, axis are right-handed)
      this.v(p00, nn(a0), col, null, s00); this.v(p01, nn(a1), col, null, s01); this.v(p11, nn(a1), col, null, s11);
      if (capCol) {
        const nB = [ax.x, ax.y, ax.z], nA = [-ax.x, -ax.y, -ax.z];
        this.v(B, nB, capCol, null, cp(0, 0)); this.v(p10, nB, capCol, null, cp(r1, a0)); this.v(p11, nB, capCol, null, cp(r1, a1));
        this.v(A, nA, capCol, null, cp(0, 0)); this.v(p01, nA, capCol, null, cp(r0, a1)); this.v(p00, nA, capCol, null, cp(r0, a0));
      }
    }
    this.aux = keep;
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aux', new THREE.Float32BufferAttribute(this.a, 3)); return g; }
}

// a felled tree's stump: tapered bole with bark that has thickness, buttress roots running into the soil, a cut face flush with the bole
// (axe: two chopped faces meeting in a ridge of torn fibre; saw: flat with a step at the hinge). Every low vertex sits on the ground under it.
const STUMPS = [];
function buildStump(g, x, z, rad, hh, S, axe, lite) {
  const sr = (a, b) => a + (b - a) * S(), NA = 18, TAU = 6.2832, sd = S();
  const kc = sr(.8, 1.08), CF = [.48 * kc, .37 * kc, .235 * kc], BK = [.15, .11, .08];
  const H = axe ? hh * 1.5 + .12 : hh * 1.1 + .04;
  let gmax = -1e9; for (let i = 0; i < 8; i++) gmax = Math.max(gmax, groundH(x + Math.cos(i * .785) * rad, z + Math.sin(i * .785) * rad));
  const Y = gmax + H;                                                                   // cut level: measured on the uphill side, so the downhill side stands taller
  const nr = 3 + Math.floor(S() * 3), roots = [], a0 = S() * TAU;
  for (let i = 0; i < nr; i++) roots.push({ a: Math.round((a0 + (i + sr(-.28, .28)) * TAU / nr) / (TAU / NA)) * TAU / NA, s: sr(.55, 1) });
  const lobe = a => { let v = 0; for (const r of roots) { const d = Math.abs(((a - r.a) % TAU + TAU * 1.5) % TAU - TAU / 2); v = Math.max(v, r.s * Math.exp(-(d / .36) * (d / .36))); } return v; };
  const bj = [], chip = [], ck = []; for (let i = 0; i < NA; i++) { bj.push(sr(-.014, .014)); chip.push(sr(0, .022)); ck.push(sr(.8, 1.2)); }
  const rp = (a, h, i) => { const l = lobe(a); return rad * (1 + .05 * Math.max(0, 1 - h / H)) + rad * (.2 + .75 * l) * Math.exp(-Math.max(h, 0) / (.08 + .07 * l)) + bj[i]; };
  const phi = S() * TAU, e1 = [Math.cos(phi), Math.sin(phi)], e2 = [-e1[1], e1[0]];
  const d0 = axe ? rad * sr(-.15, .3) : rad * sr(.25, .55), slA = sr(.55, .9), slB = sr(.18, .4), stepH = sr(.035, .07), t1 = sr(-.04, .04), t2 = sr(-.04, .04);
  const cut = (d, s) => Math.max(-(H - .08), axe ? (d > d0 ? -(d - d0) * slA : -(d0 - d) * slB) : (d <= d0 ? 0 : -Math.min(1, (d - d0) / .012) * stepH - (d - d0) * .08) + d * t1 + s * t2);
  const ytop = (px, pz) => { const dx = px - x, dz = pz - z; return Y + cut(dx * e1[0] + dz * e1[1], dx * e2[0] + dz * e2[1]); };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nz = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  // triangle with per-vertex data {p,n,c,uv,a}; wound so its face looks along the normals. n omitted = flat, facing `out`
  const tri = (A, B, C, out) => {
    let fn = nz(crs(sub(B.p, A.p), sub(C.p, A.p))); const ref = out || A.n;
    if (fn[0] * ref[0] + fn[1] * ref[1] + fn[2] * ref[2] < 0) { const t = B; B = C; C = t; fn = [-fn[0], -fn[1], -fn[2]]; }
    for (const V of [A, B, C]) g.v(V.p, V.n || fn, V.c, V.uv || [0, 0], V.a);
  };
  const quad = (A, B, C, D, out) => { tri(A, B, C, out); tri(A, C, D, out); };
  // --- bole and root flare
  const F = [0, .07, .18, .38, .68, 1], wr = Math.max(2, Math.round(TAU * rad * 1.5)), G = [];
  for (let i = 0; i < NA; i++) {
    const a = i * TAU / NA, ca = Math.cos(a), sa = Math.sin(a), r0 = rp(a, 0, i), gy = groundH(x + ca * r0, z + sa * r0);
    const ty = ytop(x + ca * (rad + bj[i]), z + sa * (rad + bj[i])) - chip[i], Hl = ty - gy, c = BK.map(v => v * ck[i]), col = [];
    col.push({ p: [x + ca * r0 * 1.12, gy - .3, z + sa * r0 * 1.12], h: -.3 });
    for (const f of F) { const h = Hl * f, r = rp(a, h, i); col.push({ p: [x + ca * r, gy + h, z + sa * r], h }); }
    col.forEach(v => { v.c = c; v.uv = [0, 1 + v.h]; v.rad = [ca, 0, sa]; });
    G.push(col);
  }
  const NJ = F.length + 1;
  for (let i = 0; i < NA; i++) for (let j = 0; j < NJ; j++) {
    const du = sub(G[(i + 1) % NA][j].p, G[(i + NA - 1) % NA][j].p), dv = sub(G[i][Math.min(NJ - 1, j + 1)].p, G[i][Math.max(0, j - 1)].p);
    let n = nz(crs(dv, du)); const rd = G[i][j].rad; if (n[0] * rd[0] + n[2] * rd[2] < 0) n = [-n[0], -n[1], -n[2]]; G[i][j].n = n;
  }
  const wv = (i, j) => { const v = G[i % NA][j]; return { p: v.p, n: v.n, c: v.c, uv: v.uv, a: [i / NA * wr + sd, v.p[1] * 1.8, 2] }; };
  for (let i = 0; i < NA; i++) for (let j = 0; j < NJ - 1; j++) quad(wv(i, j), wv(i + 1, j), wv(i + 1, j + 1), wv(i, j + 1));
  // --- the bark's own thickness, seen from above: a dark rim round the pale wood
  const IB = [.21, .13, .08], up = [0, 1, 0];
  const iv = i => { const a = (i % NA) * TAU / NA, ri = rad - .055, px = x + Math.cos(a) * ri, pz = z + Math.sin(a) * ri; return { p: [px, ytop(px, pz) - .016, pz], n: up, c: IB, a: [i / NA * wr + sd, Y * 1.8 + .1, 2] }; };
  for (let i = 0; i < NA; i++) { const A = wv(i, NJ - 1), B = wv(i + 1, NJ - 1); A.uv = B.uv = [0, 0]; A.n = B.n = nz([G[i][NJ - 1].rad[0] * .5, 1, G[i][NJ - 1].rad[2] * .5]); quad(A, B, iv(i + 1), iv(i), up); }
  // --- the cut face: chords across the grain, so the hinge line is a real edge
  const rw = rad - .02; let ds = []; for (let k = 0; k <= 8; k++) { const d = -rw + 2 * rw * k / 8; if (Math.abs(d - d0) > .035 && (axe || Math.abs(d - d0 - .012) > .03)) ds.push(d); }
  ds.push(d0); if (!axe) ds.push(d0 + .012); ds.sort((a, b) => a - b);
  const pd = sr(-.12, .12) * rad, ps = sr(-.12, .12) * rad, M = 5;
  const rows = ds.map(d => { const w = Math.sqrt(Math.max(0, rw * rw - d * d)), row = []; for (let m = 0; m <= M; m++) {
    const s = w * (-1 + 2 * m / M), px = x + e1[0] * d + e2[0] * s, pz = z + e1[1] * d + e2[1] * s, q = Math.hypot(d - pd, s - ps) / rw;
    const jit = axe && w > 0 && d !== d0 && m > 0 && m < M ? sr(-.009, .009) : 0, kk = (.66 + .34 * smooth(.04, .55, q)) * (1 + .1 * smooth(.75, 1, q));
    row.push({ p: [px, Y + cut(d, s) + jit, pz], c: CF.map(v => v * kk), a: [d - pd, s - ps, 1 + sd * .5] }); } return row; });
  for (let k = 0; k < rows.length - 1; k++) for (let m = 0; m < M; m++) quad(rows[k][m], rows[k + 1][m], rows[k + 1][m + 1], rows[k][m + 1], up);
  // --- fibre that tore instead of cutting, standing along the hinge; on an axe stump sometimes one long sliver
  const w0 = Math.sqrt(Math.max(0, rw * rw - d0 * d0)), SP = CF.map(v => v * 1.25);
  const spike = (s, bw, th, ht, lean) => {
    const dd = d0 - (axe ? 0 : .012), by = Y + cut(dd, s) - .035, ax = [sr(0, 1), sr(0, 1), 0];
    const P = (d, ss, y) => ({ p: [x + e1[0] * d + e2[0] * ss, y, z + e1[1] * d + e2[1] * ss], c: SP, a: ax });
    const b = [P(dd - th, s - bw, by), P(dd + th, s - bw, by), P(dd + th, s + bw, by), P(dd - th, s + bw, by)];
    const lm = lean * .45, my = by + .035 + ht * .55, mm = [P(dd + lm - th * .6, s - bw * .6, my), P(dd + lm + th * .6, s - bw * .6, my), P(dd + lm + th * .6, s + bw * .6, my), P(dd + lm - th * .6, s + bw * .6, my)];
    const tip = P(dd + lean, s + sr(-.5, .5) * bw, by + .035 + ht), ctr = [x + e1[0] * (dd + lm) + e2[0] * s, 0, z + e1[1] * (dd + lm) + e2[1] * s];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, mid = [(mm[i].p[0] + mm[j].p[0]) / 2 - ctr[0], 0, (mm[i].p[2] + mm[j].p[2]) / 2 - ctr[2]], o = nz(mid); quad(b[i], b[j], mm[j], mm[i], o); tri(mm[i], mm[j], tip, o); }
  };
  if (w0 > .08) {
    const ns = lite ? 3 : (axe ? 4 + Math.floor(S() * 4) : 3 + Math.floor(S() * 3));
    for (let i = 0; i < ns; i++) { const ht = axe ? sr(.025, .06) : sr(.012, .03); spike(sr(-.8, .8) * w0, sr(.02, .05), sr(.008, .013), ht, sr(.2, .7) * ht); }
    if (axe && S() < .6) { const ht = sr(.11, .19); spike(sr(-.5, .5) * w0, sr(.035, .055), sr(.010, .015), ht, ht * sr(.25, .5)); }
  }
  // --- roots: out of each buttress, along the ground and down into it
  let reach = rad * 1.5;
  for (const r of roots) {
    const i0 = ((Math.round(r.a / (TAU / NA)) % NA) + NA) % NA, toPath = Math.cos(r.a) * Math.sign(x) < -.25;
    const L = (rad * sr(1.1, 2.0) * r.s + .12) * (toPath ? .5 : 1), K = 5, rr0 = rad * sr(.2, .27) * r.s + .02; let hd = r.a + sr(-.2, .2);
    const rs = rp(r.a, 0, i0) * .7; let px = x + Math.cos(r.a) * rs, pz = z + Math.sin(r.a) * rs; const rings = [];
    for (let k = 0; k <= K; k++) {
      const u = k / K, rk = rr0 * (1 - .8 * u), cy = groundH(px, pz) + rk * (.45 - 2.5 * Math.pow(u, 1.5)), lx = -Math.sin(hd), lz = Math.cos(hd), ring = [];
      for (let m = 0; m < 6; m++) { const th = m / 6 * TAU, o0 = Math.cos(th) * rk * 1.3, o1 = Math.sin(th) * rk, p = [px + lx * o0, cy + o1, pz + lz * o0];
        ring.push({ p, n: nz([lx * Math.cos(th) / 1.3, Math.sin(th), lz * Math.cos(th) / 1.3]), c: BK.map(v => v * ck[i0] * .8), uv: [0, 1 + p[1] - groundH(p[0], p[2]) - u * .07], a: [m / 6 * 2 + sd, u * L * 1.8 + sd, 2] }); }
      rings.push(ring); reach = Math.max(reach, Math.hypot(px - x, pz - z));
      hd += sr(-.45, .45); px += Math.cos(hd) * L / K; pz += Math.sin(hd) * L / K;
    }
    for (let k = 0; k < K; k++) for (let m = 0; m < 6; m++) { const m1 = (m + 1) % 6, A = rings[k][m], B = rings[k][m1], C = rings[k + 1][m1], D = rings[k + 1][m];
      const wrap = v => m1 === 0 ? Object.assign({}, v, { a: [2 + sd, v.a[1], 2] }) : v; quad(A, wrap(B), wrap(C), D); }
  }
  // --- what lies round the foot: last year's leaves, and the chips the axe threw
  const flake = (fx, fz, sz, sw, rot, c, lift) => { const cr = Math.cos(rot), s_ = Math.sin(rot), P = (a, b) => { const qx = fx + cr * a - s_ * b, qz = fz + s_ * a + cr * b; return { p: [qx, groundH(qx, qz) + lift, qz], c, a: [0, 0, 0] }; };
    quad(P(-sz, 0), P(0, -sw), P(sz, 0), P(0, sw), up); };
  const LC = [[.30, .19, .06], [.40, .27, .07], [.17, .10, .05], [.26, .13, .05]];
  if (!lite) for (let i = 0; i < 9; i++) { const a = S() * TAU, d = rad * 1.6 + sr(0, .7); flake(x + Math.cos(a) * d, z + Math.sin(a) * d, sr(.03, .055), sr(.014, .026), S() * TAU, LC[Math.floor(S() * 4)], .012); }
  if (axe) for (let i = 0, n = lite ? 6 : 12; i < n; i++) { const a = phi + sr(-1, 1), d = rad * 1.5 + sr(.05, 1.0), fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d; if (Math.abs(fx) < 1.65) continue; flake(fx, fz, sr(.025, .07), sr(.012, .028), S() * TAU, CF.map(v => v * sr(.5, .85)), .016); }
  STUMPS.push([x, z, rad * 1.45, reach]);
  return rad;
}

// one split stone: uneven top, knocked edges and corners, real thickness. aux.x marks how close to the broken rim a point is.
function slab(g, x0, x1, z0, z1, yt, yb, col, r) {
  const W = x1 - x0, D = z1 - z0, ni = Math.max(1, Math.round(W / .3)), cz = Math.min(.05, D * .09), us = [0, .045 / W], vs = [0, cz / D, .35 + r() * .3, 1 - cz / D, 1];
  for (let i = 1; i <= ni; i++) us.push(Math.min(1 - .09 / W, (i - .5 + (r() - .5) * .5) / ni)); us.push(1 - .045 / W, 1); us.sort((a, b) => a - b);
  const NI = us.length, NJ = vs.length, P = [], N = [], E = [];
  const tx = (r() - .5) * .05, tz = (r() - .5) * .06;
  for (let j = 0; j < NJ; j++) for (let i = 0; i < NI; i++) {
    const ei = i === 0 || i === NI - 1, ej = j === 0 || j === NJ - 1, e1 = !ei && !ej && (i === 1 || i === NI - 2 || j === 1 || j === NJ - 2);
    let x = x0 + W * us[i], z = z0 + D * vs[j], y = yt + (us[i] - .5) * W * tx + (vs[j] - .5) * D * tz + (r() - .5) * .022;
    if (ei) x += (r() - .5) * .05; if (ej) z += (r() - .5) * .05;
    if (ei && ej) { const c = .02 + r() * r() * .11; x += (i ? -c : c); z += (j ? -c : c); y -= r() * .05; }       // corners go first
    if (ei || ej) y -= .008 + r() * r() * Math.min(.06, D * .09);
    else if (e1 && r() < .3) y -= r() * .03;                                                                        // a chip out of the arris
    else if (!e1) { x += (r() - .5) * .05; }
    P.push([x, y, z]); N.push([0, 0, 0]); E.push(ei || ej ? 1 : (e1 ? .45 : r() * .12));
  }
  const id = (i, j) => j * NI + i, T = [];
  for (let j = 0; j < NJ - 1; j++) for (let i = 0; i < NI - 1; i++) { const a = id(i, j), b = id(i, j + 1), c = id(i + 1, j + 1), d = id(i + 1, j); T.push([a, b, c], [a, c, d]); }
  for (const t of T) { const a = P[t[0]], b = P[t[1]], c = P[t[2]], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const k of t) { N[k][0] += n[0]; N[k][1] += n[1]; N[k][2] += n[2]; } }
  for (const n of N) { const l = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= l; n[1] /= l; n[2] /= l; }
  for (const t of T) for (const k of t) g.v(P[k], N[k], col, null, [E[k], 0, 0]);
  const loop = []; for (let i = 0; i < NI; i++) loop.push(id(i, NJ - 1)); for (let j = NJ - 2; j >= 0; j--) loop.push(id(NI - 1, j)); for (let i = NI - 2; i >= 0; i--) loop.push(id(i, 0)); for (let j = 1; j < NJ; j++) loop.push(id(0, j));
  const side = col.map(v => v * .8), keep = g.aux, bot = loop.map(k => [P[k][0] + (r() - .5) * .05, yb, P[k][2] + (r() - .5) * .05]);
  g.aux = [1, 0, 0];
  for (let k = 0; k < loop.length - 1; k++) g.quad(bot[k], bot[k + 1], P[loop[k + 1]], P[loop[k]], side);
  g.aux = keep;
}

// one stone carried up and bedded by hand: an irregular outline, its own thickness, lean and turn, sometimes a corner gone.
function stone(g, cx, cz, w, d, yt, yb, col, r, sl = 0) {
  const n = 9 + (r() * 4 | 0), yaw = (r() - .5) * .6, cy = Math.cos(yaw), sy = Math.sin(yaw), ex = 2.3 + r() * 3.2;
  const tx = (r() - .5) * .16, tz = (r() - .5) * .12 - sl * .55, chip = r() < .45 ? r() * 6.2832 : -9, chipD = .55 + r() * .3;
  const V = [[[cx, yt + (r() - .5) * .014, cz], [0, 0, 0], r() * .12]], T = [], bot = [];
  const ph = r() * 6.28, lob = .05 + r() * .09;
  for (let i = 0; i < n; i++) {
    const a = (i + (r() - .5) * .6) / n * 6.2832, ca = Math.cos(a), sa = Math.sin(a);
    let rad = Math.pow(Math.pow(Math.abs(ca), ex) + Math.pow(Math.abs(sa), ex), -1 / ex) * (.9 + r() * .16) * (1 + lob * Math.sin(a * 2 + ph));
    if (chip >= 0) { let da = Math.abs(a - chip); da = Math.min(da, 6.2832 - da); if (da < .5) rad *= chipD + (1 - chipD) * da / .5; }
    const lx = ca * rad * w / 2, lz = sa * rad * d / 2;
    const P = (k, dy, yy) => { const x = lx * k, z = lz * k; return [cx + x * cy - z * sy, yy === undefined ? yt + x * tx + z * tz + dy : yy, cz + x * sy + z * cy]; };
    const kin = .74 + r() * .14;
    V.push([P(kin * .55, (r() - .5) * .02), [0, 0, 0], r() * .15], [P(kin, (r() - .5) * .016), [0, 0, 0], .45], [P(1, -(.014 + r() * r() * .05)), [0, 0, 0], 1]);
    bot.push(P(1.05 + r() * .05, 0, yb));
  }
  for (let i = 0; i < n; i++) { const a = 1 + i * 3, b = 1 + ((i + 1) % n) * 3; T.push([0, b, a], [a, b, b + 1], [a, b + 1, a + 1], [a + 1, b + 1, b + 2], [a + 1, b + 2, a + 2]); }
  for (const t of T) { const a = V[t[0]][0], b = V[t[1]][0], c = V[t[2]][0], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; const nn = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const k of t) { const N = V[k][1]; N[0] += nn[0]; N[1] += nn[1]; N[2] += nn[2]; } }
  for (const v of V) { const N = v[1], l = Math.hypot(N[0], N[1], N[2]) || 1; N[0] /= l; N[1] /= l; N[2] /= l; }
  for (const t of T) for (const k of t) g.v(V[k][0], V[k][1], col, null, [V[k][2], 0, 0]);
  const side = col.map(v => v * .85), keep = g.aux; g.aux = [1, 0, 0];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.quad(bot[j], bot[i], V[3 + i * 3][0], V[3 + j * 3][0], side); }
  g.aux = keep;
}
const TUFTS = [];
// the one tree she kept stands at the edge of the line; for a few metres the stones swing out round its foot and come back (walking world only)
const KEEPT = { x: 1.7, z: -44, D: -1.45, L: 7 }, ROCKZ = -121;
const bendX = z => { const u = (z - KEEPT.z) / KEEPT.L; return Math.abs(u) < 1 ? KEEPT.D * Math.pow(Math.cos(u * 1.5708), 2) : 0; };
// stumps and stacks that would stand in the swing of the stones, at the tree's foot, or inside the split boulder: those are built for the far view only
const inFind = (x, z, r) => (Math.abs(z - ROCKZ) < 4.7 + r && Math.abs(x) < 6.2) || (x < 0 && Math.abs(z - KEEPT.z) < KEEPT.L + .5 && x > bendX(z) - 1.9 - r) || Math.hypot(x - KEEPT.x, z - KEEPT.z) < 2.1 + r;

// ---------- world layout ----------
// The cut runs along x = 0 from the foot (+z) to the summit at z = SZ. Sun sits in the plane of the cut.
const SZ = -300, MH = qf('mh', 208), ML = qf('ml', 140), PAD = 10, CUTW = qf('cw', 3.3);
const SUN_EL = qf('el', 72) * Math.PI / 180;
const SUN = new THREE.Vector3(0, Math.sin(SUN_EL), -Math.cos(SUN_EL)).normalize();
const HPAD = MH * Math.exp(-PAD / ML);
function groundH(x, z) {
  const r = Math.hypot(x, z - SZ);
  let h = Math.min(MH * Math.exp(-r / ML), HPAD);
  const off = smooth(7, 55, Math.abs(x)) * smooth(14, 60, r);
  h += (fbm(x * 0.011 + 3.1, z * 0.011 + 8.2, 4) - 0.5) * 85 * off;
  h += 30 * Math.exp(-(Math.pow(x + 88, 2) + Math.pow(z + 262, 2)) / 2600) - 16 * Math.exp(-(Math.pow(x - 70, 2) + Math.pow(z + 230, 2)) / 1800);
  h += Math.max(0, x) * 0.10 * off - Math.max(0, -x) * 0.06 * off;   // right shoulder higher than left       // shoulders and gullies away from the cut
  h += (fbm(x * 0.06, z * 0.06, 3) - 0.5) * 5 * off;
  const far = smooth(30, 110, Math.abs(x));
  h = Math.max(h, far * (150 * Math.exp(-(Math.pow(x - 190, 2) * .5 + Math.pow(z + 620, 2)) / 30000) + (fbm(x * 0.02, z * 0.02, 3) - .5) * 26));
  h = Math.max(h, far * (165 * Math.exp(-(Math.pow(x + 210, 2) * .5 + Math.pow(z + 760, 2)) / 36000) + (fbm(x * 0.02 + 9, z * 0.02, 3) - .5) * 26));                 // falls away behind
  return h;
}

// ---------- renderer ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(2, 2, false);
renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(qf('fov', 50), W / H, 1, 9000);
const CAM = new THREE.Vector3(qf('cx', 1.5), 0, qf('cz', 95));
CAM.y = groundH(CAM.x, CAM.z) + qf('cy', 36);
const LOOK = new THREE.Vector3(qf('lx', 0), qf('ly', 118), SZ);
camera.position.copy(CAM); camera.lookAt(LOOK); camera.updateMatrixWorld();

// ---------- shared GLSL ----------
const TEXQ = parseInt(Q.get('tex') || '0') || ((matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 4) ? 512 : 1024);
const TEX = makeTextures(TEXQ, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
const U = {
  tRock: { value: TEX.tRock }, tWall: { value: TEX.tWall }, tWood: { value: TEX.tWood }, tBark: { value: TEX.tBark }, tBough: { value: TEX.tBough }, tDirt: { value: TEX.tDirt }, tNeedle: { value: TEX.tNeedle }, uWalk: { value: 0 }, uT: { value: 0 }, uMist: { value: 1 },
  sunDir: { value: SUN }, camPos: { value: CAM }, lightVP: { value: new THREE.Matrix4() }, shadowMap: { value: null },
  shTexel: { value: new THREE.Vector2() }, beamK: { value: qf('beam', 0.00030) }, fogK: { value: qf('fog', 0.0011) },
  sunI: { value: qf('sun', 7.5) }, ambI: { value: qf('amb', 0.58) },
  tearY: { value: 0.368 }, tearW: { value: 0.115 }, tearH: { value: 0.064 },
  uFade: { value: new THREE.Vector2(0, 0) }, uDoor: { value: 0 }, uPx: { value: 800 }, uOpen: { value: new THREE.Vector2(0, -300) }, uSpot: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] },
};
const LIT = `
uniform sampler2D tRock, tWall, tWood, tBark, tBough, tDirt, tNeedle; uniform float uWalk, uT, uMist; uniform vec2 uOpen; uniform vec4 uSpot[2];
uniform vec3 sunDir, camPos; uniform mat4 lightVP; uniform sampler2D shadowMap; uniform vec2 shTexel; uniform float beamK, fogK, sunI, ambI, tearY, tearW, tearH;
// nothing that is not a finite, sane colour may leave a material: one such pixel, once in the glow chain, becomes a black block half the screen wide
float fin1(float x){ return (x >= 0. && x <= 48.) ? x : (x > 48. ? 48. : 0.); }
vec3 fin(vec3 c){ return ${DBGNAN ? 'c' : 'vec3(fin1(c.r), fin1(c.g), fin1(c.b))'}; }
vec3 nrm(vec3 v){ float l = dot(v,v); return (l > 1e-16 && l < 1e30) ? v*inversesqrt(l) : vec3(0.,1.,0.); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec2(7.1,3.3); a*=.5; } return s; }
// the tear in the cloud lets the sun down onto the cut and nowhere else
float cutMask(vec3 p){
  float w = ${(CUTW + 1.2).toFixed(2)};
  float wo = w + 170.*uOpen.x*(1.-smoothstep(uOpen.y-70., uOpen.y, p.z));        // once she has pushed the window: noon leaves the line and goes out across the mountain, from the top down
  float m = 1.-smoothstep(w, w+3.4, abs(p.x));
  m = max(m, .55*uOpen.x*(1.-smoothstep(wo, wo*1.3+3.4, abs(p.x))));        // the line itself stays the brightest thing on the mountain
  m *= smoothstep(${(SZ - 20).toFixed(1)}, ${(SZ - 8).toFixed(1)}, p.z);
  float r = length(p.xz - vec2(0., ${SZ.toFixed(1)}));
  m = max(m, 1.-smoothstep(22.,33.,r));
  return m;
}
float shadowAt(vec3 p){
  vec4 l = lightVP*vec4(p,1.); vec3 s = l.xyz/l.w*.5+.5;
  if (s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 1.;
  float a = 0.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) a += step(s.z-0.0006, texture2D(shadowMap, s.xy+vec2(float(i),float(j))*shTexel).r);
  return a/9.;
}
vec3 shade(vec3 alb, vec3 n, vec3 p, float ao, float wrap){
  float m = cutMask(p); float sh = m>0.005 ? shadowAt(p+n*0.05) : 0.;
  float ndl = clamp((dot(n,sunDir)+wrap)/(1.+wrap),0.,1.);
  if (wrap > .4) sh *= .18+.82*smoothstep(.34,.62,noise(p.xy*2.7+p.zx*2.1));
  float dap = 0.;
  if (uWalk > .5) {                                   // walking under them: the same sun finds holes in the canopy beside the cut
    vec2 q = p.xz - sunDir.xz/sunDir.y*p.y; float a = noise(q*.21+3.), b = noise(q*1.25+11.), c = noise(q*4.3);
    dap = smoothstep(.50,.68,a)*smoothstep(.45,.62,b*.72+c*.28)*(.3+.7*smoothstep(.3,.7,c))*(1.-m)*(1.-smoothstep(22.,60.,abs(p.x)))*.55;
    for (int i = 0; i < 2; i++) { vec4 sp = uSpot[i]; if (sp.w > 0.) { vec2 qs = p.xz - sp.xz - sunDir.xz/sunDir.y*(p.y - sp.y); dap = max(dap, (1.-smoothstep(sp.w*.5, sp.w, length(qs) + (noise(qs*1.9)-.5)*1.1))*.8); } }   // two things she left deep in the wood each stand under their own gap in the crowns
  }
  float drift = .80 + .34*noise(vec2(p.x*.02 + uT*.03, p.z*.011 + uT*.07));        // the hole in the cloud is not still: brighter and dimmer reaches travel up the cut
  vec3 sun = vec3(1.,.95,.84)*sunI*ndl*(sh*m*drift + dap)*mix(1., .40, uWalk*(1.-.5*uOpen.x));
  vec3 amb = mix(vec3(.05,.07,.06), vec3(.40,.56,.74), n.y*.5+.5)*ao*ambI;
  amb += vec3(.62,.72,.86)*ambI*ao*0.9*pow(clamp(dot(n, normalize(vec3(-.35,.75,-.55)))*.5+.5,0.,1.),2.);   // the brighter side of the overcast
  amb += vec3(.70,.56,.32)*0.8*exp(-abs(p.x)/7.)*ao*smoothstep(${(SZ - 20).toFixed(1)}, ${(SZ).toFixed(1)}, p.z); // bounce off the lit cut
  amb += uWalk*vec3(.40,.54,.62)*ambI*(.30+.70*ao)*.5*(.6+.4*n.y)*(1.-.6*m);   // sky coming down through the crowns: the wood is dim, not black
  return alb*(sun+amb);
}
float beamLen(vec3 d, float t){
  float dx = abs(d.x)<1e-5 ? 1e-5 : d.x; float wB = 8.;
  float a = (-wB-camPos.x)/dx, b = (wB-camPos.x)/dx;
  float t0 = max(min(a,b),0.), t1 = min(max(a,b),t);
  if (d.z<0.) t1 = min(t1, (${(SZ - 16).toFixed(1)}-camPos.z)/d.z);
  if (d.y>0.) t1 = min(t1, (620.-camPos.y)/d.y);
  float my = camPos.y + d.y*(t0+t1)*.5;
  return max(t1-t0,0.)*mix(.10, 1., smoothstep(${(HPAD - 10).toFixed(1)}, ${(HPAD + 150).toFixed(1)}, my));
}
vec3 fogged(vec3 c, vec3 p){
  c = fin(c); vec3 v = p-camPos; float t = max(length(v), 1e-4); vec3 d = v/t;
  float hgt = exp(-max(p.y,0.)/160.);
  float f = 1.-exp(-t*fogK*(.55+.9*hgt));
  c = mix(c, vec3(.105,.150,.165), f);
  if (uWalk > .5) {                                   // damp air standing between the trunks: each rank of trees paler than the one in front
    float off = smoothstep(4.,15.,abs(p.x))*smoothstep(26.,40.,length(p.xz - vec2(0., ${SZ.toFixed(1)})));
    float lay = .7+.6*noise(vec2(p.x*.045+p.z*.06 + uT*.035, p.y*.16+p.z*.02 - uT*.012));
    c = mix(c, mix(vec3(.095,.14,.15), vec3(.20,.235,.20), exp(-abs(p.x)/24.)), (1.-exp(-t*.021*lay))*off*.88*uMist);   // uMist: seen from above on the way down the damp air is thin; it gathers as the eye comes down among the trunks
  }
  float bq = (p.y-78.-40.*noise(p.xz*0.004))/30.; float band = exp(-bq*bq);
  if (band > .02 && t > 25.) {
    float wsp = fbm(p.xz*0.011 + vec2(p.y*0.035 + uT*.022, 4. + uT*.009));
    wsp = wsp*.75 + .25*fbm(p.xz*0.05 + vec2(p.y*0.09 + uT*.05, 1. - uT*.02));
    float mist = smoothstep(.46,.74,wsp)*band*(1.-exp(-t*0.006))*smoothstep(10.,40.,abs(p.x));
    c = mix(c, vec3(.33,.40,.42), mist*.55);
  }
  c += vec3(1.,.93,.78)*1.0*(1.-exp(-beamLen(d,t)*beamK));
  return fin(c);
}`;
const VS = `
attribute vec3 aux; varying vec3 vA; uniform float uT;
varying vec3 vP, vN, vC; varying vec2 vUv; varying vec3 vI;
void main(){
  vec4 wp = vec4(position,1.);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    #ifdef SWAY
    { float ph = instanceMatrix[3].x*.37 + instanceMatrix[3].z*.23, rr = length(position.xz);     // wind: the whole tree leans a little from the foot, the bough ends ride up and down
      float g = sin(uT*.9+ph)*.6 + sin(uT*2.3+ph*1.7)*.25 + .3;
      wp.xz += vec2(.8,.6)*g*position.y*position.y*.014;
      wp.y += sin(uT*1.6 + ph*2. + rr*40. + position.y*9.)*rr*.03; }
    #endif
    #ifdef GSWAY
    { float ph = instanceMatrix[3].x*1.3 + instanceMatrix[3].z*.9; wp.xz += vec2(.8,.6)*(sin(uT*2.1+ph)*.7 + sin(uT*4.7+ph*2.3)*.3)*color.x*color.x*.07; }
    #endif
    wp = instanceMatrix*wp; n = mat3(instanceMatrix)*n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vI = instanceColor;
  #else
    vI = vec3(1.);
  #endif
  wp = modelMatrix*wp; vP = wp.xyz; vN = mat3(modelMatrix)*n; vN = dot(vN,vN) > 1e-16 ? normalize(vN) : vec3(0.,1.,0.); vC = color; vUv = uv; vA = aux;
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;
const BUMP = `
vec3 bumpH(vec3 n, float h){
  vec3 dpx = dFdx(vP), dpy = dFdy(vP); float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
  vec3 r = abs(det)*n - sign(det)*(hx*r1 + hy*r2); float l = dot(r,r);
  return (l > 1e-24 && l < 1e30) ? r*inversesqrt(l) : n;          // an edge-on sliver has no usable derivatives: keep the plain normal
}
// a boot print pressed into soft earth: fore part and heel; x returns how deep, y the bars of the sole
vec2 bootPrint(vec2 p){
  vec2 cs = vec2(.86,.71), c = floor(p/cs); float hh = hash(c+3.7);
  if (hh > .42) return vec2(0.);
  vec2 f = p - (c+.5)*cs - (vec2(hash(c+7.3),hash(c+11.9))-.5)*vec2(.42,.3);
  float a = (hash(c+17.1)-.5)*.7, ca = cos(a), sa = sin(a); f = vec2(ca*f.x - sa*f.y, sa*f.x + ca*f.y);
  f.x += f.y*f.y*1.6*(hh < .21 ? 1. : -1.);
  float fore = length((f - vec2(0.,-.055))/vec2(.050,.088)), heel = length((f - vec2(0.,.105))/vec2(.040,.046));
  float d = min(fore, heel);
  return vec2(1.-smoothstep(.78,1.02,d), smoothstep(.35,.5,abs(fract(f.y*38.)-.5)));
}
vec3 bumpN(vec3 n, vec2 uv, vec2 g){
  vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 d1 = dFdx(uv), d2 = dFdy(uv);
  vec3 p2 = cross(dp2, n), p1 = cross(n, dp1);
  vec3 T = p2*d1.x + p1*d2.x, B = p2*d1.y + p1*d2.y;
  float tt = max(dot(T,T), dot(B,B));
  if (!(tt > 1e-20 && tt < 1e30)) return n;
  vec3 r = n - (T*g.x + B*g.y)*inversesqrt(tt); float l = dot(r,r);
  return (l > 1e-12 && l < 1e30) ? r*inversesqrt(l) : n;
}
`;
const mat = (frag, opt = {}) => new THREE.ShaderMaterial(Object.assign({ uniforms: U, vertexShader: VS, vertexColors: true, fragmentShader: LIT + `varying vec3 vP, vN, vC, vI, vA; varying vec2 vUv;
` + BUMP + frag }, opt));

// ---------- sky ----------
{
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position.z = gl_Position.w*0.99999; }`,
    fragmentShader: LIT + `varying vec3 vD;
    void main(){
      vec3 d = normalize(vD); vec3 c;
      float dy = max(d.y, 0.012);
      float t = (620.-camPos.y)/dy; vec3 p = camPos + d*t;
      // cloud deck
      vec2 wq = p.xz + uT*vec2(13.,5.) + 160.*vec2(fbm(p.xz*0.003), fbm(p.xz*0.003+7.));          // the deck drifts
      float n1 = fbm(wq*0.0016 + vec2(2.,5.)), n2 = fbm(wq*0.006 + vec2(9.,1.)), n3 = fbm(wq*0.021 + vec2(1.,4.));
      float ax = atan(d.x, abs(d.x)+abs(d.z) < 1e-6 ? -1e-6 : -d.z), ay = asin(clamp(d.y,-1.,1.));
      float off = length(vec2((ax + (n1-.5)*.10)/tearW, (ay-tearY)/tearH)) + (fbm(vec2(ax,ay)*9.+3.+uT*.012)-.5)*1.5 + (fbm(vec2(ax,ay)*31.-uT*.02)-.5)*.7;
      float gap = 1.-smoothstep(.70,.90,off);
      float edge = exp(-max(off-.85,0.)/.38) * (1.-smoothstep(.43,.50,ay-tearY+.368));
            float cd = n1*.5+n2*.32+n3*.18;
      vec3 cloud = mix(vec3(.022,.028,.036), vec3(.22,.25,.28), smoothstep(.30,.74,cd));
      cloud *= .8+.5*smoothstep(.35,.7,n3);
      float lip = fbm(vec2(ax,ay)*46.+11.+uT*.03); cloud += vec3(1.,.95,.86)*3.0*edge*edge*(.12+1.3*lip*lip)*(.55+.45*smoothstep(.40,.33,ay-tearY+.368));                 // lit lips of the tear
      float mu = max(dot(d,sunDir),0.);
      vec3 blue = mix(vec3(.42,.68,1.0), vec3(.12,.34,.90), smoothstep(0.25,.55,d.y))*1.15 + vec3(1.,.9,.7)*pow(mu,6.)*1.2;
      c = mix(cloud, blue, gap);
      float far = 1.-exp(-t*0.00016);
      c = mix(c, vec3(.10,.15,.20), far*(1.-gap*.95));
      c = mix(c, vec3(.10,.15,.19), smoothstep(0.06,-0.01,d.y));
      c += pow(gap,3.)*vec3(1.,.96,.86)*1.5*exp(-abs(ax)/.045);
      c += vec3(1.,.94,.80)*2.2*(1.-exp(-beamLen(d,4000.)*beamK))*(1.-smoothstep(.40,.50,d.y));
      gl_FragColor = vec4(fin(c),1.);
    }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), m); s.frustumCulled = false; s.renderOrder = -1; s.userData.noShadow = true; scene.add(s);
}

// ---------- terrain ----------
{
  const NX = 300, NZ = 330, X0 = -520, X1 = 520, Z0 = -760, Z1 = 140;
  const pos = new Float32Array((NX + 1) * (NZ + 1) * 3), nor = new Float32Array((NX + 1) * (NZ + 1) * 3), col = new Float32Array((NX + 1) * (NZ + 1) * 3);
  // finer columns near the cut
  const xs = []; for (let i = 0; i <= NX; i++) { const u = i / NX * 2 - 1; xs.push(Math.sign(u) * Math.pow(Math.abs(u), 2.2) * X1); }
  let k = 0;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = xs[i], z = Z0 + (Z1 - Z0) * j / NZ, h = groundH(x, z);
    const e = 1.2, nx = groundH(x - e, z) - groundH(x + e, z), nz = groundH(x, z - e) - groundH(x, z + e), l = Math.hypot(nx, 2 * e, nz);
    pos[k] = x; pos[k + 1] = h; pos[k + 2] = z; nor[k] = nx / l; nor[k + 1] = 2 * e / l; nor[k + 2] = nz / l; col[k] = col[k + 1] = col[k + 2] = 1; k += 3;
  }
  const idx = []; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((NX + 1) * (NZ + 1) * 2), 2)); g.setIndex(idx);
  const m = mat(`
    void main(){
      vec3 n = nrm(vN);
      float ax = abs(vP.x);
      float inCut = (1.-smoothstep(${(CUTW - 0.5).toFixed(2)}, ${(CUTW + 0.9).toFixed(2)}, ax + (noise(vP.xz*0.7)-.5)*1.2)) * step(${SZ.toFixed(1)}-12., vP.z);
      float r = length(vP.xz - vec2(0., ${SZ.toFixed(1)}));
      inCut = max(inCut, 1.-smoothstep(23.,28., r + (noise(vP.xz*0.5)-.5)*4.));
      float g1 = fbm(vP.xz*0.9), g2 = noise(vP.xz*7.), g3 = noise(vP.xz*23.);
      vec3 floorC = mix(vec3(.030,.034,.018), vec3(.055,.075,.028), g1);          // needle litter and moss under the trees
      vec3 earth = mix(vec3(.13,.095,.06), vec3(.30,.23,.15), g1*.55+g2*.45);        // trodden earth
      earth = mix(earth, vec3(.55,.45,.30), step(.72,g3)*.5*(1.-uWalk));                    // wood chips
      earth = mix(earth, vec3(.10,.16,.05), smoothstep(.55,.8,noise(vP.xz*1.7+5.))*smoothstep(1.3,2.8,ax)*.8); // spring grass creeping in at the edges
      vec3 farC = mix(vec3(.022,.05,.026), vec3(.05,.10,.04), fbm(vP.xz*0.11)) * (.55+.9*noise(vP.xz*0.6)); // unbroken canopy, far off
      float dist = length(vP - camPos);
      vec3 alb = mix(floorC, earth, inCut);
      float ao = mix(.35, 1., inCut);
      alb = mix(alb, farC, smoothstep(520.,640.,dist)*(1.-inCut)); ao = mix(ao, .8, smoothstep(520.,640.,dist));
      float top = 1.-smoothstep(20.,28.,r + (noise(vP.xz*0.5)-.5)*4.);
      alb = mix(alb, mix(vec3(.26,.22,.17), vec3(.40,.36,.30), g1*.5+g2*.5), top);                 // bare rock and earth around her terrace
      if (uWalk > .5) {
        ao = max(ao, .62);
        float nearK = 1.-smoothstep(40.,110.,dist);
        alb = mix(alb, alb*.42, inCut);                                                              // up close the eye has settled: earth is earth-dark, not sand
        vec2 pr = vec2(.8*vP.x - .6*vP.z, .6*vP.x + .8*vP.z);
        vec4 da = texture2D(tDirt, vP.xz/2.4), db = texture2D(tDirt, pr/3.3 + .37);
        float wm = smoothstep(.42,.58, noise(vP.xz*.37+9.) + (da.a-db.a)*.25);                        // two layers of the same ground, never the same patch twice in a row
        vec4 D = mix(da, db, wm);
        float lf = fbm(vP.xz*.21+3.), lum = dot(D.rgb, vec3(.34));
        vec3 soil = D.rgb*D.rgb*.35*(.62+.75*lf);
        soil = mix(soil, soil*vec3(.55,.5,.48), smoothstep(.55,.3,D.a)*smoothstep(.4,.6,noise(vP.xz*.9+2.))*.8);    // damp in the hollows
        float hgt = D.a*.022;
        float lane = inCut*smoothstep(1.32,1.5,ax)*(1.-smoothstep(2.5,3.1,ax))*(1.-top);
        vec2 bp = bootPrint(vP.xz + vec2(noise(vP.zz*.3)*.6, 0.))*lane*(1.-smoothstep(12.,30.,dist));
        soil = mix(soil, soil*vec3(.58,.55,.52)*(.8+.3*bp.y), bp.x*.85); hgt = mix(hgt, .004 + .003*bp.y + D.a*.004, bp.x);
        vec3 litter = floorC*(.25+2.1*lum*lum*2.)*mix(vec3(2.6,1.55,.95), vec3(1.2,1.6,1.0), smoothstep(.35,.6,g1));          // under the trees: needles on needles
        vec3 det = mix(litter, soil, inCut);
        float ms = smoothstep(.5,.72, noise(vP.xz*1.3+5.)*.6 + (1.-D.a)*.45)*smoothstep(1.3,3.,ax)*.75*(1.-top);
        det = mix(det, vec3(.032,.052,.015)*(.5+1.4*lum), ms);                                         // moss and low weeds toward the edges
        det = mix(det, vec3(.020,.034,.011)*(.5+1.5*lum), inCut*(1.-smoothstep(1.2,1.7,ax))*smoothstep(.5,.72, noise(vP.xz*1.9+1.)*.65 + (1.-D.a)*.4)*.55*(1.-top));   // moss in the bedding between the stones
        alb = mix(alb, det, nearK); ao *= mix(1., (.55+.45*smoothstep(.25,.6,D.a))*(1.-.35*bp.x), nearK);
        n = bumpH(n, hgt*nearK*smoothstep(60.,8.,dist));
      }
      vec3 c = shade(alb, n, vP, ao, 0.);
      c += alb*vec3(1.,.88,.66)*sunI*.11*top;                                                    // light thrown around the summit
      gl_FragColor = vec4(fogged(c, vP),1.);
    }`);
  const t = new THREE.Mesh(g, m); t.frustumCulled = false; scene.add(t);
}

const COL = [], BOX = [], LOD = {}, COARSE0 = matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 4;          // colliders: circles [x, z, r, kind] and boxes [x0, x1, z0, z1, kind], true sizes
// ---------- trees ----------
function treeGeo(seed, lo) {
  const g = new Geo(), r = rng(seed);
  for (let i = 0; i < 7; i++) { const a0 = i / 7 * 6.2832, a1 = (i + 1) / 7 * 6.2832, tr = .02; g.v([Math.cos(a0) * tr, 0, Math.sin(a0) * tr], [Math.cos(a0), 0, Math.sin(a0)], [-1, 0, 0], [0, 0]); g.v([0, 0.97, 0], [Math.cos((a0 + a1) / 2), .1, Math.sin((a0 + a1) / 2)], [-1, 1, 0], [0, 0]); g.v([Math.cos(a1) * tr, 0, Math.sin(a1) * tr], [Math.cos(a1), 0, Math.sin(a1)], [-1, 0, 0], [0, 0]); }
  for (let i = 0; i < 8; i++) { const a0 = i / 8 * 6.2832, a1 = (i + 1) / 8 * 6.2832, rb = .1; g.v([Math.cos(a0) * rb, .14, Math.sin(a0) * rb], [Math.cos(a0)*.8, .6, Math.sin(a0)*.8], [.12, .3, .5], [0, 0]); g.v([0, 0.99, 0], [0, 1, 0], [.3, 1, .5], [0, 0]); g.v([Math.cos(a1) * rb, .14, Math.sin(a1) * rb], [Math.cos(a1)*.8, .6, Math.sin(a1)*.8], [.12, .3, .5], [0, 0]); }
  const NW = lo ? 9 : 24;
  for (let k = 0; k < NW; k++) {
    const f = k / (NW - 1), y = 0.13 + 0.86 * Math.pow(f, 0.95);
    const L = (0.205 * Math.pow(1 - f, 0.8) + 0.02) * (0.85 + 0.3 * r());
    const nb = lo ? 5 : (f < 0.55 ? 9 : (f < 0.85 ? 7 : 5)), a0 = r() * 6.2832;
    for (let j = 0; j < nb; j++) {
      const a = a0 + j / nb * 6.2832 + (r() - .5) * .5, l = L * (0.72 + .56 * r()), droop = 0.5 * l * (1 - f * 0.5), wd = l * (lo ? 0.64 : 0.46), rd = r();
      const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx, yy = y + (r() - .5) * 0.02;
      const n = [dx * 0.5, 0.866, dz * 0.5];
      const P0 = [0, yy, 0], P1 = [dx * l * .5, yy - droop * .3, dz * l * .5], P2 = [dx * l, yy - droop + l * .1, dz * l];
      const r0L = [P0[0] - px * wd * .2, P0[1], P0[2] - pz * wd * .2], r0R = [P0[0] + px * wd * .2, P0[1], P0[2] + pz * wd * .2];
      const mL = [P1[0] - px * wd, P1[1] - wd * .25, P1[2] - pz * wd], mR = [P1[0] + px * wd, P1[1] - wd * .25, P1[2] + pz * wd];
      const yf = f;
      g.v(r0L, n, [0, yf, rd], [-1, 0]); g.v(mL, n, [.5, yf, rd], [-1, .5]); g.v(r0R, n, [0, yf, rd], [1, 0]);
      g.v(r0R, n, [0, yf, rd], [1, 0]); g.v(mL, n, [.5, yf, rd], [-1, .5]); g.v(mR, n, [.5, yf, rd], [1, .5]);
      g.v(mL, n, [.5, yf, rd], [-1, .5]); g.v(P2, n, [1, yf, rd], [0, 1]); g.v(mR, n, [.5, yf, rd], [1, .5]);
      g.v(r0L, n, [0, yf, rd], [-1, 0]); g.v(P1, n, [.5, yf, rd], [0, .5]); g.v(mL, n, [.5, yf, rd], [-1, .5]);  // keel so branches read from the side
    }
  }
  return g.build();
}
// the same spruce for standing under: every bough a sagging spine with two raked wings and sprays hanging off it, dead snags low on the trunk
const NEEDLE_ROWS = (Q.get('tex') === '512' || matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 4) ? [-1, 1] : [-1, 1, -2, 2];   // phones carry half the twig ends
function treeGeoNear(seed, lift = 0) {
  const g = new Geo(), r = rng(seed);
  const ring = (y, rad, n) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 6.2832; return [[Math.cos(a) * rad, y, Math.sin(a) * rad], [Math.cos(a), .05, Math.sin(a)]]; });
  const TR = [[0, .034], [.012, .024], [.05, .0205], [.5, .0105], [.97, .0008]];
  for (let s = 0; s < TR.length - 1; s++) { const A = ring(TR[s][0], TR[s][1], 9), B = ring(TR[s + 1][0], TR[s + 1][1], 9); for (let i = 0; i < 9; i++) { for (const [p, c] of [[A[i], 0], [B[i], 1], [B[i + 1], 1], [A[i], 0], [B[i + 1], 1], [A[i + 1], 0]]) g.v(p[0], p[1], [-1, TR[s + c][0], 0], [0, 0]); } }
  for (let i = 0; i < 7; i++) {                     // snags: dead branches the tree has shaded out
    const a = r() * 6.2832, y = .035 + r() * .09, l = .02 + r() * .05, dx = Math.cos(a), dz = Math.sin(a), tr = .0022;
    const tip = [dx * (l + .02), y - l * .25, dz * (l + .02)], b = [[dx * .015 - dz * tr, y, dz * .015 + dx * tr], [dx * .015 + dz * tr, y, dz * .015 - dx * tr], [dx * .015, y + tr * 2, dz * .015]];
    for (let j = 0; j < 3; j++) { const p = b[j], q = b[(j + 1) % 3]; g.v(p, [dx, .3, dz], [-1, y, 1], [0, 0]); g.v(tip, [dx, .3, dz], [-1, y, 1], [0, 0]); g.v(q, [dx, .3, dz], [-1, y, 1], [0, 0]); }
  }
  // the dark core of the crown. On a tree one can stand under (lift) its open underside would show as a flat brown plate: there the core is left out, the trunk and the boughs are enough
  if (!lift) for (let i = 0; i < 8; i++) { const a0 = i / 8 * 6.2832, a1 = (i + 1) / 8 * 6.2832, rb = .1; g.v([Math.cos(a0) * rb, .14, Math.sin(a0) * rb], [Math.cos(a0) * .8, .6, Math.sin(a0) * .8], [.12, .3, .5], [0, 0]); g.v([0, 0.99, 0], [0, 1, 0], [.3, 1, .5], [0, 0]); g.v([Math.cos(a1) * rb, .14, Math.sin(a1) * rb], [Math.cos(a1) * .8, .6, Math.sin(a1) * .8], [.12, .3, .5], [0, 0]); }
  const NW = 26, TS = [0, .3, .64, 1], SH = [.34, 1, .86, .3];
  for (let k = 0; k < NW; k++) {
    const f = k / (NW - 1), y = 0.13 + 0.86 * Math.pow(f, 0.95);
    if (y < lift) continue;                          // the lowest boughs are gone: the way under it is open, and seen to be open
    const L = (0.205 * Math.pow(1 - f, 0.8) + 0.02) * (0.85 + 0.3 * r());
    const nb = f < 0.5 ? 6 : (f < 0.85 ? 5 : 4), a0 = r() * 6.2832;
    for (let j = 0; j < nb; j++) {
      const a = a0 + j / nb * 6.2832 + (r() - .5) * .7, l = L * (0.6 + .7 * r()), droop = 0.5 * l * (1 - f * 0.5), wd = l * 0.40, rd = r();
      const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx, yy = y + (r() - .5) * 0.03;
      g.aux = [f < .32 ? 1 : 0, 0, 0];
      const qa = -.2 * droop - .1 * l, qb = -.8 * droop + .2 * l;
      const sp = t => [dx * l * t, yy + qa * t + qb * t * t + .1 * l * smooth(.65, 1, t), dz * l * t];
      for (const s of [-1, 1]) {
        const tilt = .38 + r() * .4, ct = Math.cos(tilt), st = Math.sin(tilt), n = [px * s * st + dx * .2, ct, pz * s * st + dz * .2];
        const E = TS.map((t, i) => { const p = sp(t), h = wd * SH[i] * (.85 + r() * .3), fw = h * .25; return [p[0] + px * s * h * ct + dx * fw, p[1] - h * st, p[2] + pz * s * h * ct + dz * fw]; });
        for (let i = 0; i < 3; i++) {
          const A = sp(TS[i]), B = sp(TS[i + 1]), cA = [TS[i] * .6, f, rd], cB = [TS[i + 1] * .6, f, rd], eA = [Math.min(1, TS[i] * .6 + .45), f, rd], eB = [Math.min(1, TS[i + 1] * .6 + .45), f, rd];
          g.v(A, n, cA, [0, TS[i]]); g.v(E[i], n, eA, [s, TS[i]]); g.v(E[i + 1], n, eB, [s, TS[i + 1]]);
          g.v(A, n, cA, [0, TS[i]]); g.v(E[i + 1], n, eB, [s, TS[i + 1]]); g.v(B, n, cB, [0, TS[i + 1]]);
        }
      }
      if (f < .32) {                                                                // low enough to walk up to: twig ends with every needle on them
        const cl = .027 + r() * .008, nt = Math.max(2, Math.round(l / .021));
        for (let i = 0; i <= nt; i++) for (const s0 of i === nt ? [0] : NEEDLE_ROWS) {
          const s = Math.sign(s0), row = Math.abs(s0) > 1 ? 1 : 0, t = i === nt ? .97 : (.22 + .78 * (i + r() * .6) / nt) * (row ? .8 : 1), p = sp(Math.min(1, t)), out = i === nt ? 0 : .55 + r() * .5, fwd = i === nt ? 1 : .45 + r() * .4, dn = -(.25 + r() * .6);
          if (row) { const h = wd * (.35 + r() * .3) * Math.sin(Math.min(1, t * 1.15) * 3.1416), sg = s; p[0] += px * sg * h + dx * h * .3; p[1] -= h * .45; p[2] += pz * sg * h + dz * h * .3; }
          let vx = px * s * out + dx * fwd, vy = dn, vz = pz * s * out + dz * fwd; const vl = Math.hypot(vx, vy, vz); vx /= vl; vy /= vl; vz /= vl;
          const root = [p[0] + px * s * wd * .25 * r(), p[1] - .004 * r(), p[2] + pz * s * wd * .25 * r()], c2 = cl * (.95 + r() * .6), tip = [root[0] + vx * c2, root[1] + vy * c2 * .8, root[2] + vz * c2];
          let wx = -vz, wz = vx; const wl = Math.hypot(wx, wz) || 1, hw = c2 * .36, tw = (r() - .5) * .5; wx *= hw / wl; wz *= hw / wl; const wy = tw * hw * .8;
          const n = [dx * .3 + px * s * .2, .92, dz * .3 + pz * s * .2], cc = [4, f, r()];
          const A = [root[0] - wx, root[1] - wy, root[2] - wz], B = [root[0] + wx, root[1] + wy, root[2] + wz], C = [tip[0] + wx, tip[1] + wy, tip[2] + wz], D = [tip[0] - wx, tip[1] - wy, tip[2] - wz];
          g.v(A, n, cc, [-1, 0]); g.v(B, n, cc, [1, 0]); g.v(C, n, cc, [1, 1]); g.v(A, n, cc, [-1, 0]); g.v(C, n, cc, [1, 1]); g.v(D, n, cc, [-1, 1]);
        }
      }
      for (const t of [.28 + r() * .1, .52 + r() * .1, .78 + r() * .1]) {          // sprays hanging from the bough, across it
        const p = sp(t), h = wd * (.5 + r() * .3) * (1 - t * .35), hang = h * (1.5 + r() * .7), fw = hang * (.2 + r() * .5), sk = (r() - .5) * .5, n = [dx * .75, .55, dz * .75];
        const ax = px + dx * sk, az = pz + dz * sk, c0 = [t * .5, f, rd], c1 = [Math.min(1, t * .5 + .5), f, rd];
        const A = [p[0] - ax * h * .85, p[1] + h * .08, p[2] - az * h * .85], B = [p[0] + ax * h * .85, p[1] + h * .08, p[2] + az * h * .85];
        const C = [p[0] + ax * h + dx * fw, p[1] - hang, p[2] + az * h + dz * fw], D = [p[0] - ax * h + dx * fw, p[1] - hang, p[2] - az * h + dz * fw];
        g.v(A, n, c0, [-.9, .0]); g.v(B, n, c0, [.9, .0]); g.v(C, n, c1, [.9, 1]); g.v(A, n, c0, [-.9, .0]); g.v(C, n, c1, [.9, 1]); g.v(D, n, c1, [-.9, 1]);   // a whole small bough, hung by its root
      }
    }
  }
  return g.build();
}
function leafGeo(seed) {
  const g = new Geo(), r = rng(seed);
  for (let i = 0; i < 5; i++) { const a0 = i / 5 * 6.2832, a1 = (i + 1) / 5 * 6.2832; g.v([Math.cos(a0) * .02, 0, Math.sin(a0) * .02], [Math.cos(a0), 0, Math.sin(a0)], [-1, 0, 0], [0, 0]); g.v([0, 0.6, 0], [0, 1, 0], [-1, 1, 0], [0, 0]); g.v([Math.cos(a1) * .02, 0, Math.sin(a1) * .02], [Math.cos(a1), 0, Math.sin(a1)], [-1, 0, 0], [0, 0]); }
  const lobes = []; for (let i = 0; i < 6; i++) lobes.push([(r() - .5) * .3, .5 + r() * .32, (r() - .5) * .3, .17 + r() * .09]);
  lobes.push([0, .62, 0, .26]);
  for (let i = 0; i < 150; i++) {
    const lb = lobes[i % lobes.length], th = r() * 6.2832, ph = Math.acos(1 - r() * 1.25), sr = lb[3] * (0.75 + r() * .3);
    const ox = Math.sin(ph) * Math.cos(th), oy = Math.cos(ph), oz = Math.sin(ph) * Math.sin(th);
    const c = [lb[0] + ox * sr, lb[1] + oy * sr * .9, lb[2] + oz * sr];
    const n = new THREE.Vector3(ox, oy + .7, oz).normalize(), t = new THREE.Vector3(-oz, 0, ox).normalize(); if (t.lengthSq() < .5) t.set(1, 0, 0);
    const b = new THREE.Vector3().crossVectors(n, t), rad = .05 + r() * .04, rd = r(), yf = Math.min(1, Math.max(0, (c[1] - .3) / .6)), outer = 2 + Math.min(1, Math.hypot(c[0], c[2]) / .34 * .5 + yf * .5);
    const P = a => [c[0] + (t.x * Math.cos(a) + b.x * Math.sin(a)) * rad, c[1] + (t.y * Math.cos(a) + b.y * Math.sin(a)) * rad, c[2] + (t.z * Math.cos(a) + b.z * Math.sin(a)) * rad];
    const nn = [n.x, n.y, n.z];
    for (let k = 0; k < 6; k++) { const a0 = k / 6 * 6.2832, a1 = (k + 1) / 6 * 6.2832; g.v(c, nn, [outer, yf, rd], [0, 0]); g.v(P(a0), nn, [outer, yf, rd], [Math.cos(a0), Math.sin(a0)]); g.v(P(a1), nn, [outer, yf, rd], [Math.cos(a1), Math.sin(a1)]); }
  }
  return g.build();
}
const treeMat = mat(`
  uniform vec2 uFade;                        // a tree changing between its far and near build: one dissolves into the other, never a jump
  void main(){
    if (uFade.y != 0.) { float dd = fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056,.00583715)))); if (uFade.y > 0. ? dd >= uFade.x : dd < uFade.x) discard; }
    vec3 alb; float ao; vec3 n = nrm(vN);
    if (vC.x < -0.5) {                       // bark: furrowed plates, lichen on the weather side
      float an = atan(n.z, n.x);
      float fur = noise(vec2(an*5., vP.y*1.1 + vP.x)) * .6 + noise(vec2(an*13., vP.y*3.3)) * .4;
      alb = mix(vec3(.035,.026,.02), vec3(.15,.105,.07), smoothstep(.25,.75,fur));
      alb = mix(alb, vec3(.14,.17,.11), smoothstep(.62,.85,noise(vec2(an*2., vP.y*.7)+4.))*.45);
      ao = .75;
      if (uWalk > .5) {
        vec2 buv = vec2(an*.4775, vP.y*.42 + vI.r*9.); vec4 s = texture2D(tBark, buv); vec4 s2 = texture2D(tRock, buv*.31);
        float nearK = 1.-smoothstep(25.,60.,length(vP-camPos));
        vec3 bk = mix(vec3(.014,.011,.009), vec3(.125,.098,.076), clamp(s.r*1.7-.25,0.,1.))*mix(vec3(.9,.95,1.05), vec3(1.12,1.,.84), s.g);              // grey-brown scales, near-black furrows
        bk = mix(bk, vec3(.17,.20,.13)*(.5+s.r), smoothstep(.5,.75,s2.r*.6+s.g*.4)*.6);                        // lichen
        bk = mix(bk, vec3(.07,.11,.035), smoothstep(.55,.8,s2.g)*(1.-smoothstep(.0,.07,vC.y))*.8);             // moss at the foot
        alb = mix(alb, bk, nearK); ao = mix(ao, .18+.82*smoothstep(.05,.55,s.g), nearK);
        alb *= 1.-.72*vC.z;                                                                                    // dead snags: dark, dry twigs
        n = bumpN(n, buv, (s.ba-.5)*9.*nearK);
      }
    }
    else if (vC.x > 3.5) {                   // twig ends close to: needle by needle
      float dist = length(vP-camPos); vec4 b = texture2D(tNeedle, vec2(vUv.x*.5+.5, vUv.y));
      if (dist > 30. || b.a < .3) discard;
      alb = vI*(.30+1.55*b.r)*(.75+.5*vC.z);
      alb = mix(alb, alb*vec3(1.5,1.7,1.0)+vec3(.005,.012,0.), b.g*.85);
      alb = mix(alb, vec3(.055,.040,.028), step(.5,b.b)*step(b.g,.1));
      ao = max(mix(.04, 1.15, pow(max(vC.y,0.),1.6)), .5)*(.8+.4*b.r);
      if (!gl_FrontFacing) n = -n; n = nrm(n + vec3(0.,.8,0.));
    }
    else if (vC.x > 1.5) {
      float o = vC.x-2.;
      if (noise(vUv*5.5+vC.z*40.) < .40 || length(vUv) > .9) discard;
      alb = vI*(.35+.65*o)*(.7+.6*noise(vP.xz*1.7+vP.y))*(.75+.5*vC.z);
      ao = mix(.06, 1.1, vC.y*vC.y)*mix(.25,1.,o);
    }
    else {
      float e = abs(vUv.x), hs = hash(vec2(floor(vUv.y*22.), floor(vC.z*57.)));
      float twig = abs(fract(vUv.y*15. - e*2.2 + vC.z*3.) - .5);
      float env = (0.55+0.45*hs);
      float tk = 1., tipF = smoothstep(.55,1.,vC.x), wood = 0., lift = 0.;
      if (uWalk > .5) {
        float dist = length(vP-camPos), nk = 1.-smoothstep(25.,70.,dist);
        vec4 b = texture2D(tBough, vec2(vUv.x*.5+.5, vUv.y*.98+.01));
        if (b.a < mix(.5,.15,smoothstep(34.,95.,dist)) || (vA.x > .5 && b.b < .5 && dist < 5.)) discard;                     // close to, the twig ends carry the needles and this is only the wood                                   // keep the air between the twigs for as long as the eye could find it
        tk = mix(1., .22+1.75*b.r, nk); tipF = mix(tipF, b.g*.8*(.4+.6*vC.x), nk); wood = b.b*nk*step(b.g,.1); lift = nk;
      } else if (e > env || (e > 0.10 && twig > 0.30 - e*0.10)) discard;
      alb = vI * mix(.5, 1.0, vC.x) * tk;
      alb = mix(alb, alb*vec3(1.45,1.6,1.0)+vec3(.004,.010,0.), tipF); alb *= .7+.6*vC.z;   // this year's growth at the tips
      alb = mix(alb, vec3(.05,.036,.026)*(.6+.8*vC.z), wood);
      alb *= .75+.5*noise(vP.xz*2.3);
      ao = mix(.04, 1.15, pow(smoothstep(0.0,1.,vC.y),1.6)) * mix(.22, 1., vC.x) * (.6+.6*hash(vec2(vC.z*31., vC.y*17.)));
      ao = mix(ao, max(ao, .30+.25*vC.x), lift);                                                  // standing under them, the low boughs are not a black wall
    }
    vec3 c = shade(alb, n, vP, ao, .45);
    float m = cutMask(vP);
    c += alb*vec3(.55,.74,.80)*ambI*uWalk*(1.-.7*m)*(.5+.5*smoothstep(-.2,.6,n.y))*(vC.x < -.5 ? .25 : 1.);           // sky light scattered down among the boughs
    vec3 vd = nrm(vP-camPos);
    c += alb*vec3(1.,.95,.6)*sunI*.9*m*ao*pow(max(dot(vd,sunDir),0.),2.)*shadowAt(vP+sunDir*1.5);   // needles lit through from behind
    gl_FragColor = vec4(fogged(c, vP),1.);
  }`, { side: THREE.DoubleSide, vertexShader: '#define SWAY\n' + VS });
{
  const NV = 4, NB = 3, lists = Array.from({ length: NV + NB }, () => []);
  const STEP = qf('sp', 3.9), wedge = qf('wedge', 0.36);
  const stumps = [];
  for (let gz = SZ - 230; gz < CAM.z + 10; gz += STEP) for (let gx = -290; gx < 290; gx += STEP) {
    const x = gx + rr(-.45, .45) * STEP, z = gz + rr(-.45, .45) * STEP;
    const dz = CAM.z - z; if (Math.abs(x) > wedge * Math.max(dz, 0) + 30) continue;
    const r = Math.hypot(x, z - SZ);
    if (r < 25) continue;
    if (Math.abs(x) < CUTW + 4.6 && z > SZ - 6) { if (Math.abs(x) < CUTW + 1.2 && R() < 0.8) stumps.push([x, z]); continue; }
    if (z < SZ - 70 && Math.abs(x) < 60) continue;
    if (Math.hypot(x - CAM.x, z - CAM.z) < 9) continue;
    if (R() < 0.10) continue;
    const top = smooth(60, 10, r);
    const h = (rr(13, 24) + (R() < 0.12 ? rr(4, 10) : 0)) * (1 - 0.45 * top) * (0.75 + 0.5 * fbm(x * 0.03, z * 0.03, 2));
    const kind = R();
    let c;
    if (kind < 0.62) c = [rr(.030, .046), rr(.058, .078), rr(.030, .040)];        // spruce
    else if (kind < 0.86) c = [rr(.024, .034), rr(.052, .068), rr(.042, .054)];   // fir, bluer
    else c = [rr(.055, .075), rr(.095, .12), rr(.030, .04)];                       // larch in new leaf
    const patch = fbm(x * 0.016 + 40, z * 0.016 + 11, 3), low = smooth(120, 20, groundH(x, z));
    if (patch > 0.60 && kind < 0.5) c = [rr(.05, .07), rr(.092, .118), rr(.030, .04)];
    if (dz > 150 && R() < 0.02 + 0.14 * low * smooth(.45, .62, patch) + 0.03 * low) {         // broadleaf in spring leaf, lower down; a few in flower
      const bl = R(), hb = rr(11, 17);
      const cb = (false) ? [rr(.50, .58), rr(.40, .46), rr(.42, .48)] : (bl < 0.55 ? [rr(.065, .085), rr(.115, .14), rr(.03, .045)] : [rr(.05, .068), rr(.095, .12), rr(.03, .045)]);
      lists[NV + Math.floor(R() * NB)].push({ x, z, h: hb, w: hb * rr(.62, .8), ry: R() * 6.28, c: cb, hh: hb }); continue;
    }
    lists[Math.floor(R() * NV)].push({ x, z, h, w: h * rr(.62, 1.0), ry: R() * 6.28, c, hh: h });
  }
  // tilt first, in the original order, so the poster forest stays tree-for-tree the same
  lists.forEach(L => L.forEach(t => { t.tx = rr(-.05, .05); t.tz = rr(-.05, .05); }));
  const R2 = rng(4242), r2 = (a, b) => a + (b - a) * R2();
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3();
  const geoHi = [], geoLo = [];
  for (let vi = 0; vi < NV + NB; vi++) { geoHi.push(vi < NV ? treeGeo(77 + vi * 13) : leafGeo(5 + vi * 7)); geoLo.push(vi < NV ? treeGeo(77 + vi * 13, true) : geoHi[vi]); }
  let total = 0;
  const fadeMat = fu => new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, { uFade: fu }), vertexShader: treeMat.vertexShader, fragmentShader: treeMat.fragmentShader, vertexColors: true, side: THREE.DoubleSide });
  function inst(geo, L, grp, m) {
    if (!L.length) return;
    const im = new THREE.InstancedMesh(geo, m || treeMat, L.length);
    L.forEach((t, i) => { e.set(t.tx, t.ry, t.tz); q.setFromEuler(e); M.compose(P3.set(t.x, groundH(t.x, t.z) - 0.3, t.z), q, S3.set(t.w, t.hh, t.w)); im.setMatrixAt(i, M); im.setColorAt(i, col.setRGB(t.c[0], t.c[1], t.c[2])); });
    im.computeBoundingSphere(); grp.add(im); total += L.length; return im;
  }
  const geoNear = []; for (let vi = 0; vi < NV; vi++) geoNear.push(treeGeoNear(77 + vi * 13)); LOD.trees = [];
  const chunk = (L, cs = 70) => { const m = new Map(); L.forEach(t => { const k = Math.floor(t.z / cs) * 2 + (t.x < 0 ? 1 : 0); if (!m.has(k)) m.set(k, []); m.get(k).push(t); }); return [...m.values()]; };
  // walk-only trees: the forest outside what the poster sees, and the young spruce thicket that walls the walkable strip
  const NEAR = 22, extra = Array.from({ length: NV }, () => []), thick = Array.from({ length: NV }, () => []);
  for (let gz = SZ - 230; gz < 175; gz += 5.6) for (let gx = -300; gx < 300; gx += 5.6) {
    const x = gx + r2(-2.4, 2.4), z = gz + r2(-2.4, 2.4), dz = CAM.z - z;
    if (z < CAM.z + 10 && Math.abs(x) <= wedge * Math.max(dz, 0) + 30) continue;
    if (Math.hypot(x, z - SZ) < 25) continue;
    const h = r2(13, 24) * (0.75 + 0.5 * fbm(x * 0.03, z * 0.03, 2));
    extra[Math.floor(R2() * NV)].push({ x, z, hh: h, w: h * r2(.62, 1), ry: R2() * 6.28, c: [r2(.030, .046), r2(.058, .078), r2(.030, .040)], tx: 0, tz: 0 });
  }
  const tk = (x, z) => { const h = r2(5, 10); thick[Math.floor(R2() * NV)].push({ x, z, hh: h, w: h * r2(.5, .7), ry: R2() * 6.28, c: [r2(.040, .055), r2(.078, .10), r2(.034, .044)], tx: r2(-.06, .06), tz: r2(-.06, .06) }); };
  for (let z = SZ - 30; z < 112; z += 1.5) for (const sd of [-1, 1]) { tk(sd * r2(25.6, 26.8), z + r2(-.4, .4)); tk(sd * r2(27.4, 29), z + r2(-.5, .5)); }
  for (let x = -26; x <= 26; x += 1.5) { tk(x, r2(107.8, 108.8)); tk(x + .7, r2(109.5, 111)); tk(x, SZ - r2(24.6, 25.8)); tk(x + .7, SZ - r2(26.6, 28)); }
  const grpPoster = new THREE.Group(), grpWalk = new THREE.Group(), grpWide = new THREE.Group(); scene.add(grpPoster, grpWalk, grpWide); grpWalk.visible = false; grpWide.visible = false; LOD.poster = grpPoster; LOD.walk = grpWalk; LOD.wide = grpWide;   // wide: the forest beyond the poster's 9:16 frame, shown at home on a wide window and always when walking
  lists.forEach((L, vi) => {
    const near = L.filter(t => Math.abs(t.x) < NEAR), far = L.filter(t => Math.abs(t.x) >= NEAR);
    if (vi < NV) {
      const cl = near.filter(t => Math.abs(t.x) < 15), rest = near.filter(t => Math.abs(t.x) >= 15);
      chunk(rest).forEach(c => inst(geoHi[vi], c, scene));
      chunk(cl, 32).forEach(c => { const ua = { value: new THREE.Vector2(0, -1) }, ub = { value: new THREE.Vector2(0, 1) }, a = inst(geoHi[vi], c, scene, fadeMat(ua)), b = inst(geoNear[vi], c, scene, fadeMat(ub)); b.visible = false; LOD.trees.push({ zc: c.reduce((s, t) => s + t.z, 0) / c.length, a, b, ua, ub, on: false, f: -1 }); });
    } else chunk(near).forEach(c => inst(geoHi[vi], c, scene));
    inst(geoHi[vi], far, grpPoster);
    chunk(far).forEach(c => inst(geoLo[vi], c, grpWalk));
    L.forEach(t => { if (Math.abs(t.x) < 27) COL.push([t.x, t.z, Math.max(.2, .027 * t.w), 'tree']); });
  });
  extra.concat(thick).forEach(L => L.forEach(t => { if (Math.abs(t.x) < 27 && t.z < 112 && t.z > SZ - 30) COL.push([t.x, t.z, Math.max(.12, .027 * t.w), 'tree']); }));
  extra.forEach((L, vi) => chunk(L).forEach(c => inst(geoLo[vi], c, grpWide)));
  thick.forEach((L, vi) => chunk(L).forEach(c => inst(geoLo[vi], c, grpWalk)));
  console.log('trees', total, 'stumps', stumps.length);


  // ---------- what she left along the way: stumps, the steps, stacked timber ----------
  let g = new Geo();
  const BARK = [.15, .11, .08], CUTF = [.78, .62, .40], TIMB = [.58, .555, .51];
  const stumpQ = [];
  for (const [x, z] of stumps) {
    if (Math.abs(x) < 1.9) continue;
    const hh = rr(.25, .5), rad = rr(.24, .42); rr(0, 1); rr(0, 1);
    for (let j = 0; j < 4; j++) { rr(0, 1); rr(0, 1); }
    stumpQ.push([x, z, hh, rad]);
  }
  // steps: split logs set into the slope, one every 0.8 m of path
  let z = CAM.z + 20; const ds = 0.8; g.cur = [5, 0]; const RS = rng(9091), RB = rng(4242), gS = new Geo(), gB = new Geo(), gP = new Geo(); gS.cur = [5, 0]; gB.cur = [5, 0];
  while (z > SZ + 9.8) {
    const y = groundH(0, z), sl = (groundH(0, z - 0.5) - y) / 0.5;
    const bz = bendX(z), tg = bz ? gS : g, yB = groundH(bz, z), mapx = v => bz ? bz + v * 1.08 : v;     // by the kept tree the same row is laid twice: straight (far view), and swung out round the root, a little wider (walking)
    const k = rr(.8, 1.12), w = rr(1.15, 1.35), sk = rr(-.06, .06);
    // each row is whatever stones were to hand: wide and narrow, thick and thin, bedded where they sat best
    let x = -w + sk + (RS() - .5) * .3; const xe = w + sk + (RS() - .5) * .3;
    while (x < xe - .22) {
      let wi = .34 + RS() * RS() * 1.15; if (xe - x - wi < .3) wi = xe - x;
      const di = Math.min(.8, .42 + RS() * .22 + wi * .17), kk = k * (.8 + RS() * .4), hue = (RS() - .5) * .09, c = [TIMB[0] * kk * (1 + hue), TIMB[1] * kk, TIMB[2] * kk * (1 - hue)];
      const czz = z - .03 + (RS() - .5) * .16, lift = (RS() - .5) * .08 + (wi > .9 ? .02 : 0);
      if (RS() > .09) stone(tg, x + wi / 2, czz, wi - .01, di, y + 0.085 + lift, y - 0.35, c, RS, sl);
      else if (RS() < .6) stone(tg, x + wi * (.3 + RS() * .4), czz + (RS() - .5) * .2, .2 + RS() * .14, .18 + RS() * .1, y + 0.04 + RS() * .04, y - 0.3, c, RS, sl);   // one gone, a cobble kicked into the gap
      if (bz) stone(gB, mapx(x + wi / 2), czz, wi * 1.08 - .01, di, yB + 0.085 + lift, yB - 0.35, c, RB, sl);                                                       // the swing is laid full: no stone missing
      const gap = .025 + RS() * RS() * .11;
      if (RS() < .8) TUFTS.push([mapx(x + wi + gap / 2), czz + (RS() - .5) * di * .7, .32 + RS() * .4]);        // grass finds the joints
      if (RS() < .6) TUFTS.push([mapx(x + wi * RS()), czz + (RS() < .5 ? -1 : 1) * (di / 2 + .03 + RS() * .06), .3 + RS() * .45]);
      x += wi + gap;
    }
    z -= Math.min(ds / Math.hypot(1, sl), .30 / Math.max(sl, .01));
  }
  g.cur = [0, 0];
  // stacked timber beside the path, now and then
  const stacks = [];
  for (let i = 0; i < 26; i++) {
    const zz = CAM.z - 30 - i * rr(11, 15) - rr(0, 5), side = R() < .5 ? -1 : 1; if (zz < SZ + 20) break;
    const x0 = side * rr(2.1, 2.6), len = rr(2.6, 4.2), y = groundH(x0, zz);
    const xa = side * 1.9, xb = side * (1.9 + Math.min(len, 3.0));
    const lay = (px, oz) => Math.max(groundH(px, zz + oz), groundH(px, zz + oz - .2), groundH(px, zz + oz + .2));                         // a log rests on the highest ground under it
    const off = inFind(side * 2.4, zz, .8) || inFind(side * 4.4, zz, .8), g0 = g; if (off) g = gP;
    for (let j = 0; j < 3; j++) { const rad = rr(.17, .24), oz = (j - 1) * .42, k = rr(.85, 1.1); g.cyl([xa, lay(xa, oz) + rad - .015, zz + oz], [xb, lay(xb, oz) + rad * .9 - .015, zz + oz], rad, rad * .9, 14, BARK, [CUTF[0] * k, CUTF[1] * k, CUTF[2] * k]); }
    for (let j = 0; j < 2; j++) { const rad = .2, oz = (j - .5) * .42, xc = xb - side * .2; g.cyl([xa, lay(xa, oz) + .54, zz + oz], [xc, lay(xc, oz) + .52, zz + oz], rad, rad * .9, 14, BARK, CUTF); }
    stacks.push([side, zz]);
    if (!off) BOX.push([Math.min(xa, xb) - .03, Math.max(xa, xb) + .03, zz - .68, zz + .82, 'stack']);
    g.box(Math.min(xa, xb) + .4, Math.min(xa, xb) + .52, y - 1.2, y + .9, zz + .68, zz + .8, BARK); g.box(Math.max(xa, xb) - .9, Math.max(xa, xb) - .78, y - 1.2, y + .9, zz + .68, zz + .8, BARK);
    g = g0;
  }

  // the stumps of what she felled to open the cut: clear of the steps, the stacks and each other
  { const S = rng(4177), lite = TEXQ < 1024, done = [];
    for (let [x, z, hh, rad] of stumpQ) {
      const axe = S() < .6, sx = Math.sign(x); x = sx * Math.max(Math.abs(x), 1.95 + rad * 2.05);
      if (z > 102.5 || stacks.some(t => t[0] === sx && Math.abs(z - t[1]) < 2.2 && Math.abs(x) < 6.2) || done.some(d => Math.hypot(d[0] - x, d[1] - z) < 2.4)) { for (let i = 0; i < 4; i++) S(); continue; }
      const off = inFind(x, z, rad * 1.3);
      buildStump(off ? gP : g, x, z, rad, hh, S, axe, lite); done.push([x, z]); if (!off) COL.push([x, z, rad * 1.3, 'stump']);
    }
    console.log('stumps built', done.length); window.__stumps = done; }
  // timber piled across the roadhead: the line starts here
  { const zz = 105.4, y = groundH(0, zz); BOX.push([-3.85, 3.85, zz - 1.42, zz + 1.42, 'stack']); [[-1.05, -.35, .35, 1.05], [-.7, 0, .7], [-.35, .35]].forEach((row, j) => row.forEach(oz => g.cyl([-3.6 + rr(-.2, .2), y + .32 + j * .58, zz + oz], [3.6 + rr(-.2, .2), y + .36 + j * .58, zz + oz], .35, .32, 16, BARK, CUTF.map(v => v * rr(.8, 1.1))))); }
  // ---------- her place on the summit: see ./house.js
  g.slab = (x0, x1, z0, z1, yt, yb, col) => slab(g, x0, x1, z0, z1, yt, yb, col, RS);
  const gd = new Geo(); gd.slab = g.slab;
  buildHouse(g, HPAD, SZ, rr, gd);
  const solidMat = mat(solidFrag(HPAD, SZ, qf('bounce', 0.06), true));
  const solid = new THREE.Mesh(g.build(), solidMat);
  solid.frustumCulled = false; scene.add(solid);
  { const mk = (ge, grp) => { const m = new THREE.Mesh(ge.build(), solidMat); m.frustumCulled = false; grp.add(m); return m; };
    LOD.lineS = mk(gS, scene); LOD.lineB = mk(gB, scene); LOD.lineB.visible = false; LOD.lineB.userData.noShadow = true; mk(gP, grpPoster); }
  // the two leaves of the door are their own mesh: each turns on its pins, inward
  { const geo = gd.build(), pos = geo.attributes.position, nor = geo.attributes.normal, p0 = pos.array.slice(), n0 = nor.array.slice(), leaf = new Int8Array(pos.count);
    for (let i = 0; i < pos.count; i += 3) { const cx = (p0[i * 3] + p0[i * 3 + 3] + p0[i * 3 + 6]) / 3, sgn = Math.abs(cx) < 1.5 ? (cx < 0 ? -1 : 1) : 0; leaf[i] = leaf[i + 1] = leaf[i + 2] = sgn; }
    const dm = new THREE.Mesh(geo, solidMat); dm.frustumCulled = false; scene.add(dm);
    LOD.setDoor = a => {
      const c = Math.cos(a), sn = Math.sin(a), pz = SZ + 1.06, P = pos.array, N = nor.array;
      for (let i = 0; i < pos.count; i++) { const sg = leaf[i]; if (!sg) continue; const j = i * 3, dx = p0[j] - sg * 1.5, dz = p0[j + 2] - pz;
        P[j] = sg * 1.5 + dx * c - sg * dz * sn; P[j + 2] = pz + sg * dx * sn + dz * c; N[j] = n0[j] * c - sg * n0[j + 2] * sn; N[j + 2] = sg * n0[j] * sn + n0[j + 2] * c; }
      pos.needsUpdate = true; nor.needsUpdate = true;
    }; }
  // the sheet of noon that comes down through the slit, and the dust that only shows inside it
  { const F = HPAD + HOUSE.T + IN.F, C = HPAD + HOUSE.T + IN.C, z0 = SZ + IN.Z0, z1 = SZ + IN.Z1;
    const NZ = `float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); } float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }`;
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([0, F, z0, 0, F, z1, 0, C, z1, 0, F, z0, 0, C, z1, 0, C, z0], 3));
    const sm = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 camPos; uniform float uT; varying vec3 vP; ${NZ}
        void main(){ float lz = vP.z - (${SZ.toFixed(1)}), up = ${C.toFixed(2)} - vP.y, zc = lz - up*${IN.COT.toFixed(4)};
          float on = smoothstep(${IN.SL0}, ${IN.SL0 + .9}, zc)*(1.-smoothstep(${(IN.SL1 - .9).toFixed(3)}, ${IN.SL1.toFixed(3)}, zc));
          float st = ${F.toFixed(2)} + clamp((lz - (${IN.SZ0}))*${(IN.RISE / (IN.SZ1 - IN.SZ0)).toFixed(4)}, 0., ${IN.RISE});
          on *= mix(.35, 1., smoothstep(-.08,.06, vP.y - st));
          float streak = .5+.5*noise(vec2(zc*7., 3.))*(.7+.3*noise(vec2(zc*31., up*.2 + uT*.03)));
          vec3 v = normalize(vP - camPos); float graze = min(1./max(abs(v.x), .22), 4.5);
          gl_FragColor = vec4(vec3(1.,.92,.76)*on*streak*graze*.026*(.45+.55*smoothstep(0.,7.,up)), 1.); }` });
    const sheet = new THREE.Mesh(sg, sm); sheet.frustumCulled = false; sheet.userData.noShadow = true; sheet.renderOrder = 5; scene.add(sheet);
    const N = COARSE0 ? 260 : 520, dp = [], dc = [], R = rng(9091);
    for (let i = 0; i < N; i++) { dp.push((R() - .5) * .15, R(), IN.SL0 + .1 + R() * (IN.SL1 - IN.SL0 - .2)); dc.push(.3 + R(), R() * 6.28, .5 + R() * R() * 2.2); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3));
    const dmat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uT, uPx; attribute vec3 color; varying float vK;
        void main(){ float H = ${(C - F).toFixed(2)}; float up = mod(position.y*H + uT*.035*color.x, H); float lz = position.z + up*${IN.COT.toFixed(4)};
          vec3 p = vec3(position.x + .03*sin(uT*.31*color.x + color.y), ${C.toFixed(2)} - up, ${SZ.toFixed(1)} + lz + .05*sin(uT*.23 + color.y*2.));
          float st = ${F.toFixed(2)} + clamp((lz - (${IN.SZ0}))*${(IN.RISE / (IN.SZ1 - IN.SZ0)).toFixed(4)}, 0., ${IN.RISE});
          vec4 mv = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; float d = max(-mv.z, .2);
          float sz = .006*color.z*uPx/d; vK = (lz < ${IN.Z1 - .05} ? 1. : 0.)*mix(.3, 1., step(st, p.y))*(.55+.45*sin(uT*(.6+color.x) + color.y*5.))*min(1., sz*sz)*smoothstep(.25,.7,d);
          gl_PointSize = clamp(sz, 1., 9.); }`,
      fragmentShader: `varying float vK; void main(){ vec2 q = gl_PointCoord - .5; float a = smoothstep(.5,.1,length(q)); gl_FragColor = vec4(vec3(1.,.90,.70)*a*vK*2.6, 1.); }` });
    const dust = new THREE.Points(dg, dmat); dust.frustumCulled = false; dust.userData.noShadow = true; dust.renderOrder = 6; scene.add(dust);
    LOD.inside = [sheet, dust]; sheet.visible = dust.visible = false; }
  // ---------- six things she left out of doors, some by the line, some well off it: each one only she would have made (walking world only) ----------
  { const gx = new Geo(), S = rng(60606), sr = (a, b) => a + (b - a) * S(), F = LOD.finds = {}, extraMesh = [];
    const busy = (x0, x1, z0, z1) => COL.some(c => c[0] > x0 - c[2] && c[0] < x1 + c[2] && c[1] > z0 - c[2] && c[1] < z1 + c[2]) || BOX.some(b => b[0] < x1 && b[1] > x0 && b[2] < z1 && b[3] > z0);
    const clearZ = (x0, x1, z, hl) => { for (let d = 0; d < 30; d += .75) for (const s of [1, -1]) if (!busy(x0, x1, z + s * d - hl, z + s * d + hl)) return z + s * d; return z; };
    const nz3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const crs = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
    const fq = (a, b, c, d, out, col, aux) => { let n = nz3(crs(a, b, d)); if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) { const t = b; b = d; d = t; n = [-n[0], -n[1], -n[2]]; } for (const p of [a, b, c, a, c, d]) gx.v(p, n, col, null, aux); };
    // a peeled pole: a cylinder whose skin is clean wood, not bark
    const pole = (A, B, r0, r1, seg, col, cap) => { const i0 = gx.a.length, ax = Math.abs(B[0] - A[0]) > Math.abs(B[1] - A[1]) && Math.abs(B[0] - A[0]) > Math.abs(B[2] - A[2]) ? 0 : (Math.abs(B[1] - A[1]) > Math.abs(B[2] - A[2]) ? 1 : 2);
      gx.cyl(A, B, r0, r1, seg, col, cap); for (let k = i0; k < gx.a.length; k += 3) if (gx.a[k + 2] === 2) { gx.a[k] = ax; gx.a[k + 1] = (A[0] * 3.7 + A[2] * 1.9) % 1; gx.a[k + 2] = 3; } };
    // a boulder: a lumpy block; clip() may press part of it flat (a split face, a dressed top) and says which way that face looks
    const rock = (cx, cy, cz, rx, ry, rz, col, seed, clip, moss, mx = 1) => {
      const NU = 22, NV = 13, V = [], T = [], ctr = [cx, cy, cz];
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const th = (i % NU) / NU * 6.2832, ph = j / NV * 3.1416, dx = Math.sin(ph) * Math.cos(th), dy = Math.cos(ph), dz = Math.sin(ph) * Math.sin(th);
        const sq = Math.pow(Math.pow(Math.abs(dx), 3.2) + Math.pow(Math.abs(dy), 3.2) + Math.pow(Math.abs(dz), 3.2), -1 / 3.2);
        const k = sq * (1 + .30 * (fbm(dx * 1.6 + dy + seed, dz * 1.6 - dy + seed * 2.3, 3) - .5) + .10 * (fbm(dx * 6 + seed, dz * 6 + dy * 5, 2) - .5));
        const p = [cx + mx * dx * rx * k, cy + dy * ry * k, cz + dz * rz * k]; V.push({ p, fl: clip ? clip(p) : null, n: [0, 0, 0] });
      }
      const id = (i, j) => j * (NU + 1) + i;
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) for (const t of [[id(i, j), id(i + 1, j), id(i + 1, j + 1)], [id(i, j), id(i + 1, j + 1), id(i, j + 1)]]) {
        const A = V[t[0]], B = V[t[1]], C = V[t[2]]; let n = crs(A.p, B.p, C.p); if (Math.hypot(n[0], n[1], n[2]) < 1e-9) continue;
        const ref = A.fl && B.fl && C.fl ? A.fl : [(A.p[0] + B.p[0] + C.p[0]) / 3 - ctr[0], (A.p[1] + B.p[1] + C.p[1]) / 3 - ctr[1], (A.p[2] + B.p[2] + C.p[2]) / 3 - ctr[2]];
        if (n[0] * ref[0] + n[1] * ref[1] + n[2] * ref[2] < 0) { const q = t[1]; t[1] = t[2]; t[2] = q; n = [-n[0], -n[1], -n[2]]; }
        for (const q of t) { const N = V[q].n; N[0] += n[0]; N[1] += n[1]; N[2] += n[2]; } T.push(t);
      }
      for (let j = 0; j <= NV; j++) { const a = V[id(0, j)].n, b = V[id(NU, j)].n, s = [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; V[id(0, j)].n = s; V[id(NU, j)].n = s; }
      for (const j of [0, NV]) { const s = [0, 0, 0]; for (let i = 0; i <= NU; i++) { const n = V[id(i, j)].n; s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; } for (let i = 0; i <= NU; i++) V[id(i, j)].n = s; }
      for (const t of T) for (const q of t) { const v = V[q], n = v.fl || nz3(v.n); gx.v(v.p, n, col, null, [v.fl ? .04 : moss * (.25 + .75 * Math.max(0, n[1])), 0, 0]); }
    };
    const TIMB = [.58, .555, .51], PEEL = [.52, .40, .25];
    // 1. by the path, low down: a basin cut in a stone, fed by a wooden runnel; a cup upside down on the rim
    { const x0 = -2.95, z0 = clearZ(-3.85, -2.05, 36, 1.4), y0 = groundH(x0, z0), top = y0 + .58;
      gx.cur = [5, 0]; rock(x0, y0 + .12, z0, .66, .64, .8, [.44, .42, .39], 3.1, p => p[1] > top ? (p[1] = top, [0, 1, 0]) : null, .9);
      gx.cur = [0, 0]; pole([x0 - .30, top + .66, z0 - 1.75], [x0 - .04, top + .19, z0 - .26], .05, .045, 8, PEEL, PEEL.map(v => v * .8));
      const gy = groundH(x0 - .24, z0 - 1.3); pole([x0 - .25, gy - .3, z0 - 1.3], [x0 - .22, top + .47, z0 - 1.3], .035, .03, 7, [.2, .14, .09], [.3, .22, .14]);
      pole([x0 + .34, top, z0 + .3], [x0 + .34, top + .085, z0 + .3], .046, .038, 10, [.36, .25, .14], [.3, .2, .11]);
      const wg = new THREE.BufferGeometry(), wy = top + .008, a = .3, b = .44; wg.setAttribute('position', new THREE.Float32BufferAttribute([x0 - a, wy, z0 - b, x0 - a, wy, z0 + b, x0 + a, wy, z0 + b, x0 - a, wy, z0 - b, x0 + a, wy, z0 + b, x0 + a, wy, z0 - b], 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute([-1, -1, -1, 1, 1, 1, -1, -1, 1, 1, 1, -1], 2));
      const wm = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
        vertexShader: `varying vec2 vQ; varying vec3 vP; void main(){ vQ = uv; vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform vec3 camPos; uniform float uT, ambI; varying vec2 vQ; varying vec3 vP;
          void main(){ float r = length(vQ); if (r > 1.) discard; vec3 v = normalize(vP - camPos); float fr = pow(1.-clamp(-v.y,0.,1.), 3.);
            float d = length(vQ - vec2(-.1,-.55)), rip = sin(d*26. - uT*5.5)*exp(-d*2.6);
            vec3 c = mix(vec3(.010,.016,.014), vec3(.30,.37,.42)*ambI*1.5, clamp(fr*.55 + .03 + rip*.05, 0., 1.));
            gl_FragColor = vec4(c, smoothstep(1., .8, r)*.96); }` });
      const wmesh = new THREE.Mesh(wg, wm); wmesh.frustumCulled = false; wmesh.userData.noShadow = true; wmesh.renderOrder = 4; extraMesh.push(wmesh);
      COL.push([x0, z0, .74, 'find']); F.spring = { x: x0, z: z0, r: 4.2, g: [x0 + .1, top + .5, z0] }; }
    // 2. on the line itself: the one tree she did not fell. The stones run past its foot; she packed a kerb round the root.
    { const x0 = KEEPT.x, z0 = KEEPT.z, y0 = groundH(x0, z0);
      LOD.kept = inst(treeGeoNear(90, .27), [{ x: x0, z: z0, hh: 24, w: 12.5, ry: 1.3, c: [.034, .062, .036], tx: .01, tz: -.012 }], grpWalk);
      COL.push([x0, z0, .6, 'tree']); gx.cur = [5, 0];                 // the trunk and the swell of its root, nothing more: the swing of the stones stays clear of it
      for (let i = 0; i < 7; i++) { const a = 3.1416 * (.55 + i / 6 * .9), px = x0 + Math.cos(a) * sr(.78, .9), pz = z0 + Math.sin(a) * sr(.8, .92) * (i % 2 ? 1 : .96), k = sr(.75, 1.05); stone(gx, px, pz, sr(.34, .5), sr(.26, .36), groundH(px, pz) + sr(.1, .17), groundH(px, pz) - .3, TIMB.map(v => v * k), S, 0); }
      F.tree = { x: x0, z: z0, r: 5, g: [x0 - .55, y0 + 1.5, z0 + .3] }; }
    // 3. higher: a boulder lay across the line. She did not go round: it stands in two halves, and the path goes between
    { const z0 = ROCKZ, y0 = groundH(0, z0) + .2, c = 1.9;
      gx.cur = [5, 0];
      for (const sd of [-1, 1]) { rock(sd * (c + 1.1), y0, z0, 2.2, 2.7, 2.9, [.42, .40, .375], 7.3, p => p[0] * sd < c ? (p[0] = sd * c, [-sd, 0, 0]) : null, .85, sd);       // the same block, mirrored: the two faces are one break
        BOX.push(sd > 0 ? [c, 3.86, z0 - 3.4, z0 + 3.4, 'rock'] : [-3.86, -c, z0 - 3.4, z0 + 3.4, 'rock'], sd > 0 ? [3.86, 5.61, z0 - 2.8, z0 + 2.8, 'rock'] : [-5.61, -3.86, z0 - 2.8, z0 + 2.8, 'rock']); }
      F.rock = { x: 0, z: z0, r: 6.5, g: [c - .1, y0 + 1.6, z0 + .4] }; }
    // 4. in the wood, off to the right: the easy way she tried first. It bends with the slope, fourteen stones, and stops
    { const tr = COL.filter(c => c[3] === 'tree' && c[0] > 3 && c[0] < 25 && c[1] < -50 && c[1] > -110), zb = -72; let last = null, mid = null, sp = null; gx.cur = [5, 0];
      for (let i = 0; i < 14; i++) { const s = i / 13; let x = 5.6 + 13.6 * s + sr(-.12, .12), z = zb - 9.5 * Math.sin(s * 1.7) + sr(-.12, .12);
        for (let t = 0; t < 8 && tr.some(c => Math.hypot(c[0] - x, c[1] - z) < c[2] + .62); t++) z += (t % 2 ? -1 : 1) * (.5 + t * .35);
        const y = groundH(x, z), k = sr(.85, 1.05); stone(gx, x, z, sr(.66, .95), sr(.5, .64), y + sr(.07, .12), y - .32, [TIMB[0] * k * .9, TIMB[1] * k, TIMB[2] * k * .86], S, 0);
        last = [x, y, z]; if (i === 9) mid = [x, y, z]; if (i === 10) sp = [x, y, z]; }
      U.uSpot.value[1].set(sp[0], sp[1], sp[2], 5.5);
      F.bend = { x: mid[0], z: mid[2], r: 5.5, g: [last[0], last[1] + .7, last[2]] }; }
    // 5. deeper in, on the left: a peeled bar between two trees that were already the right distance apart; the middle of it is polished
    { const tt = lists.slice(0, NV).flat().filter(t => t.x < -8.6 && t.x > -15 && t.z < -130 && t.z > -235); let best = null;
      for (const a of tt) for (const b of tt) { if (a === b || a.x > b.x) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 1.9 || d > 2.9) continue; const sc = Math.abs((a.z + b.z) / 2 + 175) + Math.abs(d - 2.3) * 20; if (!best || sc < best[0]) best = [sc, a, b]; }
      if (best) { const a = best[1], b = best[2], y = Math.max(groundH(a.x, a.z), groundH(b.x, b.z)) + 2.26, ux = (b.x - a.x), uz = (b.z - a.z), d = Math.hypot(ux, uz), ex = ux / d, ez = uz / d;
        const P = t => [a.x + ex * t, y, a.z + ez * t], dark = [.50, .40, .26], shine = [.86, .70, .47];
        gx.cur = [0, 0]; pole(P(-.45), P(d * .3), .05, .05, 10, dark, dark); pole(P(d * .3), P(d * .7), .048, .048, 10, shine); pole(P(d * .7), P(d + .45), .05, .05, 10, dark, dark);
        U.uSpot.value[0].set(a.x + ux / 2, y - 1.2, a.z + uz / 2, 3.4);
        F.bar = { x: a.x + ux / 2, z: a.z + uz / 2, r: 5, g: [a.x + ux / 2, y, a.z + uz / 2] }; console.log('bar between', a.x.toFixed(1), a.z.toFixed(1), b.x.toFixed(1), b.z.toFixed(1)); } }
    // 6. round the side of the house, at the back corner by the parapet: her whetstone on a block, worn into a curve
    { const x0 = 14.25, z0 = SZ - 11.7, y0 = HPAD + HOUSE.T, top = y0 + .56, L = .27, Wd = .085, Hs = .11, SAND = [.96, .86, .64];
      gx.cur = [0, 0]; gx.cyl([x0, y0 - .02, z0], [x0, top, z0], .31, .29, 14, [.15, .11, .08], [.62, .5, .33]);
      gx.cur = [5, 0]; const ty = u => top + Hs - .038 * Math.sin(3.1416 * u) * (u > .04 && u < .96 ? 1 : 0), NS = 10;
      for (let i = 0; i < NS; i++) { const u0 = i / NS, u1 = (i + 1) / NS, xa = x0 - L + 2 * L * u0, xb = x0 - L + 2 * L * u1;
        fq([xa, ty(u0), z0 - Wd], [xb, ty(u1), z0 - Wd], [xb, ty(u1), z0 + Wd], [xa, ty(u0), z0 + Wd], [0, 1, 0], SAND, [0, 0, 0]);
        for (const s of [-1, 1]) fq([xa, top, z0 + s * Wd], [xb, top, z0 + s * Wd], [xb, ty(u1), z0 + s * Wd], [xa, ty(u0), z0 + s * Wd], [0, 0, s], SAND, [.2, 0, 0]); }
      for (const s of [-1, 1]) fq([x0 + s * L, top, z0 - Wd], [x0 + s * L, top, z0 + Wd], [x0 + s * L, top + Hs, z0 + Wd], [x0 + s * L, top + Hs, z0 - Wd], [s, 0, 0], SAND, [.2, 0, 0]);
      COL.push([x0, z0, .36, 'find']); F.whet = { x: x0, z: z0, r: 3.2, g: [x0, top + .45, z0] }; }
    gx.cur = [0, 0];
    const fm = new THREE.Mesh(gx.build(), solidMat); fm.frustumCulled = false; fm.userData.noShadow = true; grpWalk.add(fm); for (const m of extraMesh) grpWalk.add(m);
    console.log('finds', JSON.stringify(Object.fromEntries(Object.entries(F).map(([k, v]) => [k, [+v.x.toFixed(1), +v.z.toFixed(1)]])))); }
}

// ---------- grass along the edges of the cut (walk only) ----------
{
  const rg = rng(555), g = new Geo(), NBL = 20;
  for (let b = 0; b < NBL; b++) {
    const a = rg() * 6.28, d = rg() * .17, bx = Math.cos(a) * d, bz = Math.sin(a) * d, h = .07 + rg() * rg() * .34, lean = .03 + rg() * .5 * h * 2, la = a + (rg() - .5) * 2, w = .0035 + rg() * .004, fa = rg() * 3.14;
    const wx = Math.cos(fa) * w, wz = Math.sin(fa) * w, lx = Math.cos(la), lz = Math.sin(la), sh = rg();
    const pt = t => [bx + lx * lean * t * t, h * t * (1 - .25 * t * t), bz + lz * lean * t * t], nn = [-wz / w * .5, .8, wx / w * .5];
    const ts = [0, .4, .75, 1];
    for (let i = 0; i < 3; i++) {
      const p0 = pt(ts[i]), p1 = pt(ts[i + 1]), k0 = 1 - ts[i] * .8, k1 = 1 - ts[i + 1] * .95;
      const A = [p0[0] - wx * k0, p0[1], p0[2] - wz * k0], B = [p0[0] + wx * k0, p0[1], p0[2] + wz * k0], C = [p1[0] + wx * k1, p1[1], p1[2] + wz * k1], D = [p1[0] - wx * k1, p1[1], p1[2] - wz * k1];
      g.v(A, nn, [ts[i], sh, 0]); g.v(B, nn, [ts[i], sh, 0]); g.v(C, nn, [ts[i + 1], sh, 0]);
      if (i < 2) { g.v(A, nn, [ts[i], sh, 0]); g.v(C, nn, [ts[i + 1], sh, 0]); g.v(D, nn, [ts[i + 1], sh, 0]); }
    }
  }
  const geo = g.build();
  const gm = mat(`
    void main(){
      float t = vC.x; vec3 n = nrm(vN); if (!gl_FrontFacing) n = -n; n = nrm(n + vec3(0.,.6,0.));
      vec3 alb = mix(vec3(.018,.026,.010), vI, smoothstep(0.,.8,t)) * (.6+.6*vC.y);
      alb = mix(alb, vec3(.20,.17,.085), step(.72,vC.y)*smoothstep(.2,.9,t));                  // last year's dead blades among the new
      alb = mix(alb, alb*vec3(1.35,1.2,.6), smoothstep(.6,1.,t)*vC.y);
      float ao = mix(.25, 1., t);
      vec3 c = shade(alb, n, vP, ao, .6);
      vec3 vd = nrm(vP-camPos);
      c += alb*vec3(1.,.95,.55)*sunI*.5*cutMask(vP)*t*pow(max(dot(vd,sunDir),0.),2.)*shadowAt(vP+vec3(0.,.1,0.));
      gl_FragColor = vec4(fogged(c, vP),1.);
    }`, { side: THREE.DoubleSide, vertexShader: '#define GSWAY\n' + VS });
  const DENS = TEXQ < 1024 ? 6 : 10, CH = 30, chunks = new Map();
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), col = new THREE.Color();
  for (let z = SZ - 24; z < 106; z += 1) for (const sd of [-1, 1]) for (let i = 0; i < DENS * 4; i++) {
    const r = Math.hypot(sd, z - SZ);
    const ax = r < 30 ? 2.6 + rg() * 22 : 1.32 + rg() * rg() * 0 + rg() * 4.0, x = sd * ax, zz = z + rg();
    if (Math.hypot(x, zz - SZ) < 19.5) continue;
    { const b = bendX(zz); if (b && Math.abs(x - b) < 1.62) continue; }     // none through the stones where they swing out
    const pch = vnoise(x * .55 + 31, zz * .55 + 7) * .65 + vnoise(x * 2.1, zz * 2.1 + 3) * .35;
    const edge = smooth(1.3, 3.4, ax);
    if (pch < .62 - .22 * edge) continue;
    const k = Math.floor(zz / CH); if (!chunks.has(k)) chunks.set(k, []);
    chunks.get(k).push([x, zz, .7 + rg() * .8 + edge * .6, rg() * 6.28, rg(), pch]);
  }
  for (const t of TUFTS) { const k = Math.floor(t[1] / CH); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push([t[0], t[1], t[2], rg() * 6.28, rg(), .3 + rg() * .6]); }
  LOD.grass = [];
  for (const [k, L] of chunks) {
    const im = new THREE.InstancedMesh(geo, gm, L.length);
    L.forEach((t, i) => { e.set(0, t[3], 0); q.setFromEuler(e); const s = STUMPS.some(u => Math.abs(u[1] - t[1]) < 1 && Math.hypot(u[0] - t[0], u[1] - t[1]) < u[2] + .12) ? 0 : t[2]; M.compose(P3.set(t[0], groundH(t[0], t[1]) - .02, t[1]), q, S3.set(s, s * (.8 + t[4] * .5), s)); im.setMatrixAt(i, M); im.setColorAt(i, col.setRGB(.055 + t[4] * .045, .095 + t[5] * .05, .028 + t[4] * .02)); });
    im.userData.noShadow = true; im.userData.zc = (k + .5) * CH; im.visible = false; im.frustumCulled = false; scene.add(im); LOD.grass.push(im);
  }
}

// ---------- shadow map (static sun: once) ----------
{
  const SW = 1024, SH = Math.min(COARSE0 ? 2048 : 6144, renderer.capabilities.maxTextureSize);      // phones: nothing over 2048 a side; nowhere over what the GPU says it can hold
  const rt = new THREE.WebGLRenderTarget(SW, SH, { depthBuffer: true, depthTexture: new THREE.DepthTexture(SW, SH, THREE.FloatType) });
  rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  const C = new THREE.Vector3(0, 90, -110);
  const lcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1000);
  lcam.position.copy(C).addScaledVector(SUN, 500); lcam.lookAt(C); lcam.updateMatrixWorld();
  const inv = lcam.matrixWorld.clone().invert(), v = new THREE.Vector3();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let z = SZ - 40; z <= CAM.z + 30; z += 10) for (const x of [-30, 30]) for (const dy of [-2, 54]) {
    v.set(x, groundH(0, z) + dy, z).applyMatrix4(inv); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, -v.z); z1 = Math.max(z1, -v.z);
  }
  lcam.left = x0; lcam.right = x1; lcam.bottom = y0; lcam.top = y1; lcam.near = Math.max(1, z0 - 20); lcam.far = z1 + 20; lcam.updateProjectionMatrix();
  U.lightVP.value.multiplyMatrices(lcam.projectionMatrix, lcam.matrixWorldInverse); U.shTexel.value.set(1 / SW, 1 / SH);
  const dm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `void main(){ vec4 wp = vec4(position,1.);
    #ifdef USE_INSTANCING
      wp = instanceMatrix*wp;
    #endif
    gl_Position = projectionMatrix*viewMatrix*modelMatrix*wp; }`, fragmentShader: `void main(){ gl_FragColor = vec4(1.); }` });
  LOD.bakeShadow = () => {
    const st = []; scene.traverse(o => { st.push(o, o.visible); if (o.userData.noShadow) o.visible = false; });
    LOD.poster.visible = true; LOD.walk.visible = false; LOD.wide.visible = false; LOD.lineS.visible = true;       // as the world stands when the page opens
    scene.overrideMaterial = dm; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, lcam); scene.overrideMaterial = null; renderer.setRenderTarget(null);
    for (let i = 0; i < st.length; i += 2) st[i].visible = st[i + 1];
    U.shadowMap.value = rt.depthTexture; };
  LOD.bakeShadow();
}

// ---------- accumulate + finish ----------
const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
const fsScene = new THREE.Scene(), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); fsQuad.frustumCulled = false; fsScene.add(fsQuad);
const SAFE = `float f1(float x){ return (x >= 0. && x <= 48.) ? x : (x > 48. ? 48. : 0.); } vec3 safe(vec3 c){ return vec3(f1(c.r), f1(c.g), f1(c.b)); } `;   // every pass of the glow chain refuses NaN / Inf / negative input
const FSV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`;
function pass(m, target) { fsQuad.material = m; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }
const mAdd = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: FSV, fragmentShader: SAFE + `uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(min(safe(texture2D(t,vUv).rgb), vec3(24.)),1.); }`, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true });
const mCopy = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 }, thr: { value: 0 } }, vertexShader: FSV, fragmentShader: SAFE + `uniform sampler2D t; uniform float k, thr; varying vec2 vUv; void main(){ vec3 c = safe(texture2D(t,vUv).rgb*k); float l = max(c.r,max(c.g,c.b)); c *= smoothstep(thr, thr*2.+.001, l); gl_FragColor = vec4(c,1.); }`, depthTest: false, depthWrite: false });
const mBright = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 }, thr: { value: 1.1 }, px: { value: new THREE.Vector2() }, kar: { value: 0 } }, vertexShader: FSV, fragmentShader: SAFE + `uniform sampler2D t; uniform float k, thr, kar; uniform vec2 px; varying vec2 vUv;
  vec4 tap(vec2 o){ vec3 c = min(safe(texture2D(t, vUv+o*px).rgb*k), vec3(mix(48., 6., kar))); float l = max(c.r,max(c.g,c.b)); c *= smoothstep(thr, thr*2.+.001, l); float w = mix(1., 1./(1.+max(c.r,max(c.g,c.b))), kar); return vec4(c*w, w); }
  void main(){ vec4 a = tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)); gl_FragColor = vec4(a.rgb/a.a,1.); }`, depthTest: false, depthWrite: false });
const mBlur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: FSV, fragmentShader: SAFE + `uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t,vUv).rgb*.227; c += (texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c += (texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.070; gl_FragColor = vec4(safe(c),1.); }`, depthTest: false, depthWrite: false });
const mFinal = new THREE.ShaderMaterial({
  uniforms: { t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, tm: { value: 0 }, k: { value: 1 }, expo: { value: qf('ex', 1.0) }, ctr: { value: new THREE.Vector2(.5, qf('gy', 0.752)) }, rayK: { value: qf('ray', 0.8) }, vigB: { value: 1 }, bloomK: { value: 1 } },
  vertexShader: FSV, depthTest: false, depthWrite: false, defines: DBGNAN ? { DBGNAN: 1 } : {},
  fragmentShader: SAFE + `uniform sampler2D t, b0, b1, b2; uniform float k, expo, rayK, vigB, bloomK, tm; uniform vec2 ctr; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){
    vec3 raw = texture2D(t,vUv).rgb*k, c = safe(raw);
    c += safe(texture2D(b0,vUv).rgb*.10 + texture2D(b1,vUv).rgb*.10 + texture2D(b2,vUv).rgb*.09)*bloomK;   // lens glow off the lit line
    {                                                                                         // shafts: the bright tear smeared down and outward, shadowed by whatever stands in it
      vec2 dv = ctr - vUv; float dl = length(dv); vec3 acc = vec3(0.);
      float jit = h(gl_FragCoord.xy*.37);
      for (int i = 0; i < 48; i++) { float f = (float(i)+jit)/48.; vec2 sp = vUv + dv*f; acc += safe(texture2D(b0, sp).rgb) * step(ctr.y - .10, sp.y) * smoothstep(0.,.03,sp.x)*smoothstep(1.,.97,sp.x)*smoothstep(1.,.97,sp.y); }
      float ang = atan(dv.x, dv.y);
      float streak = .72 + .30*sin(ang*13.+.4+tm*.13) + .22*sin(ang*31.+1.3-tm*.21) + .10*sin(ang*67.+tm*.3);      // the shafts shift as the cloud edge does
      float cone = smoothstep(.15, .8, dv.y/max(dl,1e-4)) * smoothstep(.02,.10,dl);
      c += acc/48. * rayK * cone * exp(-dl*2.6) * max(streak,0.) * vec3(1.,.95,.82);
    }
    c *= expo;
    vec2 q = vUv-.5; c *= 1.-dot(q,q)*.75; c *= mix(mix(1., .55, vigB), 1., smoothstep(0.,.22,vUv.y));                                                    // natural falloff
    c = aces(safe(c)*1.05);
    float l = dot(c, vec3(.2126,.7152,.0722));
    c = mix(c, c*vec3(.95,1.0,1.02), (1.-smoothstep(0.,.45,l))*.7);                           // cool the shadows
    c = mix(c, c*vec3(1.05,1.0,.93), smoothstep(.55,1.,l)*.6);                                // warm the highlights
    c = mix(vec3(l), c, 1.18); c = mix(c, c*c*(3.-2.*c), .45);
    c = pow(max(c, 0.), vec3(1./2.2));
    c += (h(gl_FragCoord.xy)+h(gl_FragCoord.xy+7.)-1.)*.014;                                  // film grain
    #ifdef DBGNAN
    if (raw != safe(raw)) c = vec3(1.,0.,1.);
    #endif
    gl_FragColor = vec4(c,1.);
  }` });

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const blurRT = (src, tmp, w, h) => { mBlur.uniforms.t.value = src.texture; mBlur.uniforms.d.value.set(1 / w, 0); pass(mBlur, tmp); mBlur.uniforms.t.value = tmp.texture; mBlur.uniforms.d.value.set(0, 1 / h); pass(mBlur, src); };
function finish(srcTex, k, B, w, h, live) {       // bloom chain + grade to screen
  mBright.uniforms.t.value = srcTex; mBright.uniforms.k.value = k; mBright.uniforms.kar.value = live; mBright.uniforms.px.value.set(.5 / w, .5 / h); pass(mBright, B[0]);   // one bright pass from the poster framing to walking: its weighting eases over (0 plain average, 1 no single hot pixel may flash the glow), never switches
  blurRT(B[0], B[1], w, h);
  mCopy.uniforms.t.value = B[0].texture; mCopy.uniforms.k.value = 1; mCopy.uniforms.thr.value = 0; pass(mCopy, B[2]); blurRT(B[2], B[3], w >> 2, h >> 2); blurRT(B[2], B[3], w >> 2, h >> 2);
  mCopy.uniforms.t.value = B[2].texture; pass(mCopy, B[4]); blurRT(B[4], B[5], w >> 4, h >> 4); blurRT(B[4], B[5], w >> 4, h >> 4);
  mFinal.uniforms.t.value = srcTex; mFinal.uniforms.b0.value = B[0].texture; mFinal.uniforms.b1.value = B[2].texture; mFinal.uniforms.b2.value = B[4].texture;
  mFinal.uniforms.k.value = k; pass(mFinal, null);
}

// ---------- type ----------
const tc = document.getElementById('type'); tc.width = 1080; tc.height = 1920;
function drawType() {
  const x = tc.getContext('2d'); x.clearRect(0, 0, 1080, 1920);
  const serif = '"Noto Serif SC","Songti SC","STSong","SimSun",serif', lat = '"Cormorant Garamond","Noto Serif SC",serif';
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.shadowColor = 'rgba(6,10,12,0.6)'; x.shadowBlur = 30;
  x.fillStyle = 'rgba(248,242,228,0.97)';
  x.font = `400 96px ${serif}`; x.letterSpacing = '36px'; x.fillText('小满的', 540 + 18, 236);
  x.font = `400 40px ${lat}`; x.letterSpacing = '30px'; x.fillText('INNERSCAPE', 540 + 15, 306);
  x.shadowBlur = 22; x.shadowColor = 'rgba(4,8,8,0.85)'; x.fillStyle = 'rgba(246,238,220,0.95)';
  x.font = `400 38px ${serif}`; x.letterSpacing = '0px';
  LINE.forEach((s, i) => [...s].forEach((ch, j) => x.fillText(ch, 912 - i * 64, 1330 + i * 58 + j * 56)));   // set upright, parallel to the cut
}
(async () => { try { const l = document.getElementById('gf'); if (l && !l.sheet) await Promise.race([new Promise(r => { l.addEventListener('load', r); l.addEventListener('error', r); }), new Promise(r => setTimeout(r, 2500))]); } catch (e) { }
  try { let late = 0; document.fonts.addEventListener('loadingdone', () => { if (!window.CARD_FONTS || late++ > 3) return; drawType(); if (mode === 'card') drawCard(); }); } catch (e) { }
  try { await Promise.race([Promise.all([document.fonts.load('400 96px "Noto Serif SC"', '小满的轻点或拖动走进去分享门关着' + LINE.join('')), document.fonts.load('400 40px "Cormorant Garamond"', 'INNERSCAPE')]), new Promise(r => setTimeout(r, 6000))]); } catch (e) { } drawType(); window.TYPE_READY = true; try { if (typeof FINDS !== 'undefined') { const tx = '山上读到的她你路修到屋前。再往后惊蛰后第五天、正午生的人，手里生来就有这一条直的。山只是把它照出来。这句只对你说，只说这一次。分享这张接着走推窗' + FINDS.map(f => f.key + f.read + f.cap).join(''); await Promise.race([Promise.all(['300 29px', '400 34px', '500 62px'].map(w => document.fonts.load(w + ' "Noto Serif SC"', tx))), new Promise(r => setTimeout(r, 6000))]); } } catch (e) { } window.CARD_FONTS = true; if (mode === 'card') drawCard(); })();

// ---------- walking: where you can stand ----------
const $ = id => document.getElementById(id);
const HUD = Q.get('hud') !== '0';
const SZc = SZ, HT = HPAD + HOUSE.T;
const XB = 24.3, ZB1 = 103.6, ZB0 = SZ - 21;
// ---------- walking: a capsule of radius PR among circles and boxes; the eye rides the ground, the stair and the terrace ----------
const PR = .36, NEAR_WALK = .15, DOORC = { shut: null, open: [] };               // the near plane's far corner is ~.23 m from the eye: always inside the capsule
{ const hb = (x0, x1, z0, z1, k) => BOX.push([Math.min(x0, x1), Math.max(x0, x1), SZ + z0, SZ + z1, k]);
  hb(-12.3, IN.X0, -12.3, 1.32, 'wall'); hb(IN.X0, 12.3, -12.3, IN.Z0, 'wall'); hb(IN.X1, 12.3, IN.Z0, 1.32, 'wall'); hb(IN.X0, -1.5, IN.Z1, 1.32, 'wall'); hb(1.5, IN.X1, IN.Z1, 1.32, 'wall');
  hb(-2.1, -1.5, 1.0, 1.38, 'door'); hb(1.5, 2.1, 1.0, 1.38, 'door');
  hb(-1.5, 1.5, .95, 1.2, 'door'); DOORC.shut = BOX[BOX.length - 1];                                       // the leaves, shut
  for (const s of [-1, 1]) { hb(s * 1.5, s * 1.36, -.5, IN.Z1, 'leaf'); BOX[BOX.length - 1].off = true; DOORC.open.push(BOX[BOX.length - 1]); }   // and standing open against the jambs
  hb(6.2, IN.X1, -7.6, -5.2, 'hearth'); hb(4.0, 6.2, -.55, IN.Z1, 'table'); hb(IN.X0, IN.X0 + .22, -6.5, -2.3, 'tools'); hb(IN.X0, IN.X0 + .5, -1.0, -.2, 'stakes');
  COL.push([5.0, SZ - 1.1, .26, 'stool']);
  // the stair: from the floor it is a thing to walk round and under (lv 0); once on it (lv 1) only its rails and the window hold you
  for (const s of [-1, 1]) { hb(s * .7, s * .8, IN.SZ0 - .14, IN.SZ0 + .02, 'newel'); hb(s * .7, s * .8, IN.SZ0 - .14, 1.46, 'rail'); BOX[BOX.length - 1].lv = 1; hb(s * .6, s * .78, -3.5, -3.3, 'stairpost'); BOX[BOX.length - 1].lv = 0; }
  hb(-.8, .8, 1.46, 1.6, 'rail'); BOX[BOX.length - 1].lv = 1;
  hb(-.75, .75, IN.SZ0, IN.SZ0 + 2.0, 'stairfoot'); BOX[BOX.length - 1].lv = 0;
  for (const s of [-1, 1]) { hb(s * 15.4, s * 16.7, -14.5, 9.6, 'parapet'); hb(s * 2.4, s * 16.7, 9.0, 9.75, 'parapet'); hb(s * 2.4, s * 2.95, 6.0, 9.75, 'parapet'); }
  hb(-16.7, 16.7, -14.5, -13.4, 'parapet');
  for (const x of [-9, -3, 3, 9]) hb(x - .3, x + .3, 4.92, 5.52, 'post');
  hb(3.6, 6.6, 1.25, 1.85, 'bench'); hb(-11.75, -7.1, 1.0, 2.2, 'firewood');
  COL.push([-6.5, SZ + 7.0, .5, 'block']); }
const GRID = new Map(), GC = 4, gk = (i, j) => i * 4096 + j;
{ const put = (x0, x1, z0, z1, c) => { for (let i = Math.floor((x0 - PR - .1) / GC); i <= Math.floor((x1 + PR + .1) / GC); i++) for (let j = Math.floor((z0 - PR - .1) / GC); j <= Math.floor((z1 + PR + .1) / GC); j++) { const k = gk(i, j); if (!GRID.has(k)) GRID.set(k, []); GRID.get(k).push(c); } };
  COL.forEach(c => put(c[0] - c[2], c[0] + c[2], c[1] - c[2], c[1] + c[2], c)); BOX.forEach(c => put(c[0], c[1], c[2], c[3], c)); }
const clampv = (v, a, b) => v < a ? a : v > b ? b : v;
// push p out of whatever it overlaps (that is the slide along a wall); true when it ends up clear of everything
function depen(p) {
  for (let it = 0; it < 8; it++) {
    let hit = false;
    if (p.x < -XB || p.x > XB || p.z < ZB0 || p.z > ZB1) { p.x = clampv(p.x, -XB, XB); p.z = clampv(p.z, ZB0, ZB1); hit = true; }
    const L = GRID.get(gk(Math.floor(p.x / GC), Math.floor(p.z / GC)));
    if (L) for (const c of L) {
      if (c.off || (c.lv !== undefined && c.lv !== p.lv)) continue;
      if (c.length === 4) {
        const dx = p.x - c[0], dz = p.z - c[1], d = Math.hypot(dx, dz), r = c[2] + PR;
        if (d < r - 1e-6) { if (d < 1e-5) { p.x = c[0] + r; } else { p.x = c[0] + dx / d * r; p.z = c[1] + dz / d * r; } hit = true; }
      } else {
        const qx = clampv(p.x, c[0], c[1]), qz = clampv(p.z, c[2], c[3]), dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz);
        if (d >= PR - 1e-6) continue; hit = true;
        if (d > 1e-5) { p.x = qx + dx / d * PR; p.z = qz + dz / d * PR; }
        else { const a = p.x - c[0], b = c[1] - p.x, e = p.z - c[2], f = c[3] - p.z, m = Math.min(a, b, e, f); if (m === a) p.x = c[0] - PR; else if (m === b) p.x = c[1] + PR; else if (m === e) p.z = c[2] - PR; else p.z = c[3] + PR; }
      }
    }
    if (!hit) return true;
  }
  return isFree(p.x, p.z);
}
function isFree(x, z) {
  if (x < -XB - 1e-6 || x > XB + 1e-6 || z < ZB0 - 1e-6 || z > ZB1 + 1e-6) return false;
  const L = GRID.get(gk(Math.floor(x / GC), Math.floor(z / GC))); if (!L) return true;
  for (const c of L) { if (c.off || (c.lv !== undefined && c.lv !== P.lv)) continue; if (c.length === 4) { if (Math.hypot(x - c[0], z - c[1]) < c[2] + PR - 1e-4) return false; } else if (Math.hypot(x - clampv(x, c[0], c[1]), z - clampv(z, c[2], c[3])) < PR - 1e-4) return false; }
  return true;
}
function standH(x, z) {
  const lz = z - SZc, ax = Math.abs(x);
  if (P.lv && ax < .8 && lz > IN.SZ0 - .5 && lz < 1.6) return HT + IN.F + clampv((lz - IN.SZ0) / (IN.SZ1 - IN.SZ0) * IN.RISE + .11, 0, IN.RISE);      // on the stair: a ramp through the treads, never more than 11 cm off one
  if ((x > IN.X0 && x < IN.X1 && lz > IN.Z0 && lz <= IN.Z1) || (ax < 1.5 && lz > IN.Z1 && lz < 1)) return HT + IN.F + .17 * smooth(.8, 1, lz);                 // the room's floor, the doorway
  if (ax < 16 && lz > -14 && lz < 9.6) {
    if (ax < 2.4 && lz >= 6) return clampv(HPAD + HOUSE.T * (HOUSE.SZ1 - lz) / (HOUSE.SZ1 - HOUSE.SZ0) - .1, HPAD, HT);       // the stair: a ramp through the middle of each tread, never more than 10 cm off it
    return HT + .25 * smooth(9.8, 9.4, ax) * smooth(6.1, 5.7, lz) * smooth(.6, 1, lz) + .17 * smooth(2.3, 2, ax) * smooth(2.05, 1.75, lz);   // flags, the porch deck, the threshold
  }
  return groundH(x, z) + .12 * smooth(1.7, 1.3, Math.abs(x - bendX(z)));                                                                            // the stones of the path stand proud of the soil
}
const P = { x: qf('x', 0), z: qf('z', 62), yaw: qf('yaw', 0), pitch: qf('pitch', .2), y: 0, ph: 0, lv: qf('lv', 0) };
// which floor he is on: he steps onto the stair only between its newels, and leaves it only there
function level() { const lz = P.z - SZ; if (!P.lv) { if (Math.abs(P.x) < .33 && lz > IN.SZ0 - .4 && lz < IN.SZ0 - .3) P.lv = 1; } else if (lz <= IN.SZ0 - .4) P.lv = 0; }
const EYE = 1.66, STEP = .08;
// never more than 8 cm at a time, however fast or however slow the frame: nothing here is thinner than that
function move(dx, dz) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / STEP)); dx /= n; dz /= n;
  for (let i = 0; i < n; i++) {
    const ox = P.x, oz = P.z; P.x += dx; P.z += dz;
    if (move.trace) move.trace.push(ox, oz);
    if (depen(P)) { level(); continue; }
    P.x = ox + dx; P.z = oz; if (depen(P)) { level(); continue; }          // wedged in a corner: try each axis alone, else stay where it was safe
    P.x = ox; P.z = oz + dz; if (depen(P)) { level(); continue; }
    P.x = ox; P.z = oz; break;
  }
}
move.trace = null;                             // the collision test asks for every sub-step of a move, to check the path actually taken
function unstick() {                           // a start or a teleport that lands inside something: nearest clear spot
  if (P.lv && !(Math.abs(P.x) < .34 && P.z - SZ > IN.SZ0 - .4 && P.z - SZ < 1.1)) P.lv = 0;
  if (isFree(P.x, P.z)) return;
  for (let r = .1; r < 12; r += .1) for (let k = 0; k < 24; k++) { const x = P.x + Math.cos(k * .2618) * r, z = P.z + Math.sin(k * .2618) * r; if (isFree(x, z)) { P.x = x; P.z = z; return; } }
}
window.__walk = { P, move, standH, groundH, camera, HPAD, HOUSE, COL, BOX, PR, isFree, unstick, EYE, XB, ZB0, ZB1, SZ, scene, keys: null, joy: null, sim: null };

// ---------- realtime render ----------
const COARSE = matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 4, LOWMEM = COARSE && (navigator.deviceMemory || 8) <= 4;
const TOUCHY = matchMedia('(pointer:coarse)').matches || /MicroMessenger/i.test(navigator.userAgent);
let mode = 'home', rw = 0, rh = 0, rtW = null, rtX = null, wB = [], qual = qf('q', 0), adaptive = !Q.has('q'), fcount = 0, ema = .033, jit = .01, qsince = 0, qset = false, dirty = false, ctxLost = false;
const lowPower = () => COARSE && ema > .030 && ema < .037 && jit < .004;      // dead steady at 33 ms: the phone is holding the page to 30 a second (low power mode). Going coarser buys nothing; stay on the second rung
if (!qual) qual = COARSE ? .45 : .6;          // the first live frames are coarse and cheap; the resolution is then settled once, while the canvas is still fading in
const RTW = () => new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: LOWMEM ? 2 : 4 });
function resizeWalk() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2) * qual, iw = window.innerWidth, ih = window.innerHeight;
  let w = iw * dpr, h = ih * dpr; const cap = LOWMEM ? 1.3e6 : 2.4e6; if (w * h > cap) { const f = Math.sqrt(cap / (w * h)); w *= f; h *= f; }
  const nw = Math.max(2, Math.round(w)), nh = Math.max(2, Math.round(h)); if (rtW && nw === rw && nh === rh) return; rw = nw; rh = nh;
  renderer.setSize(rw, rh, false);
  if (rtW) { rtW.dispose(); wB.forEach(t => t.dispose()); }
  rtW = RTW(); if (rtX) { rtX.dispose(); rtX = RTW(); }
  const w2 = rw >> 1, h2 = rh >> 1;
  wB = [[w2, h2], [w2, h2], [w2 >> 2, h2 >> 2], [w2 >> 2, h2 >> 2], [w2 >> 4, h2 >> 4], [w2 >> 4, h2 >> 4]].map(s => new THREE.WebGLRenderTarget(Math.max(1, s[0]), Math.max(1, s[1]), HF));
  camera.aspect = rw / rh; camera.updateProjectionMatrix(); U.uPx.value = rh;
}
let HOMEFOV = 50;
const walkFov = () => window.innerWidth < window.innerHeight ? 70 : 58;
const tearDir = new THREE.Vector3(), tv = new THREE.Vector3(), fwd = new THREE.Vector3();
function renderWalk() {
  camera.updateMatrixWorld(); camera.getWorldDirection(fwd);
  const ty = U.tearY.value; tearDir.set(0, Math.sin(ty), -Math.cos(ty));
  tv.copy(camera.position).addScaledVector(tearDir, 1000).project(camera);
  const cx = tv.x * .5 + .5, cy = tv.y * .5 + .5, front = tearDir.dot(fwd) > .05;
  mFinal.uniforms.ctr.value.set(cx, cy);
  const vis = front ? Math.max(0, 1 - Math.max(0, cy - 1) / .9) * Math.max(0, 1 - Math.max(0, Math.abs(cx - .5) - .5) / .6) : 0;
  mFinal.uniforms.rayK.value = RAYK * vis;
  // the poster build and the walking build of the world are both drawn while one dissolves into the other: no cover, no cut
  const draw = (walk, rt) => { setWorld(walk); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera); };
  if (xfA < 1) draw(false, rtW);
  if (xfA > 0) {
    if (xfA < 1) { if (!rtX) rtX = RTW(); draw(true, rtX); mMix.uniforms.t.value = rtX.texture; mMix.uniforms.a.value = xfA; pass(mMix, rtW); }
    else { if (rtX) { rtX.dispose(); rtX = null; } draw(true, rtW); }
  }
  finish(rtW.texture, 1, wB, rw >> 1, rh >> 1, KAR);
}
let xfA = 0, KAR = 0, wideHome = false;        // xfA: 0 the poster build, 1 the walking build, between: both, dissolving
const mMix = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: 0 } }, vertexShader: FSV, fragmentShader: SAFE + `uniform sampler2D t; uniform float a; varying vec2 vUv; void main(){ gl_FragColor = vec4(safe(texture2D(t,vUv).rgb), a); }`, transparent: true, depthTest: false, depthWrite: false });
function setWorld(walk) {
  LOD.poster.visible = !walk; LOD.walk.visible = walk; LOD.wide.visible = walk || wideHome; U.uWalk.value = walk ? 1 : 0;
  for (const im of LOD.grass) im.visible = walk && !!im.userData.near;
  for (const o of LOD.inside) o.visible = walk && camera.position.z < SZ + 45;
  if (LOD.glint) LOD.glint.visible = walk && mode === 'walk';
  if (LOD.kept) LOD.kept.visible = mode !== 'climax' && mode !== 'card';
  { const bent = walk && mode !== 'climax' && mode !== 'card'; LOD.lineB.visible = bent; LOD.lineS.visible = !bent; }     // from far off and from the air the line is straight; on foot it gives way to the tree
  const n = walk ? NEAR_WALK : 1, f = walk ? 6000 : 9000; if (camera.near !== n || camera.far !== f) { camera.near = n; camera.far = f; camera.updateProjectionMatrix(); }
}
// everything the way down will need - every program, every buffer, every texture, the near trees, the grass, the dissolve - is built and sent to the GPU before the first frame is shown
function warm() {
  const st = []; scene.traverse(o => { st.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: true });
  camera.updateMatrixWorld(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
  mMix.uniforms.t.value = wB[0].texture; pass(mMix, rt);
  for (const [o, v, c] of st) { o.visible = v; o.frustumCulled = c; }
  renderer.setRenderTarget(null); rt.dispose();
}
let RAYK = mFinal.uniforms.rayK.value;
if (DBGNAN) window.__nan = () => {            // the raw scene into a float target, every pixel checked
  const rt = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  camera.updateMatrixWorld(); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  const b = new Float32Array(rw * rh * 4); renderer.readRenderTargetPixels(rt, 0, 0, rw, rh, b); renderer.setRenderTarget(null); rt.dispose();
  const r = { w: rw, h: rh, nan: 0, inf: 0, neg: 0, hot: 0, max: 0, at: [] };
  for (let i = 0; i < b.length; i += 4) for (let j = 0; j < 3; j++) { const v = b[i + j]; let k = null; if (v !== v) k = 'nan'; else if (!isFinite(v)) k = 'inf'; else if (v < 0) k = 'neg'; else { if (v > r.max) r.max = v; if (v > 48) k = 'hot'; } if (k) { r[k]++; if (r.at.length < 8) r.at.push([k, (i / 4) % rw, rh - 1 - Math.floor(i / 4 / rw), v]); break; } }
  return r;
};

// ---------- input ----------
const keys = {}, joy = { x: 0, y: 0, id: -1, sx: 0, sy: 0 }, look = { id: -1, x: 0, y: 0, ax: 0, ay: 0 };
addEventListener('keydown', e => { keys[e.code] = 1; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
const turn = (dx, dy, k) => { P.yaw -= dx * k; P.pitch = Math.max(-1.25, Math.min(1.35, P.pitch - dy * k)); };
const joyEl = $('joy'), knob = $('knob');
// the stick: a dead centre (14%), a soft start (power 1.25); a thumb that lands beside it finds the stick has come to it
function joySet(e) { const r = joyEl.getBoundingClientRect(), m = r.width * .36; let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const d = Math.hypot(dx, dy); if (d > m) { dx *= m / d; dy *= m / d; }
  const n = Math.min(1, d / m), k = n < .14 ? 0 : Math.pow((n - .14) / .86, 1.25) / n; joy.x = dx / m * k; joy.y = dy / m * k; knob.style.transform = `translate(${dx}px,${dy}px)`; }
const joyHome = () => { joyEl.style.transform = ''; return joyEl.getBoundingClientRect(); };
function joyGrab(e) { const r = joyHome(), ox = clampv(e.clientX - (r.left + r.width / 2), 12 - r.left, window.innerWidth * .5 - r.right), oy = clampv(e.clientY - (r.top + r.height / 2), 8 - r.top, window.innerHeight - 8 - r.bottom); joyEl.style.transform = `translate(${ox}px,${oy}px)`; joy.id = e.pointerId; joySet(e); }
joyEl.addEventListener('pointerdown', e => { joyHome(); joy.id = e.pointerId; try { joyEl.setPointerCapture(e.pointerId); } catch (_) { } joySet(e); e.preventDefault(); e.stopPropagation(); });
joyEl.addEventListener('pointermove', e => { if (e.pointerId === joy.id) joySet(e); });
const joyEnd = e => { if (!e || e.pointerId === joy.id) { joy.id = -1; joy.x = joy.y = 0; knob.style.transform = ''; joyEl.style.transform = ''; } };
joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
canvas.addEventListener('pointerdown', e => {
  if (mode !== 'walk') return;
  if (e.pointerType !== 'mouse' && joy.id < 0 && joyEl.offsetParent) { const r = joyHome(); if (Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < r.width * 1.15) { joyGrab(e); try { canvas.setPointerCapture(e.pointerId); } catch (_) { } return; } }
  if (e.pointerType === 'mouse' && canvas.requestPointerLock && !document.pointerLockElement) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (_) { } }
  look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; try { canvas.setPointerCapture(e.pointerId); } catch (_) { }
});
canvas.addEventListener('pointermove', e => {
  if (mode !== 'walk') return;
  if (document.pointerLockElement === canvas) { turn(e.movementX, e.movementY, .0023); return; }
  if (e.pointerId === joy.id) { joySet(e); return; }
  if (e.pointerId !== look.id) return;
  const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY;
  if (e.pointerType === 'mouse') turn(dx, dy, .004);
  else { const k = window.innerWidth < window.innerHeight ? .0038 : .0034; look.ax += dx * k; look.ay += dy * k * .8; }      // a finger: set by the field of view, not by pixels (upright the view is narrow), less up and down than across, and eased in walkStep
});
const lookEnd = e => { if (e.pointerId === joy.id) joyEnd(e); if (e.pointerId === look.id) look.id = -1; };
canvas.addEventListener('pointerup', lookEnd); canvas.addEventListener('pointercancel', lookEnd);
// the page itself never scrolls, zooms or selects
for (const ev of ['touchmove', 'gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu']) document.addEventListener(ev, e => { if (e.target && e.target.id === 'saveimg') return; e.preventDefault(); }, { passive: false });      // (the saved picture alone keeps its long-press menu)
document.addEventListener('touchstart', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

// ---------- home (the live world held on the poster's framing) -> fly in -> walk ----------
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
const TEAR_W = [1.02, .40, .16], RAY0 = mFinal.uniforms.rayK.value, RAYW = qf('rayw', .4), BLOOMW = qf('bloomw', .55), EXPW = qf('exw', .72);
const FLY = qf('fly', 5.5);
let flyT = 0, flyS = 0, last = 0, capOn = '';
function toast(s) { const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200); }
// the poster's 9:16 frame always sits whole in the middle of the window; a wider or taller window just sees more mountain around it
function homeCam() {
  const a = window.innerWidth / window.innerHeight, f = a >= 9 / 16 ? 50 : 2 * Math.atan(Math.tan(25 * Math.PI / 180) * (9 / 16) / a) * 180 / Math.PI;
  camera.fov = f; camera.position.copy(CAM); camera.lookAt(LOOK); camera.updateProjectionMatrix();
  wideHome = a > .6;
}
function enter(instant) {
  if (mode !== 'home') return;
  INSTANT = !!instant;
  document.body.classList.remove('home'); document.body.classList.add('in');
  mode = 'fly'; flyT = instant ? 1 : 0; flyS = 0; HOMEFOV = camera.fov;
  U.camPos.value = camera.position; qA.copy(camera.quaternion);
  unstick(); P.y = standH(P.x, P.z) + EYE;
  if (instant) { xfA = 1; KAR = 1; }
  if (adaptive && !qset) { qset = true; if (fcount > 8 && qual < 1 && (ema < .024 || lowPower())) { qual = ema < .024 ? 1 : Math.max(qual, .75); dirty = true; } }   // set off before the resolution was settled: settle it now, before the camera moves, never on the way down
  setTimeout(() => { $('stage').style.display = 'none'; }, 1500);
}
const sm5 = t => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + (b - a) * t;
const NORENDER = Q.has('norender');
const FREEZE = parseInt(Q.get('freeze') || '0'), TREE_R = qf('tr', TEXQ < 1024 ? 40 : 56);
function walkStep(dt) {
  { const a = 1 - Math.exp(-dt / .07); joy.sx += (joy.x - joy.sx) * a; joy.sy += (joy.y - joy.sy) * a; if (!joy.x && !joy.y && Math.hypot(joy.sx, joy.sy) < .04) joy.sx = joy.sy = 0; }
  if (look.ax || look.ay) { const a = 1 - Math.exp(-dt / .035), tx = look.ax * a, ty = look.ay * a; turn(tx, ty, 1); look.ax -= tx; look.ay -= ty; if (Math.abs(look.ax) + Math.abs(look.ay) < 2e-4) { turn(look.ax, look.ay, 1); look.ax = look.ay = 0; } }
  let mx = joy.sx, mz = joy.sy;
  if (keys.KeyW || keys.ArrowUp) mz -= 1; if (keys.KeyS || keys.ArrowDown) mz += 1; if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1;
  const m = Math.hypot(mx, mz);
  if (m > .05) {
    if (m > 1) { mx /= m; mz /= m; }
    const sp = (keys.ShiftLeft || keys.ShiftRight ? 8.5 : 5.2) * dt, s = Math.sin(P.yaw), c = Math.cos(P.yaw);
    const dx = (mx * c + mz * s) * sp, dz = (-mx * s + mz * c) * sp, ox = P.x, oz = P.z;
    move(dx, dz); P.ph += Math.hypot(P.x - ox, P.z - oz);
  }
  const ty = standH(P.x, P.z) + EYE; P.y = clampv(P.y + (ty - P.y) * Math.min(1, dt * 12), ty - .08, ty + .15);      // eased, but never left behind: not into the slope going up, not floating coming down
  camera.position.set(P.x, P.y + Math.sin(P.ph * 2.1) * .028, P.z);
  eu.set(P.pitch, P.yaw, 0); camera.quaternion.setFromEuler(eu);
  const f = walkFov(); if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
  const lz = P.z - SZc, atDoor = !doorGo && Math.abs(P.x) < 3 && lz < 3.6 && lz > 1;
  nearDoor = atDoor;
  if (atDoor && Math.abs(P.x) < 1.7 && lz < 2.0) openDoor();                         // walked right up to it: it gives
  if (doorGo && doorT < 1) {                                                         // heavy: slow to start, slow to come to rest against the stone
    doorT = Math.min(1, doorT + dt / 2.1); const e = sm5(doorT); U.uDoor.value = e; LOD.setDoor(e * 1.5);
    if (doorT > .72 && !DOORC.shut.off) { DOORC.shut.off = true; for (const c of DOORC.open) c.off = false; }
  }
  findStep(dt, atDoor);
}
// ---------- the door, and the four things in the room that say something when you stand at them ----------
const capEl = $('cap');
let doorGo = false, doorT = 0, nearDoor = false, AC = null;
function audio() {                              // made in the first touch; woken again by any later one (iOS leaves it 'interrupted' after a call or a trip to the background)
  try { if (!AC) { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { } AC = new (window.AudioContext || window.webkitAudioContext)(); }      // ambient: obeys the mute switch, leaves her own music playing
    if (AC.state !== 'running' && !document.hidden) { const p = AC.resume(); if (p && p.catch) p.catch(() => { }); } } catch (e) { } return AC; }
for (const ev of ['pointerup', 'touchend', 'click']) addEventListener(ev, audio, { capture: true, passive: true });     // iOS only unlocks sound on the END of a touch
function doorSound() {                          // the pins turning dry in their straps, then both leaves coming to rest
  const a = audio(); if (!a || a.state !== 'running') return; const t = a.currentTime + .02;
  const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(84, t); o.frequency.linearRampToValueAtTime(132, t + .8); o.frequency.linearRampToValueAtTime(70, t + 1.9);
  const lf = a.createOscillator(), lg = a.createGain(); lf.frequency.value = 9; lg.gain.value = 16; lf.connect(lg); lg.connect(o.frequency);
  const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 8; bp.frequency.setValueAtTime(620, t); bp.frequency.linearRampToValueAtTime(1350, t + .9); bp.frequency.linearRampToValueAtTime(480, t + 1.9);
  const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.10, t + .25); g.gain.linearRampToValueAtTime(.045, t + 1.3); g.gain.linearRampToValueAtTime(0, t + 1.95);
  o.connect(bp); bp.connect(g); g.connect(a.destination); o.start(t); lf.start(t); o.stop(t + 2); lf.stop(t + 2);
  const th = a.createOscillator(), tg = a.createGain(); th.type = 'sine'; th.frequency.setValueAtTime(74, t + 1.9); th.frequency.exponentialRampToValueAtTime(36, t + 2.25);
  tg.gain.setValueAtTime(0, t + 1.88); tg.gain.linearRampToValueAtTime(.5, t + 1.92); tg.gain.exponentialRampToValueAtTime(.001, t + 2.4); th.connect(tg); tg.connect(a.destination); th.start(t + 1.88); th.stop(t + 2.45);
}
function openDoor(instant) { if (doorGo) return; doorGo = true; if (instant) { doorT = 1; U.uDoor.value = 1; LOD.setDoor(1.5); DOORC.shut.off = true; for (const c of DOORC.open) c.off = false; } else doorSound(); }
if (Q.has('door')) { const v = qf('door', 1); if (v >= 1) openDoor(true); else { doorGo = true; doorT = v; const e = sm5(v); U.uDoor.value = e; LOD.setDoor(e * 1.5); } }   // ?door=1 open, ?door=.5 caught half way
{ const taps = new Map();                       // a tap (not a drag) anywhere while standing at the door pushes it; each finger is judged on its own
  canvas.addEventListener('pointerdown', e => { audio(); taps.set(e.pointerId, [e.clientX, e.clientY, performance.now()]); });
  canvas.addEventListener('pointercancel', e => taps.delete(e.pointerId));
  canvas.addEventListener('pointerup', e => { const t = taps.get(e.pointerId); taps.delete(e.pointerId); if (t && mode === 'walk' && Math.hypot(e.clientX - t[0], e.clientY - t[1]) < 12 && performance.now() - t[2] < 600) doAct(); });
  addEventListener('keydown', e => { audio(); if (mode === 'walk' && !e.repeat && (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space')) doAct(); });
  joyEl.addEventListener('pointerdown', audio); }
Object.assign(window.__walk, { keys, joy, sim: walkStep, IN, openDoor, door: () => ({ go: doorGo, t: doorT }) });
// ---------- reading her: ten things to come upon, a tally cut in the corner, a nudge when it has been quiet, the window, the card ----------
const OWNER = Q.has('k'), WHO = OWNER ? '你' : '她', FY = HT + IN.F, LF = LOD.finds;
const FINDS = [
  { id: 'window', x: 0, z: SZ + 1.1, r: 1.3, lv: 1, room: 1, cap: '从这扇窗下去，一直到山脚', key: '看得全', read: '{w}爬到最高，不为别的，就为回头把自己走的那条看全。' },
  { id: 'tools', x: IN.X0, z: SZ - 4.4, r: 2.7, room: 1, g: [IN.X0 + .32, FY + 1.5, SZ - 4.4], cap: '锯、撬杠、锤、斧，从长到短，每一件都挂回原处', key: '自己的规矩', read: '规矩是{w}自己定的，没人看着也照做。所以{w}要什么，伸手就在。' },
  { id: 'map', x: IN.X1, z: SZ - 1.55, r: 2.4, room: 1, g: [IN.X1 - .14, FY + 1.6, SZ - 1.55], cap: '整座山画满了等高线，只有一条是直的', key: '不绕', read: '别人给{w}一百条路，{w}只要一条。认准了，就不绕。' },
  { id: 'stakes', x: IN.X0 + .2, z: SZ - .6, r: 2.0, room: 1, g: [IN.X0 + .5, FY + 1.05, SZ - .6], cap: '放线的木桩，顶上一道红漆，绳还缠在最后一根上', key: '先量过', read: '{w}看着冲，其实每一步都先量过。敢，是因为算过了。' },
  { id: 'spring', cap: '石头凿的水槽，接着一根引水的木头，沿上倒扣着一只杯子', key: '硬，但不独', read: '路是{w}一个人开的，水是留给后来人的。{w}硬，但不独。' },
  { id: 'tree', cap: '一路的树都放倒了，只这一棵还站着，根上垫了一圈石头', key: '有分寸', read: '{w}下手快。可哪一棵不该动，{w}一眼就知道。' },
  { id: 'rock', cap: '一块大石头挡在线上，从中间劈开，两半的纹路还对得上', key: '硬的不躲', read: '挡在线上的，{w}不躲也不吵，直接从中间过去。花多久都行。' },
  { id: 'bend', cap: '林子里一段弯着上去的石阶，铺到第十四块，没有第十五块', key: '错了就走', read: '好走的那条{w}试过。不对，转身就走，十四块石头一块也不心疼。' },
  { id: 'bar', cap: '两棵树中间架着一根剥了皮的杆，当中一段磨得发亮', key: '天天来', read: '没人催，{w}也天天来。{w}的力气不是天生的，是一下一下攒的。' },
  { id: 'whet', cap: '屋后墙角一块磨石，中间磨下去一道弯', key: '磨出来的快', read: '{w}话快、眼睛准，都是磨出来的。刃口，{w}自己最在意。' },
].filter(f => f.room || LF[f.id]);
for (const f of FINDS) { if (LF[f.id]) Object.assign(f, LF[f.id]); f.read = f.read.replace(/\{w\}/g, WHO); f.found = f.open = false; f.visits = 0; }
const ST = { order: [], clock: 0, lastNew: 0, lastHint: -1e9, nudge: null, nudgeT: 0, cur: null, act: '', ready: false, done: false, restoring: false };
const HINT = qf('hint', 75), LSK = 'innerscape.w1', PERSIST = !Q.has('found') && !Q.has('fresh') && !Q.has('norender');
const save = () => { if (!PERSIST) return; try { localStorage.setItem(LSK, JSON.stringify({ f: ST.order.map(f => f.id), o: FINDS.filter(f => f.open).map(f => f.id), d: ST.done })); } catch (e) { } };
// the glints: one small point of light on each thing not yet found; found, it goes out
const GL = FINDS.filter(f => f.g), glK = new Float32Array(GL.length + 1), glGeo = new THREE.BufferGeometry();
{ const gp = []; for (const f of GL) gp.push(f.g[0], f.g[1], f.g[2]); gp.push(0, FY + 8.0, SZ + 1.55); glK.fill(1); glK[GL.length] = 0;
  glGeo.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); glGeo.setAttribute('k', new THREE.BufferAttribute(glK, 1));
  const gm = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT, uPx; attribute float k; varying float vK;
      void main(){ vec4 mv = viewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; float d = max(-mv.z, .3), far = 34.*k*k;
        float pulse = .5+.5*sin(uT*1.4 + position.x*3.1 + position.z*1.7);
        vK = k > 0. ? min(k, 1.8)*(.35+.65*pulse)*smoothstep(far, far*.4, d)*smoothstep(1.4, 4., d) : 0.;
        gl_PointSize = clamp(uPx*(.045+.03*k)/d, 2.5, uPx*.028); }`,
    fragmentShader: `varying float vK; void main(){ float r = length(gl_PointCoord - .5); float a = exp(-r*r*42.)*1.4 + smoothstep(.5, 0., r)*.1; gl_FragColor = vec4(vec3(1.,.87,.62)*a*vK*1.5, 1.); }` });
  const pts = new THREE.Points(glGeo, gm); pts.frustumCulled = false; pts.userData.noShadow = true; pts.renderOrder = 7; pts.visible = false; scene.add(pts); LOD.glint = pts; }
// sound: all of it made here, none of it loaded
function tone(f0, f1, t0, dur, gain, type, pan) { const a = AC; if (!a || a.state !== 'running') return; const t = a.currentTime + t0, o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(.02, dur * .3)); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g);
  if (pan !== undefined && a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(a.destination); } else g.connect(a.destination); o.start(t); o.stop(t + dur + .05); }
let NOISE = null; function noiseBuf() { if (!NOISE) { NOISE = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return NOISE; }
function hiss(t0, dur, f0, f1, gain, q) { const a = AC; if (!a || a.state !== 'running') return; const t = a.currentTime + t0, s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(); s.buffer = noiseBuf(); s.loop = true; bp.type = 'bandpass'; bp.Q.value = q || .8;
  bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur * .6); bp.frequency.exponentialRampToValueAtTime(f0 * 1.3, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * .45); g.gain.linearRampToValueAtTime(0, t + dur); s.connect(bp); bp.connect(g); g.connect(a.destination); s.start(t); s.stop(t + dur + .1); }
const knock = () => { tone(240, 150, 0, .16, .16); tone(900, 420, 0, .05, .05, 'triangle'); hiss(.02, .22, 2400, 1500, .03, 2); };      // a blade taking one notch out of a stick
function bird(pan) { for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) tone(2500 + i * 260, 3300 + i * 240, k * .85 + i * .13, .1, .05, 'sine', pan); hiss(0, 3.2, 500, 900, .035, .6); }   // two phrases from that side, and the wind turning that way
let WATER = null;
function waterSound(d) { const a = AC; if (!a || a.state !== 'running') return; if (!WATER) { if (d > 16) return; const s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(), lf = a.createOscillator(), lg = a.createGain(); s.buffer = noiseBuf(); s.loop = true; bp.type = 'bandpass'; bp.frequency.value = 2100; bp.Q.value = 1.6; lf.frequency.value = 6.3; lg.gain.value = 600; lf.connect(lg); lg.connect(bp.frequency); g.gain.value = 0; s.connect(bp); bp.connect(g); g.connect(a.destination); s.start(); lf.start(); WATER = g; }
  WATER.gain.setTargetAtTime(.05 * clampv(1 - d / 15, 0, 1) * (mode === 'walk' ? 1 : 0), a.currentTime, .3); }
// the tally: one stroke for each thing found, every fifth across the four before it. It never says how many there are.
const tallyEl = $('tally');
function notch(quiet) { const i = document.createElement('i'), n = tallyEl.children.length; if (n % 5 === 4) i.className = 'x'; else i.style.transform = `rotate(${((n * 37) % 9) - 4}deg)`; if (quiet) i.style.animation = 'none'; tallyEl.appendChild(i); }
function discover(f, quiet) {
  if (f.found) return; f.found = true; ST.order.push(f); ST.lastNew = ST.clock; ST.nudge = null; notch(quiet); const gi = GL.indexOf(f); if (gi >= 0) glK[gi] = 0;
  if (!quiet) { knock(); save(); }
  if (ST.order.length >= 3 && !ST.done && !ST.ready) { ST.ready = true; if (!quiet) { tone(196, 294, .5, 1.6, .05); hiss(.3, 4, 300, 1100, .05, .7); } }   // the third: up at the top of the house, the gable window starts to catch the sun
}
function nearFind() {
  const lz = P.z - SZ, inRoom = lz < 1.5 && lz > IN.Z0 && P.x > IN.X0 && P.x < IN.X1, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  for (const f of FINDS) { if ((f.lv || 0) !== P.lv || !!f.room !== inRoom) continue; const dx = f.x - P.x, dz = f.z - P.z, d = Math.hypot(dx, dz); if (d < f.r && (d < .5 || (dx * fx + dz * fz) / d > .45)) return f; }
  return null;
}
let readOn = '', moreOn = false;
function findStep(dt, atDoor) {
  const lz = P.z - SZ; ST.clock += dt;
  let cap = atDoor ? '推门' : '', act = atDoor ? 'door' : '', f = null;
  if (!cap && ST.ready && !ST.done && P.lv === 1 && lz > .25) { cap = '推窗'; act = 'window'; }
  if (!cap) { f = nearFind(); if (f) { cap = f.cap; act = 'read'; } }
  if (f !== ST.cur) { if (f) { f.visits++; if (!f.found) discover(f); else if (f.visits >= 2 && !f.open) { f.open = true; save(); } } ST.cur = f; }      // the second time she comes to it, it says the rest by itself
  ST.act = act;
  const rd = f && f.open ? f.read : '', more = !!f && !f.open;
  if (cap !== capOn || rd !== readOn || more !== moreOn) { capOn = cap; readOn = rd; moreOn = more; if (cap) { $('cap1').textContent = cap; capEl.classList.toggle('long', cap.length > 3); } $('read').textContent = rd; capEl.classList.toggle('open', !!rd); capEl.classList.toggle('more', more); document.body.classList.toggle('door', !!cap && HUD); }
  // quiet for a while: the nearest thing not yet found shows itself a little more, a bird calls from that side, the wind leans that way. Nothing is written.
  let left = null;
  if (ST.clock - ST.lastNew > HINT && ST.clock - ST.lastHint > Math.min(40, HINT) && ((left = FINDS.filter(q => !q.found && q.g)).length || (ST.ready && !ST.done))) {
    let t = null, bd = 1e9; if (ST.ready && !ST.done) t = { x: 0, z: SZ + 1.5, summit: 1 }; else for (const q of left) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < bd) { bd = d; t = q; } }
    ST.lastHint = ST.clock; ST.nudge = t; ST.nudgeT = ST.clock;
    const dx = t.x - P.x, dz = t.z - P.z, d = Math.hypot(dx, dz) || 1, rx = (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / d; bird(clampv(rx, -1, 1) * .9);
  }
  for (let i = 0; i < GL.length; i++) { const q = GL[i]; glK[i] = q.found ? 0 : (ST.nudge === q && ST.clock - ST.nudgeT < 10 ? 1 + 2.6 * Math.sin(3.1416 * (ST.clock - ST.nudgeT) / 10) : 1); }
  glK[GL.length] = ST.ready && !ST.done ? 3.2 + (ST.nudge && ST.nudge.summit && ST.clock - ST.nudgeT < 10 ? .8 : 0) : 0; glGeo.attributes.k.needsUpdate = true;
  if (LF.spring) waterSound(Math.hypot(LF.spring.x - P.x, LF.spring.z - P.z));
}
function doAct() {
  if (mode !== 'walk') return;
  if (ST.act === 'door') openDoor(); else if (ST.act === 'window') startClimax();
  else if (ST.act === 'read' && ST.cur && !ST.cur.open) { ST.cur.open = true; save(); }
}
// ---------- the window: she pushes it, and noon leaves the line. The eye goes out, down the whole cut to the foot, turns - and it is the first picture again, with the mountain lit ----------
const CX = { t: 0, p0: new THREE.Vector3(), yaw0: Math.PI, pitch0: 0, hold: -1, card: false }, CL = 13.2;
const homeFov = () => { const a = window.innerWidth / window.innerHeight; return a >= 9 / 16 ? 50 : 2 * Math.atan(Math.tan(25 * Math.PI / 180) * (9 / 16) / a) * 180 / Math.PI; };
function startClimax() {
  if (mode !== 'walk') return; const w = FINDS[0]; if (!w.found) discover(w);
  CX.t = 0; CX.card = false; CX.p0.copy(camera.position); CX.pitch0 = P.pitch; CX.yaw0 = Math.PI + Math.atan2(Math.sin(P.yaw - Math.PI), Math.cos(P.yaw - Math.PI));
  mode = 'climax'; document.body.classList.add('cine'); document.body.classList.remove('door'); capOn = ''; look.id = -1; joy.x = joy.y = 0; try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { }
  if (AC && AC.state === 'running') { hiss(0, 12.5, 220, 1500, .16, .5); tone(55, 82.4, .2, 11, .10); tone(110, 164.8, 1.4, 10, .05); tone(880, 440, 0, .5, .03, 'triangle'); }   // the casement, then air and a long low note rising a fifth
}
function setClimax(t) {
  const T1 = 1.5, T2 = 11.6, sm = x => x * x * (3 - 2 * x), a = sm(clampv(t / T1, 0, 1)), u = clampv((t - T1) / (T2 - T1), 0, 1), s = sm5(u), v = sm(smooth(.56, 1, u));
  const zc = t < T1 ? lerp(CX.p0.z, SZ + 6, a) : lerp(SZ + 6, CAM.z, s), dir = tv.copy(LOOK).sub(CAM).normalize(), yawT = Math.atan2(-dir.x, -dir.z), pitchT = Math.asin(dir.y);
  const yS = CX.p0.y + .5 * a, yG = groundH(0, zc) + lerp(12, CAM.y - groundH(0, CAM.z), Math.pow(s, 1.35));
  camera.position.set(lerp(CX.p0.x, CAM.x, Math.max(a * .0, s)), lerp(lerp(yS, yG, smooth(0, .1, s)), CAM.y, v * v), zc);
  const pitch = lerp(lerp(lerp(CX.pitch0, -.44, a), -.34, smooth(0, .5, u)), pitchT, v), yaw = lerp(lerp(CX.yaw0, Math.PI, a), 2 * Math.PI + yawT, v);
  eu.set(pitch, yaw, 0); camera.quaternion.setFromEuler(eu);
  camera.fov = lerp(walkFov(), homeFov(), v); camera.updateProjectionMatrix();
  U.uOpen.value.set(smooth(0, 2.4, t), lerp(zc + 58, 320, v)); U.uMist.value = 1 - .85 * smooth(0, 3, t);
  U.tearY.value = lerp(TEAR_W[0], .368, v); U.tearW.value = lerp(TEAR_W[1], qf('ctw', .2), v); U.tearH.value = lerp(TEAR_W[2], qf('cth', .105), v);
  mFinal.uniforms.vigB.value = v; RAYK = lerp(RAYW, RAY0, v); mFinal.uniforms.bloomK.value = lerp(BLOOMW, 1, v); mFinal.uniforms.expo.value = lerp(EXPW, qf('cex', .9), v);
}
function climaxStep(dt) {
  if (CX.hold < 0) CX.t += dt; setClimax(CX.hold >= 0 ? CX.hold : CX.t);
  if (CX.t >= CL - 1.2 && !CX.card && CX.hold < 0) showCard();
}
// ---------- the card: what was read of her, set on the frame as it stands ----------
const cardC = $('cardc'); cardC.width = 1080; cardC.height = 1920;
let ownLineUsed = false;
function drawCard() {
  const x = cardC.getContext('2d'), serif = '"Noto Serif SC","Songti SC","STSong","SimSun",serif', lat = '"Cormorant Garamond","Noto Serif SC",serif';
  x.clearRect(0, 0, 1080, 1920);
  const ownLine = !!CX.own;
  const picks = ST.order.slice(0, 3), n = picks.length, gap = 214, y0 = 1920 - 300 - (ownLine ? 150 : 0) - n * gap;
  const g = x.createLinearGradient(0, y0 - 330, 0, 1920); g.addColorStop(0, 'rgba(6,11,12,0)'); g.addColorStop(.3, 'rgba(6,11,12,.62)'); g.addColorStop(1, 'rgba(5,9,10,.93)'); x.fillStyle = g; x.fillRect(0, y0 - 330, 1080, 1920 - y0 + 330);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.shadowColor = 'rgba(6,10,12,0.6)'; x.shadowBlur = 26; x.fillStyle = 'rgba(248,242,228,0.96)';
  x.font = `400 60px ${serif}`; x.letterSpacing = '24px'; x.fillText('小满的', 540 + 12, 170);
  x.font = `400 28px ${lat}`; x.letterSpacing = '22px'; x.fillText('INNERSCAPE', 540 + 11, 222);
  x.textAlign = 'left'; x.shadowBlur = 14; x.shadowColor = 'rgba(4,8,8,.9)';
  x.font = `400 26px ${serif}`; x.letterSpacing = '14px'; x.fillStyle = 'rgba(246,238,220,.62)'; x.fillText(`山上读到的${WHO}`, 112, y0 - 96);
  x.fillStyle = 'rgba(246,238,220,.5)'; x.fillRect(112, y0 - 66, 64, 2);
  picks.forEach((f, i) => { const y = y0 + i * gap;
    x.font = `500 62px ${serif}`; x.letterSpacing = '8px'; x.fillStyle = 'rgba(250,244,230,.98)'; x.fillText(f.key, 108, y + 62);
    x.font = `300 29px ${serif}`; x.letterSpacing = '2px'; x.fillStyle = 'rgba(246,238,220,.84)';
    let line = '', yy = y + 116; for (const ch of f.read) { if (x.measureText(line + ch).width > 850 && !'，。、；：！？'.includes(ch)) { x.fillText(line, 112, yy); line = ''; yy += 46; } line += ch; } x.fillText(line, 112, yy); });
  let yb = y0 + n * gap + 40;
  x.font = `400 34px ${serif}`; x.letterSpacing = '6px'; x.fillStyle = 'rgba(250,244,230,.9)'; x.fillText('路修到屋前。再往后', 112, yb + 34);
  const wq = x.measureText('路修到屋前。再往后').width; x.fillStyle = 'rgba(246,238,220,.55)'; x.fillRect(112 + wq + 16, yb + 38, 968 - 112 - wq - 16, 2);        // the last line is hers to finish
  if (ownLine) { yb += 112; x.fillStyle = 'rgba(255,214,150,.92)'; x.font = `400 27px ${serif}`; x.letterSpacing = '3px'; x.fillText('惊蛰后第五天、正午生的人，手里生来就有这一条直的。', 112, yb + 30); x.fillText('山只是把它照出来。这句只对你说，只说这一次。', 112, yb + 76); }
  // her tally, as it stood
  const ty = 1920 - 84; x.fillStyle = 'rgba(246,238,220,.6)'; for (let i = 0; i < ST.order.length; i++) { if (i % 5 === 4) { x.save(); x.translate(112 + (i - 2.5) * 14, ty - 12); x.rotate(-.42); x.fillRect(-34, -1.5, 68, 3); x.restore(); } else { x.save(); x.translate(112 + i * 14, ty - 12); x.rotate((((i * 37) % 9) - 4) * .0175); x.fillRect(-1.5, -14, 3, 28); x.restore(); } }
  x.letterSpacing = '0px'; window.__cardInfo = { owner: OWNER, ownLine, who: WHO, keys: picks.map(f => f.key), n: ST.order.length };
}
function showCard() { CX.card = true; mode = 'card'; ST.done = true;
  let seen = ownLineUsed; try { seen = seen || !!localStorage.getItem(LSK + '.own.' + Q.get('k')); } catch (e) { }
  CX.own = OWNER && !seen; if (CX.own) { ownLineUsed = true; try { localStorage.setItem(LSK + '.own.' + Q.get('k'), '1'); } catch (e) { } }      // said to the owner once, on the first card, and never again
  drawCard(); document.body.classList.add('card'); save(); }
function closeCard() {
  if (mode !== 'card') return; document.body.classList.add('blink'); document.body.classList.remove('card');
  setTimeout(() => { mode = 'walk'; U.tearY.value = TEAR_W[0]; U.tearW.value = TEAR_W[1]; U.tearH.value = TEAR_W[2]; mFinal.uniforms.vigB.value = 0; RAYK = RAYW; mFinal.uniforms.bloomK.value = BLOOMW; mFinal.uniforms.expo.value = EXPW; U.uMist.value = 1; U.uOpen.value.set(.3, 320);     // she is back at the window; the wood below stays a little lighter than it was
    document.body.classList.remove('cine', 'blink'); document.body.classList.add('after'); }, NORENDER ? 0 : 420);
}
function reopenCard() { if (mode !== 'walk' || !ST.done) return; CX.p0.copy(camera.position); CX.pitch0 = P.pitch; CX.yaw0 = Math.PI; CX.t = CL; mode = 'climax'; CX.card = false; document.body.classList.add('cine'); document.body.classList.remove('door'); capOn = ''; setClimax(CL); showCard(); }
$('cardgo').addEventListener('click', e => { e.stopPropagation(); closeCard(); });
tallyEl.addEventListener('click', e => { e.stopPropagation(); reopenCard(); });
// sharing: the system sheet with the picture where there is one; on a phone without it (WeChat, or the sheet refused) the picture itself is shown, to be kept with a long press; on a desk it is downloaded
const saveEl = $('save');
async function shareOut(blob, name, saved, textToo) {
  const url = location.origin + location.pathname, data = { title: '小满的 Innerscape', text: LINE.join('，'), url };
  let file = null, canFile = false; try { if (blob) { file = new File([blob], name, { type: 'image/jpeg' }); canFile = !!(navigator.canShare && navigator.canShare({ files: [file] })); } } catch (e) { }
  if (canFile) { try { await navigator.share(Object.assign({ files: [file] }, data)); return; } catch (er) { if (er && er.name === 'AbortError') return; } }
  if (blob && TOUCHY && saveEl) {
    const src = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = () => r(URL.createObjectURL(blob)); fr.readAsDataURL(blob); });
    $('saveimg').src = src; $('savego').style.display = canFile ? '' : 'none'; $('savego').onclick = async ev => { ev.stopPropagation(); try { await navigator.share(Object.assign({ files: [file] }, data)); } catch (er) { } };
    saveEl.classList.add('on'); try { await navigator.clipboard.writeText(url); } catch (er) { } return; }
  if (textToo || !blob) { try { if (navigator.share) { await navigator.share(data); return; } } catch (er) { if (er && er.name === 'AbortError') return; } }
  if (blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  try { await navigator.clipboard.writeText(url); toast(blob ? saved + ' · 链接已复制' : '链接已复制'); } catch (er) { toast(blob ? saved : url); }
}
if (saveEl) saveEl.addEventListener('click', e => { if (e.target.id !== 'saveimg' && e.target.id !== 'savego') saveEl.classList.remove('on'); });
$('cardshare').addEventListener('click', async e => {
  e.stopPropagation();
  let blob = null; try { blob = await posterBlob(cardC); } catch (_) { }
  shareOut(blob, 'innerscape-card.jpg', '图已保存', false);
});
// what was found on an earlier visit is still found; ?found=a,b,c and ?open=a set a state up for a picture or a test
{ let r = null; if (PERSIST) try { r = JSON.parse(localStorage.getItem(LSK) || 'null'); } catch (e) { }
  const ids = Q.has('found') ? Q.get('found').split(',') : (r && r.f) || [], op = Q.has('open') ? Q.get('open').split(',') : (r && r.o) || [];
  for (const id of ids) { const f = FINDS.find(q => q.id === id); if (f) { discover(f, true); f.visits = 1; } }
  for (const id of op) { const f = FINDS.find(q => q.id === id); if (f) f.open = true; }
  if (r && r.d && !Q.has('found')) { ST.done = true; ST.ready = false; U.uOpen.value.set(.3, 320); document.body.classList.add('after'); } }
window.__ex = { FINDS, ST, CX, CL, startClimax, setClimax, closeCard, reopenCard, doAct, discover, card: () => window.__cardInfo, mode: () => mode, cardBlob: () => posterBlob(cardC) };
const T0 = performance.now(), STEPM = Q.has('step');   // ?step=1: no clock - the test advances time itself, frame by frame, with __step(seconds)
let INSTANT = false;
function tick(now) {
  if (!STEPM && (!FREEZE || fcount < FREEZE)) requestAnimationFrame(tick);
  if (COARSE && !STEPM && !FREEZE && now - last < 12) return;                       // a 120 Hz phone screen: every other frame is enough, and half the heat
  if (ctxLost) { last = now; return; }
  const dt = Math.max(0, Math.min(.1, (now - last) / 1000)), rdt = (now - last) / 1000; last = now;
  U.uT.value = mFinal.uniforms.tm.value = qf('t', (now - T0) / 1000);
  if (mode === 'home') {
    homeCam();
  } else if (mode === 'fly') {
    flyS += dt; flyT = Math.min(1, flyT + dt / FLY); const e = sm5(flyT), ez = sm5(Math.min(1, flyT * 1.12));
    { const x = clampv((flyT - .04) / .36, 0, 1); xfA = x * x * (3 - 2 * x); KAR = e; U.uMist.value = e * e; }   // the walking forest and the walking light dissolve in over the first two seconds of the descent
    camera.position.set(lerp(CAM.x, P.x, e), lerp(CAM.y, P.y, e), lerp(CAM.z, P.z, ez));
    eu.set(P.pitch, P.yaw, 0); qB.setFromEuler(eu); camera.quaternion.slerpQuaternions(qA, qB, e);
    camera.fov = lerp(HOMEFOV, walkFov(), e); camera.updateProjectionMatrix();
    U.tearY.value = lerp(.368, TEAR_W[0], e); U.tearW.value = lerp(.115, TEAR_W[1], e); U.tearH.value = lerp(.064, TEAR_W[2], e);
    mFinal.uniforms.vigB.value = 1 - e; RAYK = lerp(RAY0, RAYW, e); mFinal.uniforms.bloomK.value = lerp(1, BLOOMW, e); mFinal.uniforms.expo.value = lerp(1, EXPW, e);
    if (flyT >= 1) { mode = 'walk'; xfA = 1; KAR = 1; U.uMist.value = 1; if (HUD) document.body.classList.add('walk'); setTimeout(() => document.body.classList.add('hintoff'), 7000); }
  } else if (mode === 'climax' || mode === 'card') {
    climaxStep(dt);
  } else {
    walkStep(dt);
  }
  if (mode !== 'home') {
    for (const im of LOD.grass) im.userData.near = Math.abs(im.userData.zc - camera.position.z) < 75;
    for (const t of LOD.trees) {                // far build <-> near build: decided with some slack, then dissolved over most of a second
      const d = Math.abs(t.zc - camera.position.z); if (t.on ? d > TREE_R + 4 : d < TREE_R) t.on = !t.on;
      t.f = t.f < 0 ? (t.on && INSTANT ? 1 : 0) : Math.max(0, Math.min(1, t.f + (t.on ? dt : -dt) / .8));
      t.ua.value.x = t.ub.value.x = t.f; t.b.visible = t.f > 0; t.a.visible = t.f < 1;
    }
  }
  if (dirty) { dirty = false; resizeWalk(); }      // a change of size is always followed by a frame in the same turn: the canvas is never shown empty
  if (NORENDER) setWorld(mode !== 'home'); else if (!(COARSE && mode === 'card' && !FREEZE && (fcount & 1))) renderWalk(); fcount++;     // under the card the picture barely moves: half rate on a phone
  if (fcount === 1) { document.body.classList.add('live'); console.log('first live frame', Math.round(performance.now() - PAGE0), 'ms after script start, q', qual, rw + 'x' + rh); }
  if (fcount === (FREEZE || 3)) { const fin = () => { if ((mode === 'home' && !window.TYPE_READY) || (mode === 'card' && !window.CARD_FONTS)) return setTimeout(fin, 100); window.READY = true; }; fin(); }
  if (adaptive && fcount > 2) {                 // resolution: settled once, in the first quarter second (the canvas is still fading in); after that it only ever drops, only after a long drag, never on the way down
    qsince++; if (qsince > 3 && rdt < .25) { jit = jit * .85 + Math.abs(rdt - ema) * .15; ema = ema * .85 + rdt * .15; }      // (a frame after a trip to the background is not a slow frame)
    if (!qset) { if (mode === 'home' && qsince > 14) { qset = true; const q1 = ema < .024 ? 1 : lowPower() ? Math.max(qual, .75) : ema > .045 ? Math.max(.35, qual * .75) : qual; if (q1 !== qual) { qual = q1; dirty = true; qsince = 0; ema = .033; console.log('quality set', qual.toFixed(2)); } } }
    else if (mode !== 'fly' && qsince > 45 && ema > .05 && qual > .35) { qual = Math.max(.35, qual * .75); qsince = 0; ema = .033; dirty = true; console.log('quality down', qual.toFixed(2)); }
  }
}
window.__q = () => ({ qual, ema, jit, rw, rh, mode, fcount, xfA, lost: ctxLost, sh: U.shTexel.value.y, samples: rtW && rtW.samples });
addEventListener('resize', () => { dirty = true; });
addEventListener('orientationchange', () => { dirty = true; setTimeout(() => { dirty = true; }, 380); });      // Safari reports the old size first: measure again once the turn has finished
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { dirty = true; });
// away and back: the stick lets go, the sound sleeps and wakes, the frame clock starts fresh; and if the GPU took the context while she was away, everything is sent again (or, failing that, the page is loaded again)
const letGo = () => { joyEnd(); look.id = -1; look.ax = look.ay = 0; for (const k in keys) keys[k] = 0; };
function ctxCheck() { clearTimeout(ctxCheck.h); ctxCheck.h = setTimeout(() => { let lost = ctxLost; try { lost = lost || renderer.getContext().isContextLost(); } catch (e) { } if (lost && !document.hidden) location.reload(); }, 3500); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { letGo(); try { if (AC && AC.state === 'running') AC.suspend(); } catch (e) { } }
  else { last = performance.now(); qsince = 0; if (AC) audio(); ctxCheck(); }
});
addEventListener('pagehide', letGo); addEventListener('pageshow', e => { if (e.persisted) { last = performance.now(); qsince = 0; dirty = true; ctxCheck(); } });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ctxLost = true; console.log('webgl context lost'); if (!document.hidden) ctxCheck(); });
canvas.addEventListener('webglcontextrestored', () => {
  console.log('webgl context restored'); clearTimeout(ctxCheck.h);
  try { LOD.bakeShadow(); if (rtW) { rtW.dispose(); rtW = null; } if (rtX) { rtX.dispose(); rtX = null; } resizeWalk(); warm(); } catch (e) { console.log('restore failed', e && e.message); location.reload(); return; }
  ctxLost = false; last = performance.now(); qsince = 0; dirty = true;
});
// the first drag, tap, key or push of the stick: the camera leaves the poster and goes down to the foot of the cut
const wake = e => { if (mode !== 'home' || (e.target && e.target.closest && e.target.closest('#share,#save'))) return; enter(false); };
addEventListener('pointerdown', wake, true); addEventListener('wheel', wake, { passive: true });
addEventListener('keydown', e => { if (!e.metaKey && !e.ctrlKey && !e.altKey && !['Tab', 'Escape', 'F5', 'F11', 'F12'].includes(e.key)) wake(e); });
// share: the picture is taken from the live frame at that moment - the poster's 9:16 cut of it, the type set on top
async function posterBlob(over) {
  const q0 = qual; if (qual < 1) { qual = 1; resizeWalk(); }
  renderWalk();
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d');
  const a = rw / rh; let sw = rw, sh = rh; if (a >= 9 / 16) sw = rh * 9 / 16; else sh = rw * 16 / 9;
  x.drawImage(canvas, (rw - sw) / 2, (rh - sh) / 2, sw, sh, 0, 0, 1080, 1920); x.drawImage(over || tc, 0, 0);
  if (q0 !== qual) { qual = q0; resizeWalk(); renderWalk(); }
  return new Promise(r => c.toBlob(r, 'image/jpeg', .92));
}
window.__poster = posterBlob; window.__shareOut = (b, n) => shareOut(b, n || 'innerscape.jpg', '海报已保存', true);
$('share').addEventListener('click', async e => {
  e.stopPropagation();
  let blob = null; try { blob = await posterBlob(); } catch (_) { }
  shareOut(blob, 'innerscape.jpg', '海报已保存', true);
});
if (!HUD) document.body.classList.add('nohud');

document.body.classList.add('home', 'ready');
if (Q.has('go')) { U.tearY.value = TEAR_W[0]; U.tearW.value = TEAR_W[1]; U.tearH.value = TEAR_W[2]; mFinal.uniforms.vigB.value = 0; RAYK = RAYW; mFinal.uniforms.bloomK.value = BLOOMW; mFinal.uniforms.expo.value = EXPW; if (!Q.has('q')) qual = 1; enter(true); if (Q.has('clx')) { mode = 'walk'; camera.position.set(P.x, P.y, P.z); startClimax(); const t = qf('clx', 99); if (t >= CL) { CX.t = CL; setClimax(CL); if (Q.get('card') !== '0') showCard(); else CX.hold = CL; } else CX.hold = t; } }
else homeCam();
resizeWalk(); if (!NORENDER) { const w0 = performance.now(); warm(); console.log('warm', Math.round(performance.now() - w0), 'ms'); }
if (STEPM) { let sim = T0; last = T0; window.__step = s => { sim += s * 1000; tick(sim); }; window.__step(0); window.__step(1 / 30); window.__step(1 / 30); }
else { last = performance.now(); requestAnimationFrame(tick); }
