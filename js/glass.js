// obsidian monolith, orbiting shards, light flecks, panes, lens beam
import { THREE, G, COMMON, COMMON_V, TAIL, sharedUniforms, SUN, LOW, MONO_Y, AUR_DIR, LENS_C, RUG_R, rng, weld } from './core.js';

const v3 = v => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;
const LU = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), AUR_DIR).normalize();
const LV = new THREE.Vector3().crossVectors(AUR_DIR, LU).normalize();
export const LENS_R = 30;

export const PANE_COLORS = [0xff5a4e, 0xff9838, 0xffd84a, 0x63d96b, 0x3fd0d8, 0x4f8cff, 0xa878ff].map(c => new THREE.Color(c));

// ------------------------------------------------------------ glass shader (3 vertex modes)
const GLASS_FRAG = COMMON + /* glsl */`
  varying vec3 vN; varying vec3 vW; varying vec3 vObj; varying float vSide; varying float vSeed; varying float vAl;
  uniform vec3 uTint; uniform float uRing, uLens, uPaneH;
  void main(){
    vec3 Vv = cameraPosition - vW; float dist = length(Vv); vec3 V = Vv/dist;
    vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
    float side = smoothstep(0.5, 0.9, vSide);
    #ifdef PANE
      vec4 n1 = texture2D(uNoise, vObj.xy*0.9);
      vec4 n2 = texture2D(uNoise, vObj.xy*vec2(0.35, 6.0) + 0.3);
      N = normalize(N + (n1.rgb - 0.5)*0.05*(1.0-side));
    #endif
    float nv = max(dot(N, V), 0.0);
    float fres = 0.05 + 0.95*pow(1.0 - nv, 5.0);
    vec3 R = reflect(-V, N);
    vec3 env = mix(vec3(0.50,0.52,0.56)*(0.2+0.8*uDim), skyBase(R), smoothstep(-0.08, 0.08, R.y));
    float rs = max(dot(R, SUN), 0.0);
    vec3 hue = mix(vec3(1.0), spectrum(vSeed*3.0 + nv*1.6), 0.72);
    vec3 col = env*fres;
    col += SUNC * pow(rs, 260.0) * 14.0;
    col += SUNC * hue * pow(rs, 26.0) * 0.7;
    #ifndef PANE
      col += hue * env * fres * 0.9;
    #endif
    col += SUNC * hue * pow(max(dot(-V, SUN), 0.0), 16.0) * 0.16 * (1.0-fres);      // back-lit
    vec3 tint = uTint;
    #ifndef PANE
      tint = mix(vec3(0.62,0.95,0.86), spectrum(vSeed*5.0), 0.35);
    #endif
    float a = fres*0.85 + 0.035;
    // edges pipe light
    vec3 edgeC = tint*(0.20 + 0.9*max(dot(SUN, V)*0.5+0.5, 0.0)) * (0.3+0.7*uDim);
    col += edgeC*side*0.9; a += side*0.55;
    #ifdef PANE
      float y01 = clamp(vObj.y/uPaneH, 0.0, 1.0);
      float bub = smoothstep(0.80, 0.90, texture2D(uNoise, vObj.xy*4.1).b) * (1.0-side);
      float scr = smoothstep(0.78, 0.9, n2.g) * (1.0-side);
      float frost = smoothstep(0.22, 0.0, y01 + (n1.r-0.5)*0.25) * 0.5 + smoothstep(0.70,0.86,n1.g)*smoothstep(0.75,0.9,n2.r)*0.25;
      vec3 lit = SUNC*(0.25 + 0.5*abs(dot(N, SUN))) + ambient(N);
      col = mix(col, vec3(0.70,0.76,0.86)*lit*0.36, frost*(1.0-side)); a = mix(a, 0.8, frost*(1.0-side)*0.8);
      col += (bub*0.6 + scr*0.18) * lit * 0.35; a += bub*0.3 + scr*0.08;
      col += tint * 0.07 * (1.0-side) * (0.3+0.7*uDim) * (0.6 + 0.8*n1.g); a += 0.07;
      col += tint * uRing * (0.55 + 1.6*side + 0.5*sin(vObj.y*40.0 - uTime*50.0)*uRing);
      a += uRing*0.2;
    #endif
    // aligned in the lens: carries the green light
    col += mix(vec3(0.10,1.0,0.42), vec3(0.55,1.0,0.8), vSeed*vSeed*vSeed) * vAl * uLens * (0.10 + 0.30*pow(nv, 3.0) + 0.9*side) * (0.4 + 0.6*vSeed);
    a = clamp(a + vAl*uLens*0.2, 0.0, 1.0);
    float f = fogAmt(dist);
    vec3 fc = skyBase(normalize(vec3(-V.x, 0.02, -V.z)));
    col = mix(col, fc*a, f);
    col += vec3(1.0,0.07,0.03)*uGlow*a*90.0/(dot(vW-MONO, vW-MONO)+60.0);
    gl_FragColor = vec4(col, a);
    ${TAIL}
  }`;
const GLASS_VERT = COMMON_V + /* glsl */`
  varying vec3 vN; varying vec3 vW; varying vec3 vObj; varying float vSide; varying float vSeed; varying float vAl;
  #ifdef ORBIT
    attribute vec4 aOrb; attribute vec4 aSpin; attribute vec3 aScl; attribute vec3 aTgt;
    uniform float uOrbT, uSpinT, uAlign, uPx;
    const vec3 LC = ${v3(LENS_C)}; const vec3 LUu = ${v3(LU)}; const vec3 LVv = ${v3(LV)}; const vec3 LA = ${v3(AUR_DIR)};
    vec3 rod(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v*c + cross(k, v)*s + k*dot(k, v)*(1.0-c); }
  #endif
  void main(){
    vSide = 1.0 - abs(normal.z); vObj = position; vAl = 0.0; vSeed = 0.37;
    #ifdef ORBIT
      float seed = aScl.z; vSeed = seed;
      float al = smoothstep(aTgt.z*0.5, aTgt.z*0.5 + 0.5, uAlign); al = al*al*(3.0-2.0*al);
      float ang = aOrb.z + uOrbT*aOrb.w;
      vec3 cO = vec3(cos(ang)*aOrb.x, aOrb.y + sin(uOrbT*0.21 + seed*40.0)*0.7, sin(ang)*aOrb.x);
      vec3 cL = LC + LUu*aTgt.x + LVv*aTgt.y - LA*dot(aTgt.xy, aTgt.xy)*0.007;
      vec3 c = mix(cO, cL, al);
      c.y += sin(al*3.14159)*(6.0 + seed*10.0);
      float dc = length(c - cameraPosition);
      float grow = max(1.0, uPx*dc*1.6/max(aScl.x, aScl.y));
      vec2 sxy = mix(aScl.xy, vec2(0.24, 0.15)*(0.7+0.6*seed), al);
      vec3 l = position * vec3(sxy, max(sxy.x, sxy.y)) * grow;
      float sa = seed*6.283 + uSpinT*aSpin.w;
      vec3 pO = rod(l, aSpin.xyz, sa), nO = rod(normal, aSpin.xyz, sa);
      float la = atan(aTgt.y, aTgt.x); float ca = cos(la), sn = sin(la);
      vec3 l2 = vec3(l.x*ca - l.y*sn, l.x*sn + l.y*ca, l.z), n2 = vec3(normal.x*ca - normal.y*sn, normal.x*sn + normal.y*ca, normal.z);
      vec3 pL = LUu*l2.x + LVv*l2.y + LA*l2.z, nL = LUu*n2.x + LVv*n2.y + LA*n2.z;
      vW = c + mix(pO, pL, al); vN = normalize(mix(nO, nL, al)); vAl = al;
    #else
      vec4 w = vec4(position, 1.0); vec3 n = normal;
      #ifdef USE_INSTANCING
        w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
        vSeed = fract(instanceMatrix[3].x*0.731 + instanceMatrix[3].z*0.317);
      #endif
      w = modelMatrix * w; vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
  }`;
function glassMaterial(mode, extra = {}) {
  return new THREE.ShaderMaterial({
    defines: mode === 'orbit' ? { ORBIT: 1 } : mode === 'pane' ? { PANE: 1 } : {},
    uniforms: sharedUniforms(Object.assign({ uTint: { value: new THREE.Color(0.6, 0.95, 0.85) }, uRing: { value: 0 }, uLens: { value: 0 }, uPaneH: { value: 2.4 } }, extra)),
    vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

// irregular thin plate in the XY plane, normal ±Z
function shardGeo(n, seed, thick = 0.012) {
  const r = rng(seed), pts = [];
  for (let i = 0; i < n; i++) { const a = (i + (r() - 0.5) * 0.7) / n * Math.PI * 2, d = 0.45 + r() * 0.55; pts.push([Math.cos(a) * d, Math.sin(a) * d]); }
  const p = [], nm = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    p.push(0, 0, thick, a[0], a[1], thick, b[0], b[1], thick); nm.push(0, 0, 1, 0, 0, 1, 0, 0, 1);
    p.push(0, 0, -thick, b[0], b[1], -thick, a[0], a[1], -thick); nm.push(0, 0, -1, 0, 0, -1, 0, 0, -1);
    const ex = b[1] - a[1], ey = -(b[0] - a[0]), el = Math.hypot(ex, ey) || 1, nx = ex / el, ny = ey / el;
    p.push(a[0], a[1], thick, a[0], a[1], -thick, b[0], b[1], -thick, a[0], a[1], thick, b[0], b[1], -thick, b[0], b[1], thick);
    for (let k = 0; k < 6; k++) nm.push(nx, ny, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3));
  return g;
}

// ------------------------------------------------------------ monolith
function monolithGeo() {
  const g = weld(new THREE.IcosahedronGeometry(1, LOW ? 26 : 44));
  const pos = g.attributes.position, N = pos.count;
  const nor = new Float32Array(N * 3), cen = new Float32Array(N * 4);
  const r = rng(31), ops = [];
  const rdir = () => { const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u); return new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a)); };
  for (let i = 0; i < 16; i++) ops.push({ plane: true, n: rdir(), d: 0.52 + r() * 0.26 });
  for (let i = 0; i < 34; i++) { const n = rdir(), R = 0.5 + Math.pow(r(), 1.5) * 1.6, dp = 0.04 + r() * 0.14; ops.push({ n, R, c: n.clone().multiplyScalar(1 - dp + R) }); }
  const v = new THREE.Vector3(), d = new THREE.Vector3(), S = new THREE.Vector3(6.6, 9.6, 5.4);
  for (let i = 0; i < N; i++) {
    v.fromBufferAttribute(pos, i);
    let nx = v.x, ny = v.y, nz = v.z, cx = 0, cy = 0, cz = 0, cw = 0;
    for (const o of ops) {
      if (o.plane) { const t = v.dot(o.n) - o.d; if (t > 0) { v.addScaledVector(o.n, -t); nx = o.n.x; ny = o.n.y; nz = o.n.z; cw = 0; } }
      else { d.subVectors(v, o.c); const l = d.length(); if (l < o.R) { d.multiplyScalar(o.R / l); v.addVectors(o.c, d); nx = -d.x; ny = -d.y; nz = -d.z; cx = o.c.x - o.n.x * o.R * 0.9; cy = o.c.y - o.n.y * o.R * 0.9; cz = o.c.z - o.n.z * o.R * 0.9; cw = 1; } }
    }
    const tp = 0.74 + 0.30 * v.y;
    const X = (v.x * tp + 0.10 * v.y) * S.x, Y = v.y * S.y, Z = v.z * tp * S.z;
    pos.setXYZ(i, X, Y, Z);
    d.set(nx / S.x, ny / S.y, nz / S.z).normalize();
    nor[i * 3] = d.x; nor[i * 3 + 1] = d.y; nor[i * 3 + 2] = d.z;
    // fracture origin sits on the rim of each scoop
    cen[i * 4] = cx * S.x; cen[i * 4 + 1] = cy * S.y; cen[i * 4 + 2] = cz * S.z; cen[i * 4 + 3] = cw;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aC', new THREE.BufferAttribute(cen, 4));
  return g;
}

export function buildGlass(scene, shadowMat) {
  const out = {};
  const r = rng(909);

  // ---------------- monolith
  const mono = new THREE.Mesh(monolithGeo(), new THREE.ShaderMaterial({
    uniforms: sharedUniforms(),
    vertexShader: /* glsl */`
      attribute vec4 aC; varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec4 vC;
      void main(){ vO = position; vC = aC; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec4 vC;
      void main(){
        vec3 Vv = cameraPosition - vW; float dist = length(Vv); vec3 V = Vv/dist;
        vec3 N0 = normalize(vN);
        float dC = distance(vO, vC.xyz);
        vec4 n1 = texture2D(uNoise, vO.xy*0.35 + vO.z*0.21);
        vec4 n2 = texture2D(uNoise, vec2(vO.x + vO.z, vO.y)*vec2(2.2, 0.25));
        float lod = smoothstep(160.0, 25.0, dist);
        float rip = sin(dC*7.0 + n1.r*3.0)*0.5 + sin(dC*19.0 + n1.g*5.0)*0.18;
        float h = rip*0.012*clamp(vC.w, 0.0, 1.0)*smoothstep(0.0, 1.5, dC) + n2.g*0.004*lod + n1.b*0.003*lod;
        vec3 N = bumpN(N0, vW, h);
        float nv = max(dot(N, V), 0.0);
        float fres = 0.05 + 0.95*pow(1.0-nv, 5.0);
        vec3 R = reflect(-V, N);
        vec3 gnd = mix(vec3(0.20,0.17,0.15), vec3(0.50,0.52,0.56), smoothstep(-0.95, -0.4, R.y)) * (0.2+0.8*uDim);
        vec3 env = mix(gnd, skyBase(R), smoothstep(-0.05, 0.05, R.y));
        float rs = max(dot(R, SUN), 0.0);
        vec3 col = vec3(0.010,0.011,0.016) * (ambient(N) + SUNC*max(dot(N,SUN),0.0)*0.5);
        fres = 0.075 + 0.925*pow(1.0-nv, 4.0);
        col += env * fres * 0.9;
        col += SUNC * vec3(0.5,0.42,0.36) * pow(max(dot(N, SUN), 0.0), 3.0) * 0.02;
        col += SUNC * (pow(rs, 700.0)*9.0 + pow(rs, 60.0)*0.10*(0.5+n2.g));
        // light from inside: deep red, seen through the dark glass
        vec3 rd = normalize(refract(-V, N, 0.72) + 1e-4);
        vec3 oc = vW - MONO; float tc = -dot(oc, rd); vec3 cp = oc + rd*tc;
        float dmin = length(cp*vec3(1.0, 0.6, 1.0));
        vec3 q = vO + rd*3.0;
        float veins = texture2D(uNoise, q.xy*0.045 + q.z*0.031 + uTime*0.003).r;
        float veins2 = texture2D(uNoise, q.zy*0.11 - uTime*0.004).g;
        float core = exp(-dmin*dmin/4.2) * step(0.0, tc);
        float vv = smoothstep(0.42, 0.75, veins) * (0.4 + veins2);
        vec3 red = vec3(0.62, 0.012, 0.004) * (core*(0.55 + 1.6*vv) + 0.10*vv*exp(-dmin*dmin/30.0));
        red += vec3(1.0, 0.09, 0.015) * pow(core, 5.0) * 0.22;
        col += red * uGlow * 1.4 * (1.0 - fres);
        // green rim while the lens is on it
        col += vec3(0.10,1.0,0.45) * uAur * pow(max(dot(N, normalize(vec3(0.0,0.42,-1.0))), 0.0), 2.0) * 0.35 * fres * 3.0;
        col = applyFog(col, vW);
        gl_FragColor = vec4(col, 1.0);
        ${TAIL}
      }`,
  }));
  mono.position.set(0, MONO_Y, 0); mono.rotation.y = 0.5;
  scene.add(mono);
  const monoSh = new THREE.Mesh(mono.geometry, shadowMat);
  monoSh.position.copy(mono.position); monoSh.rotation.copy(mono.rotation); monoSh.frustumCulled = false; monoSh.renderOrder = -20;
  scene.add(monoSh);
  out.mono = mono;

  // ---------------- orbiting shards
  const NS = LOW ? 2400 : 6400;
  const shardU = { uOrbT: { value: 0 }, uSpinT: { value: 0 }, uAlign: { value: 0 }, uPx: { value: 0.0013 } };
  const shardMat = glassMaterial('orbit', shardU);
  out.shardU = shardMat.uniforms;
  const shapes = [shardGeo(3, 1), shardGeo(4, 2), shardGeo(5, 3), shardGeo(4, 9)];
  // lens layout: concentric rings, slots spread evenly on each ring
  const RINGS = 17, ringN = []; let tot = 0;
  for (let k = 0; k < RINGS; k++) { ringN.push(k + 0.5); tot += k + 0.5; }
  const ringStart = []; { let acc = 0; for (let k = 0; k < RINGS; k++) { ringStart.push(acc); acc += Math.round(ringN[k] / tot * NS); } ringStart.push(1e9); }
  const order = Array.from({ length: NS }, (_, i) => i); for (let i = NS - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const ringSlot = gi => { const s = order[gi]; let k = 0; while (s >= ringStart[k + 1]) k++; const n = Math.min(ringStart[k + 1], NS) - ringStart[k]; return [(k + 0.55) / RINGS * LENS_R, (s - ringStart[k]) / Math.max(1, n) * 6.28318 + k * 0.4]; };
  const per = Math.floor(NS / shapes.length);
  let gi = 0;
  for (const base of shapes) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal);
    const orb = new Float32Array(per * 4), spin = new Float32Array(per * 4), scl = new Float32Array(per * 3), tgt = new Float32Array(per * 3);
    for (let i = 0; i < per; i++, gi++) {
      const k = r(); let R, y;
      if (k < 0.5) { R = 8 + Math.pow(r(), 1.4) * 34; y = MONO_Y + (r() + r() + r() - 1.5) * 15; }
      else if (k < 0.88) { R = 36 + Math.pow(r(), 1.3) * 210; y = 2.6 + Math.pow(r(), 1.8) * 52; }
      else { R = 26 + r() * 70; y = 2.3 + r() * 2.2; }
      y = Math.max(y, 2.3);
      orb.set([R, y, r() * 6.283, (0.03 + 0.55 / R) * (0.6 + r() * 0.8)], i * 4);
      const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u);
      spin.set([s * Math.cos(a), u, s * Math.sin(a), (0.15 + r() * 0.9) * (r() < 0.5 ? -1 : 1)], i * 4);
      let sz = 0.045 + Math.pow(r(), 4.2) * 1.35; let asp = 0.5 + r() * 0.9;
      if (r() < 0.012) { sz = 1.6 + r() * 1.0; asp = 0.45; }       // door-sized
      scl.set([sz, sz * asp, r()], i * 3);
      const [rho, th] = ringSlot(gi);
      tgt.set([Math.cos(th) * rho, Math.sin(th) * rho, 0.15 + r() * 0.85], i * 3);
    }
    g.setAttribute('aOrb', new THREE.InstancedBufferAttribute(orb, 4));
    g.setAttribute('aSpin', new THREE.InstancedBufferAttribute(spin, 4));
    g.setAttribute('aScl', new THREE.InstancedBufferAttribute(scl, 3));
    g.setAttribute('aTgt', new THREE.InstancedBufferAttribute(tgt, 3));
    g.instanceCount = per;
    const m = new THREE.Mesh(g, shardMat); m.frustumCulled = false; m.renderOrder = 20; scene.add(m);
  }

  // ---------------- light flecks on the frost
  const NF = LOW ? 700 : 2200;
  const fg = new THREE.InstancedBufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
  fg.setIndex([0, 2, 1, 0, 3, 2]);
  const fa = new Float32Array(NF * 4), fb = new Float32Array(NF * 4);
  for (let i = 0; i < NF; i++) {
    const follow = i < (LOW ? 26 : 44);
    const R = follow ? 1.2 + r() * 6.5 : 5 + Math.pow(r(), 1.25) * 105;
    fa.set([R, r() * 6.283, (follow ? 0.12 : 0.02 + 0.5 / R) * (0.5 + r()), 0.22 + Math.pow(r(), 2.2) * (follow ? 0.3 : 0.95)], i * 4);
    fb.set([r(), follow ? 1 : 0, 1.2 + r() * 1.0, 0.25 + r() * 1.3], i * 4);
  }
  fg.setAttribute('aA', new THREE.InstancedBufferAttribute(fa, 4));
  fg.setAttribute('aB', new THREE.InstancedBufferAttribute(fb, 4));
  fg.instanceCount = NF;
  const fleckU = sharedUniforms({ uOrbT: shardU.uOrbT, uSpinT: shardU.uSpinT, uPlayer: { value: new THREE.Vector3() }, uFade: { value: 1 } });
  const flecks = new THREE.Mesh(fg, new THREE.ShaderMaterial({
    uniforms: fleckU,
    vertexShader: COMMON_V + /* glsl */`
      attribute vec4 aA; attribute vec4 aB; uniform float uOrbT, uSpinT, uFade; uniform vec3 uPlayer;
      varying vec2 vUv; varying float vI; varying float vSeed; varying vec3 vW;
      void main(){
        float ang = aA.y + uOrbT*aA.z;
        vec2 c = vec2(cos(ang), sin(ang))*aA.x + uPlayer.xz*aB.y;
        vec2 sd = normalize(SUN.xz);
        float tw = (aB.x-0.5)*1.3;
        vec2 ax = vec2(sd.x*cos(tw)-sd.y*sin(tw), sd.x*sin(tw)+sd.y*cos(tw));
        vec2 p = c + ax*position.x*aA.w*aB.z + vec2(-ax.y, ax.x)*position.z*aA.w;
        vW = vec3(p.x, 0.115 + moundH(p), p.y);
        float fl = sin(uSpinT*aB.w + aB.x*50.0);
        vI = smoothstep(-0.35, 0.75, fl) * uFade * (0.35 + 0.65*uDim) * mix(0.05, 1.0, smoothstep(20.0, 25.0, length(c)));
        vUv = position.xz; vSeed = aB.x;
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.0);
      }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec2 vUv; varying float vI; varying float vSeed; varying vec3 vW;
      void main(){
        vec2 q = vUv; q.y += q.x*(vSeed-0.5)*0.9; q.x += q.y*(fract(vSeed*7.0)-0.5)*0.5;
        float d = max(abs(q.x), abs(q.y)*1.15);
        if (fract(vSeed*13.0) > 0.5) d = max(d, (q.x*0.8 + q.y)*0.9 + 0.35);       // some are triangles
        float sh = smoothstep(1.0, 0.80, d);
        float hue = fract(vSeed*3.7);
        vec3 body = mix(vec3(1.0,0.90,0.74), spectrum(hue), 0.78);
        // dispersion: red on the near end, blue on the far end
        vec3 fringe = mix(vec3(1.0,0.25,0.08), vec3(0.15,0.35,1.0), step(0.0, vUv.x));
        vec3 col = mix(body, fringe, smoothstep(0.55, 0.95, abs(vUv.x))*0.8);
        col += vec3(1.0,0.95,0.85) * smoothstep(0.5, 0.0, d) * 0.35;
        col *= sh * vI * 0.85 * (1.0 - fogAmt(length(vW-cameraPosition)));
        gl_FragColor = vec4(col, 0.0);
        ${TAIL}
      }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  }));
  flecks.frustumCulled = false; flecks.renderOrder = 5; scene.add(flecks);
  out.fleckU = fleckU;

  // ---------------- standing panes
  function paneGeo(w, h, seed) {
    const q = rng(seed), s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0);
    s.lineTo(w / 2 * (0.96 + q() * 0.06), h * (0.55 + q() * 0.2));
    const n = 4 + Math.floor(q() * 3); const top = [];
    for (let i = 0; i <= n; i++) top.push([w / 2 - (i / n) * w + (i > 0 && i < n ? (q() - 0.5) * w * 0.12 : 0), h * (0.80 + q() * 0.2)]);
    top.forEach(p => s.lineTo(p[0], p[1]));
    s.lineTo(-w / 2 * (0.95 + q() * 0.06), h * (0.4 + q() * 0.3));
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
    g.translate(0, 0, -0.025);
    return g;
  }
  const castMat = (tint, ring) => new THREE.ShaderMaterial({
    uniforms: sharedUniforms({ uTint: { value: tint }, uRing: ring }),
    vertexShader: COMMON_V + /* glsl */`
      varying vec3 vW; varying float vH;
      void main(){ vec4 w = modelMatrix*vec4(position,1.0); vH = w.y; float hg = max(w.y-0.12, 0.0); w.xz -= SUN.xz*hg/SUN.y; w.y = 0.12; vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec3 vW; varying float vH; uniform vec3 uTint; uniform float uRing;
      void main(){
        float n = texture2D(uNoise, vW.xz*0.7).r;
        vec3 col = uTint * (0.06 + 0.05*n + uRing*0.8) * uDim * smoothstep(0.0, 0.5, vH) * (1.0-fogAmt(length(vW-cameraPosition)));
        gl_FragColor = vec4(col, 0.0);
        ${TAIL}
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    stencilWrite: true, stencilRef: 2, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
  });
  out.panes = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + 0.62, R = RUG_R + 3.2;
    const mat = glassMaterial('pane'); mat.uniforms.uTint.value = PANE_COLORS[i]; mat.uniforms.uPaneH.value = 3.3;
    const m = new THREE.Mesh(paneGeo(1.7, 3.3, 100 + i), mat);
    m.position.set(Math.cos(a) * R, 0.0, Math.sin(a) * R);
    m.rotation.y = -a + Math.PI / 2 + (r() - 0.5) * 0.5;
    m.rotation.z = (r() - 0.5) * 0.08; m.rotation.x = (r() - 0.5) * 0.08;
    m.renderOrder = 22; scene.add(m);
    const c = new THREE.Mesh(m.geometry, castMat(PANE_COLORS[i], mat.uniforms.uRing));
    c.position.copy(m.position); c.rotation.copy(m.rotation); c.frustumCulled = false; c.renderOrder = 6; scene.add(c);
    out.panes.push({ mesh: m, mat, idx: i, pos: m.position.clone().setY(1.5), ring: 0 });
  }

  // ---------------- three low panes + the light pieces they throw
  const T = new THREE.Vector3(0, 0, 37.5);
  const lowDefs = [
    { p: [-7.5, 46.5], col: new THREE.Color(0xffa13a), step: 5, tgt: [0, 2.2], size: [0.55, 2.3], skew: 0 },
    { p: [6.8, 48.5], col: new THREE.Color(0x35d6e8), step: 8, tgt: [-1.25, -1.0], size: [1.25, 0.55], skew: -1.9 },
    { p: [0.8, 55.5], col: new THREE.Color(0xff5fa8), step: 3, tgt: [1.25, -1.0], size: [1.25, 0.55], skew: 1.9 },
  ];
  out.low = [];
  const pieceGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  lowDefs.forEach((d, i) => {
    const mat = glassMaterial('pane'); mat.uniforms.uTint.value = d.col; mat.uniforms.uPaneH.value = 1.2;
    const m = new THREE.Mesh(paneGeo(1.05, 1.2, 300 + i), mat);
    m.position.set(d.p[0], 0.62, d.p[1]); m.renderOrder = 22; scene.add(m);
    // rock foot
    const pivot = new THREE.Group(); pivot.position.set(d.p[0], 0.125, d.p[1]); scene.add(pivot);
    const pu = sharedUniforms({ uCol: { value: d.col }, uSkew: { value: d.skew }, uOn: { value: 0 }, uAsp: { value: d.size[0] / d.size[1] } });
    const piece = new THREE.Mesh(pieceGeo, new THREE.ShaderMaterial({
      uniforms: pu,
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = position.xz; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: COMMON + /* glsl */`
        varying vec2 vUv; varying vec3 vW; uniform vec3 uCol; uniform float uSkew, uOn, uAsp;
        void main(){
          vec2 q = vUv; q.y -= q.x*uSkew*uAsp*0.0 ;
          float e = min(1.0-abs(q.x), 1.0-abs(q.y));
          float sh = smoothstep(0.0, 0.16, e);
          float n = texture2D(uNoise, vW.xz*0.9).r;
          vec3 c = mix(uCol, vec3(1.0,0.96,0.88), 0.08 + 0.14*uOn) * (0.55 + 0.3*n);
          c += spectrum(q.y*0.4 + 0.2) * smoothstep(0.3, 0.0, e) * 0.5;
          float pulse = 1.0 + uOn*(0.6 + 0.5*sin(uTime*2.4 - vW.z*0.8));
          gl_FragColor = vec4(c*sh*pulse*1.15*(0.3+0.7*uDim), 0.0);
          ${TAIL}
        }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    }));
    // sheared quad: bake skew into the matrix instead of the shader
    piece.matrixAutoUpdate = false;
    const tx = T.x + d.tgt[0] - d.p[0], tz = T.z + d.tgt[1] - d.p[1];
    piece.matrix.set(d.size[0], 0, 0, tx, 0, 1, 0, 0, d.skew * d.size[0], 0, d.size[1], tz, 0, 0, 0, 1);
    piece.renderOrder = 7; pivot.add(piece);
    out.low.push({ mesh: m, mat, pivot, pu, step: d.step, cur: d.step, pos: new THREE.Vector3(d.p[0], 1.2, d.p[1]), ring: 0 });
  });
  out.arrowAt = T;

  // ---------------- shard litter (static, instanced) and kick-up pool
  const litterMat = glassMaterial('plain');
  const NL = LOW ? 260 : 600;
  const litter = new THREE.InstancedMesh(shardGeo(4, 21, 0.02), litterMat, NL);
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  for (let i = 0; i < NL; i++) {
    const onRug = i < NL * 0.7;
    const a = r() * 6.283, R = onRug ? Math.sqrt(r()) * (RUG_R - 1.5) : RUG_R + r() * 40;
    const s = 0.04 + Math.pow(r(), 2.5) * 0.3;
    ps.set(Math.cos(a) * R, onRug ? 0.085 + s * 0.1 : 0.02 + s * 0.12, Math.sin(a) * R);
    eu.set(-Math.PI / 2 + (r() - 0.5) * 0.7, (r() - 0.5) * 0.7, r() * 6.283); qt.setFromEuler(eu);
    sc.set(s, s * (0.4 + r() * 0.8), s);
    litter.setMatrixAt(i, m4.compose(ps, qt, sc));
  }
  litter.frustumCulled = false; litter.renderOrder = 21; scene.add(litter);

  const NK = 64;
  const kick = new THREE.InstancedMesh(shardGeo(3, 33, 0.03), litterMat, NK);
  kick.frustumCulled = false; kick.renderOrder = 23; scene.add(kick);
  const parts = Array.from({ length: NK }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), e: new THREE.Euler(), s: 0.05 }));
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < NK; i++) kick.setMatrixAt(i, zero);
  let kn = 0;
  out.kickUp = (x, z, dirx, dirz, n = 8) => {
    for (let i = 0; i < n; i++) {
      const p = parts[kn++ % NK]; p.life = 1.4 + Math.random() * 0.6;
      p.p.set(x + (Math.random() - 0.5) * 0.8, 0.1, z + (Math.random() - 0.5) * 0.8);
      p.v.set(dirx * 2 + (Math.random() - 0.5) * 2.5, 2.2 + Math.random() * 2.8, dirz * 2 + (Math.random() - 0.5) * 2.5);
      p.w.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6); p.s = 0.03 + Math.random() * 0.07;
    }
  };
  out.updateKick = dt => {
    let any = false;
    for (let i = 0; i < NK; i++) {
      const p = parts[i]; if (p.life <= 0) continue; any = true;
      p.life -= dt; p.v.y -= 9 * dt; p.p.addScaledVector(p.v, dt);
      if (p.p.y < 0.09) { p.p.y = 0.09; p.v.set(0, 0, 0); p.w.set(0, 0, 0); p.e.x = -Math.PI / 2; p.e.y = 0; }
      p.e.x += p.w.x * dt; p.e.y += p.w.y * dt; p.e.z += p.w.z * dt;
      const k = p.life > 0 ? p.s * Math.min(1, p.life * 3) : 0;
      qt.setFromEuler(p.e); sc.set(k, k * 0.7, k); kick.setMatrixAt(i, m4.compose(p.p, qt, sc));
    }
    if (any) kick.instanceMatrix.needsUpdate = true;
  };

  // ---------------- beam: lens -> obsidian
  const len = LENS_C.distanceTo(new THREE.Vector3(0, MONO_Y, 0));
  const bgeo = new THREE.CylinderGeometry(LENS_R * 0.97, 1.2, len, 64, 1, true);
  const beamU = sharedUniforms({ uBeam: { value: 0 } });
  const beam = new THREE.Mesh(bgeo, new THREE.ShaderMaterial({
    uniforms: beamU,
    vertexShader: `varying vec3 vW; varying vec3 vN; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec3 vW; varying vec3 vN; varying vec2 vUv; uniform float uBeam;
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float soft = pow(abs(dot(normalize(vN), V)), 1.4);
        float st = texture2D(uNoise, vec2(vUv.x*3.0, vUv.y*0.25 - uTime*0.02)).r;
        float st2 = texture2D(uNoise, vec2(vUv.x*11.0, vUv.y*0.6 - uTime*0.05)).g;
        float foc = 1.0 - vUv.y;                                  // 1 at the obsidian end
        float I = (0.25 + 0.9*st*st2*2.0) * soft * (0.10 + 0.9*foc*foc) * smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
        vec3 col = mix(vec3(0.12,1.0,0.46), vec3(0.6,1.0,0.85), foc*foc) * I * uBeam * 0.55;
        gl_FragColor = vec4(col, 0.0);
        ${TAIL}
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  }));
  beam.position.set(0, MONO_Y, 0).addScaledVector(AUR_DIR, len / 2);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), AUR_DIR);
  beam.frustumCulled = false; beam.renderOrder = 25; beam.visible = false; scene.add(beam);
  out.beam = beam; out.beamU = beamU;
  return out;
}

export { shardGeo, glassMaterial };
