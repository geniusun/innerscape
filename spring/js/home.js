// what was built and left here: the pool and its rim, her cabin, the dry-stone wall and its gates, her things, the old places
import { THREE, G, mat, groundH, rng, clamp, ss, lerp, vnoise, dyn, polyDist, POOL, CABIN, YARD, CRAG, RAMP, CAIRN, OLDTREE, MEET, BLOSSOM, STREAM, CREEK, PATH, OPENINGS, OLDWALL, GATE_S, GATE_N, wallPt, yardR, edgeR, streamLen } from './core.js';
import { wordTex, handTex } from './tex.js';
import { buildVapour } from './land.js';

const M4 = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
export const ROCKS = [];      // [x, z, r] things too big to step over
export const HOUSE = { hw: 2.35, back: -1.95, front: 1.95, porch: 3.45, deck: 0.46 };

const PROP_VS = `attribute vec3 color; attribute float aK; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying float vK;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; vK = aK; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PROP_FS = /* glsl */`
//GL
varying vec3 vW; varying vec3 vN; varying vec3 vC; varying float vK; uniform float uGlow;
void main(){ vec3 n = normalize(vN), alb = vC, emis = vec3(0.); float ao = 1., k = vK + .01;
  float n1 = texture2D(uNoise, vW.xz * .6 + vW.y * .37).g, n2 = texture2D(uNoise, vW.xz * 2.3 + vW.y * 1.7).b, cell = texture2D(uNoise, vW.xz * .9 + vW.y * .55).a;
  float g = greenAt(vW.xz);
  if (k < 1. || (k > 7. && k < 9.)) { vec3 bp = vW * 2.6; float b0 = texture2D(uNoise, bp.xz + bp.y * vec2(.37, .61)).g + texture2D(uNoise, bp.xy * 2.7 + bp.z * 1.3).b * .6;
    vec3 dpx = dFdx(vW), dpy = dFdy(vW); float bx = dFdx(b0), by = dFdy(b0); vec3 r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
    n = normalize(abs(det) * n - .035 * sign(det) * (bx * r1 + by * r2)); }
  if (k < 1. || (k > 8. && k < 9.)) {
    alb *= (.68 + .64 * n1) * (.82 + .36 * n2); alb = mix(alb, alb * .55, smoothstep(.16, 0., cell) * (k < 1. ? .6 : .0));
    float moss = smoothstep(.5, .8, n.y * .55 + n1 * .5 + g * .3 - .08) * (.3 + .7 * g) * (k < 1. ? 1. : .0);
    alb = mix(alb, mix(vec3(.09, .16, .035), vec3(.27, .37, .085), n2), moss);
    alb = mix(alb, alb * vec3(1., .96, .86) + .03, (k > 8. ? .5 : 0.) * n1);
    if (k > 8.) { alb *= .88 + .16 * texture2D(uNoise, vW.xz * 6. + vW.y * 4.).b; alb = mix(alb, vec3(.5, .5, .49), smoothstep(.6, .8, texture2D(uNoise, vW.xz * .9 + vW.y).r) * .5); ao *= .55 + .45 * smoothstep(-.02, .16, vW.y); }
  } else if (k < 2.) { float pl = fract(vW.y / .19 + .13), seam = smoothstep(0., .07, pl) * smoothstep(1., .93, pl);
    float gr = texture2D(uNoise, vec2(dot(vW.xz, vec2(.72, .69)) * .3, vW.y * 4.5)).g; alb *= (.55 + .7 * gr) * (.35 + .65 * seam) * (.8 + .3 * floor(fract(vW.y / .19 + .13 + 7.) * 0. + n1 * 3.) / 3.);
  } else if (k < 3.) { float gr = texture2D(uNoise, vec2((vW.x * .7 + vW.z * .71) * 3.2, vW.y * .35)).g; alb *= .55 + .75 * gr; }
  else if (k < 4.) { alb *= .82 + .3 * n2; }
  else if (k < 5.) { emis = vC * uGlow * (1.7 + .5 * n1) * (1. + distance(vW, cameraPosition) * .03); alb = vec3(.02); }
  else if (k < 6.) { alb *= .75 + .5 * n1; emis = vC * pow(n2, 6.) * (uBeamC * beamAt(vW) + .15) * .9; }
  else if (k < 7.) { float row = vW.y / .13, rf = fract(row), ri = floor(row); float gr = texture2D(uNoise, vec2((vW.x - vW.z) * .9 + ri * .37, ri * .21)).g;
    alb *= (.5 + .7 * gr) * (.45 + .55 * smoothstep(0., .25, rf)); float moss = smoothstep(.55, .8, n1 + g * .2) * .6; alb = mix(alb, vec3(.13, .2, .06), moss * smoothstep(.3, .9, n.y)); }
  else if (k < 8.) { float f1 = texture2D(uNoise, vec2((vW.x + vW.z) * 1.6, vW.y * .25)).g; alb *= (.5 + .9 * f1) * (.6 + .5 * smoothstep(.02, .3, cell)); alb = mix(alb, vec3(.14, .22, .05), smoothstep(.6, .85, n1 + n.y * .3) * .5 * g); }
  else if (k < 10.) { }
  else if (k < 11.) { alb = mix(alb, alb * 1.9 + .08, smoothstep(.1, -.7, n.y)); alb *= .85 + .3 * n2; }
  ao *= .5 + .5 * smoothstep(-.05, .5, vW.y - (-vW.z * .022)) ;
  vec3 col = light(alb, n, vW, mix(1., ao, step(length(vW.xz - vec2(${CRAG.x.toFixed(1)}, ${CRAG.z.toFixed(1)})), 80.) * step(abs(vW.y), 3.)), 1.) + emis;
  gl_FragColor = vec4(fog(col, vW), 1.); }`;

class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.base = new THREE.Matrix4(); this.m = new THREE.Matrix4(); this.nm = new THREE.Matrix3(); this.v = new THREE.Vector3(); }
  add(geo, mtx, col, kind = 0, jit = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, v = this.v;
    this.m.multiplyMatrices(this.base, mtx); this.nm.getNormalMatrix(this.m);
    const j = 1 + (Math.random() - 0.5) * jit;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(this.m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(this.nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(col[0] * j, col[1] * j, col[2] * j); this.k.push(kind);
    }
    return this;
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 1));
    const m = new THREE.Mesh(g, material); m.frustumCulled = false; return m;
  }
}
function stoneGeo(seed, detail = 1, rough = 0.28) {
  const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, v = new THREE.Vector3(), sph = [];
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const d = 1 + (vnoise(v.x * 1.4 + seed * 7.1, v.y * 1.4 + v.z * 1.9, seed) - 0.5) * rough * 2 + (vnoise(v.x * 3.1, v.z * 3.1 + v.y * 2.3, seed + 3) - 0.5) * rough * 0.7; v.multiplyScalar(d); v.y = Math.max(v.y, -0.55); P.setXYZ(i, v.x, v.y, v.z); sph.push(v.clone().normalize()); }
  g.computeVertexNormals(); const N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(N, i).lerp(sph[i], 0.55).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 10), CYL6 = new THREE.CylinderGeometry(1, 1, 1, 6), SPH = new THREE.SphereGeometry(1, 12, 8);
const STONE = [0, 1, 2, 3, 4].map(i => stoneGeo(i + 1, 1)), STONE2 = [0, 1, 2].map(i => stoneGeo(i + 11, 3, 0.2));
const C = { rim: [0.63, 0.59, 0.5], wall: [0.33, 0.32, 0.3], plank: [0.3, 0.215, 0.15], dark: [0.12, 0.09, 0.07], roof: [0.2, 0.16, 0.13], bark: [0.2, 0.17, 0.15], gold: [0.86, 0.68, 0.33], cloth: [0.74, 0.7, 0.62], glow: [1.0, 0.62, 0.26] };

function decal(scene, tex, w, mtx, col = [0.05, 0.04, 0.03], k = 0.8) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: Object.assign({}, G, { t: { value: tex }, c: { value: new THREE.Vector3(...col) }, k: { value: k } }),
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D t; uniform vec3 c, uSkyC, uGndC; uniform float k; varying vec2 vUv; void main(){ float a = texture2D(t, vUv).r; gl_FragColor = vec4(c * (uSkyC + uGndC), a * k); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w / tex.userData.aspect), m); mesh.applyMatrix4(mtx); mesh.renderOrder = 2; scene.add(mesh); return mesh;
}
function chaikin(P, it = 2) { for (let k = 0; k < it; k++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } Q.push(P[P.length - 1]); P = Q; } return P; }

export function buildHome(scene, cfg) {
  const kit = new Kit(), r = rng(2024), H = {}, R = () => r();
  const mossy = (x, z, s, sy = 0.7, kind = 0, col = C.wall) => kit.add(STONE[Math.floor(R() * 5)], M4(x, groundH(x, z) + s * sy * 0.3, z, R() * 6.28, s * (0.8 + R() * 0.5), s * sy, s * (0.8 + R() * 0.5)), col, kind, 0.3);

  // ---- the pool: a ring of pale dry stones, a gap where the water would go, the one stone that is not like the others
  const gapA = Math.atan2(STREAM[0][1], STREAM[0][0]);
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * 6.283 + 0.13; let da = Math.abs(a - gapA); da = Math.min(da, 6.283 - da); if (da < 0.21) continue;
    const rr = POOL.r + 0.3 + (R() - 0.5) * 0.1, s = 0.28 + R() * 0.1;
    kit.add(STONE2[i % 3], M4(Math.cos(a) * rr, 0.02 + (R() - 0.5) * 0.04, Math.sin(a) * rr, -a + 1.57 + (R() - 0.5) * 0.3, s * (1 + R() * 0.25), s * (0.42 + R() * 0.2), s * (0.7 + R() * 0.25)), C.rim, 8.5, 0.16);
  }
  for (let i = 0; i < 46; i++) { const a = R() * 6.283, rr = POOL.r - 0.25 - R() * 1.5; kit.add(STONE[i % 5], M4(Math.cos(a) * rr, groundH(Math.cos(a) * rr, Math.sin(a) * rr) + 0.02, Math.sin(a) * rr, R() * 6, 0.09 + R() * 0.1, 0.05 + R() * 0.03, 0.08 + R() * 0.08), [0.72, 0.68, 0.58], 8.5, 0.25); }
  kit.add(STONE2[1], M4(0, POOL.y - POOL.deep + 0.03, 0, 0.6, 0.3, 0.17, 0.24), C.gold, 5.5);
  H.nameA = 2.33;      // the rim stone with her words on it, on the cabin side
  // towel and cup on the rim
  { const a = 3.5, x = Math.cos(a) * (POOL.r + 0.3), z = Math.sin(a) * (POOL.r + 0.3);
    kit.add(BOX, M4(x, 0.215, z, -a, 0.3, 0.03, 0.56), C.cloth, 3.5); kit.add(BOX, M4(x - Math.cos(a) * 0.19, 0.1, z - Math.sin(a) * 0.19, -a, 0.03, 0.24, 0.54, 0, 0.12), C.cloth, 3.5); kit.add(BOX, M4(x + Math.cos(a) * 0.17, 0.13, z + Math.sin(a) * 0.17, -a, 0.03, 0.18, 0.55, 0, -0.1), [0.66, 0.62, 0.55], 3.5);
    const a2 = 3.92, cx = Math.cos(a2) * (POOL.r + 0.32), cz = Math.sin(a2) * (POOL.r + 0.32);
    kit.add(CYL, M4(cx, 0.27, cz, 0, 0.042, 0.09, 0.042), [0.82, 0.8, 0.76], 9.5); kit.add(CYL, M4(cx, 0.313, cz, 0, 0.036, 0.004, 0.036), [0.2, 0.12, 0.06], 9.5);
    H.cup = [cx, 0.33, cz]; }

  // ---- the wall round the yard: dry-laid, knee high. Openings are where the data says they are; nothing else stops you.
  const open = a => { for (const [oa, hw] of OPENINGS) { let d = Math.abs(a - oa); d = Math.min(d, 6.283 - d); if (d * YARD.r < hw) return true; } return false; };
  for (let i = 0; i < 300; i++) {
    const a = i / 300 * 6.283 - 3.1416; if (open(a)) continue;
    const old = Math.abs(a - OLDWALL.a) < 0.085, p = wallPt(a), gy = groundH(p[0], p[1]);
    if (old) { for (let c = 0; c < 4; c++) kit.add(STONE[(i + c) % 5], M4(p[0] + (R() - 0.5) * 0.05, gy + 0.08 + c * 0.17, p[1] + (R() - 0.5) * 0.05, -a + (R() - 0.5) * 0.15, 0.31, 0.1, 0.25), [0.4, 0.39, 0.36], 0, 0.2); continue; }
    kit.add(STONE[i % 5], M4(p[0] + (R() - 0.5) * 0.12, gy + 0.13, p[1] + (R() - 0.5) * 0.12, -a + (R() - 0.5) * 0.6, 0.3 + R() * 0.1, 0.2 + R() * 0.06, 0.3 + R() * 0.08), C.wall, 0, 0.35);
    const p2 = wallPt(a + 0.0105); kit.add(STONE[(i + 2) % 5], M4(p2[0] + (R() - 0.5) * 0.1, gy + 0.4 + R() * 0.05, p2[1] + (R() - 0.5) * 0.1, -a + (R() - 0.5) * 0.9, 0.24 + R() * 0.09, 0.14 + R() * 0.05, 0.22 + R() * 0.07), C.wall, 0, 0.35);
  }
  H.handAt = [OLDWALL.x, groundH(OLDWALL.x, OLDWALL.z) + 0.5, OLDWALL.z, OLDWALL.a];
  // gate posts
  const post = (a, off, h = 1.25) => { const p = wallPt(a + off / YARD.r); kit.add(CYL6, M4(p[0], groundH(p[0], p[1]) + h / 2 - 0.1, p[1], R(), 0.075, h, 0.075), C.bark, 7.5); return [p[0], groundH(p[0], p[1]), p[1]]; };
  const gs0 = post(GATE_S, -1.0), gs1 = post(GATE_S, 1.0), gn0 = post(GATE_N, -0.68, 1.5), gn1 = post(GATE_N, 0.68, 1.5);

  // ---- loose rock and fallen wood
  for (let i = 0; i < 60; i++) {
    const a = R() * 6.283, rr = 9 + R() * 60, x = Math.cos(a) * rr, z = Math.sin(a) * rr, s = 0.25 + R() * R() * 1.3;
    if (Math.hypot(x - CABIN.x, z - CABIN.z) < 6 || polyDist(PATH, x, z) < 2 || (Math.abs(x - RAMP.x) < 2.5 && z < -18 && z > -33) || Math.abs(Math.hypot(x - YARD.x, z - YARD.z) - yardR(Math.atan2(z - YARD.z, x - YARD.x))) < 1.6 + s * 1.4 || (Math.abs(x + 6) < 3 && z > 26)) continue;
    mossy(x, z, s); if (s > 0.6) ROCKS.push([x, z, s * 0.95]);
  }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + R() * 0.3, er = edgeR(Math.cos(a), Math.sin(a)) + 1 + R() * 3, x = Math.cos(a) * er, z = Math.sin(a) * er, L = 4 + R() * 5; kit.add(CYL, M4(x, groundH(x, z) + 0.25, z, R() * 3.14, 0.2 + R() * 0.12, L, 0.2 + R() * 0.1, 1.5 + (R() - 0.5) * 0.2), C.bark, 7.5, 0.3); }
  // the crag behind the pool: a seat for one, and the steps up to it
  for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12, z = lerp(RAMP.z0, RAMP.z1, t); kit.add(STONE[i % 5], M4(RAMP.x + (R() - 0.5) * 0.2, groundH(RAMP.x, z) + 0.02, z, R() * 0.4, 0.62, 0.09, 0.4), [0.42, 0.4, 0.37], 0, 0.2); }
  { const y = groundH(CRAG.x, CRAG.z - 0.6); kit.add(STONE2[0], M4(CRAG.x, y + 0.32, CRAG.z - 0.6, 0.1, 0.62, 0.2, 0.44), [0.48, 0.46, 0.42], 0); kit.add(STONE2[2], M4(CRAG.x, y + 0.7, CRAG.z - 1.12, 0.2, 0.6, 0.5, 0.2), [0.44, 0.42, 0.39], 0); H.seat = [CRAG.x, y, CRAG.z - 0.2]; }
  for (let i = 0; i < 26; i++) { const a = R() * 6.283, rr = 3 + R() * 2.6; if (Math.abs(Math.cos(a) * rr) < 1.7 && Math.sin(a) > 0) continue; const x = CRAG.x + Math.cos(a) * rr, z = CRAG.z + Math.sin(a) * rr; kit.add(STONE2[i % 3], M4(x, groundH(x, z) - 0.2, z, R() * 6, 1.1 + R() * 0.9, 1 + R() * 1.2, 1 + R() * 0.8), [0.3, 0.3, 0.3], 0, 0.3); }
  ROCKS.push([CRAG.x, CRAG.z - 1.3, 0.6]);
  // the cairn where her path ends, and the old tin with a lid
  H.cairnN = 5 + Math.min(12, cfg.cairn || 0);
  for (let i = 0; i < H.cairnN; i++) { const s = Math.max(0.09, 0.36 - i * 0.03); kit.add(STONE[i % 5], M4(CAIRN.x + (R() - 0.5) * 0.06, CAIRN.h + 0.12 + i * 0.19 - i * i * 0.004, CAIRN.z + (R() - 0.5) * 0.06, R() * 6, s, 0.11, s * 0.9), [0.46, 0.44, 0.4], 8.5, 0.25); }
  H.cairnTop = [CAIRN.x, CAIRN.h + 0.2 + H.cairnN * 0.19, CAIRN.z]; ROCKS.push([CAIRN.x, CAIRN.z, 0.45]);
  kit.add(BOX, M4(CAIRN.x + 0.75, CAIRN.h + 0.07, CAIRN.z + 0.3, 0.5, 0.3, 0.14, 0.2), [0.2, 0.26, 0.24], 9.5); H.tin = [CAIRN.x + 0.75, CAIRN.h + 0.2, CAIRN.z + 0.3];
  // the path she wore: what kind of going it is
  const pp = chaikin(PATH, 2);
  for (let i = 0; i < pp.length - 1; i++) for (let s = 0; s < 5; s++) { const x = lerp(pp[i][0], pp[i + 1][0], s / 5), z = lerp(pp[i][1], pp[i + 1][1], s / 5); dyn.splat(0, x, z, cfg.path === 'dirt' ? 1.5 : 1.15, cfg.path === 'dirt' ? 1 : 0.8); }
  for (let s = 0; s < 40; s++) { const t = s / 40; dyn.splat(0, CABIN.x * (1 - t) + Math.sin(t * 9) * 0.3, CABIN.z * (1 - t) * 1 + Math.cos(t * 7) * 0.3, 1.0, 0.75 * ss(0, 0.2, t) * ss(1, 0.86, t) + 0.1); }
  for (let s = 0; s < 14; s++) dyn.splat(0, -6 + Math.sin(s) * 0.3, 20 + s * 1.2, 1.1, 0.6);
  if (cfg.path === 'steps') { let acc = 0; for (let i = 0; i < pp.length - 1; i++) { const L = Math.hypot(pp[i + 1][0] - pp[i][0], pp[i + 1][1] - pp[i][1]); acc += L; while (acc > 0.8) { acc -= 0.8; const f = 1 - acc / L, x = lerp(pp[i][0], pp[i + 1][0], clamp(f, 0, 1)), z = lerp(pp[i][1], pp[i + 1][1], clamp(f, 0, 1)); if (i > 6) kit.add(STONE[(i * 3) % 5], M4(x + (R() - 0.5) * 0.15, groundH(x, z) + 0.03, z, Math.atan2(pp[i + 1][0] - pp[i][0], pp[i + 1][1] - pp[i][1]) + 1.57, 0.5, 0.09, 0.3), [0.45, 0.43, 0.4], 0, 0.2); } } }
  if (cfg.path === 'terrace') for (let row = 0; row < 3; row++) for (let i = 0; i < 12; i++) { const x = -27 + i * 0.5 + row * 0.6, z = 19.5 + row * 2.1 + Math.sin(i * 0.5) * 0.3; kit.add(STONE[i % 5], M4(x, groundH(x, z) + 0.12, z, R(), 0.26, 0.2, 0.22), C.wall, 0, 0.3); if (i % 2) dyn.splat(1, x, z - 1, 1.0, 0.9); }
  if (cfg.path === 'trail') for (let s = 0; s < 260; s++) { const a = s / 260 * 6.283, rr = 49 + Math.sin(a * 3) * 4; dyn.splat(0, Math.cos(a) * rr, Math.sin(a) * rr, 0.9, 0.7); }
  if (cfg.path === 'dirt') { kit.add(STONE2[0], M4(-3.3, 0.16, 1.4, 0.7, 0.5, 0.26, 0.4), [0.5, 0.48, 0.44], 9.5); ROCKS.push([-3.3, 1.4, 0.42]); }
  if (cfg.place === 'rock') { kit.add(stoneGeo(31, 3, 0.22), M4(-3.2, 1.1, -3.6, 0.4, 2.6, 2.3, 2.1), [0.36, 0.35, 0.33], 0); ROCKS.push([-3.2, -3.6, 2.3]); }

  // ---- the blossom tree by the pool, and the limb the birds sit on
  const tips = [], limb = (x, y, z, dx, dy, dz, len, rad, depth) => {
    const d = new THREE.Vector3(dx, dy, dz).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    kit.add(CYL6, new THREE.Matrix4().compose(new THREE.Vector3(x + d.x * len / 2, y + d.y * len / 2, z + d.z * len / 2), q, new THREE.Vector3(rad, len * 1.04, rad)), [0.17, 0.13, 0.12], 7.5);
    const ex = x + d.x * len, ey = y + d.y * len, ez = z + d.z * len;
    if (depth <= 0) { tips.push([ex, ey, ez]); return; }
    if (depth <= 2) tips.push([ex, ey, ez]);
    const n = depth > 3 ? 3 : 2;
    for (let k = 0; k < n; k++) limb(ex, ey, ez, d.x + (R() - 0.5) * 1.5, d.y * 0.6 + 0.35 + R() * 0.3, d.z + (R() - 0.5) * 1.5, len * (0.62 + R() * 0.2), rad * 0.64, depth - 1);
  };
  limb(BLOSSOM.x, -0.1, BLOSSOM.z, -0.12, 1, 0.1, 1.9, 0.17, 5);
  { const bx = BLOSSOM.x - 0.2, bz = BLOSSOM.z + 0.2; limb(bx, 1.7, bz, -0.86, 0.24, 0.6, 2.5, 0.075, 0); limb(bx - 2.05, 2.27, bz + 1.43, -0.8, 0.5, 0.5, 1.2, 0.04, 2); H.perch = { x0: bx, y0: 1.7, z0: bz, dx: -0.86, dy: 0.24, dz: 0.6 }; }
  H.tips = tips; ROCKS.push([BLOSSOM.x, BLOSSOM.z, 0.3]);

  // ---- the tree the lightning opened, deepest in
  { const ox = OLDTREE.x, oz = OLDTREE.z, oy = groundH(ox, oz);
    kit.add(CYL, M4(ox, oy + 1.5, oz, 0.3, 0.95, 3.6, 0.85), [0.15, 0.13, 0.12], 7.5); kit.add(CYL, M4(ox - 0.5, oy + 5.1, oz, 0, 0.5, 4.4, 0.62, 0, 0.2), [0.14, 0.12, 0.11], 7.5); kit.add(CYL, M4(ox + 0.62, oy + 4.5, oz + 0.1, 0, 0.42, 3.2, 0.55, 0, -0.27), [0.14, 0.12, 0.11], 7.5);
    kit.add(BOX, M4(ox + 0.03, oy + 4.6, oz + 0.05, 0.1, 0.3, 3.6, 0.7), [0.035, 0.03, 0.03], 9.5); kit.add(SPH, M4(ox + 0.1, oy + 0.75, oz + 0.84, 0, 0.34, 0.52, 0.16), [0.02, 0.018, 0.016], 9.5);
    H.shoots = []; for (let i = 0; i < 9; i++) { const a = R() * 6.28, lx = (R() - 0.5) * 0.5, L = 4 + R() * 3.5, tx = Math.cos(a) * 0.7, tz = Math.sin(a) * 0.7; limb(ox + lx, oy + 5.6, oz, tx * 0.2, 1, tz * 0.2, L, 0.035, 0); const t = tips.pop(); for (let k = 0; k < 7; k++) H.shoots.push([t[0] + (R() - 0.5) * 0.8, t[1] - R() * L * 0.6, t[2] + (R() - 0.5) * 0.8]); }
    H.hollow = [ox + 0.1, oy + 0.75, oz + 0.95]; ROCKS.push([ox, oz, 1.15]); }
  // a glass bottle turning in the slack water where the two streams meet
  H.bottleAt = [MEET.x - 1.2, groundH(MEET.x - 1.2, MEET.z - 0.9) + 0.42, MEET.z - 0.9];

  // ---- her cabin
  const cy = groundH(CABIN.x, CABIN.z) + 0.05; kit.base.copy(M4(CABIN.x, cy, CABIN.z, CABIN.yaw));
  const b = (x, y, z, sx, sy, sz, col, kind, rx = 0, rz = 0, ry = 0) => kit.add(BOX, M4(x, y, z, ry, sx, sy, sz, rx, rz), col, kind, 0.06);
  const F = HOUSE.deck, WH = 2.3;
  for (let i = 0; i < 26; i++) { const t = i / 26 * 6.283, x = Math.cos(t) * 2.5, z = Math.sin(t) * 2.1 + (Math.sin(t) > 0.3 ? 0.9 : 0); kit.add(STONE[i % 5], M4(x * (Math.abs(Math.cos(t)) > 0.7 ? 0.95 : 1), 0.12, clamp(z, -2.05, 3.5), R() * 6, 0.3, 0.3, 0.28), [0.36, 0.35, 0.33], 0, 0.3); }
  b(0, F - 0.06, 0.75, 4.7, 0.12, 5.4, C.plank, 2.5);                                                    // floor and porch deck
  b(0, F + WH / 2, -1.9, 4.6, WH, 0.12, C.plank, 1.5); b(-2.24, F + WH / 2, 0, 0.12, WH, 3.8, C.plank, 1.5); b(2.24, F + WH / 2, 0, 0.12, WH, 3.8, C.plank, 1.5);      // back and sides
  b(-1.72, F + WH / 2, 1.9, 1.05, WH, 0.12, C.plank, 1.5); b(0.42, F + WH / 2, 1.9, 1.45, WH, 0.12, C.plank, 1.5); b(1.97, F + WH / 2, 1.9, 0.55, WH, 0.12, C.plank, 1.5);
  b(-0.75, F + 2.14, 1.9, 0.92, 0.32, 0.12, C.plank, 1.5); b(1.42, F + 0.5, 1.9, 0.62, 1.0, 0.12, C.plank, 1.5); b(1.42, F + 2.06, 1.9, 0.62, 0.48, 0.12, C.plank, 1.5);
  for (const s of [-1, 1]) { b(0, F + WH + 0.62, s * 1.22, 5.5, 0.07, 3.0, C.roof, 6.5, s * 0.62); for (const e of [-2.24, 2.24]) for (let i = 0; i < 5; i++) b(e, F + WH + 0.1 + i * 0.26, s * (1.62 - i * 0.37), 0.12, 0.27, 0.78 - i * 0.03, C.plank, 1.5); }
  b(0, F + WH + 1.5, 0, 5.56, 0.1, 0.16, C.dark, 2.5);
  b(0, F + WH + 0.02, 2.95, 5.3, 0.06, 1.9, C.roof, 6.5, 0.2);                                             // porch roof
  for (const x of [-2.2, -0.2, 2.2]) kit.add(CYL6, M4(x, F + 1.1, 3.32, 0, 0.055, 2.25, 0.055), C.bark, 7.5);
  b(-0.75, 0.3, 3.75, 1.3, 0.16, 0.5, [0.4, 0.39, 0.36], 0); b(-0.75, 0.12, 4.2, 1.5, 0.16, 0.5, [0.4, 0.39, 0.36], 0);      // two stone steps
  // windows and the lit inside
  b(1.42, F + 1.4, 1.86, 0.62, 0.84, 0.02, C.glow, 4.5); b(1.42, F + 1.4, 1.97, 0.03, 0.84, 0.03, C.dark, 2.5); b(1.42, F + 1.4, 1.97, 0.62, 0.03, 0.03, C.dark, 2.5);
  b(0.5, F + 1.35, -1.975, 1.1, 0.9, 0.02, C.glow, 4.5); b(0.5, F + 1.35, -1.99, 0.04, 0.9, 0.04, C.dark, 2.5); b(0.5, F + 1.35, -1.99, 1.1, 0.04, 0.04, C.dark, 2.5); b(0.5, F + 1.85, -2.0, 1.3, 0.08, 0.1, C.dark, 2.5); b(0.5, F + 0.86, -2.02, 1.3, 0.06, 0.14, C.dark, 2.5);
  b(-2.31, F + 1.4, 0.3, 0.02, 0.8, 0.8, C.glow, 4.5); b(-2.33, F + 1.4, 0.3, 0.04, 0.8, 0.04, C.dark, 2.5); b(-2.33, F + 1.4, 0.3, 0.04, 0.04, 0.8, C.dark, 2.5);
  b(-0.75, F + 1.0, 1.5, 0.94, 2.0, 0.02, [0.95, 0.55, 0.2], 4.5);
  // chimney
  b(1.5, F + WH + 1.25, -0.9, 0.55, 1.7, 0.55, [0.34, 0.33, 0.31], 0); b(1.5, F + WH + 2.14, -0.9, 0.68, 0.1, 0.68, [0.3, 0.29, 0.28], 0);
  // a chair with her jacket over the back, boots by the door
  { const x = 1.05, z = 2.7; b(x, F + 0.42, z, 0.46, 0.04, 0.44, C.plank, 2.5); b(x, F + 0.78, z - 0.21, 0.46, 0.5, 0.04, C.plank, 2.5, -0.12); for (const [dx, dz] of [[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.19], [0.2, 0.19]]) b(x + dx, F + 0.21, z + dz, 0.04, 0.42, 0.04, C.dark, 2.5);
    b(x, F + 0.86, z - 0.245, 0.5, 0.42, 0.05, [0.29, 0.36, 0.33], 3.5, -0.12); b(x, F + 0.84, z - 0.17, 0.5, 0.36, 0.04, [0.26, 0.33, 0.3], 3.5, 0.1); b(x - 0.2, F + 0.6, z - 0.2, 0.1, 0.42, 0.09, [0.27, 0.34, 0.31], 3.5, 0, 0.08);
    for (const dx of [0, 0.15]) { b(-1.5 + dx, F + 0.05, 2.25, 0.1, 0.1, 0.27, [0.16, 0.12, 0.09], 3.5, 0, 0, 0.2); b(-1.5 + dx - 0.02, F + 0.14, 2.17, 0.1, 0.17, 0.11, [0.17, 0.13, 0.1], 3.5, 0, 0, 0.2); b(-1.5 + dx, F + 0.012, 2.27, 0.12, 0.03, 0.3, [0.2, 0.15, 0.1], 0, 0, 0, 0.2); } }
  b(-1.72, F + 1.55, 1.975, 0.62, 0.2, 0.03, [0.42, 0.31, 0.2], 2.5);                                     // the board her name is on
  const cabinM = kit.base.clone(); kit.base.identity();
  dyn.splat(2, CABIN.x, CABIN.z, 4.6, 0.6, 2);
  const mesh = kit.mesh(mat({ vs: PROP_VS, fs: PROP_FS, u: { uGlow: { value: 1 } } })); scene.add(mesh); H.mesh = mesh;
  ROCKS.push([CABIN.x + Math.sin(CABIN.yaw) * 0, CABIN.z, 0]);      // (the cabin itself is a rectangle; see play.js)

  // ---- things that move, each its own small mesh on the same material
  const part = (fn) => { const k2 = new Kit(); fn(k2); const m = k2.mesh(mesh.material); const grp = new THREE.Group(); grp.add(m); scene.add(grp); return grp; };
  // the flat stone in the gap
  H.slab = part(k => k.add(STONE2[2], M4(0, 0, 0, 0, 0.36, 0.3, 0.11), [0.5, 0.48, 0.43], 8.5));
  H.slabHome = [Math.cos(gapA) * (POOL.r + 0.28), 0.1, Math.sin(gapA) * (POOL.r + 0.28), -gapA + 1.57]; H.gapA = gapA;
  // the door (hers stands open), the wicker gate, the small gate at the back
  H.door = part(k => { k.add(BOX, M4(0.46, 1.0, 0, 0, 0.92, 1.98, 0.05), C.plank, 2.5); k.add(BOX, M4(0.46, 1.0, 0.03, 0, 0.8, 0.07, 0.02), C.dark, 2.5); k.add(SPH, M4(0.82, 1.0, 0.05, 0, 0.03), [0.1, 0.09, 0.08], 9.5); });
  H.door.applyMatrix4(new THREE.Matrix4().multiplyMatrices(cabinM, M4(-1.21, F, 1.9)));
  H.doorYaw = H.door.rotation.y;
  const wicker = (k, w, h) => { k.add(BOX, M4(w / 2, h - 0.08, 0, 0, w, 0.05, 0.04), C.bark, 7.5); k.add(BOX, M4(w / 2, 0.22, 0, 0, w, 0.05, 0.04), C.bark, 7.5); for (let i = 0; i <= 9; i++) k.add(CYL6, M4(0.04 + i * (w - 0.08) / 9, h / 2 + (i % 3) * 0.03, 0, 0, 0.016, h + (i % 2) * 0.1, 0.016), C.bark, 7.5); k.add(BOX, M4(w / 2, h / 2, 0.02, 0, w * 1.12, 0.04, 0.03, 0, 0.55), C.bark, 7.5); };
  H.gateS = part(k => wicker(k, 1.9, 1.0)); H.gateS.position.set(gs0[0], gs0[1], gs0[2]); H.gateSYaw = Math.atan2(-(gs1[2] - gs0[2]), gs1[0] - gs0[0]); H.gateS.rotation.y = H.gateSYaw;
  H.gateN = part(k => { for (let i = 0; i < 6; i++) k.add(BOX, M4(0.11 + i * 0.213, 0.7, 0, 0, 0.2, 1.3 + (i % 2) * 0.04, 0.035), C.plank, 2.5, 0.1); k.add(BOX, M4(0.64, 1.05, 0.03, 0, 1.26, 0.07, 0.03), C.dark, 2.5); k.add(BOX, M4(0.64, 0.35, 0.03, 0, 1.26, 0.07, 0.03), C.dark, 2.5); });
  H.gateN.position.set(gn0[0], gn0[1], gn0[2]); H.gateNYaw = Math.atan2(-(gn1[2] - gn0[2]), gn1[0] - gn0[0]); H.gateN.rotation.y = H.gateNYaw;
  // small birds, puffed up against the cold, shoulder to shoulder over the warm air
  H.birds = [];
  for (let i = 0; i < 7; i++) {
    const f = 0.55 + i * 0.26 + (i > 3 ? 0.1 : 0), p = H.perch, s = 0.9 + R() * 0.25;
    const g = part(k => { k.add(SPH, M4(0, 0.062, 0, 0, 0.055, 0.058, 0.07), [0.3, 0.25, 0.21], 10.5); k.add(SPH, M4(0, 0.118, 0.045, 0, 0.036), [0.26, 0.21, 0.18], 10.5); k.add(BOX, M4(0, 0.115, 0.086, 0, 0.012, 0.01, 0.022), [0.1, 0.08, 0.06], 9.5); k.add(BOX, M4(0, 0.05, -0.085, 0, 0.03, 0.012, 0.08, 0.35), [0.2, 0.17, 0.15], 10.5); });
    g.position.set(p.x0 + p.dx * f, p.y0 + p.dy * f + 0.07, p.z0 + p.dz * f); g.rotation.y = Math.atan2(p.dx, p.dz) + 1.57 + (R() - 0.5) * 0.7; g.scale.setScalar(s);
    H.birds.push({ g, y: g.position.y, hop: 0, yaw: g.rotation.y, seed: R() });
  }
  H.birdAt = [H.perch.x0 + H.perch.dx * 1.4, H.perch.y0 + H.perch.dy * 1.4 + 0.1, H.perch.z0 + H.perch.dz * 1.4];
  // words: her nameplate, the rim stone, the back gate. A print of a hand in the old wall.
  const name = (cfg.name ? cfg.name : '她') + '的山';
  const wt = wordTex(name, { wob: 0.05 }), wc = wordTex(name, { wob: 0.16, seed: 9, weight: 500 });
  H.plate = decal(scene, wt, 0.56, new THREE.Matrix4().multiplyMatrices(cabinM, M4(-1.72, F + 1.55, 1.995)), [0.05, 0.035, 0.025], 0.92);
  H.rimWord = decal(scene, wc, 0.58, M4(Math.cos(H.nameA) * (POOL.r + 0.3), 0.215, Math.sin(H.nameA) * (POOL.r + 0.3), -H.nameA - 1.57, 1, 1, 1, -1.5708), [0.12, 0.1, 0.085], 0.85);
  H.gateWord = decal(scene, wc, 0.62, M4(0.64, 0.74, -0.022, 3.1416), [0.04, 0.03, 0.02], 0.8); H.gateN.add(H.gateWord);
  H.cupSteam = buildVapour(scene, { n: 7, x: H.cup[0], y: H.cup[1], z: H.cup[2], spread: 0.012, height: 0.5, size0: 0.03, size1: 0.14, col: [1, 1, 1], speed: 0.35, amt: 0.5, seed: 8, beamK: 0.4 });
  H.smoke = buildVapour(scene, { n: 40, x: CABIN.x + Math.cos(CABIN.yaw) * 1.5 + Math.sin(CABIN.yaw) * -0.9, y: cy + F + WH + 2.2, z: CABIN.z - Math.sin(CABIN.yaw) * 1.5 + Math.cos(CABIN.yaw) * -0.9, spread: 0.1, height: 30, size0: 0.22, size1: 4.2, col: [0.7, 0.73, 0.78], speed: 0.045, amt: 0.4, seed: 5, beamK: 0 });
  H.cabinY = cy;
  // things that come and go: a friend's cup on the rim, one more stone on the cairn, a note in the hollow, a bottle, a second hand on the old wall
  H.addCup = i => { const a = 4.5 + i * 0.45, g = part(k => { k.add(CYL, M4(0, 0.045, 0, 0, 0.038, 0.085, 0.038), [[0.55, 0.62, 0.66], [0.7, 0.6, 0.5], [0.6, 0.66, 0.56]][i % 3], 9.5); }); g.position.set(Math.cos(a) * (POOL.r + 0.32), 0.225, Math.sin(a) * (POOL.r + 0.32)); return g; };
  H.addStone = () => { const i = H.cairnN++, s = Math.max(0.09, 0.36 - i * 0.03), g = part(k => k.add(STONE[i % 5], M4(0, 0, 0, i * 1.3, s, 0.11, s * 0.9), [0.5, 0.48, 0.44], 8.5)); g.position.set(CAIRN.x, CAIRN.h + 0.12 + i * 0.19 - i * i * 0.004, CAIRN.z); H.cairnTop[1] += 0.19; };
  H.bottle = part(k => { k.add(CYL, M4(0, 0, 0, 0, 0.05, 0.17, 0.05, 0, 1.5708), [0.42, 0.56, 0.5], 9.5); k.add(CYL, M4(0.115, 0, 0, 0, 0.02, 0.07, 0.02, 0, 1.5708), [0.42, 0.56, 0.5], 9.5); });
  H.bottle.position.set(...H.bottleAt); H.bottleY = H.bottleAt[1];
  const roll = part(k => k.add(CYL, M4(-0.01, 0.052, 0, 0, 0.022, 0.12, 0.022, 0, 1.5708), [0.93, 0.9, 0.8], 3.5)); H.bottle.add(roll);
  const note = part(k => k.add(BOX, M4(0, 0, 0, 0.5, 0.17, 0.12, 0.012, 0.5, 0.2), [0.9, 0.87, 0.77], 3.5)); note.position.set(H.hollow[0] + 0.05, H.hollow[1] - 0.12, H.hollow[2] - 0.02);
  H.paper = { hollow: note, bottle: roll }; note.visible = !!(cfg.hidden && cfg.hidden.hollow); roll.visible = !!(cfg.hidden && cfg.hidden.bottle);
  const hy = groundH(OLDWALL.x, OLDWALL.z) + 0.705, hx = Math.cos(OLDWALL.a + 1.5708), hz = Math.sin(OLDWALL.a + 1.5708);
  H.hand1 = decal(scene, handTex(1), 0.2, M4(OLDWALL.x - hx * 0.2, hy, OLDWALL.z - hz * 0.2, -OLDWALL.a + 0.2, 1, 1, 1, -1.5708), [0.1, 0.09, 0.08], 0.5);
  H.hand2 = decal(scene, handTex(2), 0.17, M4(OLDWALL.x + hx * 0.12, hy, OLDWALL.z + hz * 0.12, -OLDWALL.a - 0.15, 1, 1, 1, -1.5708), [0.2, 0.16, 0.1], 0.62); H.hand2.visible = !!cfg.hand;
  for (let i = 0; i < Math.min(3, cfg.cups || 0); i++) H.addCup(i);
  return H;
}

// ---- water: the pool, the warm thread out of it, the cold creek
export function buildWater(scene) {
  const U = { uRing: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -99, 0)) }, uCalm: { value: 0 }, uSpill: { value: 0 } };
  const pg = new THREE.CircleGeometry(POOL.r + 0.22, 48); pg.rotateX(-Math.PI / 2); pg.translate(0, POOL.y, 0);
  const pool = new THREE.Mesh(pg, mat({ transparent: true, depthWrite: false, u: U,
    vs: `varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fs: `//GL
uniform vec4 uRing[4]; uniform float uCalm; varying vec3 vW;
void main(){ vec2 p = vW.xz; float r = length(p); vec3 v = normalize(cameraPosition - vW);
  float k = 1. - uCalm * .85;
  vec2 gn = (texture2D(uNoise, p * .11 + uTime * vec2(.013, .007)).rg - .5) * .2 * k + (texture2D(uNoise, p * .37 - uTime * vec2(.02, .011)).gb - .5) * .1 * k;
  gn += normalize(p + .001) * sin(r * 16. - uTime * 2.2) * .02 * exp(-r * 2.2);
  float hl = 0.;
  for (int i = 0; i < 4; i++) { vec4 R = uRing[i]; float age = uTime - R.z; if (age < 0. || age > 6.) continue; vec2 dp = p - R.xy; float d = length(dp), fr = age * .85; float w = sin((d - fr) * 19.) * exp(-abs(d - fr) * 3.2) * exp(-age * .7) * R.w; gn += normalize(dp + .0001) * w * .7; hl += abs(w); }
  vec3 n = normalize(vec3(gn.x, 1., gn.y));
  float fr = .03 + .97 * pow(1. - max(dot(n, v), 0.), 5.);
  vec3 rd = reflect(-v, n);
  vec2 hole = rd.xz / max(rd.y, .05) * 11.;
  float sky = 1. - smoothstep(4.6, 7.4, length(hole + uBeam.xy * 11.) + (texture2D(uNoise, hole * .05).r - .5) * 3.);
  vec3 refl = mix(vec3(.035, .045, .04) + uGndC * .4, uSkyC * 2.1 + uBeamC * .32, sky * smoothstep(.0, .25, rd.y)) ;
  refl = fog(refl, vW + rd * 30.);
  float edge = smoothstep(${(POOL.r + 0.2).toFixed(2)}, ${(POOL.r - 0.25).toFixed(2)}, r);
  float a = clamp(fr * 1.3 + .12 + hl * .5 + smoothstep(1.5, 2.2, r) * .1, 0., 1.) * edge;
  vec3 col = refl + uBeamC * pow(max(dot(rd, normalize(vec3(uBeam.x, 1., uBeam.y))), 0.), 180.) * 5. * beamAt(vW);
  col = mix(vec3(.16, .34, .31) * (uSkyC + uBeamC * beamAt(vW) * .4), col, clamp(fr * 1.4 + .2, 0., 1.));
  gl_FragColor = vec4(col, a * (1. - clamp(uVeil * 60., 0., 1.))); }` }));
  pool.renderOrder = 3; pool.frustumCulled = false; scene.add(pool);
  // ribbons
  const ribbon = (P, w0, w1, lift, tOf) => {
    const Q = chaikin(P, 3), pos = [], uv = [], idx = []; let L = 0;
    for (let i = 0; i < Q.length; i++) {
      const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      if (i) L += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]);
      const f = i / (Q.length - 1), w = lerp(w0, w1, tOf ? ss(0.3, 0.9, f) : 0), y = groundH(Q[i][0], Q[i][1]) + lift + (tOf && f > 0.2 ? 0.14 : 0);
      for (const s of [-1, 0, 1]) { pos.push(Q[i][0] + nx * w * s, y + (s ? 0.02 + Math.max(0, groundH(Q[i][0] + nx * w * s, Q[i][1] + nz * w * s) - y) : 0), Q[i][1] + nz * w * s); uv.push(L, s, f); }
      if (i) { const k = i * 3; idx.push(k - 3, k, k - 2, k - 2, k, k + 1, k - 2, k + 1, k - 1, k - 1, k + 1, k + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(uv, 3)); g.setIndex(idx); return g;
  };
  const flowMat = (warm) => mat({ transparent: true, depthWrite: false, u: { uWarm: { value: warm }, uFish: { value: new THREE.Vector2(MEET.x, MEET.z) } },
    vs: `attribute vec3 aU; varying vec3 vU; varying vec3 vW; void main(){ vU = aU; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fs: `//GL
uniform float uWarm; uniform vec2 uFish; varying vec3 vU; varying vec3 vW;
void main(){ float across = abs(vU.y), full = uWarm > .5 ? smoothstep(vU.z - .01, vU.z + .01, uFlow) * step(.002, uFlow) : 1.;
  float wid = uWarm > .5 ? mix(.3 * step(vU.z, .435), 1., full) : 1.;
  float a = smoothstep(wid, wid * .45, across); if (a < .01) discard;
  vec2 q = vec2(vU.x * .5 - uTime * (uWarm > .5 ? .55 : .8), vU.y * .7);
  float f1 = texture2D(uNoise, q * vec2(.25, .5)).r, f2 = texture2D(uNoise, q * vec2(.6, 1.3) + .37).g;
  float gl = smoothstep(.56, .82, f1 * .6 + f2 * .4);
  vec3 v = normalize(cameraPosition - vW); float fr = .05 + .95 * pow(1. - max(v.y, 0.), 4.);
  vec3 deep = uWarm > .5 ? vec3(.3, .37, .32) : vec3(.07, .11, .13);
  vec3 col = mix(deep * (uSkyC + uGndC), uSkyC * 1.7, clamp(fr + gl * .5, 0., 1.)) + (uSkyC + uSunC) * gl * .35;
  if (uWarm < .5) { for (int i = 0; i < 5; i++) { float fi = float(i); vec2 c = uFish + vec2(-1.3 - fi * .32 + sin(uTime * .5 + fi * 2.) * .3, -.75 - mod(fi, 2.) * .3 + cos(uTime * .4 + fi) * .15); vec2 d = vW.xz - c; float ang = .65 + sin(uTime * 2.5 + fi) * .12; d = vec2(d.x * cos(ang) - d.y * sin(ang), d.x * sin(ang) + d.y * cos(ang)); col = mix(col, vec3(.02, .03, .03), smoothstep(1., .5, length(d * vec2(5., 16.))) * .75); } }
  gl_FragColor = vec4(fog(col, vW), a * mix(.6, .88, fr) * (1. - clamp(uVeil * 60., 0., 1.))); }` });
  const stream = new THREE.Mesh(ribbon(STREAM, 0.5, 3.4, 0.05, true), flowMat(1)); stream.renderOrder = 3; stream.frustumCulled = false; scene.add(stream);
  const creek = new THREE.Mesh(ribbon(CREEK.concat([[25, 46], [26, 52]]), 1.7, 1.7, 0.2, false), flowMat(0)); creek.renderOrder = 2; creek.frustumCulled = false; scene.add(creek);
  // steam along the freed water, all the way down
  const Q = chaikin(STREAM, 2), n = 110, along = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, k = Math.min(Q.length - 2, Math.floor(f * (Q.length - 1))), u = f * (Q.length - 1) - k, x = lerp(Q[k][0], Q[k + 1][0], u), z = lerp(Q[k][1], Q[k + 1][1], u); along[i * 4] = x; along[i * 4 + 1] = groundH(x, z) + 0.2; along[i * 4 + 2] = z; along[i * 4 + 3] = f; }
  const steam = buildVapour(scene, { n, along, x: 0, y: 0, z: 0, spread: 1.2, height: 13, size0: 0.5, size1: 5.5, col: [1, 1, 1], speed: 0.07, amt: 0.5, seed: 12, beamK: 0 });
  let ri = 0;
  return { pool, stream, creek, steam, U, ring(x, z, t, amp = 1) { U.uRing.value[ri++ % 4].set(x, z, t, amp); } };
}
