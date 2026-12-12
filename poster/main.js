// 小满的 Innerscape — poster (f): one straight cut up a spring mountain, noon light only on that line.
import * as THREE from '../vendor/three.module.js';

const Q = new URLSearchParams(location.search);
const qf = (k, d) => parseFloat(Q.get(k) || d);
const SCALE = qf('s', 1);
const W = Math.round(1080 * SCALE), H = Math.round(1920 * SCALE);
const NFRAMES = parseInt(Q.get('n') || '12');
const LINE = ['整座山', '只有这一条是直的'];

// ---------- utils ----------
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(20261212);
const rr = (a, b) => a + (b - a) * R();
function hash2(x, y) { let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y, o = 4) { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return s; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.cur = [0, 0]; }
  v(p, n, c, uv) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.uv.push(uv ? uv[0] : this.cur[0], uv ? uv[1] : this.cur[1]); }
  tri(a, b, c, n, ca, cb, cc) { this.v(a, n, ca); this.v(b, n, cb || ca); this.v(c, n, cc || ca); }
  quad(a, b, c, d, col) { // a,b,c,d counter-clockwise; flat normal
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; const n = [nx / l, ny / l, nz / l];
    this.tri(a, b, c, n, col); this.tri(a, c, d, n, col);
  }
  box(x0, x1, y0, y1, z0, z1, col, topCol) {
    const P = (x, y, z) => [x, y, z];
    this.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), topCol || col); // top
    this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), col);           // bottom
    this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), col);           // +z
    this.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), col);           // -z
    this.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), col);           // +x
    this.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), col);           // -x
  }
  // extrude a convex polygon (x,y pairs, counter-clockwise seen from +z) from z0 to z1
  extr(poly, z0, z1, col, frontCol) {
    const n = poly.length;
    for (let i = 1; i < n - 1; i++) {
      this.tri([poly[0][0], poly[0][1], z1], [poly[i][0], poly[i][1], z1], [poly[i + 1][0], poly[i + 1][1], z1], [0, 0, 1], frontCol || col);
      this.tri([poly[0][0], poly[0][1], z0], [poly[i + 1][0], poly[i + 1][1], z0], [poly[i][0], poly[i][1], z0], [0, 0, -1], col);
    }
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; this.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], col); }
  }
  // cylinder along arbitrary axis from A to B
  cyl(A, B, r0, r1, seg, col, capCol) {
    const ax = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]); const len = ax.length(); ax.normalize();
    const t = Math.abs(ax.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(ax, t).normalize(), w = new THREE.Vector3().crossVectors(ax, u);
    const pt = (base, r, a) => [base[0] + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r, base[1] + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r, base[2] + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r];
    const nn = a => [u.x * Math.cos(a) + w.x * Math.sin(a), u.y * Math.cos(a) + w.y * Math.sin(a), u.z * Math.cos(a) + w.z * Math.sin(a)];
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832;
      const p00 = pt(A, r0, a0), p01 = pt(A, r0, a1), p10 = pt(B, r1, a0), p11 = pt(B, r1, a1);
      this.v(p00, nn(a0), col); this.v(p10, nn(a0), col); this.v(p11, nn(a1), col);
      this.v(p00, nn(a0), col); this.v(p11, nn(a1), col); this.v(p01, nn(a1), col);
      if (capCol) { this.tri(B, p11, p10, [ax.x, ax.y, ax.z], capCol); this.tri(A, p00, p01, [-ax.x, -ax.y, -ax.z], capCol); }
    }
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); return g; }
}

// ---------- world layout ----------
// The cut runs along x = 0 from the foot (+z) to the summit at z = SZ. Sun sits in the plane of the cut.
const SZ = -300, MH = qf('mh', 208), ML = qf('ml', 140), PAD = 10, CUTW = qf('cw', 3.3);
const SUN_EL = qf('el', 72) * Math.PI / 180;
const SUN = new THREE.Vector3(0, Math.sin(SUN_EL), -Math.cos(SUN_EL)).normalize();
const HPAD = MH * Math.exp(-PAD / ML);
function groundH(x, z) {
  const r = Math.hypot(x, z - SZ);
  let h = Math.min(MH * Math.exp(-r / ML), HPAD);
  const off = smooth(7, 55, Math.abs(x)) * smooth(14, 60, r);
  h += (fbm(x * 0.011 + 3.1, z * 0.011 + 8.2, 4) - 0.5) * 85 * off;
  h += 30 * Math.exp(-(Math.pow(x + 88, 2) + Math.pow(z + 262, 2)) / 2600) - 16 * Math.exp(-(Math.pow(x - 70, 2) + Math.pow(z + 230, 2)) / 1800);
  h += Math.max(0, x) * 0.10 * off - Math.max(0, -x) * 0.06 * off;   // right shoulder higher than left       // shoulders and gullies away from the cut
  h += (fbm(x * 0.06, z * 0.06, 3) - 0.5) * 5 * off;
  const far = smooth(30, 110, Math.abs(x));
  h = Math.max(h, far * (150 * Math.exp(-(Math.pow(x - 190, 2) * .5 + Math.pow(z + 620, 2)) / 30000) + (fbm(x * 0.02, z * 0.02, 3) - .5) * 26));
  h = Math.max(h, far * (165 * Math.exp(-(Math.pow(x + 210, 2) * .5 + Math.pow(z + 760, 2)) / 36000) + (fbm(x * 0.02 + 9, z * 0.02, 3) - .5) * 26));                 // falls away behind
  return h;
}

// ---------- renderer ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(qf('fov', 50), W / H, 1, 9000);
const CAM = new THREE.Vector3(qf('cx', 1.5), 0, qf('cz', 95));
CAM.y = groundH(CAM.x, CAM.z) + qf('cy', 36);
const LOOK = new THREE.Vector3(qf('lx', 0), qf('ly', 118), SZ);
camera.position.copy(CAM); camera.lookAt(LOOK); camera.updateMatrixWorld();

// ---------- shared GLSL ----------
const U = {
  sunDir: { value: SUN }, camPos: { value: CAM }, lightVP: { value: new THREE.Matrix4() }, shadowMap: { value: null },
  shTexel: { value: new THREE.Vector2() }, beamK: { value: qf('beam', 0.00030) }, fogK: { value: qf('fog', 0.0011) },
  sunI: { value: qf('sun', 7.5) }, ambI: { value: qf('amb', 0.58) },
};
const LIT = `
uniform vec3 sunDir, camPos; uniform mat4 lightVP; uniform sampler2D shadowMap; uniform vec2 shTexel; uniform float beamK, fogK, sunI, ambI;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec2(7.1,3.3); a*=.5; } return s; }
// the tear in the cloud lets the sun down onto the cut and nowhere else
float cutMask(vec3 p){
  float w = ${(CUTW + 1.2).toFixed(2)};
  float m = 1.-smoothstep(w, w+3.4, abs(p.x));
  m *= smoothstep(${(SZ - 20).toFixed(1)}, ${(SZ - 8).toFixed(1)}, p.z);
  float r = length(p.xz - vec2(0., ${SZ.toFixed(1)}));
  m = max(m, 1.-smoothstep(22.,33.,r));
  return m;
}
float shadowAt(vec3 p){
  vec4 l = lightVP*vec4(p,1.); vec3 s = l.xyz/l.w*.5+.5;
  if (s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 1.;
  float a = 0.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) a += step(s.z-0.0006, texture2D(shadowMap, s.xy+vec2(float(i),float(j))*shTexel).r);
  return a/9.;
}
vec3 shade(vec3 alb, vec3 n, vec3 p, float ao, float wrap){
  float m = cutMask(p); float sh = m>0.005 ? shadowAt(p+n*0.05) : 0.;
  float ndl = clamp((dot(n,sunDir)+wrap)/(1.+wrap),0.,1.);
  if (wrap > .4) sh *= .18+.82*smoothstep(.34,.62,noise(p.xy*2.7+p.zx*2.1));
  vec3 sun = vec3(1.,.95,.84)*sunI*ndl*sh*m;
  vec3 amb = mix(vec3(.05,.07,.06), vec3(.40,.56,.74), n.y*.5+.5)*ao*ambI;
  amb += vec3(.62,.72,.86)*ambI*ao*0.9*pow(clamp(dot(n, normalize(vec3(-.35,.75,-.55)))*.5+.5,0.,1.),2.);   // the brighter side of the overcast
  amb += vec3(.70,.56,.32)*0.8*exp(-abs(p.x)/7.)*ao*smoothstep(${(SZ - 20).toFixed(1)}, ${(SZ).toFixed(1)}, p.z); // bounce off the lit cut
  return alb*(sun+amb);
}
float beamLen(vec3 d, float t){
  float dx = abs(d.x)<1e-5 ? 1e-5 : d.x; float wB = 8.;
  float a = (-wB-camPos.x)/dx, b = (wB-camPos.x)/dx;
  float t0 = max(min(a,b),0.), t1 = min(max(a,b),t);
  if (d.z<0.) t1 = min(t1, (${(SZ - 16).toFixed(1)}-camPos.z)/d.z);
  if (d.y>0.) t1 = min(t1, (620.-camPos.y)/d.y);
  float my = camPos.y + d.y*(t0+t1)*.5;
  return max(t1-t0,0.)*mix(.10, 1., smoothstep(${(HPAD - 10).toFixed(1)}, ${(HPAD + 150).toFixed(1)}, my));
}
vec3 fogged(vec3 c, vec3 p){
  vec3 v = p-camPos; float t = length(v); vec3 d = v/t;
  float hgt = exp(-max(p.y,0.)/160.);
  float f = 1.-exp(-t*fogK*(.55+.9*hgt));
  c = mix(c, vec3(.105,.150,.165), f);
  float wsp = fbm(p.xz*0.011 + vec2(p.y*0.035, 4.)); float band = exp(-pow((p.y-78.-40.*noise(p.xz*0.004))/30.,2.));
  wsp = wsp*.75 + .25*fbm(p.xz*0.05 + vec2(p.y*0.09, 1.));
  float mist = smoothstep(.46,.74,wsp)*band*(1.-exp(-t*0.006))*smoothstep(10.,40.,abs(p.x));
  c = mix(c, vec3(.33,.40,.42), mist*.55);
  c += vec3(1.,.93,.78)*1.0*(1.-exp(-beamLen(d,t)*beamK));
  return c;
}`;
const VS = `
varying vec3 vP, vN, vC; varying vec2 vUv; varying vec3 vI;
void main(){
  vec4 wp = vec4(position,1.);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    wp = instanceMatrix*wp; n = mat3(instanceMatrix)*n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vI = instanceColor;
  #else
    vI = vec3(1.);
  #endif
  wp = modelMatrix*wp; vP = wp.xyz; vN = normalize(mat3(modelMatrix)*n); vC = color; vUv = uv;
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;
const mat = (frag, opt = {}) => new THREE.ShaderMaterial(Object.assign({ uniforms: U, vertexShader: VS, vertexColors: true, fragmentShader: LIT + `varying vec3 vP, vN, vC, vI; varying vec2 vUv;` + frag }, opt));

// ---------- sky ----------
{
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position.z = gl_Position.w*0.99999; }`,
    fragmentShader: LIT + `varying vec3 vD;
    void main(){
      vec3 d = normalize(vD); vec3 c;
      float dy = max(d.y, 0.012);
      float t = (620.-camPos.y)/dy; vec3 p = camPos + d*t;
      // cloud deck
      vec2 wq = p.xz + 160.*vec2(fbm(p.xz*0.003), fbm(p.xz*0.003+7.));
      float n1 = fbm(wq*0.0016 + vec2(2.,5.)), n2 = fbm(wq*0.006 + vec2(9.,1.)), n3 = fbm(wq*0.021 + vec2(1.,4.));
      float ax = atan(d.x, -d.z), ay = asin(d.y);
      float off = length(vec2((ax + (n1-.5)*.10)/${qf('tw', 0.115).toFixed(3)}, (ay-${qf('ty', 0.368).toFixed(3)})/${qf('th', 0.064).toFixed(3)})) + (fbm(vec2(ax,ay)*9.+3.)-.5)*1.5 + (fbm(vec2(ax,ay)*31.)-.5)*.7;
      float gap = 1.-smoothstep(.70,.90,off);
      float edge = exp(-max(off-.85,0.)/.38) * (1.-smoothstep(.43,.50,ay));
            float cd = n1*.5+n2*.32+n3*.18;
      vec3 cloud = mix(vec3(.022,.028,.036), vec3(.22,.25,.28), smoothstep(.30,.74,cd));
      cloud *= .8+.5*smoothstep(.35,.7,n3);
      float lip = fbm(vec2(ax,ay)*46.+11.); cloud += vec3(1.,.95,.86)*3.0*edge*edge*(.12+1.3*lip*lip)*(.55+.45*smoothstep(.40,.33,ay));                 // lit lips of the tear
      float mu = max(dot(d,sunDir),0.);
      vec3 blue = mix(vec3(.42,.68,1.0), vec3(.12,.34,.90), smoothstep(0.25,.55,d.y))*1.15 + vec3(1.,.9,.7)*pow(mu,6.)*1.2;
      c = mix(cloud, blue, gap);
      float far = 1.-exp(-t*0.00016);
      c = mix(c, vec3(.10,.15,.20), far*(1.-gap*.95));
      c = mix(c, vec3(.10,.15,.19), smoothstep(0.06,-0.01,d.y));
      c += pow(gap,3.)*vec3(1.,.96,.86)*1.5*exp(-abs(ax)/.045);
      c += vec3(1.,.94,.80)*2.2*(1.-exp(-beamLen(d,4000.)*beamK))*(1.-smoothstep(.40,.50,d.y));
      gl_FragColor = vec4(c,1.);
    }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), m); s.frustumCulled = false; s.renderOrder = -1; s.userData.noShadow = true; scene.add(s);
}

// ---------- terrain ----------
{
  const NX = 300, NZ = 330, X0 = -520, X1 = 520, Z0 = -760, Z1 = 140;
  const pos = new Float32Array((NX + 1) * (NZ + 1) * 3), nor = new Float32Array((NX + 1) * (NZ + 1) * 3), col = new Float32Array((NX + 1) * (NZ + 1) * 3);
  // finer columns near the cut
  const xs = []; for (let i = 0; i <= NX; i++) { const u = i / NX * 2 - 1; xs.push(Math.sign(u) * Math.pow(Math.abs(u), 2.2) * X1); }
  let k = 0;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = xs[i], z = Z0 + (Z1 - Z0) * j / NZ, h = groundH(x, z);
    const e = 1.2, nx = groundH(x - e, z) - groundH(x + e, z), nz = groundH(x, z - e) - groundH(x, z + e), l = Math.hypot(nx, 2 * e, nz);
    pos[k] = x; pos[k + 1] = h; pos[k + 2] = z; nor[k] = nx / l; nor[k + 1] = 2 * e / l; nor[k + 2] = nz / l; col[k] = col[k + 1] = col[k + 2] = 1; k += 3;
  }
  const idx = []; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((NX + 1) * (NZ + 1) * 2), 2)); g.setIndex(idx);
  const m = mat(`
    void main(){
      vec3 n = normalize(vN);
      float ax = abs(vP.x);
      float inCut = (1.-smoothstep(${(CUTW - 0.5).toFixed(2)}, ${(CUTW + 0.9).toFixed(2)}, ax + (noise(vP.xz*0.7)-.5)*1.2)) * step(${SZ.toFixed(1)}-12., vP.z);
      float r = length(vP.xz - vec2(0., ${SZ.toFixed(1)}));
      inCut = max(inCut, 1.-smoothstep(23.,28., r + (noise(vP.xz*0.5)-.5)*4.));
      float g1 = fbm(vP.xz*0.9), g2 = noise(vP.xz*7.), g3 = noise(vP.xz*23.);
      vec3 floorC = mix(vec3(.030,.034,.018), vec3(.055,.075,.028), g1);          // needle litter and moss under the trees
      vec3 earth = mix(vec3(.13,.095,.06), vec3(.30,.23,.15), g1*.55+g2*.45);        // trodden earth
      earth = mix(earth, vec3(.55,.45,.30), step(.72,g3)*.5);                    // wood chips
      earth = mix(earth, vec3(.10,.16,.05), smoothstep(.55,.8,noise(vP.xz*1.7+5.))*smoothstep(1.3,2.8,ax)*.8); // spring grass creeping in at the edges
      vec3 farC = mix(vec3(.022,.05,.026), vec3(.05,.10,.04), fbm(vP.xz*0.11)) * (.55+.9*noise(vP.xz*0.6)); // unbroken canopy, far off
      float dist = length(vP - camPos);
      vec3 alb = mix(floorC, earth, inCut);
      float ao = mix(.35, 1., inCut);
      alb = mix(alb, farC, smoothstep(520.,640.,dist)*(1.-inCut)); ao = mix(ao, .8, smoothstep(520.,640.,dist));
      vec3 c = shade(alb, n, vP, ao, 0.);
      gl_FragColor = vec4(fogged(c, vP),1.);
    }`);
  const t = new THREE.Mesh(g, m); t.frustumCulled = false; scene.add(t);
}

// ---------- trees ----------
function treeGeo(seed) {
  const g = new Geo(), r = rng(seed);
  for (let i = 0; i < 5; i++) { const a0 = i / 5 * 6.2832, a1 = (i + 1) / 5 * 6.2832; g.v([Math.cos(a0) * .014, 0, Math.sin(a0) * .014], [Math.cos(a0), 0, Math.sin(a0)], [-1, 0, 0], [0, 0]); g.v([0, 0.97, 0], [0, 1, 0], [-1, 1, 0], [0, 0]); g.v([Math.cos(a1) * .014, 0, Math.sin(a1) * .014], [Math.cos(a1), 0, Math.sin(a1)], [-1, 0, 0], [0, 0]); }
  for (let i = 0; i < 8; i++) { const a0 = i / 8 * 6.2832, a1 = (i + 1) / 8 * 6.2832, rb = .1; g.v([Math.cos(a0) * rb, .14, Math.sin(a0) * rb], [Math.cos(a0)*.8, .6, Math.sin(a0)*.8], [.12, .3, .5], [0, 0]); g.v([0, 0.99, 0], [0, 1, 0], [.3, 1, .5], [0, 0]); g.v([Math.cos(a1) * rb, .14, Math.sin(a1) * rb], [Math.cos(a1)*.8, .6, Math.sin(a1)*.8], [.12, .3, .5], [0, 0]); }
  const NW = 24;
  for (let k = 0; k < NW; k++) {
    const f = k / (NW - 1), y = 0.13 + 0.86 * Math.pow(f, 0.95);
    const L = (0.205 * Math.pow(1 - f, 0.8) + 0.02) * (0.85 + 0.3 * r());
    const nb = f < 0.55 ? 9 : (f < 0.85 ? 7 : 5), a0 = r() * 6.2832;
    for (let j = 0; j < nb; j++) {
      const a = a0 + j / nb * 6.2832 + (r() - .5) * .5, l = L * (0.72 + .56 * r()), droop = 0.5 * l * (1 - f * 0.5), wd = l * 0.46, rd = r();
      const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx, yy = y + (r() - .5) * 0.02;
      const n = [dx * 0.5, 0.866, dz * 0.5];
      const P0 = [0, yy, 0], P1 = [dx * l * .5, yy - droop * .3, dz * l * .5], P2 = [dx * l, yy - droop + l * .1, dz * l];
      const r0L = [P0[0] - px * wd * .2, P0[1], P0[2] - pz * wd * .2], r0R = [P0[0] + px * wd * .2, P0[1], P0[2] + pz * wd * .2];
      const mL = [P1[0] - px * wd, P1[1] - wd * .25, P1[2] - pz * wd], mR = [P1[0] + px * wd, P1[1] - wd * .25, P1[2] + pz * wd];
      const yf = f;
      g.v(r0L, n, [0, yf, rd], [-1, 0]); g.v(mL, n, [.5, yf, rd], [-1, .5]); g.v(r0R, n, [0, yf, rd], [1, 0]);
      g.v(r0R, n, [0, yf, rd], [1, 0]); g.v(mL, n, [.5, yf, rd], [-1, .5]); g.v(mR, n, [.5, yf, rd], [1, .5]);
      g.v(mL, n, [.5, yf, rd], [-1, .5]); g.v(P2, n, [1, yf, rd], [0, 1]); g.v(mR, n, [.5, yf, rd], [1, .5]);
      g.v(r0L, n, [0, yf, rd], [-1, 0]); g.v(P1, n, [.5, yf, rd], [0, .5]); g.v(mL, n, [.5, yf, rd], [-1, .5]);  // keel so branches read from the side
    }
  }
  return g.build();
}
function leafGeo(seed) {
  const g = new Geo(), r = rng(seed);
  for (let i = 0; i < 5; i++) { const a0 = i / 5 * 6.2832, a1 = (i + 1) / 5 * 6.2832; g.v([Math.cos(a0) * .02, 0, Math.sin(a0) * .02], [Math.cos(a0), 0, Math.sin(a0)], [-1, 0, 0], [0, 0]); g.v([0, 0.6, 0], [0, 1, 0], [-1, 1, 0], [0, 0]); g.v([Math.cos(a1) * .02, 0, Math.sin(a1) * .02], [Math.cos(a1), 0, Math.sin(a1)], [-1, 0, 0], [0, 0]); }
  const lobes = []; for (let i = 0; i < 6; i++) lobes.push([(r() - .5) * .3, .5 + r() * .32, (r() - .5) * .3, .17 + r() * .09]);
  lobes.push([0, .62, 0, .26]);
  for (let i = 0; i < 150; i++) {
    const lb = lobes[i % lobes.length], th = r() * 6.2832, ph = Math.acos(1 - r() * 1.25), sr = lb[3] * (0.75 + r() * .3);
    const ox = Math.sin(ph) * Math.cos(th), oy = Math.cos(ph), oz = Math.sin(ph) * Math.sin(th);
    const c = [lb[0] + ox * sr, lb[1] + oy * sr * .9, lb[2] + oz * sr];
    const n = new THREE.Vector3(ox, oy + .7, oz).normalize(), t = new THREE.Vector3(-oz, 0, ox).normalize(); if (t.lengthSq() < .5) t.set(1, 0, 0);
    const b = new THREE.Vector3().crossVectors(n, t), rad = .05 + r() * .04, rd = r(), yf = Math.min(1, Math.max(0, (c[1] - .3) / .6)), outer = 2 + Math.min(1, Math.hypot(c[0], c[2]) / .34 * .5 + yf * .5);
    const P = a => [c[0] + (t.x * Math.cos(a) + b.x * Math.sin(a)) * rad, c[1] + (t.y * Math.cos(a) + b.y * Math.sin(a)) * rad, c[2] + (t.z * Math.cos(a) + b.z * Math.sin(a)) * rad];
    const nn = [n.x, n.y, n.z];
    for (let k = 0; k < 6; k++) { const a0 = k / 6 * 6.2832, a1 = (k + 1) / 6 * 6.2832; g.v(c, nn, [outer, yf, rd], [0, 0]); g.v(P(a0), nn, [outer, yf, rd], [Math.cos(a0), Math.sin(a0)]); g.v(P(a1), nn, [outer, yf, rd], [Math.cos(a1), Math.sin(a1)]); }
  }
  return g.build();
}
const treeMat = mat(`
  void main(){
    vec3 alb; float ao; vec3 n = normalize(vN);
    if (vC.x < -0.5) { alb = vec3(.07,.05,.04); ao = .5; }
    else if (vC.x > 1.5) {
      float o = vC.x-2.;
      if (noise(vUv*5.5+vC.z*40.) < .40 || length(vUv) > .9) discard;
      alb = vI*(.35+.65*o)*(.7+.6*noise(vP.xz*1.7+vP.y))*(.75+.5*vC.z);
      ao = mix(.06, 1.1, vC.y*vC.y)*mix(.25,1.,o);
    }
    else {
      float e = abs(vUv.x), hs = hash(vec2(floor(vUv.y*22.), floor(vC.z*57.)));
      float twig = abs(fract(vUv.y*15. - e*2.2 + vC.z*3.) - .5);
      float env = (0.55+0.45*hs);
      if (e > env || (e > 0.10 && twig > 0.30 - e*0.10)) discard;
      alb = vI * mix(.5, 1.0, vC.x);
      alb = mix(alb, alb*vec3(1.45,1.6,1.0)+vec3(.004,.010,0.), smoothstep(.55,1.,vC.x)); alb *= .7+.6*vC.z;   // this year's growth at the tips
      alb *= .75+.5*noise(vP.xz*2.3);
      ao = mix(.04, 1.15, pow(smoothstep(0.0,1.,vC.y),1.6)) * mix(.22, 1., vC.x) * (.6+.6*hash(vec2(vC.z*31., vC.y*17.)));
    }
    vec3 c = shade(alb, n, vP, ao, .45);
    float m = cutMask(vP);
    vec3 vd = normalize(vP-camPos);
    c += alb*vec3(1.,.95,.6)*sunI*.9*m*ao*pow(max(dot(vd,sunDir),0.),2.)*shadowAt(vP+sunDir*1.5);   // needles lit through from behind
    gl_FragColor = vec4(fogged(c, vP),1.);
  }`, { side: THREE.DoubleSide });
{
  const NV = 4, NB = 3, lists = Array.from({ length: NV + NB }, () => []);
  const STEP = qf('sp', 3.9), wedge = qf('wedge', 0.36);
  const stumps = [];
  for (let gz = SZ - 230; gz < CAM.z + 10; gz += STEP) for (let gx = -290; gx < 290; gx += STEP) {
    const x = gx + rr(-.45, .45) * STEP, z = gz + rr(-.45, .45) * STEP;
    const dz = CAM.z - z; if (Math.abs(x) > wedge * Math.max(dz, 0) + 30) continue;
    const r = Math.hypot(x, z - SZ);
    if (r < 25) continue;
    if (Math.abs(x) < CUTW + 4.6 && z > SZ - 6) { if (Math.abs(x) < CUTW + 1.2 && R() < 0.8) stumps.push([x, z]); continue; }
    if (z < SZ - 70 && Math.abs(x) < 60) continue;
    if (Math.hypot(x - CAM.x, z - CAM.z) < 9) continue;
    if (R() < 0.10) continue;
    const top = smooth(60, 10, r);
    const h = (rr(13, 24) + (R() < 0.12 ? rr(4, 10) : 0)) * (1 - 0.45 * top) * (0.75 + 0.5 * fbm(x * 0.03, z * 0.03, 2));
    const kind = R();
    let c;
    if (kind < 0.62) c = [rr(.030, .046), rr(.058, .078), rr(.030, .040)];        // spruce
    else if (kind < 0.86) c = [rr(.024, .034), rr(.052, .068), rr(.042, .054)];   // fir, bluer
    else c = [rr(.055, .075), rr(.095, .12), rr(.030, .04)];                       // larch in new leaf
    const patch = fbm(x * 0.016 + 40, z * 0.016 + 11, 3), low = smooth(120, 20, groundH(x, z));
    if (patch > 0.60 && kind < 0.5) c = [rr(.05, .07), rr(.092, .118), rr(.030, .04)];
    if (dz > 150 && R() < 0.02 + 0.14 * low * smooth(.45, .62, patch) + 0.03 * low) {         // broadleaf in spring leaf, lower down; a few in flower
      const bl = R(), hb = rr(11, 17);
      const cb = (false) ? [rr(.50, .58), rr(.40, .46), rr(.42, .48)] : (bl < 0.55 ? [rr(.065, .085), rr(.115, .14), rr(.03, .045)] : [rr(.05, .068), rr(.095, .12), rr(.03, .045)]);
      lists[NV + Math.floor(R() * NB)].push({ x, z, h: hb, w: hb * rr(.62, .8), ry: R() * 6.28, c: cb, hh: hb }); continue;
    }
    lists[Math.floor(R() * NV)].push({ x, z, h, w: h * rr(.62, 1.0), ry: R() * 6.28, c, hh: h });
  }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  let total = 0;
  lists.forEach((L, vi) => {
    const im = new THREE.InstancedMesh(vi < NV ? treeGeo(77 + vi * 13) : leafGeo(5 + vi * 7), treeMat, L.length);
    L.forEach((t, i) => { e.set(rr(-.05, .05), t.ry, rr(-.05, .05)); q.setFromEuler(e); M.compose(new THREE.Vector3(t.x, groundH(t.x, t.z) - 0.3, t.z), q, new THREE.Vector3(t.w, t.hh, t.w)); im.setMatrixAt(i, M); im.setColorAt(i, col.setRGB(t.c[0], t.c[1], t.c[2])); });
    im.frustumCulled = false; scene.add(im); total += L.length;
  });
  console.log('trees', total, 'stumps', stumps.length);

  // ---------- what she left along the way: stumps, the steps, stacked timber ----------
  const g = new Geo();
  const BARK = [.15, .11, .08], CUTF = [.78, .62, .40], TIMB = [.62, .45, .26];
  for (const [x, z] of stumps) {
    if (Math.abs(x) < 1.9) continue;
    const y = groundH(x, z), hh = rr(.25, .5), rad = rr(.24, .42), tl = rr(-.06, .06);
    const k = rr(.85, 1.1);
    g.cyl([x, y - .3, z], [x + tl, y + hh, z + tl], rad * 1.25, rad, 9, BARK, [CUTF[0] * k, CUTF[1] * k, CUTF[2] * k]);
  }
  // steps: split logs set into the slope, one every 0.8 m of path
  let z = CAM.z + 20; const ds = 0.8;
  while (z > SZ + PAD - 1) {
    const y = groundH(0, z), sl = (groundH(0, z - 0.5) - y) / 0.5;
    const k = rr(.8, 1.12), w = rr(1.15, 1.35), sk = rr(-.06, .06);
    const c = [TIMB[0] * k, TIMB[1] * k, TIMB[2] * k];
    g.box(-w + sk, w + sk, y - 0.35, y + 0.13, z - 0.26, z + 0.20, [c[0] * .55, c[1] * .5, c[2] * .45], c);
    z -= ds / Math.hypot(1, sl);
  }
  // stacked timber beside the path, now and then
  for (let i = 0; i < 26; i++) {
    const zz = CAM.z - 30 - i * rr(11, 15) - rr(0, 5), side = R() < .5 ? -1 : 1; if (zz < SZ + 20) break;
    const x0 = side * rr(2.1, 2.6), len = rr(2.6, 4.2), y = groundH(x0, zz);
    const xa = side * 1.9, xb = side * (1.9 + Math.min(len, 3.0));
    for (let j = 0; j < 3; j++) { const rad = rr(.17, .24), oz = (j - 1) * .42, k = rr(.85, 1.1); g.cyl([xa, groundH(xa, zz + oz) + rad, zz + oz], [xb, groundH(xa, zz + oz) + rad, zz + oz], rad, rad * .9, 8, BARK, [CUTF[0] * k, CUTF[1] * k, CUTF[2] * k]); }
    for (let j = 0; j < 2; j++) { const rad = .2, oz = (j - .5) * .42; g.cyl([xa, groundH(xa, zz + oz) + .55, zz + oz], [xb - .2, groundH(xa, zz + oz) + .55, zz + oz], rad, rad * .9, 8, BARK, CUTF); }
    g.box(Math.min(xa, xb) + .4, Math.min(xa, xb) + .52, y - 1.2, y + .9, zz + .68, zz + .8, BARK); g.box(Math.max(xa, xb) - .9, Math.max(xa, xb) - .78, y - 1.2, y + .9, zz + .68, zz + .8, BARK);
  }

  // ---------- her place on the summit: a stone-footed timber house, split top to bottom by the same line ----------
  {
    const y0 = HPAD, Y = v => y0 + v, zc = SZ, i0 = g.p.length, HS = qf('hs', 1.28);
    const STONE = [.40, .37, .33], TAR = [.07, .055, .045], TAR2 = [.085, .065, .05], SHK = [.16, .14, .12], OAK = [.42, .30, .17];
    const G = qf('gap', 1.25);                                   // half width of the split
    const mir = (poly, sx) => sx > 0 ? poly : poly.map(p => [-p[0], p[1]]).reverse();
    const E = (poly, z0, z1, col, fc) => g.extr(poly.map(p => [p[0], Y(p[1])]), zc + z0, zc + z1, col, fc);
    // stone terrace, hand-laid, holding the top of the mountain level
    g.cur = [1, 0];
    for (const sx of [-1, 1]) E(mir([[1.7, -12], [13.6, -12], [12.2, 2.4], [1.7, 2.4]], sx), -11, 6, STONE);
    E([[-1.7, -12], [1.7, -12], [1.7, 0], [-1.7, 0]], -11, 6, STONE);
    for (let i = 0; i < 8; i++) { const k = rr(.85, 1.1); g.box(-1.7, 1.7, Y(i * .3 - .1), Y(i * .3 + .3), zc + 6 - (i + 1) * .55 + 4.4, zc + 6 - i * .55 + 4.4, STONE.map(v => v * .6 * k), STONE.map(v => v * 1.2 * k)); }
    // two battered stone footings
    for (const sx of [-1, 1]) E(mir([[G, 2.4], [8.2, 2.4], [7.0, 12.4], [G, 12.4]], sx), -8, 3, STONE);
    // chimney, on the right
    E([[3.9, 12], [6.5, 12], [6.3, 30.2], [4.1, 30.2]], -4.6, -1.8, STONE);
    E([[3.7, 30.2], [6.7, 30.2], [6.7, 30.8], [3.7, 30.8]], -4.9, -1.5, STONE.map(v => v * .8));
    // tarred timber upper house, jettied out over the stone
    g.cur = [2, 0];
    for (const sx of [-1, 1]) E(mir([[G, 12.4], [7.7, 12.4], [7.7, 18.2], [G, 18.2]], sx), -8.5, 3.7, TAR, TAR2);
    E([[-7.7, 18.2], [7.7, 18.2], [0, 31.6]], -8.5, 3.7, TAR, TAR2);                       // the gable closes over the split
    E([[-G, 16.6], [G, 16.6], [G, 18.2], [-G, 18.2]], -8.5, 3.7, TAR, TAR2);
    // woodshed under the long roof, left
    E([[-12.4, 2.4], [-8.0, 2.4], [-7.7, 17.0], [-12.4, 9.2]], -6.5, 2.2, TAR, TAR2);
    // joist ends under the jetty, pale where she sawed them
    g.cur = [0, 0];
    for (const sx of [-1, 1]) for (let x = G + .5; x < 7.6; x += 1.25) g.box(sx > 0 ? x : -x - .42, sx > 0 ? x + .42 : -x, Y(11.75), Y(12.4), zc + 2.6, zc + 4.25, OAK.map(v => v * .7), OAK);
    // roof: steep shake roof, the left side running long and low
    g.cur = [3, 0];
    const sl = 13.4 / 7.7, ry = x => 31.6 - sl * Math.abs(x);
    E([[0, 31.6], [9.6, ry(9.6)], [9.6, ry(9.6) + .75], [0, 32.45]], -9.8, 5.3, SHK);
    E([[0, 32.45], [-13.8, ry(13.8) + .75], [-13.8, ry(13.8)], [0, 31.6]], -9.8, 5.3, SHK);
    g.cur = [0, 0];
    g.cyl([0, Y(31.5), zc - 10.4], [0, Y(31.5), zc + 6.4], .42, .42, 8, TAR2, OAK);       // ridge log
    // chopping block and a stack of split wood on the terrace
    g.cyl([-5.2, Y(2.4), zc + 4.6], [-5.2, Y(3.3), zc + 4.6], .55, .5, 9, BARK, CUTF);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 9 - j; i++) g.cyl([3.2 + i * .62 + j * .31, Y(2.7 + j * .52), zc + 3.9], [3.2 + i * .62 + j * .31, Y(2.7 + j * .52), zc + 5.3], .29, .29, 7, BARK, CUTF.map(v => v * rr(.8, 1.1)));
    for (let i = i0; i < g.p.length; i += 3) { g.p[i] *= HS; g.p[i + 1] = y0 + (g.p[i + 1] - y0) * HS; g.p[i + 2] = zc + (g.p[i + 2] - zc) * HS; }
  }
  const solid = new THREE.Mesh(g.build(), mat(`
    void main(){
      vec3 n = normalize(vN);
      vec3 alb = vC * (.8+.4*noise(vP.xz*9.+vP.y*7.));
      float ao = .9, wrap = 0.;
      float u = vP.x*abs(n.z) + vP.z*abs(n.x), yy = vP.y - ${HPAD.toFixed(2)};
      float rs = length(vP.xz - vec2(0., ${SZ.toFixed(1)}));
      if (vUv.x > .5) wrap = .32;
      if (vUv.x > .5 && vUv.x < 1.5) {            // laid stone: uneven courses, each block its own grey
        float row = floor(yy/.85 + .25*noise(vec2(u*.4, yy*.3))); float fr = fract(yy/.85 + .25*noise(vec2(u*.4, yy*.3)));
        float uu = u/(1.1+.9*hash(vec2(row,3.))) + hash(vec2(row,7.))*9.; float cell = floor(uu), fu = fract(uu);
        float hb = hash(vec2(cell,row));
        alb = vC*mix(vec3(.62,.60,.58), vec3(1.25,1.18,1.05), hb)*(.8+.4*noise(vec2(u,yy)*5.));
        alb = mix(alb, vec3(.20,.24,.10), smoothstep(.62,.9,noise(vec2(u,yy)*.9+3.))*smoothstep(8.,0.,yy)*.6);      // moss low down
        float joint = min(min(fr,1.-fr)*.85, min(fu,1.-fu)*1.4);
        ao *= mix(.25, 1., smoothstep(.02,.10,joint));
      } else if (vUv.x > 1.5 && vUv.x < 2.5) {    // tarred boards, upright
        float bd = u/.62; float cell = floor(bd), fb = fract(bd);
        alb = vC*(.7+.7*hash(vec2(cell,1.)))*(.85+.3*noise(vec2(u*9., yy*.7)));
        ao *= mix(.3, 1., smoothstep(.0,.10,min(fb,1.-fb)));
      } else if (vUv.x > 2.5) {                   // split shakes
        float rw = fract(vP.y/.55); alb = vC*(.7+.6*hash(vec2(floor(vP.y/.55), floor(vP.z/.4+hash(vec2(floor(vP.y/.55),2.))))))*mix(.6,1.,smoothstep(0.,.25,rw));
      }
      vec3 c = shade(alb, n, vP, ao, wrap);
      c += alb*vec3(1.,.84,.58)*sunI*${qf('bounce', 0.06).toFixed(3)}*(.25+.75*max(n.z,0.))*(1.-smoothstep(32.,44.,rs))*smoothstep(-14.,4.,yy);   // light thrown back up off the sunlit ground
      gl_FragColor = vec4(fogged(c, vP),1.);
    }`));
  solid.frustumCulled = false; scene.add(solid);
}

// ---------- shadow map (static sun: once) ----------
{
  const SW = 1024, SH = 6144;
  const rt = new THREE.WebGLRenderTarget(SW, SH, { depthBuffer: true, depthTexture: new THREE.DepthTexture(SW, SH, THREE.FloatType) });
  rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  const C = new THREE.Vector3(0, 90, -110);
  const lcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1000);
  lcam.position.copy(C).addScaledVector(SUN, 500); lcam.lookAt(C); lcam.updateMatrixWorld();
  const inv = lcam.matrixWorld.clone().invert(), v = new THREE.Vector3();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let z = SZ - 40; z <= CAM.z + 30; z += 10) for (const x of [-30, 30]) for (const dy of [-2, 54]) {
    v.set(x, groundH(0, z) + dy, z).applyMatrix4(inv); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, -v.z); z1 = Math.max(z1, -v.z);
  }
  lcam.left = x0; lcam.right = x1; lcam.bottom = y0; lcam.top = y1; lcam.near = Math.max(1, z0 - 20); lcam.far = z1 + 20; lcam.updateProjectionMatrix();
  U.lightVP.value.multiplyMatrices(lcam.projectionMatrix, lcam.matrixWorldInverse); U.shTexel.value.set(1 / SW, 1 / SH);
  const dm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `void main(){ vec4 wp = vec4(position,1.);
    #ifdef USE_INSTANCING
      wp = instanceMatrix*wp;
    #endif
    gl_Position = projectionMatrix*viewMatrix*modelMatrix*wp; }`, fragmentShader: `void main(){ gl_FragColor = vec4(1.); }` });
  const hidden = []; scene.traverse(o => { if (o.userData.noShadow) { o.visible = false; hidden.push(o); } });
  scene.overrideMaterial = dm; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, lcam); scene.overrideMaterial = null; renderer.setRenderTarget(null);
  hidden.forEach(o => o.visible = true);
  U.shadowMap.value = rt.depthTexture;
}

// ---------- accumulate + finish ----------
const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
const rtScene = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
const rtAcc = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
const bw = W >> 1, bh = H >> 1;
const rtB = [new THREE.WebGLRenderTarget(bw, bh, HF), new THREE.WebGLRenderTarget(bw, bh, HF), new THREE.WebGLRenderTarget(bw >> 2, bh >> 2, HF), new THREE.WebGLRenderTarget(bw >> 2, bh >> 2, HF), new THREE.WebGLRenderTarget(bw >> 4, bh >> 4, HF), new THREE.WebGLRenderTarget(bw >> 4, bh >> 4, HF)];
const fsScene = new THREE.Scene(), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); fsQuad.frustumCulled = false; fsScene.add(fsQuad);
const FSV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`;
function pass(m, target) { fsQuad.material = m; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }
const mAdd = new THREE.ShaderMaterial({ uniforms: { t: { value: rtScene.texture } }, vertexShader: FSV, fragmentShader: `uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(min(texture2D(t,vUv).rgb, vec3(24.)),1.); }`, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true });
const mCopy = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 }, thr: { value: 0 } }, vertexShader: FSV, fragmentShader: `uniform sampler2D t; uniform float k, thr; varying vec2 vUv; void main(){ vec3 c = texture2D(t,vUv).rgb*k; float l = max(c.r,max(c.g,c.b)); c *= smoothstep(thr, thr*2.+.001, l); gl_FragColor = vec4(c,1.); }`, depthTest: false, depthWrite: false });
const mBlur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: FSV, fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t,vUv).rgb*.227; c += (texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c += (texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.070; gl_FragColor = vec4(c,1.); }`, depthTest: false, depthWrite: false });
const mFinal = new THREE.ShaderMaterial({
  uniforms: { t: { value: rtAcc.texture }, b0: { value: rtB[0].texture }, b1: { value: rtB[2].texture }, b2: { value: rtB[4].texture }, k: { value: 1 }, expo: { value: qf('ex', 1.0) }, res: { value: new THREE.Vector2(W, H) } },
  vertexShader: FSV, depthTest: false, depthWrite: false,
  fragmentShader: `uniform sampler2D t, b0, b1, b2; uniform float k, expo; uniform vec2 res; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){
    vec3 c = texture2D(t,vUv).rgb*k;
    c += texture2D(b0,vUv).rgb*.10 + texture2D(b1,vUv).rgb*.10 + texture2D(b2,vUv).rgb*.09;   // lens glow off the lit line
    {                                                                                         // shafts: the bright tear smeared down and outward, shadowed by whatever stands in it
      vec2 ctr = vec2(.5, ${qf('gy', 0.752).toFixed(3)}); vec2 dv = ctr - vUv; float dl = length(dv); vec3 acc = vec3(0.);
      float jit = h(gl_FragCoord.xy*.37);
      for (int i = 0; i < 48; i++) { float f = (float(i)+jit)/48.; vec2 sp = vUv + dv*f; acc += texture2D(b0, sp).rgb * step(${qf('gy', 0.752).toFixed(3)} - .10, sp.y); }
      float ang = atan(dv.x, dv.y);
      float streak = .72 + .30*sin(ang*13.+.4) + .22*sin(ang*31.+1.3) + .10*sin(ang*67.);
      float cone = smoothstep(.15, .8, dv.y/max(dl,1e-4)) * smoothstep(.02,.10,dl);
      c += acc/48. * ${qf('ray', 1.25).toFixed(3)} * cone * exp(-dl*2.6) * max(streak,0.) * vec3(1.,.95,.82);
    }
    c *= expo;
    vec2 q = vUv-.5; c *= 1.-dot(q,q)*.75; c *= mix(.55, 1., smoothstep(0.,.22,vUv.y));                                                    // natural falloff
    c = aces(c*1.05);
    float l = dot(c, vec3(.2126,.7152,.0722));
    c = mix(c, c*vec3(.95,1.0,1.02), (1.-smoothstep(0.,.45,l))*.7);                           // cool the shadows
    c = mix(c, c*vec3(1.05,1.0,.93), smoothstep(.55,1.,l)*.6);                                // warm the highlights
    c = mix(vec3(l), c, 1.18); c = mix(c, c*c*(3.-2.*c), .45);
    c = pow(c, vec3(1./2.2));
    c += (h(gl_FragCoord.xy)+h(gl_FragCoord.xy+7.)-1.)*.014;                                  // film grain
    gl_FragColor = vec4(c,1.);
  }` });

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
let frame = 0;
renderer.setRenderTarget(rtAcc); renderer.setClearColor(0x000000, 1); renderer.clear();
function step() {
  const i = frame + 1;
  camera.setViewOffset(W, H, halton(i, 2) - .5, halton(i, 3) - .5, W, H); camera.updateProjectionMatrix();
  renderer.setRenderTarget(rtScene); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  pass(mAdd, rtAcc);
  frame++;
}
function present() {
  const k = 1 / frame;
  mCopy.uniforms.t.value = rtAcc.texture; mCopy.uniforms.k.value = k; mCopy.uniforms.thr.value = 1.1; pass(mCopy, rtB[0]);
  const blur = (src, tmp, w, h) => { mBlur.uniforms.t.value = src.texture; mBlur.uniforms.d.value.set(1 / w, 0); pass(mBlur, tmp); mBlur.uniforms.t.value = tmp.texture; mBlur.uniforms.d.value.set(0, 1 / h); pass(mBlur, src); };
  blur(rtB[0], rtB[1], bw, bh);
  mCopy.uniforms.t.value = rtB[0].texture; mCopy.uniforms.k.value = 1; mCopy.uniforms.thr.value = 0; pass(mCopy, rtB[2]); blur(rtB[2], rtB[3], bw >> 2, bh >> 2); blur(rtB[2], rtB[3], bw >> 2, bh >> 2);
  mCopy.uniforms.t.value = rtB[2].texture; pass(mCopy, rtB[4]); blur(rtB[4], rtB[5], bw >> 4, bh >> 4); blur(rtB[4], rtB[5], bw >> 4, bh >> 4);
  mFinal.uniforms.k.value = k; pass(mFinal, null);
}

// ---------- type ----------
const tc = document.getElementById('type'); tc.width = 1080; tc.height = 1920;
function drawType() {
  const x = tc.getContext('2d'); x.clearRect(0, 0, 1080, 1920);
  if (Q.has('notext')) return;
  const serif = '"Noto Serif SC","Songti SC","STSong","SimSun",serif', lat = '"Cormorant Garamond","Noto Serif SC",serif';
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.shadowColor = 'rgba(6,10,12,0.6)'; x.shadowBlur = 30;
  x.fillStyle = 'rgba(248,242,228,0.97)';
  x.font = `400 96px ${serif}`; x.letterSpacing = '36px'; x.fillText('小满的', 540 + 18, 236);
  x.font = `400 40px ${lat}`; x.letterSpacing = '30px'; x.fillText('INNERSCAPE', 540 + 15, 306);
  x.shadowBlur = 22; x.shadowColor = 'rgba(4,8,8,0.85)'; x.fillStyle = 'rgba(246,238,220,0.95)';
  x.font = `400 38px ${serif}`; x.letterSpacing = '0px';
  LINE.forEach((s, i) => [...s].forEach((ch, j) => x.fillText(ch, 912 - i * 64, 1330 + i * 58 + j * 56)));   // set upright, parallel to the cut
}
function shot() { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(canvas, 0, 0); x.drawImage(tc, 0, 0, W, H); return c.toDataURL('image/png'); }
(async () => { try { await Promise.race([Promise.all([document.fonts.load('400 96px "Noto Serif SC"', '小满的' + LINE.join('')), document.fonts.load('400 40px "Cormorant Garamond"', 'INNERSCAPE')]), new Promise(r => setTimeout(r, 6000))]); } catch (e) { } drawType(); window.TYPE_READY = true; })();

const t0 = performance.now();
function loop() {
  step();
  if (frame < NFRAMES) requestAnimationFrame(loop);
  else { present(); console.log('done', NFRAMES, 'frames', Math.round(performance.now() - t0), 'ms'); const fin = () => { if (!window.TYPE_READY) return setTimeout(fin, 100); window.SHOT = shot(); }; fin(); }
}
requestAnimationFrame(loop);
