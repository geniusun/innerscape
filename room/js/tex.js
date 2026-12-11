// Procedural textures baked at load: albedo / normal / roughness. No external images.
import * as THREE from 'three';

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// tileable value noise: lattice Px*Py, sample in lattice units
class Lat {
  constructor(px, py, seed) { this.px = px; this.py = py; const r = rng(seed); this.a = new Float32Array(px * py); for (let i = 0; i < this.a.length; i++) this.a[i] = r(); }
  at(x, y) {
    const px = this.px, py = this.py, a = this.a; const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
    const v00 = a[y0 * px + x0], v10 = a[y0 * px + x1], v01 = a[y1 * px + x0], v11 = a[y1 * px + x1];
    return v00 + (v10 - v00) * fx + (v01 - v00) * fy + (v00 - v10 - v01 + v11) * fx * fy;
  }
}
// fbm factory: base frequency fx,fy (cycles per tile), octaves
function fbm(fx, fy, oct, seed, gain = 0.5) {
  const L = []; let norm = 0, amp = 1;
  for (let o = 0; o < oct; o++) { L.push(new Lat(fx << o, fy << o, seed + o * 17)); norm += amp; amp *= gain; }
  return (u, v) => { let s = 0, a = 1; for (let o = 0; o < oct; o++) { const l = L[o]; s += a * l.at(u * l.px, v * l.py); a *= gain; } return s / norm; };
}

function bake(N, fn, bump, aniso) {
  const H = new Float32Array(N * N), col = new Uint8Array(N * N * 4), rgh = new Uint8Array(N * N * 4), nrm = new Uint8Array(N * N * 4), o = [0, 0, 0, 0, 0, 1];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, j = i * 4; o[5] = 1; fn(x / N, y / N, o);
    H[i] = o[0]; col[j] = Math.max(0, Math.min(255, o[1] * 255)); col[j + 1] = Math.max(0, Math.min(255, o[2] * 255)); col[j + 2] = Math.max(0, Math.min(255, o[3] * 255)); col[j + 3] = 255;
    rgh[j] = 255; rgh[j + 1] = Math.max(8, Math.min(255, o[4] * 255)); rgh[j + 2] = o[5] * 255; rgh[j + 3] = 255;
  }
  const k = bump * N / 512;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const xm = (x + N - 1) % N, xp = (x + 1) % N, ym = (y + N - 1) % N, yp = (y + 1) % N;
    const dx = (H[y * N + xp] - H[y * N + xm]) * k, dy = (H[yp * N + x] - H[ym * N + x]) * k, il = 1 / Math.hypot(dx, dy, 1), j = (y * N + x) * 4;
    nrm[j] = (-dx * il * 0.5 + 0.5) * 255; nrm[j + 1] = (-dy * il * 0.5 + 0.5) * 255; nrm[j + 2] = (il * 0.5 + 0.5) * 255; nrm[j + 3] = 255;
  }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso || 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(col, true), normalMap: mk(nrm), roughnessMap: mk(rgh) };
}

// rammed earth: horizontal strata, gravel, soft lift lines. tile = 4m
function earth(N) {
  const r = rng(7), bands = []; let v = 0;
  while (v < 1) { const th = 0.018 + r() * 0.04; bands.push({ v0: v, tone: r(), hue: r(), coarse: r() }); v += th; }
  const wob = fbm(3, 1, 3, 11), grain = fbm(48, 48, 4, 23, 0.6), mid = fbm(6, 10, 4, 31), peb = fbm(90, 90, 2, 41), stain = fbm(2, 2, 4, 53);
  return bake(N, (u, vv, o) => {
    const w = (vv + (wob(u, vv) - 0.5) * 0.035 + 1) % 1; let k = 0; for (let i = bands.length - 1; i >= 0; i--) if (w >= bands[i].v0) { k = i; break; }
    const b = bands[k], pb = bands[(k + bands.length - 1) % bands.length], nx = k + 1 < bands.length ? bands[k + 1].v0 : 1, t = (w - b.v0) / (nx - b.v0), e = t * t * (3 - 2 * t) * 0.5 + 0.5, e2 = Math.min(1, t * 3);
    const bt = pb.tone + (b.tone - pb.tone) * Math.min(1, e2 * e2 * (3 - 2 * e2)), bh = pb.hue + (b.hue - pb.hue) * e2, co = pb.coarse + (b.coarse - pb.coarse) * e2;
    const g = grain(u, vv), m = mid(u, vv), p = Math.max(0, peb(u, vv) - 0.7) * 3.3 * (0.2 + co), st = stain(u, vv), lift = Math.exp(-Math.pow(((vv * 5 + 0.5) % 1) - 0.5, 2) * 9000);
    const tone = 0.76 + (bt - 0.5) * 0.13 + (m - 0.5) * 0.2 + (g - 0.5) * (0.12 + co * 0.14) - lift * 0.05 + p * 0.16 - Math.max(0, st - 0.5) * 0.4 + (st - 0.5) * 0.16 - (1 - e) * 0.0;
    o[0] = bt * 0.1 + g * (0.35 + co * 0.5) + p * 0.35 - lift * 0.45 + m * 0.3;
    o[1] = tone * (1.0 + (bh - 0.5) * 0.08); o[2] = tone * (0.93 - (bh - 0.5) * 0.02); o[3] = tone * (0.84 - (bh - 0.5) * 0.10);
    o[4] = 0.88 + g * 0.1 - p * 0.2;
  }, 2.6, 8);
}
// lime plaster: cloudy mottling + trowel sweeps. tile = 4m
function plaster(N) {
  const cloud = fbm(2, 2, 5, 61), warp = fbm(3, 3, 3, 67), sweep = fbm(3, 14, 4, 71, 0.55), grain = fbm(64, 64, 3, 73), crack = fbm(4, 4, 4, 79);
  return bake(N, (u, v, o) => {
    const wv = (warp(u, v) - 0.5) * 0.25, c = cloud(u, v), s = sweep(u + wv, v + wv * 0.6), g = grain(u, v);
    const ck = Math.exp(-Math.pow((crack(u, v) - 0.5) * 60, 2)) * (cloud(v, u) > 0.58 ? 1 : 0);
    const tone = 0.80 + (c - 0.5) * 0.22 + (s - 0.5) * 0.12 + (g - 0.5) * 0.05 - ck * 0.03;
    o[0] = s * 0.5 + g * 0.12 + c * 0.3 - ck * 0.12; o[1] = tone; o[2] = tone * 0.985; o[3] = tone * 0.96; o[4] = 0.62 + (s - 0.5) * 0.3 + g * 0.1;
  }, 1.5, 8);
}
// honed stone slabs, running bond, veins, polish wear. tile = 2.4m (slab 1.2 x 0.6)
function stone(N) {
  const r = rng(5), tones = []; for (let i = 0; i < 64; i++) tones.push(r());
  const vein = fbm(3, 3, 5, 83), warp = fbm(2, 2, 3, 89), wear = fbm(3, 3, 4, 97), fine = fbm(80, 80, 2, 101), und = fbm(5, 5, 3, 103);
  return bake(N, (u, v, o) => {
    const row = Math.floor(v * 4), uu = (u * 2 + (row % 2) * 0.5) % 2, colI = Math.floor(uu), fu = uu - colI, fv = v * 4 - row;
    const jd = Math.min(fu, 1 - fu) * 1.2, jd2 = Math.min(fv, 1 - fv) * 0.6, j = Math.min(jd, jd2), joint = Math.exp(-j * j * 90000);
    const t = tones[(row * 2 + colI) % 64], w = (warp(u, v) - 0.5) * 0.5, ve = Math.abs(vein(u + w + t, v + w * 0.7) - 0.5), vl = Math.exp(-ve * ve * 2600), f = fine(u, v), we = wear(u, v);
    const tone = 0.70 + (t - 0.5) * 0.16 + vl * 0.16 * (0.4 + t) + (f - 0.5) * 0.06 - joint * 0.45 + (we - 0.5) * 0.1;
    o[0] = und(u, v) * 0.25 - joint * 1.6 + vl * 0.02; o[1] = tone; o[2] = tone * 0.99; o[3] = tone * 0.97;
    o[4] = Math.min(1, 0.16 + we * 0.34 + (f - 0.5) * 0.06 + joint * 0.7 - vl * 0.04);
  }, 1.3, 16);
}
// wood planks along u. tile = 2.4m, 12 planks of 0.2m
function wood(N) {
  const r = rng(9), pl = []; for (let i = 0; i < 12; i++) pl.push({ off: r(), tone: r(), k: r() });
  const grain = fbm(4, 64, 4, 107, 0.6), ring = fbm(2, 10, 3, 109), fine = fbm(8, 128, 2, 113);
  return bake(N, (u, v, o) => {
    const pi = Math.floor(v * 12), p = pl[pi], fv = v * 12 - pi, uu = (u + p.off) % 1, end = Math.min((uu * 2) % 1, 1 - (uu * 2) % 1) * 1.2;
    const jd = Math.min(fv, 1 - fv) * 0.2, joint = Math.exp(-jd * jd * 60000) + Math.exp(-end * end * 160000);
    const g = grain(uu, v + p.off), rg = Math.sin((ring(uu + p.k, v) * 14 + fv * (2 + p.k * 3)) * 6.283) * 0.5 + 0.5, f = fine(uu, v);
    const tone = 0.66 + (p.tone - 0.5) * 0.2 + (g - 0.5) * 0.26 + (rg - 0.5) * 0.10 + (f - 0.5) * 0.08 - joint * 0.4;
    o[0] = g * 0.35 + rg * 0.15 + f * 0.2 - joint * 1.4; o[1] = tone; o[2] = tone * 0.9; o[3] = tone * 0.78; o[4] = 0.5 + (g - 0.5) * 0.3 + joint * 0.3;
  }, 1.4, 16);
}
// brushed brass, brushing along u. polar-mapped on the disc -> circular brushing
function brass(N) {
  const br = fbm(2, 128, 3, 127, 0.7), pat = fbm(3, 3, 5, 131), spot = fbm(24, 24, 2, 137), band = fbm(1, 12, 3, 139);
  return bake(N, (u, v, o) => {
    const b = br(u, v), p = pat(u, v), s = Math.max(0, spot(u, v) - 0.7) * 3, bd = band(u, v);
    const tone = 0.90 + (b - 0.5) * 0.10 - Math.max(0, p - 0.55) * 0.5 - s * 0.2 + (bd - 0.5) * 0.1;
    o[0] = b + bd * 0.4; o[1] = tone; o[2] = tone * (0.96 + Math.max(0, p - 0.6) * 0.1); o[3] = tone * 0.93;
    o[4] = Math.min(1, 0.20 + (b - 0.5) * 0.16 + Math.max(0, p - 0.5) * 0.9 + s * 0.4 + (bd - 0.5) * 0.12);
  }, 0.55, 8);
}
// woven cloth
function cloth(N) {
  const fz = fbm(64, 64, 2, 149), slub = fbm(2, 40, 3, 151);
  return bake(N, (u, v, o) => {
    const a = Math.sin(u * 6.283 * 48), b = Math.sin(v * 6.283 * 48), w = a * b * 0.5 + 0.5, f = fz(u, v), s = slub(u, v);
    const tone = 0.74 + (w - 0.5) * 0.18 + (f - 0.5) * 0.12 + (s - 0.5) * 0.14;
    o[0] = w + f * 0.4; o[1] = tone; o[2] = tone; o[3] = tone; o[4] = 0.92;
  }, 2.2, 4);
}

function hammer(N) {
  const a = fbm(12, 12, 2, 163, 0.35), b = fbm(36, 36, 2, 167), p = fbm(3, 3, 4, 171);
  return bake(N, (u, v, o) => { const h = a(u, v), f = b(u, v), pt = p(u, v); o[0] = h * 2.2 + f * 0.25; const tone = 0.9 - Math.max(0, pt - 0.58) * 0.45 + (f - 0.5) * 0.06; o[1] = tone; o[2] = tone * 0.97; o[3] = tone * 0.93; o[4] = 0.26 + Math.max(0, pt - 0.5) * 0.7 + (f - 0.5) * 0.12; }, 1.6, 8);
}
export function bakeAll(low) {
  const N = low ? 512 : 1024;
  return { earth: earth(N), plaster: plaster(N), stone: stone(N), wood: wood(N), brass: brass(512), cloth: cloth(256) };
}
export const BAKERS = { earth, plaster, stone, wood, brass, cloth, hammer };

// canvas text texture (inscriptions, light words, labels)
export function textTex(lines, o = {}) {
  const W = o.w || 1024, H = o.h || 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, W, H); }
  g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
  const fam = o.font || '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';
  const n = lines.length; lines.forEach((ln, i) => {
    let size = (ln.size || o.size || 64); g.font = `${ln.weight || o.weight || 600} ${size}px ${fam}`;
    const mw = W * 0.94, tw = g.measureText(ln.t).width; if (tw > mw) { size *= mw / tw; g.font = `${ln.weight || o.weight || 600} ${size}px ${fam}`; }
    const x = g.textAlign === 'center' ? W / 2 : W * 0.03, y = H * (i + 0.5) / n;
    if (o.engrave) { g.fillStyle = 'rgba(255,240,210,0.35)'; g.fillText(ln.t, x + 1.5, y + 2); g.fillStyle = 'rgba(10,6,3,0.82)'; g.fillText(ln.t, x, y); }
    else { g.fillStyle = ln.color || o.color || '#fff'; g.fillText(ln.t, x, y); }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
