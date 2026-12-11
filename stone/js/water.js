// 出水石 · the water once it has left the stone: three thin runs over the moss, the pool at the stone's foot, the bead at the front of the run, vapour, and small catches of light
import { THREE, G, GL, END, U_, LOW, groundH, clamp, ss, lerp, rng } from './core.js';

const WATER_FRAG = /* glsl */`
// thin clear water: looking down you see what it lies on, looking along it you see the sky
vec4 waterCol(vec3 p, vec2 flow, float k){
  vec3 v = normalize(cameraPosition - p);
  vec2 uv = p.xz * 2.2 - flow * uTime * .55;
  vec2 nn = (texture2D(uNoise, uv * .6).rg + texture2D(uNoise, uv * 1.4 + .4).gr - 1.) * .11 * k;
  vec3 n = normalize(vec3(nn.x, 1., nn.y));
  float fr = .03 + .97 * pow(1. - max(dot(n, v), 0.), 5.);
  vec3 rd = reflect(-v, n);
  float lit = termLit(p) * texture2D(uShade, p.xz / 96. + .5).r;
  vec3 sky = skyCol(rd); sky = mix(sky, vec3(dot(sky, vec3(.3, .5, .2))), .45);
  vec3 c = sky * .9 + uSunC * pow(max(dot(rd, uSun), 0.), 180.) * lit * 4.;
  float cau = caustic(p.xz * 2.4) * lit * uGlow;
  c += vec3(1., .95, .75) * cau * .5;
  return vec4(c, clamp(fr * 1.15 + .13 + cau * .25, 0., .93));
}`;

// ------------------------------------------------------------ the three runs
export function buildStreams(scene, n) {
  const MAXP = 150, list = [];
  for (let k = 0; k < n; k++) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(MAXP * 2 * 3), sd = new Float32Array(MAXP * 2 * 4), idx = [];
    for (let i = 0; i < MAXP - 1; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    const bp = new THREE.BufferAttribute(pos, 3), bs = new THREE.BufferAttribute(sd, 4);
    g.setAttribute('position', bp); g.setAttribute('aS', bs); g.setIndex(idx); g.setDrawRange(0, 0);
    const Us = U_({ uReach: { value: 0 }, uW: { value: 1 } });
    const m = new THREE.ShaderMaterial({
      uniforms: Us, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: GL + `attribute vec4 aS; uniform float uReach, uW; varying vec3 vW; varying vec3 vS; varying vec2 vF;
        void main(){ float w = (.105 - .05 * clamp(aS.x / 30., 0., 1.)) * uW * smoothstep(uReach + .05, uReach - .9, aS.x) + .012;
          vec3 p = position; p.xz += aS.zw * aS.y * w; p.y = groundH(p.xz) + .014;
          vW = p; vS = vec3(aS.x, aS.y, w); vF = vec2(aS.w, -aS.z); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: GL + WATER_FRAG + `varying vec3 vW; varying vec3 vS; varying vec2 vF; uniform float uReach;
        void main(){ if (vS.x > uReach) discard;
          float a = smoothstep(1., .55, abs(vS.y)) * smoothstep(uReach, uReach - .12, vS.x);
          vec4 wc = waterCol(vW, vF, 1.); gl_FragColor = vec4(fogged(wc.rgb, vW), a * wc.a);` + END + `}`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
    list.push({ mesh, U: Us, set(pts) {
      const np = Math.min(MAXP, pts.length);
      for (let i = 0; i < np; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(np - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
        for (let s = 0; s < 2; s++) { const o = (i * 2 + s); pos[o * 3] = pts[i][0]; pos[o * 3 + 1] = 0; pos[o * 3 + 2] = pts[i][1]; sd[o * 4] = i * 0.5; sd[o * 4 + 1] = s ? 1 : -1; sd[o * 4 + 2] = nx; sd[o * 4 + 3] = nz; }
      }
      bp.needsUpdate = true; bs.needsUpdate = true; g.setDrawRange(0, (np - 1) * 6);
    } });
  }
  return list;
}

// ------------------------------------------------------------ still-ish water: the basin on the stone, the shallow pool where the three runs come down
export function buildPool(scene, x, y, z, rad, wob, lie) {
  const g = new THREE.CircleGeometry(1, 28); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + wob * (Math.sin(a * 3 + 1) * 0.5 + Math.sin(a * 5 + 2) * 0.3); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  const m = new THREE.ShaderMaterial({
    uniforms: U_({ uLie: { value: lie ? 1 : 0 } }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: GL + `varying vec3 vW; varying float vR; uniform float uLie; void main(){ vR = length(position.xz); vec4 w = modelMatrix * vec4(position, 1.); if (uLie > .5) w.y = groundH(w.xz) + .016; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GL + WATER_FRAG + `varying vec3 vW; varying float vR;
      void main(){ vec4 wc = waterCol(vW, vec2(.3, .2), .7 + uFlow * .6); gl_FragColor = vec4(fogged(wc.rgb, vW), smoothstep(1.15, .8, vR) * wc.a);` + END + `}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.scale.setScalar(rad); mesh.renderOrder = 3; scene.add(mesh);
  return mesh;
}

// ------------------------------------------------------------ the bead at the very front of the long run
export function buildBead(scene) {
  const g = new THREE.SphereGeometry(1, 20, 12);
  const m = new THREE.ShaderMaterial({
    uniforms: U_({ uTell: { value: 0 } }), transparent: true,
    vertexShader: `varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal / vec3(1., .42, 1.)); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GL + `varying vec3 vW, vN; uniform float uTell;
      void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        float fr = .05 + .95 * pow(1. - max(dot(n, v), 0.), 3.);
        vec3 rd = reflect(-v, n);
        vec3 c = mix(vec3(.05, .09, .05), skyCol(rd) * 1.15, fr);
        c += vec3(1.) * pow(max(dot(rd, normalize(vec3(-.3, .9, -.25))), 0.), 40.) * (.7 + .8 * uTell);
        float lit = termLit(vW) * texture2D(uShade, vW.xz / 96. + .5).r;
        c += uSunC * pow(max(dot(rd, uSun), 0.), 60.) * lit * 3.;
        gl_FragColor = vec4(fogged(c, vW), .55 + .45 * fr);` + END + `}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 4; scene.add(mesh);
  return { mesh, U: m.uniforms, put(x, z, s) { mesh.position.set(x, groundH(x, z) + 0.035 * s, z); mesh.scale.set(0.13 * s, 0.055 * s, 0.13 * s); } };
}

// ------------------------------------------------------------ soft points: vapour off sunned wet moss (kind 0), a catch of light on something not yet met (kind 1), a falling drop (kind 2)
export function buildPoints(scene) {
  const N = LOW ? 150 : 240, pos = new Float32Array(N * 3), dat = new Float32Array(N * 4), g = new THREE.BufferGeometry();
  const bp = new THREE.BufferAttribute(pos, 3), bd = new THREE.BufferAttribute(dat, 4); bp.setUsage(THREE.DynamicDrawUsage); bd.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', bp); g.setAttribute('aD', bd);
  const Us = U_({ uPx: { value: 1 } });
  const m = new THREE.ShaderMaterial({
    uniforms: Us, transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    vertexShader: `attribute vec4 aD; uniform float uPx; varying vec4 vD; varying vec3 vW;
      void main(){ vD = aD; vW = position; vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aD.x * uPx * 720. / max(.3, -mv.z); if (aD.y <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: GL + `varying vec4 vD; varying vec3 vW;
      void main(){ vec2 q = gl_PointCoord - .5; float r = length(q) * 2.; if (r > 1.) discard;
        vec3 v = normalize(vW - cameraPosition); float a; vec3 c;
        if (vD.z < .5) { float back = pow(max(dot(v, uSun), 0.), 3.); a = (1. - r) * (1. - r) * vD.y * (.16 + .5 * back); c = mix(vec3(.95, .97, 1.), vec3(1.6, 1.3, .95), back) * (.75 + .5 * uGlow); c = fogged(c, vW); }
        else if (vD.z < 1.5) { float s = max(0., 1. - r * 3.) + max(0., 1. - abs(q.x) * 28.) * max(0., 1. - abs(q.y) * 3.2) * .6 + max(0., 1. - abs(q.y) * 28.) * max(0., 1. - abs(q.x) * 3.2) * .6; a = s * vD.y; c = vec3(1.25, 1.2, 1.05); }
        else { a = smoothstep(1., .3, r) * vD.y * .8; c = skyCol(vec3(0., 1., 0.)) * 1.1; }
        gl_FragColor = vec4(c, a);` + END + `}`,
  });
  const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; scene.add(mesh);
  const P = Array.from({ length: N }, () => ({ on: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, size: 1, kind: 0, a: 1 }));
  let cur = 0;
  return {
    U: Us, N,
    spawn(kind, x, y, z, vx, vy, vz, size, life, a = 1) { const p = P[cur]; cur = (cur + 1) % N; Object.assign(p, { on: 1, kind, x, y, z, vx, vy, vz, size, life, t: 0, a }); return p; },
    update(dt) {
      for (let i = 0; i < N; i++) {
        const p = P[i];
        if (p.on) { p.t += dt; if (p.t > p.life) p.on = 0; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.kind === 2) p.vy -= 9 * dt; if (p.kind === 0) { p.vy *= 1 - dt * 0.5; p.size += dt * 0.12; } }
        const f = p.t / p.life, env = p.kind === 1 ? Math.pow(Math.sin(Math.PI * clamp(f, 0, 1)), 2) : Math.min(1, f * 5) * (1 - f);
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; dat[i * 4] = p.size; dat[i * 4 + 1] = p.on ? env * p.a : 0; dat[i * 4 + 2] = p.kind;
      }
      bp.needsUpdate = true; bd.needsUpdate = true;
    },
  };
}
