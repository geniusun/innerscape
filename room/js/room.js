// The room: one hall 9 x 22 x 13 m. Geometry, materials, variants. Everything visible here is what collides.
import * as THREE from 'three';
import { rng, textTex } from './tex.js';
import { U, SHAFT } from './fx.js';

const F6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], Q4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
class Batch {
  constructor() { this.p = []; this.n = []; this.u = []; }
  box(w, h, d, x, y, z, o = {}) {
    const ry = o.ry || 0, c = Math.cos(ry), s = Math.sin(ry), t = 1 / (o.tile || 1), hs = [w / 2, h / 2, d / 2], px = o.px === undefined ? x : o.px, pz = o.pz === undefined ? z : o.pz;
    for (const n of F6) {
      const ax = n[0] ? 0 : n[1] ? 1 : 2, ua = (ax + 1) % 3, va = (ax + 2) % 3, sg = n[ax];
      for (const i of (sg > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2])) {
        const l = [0, 0, 0]; l[ax] = sg * hs[ax]; l[ua] = Q4[i][0] * hs[ua]; l[va] = Q4[i][1] * hs[va];
        const ox = l[0] + x - px, oz = l[2] + z - pz; // rotate about pivot (px,pz)
        this.p.push(ox * c + oz * s + px, l[1] + y, -ox * s + oz * c + pz); this.n.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c);
        const lx = l[0] + x, ly = l[1] + y, lz = l[2] + z; let a, b; if (ax === 0) { a = lz; b = ly; } else if (ax === 1) { a = lx; b = lz; } else { a = lx; b = ly; }
        if (o.sw) this.u.push(b * t, a * t); else this.u.push(a * t, b * t);
      }
    }
    return this;
  }
  cyl(r0, r1, h, x, y, z, seg = 14, tile = 1, caps = true) { // r0 bottom, r1 top, y = bottom
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1), sl = (r0 - r1) / h;
      const P = [[c0 * r0, 0, s0 * r0], [c1 * r0, 0, s1 * r0], [c1 * r1, h, s1 * r1], [c0 * r1, h, s0 * r1]], N = [[c0, sl, s0], [c1, sl, s1], [c1, sl, s1], [c0, sl, s0]], UV = [[a0, 0], [a1, 0], [a1, h], [a0, h]];
      for (const k of [0, 2, 1, 0, 3, 2]) { this.p.push(P[k][0] + x, P[k][1] + y, P[k][2] + z); this.n.push(N[k][0], N[k][1], N[k][2]); this.u.push(UV[k][0] * Math.max(r0, r1) / tile, UV[k][1] / tile); }
      if (caps) for (const [yy, r, ny] of [[h, r1, 1], [0, r0, -1]]) { if (r < 1e-4) continue; const tri = ny > 0 ? [[0, 0], [c1 * r, s1 * r], [c0 * r, s0 * r]] : [[0, 0], [c0 * r, s0 * r], [c1 * r, s1 * r]]; for (const q of tri) { this.p.push(q[0] + x, yy + y, q[1] + z); this.n.push(0, ny, 0); this.u.push(q[0] / tile, q[1] / tile); } }
    }
    return this;
  }
  mesh(mat, cast = true, recv = true) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = recv; return m;
  }
}
const std = (T, o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ map: T && T.map, normalMap: T && T.normalMap, roughnessMap: T && T.roughnessMap, roughness: 1, metalness: 0 }, o)); return m; };
const plain = (c, r = 0.6, me = 0, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: me }, o));

export const WIN_Z = [-9.9, -7.1, -4.3, -1.5, 1.3, 4.1, 6.9];
export const DISC = new THREE.Vector3(0, 5.3, -10.7), DISC_R = 2.3, WIN0 = new THREE.Vector3(-4.75, 6.2, -9.9);
export const VARIANTS = [ // a: where she'd most like to be
  { wall: 'plaster', wc: [0.86, 0.83, 0.77], floor: 'stone', fc: [0.5, 0.52, 0.52], wood: [0.62, 0.48, 0.34], water: 1, refl: 1.25, env: 0.25 },   // sea
  { wall: 'earth', wc: [0.80, 0.585, 0.40], floor: 'stone', fc: [0.26, 0.24, 0.225], wood: [0.34, 0.21, 0.125], water: 0, refl: 0.9, env: 0.21 },   // mountain
  { wall: 'plaster', wc: [0.17, 0.17, 0.185], floor: 'stone', fc: [0.05, 0.05, 0.056], wood: [0.15, 0.10, 0.07], water: 0, refl: 1.3, env: 0.25, band: 1 }, // city, high up
  { wall: 'plaster', wc: [0.60, 0.47, 0.38], floor: 'wood', fc: [0.46, 0.30, 0.18], wood: [0.36, 0.23, 0.14], water: 0, refl: 0.45, env: 0.23, books: 1 }, // room full of books
];
export const ACCENTS = [[0.20, 0.33, 0.46], [0.82, 0.78, 0.68], [0.80, 0.42, 0.07], [0.55, 0.10, 0.05], [0.05, 0.22, 0.16]];

export function buildRoom(scene, T, fx, low) {
  const R = { group: new THREE.Group(), lamps: [], shutters: [], spots: [], colliders: [] }; scene.add(R.group); const G = R.group;
  const M = R.mat = {
    wall: std(T.earth, { envMapIntensity: 0.55 }), floor: std(T.stone, { roughness: 1 }), wood: std(T.wood, { envMapIntensity: 0.5 }), beam: std(T.wood, { envMapIntensity: 0.3 }),
    brass: std(T.brass, { metalness: 1, color: new THREE.Color(1.0, 0.72, 0.36), envMapIntensity: 1.5 }), cloth: std(T.cloth, { envMapIntensity: 0.5 }), linen: std(T.cloth, { color: new THREE.Color(0.78, 0.74, 0.66), envMapIntensity: 0.5 }),
    dark: plain(0x0a0a0b, 0.9), pot: std(T.earth, { color: new THREE.Color(0.62, 0.36, 0.24), envMapIntensity: 0.4 }), sky: new THREE.MeshBasicMaterial({ color: 0xffffff }), paper: plain(0xe8e2d2, 0.85),
  };
  fx.patchFloor(M.floor); M.wall.shadowSide = M.beam.shadowSide = M.dark.shadowSide = THREE.DoubleSide;
  // ---- shell -------------------------------------------------------------
  const w = new Batch(), TW = 4; // wall tile 4m
  w.box(0.8, 13.6, 23.6, 4.9, 6.8, 0, { tile: TW });                      // right wall
  w.box(10.6, 13.6, 0.8, 0, 6.8, -11.4, { tile: TW });                    // far wall
  w.box(4.15, 13.6, 0.8, -3.175, 6.8, 11.4, { tile: TW }).box(4.15, 13.6, 0.8, 3.175, 6.8, 11.4, { tile: TW }).box(2.2, 10.2, 0.8, 0, 8.5, 11.4, { tile: TW }); // door wall, opening 2.2 x 3.4
  w.box(0.5, 1.2, 23.6, -4.75, 0.6, 0, { tile: TW }).box(0.5, 2.4, 23.6, -4.75, 12.4, 0, { tile: TW });   // left wall below / above the slits
  for (let i = 0; i <= 7; i++) { const z0 = i === 0 ? -11.8 : WIN_Z[i - 1] + 0.35, z1 = i === 7 ? 11.8 : WIN_Z[i] - 0.35; w.box(0.5, 10, z1 - z0, -4.75, 6.2, (z0 + z1) / 2, { tile: TW }); }
  w.box(10.6, 0.6, 23.6, 0, 13.3, 0, { tile: TW });                       // roof
  G.add(w.mesh(M.wall));
  const dk = new Batch(); dk.box(3.4, 5, 0.2, 0, 2.5, 13.9).box(3.4, 0.2, 2.4, 0, 4.4, 12.8).box(0.2, 5, 2.4, -1.6, 2.5, 12.8).box(0.2, 5, 2.4, 1.6, 2.5, 12.8).box(3.4, 0.1, 2.4, 0, -0.05, 12.9); G.add(dk.mesh(M.dark));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 22).rotateX(-Math.PI / 2), M.floor); fl.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? 22 : 9) / 2.4; }); fl.receiveShadow = true; G.add(fl); R.floor = fx.floor = fl;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(26, 14).rotateY(Math.PI / 2), M.sky); sky.position.set(-6.4, 7, 0); G.add(sky);
  const bm = new Batch(); for (let k = 0; k < 8; k++) bm.box(9, 0.55, 0.32, 0, 12.72, -9.8 + k * 2.8, { tile: 2.4 }); G.add(bm.mesh(M.beam));
  // shutters: one tall leaf per slit, hinged on the far jamb
  for (let i = 0; i < 7; i++) { const g = new THREE.Group(); g.position.set(-4.86, 6.2, WIN_Z[i] - 0.35); const s = new Batch().box(0.05, 10, 0.7, 0, 0, 0.35, { tile: 2.4, sw: 1 }).mesh(M.beam); g.add(s); G.add(g); R.shutters.push(g); }
  const band = new Batch(); band.box(0.02, 0.05, 22, 4.49, 5.2, 0).box(9, 0.05, 0.02, 0, 5.2, -10.99).box(0.02, 0.05, 22, -4.49, 5.2, 0); R.band = band.mesh(M.brass, false); G.add(R.band);
  // ---- long table, chairs, lamps -----------------------------------------
  const wd = new Batch(); wd.box(1.1, 0.07, 11, 0, 0.745, -2.8, { tile: 1.3, sw: 1 }); for (let k = 0; k < 5; k++) for (const sx of [-0.42, 0.42]) wd.box(0.07, 0.71, 0.07, sx, 0.355, -8.0 + k * 2.6, { tile: 2.4 });
  const cush = new Batch(), brs = new Batch();
  const chair = (x, z, ry, tall) => { const c = Math.cos(ry), s = Math.sin(ry), P = (ox, oz) => [x + ox * c + oz * s, z - ox * s + oz * c], bh = tall ? 1.25 : 0.46;
    let q = P(0, 0); wd.box(0.46, 0.045, 0.46, q[0], 0.45, q[1], { ry, tile: 1.2 }); cush.box(0.42, 0.045, 0.42, q[0], 0.495, q[1], { ry, tile: 0.5 });
    q = P(0, -0.22); wd.box(0.46, bh, 0.035, q[0], 0.5 + bh / 2, q[1], { ry, tile: 1.2 });
    for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) { q = P(a, b); wd.box(0.035, 0.45, 0.035, q[0], 0.225, q[1], { ry }); } };
  const cr = rng(3); R.seats = [];
  for (let i = 0; i < 12; i++) { const side = i % 2 ? 1 : -1, z = -7.3 + Math.floor(i / 2) * 1.8, x = side * (0.86 + cr() * 0.1); chair(x, z, side * Math.PI / 2 * -1 + (cr() - 0.5) * 0.25, false); R.seats.push([side * 0.36, z + (cr() - 0.5) * 0.2]); }
  chair(0, -9.15, 0, true); brs.box(0.2, 0.05, 0.008, 0, 1.63, -9.345);
  R.colliders.push([-0.6, 0.6, -8.35, 2.75], [-1.25, 1.25, -7.65, 2.05], [-0.3, 0.3, -9.45, -8.85]);
  // pendant lamps
  const LZ = [-7.4, -5.1, -2.8, -0.5, 1.8], cord = new Batch(); const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  R.glowT = glowT;
  const LY = [2.0, 2.55, 2.15, 2.8, 2.3]; LZ.forEach((z, i) => { const ly = LY[i] - 2.12; brs.cyl(0.19, 0.03, 0.2, 0, 2.12 + ly, z, 18, 0.5, false); cord.cyl(0.007, 0.007, 10.3 - ly, 0, 2.3 + ly, z, 5);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); bulb.position.set(0, 2.13 + ly, z); G.add(bulb);
    const pl = new THREE.PointLight(0xffa860, 0, 9, 2); pl.position.set(0, 2.02 + ly, z); G.add(pl);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xff9a50, transparent: true })); gl.position.set(0, 2.1 + ly, z); gl.scale.setScalar(1.3); G.add(gl); fx.hide.push(gl);
    R.lamps.push({ bulb, pl, gl, on: true, z }); });
  // reading lamp by the daybed (6th practical)
  cord.cyl(0.012, 0.012, 1.5, 3.0, 0, 5.5, 6); brs.cyl(0.14, 0.14, 0.02, 3.0, 0, 5.5, 14, 0.5).cyl(0.13, 0.05, 0.16, 3.0, 1.5, 5.5, 14, 0.5, false);
  { const pl = new THREE.PointLight(0xffa860, 0, 7, 2); pl.position.set(3.0, 1.42, 5.5); G.add(pl); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); bulb.position.set(3.0, 1.5, 5.5); G.add(bulb); R.readLamp = { pl, bulb }; }
  // rug under the far half of the table; daybed
  R.rug = new Batch().box(3.6, 0.02, 6.2, 0, 0.011, -5.6, { tile: 0.6 }).mesh(M.cloth, false); G.add(R.rug);
  wd.box(1.1, 0.26, 2.3, 3.85, 0.13, 3.6, { tile: 2.4, sw: 1 }); const ln = new Batch().box(1.04, 0.2, 2.24, 3.85, 0.36, 3.6, { tile: 0.6 }); G.add(ln.mesh(M.linen));
  cush.box(0.5, 0.42, 0.16, 3.9, 0.67, 2.62, { tile: 0.5, ry: 0.12 }).box(0.44, 0.38, 0.14, 3.86, 0.65, 2.82, { tile: 0.5, ry: -0.1 }).box(0.9, 0.07, 0.6, 3.82, 0.5, 4.3, { tile: 0.5, ry: 0.05 });
  R.colliders.push([3.25, 4.5, 2.4, 4.8], [2.82, 3.18, 5.32, 5.68]);
  // ---- shelves + books ----------------------------------------------------
  const SY = [0.35, 1.45, 2.55, 3.65, 4.75, 5.85], books = []; const br = rng(21);
  const lw = new Batch(); const shelf = (side, ys, z0, z1, B) => { const x = side * 4.3; for (let z = z0; z <= z1 + 0.01; z += 2.06) B.box(0.4, ys[ys.length - 1] + 0.05, 0.04, x, (ys[ys.length - 1] + 0.05) / 2, z, { tile: 2.4, sw: 1 });
    ys.forEach((y, yi) => { B.box(0.4, 0.035, z1 - z0, x, y, (z0 + z1) / 2, { tile: 2.4 }); if (yi === ys.length - 1) return; let z = z0 + 0.05; const top = ys[yi + 1] - y;
      while (z < z1 - 0.1) { const r = br(); if (r < 0.07) { z += 0.15 + br() * 0.5; continue; } if (Math.abs(((z - z0) % 2.06) - 2.06) < 0.09 || (z - z0) % 2.06 < 0.03) { z += 0.06; continue; }
        const bw = 0.025 + br() * 0.045, bh = Math.min(top - 0.08, 0.2 + br() * 0.14), bd = 0.15 + br() * 0.08; books.push([x + side * (0.2 - bd / 2 - 0.02) * 1, y + 0.018 + bh / 2, z + bw / 2, bd, bh, bw, br() < 0.08 ? 0.12 * (br() - 0.5) : 0, br(), br()]); z += bw + 0.002; } }); };
  shelf(1, SY, -9.4, 0.9, wd); R.colliders.push([4.05, 4.5, -9.5, 1.0]);
  const nR = books.length; shelf(-1, [0.3, 0.75, 1.2], -8.4, 0.9, lw); R.nBooksR = nR;
  const bk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), plain(0xffffff, 0.75, 0, { envMapIntensity: 0.5 }), books.length); bk.castShadow = bk.receiveShadow = true; R.books = bk; R.bookData = books; G.add(bk);
  { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(); books.forEach((b, i) => { e.set(b[6], 0, 0); q.setFromEuler(e); m4.compose(v.set(b[0], b[1], b[2]), q, s.set(b[3], b[4], b[5])); bk.setMatrixAt(i, m4); }); }
  // left shelves (books variant only) are a separate batch so they can hide
  R.leftShelf = lw.mesh(M.wood); G.add(R.leftShelf);
  // ladder
  for (const dz of [-0.22, 0.22]) wd.box(0.05, 5.2, 0.04, 3.55, 2.55, -3.1 + dz, { tile: 2.4, sw: 1 }); for (let k = 0; k < 13; k++) wd.box(0.03, 0.03, 0.44, 3.55, 0.4 + k * 0.38, -3.1);
  // her book: pulled out a little, brass spine
  R.herBook = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.27, 0.045), M.brass); R.herBook.position.set(4.14, 3.65 + 0.155, -2.2); R.herBook.castShadow = true; G.add(R.herBook);
  // ---- disc ---------------------------------------------------------------
  { const RS = 26, SG = 96, RR = DISC_R, p = [], uv = [], idx = []; for (let r = 0; r <= RS; r++) for (let s = 0; s <= SG; s++) { const rr = r / RS * RR, a = s / SG * 6.2832; p.push(Math.cos(a) * rr, Math.sin(a) * rr, 0.10 * (1 - (r / RS) ** 2)); uv.push(Math.cos(a) * rr / 1.3, Math.sin(a) * rr / 1.3); }
    for (let r = 0; r < RS; r++) for (let s = 0; s < SG; s++) { const a = r * (SG + 1) + s, b = a + SG + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    R.discMat = std(T.hammer, { metalness: 0.68, roughness: 0.72, color: new THREE.Color(1.0, 0.62, 0.2), envMapIntensity: 1.5, side: THREE.DoubleSide }); R.discMat.normalScale.setScalar(1.35); R.disc = new THREE.Mesh(g, R.discMat); R.disc.position.copy(DISC); R.disc.castShadow = R.disc.receiveShadow = true; G.add(R.disc);
    brs.cyl(0.014, 0.014, 5.6, -1.4, DISC.y + 1.8, DISC.z, 6).cyl(0.014, 0.014, 5.6, 1.4, DISC.y + 1.8, DISC.z, 6); }
  // floor line with 24 marks
  brs.box(0.025, 0.004, 13.8, 2.05, 0.002, -1.1); for (let k = 0; k < 24; k++) brs.box(0.22, 0.004, 0.02, 2.05, 0.002, -7.7 + k * 0.6);
  R.tick = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.006, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff })); G.add(R.tick);
  // threshold stone, door leaf, pot
  const st = new Batch().box(2.2, 0.05, 0.9, 0, 0.025, 11.35, { tile: 1.1 }); R.threshold = st.mesh(std(T.stone, { color: new THREE.Color(0.5, 0.47, 0.42), envMapIntensity: 0.3 })); G.add(R.threshold);
  wd.box(1.08, 3.36, 0.06, -0.54, 1.68, 10.98, { tile: 2.4, sw: 1, ry: 1.45, px: -1.08, pz: 10.98 }).box(1.08, 3.36, 0.06, 0.54, 1.68, 10.98, { tile: 2.4, sw: 1, ry: -1.45, px: 1.08, pz: 10.98 }); R.colliders.push([-1.2, -0.9, 10.35, 11], [0.9, 1.2, 10.35, 11]);
  const pt = new Batch().cyl(0.42, 0.6, 0.72, -2.7, 0, 1.0, 22, 1.5).cyl(0.56, 0.56, 0.02, -2.7, 0.66, 1.0, 22, 1.5); G.add(pt.mesh(M.pot)); R.colliders.push([-3.3, -2.1, 0.4, 1.6]);
  G.add(wd.mesh(M.wood)); G.add(cush.mesh(M.cloth)); G.add(brs.mesh(M.brass)); G.add(cord.mesh(M.dark, false));
  // ---- lights -------------------------------------------------------------
  const sun = R.sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; const sm = low ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm); const sc = sun.shadow.camera; sc.left = -19; sc.right = 19; sc.top = 19; sc.bottom = -19; sc.near = 2; sc.far = 60; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2; sun.shadow.autoUpdate = false; G.add(sun); G.add(sun.target); fx.sun = sun;
  R.hemi = new THREE.HemisphereLight(0x8090b0, 0x30261c, 0.3); G.add(R.hemi);
  R.bounce = new THREE.PointLight(0xffb070, 0, 14, 1.6); R.bounce.position.set(0.3, 2.6, -9.3); G.add(R.bounce);
  R.bounce2 = new THREE.PointLight(0xffb070, 0, 22, 1.4); R.bounce2.position.set(2.6, 1.0, -1.5); G.add(R.bounce2);
  // ---- dust in the light --------------------------------------------------
  { const n = low ? 1400 : 2600, p = new Float32Array(n * 3), s = new Float32Array(n), r = rng(77); for (let i = 0; i < n; i++) { p[i * 3] = -4.4 + r() * 8.8; p[i * 3 + 1] = r() * 12.5; p[i * 3 + 2] = -10.9 + r() * 21.8; s[i] = r(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uSunDir: U.uSunDir, uOpen: U.uOpen, uTime: U.uTime, uSunCol: U.uSunCol, uSnow: U.uSnow, uPx: { value: 1 }, uDustN: { value: 1 } },
      vertexShader: `attribute float aS; uniform float uTime,uPx,uSnow,uDustN; varying float vA; ${SHAFT}
        void main(){ vec3 p=position; float t=uTime; p.x+=sin(t*0.11+aS*40.)*0.5+sin(t*0.05+aS*13.)*0.4; p.z+=cos(t*0.09+aS*27.)*0.5; p.y=mod(p.y-t*(0.012+aS*0.02+uSnow*(0.35+aS*0.3))+sin(t*0.07+aS*90.)*0.3,12.5);
          float s=shaft(p); vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float tw=0.55+0.45*sin(t*(1.+aS*3.)+aS*100.);
          vA=s*tw*smoothstep(0.3,1.2,-mv.z)*(0.25+aS*0.5)*step(aS,uDustN); gl_PointSize=uPx*(0.9+aS*1.1+uSnow*2.2)*clamp(6./-mv.z,0.3,4.); if(s<0.01) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `uniform vec3 uSunCol; uniform float uSnow; varying float vA; void main(){ vec2 q=gl_PointCoord-0.5; float d=smoothstep(0.5,0.1,length(q)); gl_FragColor=vec4(mix(uSunCol,vec3(1.),uSnow*0.6)*d*vA*(1.1+uSnow),1.); }` });
    R.dust = new THREE.Points(g, m); R.dust.frustumCulled = false; G.add(R.dust); fx.hide.push(R.dust); }
  // ---- dynamic holders ----------------------------------------------------
  for (const k of ['thing', 'tree', 'cups', 'texts']) { R[k] = new THREE.Group(); G.add(R[k]); }
  R.T = T; return R;
}

// ---------- variant / accent ------------------------------------------------
export function applyVariant(R, fx, a) {
  const V = VARIANTS[a], M = R.mat, T = R.T; R.variant = V;
  for (const k of ['map', 'normalMap', 'roughnessMap']) { M.wall[k] = T[V.wall][k]; M.floor[k] = T[V.floor][k]; }
  M.wall.color.setRGB(...V.wc); M.floor.color.setRGB(...V.fc); M.wood.color.setRGB(...V.wood); M.beam.color.setRGB(V.wood[0] * 0.7, V.wood[1] * 0.7, V.wood[2] * 0.7);
  M.wall.normalScale.setScalar(V.wall === 'earth' ? 1.2 : 0.8); M.wall.needsUpdate = M.floor.needsUpdate = true;
  fx.floorU.uWater.value = V.water; R.rug.visible = !V.water; R.reflBase = V.refl; R.band.visible = !!V.band; R.leftShelf.visible = !!V.books; R.books.count = V.books ? R.bookData.length : R.nBooksR; R.envK = V.env;
}
const BOOKC = [[0.72, 0.66, 0.54], [0.26, 0.3, 0.36], [0.8, 0.76, 0.66], [0.5, 0.24, 0.16], [0.62, 0.6, 0.56], [0.2, 0.32, 0.4], [0.66, 0.52, 0.3]];
export function applyAccent(R, e) {
  const A = ACCENTS[e], c = new THREE.Color(); R.accent = A; R.mat.cloth.color.setRGB(...A);
  R.bookData.forEach((b, i) => { if (b[7] < 0.22) c.setRGB(A[0] * (0.6 + b[8] * 0.7), A[1] * (0.6 + b[8] * 0.7), A[2] * (0.6 + b[8] * 0.7)); else { const k = BOOKC[Math.floor(b[8] * 7) % 7]; c.setRGB(k[0], k[1], k[2]); } R.books.setColorAt(i, c); }); R.books.instanceColor.needsUpdate = true;
}

// ---------- the thing she carries (b) ---------------------------------------
export const THING_POS = [[0.12, 0.782, 1.75, 0.5], [0.1, 0.782, -8.3, 2.6], [3.82, 0.54, 3.5, 1.2], [-0.2, 0.782, -3.4, -0.4]];
export function setThing(R, b, pos, label) {
  const g = R.thing; g.clear(); const add = (geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const blk = plain(0x0b0b0c, 0.45, 0, { envMapIntensity: 0.8 }), acc = plain(new THREE.Color(...R.accent), 0.7), crm = plain(0xe9e1cf, 0.8), mtl = plain(0xb8b8b8, 0.3, 1), cer = plain(0xf0ece4, 0.25, 0, { envMapIntensity: 0.9 });
  if (b === 0) { // headphones
    add(new THREE.TorusGeometry(0.085, 0.011, 8, 28, Math.PI), blk, 0, 0.1, 0); add(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 20), blk, -0.085, 0.07, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 20), blk, 0.085, 0.07, 0, 0, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.036, 0.036, 0.008, 20), acc, -0.107, 0.07, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.036, 0.036, 0.008, 20), acc, 0.107, 0.07, 0, 0, 0, Math.PI / 2);
  } else if (b === 1) { // a book
    add(new THREE.BoxGeometry(0.16, 0.034, 0.23), acc, 0, 0.017, 0); add(new THREE.BoxGeometry(0.15, 0.026, 0.222), crm, 0.008, 0.017, 0); add(new THREE.BoxGeometry(0.012, 0.002, 0.3), R.mat.brass, 0.03, 0.035, 0.03);
  } else if (b === 2) { // camera
    add(new THREE.BoxGeometry(0.14, 0.082, 0.05), blk, 0, 0.041, 0); add(new THREE.BoxGeometry(0.142, 0.018, 0.052), mtl, 0, 0.088, 0); add(new THREE.CylinderGeometry(0.034, 0.036, 0.06, 24), blk, 0.012, 0.042, 0.05, Math.PI / 2); add(new THREE.CylinderGeometry(0.026, 0.026, 0.004, 24), plain(0x101828, 0.05, 0.6, { envMapIntensity: 2 }), 0.012, 0.042, 0.081, Math.PI / 2); add(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 12), mtl, -0.045, 0.102, 0);
  } else if (b === 3) { // notebook + pen
    add(new THREE.BoxGeometry(0.15, 0.016, 0.21), blk, 0, 0.008, 0); add(new THREE.BoxGeometry(0.012, 0.017, 0.212), acc, 0.045, 0.008, 0); add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 8), R.mat.brass, 0.12, 0.005, 0.01, Math.PI / 2, 0, 0.3);
  } else if (b === 4) { // cup
    add(new THREE.CylinderGeometry(0.075, 0.07, 0.008, 28), cer, 0, 0.004, 0); add(new THREE.CylinderGeometry(0.042, 0.034, 0.075, 28, 1, true), cer, 0, 0.045, 0).material.side = THREE.DoubleSide; add(new THREE.CylinderGeometry(0.039, 0.039, 0.002, 24), plain(0x1a0d06, 0.1, 0, { envMapIntensity: 1.5 }), 0, 0.07, 0); add(new THREE.TorusGeometry(0.022, 0.005, 6, 14, Math.PI), cer, 0.045, 0.045, 0, 0, 0, -Math.PI / 2);
  } else { // something she named: a wrapped parcel with a tag
    add(new THREE.BoxGeometry(0.2, 0.09, 0.14), plain(0x9a7a52, 0.9), 0, 0.045, 0); add(new THREE.BoxGeometry(0.204, 0.094, 0.012), acc, 0, 0.045, 0); add(new THREE.BoxGeometry(0.012, 0.094, 0.144), acc, 0, 0.045, 0);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.05), new THREE.MeshStandardMaterial({ map: textTex([{ t: label || '' }], { w: 512, h: 160, size: 96, bg: '#e9e1cf', color: '#1a1208' }), roughness: 0.9 })); t.position.set(0.05, 0.004, 0.13); t.rotation.set(-Math.PI / 2, 0, 0.2); g.add(t);
  }
  const P = THING_POS[pos % 4]; g.position.set(P[0], P[1], P[2]); g.rotation.y = P[3]; g.scale.setScalar(1.5); R.thingPos = g.position;
}

// ---------- text on walls / floor --------------------------------------------
export function setTexts(R, o) { // o: {wins:[...], name, praise, firstDay, home, note, owner, dark, sunCol}
  const g = R.texts; g.traverse(m => { if (m.material && m.material.map) { m.material.map.dispose(); m.material.dispose(); } }); g.clear();
  const plane = (w, h, tex, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat || new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); g.add(m); return m; };
  const ink = o.dark ? { color: '#d2a55a' } : { engrave: true };
  const wins = (o.wins || []).slice(-7); if (wins.length) { const m = plane(1.5, wins.length * 0.2, textTex(wins.map(t => ({ t })), Object.assign({ w: 1024, h: wins.length * 136, size: 74, align: 'left' }, ink))); m.rotation.y = -Math.PI / 2; m.position.set(4.493, 1.62 + (wins.length - 1) * 0.1 - (wins.length - 1) * 0.1, 1.72); m.position.y = 1.0 + wins.length * 0.1; }
  if (o.name) { const m = plane(0.19, 0.045, textTex([{ t: o.name }], { w: 512, h: 120, size: 84, color: '#1c1206' })); m.position.set(0, 1.63, -9.34); m.material.polygonOffsetFactor = -4;
    const s = plane(0.5, 0.14, textTex([{ t: o.name }], Object.assign({ w: 512, h: 144, size: 96, weight: 500 }, ink))); s.rotation.y = -Math.PI / 2; s.position.set(4.493, 0.82, 2.2); }
  if (o.praise) { const tx = textTex([{ t: o.praise }], { w: 1024, h: 320, size: 230, weight: 900 }), geo = new THREE.PlaneGeometry(2.3, 0.72); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) * 0.55); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tx, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(-2.9, 0.006, -3.4); g.add(m); R.praiseMesh = m; }
  { const m = plane(1.7, 0.18, null, new THREE.MeshBasicMaterial({ map: textTex([{ t: o.firstDay || '' }], { w: 1024, h: 110, size: 64, weight: 600 }), transparent: true, color: new THREE.Color(0.5, 0.34, 0.14), depthWrite: false })); m.rotation.y = Math.PI; m.position.set(0, 3.72, 10.99); }
  if (o.owner && o.home) { const m = plane(0.6, 0.09, textTex([{ t: o.home }], { w: 512, h: 80, size: 46, weight: 500, engrave: true })); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI; m.position.set(0.55, 0.052, 11.05); }
  if (o.note) { const m = plane(0.2, 0.14, null, new THREE.MeshStandardMaterial({ map: textTex([{ t: o.note.slice(0, 10) }, { t: o.note.slice(10, 20) }], { w: 512, h: 360, size: 46, bg: '#ece6d6', color: '#241a10', weight: 500 }), roughness: 0.9 })); m.rotation.set(-Math.PI / 2, 0, -0.25); m.position.set(-0.22, 0.783, 0.75); m.castShadow = true; }
}

// ---------- friends' cups -----------------------------------------------------
const CUPC = [0xe9e4da, 0x2b2f36, 0x9c4a2c, 0x4a6658, 0xcfb58a, 0x6a7d96, 0x8a8f7a, 0x3b2a22];
export function setCups(R, n) { const g = R.cups; g.clear(); for (let i = 0; i < Math.min(n, 12); i++) { const s = R.seats[(i * 5 + 3) % 12], m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.085, 18), plain(CUPC[i % 8], 0.3, 0, { envMapIntensity: 0.9 })); m.position.set(s[0], 0.823, s[1]); m.castShadow = true; g.add(m); } }

// ---------- the tree: grows with the days she has come ------------------------
export function setTree(R, growth, season, bloom) {
  const g = R.tree; g.traverse(m => { if (m.geometry) m.geometry.dispose(); }); g.clear();
  const gk = Math.min(1, growth / 24), depth = 3 + Math.min(3, Math.floor(growth / 5)), b = new Batch(), tips = []; const V = THREE.Vector3;
  const seg = (p0, dir, len, r, d, seed) => { const r1 = r * 0.7, p1 = p0.clone().addScaledVector(dir, len), q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), dir), n0 = b.p.length; b.cyl(r, r1, len, 0, 0, 0, 6, 0.6, false);
    for (let i = n0; i < b.p.length; i += 3) { const v = new V(b.p[i], b.p[i + 1], b.p[i + 2]).applyQuaternion(q).add(p0), nn = new V(b.n[i], b.n[i + 1], b.n[i + 2]).applyQuaternion(q); b.p[i] = v.x; b.p[i + 1] = v.y; b.p[i + 2] = v.z; b.n[i] = nn.x; b.n[i + 1] = nn.y; b.n[i + 2] = nn.z; }
    if (d >= depth) { tips.push([p1, dir]); return; } const rr = rng(seed), kids = d === 0 ? 3 : 2 + (rr() < 0.4 ? 1 : 0); if (d >= depth - 2) tips.push([p1, dir]);
    for (let k = 0; k < kids; k++) { const a = rr() * 6.283, sp = 0.35 + rr() * 0.45, nd = dir.clone().add(new V(Math.cos(a) * sp, 0.15 + rr() * 0.2, Math.sin(a) * sp)).normalize(); seg(p1, nd, len * (0.68 + rr() * 0.16), r1, d + 1, seed * 7 + k + 1); } };
  seg(new V(-2.7, 0.66, 1.0), new V(0.06, 1, -0.04).normalize(), 1.0 + gk * 0.9, 0.04 + gk * 0.05, 0, 5);
  g.add(b.mesh(R.barkMat || (R.barkMat = plain(0x2a211a, 0.9))));
  const lr = rng(growth * 3 + 1), dens = [0.9, 1.0, 0.75, 0.6][season] * (bloom ? 1 : 1), per = Math.round((5 + gk * 5) * dens), n = tips.length * per;
  if (!R.leafGeo) { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.06, 0.05, 0, 0.17); s.quadraticCurveTo(-0.06, 0.05, 0, 0); R.leafGeo = new THREE.ShapeGeometry(s, 5); R.leafMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, envMapIntensity: 0.4 }); R.petalMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, emissive: 0x332222 }); }
  const L = new THREE.InstancedMesh(R.leafGeo, R.leafMat, Math.max(1, n)), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), s3 = new V(), pos = new V(); L.castShadow = L.receiveShadow = true; let i = 0;
  const LC = [[0.34, 0.5, 0.14], [0.12, 0.27, 0.08], [0.72, 0.38, 0.06], [0.10, 0.2, 0.11]][season];
  const P = bloom || season === 0 ? new THREE.InstancedMesh(R.leafGeo, R.petalMat, tips.length * (bloom ? 7 : 3)) : null; let j = 0;
  for (const [tp, td] of tips) { for (let k = 0; k < per; k++) { pos.copy(tp).addScaledVector(td, -lr() * 0.5).add(s3.set(lr() - 0.5, lr() - 0.5, lr() - 0.5).multiplyScalar(0.3)); e.set(lr() * 2 - 1, lr() * 6.28, lr() * 2 - 1); q.setFromEuler(e); const sc = 0.7 + lr() * 0.9; m4.compose(pos, q, s3.set(sc, sc, sc)); L.setMatrixAt(i, m4); const v = 0.7 + lr() * 0.6, au = season === 2 && lr() < 0.4; c.setRGB(LC[0] * v * (au ? 1.25 : 1), LC[1] * v * (au ? 0.6 : 1), LC[2] * v); L.setColorAt(i++, c); }
    if (P) for (let k = 0; k < (bloom ? 7 : 3); k++) { pos.copy(tp).add(s3.set(lr() - 0.5, lr() - 0.5, lr() - 0.5).multiplyScalar(0.36)); e.set(lr() * 6, lr() * 6, lr() * 6); q.setFromEuler(e); m4.compose(pos, q, s3.set(0.45, 0.4, 0.45)); P.setMatrixAt(j, m4); c.setRGB(1, 0.86 + lr() * 0.1, 0.84 + lr() * 0.12); P.setColorAt(j++, c); } }
  L.count = i; g.add(L); if (P) { P.count = j; P.castShadow = true; g.add(P); } R.treeTop = 0.66 + (0.75 + gk) * 2.2;
}
