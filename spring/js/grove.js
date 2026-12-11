// what stands and grows close by: trunks you walk between, the thicket at the edge, young grass, small flowers, things in the air
import { THREE, G, mat, groundH, rng, clamp, ss, vnoise, dyn, polyDist, POOL, DYN, CABIN, YARD, CRAG, RAMP, CAIRN, OLDTREE, MEET, BLOSSOM, STREAM, CREEK, PATH, GREEN_R, edgeR, yardAng, yardR } from './core.js';
import { treeCards, openSpot } from './land.js';

export const TREES = [];      // [x, z, radius] of every trunk a person can walk into
export function buildGrove(scene, low) {
  const r = rng(4242), pts = [];
  const ok = (x, z, gap) => {
    const rr = Math.hypot(x, z);
    if (rr > DYN.size / 2 - 13 || openSpot(x, z)) return false;
    const ya = yardAng(x, z), yd = Math.hypot(x - YARD.x, z - YARD.z);
    if (Math.abs(yd - yardR(ya)) < 2.4) return false;                                             // the wall
    if (polyDist(PATH, x, z) < 3 || polyDist(CREEK, x, z) < 3.4 || (rr < 80 && polyDist(STREAM, x, z) < 3)) return false;
    if (Math.abs(x - RAMP.x) < 3.2 && z < -17 && z > -33) return false;
    if (Math.hypot(x - OLDTREE.x, z - OLDTREE.z) < 6 || Math.hypot(x - MEET.x, z - MEET.z) < 4.5 || Math.hypot(x - BLOSSOM.x, z - BLOSSOM.z) < 4) return false;
    if (Math.abs(x + 6) < 3 && z > 28 && z < 46) return false;                                    // the way in from the gate
    { const t = clamp(((x - CABIN.x) * (-CABIN.x) + (z - CABIN.z) * (-CABIN.z)) / (CABIN.x * CABIN.x + CABIN.z * CABIN.z), 0, 1); if (Math.hypot(x - CABIN.x * (1 - t), z - CABIN.z * (1 - t)) < 3.6) return false; }      // door to pool
    if (Math.abs(x - 1) < 2.6 && z < -6 && z > -30) return false;                                  // the seat looks down on the pool
    if (z > 4 && Math.abs(x - z * 0.12) < (z < 22 ? 11 + z * 0.6 : 24 + z * 0.12)) return false;                    // open toward the valley: the circle shows from across it
    if (z > CABIN.z + 2 && Math.abs(x - CABIN.x - (z - CABIN.z) * 0.16) < 5 + (z - CABIN.z) * 0.1 && rr < 70) return false;                       // and so does her lit window
    for (const p of pts) if (Math.hypot(p[0] - x, p[1] - z) < gap) return false;
    return true;
  };
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.5, rr = 8.6 + (i % 3) * 0.7; const x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (Math.hypot(x - BLOSSOM.x, z - BLOSSOM.z) > 4 && !(z > 4 && Math.abs(x) < 6)) pts.push([x, z]); }
  for (let t = 0; t < 12000 && pts.length < 250; t++) { const a = r() * 6.283, rr = Math.sqrt(r()) * (DYN.size / 2 - 13), x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (ok(x, z, rr < 34 ? 4.2 : 4.3)) pts.push([x, z]); }
  const n = pts.length, list = new Float32Array(n * 7);
  pts.forEach((p, i) => {
    const h = 19 + r() * 8, k = i * 7; list[k] = p[0]; list[k + 1] = groundH(p[0], p[1]) - 0.3; list[k + 2] = p[1]; list[k + 3] = h; list[k + 4] = r() * 6.28; list[k + 5] = Math.floor(r() * 4); list[k + 6] = r();
    TREES.push([p[0], p[1], h * 0.0125 + 0.12]);
    dyn.splat(2, p[0], p[1], 1.6, 0.3, 2);
  });
  const crowns = treeCards(scene, list, n, { cards: 3, cut: 0.25 });
  // trunks
  const cg = new THREE.CylinderGeometry(0.62, 1, 1, 8, 6, true); cg.translate(0, 0.5, 0);
  const g = new THREE.InstancedBufferGeometry(); g.index = cg.index; g.setAttribute('position', cg.attributes.position); g.setAttribute('normal', cg.attributes.normal);
  const ib = new THREE.InstancedInterleavedBuffer(list, 7);
  g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('iDat', new THREE.InterleavedBufferAttribute(ib, 4, 3)); g.instanceCount = n;
  const trunks = new THREE.Mesh(g, mat({
    vs: `//GL
attribute vec3 iPos; attribute vec4 iDat; varying vec3 vW; varying vec3 vN; varying float vY, vS, vG; varying vec2 vB;
void main(){ float h = iDat.x * .47, rad = iDat.x * .0125, y = position.y * h;
  float fl = 1. + .55 * exp(-y * 3.) + .16 * exp(-y * .6);
  float a = atan(position.z, position.x) + iDat.y;
  fl *= 1. + .16 * sin(a * 3. + iDat.w * 20.) * exp(-y * 1.2);
  vec3 wp = iPos + vec3(position.x * rad * fl, y, position.z * rad * fl);
  wp.xz += vec2(sin(y * .13 + iDat.w * 30.), cos(y * .11 + iDat.w * 17.)) * .12 * smoothstep(0., 8., y);
  vW = wp; vN = normalize(vec3(position.x, .12, position.z)); vY = y; vS = iDat.w; vB = vec2(a, y); vG = greenAt(iPos.xz);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`,
    fs: `//GL
varying vec3 vW; varying vec3 vN; varying float vY, vS, vG; varying vec2 vB;
void main(){ vec3 n = normalize(vN);
  float f1 = texture2D(uNoise, vec2(vB.x * .32 + vS, vB.y * .09)).g, f2 = texture2D(uNoise, vec2(vB.x * 1.9, vB.y * 1.1 + vS)).a, f3 = texture2D(uNoise, vec2(vB.x * .15 + .3, vB.y * .035 + vS * 3.)).r;
  vec3 alb = mix(vec3(.075, .064, .058), vec3(.24, .21, .19), f1 * .65 + f3 * .35) * (.55 + .6 * smoothstep(.02, .32, f2));
  alb = mix(alb, vec3(.3, .31, .27), smoothstep(.62, .8, f3) * .5);
  float mossK = clamp(vG * (1.2 - vY * .32) + .25 * (1. - vY * .8), 0., 1.) * smoothstep(.35, .7, f1 + n.z * -.25 + .2);
  alb = mix(alb, mix(vec3(.1, .17, .035), vec3(.26, .36, .08), f2), mossK);
  n = normalize(n + vec3(f2 - .5, 0., f1 - .5) * .7);
  float ao = .45 + .55 * smoothstep(0., 1.6, vY);
  vec3 col = light(alb, n, vW, ao, 1.);
  col += uSunC * uWake * 1.1 * pow(1. - abs(dot(n, normalize(cameraPosition - vW))), 2.) * max(dot(n, vec3(-.8, .1, -.5)), 0.) * alb * 6.;
  gl_FragColor = vec4(fog(col, vW), 1.); }`,
  }));
  trunks.frustumCulled = false; scene.add(trunks);

  // the thicket at the edge: bare shrubs standing shoulder to shoulder. This is the line you cannot walk through.
  const sh = [];
  for (let i = 0; i < 1500; i++) { const a = r() * 6.283, x0 = Math.cos(a), z0 = Math.sin(a), er = edgeR(x0, z0), rr = er - 0.4 + r() * r() * 9, x = x0 * rr, z = z0 * rr; sh.push(x, groundH(x, z) - 0.25, z, 2.2 + r() * 2.6, r() * 6.28, Math.floor(r() * 4), r()); }
  for (let i = 0; i < 260; i++) { const z = 30 + r() * 95, x = z * 0.12 + (r() - 0.5) * 2 * (24 + z * 0.12); if (Math.hypot(x, z) < edgeR(x, z) + 2 || Math.abs(x + 6) < 3) continue; sh.push(x, groundH(x, z) - 0.25, z, 2.5 + r() * 3.5, r() * 6.28, Math.floor(r() * 4), r()); }
  const shrubs = treeCards(scene, new Float32Array(sh), sh.length / 7, { cards: 2 });
  return { crowns, trunks, shrubs, setDensity(k) { shrubs.setDensity(0.5 + 0.5 * k); } };
}

// young grass: blades stand up wherever the ground has turned green, and lie flat (scale 0) where it has not
export function buildGrass(scene, low) {
  const r = rng(99), N = low ? 30000 : 48000, dat = new Float32Array(N * 6), o = [0];
  let n = 0;
  for (let t = 0; t < N * 6 && n < N; t++) {
    const m = r(); let x, z;
    if (m < 0.62) { const a = r() * 6.283, rr = 2.4 + Math.sqrt(r()) * 34; x = Math.cos(a) * rr; z = Math.sin(a) * rr; }
    else if (m < 0.84) { const i = Math.floor(r() * 9), f = r(), w = (r() - 0.5) * (5 + i * 1.6); x = STREAM[i][0] + (STREAM[i + 1][0] - STREAM[i][0]) * f + w; z = STREAM[i][1] + (STREAM[i + 1][1] - STREAM[i][1]) * f + (r() - 0.5) * (5 + i * 1.6); }
    else { const a = r() * 6.283, rr = Math.sqrt(r()) * 70; x = Math.cos(a) * rr; z = Math.sin(a) * rr; }
    if (Math.hypot(x, z) < POOL.r + 0.55 || Math.hypot(x - CABIN.x, z - CABIN.z) < 3.4) continue;
    const k = n * 6; dat[k] = x; dat[k + 1] = groundH(x, z); dat[k + 2] = z; dat[k + 3] = 0.04 + r() * r() * 0.12; dat[k + 4] = r() * 6.28; dat[k + 5] = r(); n++;
  }
  const P = [], I = [];
  for (let b = 0; b < 3; b++) { const a = b * 2.1, c = Math.cos(a), s = Math.sin(a), lean = 0.35, base = b * 5, ox = c * 0.02, oz = s * 0.02;
    const v = (w, y, l) => P.push(ox + (-s) * w + c * l, y, oz + c * w + s * l);
    v(-0.012, 0, 0); v(0.012, 0, 0); v(-0.009, 0.5, lean * 0.3); v(0.009, 0.5, lean * 0.3); v(0, 1, lean);
    I.push(base, base + 1, base + 2, base + 2, base + 1, base + 3, base + 2, base + 3, base + 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const ib = new THREE.InstancedInterleavedBuffer(dat, 6); g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('iDat', new THREE.InterleavedBufferAttribute(ib, 3, 3)); g.instanceCount = n;
  const m = mat({ side: THREE.DoubleSide,
    vs: `//GL
attribute vec3 iPos; attribute vec3 iDat; varying vec3 vW; varying float vY, vS;
void main(){ float g = greenAt(iPos.xz), h = iDat.x * smoothstep(.18 + iDat.z * .5, .5 + iDat.z * .5, g) * 1.5; { float pr = (length(iPos.xz) - uPulse) / 1.7; h *= 1. + 1.3 * exp(-pr * pr) * step(.001, uPulse); }
  float d = distance(iPos, cameraPosition), wk = 1. + smoothstep(8., 30., d) * 2.2;
  float ca = cos(iDat.y), sa = sin(iDat.y); vec3 p = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca);
  p.xz *= (.8 * wk) * (.7 + h * 3.); p.y *= h;
  vec3 wp = iPos + p; wp.xz += vec2(sin(uTime * 1.3 + iPos.x * .7 + iPos.z * .3), cos(uTime * 1.1 + iPos.z * .6)) * .02 * position.y * uWind * (1. + h * 3.);
  vW = wp; vY = position.y; vS = iDat.z;
  gl_Position = h < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(wp, 1.); }`,
    fs: `//GL
varying vec3 vW; varying float vY, vS;
void main(){ vec3 alb = mix(vec3(.06, .12, .022), mix(vec3(.2, .33, .06), vec3(.36, .46, .11), vS), vY);
  vec3 col = light(alb, vec3(0., 1., 0.), vW, (.45 + .55 * vY) * dynAt(vW.xz).b, 1.);
  col += alb * uBeamC * beamAt(vW) * .5 * vY;
  gl_FragColor = vec4(fog(col, vW), 1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, setDensity(k) { g.instanceCount = Math.round(n * k); } };
}

// small things as points: flowers in the grass (kind 0), petals in the air (1), motes in the light (2), blossom on the one tree (3), bubbles (4)
export function buildSpecks(scene, blossomTips, shoots, low) {
  const r = rng(71), P = [], D = [];
  const push = (x, y, z, kind, size, seed, tone) => { P.push(x, y, z); D.push(kind, size, seed, tone); };
  for (let i = 0; i < (low ? 1300 : 2200); i++) {
    const m = r(); let x, z;
    if (m < 0.7) { const a = r() * 6.283, rr = 2.9 + Math.sqrt(r()) * 31; x = Math.cos(a) * rr; z = Math.sin(a) * rr; }
    else { const k = Math.floor(r() * 9), f = r(); x = STREAM[k][0] + (STREAM[k + 1][0] - STREAM[k][0]) * f + (r() - 0.5) * (5 + k * 1.5); z = STREAM[k][1] + (STREAM[k + 1][1] - STREAM[k][1]) * f + (r() - 0.5) * (5 + k * 1.5); }
    if (Math.hypot(x - CABIN.x, z - CABIN.z) < 3.4) continue;
    push(x, groundH(x, z) + 0.07 + r() * 0.12, z, 0, 0.05 + r() * 0.05, r(), r() < 0.72 ? 0 : r() < 0.6 ? 1 : 2);
  }
  for (let i = 0; i < 70; i++) push(BLOSSOM.x, 0, BLOSSOM.z, 1, 0.055 + r() * 0.03, r(), r());
  for (let i = 0; i < 150; i++) push((r() - 0.5) * 7, r() * 11, (r() - 0.5) * 7, 2, 0.012 + r() * 0.02, r(), r());
  for (const t of blossomTips) for (let k = 0; k < 22; k++) push(t[0] + (r() - 0.5) * 0.8, t[1] + (r() - 0.5) * 0.65, t[2] + (r() - 0.5) * 0.8, 3, 0.03 + r() * 0.035, r(), r());
  for (const t of shoots) push(t[0], t[1], t[2], 3, 0.09 + r() * 0.08, r(), 2);
  for (let i = 0; i < 26; i++) push((r() - 0.5) * 0.36, POOL.y - POOL.deep + 0.12, (r() - 0.5) * 0.36, 4, 0.012 + r() * 0.014, r(), r());
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 4));
  const U = { uPx: { value: 800 }, uGust: { value: new THREE.Vector3(1, 0, 0.3) }, uBloomK: { value: 1 } };
  const m = mat({ transparent: true, depthWrite: false, u: U,
    vs: `//GL
attribute vec4 aD; uniform float uPx, uBloomK; uniform vec3 uGust; varying vec4 vD; varying vec3 vW; varying float vA;
void main(){ vec3 p = position; float a = 1., sz = aD.y;
  if (aD.x < .5) { float g = greenAt(p.xz); a = smoothstep(.45 + aD.z * .4, .75 + aD.z * .25, g); p.xz += vec2(sin(uTime * 1.2 + p.x), cos(uTime + p.z)) * .012 * uWind; }
  else if (aD.x < 1.5) { float t = fract(uTime * (.045 + aD.z * .03) + aD.z * 7.); float sp = 3. + 9. * fract(aD.z * 13.);
    p += vec3(sin(aD.z * 40.) * 1.8, 5.2 - fract(aD.w * 3.) * 2., cos(aD.z * 31.) * 1.8) + uGust * t * sp + vec3(sin(uTime * .9 + aD.z * 20.), 0., cos(uTime * .7 + aD.z * 9.)) * .35 * t;
    p.y = max(groundH0(p.xz) + .03, p.y - t * t * 9.); a = smoothstep(0., .08, t) * (1. - smoothstep(.8, 1., t)) * uBloomK; }
  else if (aD.x < 2.5) { float t = fract(uTime * .02 * (.5 + aD.z) + aD.w); p.y = mod(p.y + uTime * .05 * (.4 + aD.z), 11.); p.xz += uBeam.xy * p.y + vec2(sin(uTime * .3 + aD.z * 30.), cos(uTime * .23 + aD.w * 30.)) * .5; a = beamAt(p) * (.35 + .65 * sin(uTime * (1. + aD.z * 2.) + aD.w * 6.) * .5 + .35); }
  else if (aD.x < 3.5) { p.xz += vec2(sin(uTime * .8 + p.y * 2. + aD.z * 9.), cos(uTime * .6 + p.x * 2.)) * .025 * uWind; a = uBloomK; }
  else { float t = fract(uTime * (.25 + aD.z * .2) + aD.w); p.y += t * ${(POOL.deep - 0.14).toFixed(2)}; p.xz += vec2(sin(t * 9. + aD.z * 30.), cos(t * 7. + aD.w * 30.)) * .035; a = smoothstep(0., .1, t) * (1. - smoothstep(.85, 1., t)) * .8; }
  vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; vD = aD; vW = p; vA = a;
  float ps = sz * uPx / max(-mv.z, .3); vA *= min(1., ps * ps * .6 + .15); gl_PointSize = a > .003 ? max(ps, 1.1) : 0.; }`.replace('groundH0(p.xz)', '(-p.z * .022)'),
    fs: `//GL
varying vec4 vD; varying vec3 vW; varying float vA;
void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = length(q); if (d > 1.) discard;
  vec3 alb; float a = vA;
  if (vD.x < .5) { float pet = .62 + .38 * cos(atan(q.y, q.x) * 5. + vD.z * 6.); a *= smoothstep(pet, pet - .25, d); alb = vD.w < .5 ? vec3(.95, .94, .9) : vD.w < 1.5 ? vec3(.95, .8, .3) : vec3(.72, .7, .95); alb = mix(alb, vec3(.9, .75, .2), smoothstep(.3, .1, d)); }
  else if (vD.x < 1.5) { a *= smoothstep(1., .5, d) * (.6 + .4 * sin(uTime * 3. + vD.z * 50.)); alb = vec3(.98, .95, .93); }
  else if (vD.x < 2.5) { a *= smoothstep(1., 0., d) * .8; alb = vec3(2.5, 2.2, 1.7); }
  else if (vD.x < 3.5) { float pet = .84 + .16 * cos(atan(q.y, q.x) * 5. + vD.z * 6.); a *= smoothstep(pet, pet - .5, d); alb = mix(vec3(.96, .93, .92), vec3(.98, .86, .86), vD.w * .6); alb = mix(alb, vec3(.9, .8, .5), smoothstep(.25, .0, d) * .6); if (vD.w > 1.5) alb = vec3(.4, .58, .13) * (.7 + .5 * vD.z); }
  else { a *= smoothstep(1., .6, d) * (.4 + .6 * smoothstep(.5, .9, d)); alb = vec3(1.4, 1.5, 1.5); }
  vec3 col = vD.x > 1.5 && vD.x < 2.5 ? alb * uBeamC * .5 : light(alb, vec3(0., 1., 0.), vW, 1., 1.) + alb * uBeamC * beamAt(vW) * .35;
  gl_FragColor = vec4(fog(col, vW), a * (1. - clamp(uVeil * 60., 0., 1.))); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 8; scene.add(pts);
  return { mesh: pts, U };
}
