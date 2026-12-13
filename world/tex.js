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
    const dx = Math.min(xx - s[0], s[0] + s[1] - xx), dy = Math.min(y - rw[0], rw[0] + rw[1] - y), rc = .03 + .06 * s[3];
    let e = dx < rc && dy < rc ? rc - Math.hypot(rc - dx, rc - dy) : Math.min(dx, dy);                       // corners knocked round
    e -= .006 + .010 * s[3] + (surf[i] - .5) * .020;                                                             // joints as wide as the stones left them
    const body = sst(0, .05, e), sp = rs(), tone = .66 + (s[2] - .42) * .58;
    const fx = (xx - s[0]) / s[1] - .5, fy = (y - rw[0]) / rw[1] - .5, tilt = (Math.sin(s[3] * 91.7) * fx * s[1] + Math.cos(s[3] * 57.3) * fy * rw[1]) * .55;   // every face set at its own angle
    Hm[i] = e < 0 ? .05 + .05 * fine[i] + .03 * surf[i] : .2 + body * (.3 + .25 * s[3] + tilt) + (surf[i] - .5) * .5 * body + (rid[i] - .5) * .22 * body + fine[i] * .06 + sp * .04;   // a rough face that stands proud of its bed
    Tn[i] = e < 0 ? .78 + .3 * (fine[i] - .5) + (sp - .5) * .3 : tone * (.6 + .8 * surf[i]) * (.85 + .3 * fine[i]) * (.9 + .2 * (rid[i] - .5)) + (sp - .5) * .14;
  }
  return pack(S, Hm, Tn, 12, aniso);
}

// weathered sawn timber: u across the grain (0.5 m), v along it (2 m)
function wood(S, aniso) {
  const warp = fbmT(S, 3, 2, 4, 201), fib = fbmT(S, 128, 4, 3, 202), fib2 = fbmT(S, 256, 8, 2, 203), stain = fbmT(S, 4, 2, 4, 204), pore = fbmT(S, 256, 24, 2, 205, true), chk = lattice(S, 40, 2, 206), r = rng(5);
  const knots = [[.22, .31, .011], [.71, .78, .015], [.55, .12, .008]];
  const Hm = new Float32Array(S * S), Tn = new Float32Array(S * S);
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const i = py * S + px, u = px / S, v = py / S;
    let ph = u * 34 + (warp[i] - .5) * 9, kd = 0;
    for (const k of knots) { let du = u - k[0], dv = (v - k[1]); du -= Math.round(du); dv -= Math.round(dv); du *= .5; dv *= 2; const d2 = (du * du + dv * dv * .35) / (k[2] * k[2]); ph += 3.2 * Math.exp(-d2 * .18) * (du > 0 ? 1 : -1); kd = Math.max(kd, Math.exp(-d2)); }
    const f = ph - Math.floor(ph), late = sst(.55, .9, f) * (1 - sst(.93, 1, f));
    const fb = fib[i] * .6 + fib2[i] * .4;
    const po = sst(.80, .93, pore[i]), ck = 1 - sst(0, .02, Math.abs(chk[i] - .5)) * sst(.45, .6, stain[i]);     // open pores; weather checks along the grain
    Hm[i] = .35 + .20 * late + .36 * fb - .25 * kd - .2 * po - .3 * (1 - ck);
    Tn[i] = (1.06 - .3 * late) * (.62 + .76 * fb) * (.75 + .5 * stain[i]) * (1 - .6 * kd) * (1 - .35 * po) * (.45 + .55 * ck) + (r() - .5) * .09;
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

// a spruce bough seen flat, root at v=0: a stem, side twigs raked forward with air between them, each carrying its own smaller twigs,
// needles standing off every one. R tone (old needles dark, outer ones lighter), G this year's growth at the twig ends, B bare wood.
function bough(S, aniso) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), r = rng(31), k = S / 512;
  x.clearRect(0, 0, S, S); x.lineCap = 'round';
  const twig = (x0, y0, ang, len, depth) => {
    const n = Math.max(4, len / (2.1 * k) | 0), bend = (r() - .5) * .45, pts = [[x0, y0, ang]];
    let px = x0, py = y0;
    for (let i = 1; i <= n; i++) { const a = ang + bend * i / n; px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; pts.push([px, py, a]); }
    if (depth < 2) { const stp = (depth ? 9 : 11) + (r() * 4 | 0); for (let i = 3 + (r() * 4 | 0); i < n - 1; i += stp) { const p = pts[i], t = i / n, sd = (i / stp | 0) % 2 ? 1 : -1; for (const s2 of depth ? [sd] : [-1, 1]) { const l2 = depth ? (9 + r() * 9) * k : len * (1 - t * .75) * (.16 + r() * .14) + 8 * k; twig(p[0], p[1], p[2] + s2 * (.5 + r() * .35), l2, depth + 1); } } }
    for (let i = 1; i <= n; i++) {
      const p = pts[i], t = i / n, tip = Math.max(0, (t - .62) / .38) * (depth ? 1 : .5), dark = depth ? 1 : .75;
      for (const s of [-1, 1, r() < .5 ? -1 : 1]) {
        const tone = (55 + r() * 120 + 60 * t) * dark | 0, gg = Math.min(255, tip * (150 + r() * 105)) | 0, a = p[2] + s * (.4 + r() * .75), l = (3.6 + r() * 3.0) * k * (1 - t * .3);
        x.strokeStyle = `rgb(${tone},${gg},0)`; x.lineWidth = (.85 + r() * .55) * k; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l); x.stroke();
      }
    }
    x.strokeStyle = 'rgb(70,0,210)'; x.lineWidth = [1.7, .95, .6][depth] * k; x.beginPath(); x.moveTo(x0, y0); for (let i = 0; i < pts.length - 2; i++) x.lineTo(pts[i][0], pts[i][1]); x.stroke();
  };
  const NT = 10;
  for (let i = 0; i < NT; i++) {
    const V = .02 + i / NT * .93 + r() * .02, prof = V < .12 ? .5 + V / .12 * .5 : 1 - .72 * Math.pow((V - .12) / .88, 1.25);
    for (const s of [-1, 1]) { const an = .8 + r() * .28, y0 = S * (V + (s > 0 ? .025 : 0)); let len = S * .40 / Math.sin(an) * prof * (.7 + r() * .3); len = Math.min(len, (S * .985 - y0) / Math.cos(an)); twig(S / 2, y0, Math.PI / 2 + s * an, len, 0); }
  }
  twig(S / 2, S * .005, Math.PI / 2, S * .97, 2);
  x.strokeStyle = 'rgb(70,0,210)'; x.lineWidth = 3 * k; x.beginPath(); x.moveTo(S / 2, 0); x.lineTo(S / 2, S * .9); x.stroke();
  const im = x.getImageData(0, 0, S, S).data, d = new Uint8Array(im.length);
  for (let i = 0; i < im.length; i += 4) { const a = im[i + 3]; if (a < 10) { d[i] = 105; d[i + 1] = 30; d[i + 2] = 0; d[i + 3] = a; } else { d[i] = im[i]; d[i + 1] = im[i + 1]; d[i + 2] = im[i + 2]; d[i + 3] = a; } }   // no black fringe in the mips
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

// trodden forest soil, one 2.4 m tile: RGB colour (stored gamma 2, x0.3 in the shader), A height.
// soil crumbs and grit, loose stones, fallen needles in ones and pairs, a few leaves and twigs. Nothing runs in a line.
function dirt(S, aniso) {
  const k = S / 1024, r = rng(808);
  const base = fbmT(S, 4, 4, 7, 401, false, .62), damp = fbmT(S, 3, 3, 5, 402), fine = fbmT(S, 128, 128, 2, 403), clod = fbmT(S, 40, 40, 3, 404, true);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const cc = mk(), ch = mk(), xc = cc.getContext('2d'), xh = ch.getContext('2d');
  const ic = xc.createImageData(S, S), ih = xh.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const sp = r(), t = base[i] * .6 + fine[i] * .2 + clod[i] * .2, d = 1 - .38 * sst(.45, .65, damp[i]);
    let R = (70 + 74 * t) * d, G = (59 + 62 * t) * d, B = (48 + 48 * t) * d;
    if (sp < .03) { R += 34; G += 31; B += 27; } else if (sp > .97) { R *= .72; G *= .72; B *= .72; }           // grit, and the holes between crumbs
    ic.data[i * 4] = R; ic.data[i * 4 + 1] = G; ic.data[i * 4 + 2] = B; ic.data[i * 4 + 3] = 255;
    const h = 60 + 70 * base[i] + 46 * clod[i] + 22 * fine[i] + (sp < .03 ? 22 : sp > .97 ? -18 : 0);
    ih.data[i * 4] = ih.data[i * 4 + 1] = ih.data[i * 4 + 2] = h; ih.data[i * 4 + 3] = 255;
  }
  xc.putImageData(ic, 0, 0); xh.putImageData(ih, 0, 0);
  const wrap = (x, y, rad, fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const X = x + ox, Y = y + oy; if (X < -rad || X > S + rad || Y < -rad || Y > S + rad) continue; fn(X, Y); } };
  const rgb = (c, f = 1) => `rgb(${c[0] * f | 0},${c[1] * f | 0},${c[2] * f | 0})`;
  // loose stones: mostly grit, a few the size of an egg
  const SC = [[104, 100, 94], [92, 86, 78], [116, 106, 92], [80, 78, 76], [108, 90, 72], [124, 118, 108]];
  for (let i = 0; i < 520; i++) {
    const x = r() * S, y = r() * S, q = r(), rad = (1.4 + q * q * q * q * 13 + (r() < .012 ? 9 : 0)) * k, el = .55 + r() * .4, an = r() * 3.14, c = SC[r() * SC.length | 0], f = .75 + r() * .45, top = 150 + r() * 90;
    wrap(x, y, rad * 1.6, (X, Y) => {
      xc.fillStyle = 'rgba(30,22,16,.55)'; xc.beginPath(); xc.ellipse(X + rad * .12, Y + rad * .15, rad * 1.18, rad * el * 1.18, an, 0, 6.2832); xc.fill();     // the earth it sits in
      xc.fillStyle = rgb(c, f); xc.beginPath(); xc.ellipse(X, Y, rad, rad * el, an, 0, 6.2832); xc.fill();
      if (rad > 3 * k) { xc.beginPath(); xc.ellipse(X + Math.cos(an + 1) * rad * .45, Y + Math.sin(an + 1) * rad * .45, rad * .7, rad * el * .8, an + .9, 0, 6.2832); xc.fill(); xc.fillStyle = 'rgba(52,40,30,.5)'; xc.beginPath(); xc.ellipse(X - Math.cos(an) * rad * .5, Y + rad * el * .5, rad * .6, rad * el * .45, an, 0, 6.2832); xc.fill(); }   // a second lobe; earth washed over one side
      if (rad > 4 * k) { xc.fillStyle = rgb(c, f * (r() < .5 ? .8 : 1.15)); xc.beginPath(); xc.ellipse(X + rad * .2, Y - rad * .1, rad * .55, rad * el * .45, an + .6, 0, 6.2832); xc.fill(); }
      const g = xh.createRadialGradient(X, Y, 0, X, Y, rad); g.addColorStop(0, `rgba(${top},${top},${top},1)`); g.addColorStop(.6, `rgba(${top},${top},${top},.85)`); g.addColorStop(1, `rgba(${top},${top},${top},0)`);
      xh.fillStyle = g; xh.beginPath(); xh.ellipse(X, Y, rad, rad * el, an, 0, 6.2832); xh.fill();
    });
  }
  // last year's leaves, curled and brown
  const LC = [[132, 96, 52], [112, 78, 44], [150, 116, 62], [92, 66, 42]];
  for (let i = 0; i < 46; i++) {
    const x = r() * S, y = r() * S, l = (9 + r() * 9) * k, w = l * (.42 + r() * .2), an = r() * 6.28, c = LC[r() * LC.length | 0], f = .8 + r() * .4;
    wrap(x, y, l * 1.5, (X, Y) => {
      xc.fillStyle = rgb(c, f); xc.beginPath(); xc.ellipse(X, Y, l, w, an, 0, 6.2832); xc.fill();
      xc.strokeStyle = rgb(c, f * .6); xc.lineWidth = Math.max(1, k); xc.beginPath(); xc.moveTo(X - Math.cos(an) * l, Y - Math.sin(an) * l); xc.lineTo(X + Math.cos(an) * l * 1.25, Y + Math.sin(an) * l * 1.25); xc.stroke();
      xh.fillStyle = 'rgba(190,190,190,.55)'; xh.beginPath(); xh.ellipse(X, Y, l, w, an, 0, 6.2832); xh.fill();
    });
  }
  // twigs
  for (let i = 0; i < 26; i++) {
    const x = r() * S, y = r() * S, an = r() * 6.28, l = (30 + r() * 80) * k, bend = (r() - .5) * .8, w = (1.6 + r() * 1.8) * k, c = [78 + r() * 30, 60 + r() * 22, 46 + r() * 14];
    wrap(x, y, l * 1.2, (X, Y) => { for (const [cx, st] of [[xc, rgb(c)], [xh, 'rgba(215,215,215,.8)']]) { cx.strokeStyle = st; cx.lineWidth = Math.max(1, w); cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(X, Y); cx.quadraticCurveTo(X + Math.cos(an + bend) * l * .5, Y + Math.sin(an + bend) * l * .5, X + Math.cos(an) * l, Y + Math.sin(an) * l); cx.stroke(); } });
  }
  // needles: every which way, singly and in pairs joined at the base
  const NC = [[128, 92, 58], [146, 120, 82], [104, 76, 50], [120, 100, 68], [88, 68, 50]];
  for (let i = 0; i < 2400; i++) {
    const x = r() * S, y = r() * S, an = r() * 6.28, l = (11 + r() * 13) * k, c = NC[r() * NC.length | 0], f = .8 + r() * .4, pair = r() < .45, a2 = an + (r() < .5 ? -1 : 1) * (.18 + r() * .3), cv = (r() - .5) * .25, al = .75 + r() * .25;
    wrap(x, y, l * 1.2, (X, Y) => { for (const [cx, st] of [[xc, `rgba(${c[0] * f | 0},${c[1] * f | 0},${c[2] * f | 0},${al})`], [xh, 'rgba(200,200,200,.5)']]) {
      cx.strokeStyle = st; cx.lineWidth = Math.max(1, 1.15 * k); cx.lineCap = 'round';
      for (const a of pair ? [an, a2] : [an]) { cx.beginPath(); cx.moveTo(X, Y); cx.quadraticCurveTo(X + Math.cos(a + cv) * l * .5, Y + Math.sin(a + cv) * l * .5, X + Math.cos(a) * l, Y + Math.sin(a) * l); cx.stroke(); } } });
  }
  const C = xc.getImageData(0, 0, S, S).data, Hh = xh.getImageData(0, 0, S, S).data, d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) { d[i * 4] = C[i * 4]; d[i * 4 + 1] = C[i * 4 + 1]; d[i * 4 + 2] = C[i * 4 + 2]; d[i * 4 + 3] = Hh[i * 4]; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}


// the end of one spruce twig, about 45 cm of it, root at v=0: needles drawn one by one, standing off the twig all round and raked forward.
// R tone, G this year's growth, B bare wood, A cover.
function needle(S, aniso) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), r = rng(77), k = S / 512;
  x.clearRect(0, 0, S, S); x.lineCap = 'round';
  const twigs = [];
  const twig = (x0, y0, ang, len, depth) => {
    const n = Math.max(5, len / (5.2 * k) | 0), bend = (r() - .5) * .3, pts = [];
    let px = x0, py = y0;
    for (let i = 0; i <= n; i++) { const a = ang + bend * i / n; pts.push([px, py, a, i / n]); px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; }
    twigs.push([pts, depth]);
    if (depth < 1) { let sd = r() < .5 ? 1 : -1; for (let i = (depth ? 8 : 5) + (r() * 5 | 0); i < n - 6; i += 12 + (r() * 7 | 0)) { const p = pts[i]; twig(p[0], p[1], p[2] + sd * (.5 + r() * .25), len * (1 - p[3]) * (.3 + r() * .15) + 30 * k, depth + 1); sd = -sd; } }
  };
  twig(S * .5, 2, Math.PI / 2, S * .9, 0);
  twigs.sort((a, b) => a[1] - b[1]);
  for (const pass of [0, 1]) for (const [pts, depth] of twigs) {
    if (pass === 0) { x.strokeStyle = 'rgb(70,0,255)'; x.lineWidth = Math.max(1.2, (3.4 - depth) * k); x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); continue; }
    for (const p of pts) for (let j = 0; j < 3; j++) {
      const young = Math.max(0, (p[3] - .72) / .28), sd = j === 2 ? (r() - .5) * .5 : (j ? 1 : -1) * (.6 + r() * .55), a = p[2] + sd, l = (j === 2 ? 12 + r() * 10 : 24 + r() * 12) * k * (1 - young * .3);
      const tone = 70 + r() * 150 | 0, g = young > 0 && r() < .5 + young ? 150 + r() * 100 | 0 : 0, cvn = (r() - .5) * .3;
      x.strokeStyle = `rgb(${tone},${g},0)`; x.lineWidth = Math.max(2, 2.9 * k);
      x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(p[0] + Math.cos(a + cvn) * l * .5, p[1] + Math.sin(a + cvn) * l * .5, p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l); x.stroke();
    }
  }
  const im = x.getImageData(0, 0, S, S).data, d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) { const a = im[i * 4 + 3]; d[i * 4] = a ? im[i * 4] : 110; d[i * 4 + 1] = im[i * 4 + 1]; d[i * 4 + 2] = im[i * 4 + 2]; d[i * 4 + 3] = Math.min(255, a * 1.7); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

export function makeTextures(S, aniso) {
  return { tRock: rock(S, aniso), tWall: wall(S, aniso), tWood: wood(S, aniso), tBark: bark(S, aniso), tBough: bough(S, aniso), tDirt: dirt(S, aniso), tNeedle: needle(S, aniso) };
}
