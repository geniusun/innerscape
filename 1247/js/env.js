// sky, water (the mirror that shows the wrong time), field ridges, banks, far hills
import { THREE, G, GLSL_COMMON, GLSL_SKY, GLSL_SIL, commonUniforms, patch, groundH, rimU, fieldKind, RIDGES, ridgePoint, ridgeLen, BED, WELL, vnoise, fbm, h2, clamp, ss, SUN_AZ } from './core.js';

const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
export const MIRROR_LAYER = 1;
const mirrored = o => { o.layers.enable(MIRROR_LAYER); return o; };

// ------------------------------------------------------------ sky
export function buildSky(scene) {
  const mat = new THREE.ShaderMaterial({
    uniforms: commonUniforms({}), side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; }`,
    fragmentShader: GLSL_COMMON + GLSL_SKY + `varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir); d.y = abs(d.y); vec3 col;
  if (uUnder > .5) {
    // the same water, from the other side: noon comes through it
    vec2 p = d.xz / (d.y + .1) * 13.;
    float c = caustic(p * 3.), win = smoothstep(.12, .85, d.y);
    col = mix(vec3(.006, .022, .036), vec3(.05, .20, .27) + vec3(.6, .9, .85) * c * .7, win);
    col += vec3(.75, .95, .88) * pow(max(dot(d, uSunTop), 0.), 7.) * (.7 + c);
  } else col = skyTop(d);
  gl_FragColor = vec4(col, 1.);` + END + `}`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), mat);
  m.renderOrder = -10; m.frustumCulled = false;
  scene.add(m);
  return m;
}

// ------------------------------------------------------------ water
export const NRING = 10;
export function buildWater(scene, mirrorTex, groundTex) {
  const U = commonUniforms({
    uRefl: { value: mirrorTex }, uGround: { value: groundTex }, uRes: { value: new THREE.Vector2(1, 1) },
    uRings: { value: Array.from({ length: NRING }, () => new THREE.Vector4(0, 0, -99, 0)) },
    uRingB: { value: Array.from({ length: NRING }, () => new THREE.Vector4(0, 0, -1, 2)) },
    uFeet: { value: new THREE.Vector3(0, 0, 0) }, uCalm: { value: 1 }, uShake: { value: 0 },
    uCamR: { value: new THREE.Vector2(1, 0) }, uCamF: { value: new THREE.Vector2(0, -1) },
  });
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLSL_COMMON + GLSL_SKY + `
uniform sampler2D uRefl, uGround; uniform vec2 uRes, uCamR, uCamF; uniform vec4 uRings[${NRING}], uRingB[${NRING}]; uniform vec3 uFeet; uniform float uCalm, uShake;
varying vec3 vWorld;
void main(){
  vec3 toC = cameraPosition - vWorld; float dist = length(toC); vec3 V = toC / dist; vec2 p = vWorld.xz; vec3 col;
  if (distance(p, vec2(${WELL.x.toFixed(2)}, ${WELL.z.toFixed(2)})) < .52) discard;
  if (uUnder > .5) {
    float c = caustic(p);
    col = vec3(.012, .028, .038) + vec3(.12, .30, .30) * c * (.35 + .65 * smoothstep(70., 4., dist));
    col = mix(col, uFogC, fogF(dist));
  } else {
    vec2 g = vec2(0.);
    for (int i = 0; i < ${NRING}; i++) {
      vec4 r = uRings[i]; float age = uTime - r.z;
      if (r.w <= 0. || age < 0. || age > 16.) continue;
      vec4 b = uRingB[i]; vec2 dv = p - r.xy; float d = length(dv) + 1e-4; vec2 dr = dv / d;
      float x = d - age * b.w;
      float env = exp(-x * x / (.35 + age * .4));
      float sect = b.z < -.99 ? 1. : smoothstep(b.z, b.z + .3, dot(dr, b.xy));
      g += dr * (r.w * env * sect * exp(-age * .26) / (1. + d * .05) * sin(x * 5.2));
    }
    float far = 1. / (1. + dist * .05);
    vec2 w1 = texture2D(uNoise, p * .045 + uTime * vec2(.010, .006)).rg - .5, w2 = texture2D(uNoise, p * .19 - uTime * vec2(.013, .009)).rg - .5;
    g += (w1 * .026 + w2 * .012) * uCalm * far;
    g += (texture2D(uNoise, p * .06 + uTime * vec2(.07, .05)).rg - .5) * uShake * .11;      // the whole field shivers when the bell is struck
    vec2 fd = p - uFeet.xy;
    g += (texture2D(uNoise, p * .8 + uTime * vec2(.45, .31)).rg - .5) * exp(-dot(fd, fd) * .4) * uFeet.z * .55;
    vec3 n = normalize(vec3(-g.x, 1., -g.y));
    vec3 R = reflect(-V, n); R.y = abs(R.y) + .003; R = normalize(R);
    vec3 sky = skyBot(R);
    vec2 suv = gl_FragCoord.xy / uRes; suv.x = 1. - suv.x;
    suv += vec2(dot(g, uCamR) * .5, dot(g, uCamF) * 1.3) * clamp(6. / (dist + 4.), .12, 1.);
    suv = clamp(suv, .003, .997); vec2 px = 1.1 / uRes;
    vec4 sil = (texture2D(uRefl, suv + px * vec2(1., .5)) + texture2D(uRefl, suv + px * vec2(-.5, 1.)) + texture2D(uRefl, suv + px * vec2(-1., -.5)) + texture2D(uRefl, suv + px * vec2(.5, -1.))) * .25; sil.rgb *= sil.rgb;
    vec3 refl = mix(sky, sil.rgb, sil.a);
    float depth = .3 - texture2D(uGround, p / 102.4 + .5).r * .6;
    float shallow = smoothstep(.15, .0, depth);
    float F = mix(.91, 1., pow(1. - max(V.y, 0.), 5.));
    vec3 mud = vec3(.085, .065, .045) * (uAmbT + uL1c * .5 * max(uL1.y, 0.) + uL2c * .3);
    col = mix(mud, refl, F * (1. - shallow * .8));
    col = mix(col, uFogC, fogF(dist) * .8);
  }
  gl_FragColor = vec4(col, 1.);` + END + `}`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(104, 104).rotateX(-Math.PI / 2), mat);
  m.renderOrder = -5; m.frustumCulled = false;
  scene.add(m);
  // rings: a small pool, oldest one is reused
  let next = 0;
  const api = {
    mesh: m, U,
    ring(x, z, amp, speed = 2.2, dx = 0, dz = 0, cosSector = -1) {
      const i = next; next = (next + 1) % NRING;
      U.uRings.value[i].set(x, z, G.uTime.value, amp); U.uRingB.value[i].set(dx, dz, cosSector, speed);
    },
  };
  return api;
}

// ground height baked for the shoreline in the water shader
export function bakeGround() {
  const N = 512, d = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) d[j * N + i] = clamp((groundH((i + 0.5) / N * 102.4 - 51.2, (j + 0.5) / N * 102.4 - 51.2) + 0.3) / 0.6, 0, 1) * 255;
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

// ------------------------------------------------------------ the mirror image: dark shapes of whatever stands above the water
export function makeMirror(renderer) {
  const rt = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: true, samples: 0 });
  rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter; rt.texture.generateMipmaps = false;
  const vcam = new THREE.PerspectiveCamera();
  vcam.layers.set(MIRROR_LAYER);
  const f = new THREE.Vector3(), u = new THREE.Vector3(), t = new THREE.Vector3(), cc = new THREE.Color(0, 0, 0);
  return {
    rt, vcam,
    setSize(w, h) { rt.setSize(Math.max(8, w | 0), Math.max(8, h | 0)); },
    render(scene, camera) {
      camera.updateMatrixWorld();
      camera.getWorldDirection(f); u.set(0, 1, 0).applyQuaternion(camera.quaternion);
      vcam.position.set(camera.position.x, -camera.position.y, camera.position.z);
      vcam.up.set(u.x, -u.y, u.z);
      t.set(vcam.position.x + f.x, vcam.position.y - f.y, vcam.position.z + f.z); vcam.lookAt(t);
      vcam.fov = camera.fov; vcam.aspect = camera.aspect; vcam.near = camera.near; vcam.far = camera.far; vcam.updateProjectionMatrix();
      vcam.updateMatrixWorld();
      const prevT = renderer.getRenderTarget(), prevA = renderer.getClearAlpha(); renderer.getClearColor(cc);
      G.uSil.value = 1;
      renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear();
      renderer.render(scene, vcam);
      G.uSil.value = 0;
      renderer.setRenderTarget(prevT); renderer.setClearColor(cc, prevA);
    },
  };
}

// ------------------------------------------------------------ ridges + the tree's mound
export function buildGround(scene) {
  const pos = [], col = [], idx = [];
  const C = new THREE.Color();
  const shade = (x, y, z, d) => {
    const n = vnoise(x * 1.7, z * 1.7, 41), n2 = vnoise(x * 0.4, z * 0.4, 42);
    if (y < 0.03) C.setRGB(0.12, 0.095, 0.07);                                   // wet mud at the water line
    else if (d < 0.2 + n * 0.12) C.setRGB(0.30 + n * 0.07, 0.235 + n * 0.05, 0.155);  // trodden earth down the middle
    else C.setRGB(0.13 + n2 * 0.08, 0.23 + n * 0.08, 0.06);                       // short grass on the shoulders
    col.push(C.r, C.g, C.b);
  };
  const ACROSS = [-1.3, -0.9, -0.66, -0.46, -0.22, 0, 0.22, 0.46, 0.66, 0.9, 1.3];
  for (let i = 0; i < RIDGES.length; i++) {
    const L = ridgeLen(i), n = Math.ceil(L / 0.6), base = pos.length / 3;
    for (let k = 0; k <= n; k++) {
      const t = k / n * L;
      for (const a of ACROSS) { const p = ridgePoint(i, t, a); const y = groundH(p[0], p[1]); pos.push(p[0], y, p[1]); shade(p[0], y, p[1], Math.abs(a)); }
    }
    const W = ACROSS.length;
    for (let k = 0; k < n; k++) for (let j = 0; j < W - 1; j++) { const a = base + k * W + j, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c); }
  }
  // mound
  { const base = pos.length / 3, RN = 26, AN = 72;
    for (let j = 0; j <= RN; j++) for (let i = 0; i <= AN; i++) {
      const r = Math.pow(j / RN, 0.8) * 9.6, a = i / AN * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r, y = groundH(x, z);
      pos.push(x, y, z);
      const n = vnoise(x * 1.3, z * 1.3, 43), n2 = fbm(x * 0.5, z * 0.5, 3, 44);
      if (y < 0.03) C.setRGB(0.12, 0.095, 0.07);
      else if (r < 7.2 && n2 > 0.36) C.setRGB(0.25 + n * 0.08, 0.185 + n * 0.05, 0.12);    // leaf litter and bare earth in the shade
      else C.setRGB(0.12 + n * 0.07, 0.21 + n * 0.09, 0.06);
      col.push(C.r, C.g, C.b);
    }
    for (let j = 0; j < RN; j++) for (let i = 0; i < AN; i++) { const a = base + j * (AN + 1) + i, b = a + 1, c = a + AN + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  // make sure every face looks up (strips are wound by construction, but be safe for the mound/strips mix)
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, side: THREE.DoubleSide }), {
    albedo: `if (distance(vWorld.xz, vec2(${WELL.x.toFixed(2)}, ${WELL.z.toFixed(2)})) < .52) discard;
      diffuseColor.rgb *= (.55 + .7 * texture2D(uNoiseT, vWorld.xz * .23).g) * (.75 + .5 * texture2D(uNoiseT, vWorld.xz * 1.7).b) * mix(.5, 1., smoothstep(.0, .1, vWorld.y));`, key: 'ground', bump: 0.05, bumpScale: 0.8,
  });
  const m = mirrored(new THREE.Mesh(g, mat)); m.receiveShadow = true;
  scene.add(m);
  return m;
}

// ------------------------------------------------------------ banks: terraces of rapeseed and green, bamboo on top
export function buildBanks(scene) {
  const AN = 200, RN = 100, pos = [], col = [], idx = [], C = new THREE.Color();
  for (let j = 0; j <= RN; j++) for (let i = 0; i <= AN; i++) {
    const r = 40.5 + Math.pow(j / RN, 1.1) * 88, a = i / AN * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r;
    let y = groundH(x, z); const u = rimU(x, z), kind = fieldKind(x, z);
    const n = vnoise(x * 0.5, z * 0.5, 51), n2 = vnoise(x * 0.11, z * 0.11, 52);
    if (kind === 3) { const lump = fbm(x * 0.11, z * 0.11, 3, 53), tl = ss(42, 47, u); y += (0.5 + lump * 2.5) * tl; const sh = 0.55 + lump * 0.9; C.setRGB((0.05 + n * 0.035) * sh, (0.13 + n2 * 0.06) * sh, 0.045 * sh); }
    else {
      const f = u < 6 ? 0 : ((u - 6) / 9) % 1;
      if (y < 0.05) C.setRGB(0.12, 0.095, 0.07);
      else if (f > 0.7) C.setRGB(0.13 + n * 0.05, 0.24 + n * 0.07, 0.07);                                             // terrace faces: grass
      else if (kind === 0) C.setRGB(0.74 - n2 * 0.12, 0.60 - n2 * 0.05, 0.03 + n * 0.04);                              // rapeseed, seen from far
      else if (kind === 1) C.setRGB(0.17 + n * 0.05, 0.33 + n2 * 0.08, 0.08);
      else C.setRGB(0.30 + n * 0.06, 0.22 + n * 0.05, 0.14);
    }
    pos.push(x, y, z); col.push(C.r, C.g, C.b);
  }
  for (let j = 0; j < RN; j++) for (let i = 0; i < AN; i++) { const a = j * (AN + 1) + i, b = a + 1, c = a + AN + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }), {
    albedo: `diffuseColor.rgb *= .70 + .6 * texture2D(uNoiseT, vWorld.xz * .31).b;`, key: 'bank',
  });
  const m = mirrored(new THREE.Mesh(g, mat));
  scene.add(m);
  return m;
}

// ------------------------------------------------------------ far hills: three paper-thin layers, each paler than the one in front
export function buildHills(scene) {
  const pos = [], aux = [], idx = [];
  const LAY = [[97, 15, 60, -1], [260, 40, 61, 0], [420, 78, 62, 1], [640, 128, 63, 2]];
  for (const [R, H, seed, k] of LAY) {
    const N = k < 0 ? 96 : 220, base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R, w = i % N;
      // the valley runs north-south: hills stand closer and taller to east and west, and it opens to the south
      const side = 0.42 + 0.58 * Math.pow(Math.abs(Math.sin(a)), 1.5);
      const h = k < 0 ? H + 5 : H * side * (0.45 + 1.1 * fbmP(w / N * 7, seed, 7)) + vnoise(w * 0.9, 0, seed + 5) * 2.2;
      pos.push(x, k < 0 ? 4.5 : -6, z, x, h, z); aux.push(k, 0, k, 1);
    }
    for (let i = 0; i < N; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  function fbmP(x, s, per) { let v = 0, a = 0.5, f = 1; for (let i = 0; i < 4; i++) { v += a * vnoise(x * f, 0.5, s + i * 3, per * f); a *= 0.5; f *= 2; } return v; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aux', new THREE.Float32BufferAttribute(aux, 2)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: commonUniforms({}), side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aux; varying vec3 vWorld; varying vec2 vAux; void main(){ vAux = aux; vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLSL_COMMON + `#define SILK 1.\nvarying vec3 vWorld; varying vec2 vAux;
void main(){
  float back = .5 - .5 * dot(normalize(vWorld.xz), normalize(uL1.xz));
  float a = atan(vWorld.x, vWorld.z);
  if (vAux.x < -.5) {
    // the tree line round the fields: bamboo plumes and round crowns, cut out of a strip
    float u = a * 15.2789;                       // 96 repeats of the noise round the circle
    float top = .30 + .34 * texture2D(uNoise, vec2(u * .021, .3)).r + .22 * texture2D(uNoise, vec2(u * .083, .6)).g + .12 * texture2D(uNoise, vec2(u * .33, .1)).b;
    if (vAux.y > top) discard;
    float k = vAux.y / top;
    float tx = texture2D(uNoise, vec2(u * .25, vAux.y * 1.6)).r;
    vec3 base = mix(vec3(.022, .055, .022), vec3(.10, .20, .05), k * k * (.5 + tx));
    vec3 col = base * (uAmbT * 1.3 + uAmbB * .4 + uL1c * mix(.25, .7, back) * (.3 + .7 * k) + uL2c * .3 * (1. - k));
    col = mix(col, uFogC, fogF(distance(vWorld, cameraPosition)));
    gl_FragColor = vec4(col, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
    if (uSil > .5) { if (vWorld.y < 0.) discard; gl_FragColor = vec4(sqrt(mix(uSilC, uSilFogC, .12)), 1.); }
    return;
  }
  float tx = texture2D(uNoise, vec2(a * (2.2 + vAux.x), vWorld.y * .012)).r * .6 + texture2D(uNoise, vec2(a * 9., vWorld.y * .05)).g * .4;
  vec3 base = mix(vec3(.045, .11, .055), vec3(.07, .13, .10), vAux.x * .5) * (.55 + .9 * tx);
  vec3 col = base * (uAmbT * 1.2 + uAmbB * .4 + uL1c * mix(.25, .62, back) + uL2c * .12);
  col = mix(col, uFogC, fogF(distance(vWorld, cameraPosition)));
  gl_FragColor = vec4(col, 1.);` + END + GLSL_SIL + `}`,
  });
  const m = mirrored(new THREE.Mesh(g, mat)); m.frustumCulled = false;
  scene.add(m);
  return m;
}
export { SUN_AZ, h2 };
