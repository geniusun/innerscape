// One light, many threads. Every land is a sheet of threads that all start at the heart (0,0) and run out past the edge of the picture.
// A thread is a curve (u: 0 at the heart, 1 far outside the frame) with a place among its neighbours (v: 0 behind, 1 in front).
// Lying loose it is a strand of light; when its land grows, the SAME strand is lifted into a ridge, a swell, a cloud, a tree.
// Places are written as seen (x, y in half-widths of a phone screen) with a depth, so the far ends of all lands meet in the one point.
export const MAX = 320000, FAR = 100;
const PM = (() => { const p = new Uint8Array(512); let s = 1234567; const r = () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 256; i++) p[i + 256] = p[i]; return p; })();
export const h1 = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const GR = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]];
export function n2(x, y) { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, i = X & 255, j = Y & 255, f = a * a * a * (a * (a * 6 - 15) + 10), g = b * b * b * (b * (b * 6 - 15) + 10); const G = (k, p, q) => { const v = GR[k & 7]; return v[0] * p + v[1] * q; };
  const A = PM[i] + j, B = PM[i + 1] + j, l = G(PM[A], a, b), m = G(PM[B], a - 1, b), n = G(PM[A + 1], a, b - 1), o = G(PM[B + 1], a - 1, b - 1); return (l + (m - l) * f + ((n + (o - n) * f) - (l + (m - l) * f)) * g) * 1.5; }
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const ridge = (x, y) => 1 - Math.abs(n2(x, y)) * 1.8;
const bz = (p, u) => { const w = 1 - u, a = 3 * w * w * u, b = 3 * w * u * u, c = u * u * u; return [a * p[0] + b * p[2] + c * p[4], a * p[1] + b * p[3] + c * p[5]]; };   // from the heart, two handles, an end
// a sheet: a few guide curves from back to front, smoothly joined
function base(L, u, v, o) {
  const G = L.g, m = G.length - 1, t = cl(v) * m, i = Math.min(m - 1, Math.floor(t)), f = t - i, at = k => G[cl(k, 0, m)];
  const w = [-.5 * f * f * f + f * f - .5 * f, 1.5 * f * f * f - 2.5 * f * f + 1, -1.5 * f * f * f + 2 * f * f + .5 * f, .5 * f * f * f - .5 * f * f]; let x = 0, y = 0, d = 0;
  for (let k = 0; k < 4; k++) { const q = at(i - 1 + k), p = bz(q, u); x += p[0] * w[k]; y += p[1] * w[k]; d += Math.log(q[6] / FAR) * w[k]; }
  o[0] = x; o[1] = y; o[2] = FAR * Math.exp(d * Math.pow(u, .8)); return o;
}
// ---- what a sheet becomes: how far each place on it is lifted (as seen)
const LIFT = {
  // peaks placed by hand, broken up by ridges; far ones stand behind, foothills in front
  peaks(L, u, v) { let h = 0; const wx = n2(u * 5 + L.s, v * 3) * .045, wy = n2(u * 5, v * 3 + L.s + 9) * .10;
    for (const [pu, pv, ph, wu, wv] of L.p) { const du = (u + wx - pu) / wu, dv = (v + wy - pv) / wv, r = Math.sqrt(du * du + dv * dv * .8 + .004); if (r < 1) { const q = ph * Math.pow(1 - r, 1.12); h = Math.max(h, q) + Math.min(h, q) * .15; } }
    const e = ss(.06, .4, u) * ss(0, .06, v) * ss(1, .86, v); const r1 = ridge(u * 5.5 + L.s, v * 3 + u * 1.5), r2 = ridge(u * 14 + L.s * 2, v * 6 - u * 4);
    return (h * (.80 + .24 * r1 * r1 + .07 * r2) + .055 * (r1 * r1 + .3 * r2) * (L.f == null ? 1 : L.f)) * e; },
  hills(L, u, v) { const e = ss(.05, .45, u) * ss(1.02, .85, v); if (L.roll) { const q = v * L.roll + n2(u * 3.1, v * 2 + L.s) * .9, i = Math.floor(q), f = q - i, c = f < .6 ? ss(0, .6, f) : 1 - ss(.6, 1, f); return (c * (.10 + .12 * Math.max(0, n2(u * 2.3 + i * 5.1, i * 2.7 + L.s) + .5)) + n2(u * 6, v * 6) * .02) * e * (.5 + v); } return ((n2(u * 3.2 + L.s, v * 2.2) + .45) * (L.k || .16) + n2(u * 7 + L.s, v * 5) * .035) * e; },
  // range behind range: each has its own skyline of broad peaks, a steep back and a long folded front
  ranges(L, u, v) { let h = 0; const x = Math.abs(base(L, u, v, B)[0]), e = ss(.0, .75, x), R = L.r;
    for (let j = 0; j < R.length; j++) { const [v0, wv, H, W, top] = R[j], q = (v - v0 + n2(x * 3 + j * 9, L.s) * .03) / wv; if (q < -.22 || q > 1) continue; const b = q < 0 ? 1 - (q / -.22) ** 2 : 1;
      const sk = (w, k0, sh) => { const X = x / w + k0 + q * sh, i = Math.floor(X); let m = 0; for (let k = i - 1; k <= i + 1; k++) { const c = k + .5 + (h1(k, j * 7 + L.s) - .5) * .7, wd = .80 + .5 * h1(k, j * 7 + L.s + 1), t = 1 - Math.abs(X - c) / wd; if (t > 0) m = Math.max(m, t * (.45 + .55 * h1(k, j * 7 + L.s + 2))); } return m; };
      const wob = n2(x * 9 + q * 1.5, j * 4 + q * 2) * .05;
      const y = H * (.18 + .30 * u + .75 * e) * (Math.pow(cl(sk(W, j * 3.7, .35) + wob), 1.12) * .88 * b * Math.pow(1 - cl(q), .95) + .15 * sk(W * .37, j * 8.1, -.5) * b * (1 - cl(q)) + .05 * ridge(x * 13 + q * 3, q * 3 + j) * b * (1 - cl(q))); if (y > h) h = y;
      if (top) { const X = x + q * .10, t0 = 1 - Math.abs(X - top[0]) / (X < top[0] ? top[2] : top[2] * 1.05), y2 = t0 <= 0 ? 0 : top[1] * (Math.pow(cl(t0 + wob * .5), 1.18) + .10 * t0 * (sk(.17, 3.3, .8) - .3) + .035 * ridge(x * 17 + q * 5, q * 2)) * b * Math.pow(1 - cl(q), 1.05); if (y2 > h) h = y2; } } return h * ss(.02, .22, x); },
  // swells: the crests run along the threads, so the threads close up on every crest
  sea(L, u, v) { const e = ss(.10, .55, u) * ss(0, .07, v), n = L.wn || 7, a = n2(u * 2.2 + L.s, v * 3 + 1), p = (v * n + a * .9 + n2(u * 5 + 3, v * 4 + L.s) * .28), i = Math.floor(p), f = p - i, c = f < .72 ? Math.pow(f / .72, 2.4) : 1 - ss(.72, 1, f); const big = .35 + .9 * Math.max(0, n2(u * 2.6 + i * 3.7, i * 1.9 + L.s) + .42);
    return (c * big * (.055 + .085 * v) + n2(u * 6, v * 8) * .010) * e * (L.k || 1); },
  // long bands of cloud: the threads gather, part, and roll over on themselves
  cloud() { return 0; },
};
function silk(L, u, v, o) { // loose: folds run across the sheet, so that some threads gather into bright lines and others part
  const a = Math.pow(u, .9), k = L.silk == null ? 1 : L.silk; o[0] = (n2(u * 2.6 + L.s, v * 1.7 + 4) * .20 + n2(u * 6 + L.s, v * 2.6 + 14) * .05) * a * k; o[1] = (n2(u * 2.4 + 7, v * 1.9 + L.s) * .26 + n2(u * 5.5 + 17, v * 3 + L.s) * .07) * a * k; return o; }
const B = [0, 0, 0], S = [0, 0];
const thin = (L, u, v) => L.lift === 'cloud' ? 1 : 1;
export function place(L, u, v, A, C) {   // A: loose, C: grown
  base(L, u, v, B); const x = B[0], y = B[1], d = B[2]; silk(L, u, v, S);
  A[0] = x + S[0]; A[1] = y + S[1]; A[2] = d; A[3] = 0;
  if (L.lift === 'cloud') { const a = Math.pow(u, .8), w = n2(u * 3.4 + L.s, v * 1.3) , q = n2(u * 6.5 + L.s + w, v * 2.4 + 30);
    C[0] = x + (S[0] * .6 + q * .10) * a; C[1] = y + (S[1] * .5 + w * .20 + q * .09) * a; C[2] = d; C[3] = q; return; }
  const h = LIFT[L.lift](L, u, v); C[0] = x + S[0] * .22; C[1] = y + S[1] * .16 + h; C[2] = d; C[3] = h;
}
// ---- trees: one unbroken thread leaves the ground, draws the tree, and goes back down
function fir(t, k, seed, o) { const n = 9 + (seed % 4), q = t * n + k * .37, f = q - Math.floor(q), z = f < .5 ? f * 4 - 1 : 3 - f * 4; const w = .23 * Math.pow(1 - t, .95) * (.72 + .5 * h1(Math.floor(q * 2), seed + k * 7)) * ss(0, .08, t); o[0] = z * w + n2(t * 9, seed + k) * .012; o[1] = .10 + .90 * t - Math.pow(Math.abs(z), 1.7) * w * .42; return o; }
// a big tree: the threads climb together as one leaning trunk, part into a few limbs, and each limb carries flat layers of petals
const LIMB = [[-.44, .62, .22, .30], [.40, .70, .23, .36], [-.22, .82, .23, .46], [.16, .95, .24, .50], [.60, .55, .16, .33], [-.02, .70, .20, .42], [-.64, .52, .13, .28]];
function round(t, k, seed, o) { const n = Math.floor(h1(k, seed) * 6.99), L = LIMB[n], sx = 1 + .18 * (h1(n, seed) - .5), e = h1(k, seed + 1) - .5, f = L[3];
  if (t < .30) { const q = t / .30, z = Math.max(0, (q - .30) / .70), tw = Math.sin(q * 5 + k) * .012; o[0] = .07 * Math.sin(q * 3.3) * (1 - z) + L[0] * sx * Math.pow(z, 1.15) + (e * .058) * (1 - .55 * q) + Math.sign(e) * Math.abs(e) * .34 * Math.pow(1 - q, 9) * (1 + h1(k, 6)) + e * L[2] * 1.7 * z * z + tw; o[1] = Math.min(q / .30, 1) * f * .62 + (L[1] + (h1(k, seed + 8) - .5) * L[2] * .8 - f * .62) * (1 - Math.pow(1 - z, 1.7)); o[2] = 3; return o; }
  const i = Math.floor(t * 99991), layer = Math.floor(h1(i, k + 3) * 3) - 1, a = h1(i, k) * 2 - 1, w = L[2] * (1.45 - .25 * Math.abs(layer)), g = (h1(i, k + 7) + h1(i, k + 9) - 1); o[0] = L[0] * sx + a * w + layer * .04 * (h1(n, seed + 4) - .5); o[1] = L[1] + layer * L[2] * .34 + (1 - a * a) * L[2] * .26 + g * .045 + n2(a * 4, n + seed + layer) * .035; o[2] = 2; o[3] = cl(.5 + layer * .32 + g * .5); return o; }
function grass(t, k, seed, o) { const L = .5 + .6 * h1(k, seed), b = (h1(k, seed + 1) - .42) * 1.1; if (t > .80 && k % 4 === 0) { const a = h1(Math.floor(t * 9999), k) * 6.283, r = .085 * Math.sqrt(h1(Math.floor(t * 9999), k + 5)); o[0] = (h1(k, seed + 2) - .5) * .9 + b * .8 * L + Math.cos(a) * r; o[1] = L * .92 + Math.sin(a) * r * .7; o[2] = 1; return o; } const q = t; o[0] = (h1(k, seed + 2) - .5) * .9 + b * q * q * L; o[1] = L * q * (1 - .12 * b * b * q); o[2] = 0; return o; }
const DRAW = { fir, round, grass }, STR = { fir: 3, round: 66, grass: 16 };
// ---- light: there is only one lamp in the whole picture, the heart. What faces it shines, what turns away sinks into the dark
const G8 = c => c.map(x => Math.round(255 * Math.sqrt(cl(x))));   // stored as roots, squared in the shader
const star = (t, li) => h1(t, li + 61) < .10 ? 1 : 0;
export function build(scene, n = MAX) {
  const { lands, pal } = scene, sumW = lands.reduce((a, L) => a + L.w, 0) + scene.trees.reduce((a, T) => a + T.w, 0);
  const pA = new Float32Array(n * 4), pB = new Float32Array(n * 4), pC = new Uint8Array(n * 4), pK = new Uint8Array(n * 4); let at = 0;
  // shuffled seats, so that drawing fewer dots thins every thread evenly
  const seat = new Uint32Array(n); for (let i = 0; i < n; i++) seat[i] = i; for (let i = n - 1; i > 0; i--) { const j = Math.floor(h1(i, 5) * (i + 1)); const t = seat[i]; seat[i] = seat[j]; seat[j] = t; }
  const put = (A, C, u, size, col, a, land, sway, ph, only) => { if (at >= n) return; const i = seat[at++] * 4; pA[i] = A[0] * A[2]; pA[i + 1] = A[1] * A[2]; pA[i + 2] = -A[2]; pA[i + 3] = u; pB[i] = C[0] * C[2]; pB[i + 1] = C[1] * C[2]; pB[i + 2] = -C[2]; pB[i + 3] = size;
    const c = G8(col); pC[i] = c[0]; pC[i + 1] = c[1]; pC[i + 2] = c[2]; pC[i + 3] = 255 * cl(a); pK[i] = land; pK[i + 1] = 255 * sway; pK[i + 2] = 255 * ph; pK[i + 3] = 255 * only; };
  const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const inside = (x, y) => Math.abs(x) < 1.12 && Math.abs(y) < 1.80;
  const A = [0, 0, 0, 0], C = [0, 0, 0, 0], A2 = [0, 0, 0, 0], C2 = [0, 0, 0, 0];
  const mvA = [], mvB = [], mvC = [], I = []; let mv = 0;
  lands.forEach((L, li) => {
    L.id = li; const K = Math.floor(n * L.w / sumW), T = L.n, ST = 260, len = new Float32Array(T); const seg = []; let tot = 0;
    for (let t = 0; t < T; t++) { const v0 = (t + .5 + (h1(t, li + 90) - .5) * 1.1) / T, v = cl(v0 + n2(v0 * 11 + li * 5, 3.3) * .050 + n2(v0 * 27 + li * 5, 7.3) * .016, .004 + .03 * h1(t, li + 91), .996 - .05 * h1(t, li + 92)), r0 = .02 + .30 * Math.pow(h1(t, li + 40), 2.2) * (h1(t, li + 41) < .12 ? .05 : 1), cum = new Float32Array(ST + 1); let px = 0, py = 0, c = 0; for (let s = 0; s <= ST; s++) { const u = r0 + (1 - r0) * s / ST; place(L, u, v, A, C); if (s) { const l = Math.hypot(C[0] - px, C[1] - py); c += inside(C[0], C[1]) ? l : inside(A[0], A[1]) ? l * .3 : 0; } cum[s] = c; px = C[0]; py = C[1]; } seg.push([v, r0, cum]); len[t] = c; tot += c * (star(t, li) ? 1.9 : 1); }
    for (let t = 0; t < T; t++) { const [v, r0, cum] = seg[t], sr = star(t, li), m = Math.round(K * len[t] * (sr ? 1.9 : 1) / tot); let s = 0;
      const tone = Math.pow(h1(t, li + 60), 2.6), _ = 0;   // most threads are faint, a few are bright
      for (let k = 0; k < m; k++) { const q = cl((k + h1(t, li + 70) + (h1(k, t * 7 + li) - .5) * .8) / m) * len[t]; while (s < ST - 1 && cum[s + 1] < q) s++; const f = cl((q - cum[s]) / (cum[s + 1] - cum[s] + 1e-9)), u = r0 + (1 - r0) * (s + f) / ST;
        place(L, u, v, A, C); place(L, Math.max(u - .012, 0), v, A2, C2); const dx = Math.hypot(A[0] - A2[0], A[1] - A2[1]) + 1e-5, slope = (C[3] - C2[3]) / dx; base(L, u, Math.min(v + 1 / T, 1), B); const bx = B[0], by = B[1]; base(L, u, Math.max(v - 1 / T, 0), B); const gap = Math.hypot(bx - B[0], by - B[1]) * .5 * 590;
        let lit = L.lift === 'cloud' ? .45 + .5 * ss(-.3, .5, C[3]) : cl((L.amb == null ? .30 : L.amb) + slope * (L.lit || .55), L.min || .05, 1.5);
        const br = ss(-.35, .45, n2(u * 11 + t * 3.7, t * 1.3)), hi = sr * ss(.0, .5, n2(u * 7 + t, 5.5));   // each thread breaks and joins along its length
        let a = (.26 + .60 * tone + 1.1 * hi) * (.25 + .75 * br) * lit * ss(0, 2.6, gap) * (L.b || 1); a *= mix(1, .45, ss(.5, 1, u) * (L.fade == null ? 1 : L.fade)); if (L.glit) a *= .25 + 1.5 * ss(.05, .5, n2(u * 46 + v * 5, v * 7));  if (L.edge) a *= 1 - L.edge * (1 - ss(1, L.edge > .8 ? .70 : .90, v));  if (L.quiet) a *= 1 - L.quiet * (1 - ss(-.22, .25, n2(u * 2.1 + L.s * 3, v * 3.3 + L.s)));  if (L.lift === 'cloud') a *= ss(0, .22, v) * ss(1, .72, v) * (.35 + 1.1 * ss(-.1, .5, n2(u * 2.2 + L.s, v * 3.1)));  if (L.fadeV) a *= L.fadeV(u, v);
        const kc = ss(.06, .38, u) * (L.tint == null ? 1 : L.tint); let col = mix3(pal.gold, L.lift === 'cloud' ? L.c : mix3(L.c, L.c2 || L.c, cl(C[3] / (L.top || .5))), kc); col = mix3(col, pal.white, cl(hi * .8 + ss(.75, 1.2, lit) * .35)); 
        put(A, C, u, (.0016 + .0010 * h1(k, t + 900) + .0014 * hi) * (1 + .5 * ss(20, 6, C[2])), col, a, li, L.sway || 0, h1(k, t), cl(.10 + 1.1 * ss(-.18, .42, n2(v * 2.7 + L.s * 1.7, u * 1.3 + L.s)) + hi * .5)); } }
    if (L.body) { const U = 200, V = L.mv || 90; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const u = i / U, v = j / V; place(L, u, v, A, C); place(L, Math.max(u - .015, 0), v, A2, C2); const slope = (C[3] - C2[3]) / (Math.hypot(A[0] - A2[0], A[1] - A2[1]) + 1e-5), lit = cl(.34 + slope * .55), k = ss(.03, .4, u) * (L.edge > .8 ? ss(1, .72, v) : 1) * (L.fadeV ? L.fadeV(u, v) : 1) * mix(1, .5, ss(.5, 1, u));
        mvA.push(A[0] * A[2], A[1] * A[2], -A[2], u); mvB.push(C[0] * C[2], C[1] * C[2], -C[2], li); const c = G8(mix3([0, 0, 0], L.body, (L.lift === 'sea' ? .5 : lit) * k * (.35 + .65 * cl(C[3] / (L.top || .5))))); mvC.push(c[0], c[1], c[2], 255); if (i < U && j < V) { const a = mv + j * (U + 1) + i; I.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1); } } mv += (U + 1) * (V + 1); }
  });
  const o = [0, 0, 0];
  for (const T of scene.trees) { const L = lands[T.on], K = Math.floor(n * T.w / sumW), list = []; let tot = 0;
    for (let i = 0; i < T.n; i++) { const u = mix(T.u[0], T.u[1], h1(i, T.s)), v = mix(T.v[0], T.v[1], Math.pow(h1(i, T.s + 1), T.vp || 1)); if (T.where && !T.where(u, v, i)) continue; place(L, u, v, A, C); const H = T.h * (T.grow ? T.grow(u, v) : 1) * (.7 + .6 * h1(i, T.s + 2)); if (!inside(C[0], C[1] + H * .4) && !inside(C[0], C[1] + H)) continue; list.push([u, v, H, i, C[0], C[1], C[2], A[0], A[1]]); tot += Math.pow(H, 1.15); }
    for (const [u, v, H, i, x, y, d, ax, ay] of list) { const m = Math.round(K * Math.pow(H, 1.15) / tot), str = STR[T.kind], dn = d * .996;
      for (let k = 0; k < m; k++) { const sr = k % str, t = (Math.floor(k / str) + .5) / Math.ceil(m / str); DRAW[T.kind](t, sr, i * 13 + T.s, o); const px = x + o[0] * H, py = y + (o[1] - .04) * H;
        // side towards the heart is the lit one
        const side = cl(.5 - Math.sign(x) * o[0] * (T.kind === 'fir' ? 3.4 : 1.6)), up = o[1], sp = h1(Math.floor(t * 34) + sr * 97, i + 3); let lit = T.kind === 'fir' ? .10 + .85 * side * side + .12 * up : .10 + .75 * side * side * (.4 + .8 * up); const hot = sp < .05 ? 1 : 0;
        if (T.kind === 'round') lit = o[2] === 2 ? (.10 + .95 * o[3] * o[3]) * (.45 + .75 * side) : (.10 + .22 * side) * (1 - .4 * up) * ss(-.01, .16, up + .06 * h1(k, 3));
        if (T.kind === 'grass') lit = o[2] ? 1.3 : .15 + .7 * t * t;
        const col = o[2] === 1 ? T.bloom[(i + sr) % T.bloom.length] : o[2] === 3 ? T.trunk : mix3(mix3(T.c, T.c2, cl(side * .8 + (h1(i, 77) - .5) * .5)), T.hot || pal.white, hot * .75);
        { const uu = cl(u + (h1(k, i + 8) - .5) * .8, .05, 1); place(L, uu, cl(v + (h1(k % 23, i + 31) - .5) * (T.n > 9 ? .16 : .7), .01, .97), A, C); }  C[0] = px; C[1] = py; C[2] = dn; put(A, C, u, .0013 + .0011 * h1(k, i + 5) + .0013 * hot, col, (.16 + .62 * sp * sp + .5 * hot) * lit * (T.b || 1), T.on, .25 * o[1], h1(k, i + 6), .08); }
      if (T.kind === 'grass') continue;
      // a dark body, so that one tree stands in front of another
      const P = T.kind === 'fir' ? [[-.03, 0], [.03, 0], [.15, .16], [.11, .42], [.05, .72], [0, .97], [-.05, .72], [-.11, .42], [-.15, .16]] : [[-.45, .58], [.0, .50], [.62, .50], [.80, .62], [.55, .88], [.22, 1.12], [-.26, 1.02], [-.62, .72]], s0 = mv;
      for (const [a, b] of P) { mvA.push(ax * d, ay * d, -d, u); mvB.push((x + a * H * .9) * d, (y + (b * .95 - .04) * H) * d, -d * 1.0, T.on); const c = G8(T.body.map(q => q * (.3 + b) * cl(.5 - Math.sign(x) * a * 2.5))); mvC.push(c[0], c[1], c[2], 255); mv++; } for (let q = 1; q < P.length - 1; q++) I.push(s0, s0 + q, s0 + q + 1); } }
  return { n: at, A: pA, B: pB, C: pC, K: pK, mA: new Float32Array(mvA), mB: new Float32Array(mvB), mC: new Uint8Array(mvC), I: new Uint32Array(I) };
}
