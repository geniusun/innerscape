// Innerscape 001 · shared core: config, uniforms, noise, GLSL chunks
import * as THREE from '../vendor/three.module.js';
export { THREE };

const q = new URLSearchParams(location.search);
export const QUERY = q;
export const SHOT = q.get('shot');
export const TOUCH = q.has('touch') || (!SHOT && (matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0));
export const LOW = q.has('low') || (TOUCH && !q.has('high'));

// ---- world constants
export const SUN = new THREE.Vector3(0.93, 0.37, 0.10).normalize();   // low side light, ~21° elevation
export const WIND = new THREE.Vector2(-0.86, 0.5).normalize();        // wind direction on xz
export const MONO_Y = 28.5;                                             // monolith centre height (bottom ≈ 20m)
export const AUR_DIR = new THREE.Vector3(0, 0.42, -1).normalize();    // towards the aurora
export const LENS_C = new THREE.Vector3(0, MONO_Y, 0).addScaledVector(AUR_DIR, 62);
export const RUG_R = 22;

// ---- shared uniforms (same objects referenced by every material)
export const G = {
  uTime: { value: 0 },
  uDim: { value: 1 },      // world light multiplier (drops during the climax)
  uAur: { value: 0 },      // aurora boost
  uGlow: { value: 0 },     // obsidian inner glow
  uWind: { value: 1 },
  uNoise: { value: null },
};

// ---- rng / noise (JS side)
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function h2(x, y, s) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177);
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}
const sm = t => t * t * (3 - 2 * t);
export function vnoise(x, y, s = 0, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
  const w = period ? (v => ((v % period) + period) % period) : (v => v);
  const a = h2(w(xi), w(yi), s), b = h2(w(xi + 1), w(yi), s), c = h2(w(xi), w(yi + 1), s), d = h2(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
export function fbm(x, y, oct = 4, s = 0) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += a * vnoise(x * f, y * f, s + i * 17); a *= 0.5; f *= 2.03; }
  return v;
}

// ---- tileable noise texture: R,G = fbm, B = fine grain, A = voronoi edge distance
function makeNoiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4);
  const tfbm = (x, y, base, s) => {
    let v = 0, a = 0.5, f = base, n = 0;
    for (let i = 0; i < 5; i++) { v += a * vnoise(x * f / N, y * f / N, s + i * 7, f); n += a; a *= 0.5; f *= 2; }
    return v / n;
  };
  const C = 12, r = rng(77), pts = [];
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) pts.push([(i + 0.15 + r() * 0.7) / C * N, (j + 0.15 + r() * 0.7) / C * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    data[o] = Math.min(255, Math.max(0, (tfbm(x, y, 4, 1) - 0.5) * 1.7 + 0.5) * 255);
    data[o + 1] = Math.min(255, Math.max(0, (tfbm(x, y, 8, 91) - 0.5) * 1.7 + 0.5) * 255);
    data[o + 2] = vnoise(x * 96 / N, y * 96 / N, 5, 96) * 0.7 * 255 + h2(x, y, 9) * 0.3 * 255;
    // voronoi F2-F1 over wrapped neighbour cells
    const ci = Math.floor(x / N * C), cj = Math.floor(y / N * C);
    let f1 = 1e9, f2 = 1e9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = (ci + di + C) % C, jj = (cj + dj + C) % C, p = pts[jj * C + ii];
      let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y);
      dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy);
      const d = Math.hypot(dx, dy);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    data[o + 3] = Math.min(255, (f2 - f1) / (N / C) * 1.6 * 255);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
G.uNoise.value = makeNoiseTexture();

// ---- GLSL shared chunk
const v3 = v => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
export const COMMON_V = /* glsl */`
const vec3 SUN = ${v3(SUN)};
const vec2 WINDV = vec2(${WIND.x.toFixed(4)},${WIND.y.toFixed(4)});
const vec3 MONO = vec3(0.0, ${MONO_Y.toFixed(1)}, 0.0);
uniform float uTime, uDim, uAur, uGlow;
uniform sampler2D uNoise;
#define SUNC (vec3(1.0,0.78,0.54)*3.5*uDim)
float moundH(vec2 p){ vec2 d = p - vec2(0.0, 92.0); return 5.6*exp(-dot(d,d)/338.0); }
vec3 spectrum(float h){ return 0.5+0.5*cos(6.28318*(h-vec3(0.0,0.33,0.67))); }
float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.0);
  float sd = max(dot(d, SUN), 0.0);
  vec3 hor = vec3(0.50,0.62,0.80), mid = vec3(0.22,0.39,0.70), zen = vec3(0.06,0.15,0.42);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.26, h));
  c = mix(c, zen, smoothstep(0.18, 0.95, h));
  float low = 1.0 - smoothstep(0.0, 0.45, h);
  c += vec3(0.62,0.36,0.12) * pow(sd, 4.0) * low * 0.75;
  c += vec3(1.0,0.74,0.42) * pow(sd, 40.0) * 0.6;
  // green cast of the aurora on the northern horizon
  c += vec3(0.05,0.30,0.14) * uAur * low * smoothstep(0.2, 1.0, -d.z);
  return c * (0.10 + 0.90*uDim);
}
float fogAmt(float dist){ float x = max(dist-35.0, 0.0)*0.0019; return 1.0-exp(-pow(x, 1.1)); }
vec3 applyFog(vec3 c, vec3 wpos){
  vec3 v = wpos - cameraPosition; float d = length(v);
  return mix(c, skyBase(normalize(vec3(v.x, 0.02*d, v.z))), fogAmt(d));
}
vec3 ambient(vec3 N){
  return mix(vec3(0.30,0.27,0.24), vec3(0.30,0.45,0.80), 0.5+0.5*N.y) * (0.12+0.88*uDim);
}
// red light spilled by the glowing obsidian
vec3 redSpill(vec3 P, vec3 N){
  vec3 L = MONO - P; float d2 = dot(L,L);
  return vec3(1.0,0.07,0.03) * uGlow * 420.0/(d2+120.0) * max(dot(N, normalize(L)), 0.0);
}
`;
export const COMMON = COMMON_V + /* glsl */`
vec3 bumpN(vec3 N, vec3 P, float h){
  vec3 dpx = dFdx(P), dpy = dFdy(P); float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx); float det = dot(dpx, r1);
  return normalize(abs(det)*N - sign(det)*(hx*r1 + hy*r2));
}
`;
export const TAIL = /* glsl */`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
export const sharedUniforms = (extra = {}) => Object.assign({
  uTime: G.uTime, uDim: G.uDim, uAur: G.uAur, uGlow: G.uGlow, uNoise: G.uNoise,
}, extra);

// weld duplicate vertices so normals come out smooth
export function weld(geo) {
  const pos = geo.attributes.position, map = new Map(), idx = [], out = [];
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 1e4)}_${Math.round(pos.getY(i) * 1e4)}_${Math.round(pos.getZ(i) * 1e4)}`;
    let j = map.get(k);
    if (j === undefined) { j = out.length / 3; map.set(k, j); out.push(pos.getX(i), pos.getY(i), pos.getZ(i)); }
    idx.push(j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.setIndex(idx);
  return g;
}

// projected planar shadow (stencil so overlaps never double-darken)
export function makeShadowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: sharedUniforms(),
    vertexShader: COMMON_V + /* glsl */`
      varying vec3 vW;
      void main(){
        vec4 w = vec4(position,1.0);
        #ifdef USE_INSTANCING
          w = instanceMatrix * w;
        #endif
        w = modelMatrix * w;
        float hgt = max(w.y - 0.03, 0.0);
        w.xz -= SUN.xz * hgt / SUN.y; w.y = 0.03;
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec3 vW;
      void main(){
        float f = fogAmt(length(vW - cameraPosition));
        vec3 tint = mix(vec3(0.34,0.44,0.66), vec3(1.0), clamp(f*1.3 + (1.0-uDim)*0.8, 0.0, 1.0));
        gl_FragColor = vec4(tint, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp, side: THREE.DoubleSide,
  });
}
