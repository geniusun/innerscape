// Procedural surface maps, generated once at load. Each map is tileable RGBA8: R tone (x0.5), G height, BA slope (du, dv).
import * as THREE from '../vendor/three.module.js';

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// periodic value noise, px by py cells across an S by S map
function lattice(S, px, py, seed) {
  const r = rng(seed), L = new Float32Array(px * py); for (let i = 0; i < L.length; i++) L[i] = r();
  const o = new Float32Array(S * S);
  const xi0 = new Int32Array(S), xi1 = new Int32Array(S), xf = new Float32Array(S);
  for (let x = 0; x < S; x++) { const f = x / S * px, i = Math.floor(f), t = f - i; xi0[x] = i % px; xi1[x] = (i + 1) % px; xf[x] = t * t * (3 - 2 * t); }
  for (let y = 0; y < S; y++) {
    const f = y / S * py, i = Math.floor(f), t = f - i, v = t * t * (3 - 2 * t), r0 = (i % py) * px, r1 = ((i + 1) % py) * px;
    for (let x = 0; x < S; x++) { const a = L[r0 + xi0[x]], b = L[r0 + xi1[x]], c = L[r1 + xi0[x]], d = L[r1 + xi1[x]], u = xf[x]; o[y * S + x] = (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v; }
  }
  return o;
}
function fbmT(S, px, py, oct, seed, ridged, gain = .5) {
  const o = new Float32Array(S * S); let a = 1, sum = 0;
  for (let k = 0; k < oct; k++) {
    const qx = px << k, qy = py << k; if (qx > S / 2 || qy > S / 2) break;
    const n = lattice(S, qx, qy, seed + k * 131);
    if (ridged) for (let i = 0; i < o.length; i++) o[i] += a * (1 - Math.abs(2 * n[i] - 1)); else for (let i = 0; i < o.length; i++) o[i] += a * n[i];
    sum += a; a *= gain;
  }
  for (let i = 0; i < o.length; i++) o[i] /= sum;
  return o;
}
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function pack(S, Hm, Tn, k, aniso) {
  const d = new Uint8Array(S * S * 4), c = v => Math.max(0, Math.min(255, Math.round(v)));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, xl = y * S + (x + S - 1) % S, xr = y * S + (x + 1) % S, yu = ((y + S - 1) % S) * S + x, yd = ((y + 1) % S) * S + x;
    d[i * 4] = c(Tn[i] * 127.5); d[i * 4 + 1] = c(Hm[i] * 255);
    d[i * 4 + 2] = c(127.5 + (Hm[xr] - Hm[xl]) * k * S / 1024 * 127.5); d[i * 4 + 3] = c(127.5 + (Hm[yd] - Hm[yu]) * k * S / 1024 * 127.5);
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

// split rock face: broad undulation, cleavage lines running one way, sharp mineral grain, one or two long fractures, pale lichen
function rock(S, aniso) {
  const a = fbmT(S, 3, 3, 9, 11, false, .56), strata = fbmT(S, 3, 40, 4, 23, true), wv = fbmT(S, 4, 4, 3, 29), gr = fbmT(S, 96, 96, 3, 31), cr = lattice(S, 2, 2, 37), cr2 = lattice(S, 3, 2, 41), st = fbmT(S, 2, 2, 4, 53), li = fbmT(S, 7, 7, 5, 59), r = rng(7);
  const Hm = new Float32Array(S * S), Tn = new Float32Array(S * S);
  for (let i = 0; i < Hm.length; i++) {
    const y = (i / S | 0), x = i % S, j = ((y + Math.round((wv[i] - .5) * S * .05)) % S + S) % S * S + x;
    const f1 = sst(0, .0035, Math.abs(cr[i] - .5 + (a[i] - .5) * .05)), f2 = sst(0, .003, Math.abs(cr2[i] - .43 + (a[i] - .5) * .04));
    const sp = r();
    let h = a[i] * .55 + strata[j] * .2 + gr[i] * .17 + sp * .08; h *= .7 + .3 * f1 * f2;
    Hm[i] = h;
    const lich = sst(.60, .66, li[i]) * .22;
    Tn[i] = (.74 + .42 * st[i] + .5 * (a[i] - .5) + .16 * (strata[j] - .5)) * (.75 + .25 * f1 * f2) * (.88 + .24 * gr[i]) + (sp - .5) * .2 + lich;
  }
  return pack(S, Hm, Tn, 7, aniso);
}

// laid stone: uneven courses, every block its own size and tone, mortar set back. Covers 3.2 m.
function wall(S, aniso) {
  const r = rng(99), M = 3.2;
  const rows = []; { let y = 0; while (y < M - .5) { const h = .26 + r() * .24; rows.push([y, h]); y += h; } rows[rows.length - 1][1] = M - rows[rows.length - 1][0]; }
  rows.forEach(rw => { const st = []; let x = r() * .6; const x00 = x; while (x < x00 + M - .45) { const w = .26 + r() * r() * 1.0; st.push([x, w, .42 + r() * .95, r()]); x += w; } st[st.length - 1][1] = x00 + M - st[st.length - 1][0]; rw.push(st); });
  const wx = fbmT(S, 9, 9, 5, 5), wy = fbmT(S, 9, 9, 5, 6), surf = fbmT(S, 10, 10, 7, 71, false, .6), rid = fbmT(S, 5, 14, 5, 72, true), fine = fbmT(S, 96, 96, 3, 73), rs = rng(3);
  const Hm = new Float32Array(S * S), Tn = new Float32Array(S * S);
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const i = py * S + px;
    let x = px / S * M + (wx[i] - .5) * .11, y = py / S * M + (wy[i] - .5) * .11; y = ((y % M) + M) % M;
    let rw = rows[0]; for (const q of rows) if (y >= q[0]) rw = q;
    const st = rw[2]; let xx = x; while (xx < st[0][0]) xx += M; while (xx >= st[0][0] + M) xx -= M;
    let s = st[0]; for (const q of st) if (xx >= q[0]) s = q;
    const e = Math.min(xx - s[0], s[0] + s[1] - xx, y - rw[0], rw[0] + rw[1] - y) - .007 - .006 * s[3];
    const body = sst(0, .012, e), sp = rs();
    Hm[i] = e < 0 ? .08 + .10 * fine[i] : .2 + body * (.22 + .2 * s[3]) + (surf[i] - .5) * .55 * body + (rid[i] - .5) * .22 * body + fine[i] * .06 + sp * .04;   // a hammer-dressed face, not a cushion
    Tn[i] = e < 0 ? .62 + .3 * fine[i] : s[2] * (.6 + .8 * surf[i]) * (.85 + .3 * fine[i]) * (.9 + .2 * (rid[i] - .5)) + (sp - .5) * .14;
  }
  return pack(S, Hm, Tn, 12, aniso);
}

// weathered sawn timber: u across the grain (0.5 m), v along it (2 m)
function wood(S, aniso) {
  const warp = fbmT(S, 3, 2, 4, 201), fib = fbmT(S, 128, 4, 3, 202), fib2 = fbmT(S, 256, 8, 2, 203), stain = fbmT(S, 4, 2, 4, 204), pore = fbmT(S, 256, 24, 2, 205, true), chk = lattice(S, 40, 2, 206), r = rng(5);
  const knots = [[.22, .31, .020], [.71, .78, .028], [.55, .12, .014]];
  const Hm = new Float32Array(S * S), Tn = new Float32Array(S * S);
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const i = py * S + px, u = px / S, v = py / S;
    let ph = u * 11 + (warp[i] - .5) * 5.5, kd = 0;
    for (const k of knots) { let du = u - k[0], dv = (v - k[1]); du -= Math.round(du); dv -= Math.round(dv); du *= .5; dv *= 2; const d2 = (du * du + dv * dv * .35) / (k[2] * k[2]); ph += 2.2 * Math.exp(-d2 * .18) * (du > 0 ? 1 : -1); kd = Math.max(kd, Math.exp(-d2)); }
    const f = ph - Math.floor(ph), late = sst(.55, .9, f) * (1 - sst(.93, 1, f));
    const fb = fib[i] * .6 + fib2[i] * .4;
    const po = sst(.80, .93, pore[i]), ck = 1 - sst(0, .02, Math.abs(chk[i] - .5)) * sst(.45, .6, stain[i]);     // open pores; weather checks along the grain
    Hm[i] = .35 + .30 * late + .30 * fb - .25 * kd - .2 * po - .3 * (1 - ck);
    Tn[i] = (1.1 - .5 * late) * (.62 + .76 * fb) * (.75 + .5 * stain[i]) * (1 - .6 * kd) * (1 - .35 * po) * (.45 + .55 * ck) + (r() - .5) * .09;
  }
  return pack(S, Hm, Tn, 10, aniso);
}

// conifer bark: long plates, deep dark furrows. 1 m square.
function bark(S, aniso) {
  const wx = fbmT(S, 4, 3, 3, 301), a = fbmT(S, 14, 3, 5, 302, true), b = fbmT(S, 28, 9, 4, 303, true), c = fbmT(S, 8, 8, 6, 304), fine = fbmT(S, 96, 32, 3, 305);
  const Hm = new Float32Array(S * S), Tn = new Float32Array(S * S);
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const i = py * S + px, j = py * S + ((px + Math.round((wx[i] - .5) * S * .06)) % S + S) % S;
    const pl = Math.pow(a[j], 1.7) * .65 + Math.pow(b[j], 1.4) * .35;
    const h = sst(.12, .62, pl) * .75 + c[i] * .15 + fine[i] * .1;
    Hm[i] = h; Tn[i] = (.35 + 1.05 * sst(.1, .7, h)) * (.8 + .4 * c[i]) * (.9 + .2 * fine[i]);
  }
  return pack(S, Hm, Tn, 14, aniso);
}

// a spruce bough seen flat: a stem, side twigs raked forward with air between them, short needles all round each twig
function bough(S, aniso) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), r = rng(31), k = S / 512;
  x.clearRect(0, 0, S, S); x.lineCap = 'round';
  const twig = (x0, y0, ang, len, sub) => {
    const n = Math.max(5, len / (2.6 * k) | 0), bend = (r() - .5) * .35;
    let px = x0, py = y0; const pts = [[px, py]];
    for (let i = 1; i <= n; i++) { const a = ang + bend * i / n; px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; pts.push([px, py, a]); }
    for (let i = 1; i <= n; i++) {
      const p = pts[i], t = i / n;
      for (const s of [-1, 1]) { const g = 70 + r() * 185 | 0, a = p[2] + s * (.7 + r() * .6), l = (5.5 + r() * 4) * k * (1 - t * .35); x.strokeStyle = `rgb(${g},${g},${g})`; x.lineWidth = (1.1 + r() * .7) * k; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l); x.stroke(); }
      if (sub && i > 2 && i < n - 2 && i % 7 === 3) twig(p[0], p[1], p[2] + (r() < .5 ? -1 : 1) * (.5 + r() * .3), len * (1 - t) * (.35 + r() * .25), false);
    }
    x.strokeStyle = 'rgb(60,60,60)'; x.lineWidth = (sub ? 2.2 : 1.3) * k; x.beginPath(); x.moveTo(x0, y0); for (const p of pts) x.lineTo(p[0], p[1]); x.stroke();
  };
  const NT = 15;
  for (let i = 0; i < NT; i++) { const t = .03 + i * .062 + r() * .012; for (const s of [-1, 1]) twig(S / 2, S * (t + (s > 0 ? .02 : 0)), Math.PI / 2 + s * (.78 + r() * .22), S * (.47 - t * .36) * (.75 + r() * .35), true); }
  twig(S / 2, S * .005, Math.PI / 2, S * .97, false);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.premultiplyAlpha = false;
  return t;
}

export function makeTextures(S, aniso) {
  return { tRock: rock(S, aniso), tWall: wall(S, aniso), tWood: wood(S, aniso), tBark: bark(S, aniso), tBough: bough(S, aniso) };
}
