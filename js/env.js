// sky, ground, far ridges, boulders, spindrift, post
import { THREE, G, COMMON, COMMON_V, TAIL, sharedUniforms, SUN, WIND, LOW, rng, fbm, weld, makeShadowMaterial } from './core.js';

export function terrainH(x, z) {
  const r = Math.hypot(x, z);
  if (r < 170) return 5.6 * Math.exp(-(x * x + (z - 92) * (z - 92)) / 338);
  const k = Math.min(1, (r - 170) / 520); const e = k * k * (3 - 2 * k);
  return e * (fbm(x * 0.0021 + 3.1, z * 0.0021 - 1.7, 4, 3) * 70 - 22) + e * fbm(x * 0.011, z * 0.011, 3, 8) * 6;
}

export function buildEnv(scene, feet = []) {
  // ---------------- sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    uniforms: sharedUniforms(),
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position*2500.0 + cameraPosition, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        vec3 c = skyBase(d);
        float sd = max(dot(d, SUN), 0.0);
        c += SUNC * (smoothstep(0.99955, 0.9998, sd)*7.0 + pow(sd, 1400.0)*1.5 + pow(sd, 90.0)*0.07);
        // wind-combed cirrus
        vec2 cuv = d.xz / (abs(d.y) + 0.16);
        vec2 wv = vec2(dot(cuv, WINDV), dot(cuv, vec2(-WINDV.y, WINDV.x)));
        float cl = texture2D(uNoise, wv*vec2(0.035, 0.11) + vec2(uTime*0.0012, 0.0)).r*0.65
                 + texture2D(uNoise, wv*vec2(0.11, 0.33) + vec2(uTime*0.002, 0.3)).g*0.35;
        cl = smoothstep(0.50, 0.82, cl) * smoothstep(0.02, 0.22, d.y);
        vec3 cc = mix(vec3(0.82,0.88,0.98), vec3(1.0,0.84,0.66), pow(sd, 1.5)) * (0.2+0.8*uDim);
        c = mix(c, cc, cl*0.5);
        // aurora band, north
        float az = atan(d.x, -d.z);
        float azM = smoothstep(1.75, 0.5, abs(az));
        float wob = texture2D(uNoise, vec2(az*0.11 + uTime*0.0015, 0.31)).r;
        float e = d.y - (0.085 + 0.17*wob*wob + 0.02*sin(az*2.3 + 1.0));
        float rays = texture2D(uNoise, vec2(az*1.1 + uTime*0.003, 0.72 + uTime*0.0007)).g;
        rays = (0.12 + 0.88*smoothstep(0.3, 0.75, rays)) * (0.45 + 0.9*texture2D(uNoise, vec2(az*7.0 - uTime*0.004, 0.41)).r);
        float prof = mix(exp(-e*e/0.00045), exp(-max(e,0.0)/(0.03 + mix(0.025, 0.11*rays, uAur))), step(0.0, e));
        float fine = texture2D(uNoise, vec2(az*5.0 - uTime*0.002, 0.13)).r;
        vec3 ac = mix(vec3(0.20,1.0,0.48), vec3(0.22,0.55,1.0), smoothstep(0.02, 0.34, e));
        c += ac * prof * mix(0.55 + 0.45*rays, rays, uAur) * (0.55+0.45*fine) * azM * (0.62 + uAur*1.35) * step(0.0, d.y);
        gl_FragColor = vec4(c, 1.0);
        ${TAIL}
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: true,
  }));
  sky.frustumCulled = false; sky.renderOrder = -100;
  scene.add(sky);

  // ---------------- ground (polar grid, dense near the centre)
  const RINGS = LOW ? 70 : 110, SEG = LOW ? 96 : 160;
  const pos = [], idx = [];
  pos.push(0, 0, 0);
  for (let i = 1; i <= RINGS; i++) {
    const r = 3 * (Math.pow(1.0665, i * 110 / RINGS) - 1) + i * 110 / RINGS * 0.9;
    for (let j = 0; j < SEG; j++) {
      const a = j / SEG * Math.PI * 2 + (i % 2) * Math.PI / SEG;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      pos.push(x, terrainH(x, z), z);
    }
  }
  for (let j = 0; j < SEG; j++) idx.push(0, 1 + (j + 1) % SEG, 1 + j);
  for (let i = 1; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = 1 + (i - 1) * SEG + j, b = 1 + (i - 1) * SEG + (j + 1) % SEG, c = a + SEG, d = b + SEG;
    idx.push(a, b, c, b, d, c);
  }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  gg.setIndex(idx); gg.computeVertexNormals();
  const groundMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms(),
    vertexShader: `varying vec3 vW; varying vec3 vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec3 vW; varying vec3 vN;
      float hB(vec2 p){ return texture2D(uNoise, p*0.029).r; }
      float hC(vec2 p){ return texture2D(uNoise, p*0.21 + 0.37).r; }
      float hF(vec2 p){ return texture2D(uNoise, p*1.3).r; }
      void main(){
        vec2 p = vW.xz;
        vec3 Vv = cameraPosition - vW; float dist = length(Vv); vec3 V = Vv/dist;
        float near = 1.0 - smoothstep(40.0, 160.0, dist), close = 1.0 - smoothstep(8.0, 30.0, dist);
        vec4 a = texture2D(uNoise, p*0.0037);
        vec4 b = texture2D(uNoise, p*0.029);
        vec4 c = texture2D(uNoise, p*0.21 + 0.37);
        vec4 f = texture2D(uNoise, p*1.3);
        vec2 ws = vec2(dot(p, WINDV), dot(p, vec2(-WINDV.y, WINDV.x)));
        vec4 s = texture2D(uNoise, ws*vec2(0.017, 0.075) + b.rg*0.05);
        float crk = texture2D(uNoise, p*0.023 + b.gr*0.03).a;
        float crk2 = texture2D(uNoise, p*0.15 + c.rg*0.04).a;
        float crackL = 1.0 - smoothstep(0.0, 0.030, crk);
        float crackS = (1.0 - smoothstep(0.0, 0.07, crk2)) * smoothstep(0.42, 0.6, b.g) * near;
        // relief from central differences (no screen-space derivatives: stable under MSAA)
        vec2 g = vec2(hB(p+vec2(1.0,0.0)) - hB(p-vec2(1.0,0.0)), hB(p+vec2(0.0,1.0)) - hB(p-vec2(0.0,1.0))) * 0.5 * 0.55;
        g += vec2(hC(p+vec2(0.12,0.0)) - hC(p-vec2(0.12,0.0)), hC(p+vec2(0.0,0.12)) - hC(p-vec2(0.0,0.12))) / 0.24 * 0.075 * near;
        if (close > 0.0) g += vec2(hF(p+vec2(0.02,0.0)) - hF(p-vec2(0.02,0.0)), hF(p+vec2(0.0,0.02)) - hF(p-vec2(0.0,0.02))) / 0.04 * 0.011 * close;
        vec3 N = normalize(normalize(vN) + vec3(-g.x, 0.0, -g.y));
        // wind-worn pale rock
        vec3 alb = mix(vec3(0.235,0.225,0.22), vec3(0.43,0.395,0.345), smoothstep(0.2, 0.8, b.g*0.6 + c.g*0.4));
        alb = mix(alb, vec3(0.50,0.40,0.28), smoothstep(0.55, 0.85, s.r)*0.45);
        alb = mix(alb, vec3(0.17,0.175,0.19), smoothstep(0.62, 0.9, s.g)*0.5);
        alb *= 0.80 + 0.40*f.g*near;
        // thin frost: hollows, the lee of every bump, cracks
        float lee = dot(g, WINDV);
        float fr = a.r*0.45 + (1.0-b.r)*0.50 + c.b*0.22 + (f.b-0.5)*0.35*near - s.g*0.22 + lee*1.1;
        fr = smoothstep(0.40, 0.60, fr);
        fr = max(fr, max(crackL*0.9, crackS*0.75));
        alb *= 1.0 - smoothstep(0.03, 0.0, abs(crk-0.045))*0.35*(1.0-fr);
        vec3 frostC = vec3(0.60,0.655,0.74) * (0.9 + 0.2*f.r);
        alb = mix(alb, frostC, fr*0.92);
        float ndl = max(dot(N, SUN), 0.0);
        vec3 col = alb * (SUNC*ndl + ambient(N)*0.8);
        // frost glitter
        vec3 H = normalize(V + SUN);
        float nh = max(dot(N, H), 0.0);
        float gl = texture2D(uNoise, p*13.0 + V.xz*2.0).b * texture2D(uNoise, p*5.3 - V.zx*1.3).b;
        gl = smoothstep(0.52, 0.60, gl) * fr * pow(nh, 5.0) * smoothstep(70.0, 5.0, dist);
        col += SUNC * gl * 3.0;
        col += SUNC * fr * pow(nh, 60.0) * 0.20;
        col += alb * redSpill(vW, N);
        col = applyFog(col, vW);
        gl_FragColor = vec4(col, 1.0);
        ${TAIL}
      }`,
  });
  const ground = new THREE.Mesh(gg, groundMat); ground.frustumCulled = false; ground.renderOrder = -50;
  scene.add(ground);

  // ---------------- far ridges (two hazy layers)
  for (let L = 0; L < 2; L++) {
    const R = 1500 + L * 500, n = 240, p = [], lay = [], ix = [];
    for (let j = 0; j <= n; j++) {
      const a = j / n * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
      const jj = j % n;
      let h = 40 + (fbm(Math.cos(a) * 3.2 + L * 9, Math.sin(a) * 3.2, 5, 40 + L) - 0.42) * (330 + L * 260);
      h += Math.pow(fbm(jj * 0.09 + L * 5, 0.5, 3, 60), 2.0) * 120;
      h = Math.max(h, 12);
      p.push(x, -30, z, x, h, z); lay.push(0, 1);
      if (j < n) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(lay, 1));
    g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: sharedUniforms({ uL: { value: L } }),
      vertexShader: `attribute float aT; varying float vT; varying vec3 vW; void main(){ vT=aT; vW=position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`,
      fragmentShader: COMMON + /* glsl */`
        varying float vT; varying vec3 vW; uniform float uL;
        void main(){
          vec3 d = normalize(vW - cameraPosition);
          vec3 hz = skyBase(normalize(vec3(d.x, 0.02, d.z)));
          float sunSide = 0.5 + 0.5*dot(normalize(d.xz), normalize(SUN.xz));
          vec3 ridge = mix(vec3(0.27,0.36,0.52), vec3(0.50,0.46,0.46), sunSide*0.6) * (0.25+0.75*uDim);
          float n = texture2D(uNoise, vec2(atan(d.z,d.x)*3.0, vW.y*0.004)).r;
          ridge = mix(ridge, vec3(0.86,0.88,0.93)*(0.25+0.75*uDim), smoothstep(0.45,0.75, n + vT*0.35)*0.5);
          float haze = mix(0.50, 0.70, uL) + (1.0-vT)*0.3;
          gl_FragColor = vec4(mix(ridge, hz, clamp(haze,0.0,1.0)), 1.0);
          ${TAIL}
        }`,
      side: THREE.DoubleSide,
    }));
    m.frustumCulled = false; m.renderOrder = -90 + L * -1;
    scene.add(m);
  }

  // ---------------- boulders & wind-carved outcrops
  const r = rng(2024);
  let bg = new THREE.IcosahedronGeometry(1, 5);
  bg = weld(bg);
  {
    const p = bg.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n1 = fbm(v.x * 1.3 + 5, v.y * 1.3 + v.z * 0.9, 3, 11), n2 = fbm(v.z * 1.7 - 2, v.y * 2.1 + v.x, 3, 23);
      let s = 0.78 + n1 * 0.5 + n2 * 0.2;
      // planar breaks and wind-cut faces
      const cut = (nx, ny, nz, d) => { const l = Math.hypot(nx, ny, nz), t = (v.x * nx + v.y * ny + v.z * nz) / l; if (t > 0.25) s = Math.min(s, d / t); };
      cut(0.5, 0.62, 0.6, 0.80); cut(-0.7, 0.3, -0.64, 0.78); cut(0, 1, 0.1, 0.70); cut(0.9, 0.2, -0.4, 0.84); cut(-0.3, 0.5, 0.85, 0.82); cut(-0.8, 0.45, 0.3, 0.76); cut(0.2, 0.7, -0.7, 0.80);
      v.multiplyScalar(s); v.y *= 0.72;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    bg.computeVertexNormals();
  }
  const rockMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms(),
    vertexShader: /* glsl */`
      varying vec3 vW; varying vec3 vN;
      void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position,1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 N0 = normalize(vN);
        vec3 V = normalize(cameraPosition - vW);
        vec3 bw = abs(N0); bw = bw*bw; bw /= (bw.x+bw.y+bw.z);
        vec4 t1 = texture2D(uNoise, vW.zy*0.31)*bw.x + texture2D(uNoise, vW.xz*0.31)*bw.y + texture2D(uNoise, vW.xy*0.31)*bw.z;
        vec4 t2 = texture2D(uNoise, vW.zy*1.9)*bw.x + texture2D(uNoise, vW.xz*1.9)*bw.y + texture2D(uNoise, vW.xy*1.9)*bw.z;
        float strata = texture2D(uNoise, vec2(vW.y*0.9 + t1.r*0.5, 0.37 + (vW.x+vW.z)*0.01)).g;
        float h = t1.r*0.16 + t2.r*0.008 + strata*0.04 - (1.0-smoothstep(0.0,0.05,t1.a))*0.03;
        vec3 N = bumpN(N0, vW, h);
        vec3 alb = mix(vec3(0.21,0.20,0.20), vec3(0.45,0.41,0.35), smoothstep(0.3,0.7,strata));
        alb = mix(alb, vec3(0.50,0.39,0.27), smoothstep(0.55,0.8,t1.g)*0.45);
        alb *= 0.75 + 0.5*t2.g;
        alb *= 1.0 - (1.0-smoothstep(0.0,0.05,t1.a))*0.5;
        float fr = smoothstep(0.72, 0.95, N.y + (t1.b-0.5)*0.5) * 0.9 + smoothstep(0.55, 0.95, dot(N.xz, WINDV)*0.7 + t2.b*0.5)*0.45;
        alb = mix(alb, vec3(0.60,0.655,0.74), clamp(fr,0.0,1.0)*0.85);
        float ao = mix(0.45, 1.0, smoothstep(-0.1, 0.9, vW.y)) ;
        float ndl = max(dot(N, SUN), 0.0);
        vec3 col = alb*(SUNC*ndl*1.05 + ambient(N)*ao);
        vec3 H = normalize(V+SUN);
        col += SUNC*clamp(fr,0.0,1.0)*pow(max(dot(N,H),0.0), 30.0)*0.15;
        col += alb*redSpill(vW, N);
        col = applyFog(col, vW);
        gl_FragColor = vec4(col,1.0);
        ${TAIL}
      }`,
  });
  const spots = [];
  const NB = LOW ? 60 : 110;
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const windAng = Math.atan2(-WIND.y, WIND.x);
  const colliders = [];
  for (let i = 0; i < NB; i++) {
    let x, z, rad, tries = 0;
    do {
      const a = r() * Math.PI * 2; rad = 34 + Math.pow(r(), 2.1) * 520;
      x = Math.cos(a) * rad; z = Math.sin(a) * rad; tries++;
    } while (tries < 20 && ((Math.abs(x) < 34 && z > 20 && z < 132) || spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 7)));
    spots.push([x, z]);
    const big = r() < 0.16, yard = r() < 0.3;
    const s = big ? 3 + r() * 4.5 : 0.35 + Math.pow(r(), 2) * 2.2;
    const far = rad > 165 ? 1.6 : 1;
    sc.set(s * (yard ? 2.4 + r() * 1.5 : 0.8 + r() * 0.6), s * (0.55 + r() * 0.6), s * (0.8 + r() * 0.5)).multiplyScalar(far);
    eu.set((r() - 0.5) * 0.4, yard ? windAng + (r() - 0.5) * 0.3 : r() * 6.28, (r() - 0.5) * 0.3);
    qt.setFromEuler(eu);
    ps.set(x, terrainH(x, z) + sc.y * 0.12, z);
    spots[i].m = new THREE.Matrix4().compose(ps, qt, sc);
    spots[i].near = rad < 165;
    if (rad < 200 && s > 0.6) colliders.push({ x, z, r: Math.max(sc.x, sc.z) * 0.62 });
  }
  feet.forEach(f => {
    const sp = [f[0], f[1]];
    sp.m = new THREE.Matrix4().compose(ps.set(f[0], 0.08, f[1]), qt.setFromEuler(eu.set(0.1, f[0] * 1.7, -0.08)), sc.set(0.62, 0.98, 0.55));
    sp.near = true; spots.push(sp); colliders.push({ x: f[0], z: f[1], r: 0.7 });
  });
  const rocks = new THREE.InstancedMesh(bg, rockMat, spots.length);
  spots.forEach((s, i) => rocks.setMatrixAt(i, s.m));
  rocks.frustumCulled = false; scene.add(rocks);
  const nearSpots = spots.filter(s => s.near);
  const shadowMat = makeShadowMaterial();
  const rockSh = new THREE.InstancedMesh(bg, shadowMat, nearSpots.length);
  nearSpots.forEach((s, i) => rockSh.setMatrixAt(i, s.m));
  rockSh.frustumCulled = false; rockSh.renderOrder = -20; scene.add(rockSh);

  // ---------------- spindrift: frost dust running low over the ground
  const ND = LOW ? 220 : 520;
  const dg = new THREE.InstancedBufferGeometry();
  dg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  dg.setIndex([0, 1, 2, 0, 2, 3]);
  const seed = new Float32Array(ND * 4); for (let i = 0; i < ND * 4; i++) seed[i] = r();
  dg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
  dg.instanceCount = ND;
  const driftU = sharedUniforms({ uWind: G.uWind, uDriftT: { value: 0 } });
  const drift = new THREE.Mesh(dg, new THREE.ShaderMaterial({
    uniforms: driftU,
    vertexShader: COMMON_V + /* glsl */`
      attribute vec4 aSeed; uniform float uDriftT, uWind; varying vec2 vUv; varying float vA;
      void main(){
        const float E = 70.0;
        vec2 base = aSeed.xy*E + WINDV*uDriftT*(5.0+aSeed.z*7.0);
        vec2 c = cameraPosition.xz + mod(base - cameraPosition.xz, E) - E*0.5;
        float y = 0.04 + pow(aSeed.w, 3.0)*1.6 + 0.05*sin(uTime*1.3 + aSeed.z*40.0) + moundH(c);
        vec3 center = vec3(c.x, y, c.y);
        vec3 along = vec3(WINDV.x, 0.0, WINDV.y);
        vec3 toCam = normalize(cameraPosition - center);
        vec3 side = normalize(cross(along, toCam));
        float len = 1.2 + aSeed.z*2.6, wid = 0.035 + aSeed.w*0.05;
        vec3 w = center + along*position.x*len + side*(position.y-0.5)*wid*2.0;
        vUv = vec2(position.x, position.y*2.0-1.0);
        float dc = length(c - cameraPosition.xz);
        vA = smoothstep(E*0.5, E*0.3, dc) * smoothstep(1.5, 5.0, dc) * (0.25+0.75*uWind) * (0.3+0.7*uDim);
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0);
      }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec2 vUv; varying float vA;
      void main(){
        float a = (1.0-vUv.x*vUv.x)*(1.0-vUv.y*vUv.y);
        vec3 col = vec3(0.9,0.94,1.0)*a*a*vA*0.16;
        gl_FragColor = vec4(col, 0.0);
        ${TAIL}
      }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  }));
  drift.frustumCulled = false; drift.renderOrder = 30; scene.add(drift);

  return { colliders, shadowMat, driftU };
}

// ---------------- post: HDR target + bloom + grade
export function makePost(renderer) {
  const gl = renderer.getContext();
  const ok = renderer.capabilities.isWebGL2 !== false && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  if (!ok) return null;
  const mk = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, o));
  const main = mk(4, 4, { depthBuffer: true, stencilBuffer: true, samples: LOW ? 0 : 4 });
  const b = [mk(4, 4), mk(4, 4), mk(4, 4), mk(4, 4), mk(4, 4), mk(4, 4)];
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  tri.frustumCulled = false;
  const sc = new THREE.Scene(); sc.add(tri);
  const vs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const bright = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      vec3 pick(vec2 o){ vec3 c = min(texture2D(t, vUv + o*px).rgb, vec3(24.0)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(1.0, 2.2, l); }
      void main(){ gl_FragColor = vec4((pick(vec2(-1.,-1.))+pick(vec2(1.,-1.))+pick(vec2(-1.,1.))+pick(vec2(1.,1.)))*0.25, 1.0); }`,
  });
  const blur = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
      void main(){ vec3 c = texture2D(t, vUv).rgb*0.227;
        c += (texture2D(t, vUv+d*1.385).rgb + texture2D(t, vUv-d*1.385).rgb)*0.316;
        c += (texture2D(t, vUv+d*3.231).rgb + texture2D(t, vUv-d*3.231).rgb)*0.0703;
        gl_FragColor = vec4(c,1.0); }`,
  });
  const comp = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, uTime: G.uTime, uAsp: { value: 1 } },
    vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t, b1, b2, b3; uniform float uTime, uAsp;
      void main(){
        vec3 c = texture2D(t, vUv).rgb;
        vec3 bl = texture2D(b1, vUv).rgb*0.5 + texture2D(b2, vUv).rgb*0.45 + texture2D(b3, vUv).rgb*0.4;
        c += bl*0.30;
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(lum), c, 1.14);
        c = max(c, 0.0); c = pow(c, vec3(1.10)) * 1.07;
        vec2 q = (vUv-0.5)*vec2(min(uAsp,1.6)/1.6, 1.0);
        c *= 1.0 - smoothstep(0.25, 0.95, length(q)*1.25)*0.42;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float n = fract(sin(dot(vUv*vec2(1021.0,733.0) + fract(uTime)*37.0, vec2(12.9898,78.233)))*43758.5453);
        gl_FragColor.rgb += (n-0.5)*0.022;
      }`,
  });
  let W = 0, H = 0;
  const pass = (mat, target) => { tri.material = mat; renderer.setRenderTarget(target); renderer.render(sc, cam); };
  return {
    setSize(w, h) {
      W = w; H = h; main.setSize(w, h);
      let bw = w >> 1, bh = h >> 1;
      for (let i = 0; i < 3; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); b[i * 2].setSize(bw, bh); b[i * 2 + 1].setSize(bw, bh); }
      comp.uniforms.uAsp.value = w / h;
    },
    render(scene, camera) {
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      let src = main.texture;
      for (let i = 0; i < 3; i++) {
        const A = b[i * 2], B = b[i * 2 + 1];
        if (i === 0) { bright.uniforms.t.value = src; bright.uniforms.px.value.set(1 / W, 1 / H); pass(bright, A); }
        else { blur.uniforms.t.value = src; blur.uniforms.d.value.set(0, 0); pass(blur, A); }
        blur.uniforms.t.value = A.texture; blur.uniforms.d.value.set(1 / A.width, 0); pass(blur, B);
        blur.uniforms.t.value = B.texture; blur.uniforms.d.value.set(0, 1 / A.height); pass(blur, A);
        src = A.texture;
      }
      comp.uniforms.t.value = main.texture; comp.uniforms.b1.value = b[0].texture; comp.uniforms.b2.value = b[2].texture; comp.uniforms.b3.value = b[4].texture;
      pass(comp, null);
    },
  };
}
