// the mountain: ground, sky, far ridges, the bare forest (cards), the column of light, steam and smoke
import { THREE, G, mat, groundH, gully, rng, clamp, ss, vnoise, fbm, POOL, DYN, CABIN, YARD, CRAG, CAIRN, edgeR } from './core.js';
import { treeAtlas } from './tex.js';

const TERRAIN_FS = /* glsl */`
//GL
varying vec3 vW; varying vec3 vN; varying float vGu; uniform float uInner;
void main(){
  vec2 p = vW.xz;
  if (uInner < .5 && max(abs(p.x), abs(p.y)) < ${(DYN.size / 2 - 0.6).toFixed(1)}) discard;
  vec3 n = normalize(vN);
  float dcam = distance(vW, cameraPosition), near = 1. - smoothstep(10., 38., dcam);
  float n1 = texture2D(uNoise, p * .02).r, n2 = texture2D(uNoise, p * .13).g, n3 = texture2D(uNoise, p * .9).b;
  vec2 q = vec2(p.x * .8 - p.y * .6, p.x * .6 + p.y * .8);
  vec4 lf = texture2D(uNoise, q * .8);
  lf.r = texture2D(uNoise, p * .19 + .13).r; lf.g = texture2D(uNoise, q * .31 + .7).g;
  float b0 = texture2D(uNoise, q * .33).b;
  vec2 gr = vec2(texture2D(uNoise, q * .33 + vec2(.0025, 0.)).b - b0, texture2D(uNoise, q * .33 + vec2(0., .0025)).b - b0) * .8;
  n = normalize(n + vec3(gr.x, 0., gr.y) * 2.2 * near);
  vec3 alb = mix(vec3(.105, .075, .055), vec3(.24, .175, .115), n2 * .55 + n3 * .45);
  alb *= mix(1., (.84 + .22 * smoothstep(0., .3, lf.a)) * (.72 + .56 * b0), near) * (.8 + .4 * lf.r);
  alb = mix(alb, alb * vec3(1.25, 1.05, .8), near * smoothstep(.55, .8, lf.g) * .6);
  alb = mix(alb, vec3(.17, .15, .14), .4 * n1);
  float farK = smoothstep(110., 520., dcam), fz = texture2D(uNoise, p * .021).g, fz2 = texture2D(uNoise, p * .006).r;
  vec3 fuzz = mix(vec3(.055, .044, .04), vec3(.17, .13, .1), fz * .6 + fz2 * .6);
  alb = mix(alb, fuzz, farK * .8);
  float slope = 1. - n.y;
  float rock = smoothstep(.3, .46, slope + (n1 - .5) * .2 - farK * .16);
  vec3 rk = mix(vec3(.15, .15, .16), vec3(.37, .355, .34), texture2D(uNoise, vec2(p.x * .04 + vW.y * .03, vW.y * .3 + p.y * .05)).r);
  rk *= .7 + .6 * texture2D(uNoise, p * .31 + vW.y * .2).g; rk = mix(rk, vec3(.2, .195, .19), farK);
  alb = mix(alb, rk, rock);
  float gu = vGu * vGu;
  alb *= 1. - .45 * gu * farK;
  float sn = smoothstep(.8, .98, gu + (n2 - .5) * .5 + (fz2 - .5) * .5 + (vW.y - 190.) * .0012 - slope * .2) * (1. - uWake * .7) * smoothstep(80., 170., length(p));
  alb = mix(alb, vec3(.36, .39, .44), sn * .5);
  vec4 dy = dynAt(p);
  float g = greenAt(p) * (1. - rock * .75);
  vec3 moss = mix(vec3(.05, .105, .02), vec3(.2, .3, .055), n2 * .6 + n3 * .4);
  moss = mix(moss, vec3(.3, .4, .09), smoothstep(.45, .8, lf.r) * .5 * near);
  moss = mix(moss, vec3(.2, .31, .065) * (.45 + .9 * fz), farK * .8);
  float patchy = smoothstep(.2, .55, g * (.55 + .9 * n1) + (n2 - .5) * .35 * near);
  alb = mix(alb, moss, patchy * (.82 + .18 * n3));
  float wear = dy.r * (.75 + .5 * n3);
  alb = mix(alb, vec3(.21, .16, .115) * (.8 + .4 * n3), clamp(wear, 0., 1.) * .8);
  float wet = max(dy.a, awakeAt(p).b * max(.22, smoothstep(awakeAt(p).r - .01, awakeAt(p).r + .01, uFlow) * step(.002, uFlow))) ;
  alb *= 1. - .45 * wet * (1. - smoothstep(60., 200., dcam));
  float r = length(p);
  float pool = 1. - smoothstep(${(POOL.r + 0.05).toFixed(2)}, ${(POOL.r + 0.45).toFixed(2)}, r);
  if (pool > 0.) {
    vec4 pb = texture2D(uNoise, p * 1.05);
    vec3 peb = mix(vec3(.5, .46, .38), vec3(.78, .74, .64), pb.g) * (.72 + .4 * smoothstep(.02, .22, pb.a));
    vec2 cu = p * .22 + (texture2D(uNoise, p * .1 + uTime * .02).rg - .5) * .1;
    float ca = (1. - texture2D(uNoise, cu + uTime * vec2(.011, .006)).a) * (1. - texture2D(uNoise, cu * 1.4 - uTime * vec2(.008, .012) + .3).a);
    peb *= 1. + ca * ca * 2.2 * (.4 + beamAt(vW));
    alb = mix(alb, peb * vec3(.82, .97, .95), pool);
  }
  vec3 col = light(alb, n, vW, dy.b, 1. - .5 * farK);
  gl_FragColor = vec4(fog(col, vW), 1.);
}`;
const TERRAIN_VS = `attribute float aG; varying vec3 vW; varying vec3 vN; varying float vGu; void main(){ vW = position; vN = normal; vGu = aG; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;

function gridGeo(nx, fx, skirt) {
  const n1 = nx + 1, pos = new Float32Array(n1 * n1 * 3), nor = new Float32Array(n1 * n1 * 3), ag = new Float32Array(n1 * n1), idx = new Uint32Array(nx * nx * 6);
  for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) {
    const x = fx(i / nx * 2 - 1), z = fx(j / nx * 2 - 1), k = (j * n1 + i) * 3, e = Math.max(0.3, Math.hypot(x, z) * 0.012);
    const edge = skirt && (i === 0 || j === 0 || i === nx || j === nx);
    pos[k] = x; pos[k + 1] = groundH(x, z) - (edge ? skirt : 0); pos[k + 2] = z;
    const hx = groundH(x + e, z) - groundH(x - e, z), hz = groundH(x, z + e) - groundH(x, z - e), l = Math.hypot(hx, 2 * e, hz);
    nor[k] = -hx / l; nor[k + 1] = 2 * e / l; nor[k + 2] = -hz / l; ag[j * n1 + i] = skirt ? 0 : gully(x, z) * ss(70, 420, Math.hypot(x, z));
  }
  let o = 0;
  for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) { const a = j * n1 + i, b = a + 1, c = a + n1, d = c + 1; idx[o++] = a; idx[o++] = c; idx[o++] = b; idx[o++] = b; idx[o++] = c; idx[o++] = d; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aG', new THREE.BufferAttribute(ag, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6000);
  return g;
}
export function buildTerrain(scene, low) {
  const far = new THREE.Mesh(gridGeo(low ? 150 : 176, u => 1900 * (0.1 * u + 0.9 * u * u * u), 0), mat({ vs: TERRAIN_VS, fs: TERRAIN_FS, u: { uInner: { value: 0 } } }));
  const nearN = low ? 240 : 300;
  const near = new THREE.Mesh(gridGeo(nearN, u => u * DYN.size / 2, 1.5), mat({ vs: TERRAIN_VS, fs: TERRAIN_FS, u: { uInner: { value: 1 } } }));
  far.frustumCulled = near.frustumCulled = false; scene.add(far, near);
  return { far, near };
}

export function buildSky(scene) {
  const m = mat({
    side: THREE.BackSide, depthWrite: false, depthTest: false, u: { uNight: { value: 0 } },
    vs: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = gl_Position.w * .9999; }`,
    fs: `//GL
varying vec3 vD; uniform float uNight;
void main(){ vec3 d = normalize(vD); float up = clamp(d.y, 0., 1.);
  vec3 col = mix(uFogC, uSkyC * 1.5, pow(up, .7) * .8);
  vec2 uv = d.xz / (d.y + .35) * .16 + uTime * vec2(.0009, .0003);
  float c = texture2D(uNoise, uv).r * .6 + texture2D(uNoise, uv * 2.7 + .4).g * .4;
  col *= .82 + .36 * c;
  float mu = max(dot(d, uSun), 0.);
  col += uSunC * (pow(mu, 4.) * .35 + pow(mu, 24.) * .9) * (.5 + c);
  if (uNight > .01) { vec3 q = floor(d * 190.); float h = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); col += vec3(.8, .88, 1.) * step(.9965, h) * uNight * smoothstep(.1, .5, d.y) * (1. - c) * 1.6; }
  col = mix(col, uFogC, clamp(uVeil * 220., 0., 1.) * (1. - up * .3));
  col = mix(col, uFogC, exp(-up * 9.));
  gl_FragColor = vec4(col, 1.); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 14), m); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  return sky;
}

// layer upon layer of ridge behind the mountain and across the valley
export function buildRidges(scene) {
  const pos = [], idx = [], L = [[-1500, 380, 1], [-2300, 520, 2], [-3300, 700, 3], [-4600, 900, 4], [1900, 300, 5], [2900, 520, 6]];
  for (const [z, top, s] of L) {
    const base = pos.length / 3, N = 90, W = 5200 + Math.abs(z);
    for (let i = 0; i <= N; i++) {
      const x = (i / N - 0.5) * 2 * W, h = top * (0.45 + 0.75 * fbm(x * 0.00045 + s * 3.1, s * 1.7, 4, s)) + 60 * vnoise(x * 0.004, s, 3);
      const zz = z + (vnoise(x * 0.0006, s * 5, 8) - 0.5) * 500;
      pos.push(x, h, zz, x, -500, zz + (z < 0 ? 400 : -400));
    }
    for (let i = 0; i < N; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = mat({ side: THREE.DoubleSide, vs: `varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fs: `//GL
varying vec3 vW; void main(){ float n = texture2D(uNoise, vW.xy * vec2(.0004, .003)).g; vec3 col = mix(vec3(.07, .065, .07), vec3(.13, .115, .11), n) * (uSkyC + uSunC * .3) * 1.4; gl_FragColor = vec4(fog(col, vW), 1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); return mesh;
}

// ---- trees as cards. list: Float32Array of [x, y, z, height, rot, variant, seed] * n
const TREE_VS = /* glsl */`
//GL
attribute vec3 iPos; attribute vec4 iDat; uniform float uBill;
varying vec2 vUv; varying float vG, vSeed, vSh; varying vec3 vW;
void main(){
  vSh = uBill > .5 ? iDat.y : .5;
  float h = iDat.x, ang = iDat.y + position.z * 1.0472;
  vec2 dir = vec2(cos(ang), sin(ang));
  if (uBill > .5) { vec2 tc = normalize(cameraPosition.xz - iPos.xz); dir = vec2(-tc.y, tc.x); }
  vec3 wp = iPos + vec3(dir.x * position.x * h * .5, position.y * h, dir.y * position.x * h * .5);
  wp.xz += vec2(sin(uTime * .7 + iDat.w * 40.), cos(uTime * .53 + iDat.w * 27.)) * position.y * position.y * h * .006 * uWind;
  vUv = vec2((position.x + .5 + floor(iDat.z)) * .25, position.y); vSeed = iDat.w; vW = wp;
  vG = greenAt(iPos.xz + (fract(iDat.w * 7.3) - .5) * 5.);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`;
const TREE_FS = /* glsl */`
//GL
uniform sampler2D uAtlas; uniform float uCut, uBill;
varying vec2 vUv; varying float vG, vSeed, vSh; varying vec3 vW;
void main(){
  if (vUv.y < uCut) discard;
  vec4 t = texture2D(uAtlas, vUv);
  float g = smoothstep(.25, .75, vG + (fract(vSeed * 3.7) - .5) * .3);
  float lfn = texture2D(uNoise, vUv * vec2(28., 14.) + vSeed).g;
  float tips = t.g * mix(.34, 1.5, g) * mix(1., smoothstep(.3, .62, lfn) * 1.5, (1. - uBill) * g), a = clamp(t.r * 1.5 + tips, 0., 1.);
  float dcam = distance(vW, cameraPosition);
  float fa = smoothstep(150., 600., dcam), crown = 1. - smoothstep(.55, 1., length((vec2(fract(vUv.x * 4.), vUv.y) - vec2(.5, .68)) / vec2(.44, .34)));
  a = mix(a, mix(mix(min(1., a * 1.25), crown * .96, g), min(1., a * 1.25), uBill), fa);
  if (uBill < .5) { if (a < ign(gl_FragCoord.xy) * .9 + .05 && t.r < .5) discard; a = 1.; } else if (a < .02) discard;
  float hy = smoothstep(.2, 1., vUv.y);
  vec3 bark = mix(vec3(.05, .043, .04), vec3(.115, .1, .09), fract(vSeed * 5.1)) * (.75 + .5 * hy);
  vec3 bud = mix(vec3(.2, .15, .12), vec3(.25, .2, .12), fract(vSeed * 9.));
  vec3 leaf = uLeafC * (.7 + .7 * fract(vSeed * 11.3)) * (.8 + .5 * hy);
  if (fract(vSeed * 17.7) > .8) leaf = mix(leaf, vec3(.9, .86, .84), .82);
  vec3 tipC = mix(bud, leaf, g);
  float k = clamp(tips / max(a, .01), 0., 1.) * step(t.r, .55);
  vec3 alb = mix(bark, tipC, k);
  float fark = smoothstep(90., 300., dcam);
  float stre = texture2D(uNoise, vec2(vUv.x * 9. + vSeed * 7., vUv.y * .35)).g;
  vec3 haze = mix(vec3(.055, .045, .042), vec3(.22, .17, .135), clamp(vSh * 1.1 - .12 + hy * .4 + (fract(vSeed * 5.1) - .5) * .5 + (stre - .5) * .7, 0., 1.));
  alb = mix(alb, mix(haze, tipC, g), fark * (1. - k * g));
  vec3 n = normalize(vec3(0., .55, 0.) + normalize(cameraPosition - vW));
  vec3 col = light(alb, n, vW, .65 + .35 * hy, .7);
  col += tipC * uSunC * g * k * .35 * pow(max(dot(normalize(vW - cameraPosition), uSun), 0.), 2.);
  gl_FragColor = vec4(fog(col, vW), a);
}`;
let ATLAS = null;
export function treeCards(scene, list, n, o = {}) {
  ATLAS = ATLAS || treeAtlas();
  const cards = o.cards || 1, p = [], uv = [], ix = [];
  for (let c = 0; c < cards; c++) { p.push(-0.5, 0, c, 0.5, 0, c, -0.5, 1, c, 0.5, 1, c); const b = c * 4; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const ib = new THREE.InstancedInterleavedBuffer(list, 7);
  g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('iDat', new THREE.InterleavedBufferAttribute(ib, 4, 3));
  g.instanceCount = n;
  const m = mat({ vs: TREE_VS, fs: TREE_FS, side: THREE.DoubleSide, transparent: cards === 1, depthWrite: cards !== 1, u: { uAtlas: { value: ATLAS }, uCut: { value: o.cut || 0 }, uBill: { value: cards === 1 ? 1 : 0 } } });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, setDensity(k) { g.instanceCount = Math.round(n * k); } };
}
// is this spot clear of the things people built or that the place needs open?
export function openSpot(x, z) {
  const r = Math.hypot(x, z);
  return r < 7.2 || Math.hypot(x - CABIN.x, z - CABIN.z) < 7.5 || Math.hypot(x - CRAG.x, z - CRAG.z) < 6.5 || Math.hypot(x - CAIRN.x, z - CAIRN.z) < 5;
}
export function buildForest(scene, low) {
  const r = rng(909), N = low ? 15000 : 21000, list = new Float32Array(N * 7);
  let n = 0, tries = 0;
  while (n < N && tries++ < N * 30) {
    const wide = r() < 0.3, x = wide ? (r() - 0.5) * 2100 : (r() - 0.5) * 680 + 20, z = wide ? -1300 + r() * 2350 : -1080 + r() * 1520, rr = Math.hypot(x, z);
    if (rr < DYN.size / 2 - 14 || (z > 0 && rr < 125 && Math.abs(x - z * 0.12) < 24 + z * 0.12)) continue;
    if (Math.hypot(x - 150, z - 940) < 125) continue;
    const h = groundH(x, z), e = 4, sl = Math.hypot(groundH(x + e, z) - h, groundH(x, z + e) - h) / e;
    if (sl > 0.95 || r() < sl * 0.5) continue;
    if (vnoise(x * 0.012, z * 0.012, 77) < 0.22) continue;
    const k = n * 7; list[k] = x; list[k + 1] = h - 0.4; list[k + 2] = z; list[k + 3] = 12 + r() * 9; { const nx = groundH(x - e, z) - groundH(x + e, z), nz = groundH(x, z - e) - groundH(x, z + e), nl = Math.hypot(nx, 2 * e, nz); list[k + 4] = clamp(0.5 + 1.3 * (nx * -0.62 + 2 * e * 0.5 + nz * -0.6) / nl - 0.6, 0, 1) * (1 - ss(520, 700, z)); } list[k + 5] = Math.floor(r() * 4); list[k + 6] = r(); n++;
  }
  // shuffle so that thinning for slower phones thins evenly
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); for (let c = 0; c < 7; c++) { const t = list[i * 7 + c]; list[i * 7 + c] = list[j * 7 + c]; list[j * 7 + c] = t; } }
  return treeCards(scene, list, n, { cards: 1 });
}

// ---- the column of light
export function buildBeam(scene) {
  const H = 760, g = new THREE.CylinderGeometry(1, 1, 1, 28, 14, true); g.translate(0, 0.5, 0);
  const m = mat({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, u: { uH: { value: H } },
    vs: `//GL
uniform float uH; varying vec3 vW; varying vec3 vN; varying float vY;
void main(){ float y = position.y * position.y * uH; float R = (uBeam.z + y * .02) * 1.2; vec3 wp = vec3(position.x * R + uBeam.x * y, y - .3, position.z * R + uBeam.y * y);
  vW = wp; vN = normalize(vec3(position.x, -.02, position.z)); vY = y; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`,
    fs: `//GL
uniform float uH; varying vec3 vW; varying vec3 vN; varying float vY;
void main(){ vec3 v = normalize(cameraPosition - vW); float c = abs(dot(normalize(vN), v));
  float core = pow(c, 3.4);
  float ang = atan(vN.z, vN.x);
  float st = texture2D(uNoise, vec2(ang * .9, vY * .004 - uTime * .004)).r * .6 + texture2D(uNoise, vec2(ang * 2.3 + .4, vY * .012)).g * .4;
  float dcam = distance(vW, cameraPosition);
  float a = core * (.45 + .9 * st) * smoothstep(700., 160., vY) * smoothstep(0., 3., vY) ;
  a *= mix(.045, .2, smoothstep(40., 700., dcam)) * smoothstep(1.5, 9., dcam) * uBeam.w;
  gl_FragColor = vec4(uBeamC * a * (1. - clamp(uVeil * 60., 0., .96)), 1.); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; scene.add(mesh); return mesh;
}

// ---- soft rising stuff: steam off the pool (tall enough to be seen across the valley), smoke from the chimney, steam along the freed water
export function buildVapour(scene, o) {
  const n = o.n, seeds = new Float32Array(n * 4), r = rng(o.seed || 3);
  for (let i = 0; i < n; i++) { seeds[i * 4] = r(); seeds[i * 4 + 1] = r(); seeds[i * 4 + 2] = r(); seeds[i * 4 + 3] = r(); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute('iS', new THREE.InstancedBufferAttribute(seeds, 4)); g.instanceCount = n;
  if (o.along) g.setAttribute('iP', new THREE.InstancedBufferAttribute(o.along, 4));
  const U = { uOrg: { value: new THREE.Vector3(o.x, o.y, o.z) }, uShape: { value: new THREE.Vector4(o.spread, o.height, o.size0, o.size1) }, uCol: { value: new THREE.Vector3(...o.col) }, uAmt: { value: o.amt == null ? 1 : o.amt }, uSpeed: { value: o.speed || 0.05 }, uPart: { value: 0 }, uBeamK: { value: o.beamK == null ? 1 : o.beamK }, uLow: { value: o.low == null ? 1 : o.low }, uNearK: { value: o.nearK == null ? 1 : o.nearK } };
  const m = mat({
    transparent: true, depthWrite: false, u: U,
    vs: `//GL
attribute vec4 iS; ${o.along ? 'attribute vec4 iP;' : ''} uniform vec3 uOrg; uniform vec4 uShape; uniform float uSpeed, uPart, uLow;
varying vec2 vUv; varying float vA, vT, vS, vSz; varying vec3 vW;
void main(){ float t = fract(uTime * uSpeed * (.7 + .6 * iS.y) + iS.x), a = iS.z * 6.283;
  float y = pow(t, 1.25) * uShape.y * (.55 + .45 * iS.w);
  vec3 c = uOrg + vec3(cos(a), 0., sin(a)) * uShape.x * sqrt(iS.w) * (1. - .7 * uPart * step(y, 2.5));
  ${o.along ? 'c = iP.xyz + vec3(cos(a), 0., sin(a)) * uShape.x * iS.w; float gate = step(iP.w, uFlow) * step(.002, uFlow);' : 'float gate = 1.;'}
  c.y += y; c.xz += uBeam.xy * y * ${o.along ? '0.' : '1.'} + vec2(sin(uTime * .21 + iS.x * 9. + y * .05), cos(uTime * .17 + iS.y * 7. + y * .04)) * (.15 + y * .035) * uWind + vec2(.6, .25) * y * y * .0016 * uWind;
  float s = mix(uShape.z, uShape.w, pow(t, .8)) * (.7 + .6 * iS.x);
  vec3 r = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = c + (r * position.x + u * position.y) * s;
  vUv = position.xy; vT = t; vS = iS.x; vW = wp;
  vA = smoothstep(0., .1, t) * (1. - smoothstep(.45, 1., t)) * gate * mix(uLow, 1., smoothstep(3., 45., y)); vSz = s;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`,
    fs: `//GL
uniform vec3 uCol; uniform float uAmt, uBeamK, uNearK; varying vec2 vUv; varying float vA, vT, vS, vSz; varying vec3 vW;
void main(){ float d = length(vUv); if (d > 1.) discard;
  float ca = cos(vS * 6.3 + uTime * .05), sa = sin(vS * 6.3 + uTime * .05); vec2 q = mat2(ca, -sa, sa, ca) * vUv;
  float n = texture2D(uNoise, q * .22 + vS * 3.1 + vec2(0., -uTime * .012)).r, n2 = texture2D(uNoise, q * .5 + vS).g;
  float a = smoothstep(1., .15, d) * smoothstep(.28, .75, n * .7 + n2 * .3 + (1. - d) * .35);
  float dcam = distance(vW, cameraPosition);
  a *= vA * uAmt * smoothstep(vSz * .5, vSz * 2.6 + .5, dcam) * mix(uNearK, 1., smoothstep(50., 500., dcam));
  vec3 col = uCol * (mix(uGndC, uSkyC, .75) * 1.25 + uSunC * .35 + uBeamC * beamAt(vW) * 1.1 * uBeamK);
  col = fog(col, vW);
  gl_FragColor = vec4(col, a * (1. - clamp(uVeil * 40., 0., 1.))); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = o.order || 7; scene.add(mesh);
  return { mesh, U };
}
