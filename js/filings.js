// 铁砂桌 · iron filings: an instanced forest of grain-built spires that stand along a real two-pole field.
// Everything that moves them (the stone turning, the finger, combing, lying down into grooves) is done in the vertex shader.
import { THREE, G, LOW, QUERY, DISH_R, POLE_A, POLE_B, STONE, GATES, PATH_W, ARC_R, ARC_HALF, rng, fbm, stoneLocalH, clamp, ss } from './core.js';

const f3 = v => `vec3(${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)})`;
const QUAL = QUERY.has('ultra') ? 2 : LOW ? 0 : 1;

// ---- one tuft: a fat cone of grains with a crown of shorter cones fused to it, like filings bristling on a magnet.
// unit height, unit base radius. aSide = (base offset x, z in radii, height fraction, radius fraction)
// two cuts of it: the full one for the big tufts near the stone, a plain one for the thousands of small heaps further out
function makeTuft(small) {
  // [main sides, main rings, skirt cones, skirt sides, skirt rings, crown tips]
  const [ms, mr, ns, ss_, sr, nt] = small ? (QUAL === 0 ? [5, 2, 3, 3, 2, 0] : [5, 2, 3, 4, 2, 0]) : QUAL === 2 ? [9, 6, 9, 6, 4, 3] : QUAL === 1 ? [7, 4, 6, 5, 3, 1] : [6, 3, 4, 4, 2, 0];
  const pos = [], nor = [], side = [], idx = [];
  const r = rng(31);
  function cone(sides, rings, sd, fat) {
    const base = pos.length / 3, tw = r() * 6.28;
    for (let j = 0; j <= rings; j++) {
      const t = j / rings, top = j === rings;
      // a fat heap that only comes to a point at the very end; the outline steps in and out, grain on grain
      const rad = top ? 0.05 : Math.pow(1 - t, fat) * (j === 0 ? 1.12 : 0.86 + r() * 0.3);
      for (let i = 0; i < sides; i++) {
        const a = i / sides * 6.2832 + t * 0.9 + tw, k = top ? 1 : 0.8 + r() * 0.4;
        pos.push(Math.cos(a) * rad * k, t, Math.sin(a) * rad * k); nor.push(Math.cos(a), 0.42, Math.sin(a)); side.push(...sd);
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
      const a = base + j * sides + i, b = base + j * sides + (i + 1) % sides, c = a + sides, d = b + sides;
      idx.push(a, c, b, b, c, d);
    }
  }
  cone(ms, mr, [0, 0, 1, small ? 0.95 : 0.8], 0.62);
  // the bristle: shorter cones fused to the main one all round, so the tuft has many tips and a broad foot
  for (let k = 0; k < ns; k++) {
    const a = k / ns * 6.28 + r() * 0.7, q = 0.40 + r() * 0.50;
    cone(ss_, sr, [Math.cos(a) * q, Math.sin(a) * q, clamp(1.0 - q * 0.55 + (r() - 0.5) * 0.3, 0.38, 0.92), 0.50 + r() * 0.22], 0.7);
  }
  // the crown: secondary tips that break out of the main cone near the top
  for (let k = 0; k < nt; k++) {
    const a = r() * 6.28, q = 0.24 + r() * 0.16;
    cone(Math.max(3, ss_ - 1), sr, [Math.cos(a) * q, Math.sin(a) * q, 0.8 + r() * 0.18, 0.34 + r() * 0.1], 0.8);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 4)); g.setIndex(idx);
  return g;
}

// ---- where they stand: rows that follow the field lines of two poles (stream function ψ is constant along a line)
const A = POLE_A.z;
function psi(x, z) { return (z + A) / Math.hypot(z + A, x, 2.5) - (z - A) / Math.hypot(z - A, x, 2.5); }
// rowLen: the old spire length, kept because the row spacing (here and in the dish shader) is built on it.
// spikeLen: how tall a tuft actually stands. Filings stack a few grains high, not into reeds.
export function spikeLen(x, z) { return rowLen(x, z) * 0.20 + 0.9; }
function rowLen(x, z) {
  const d = Math.min(Math.hypot(x, z - POLE_A.z, POLE_A.y), Math.hypot(x, z - POLE_B.z, POLE_B.y));
  return 0.8 + 18 / (1 + Math.pow(d / 44, 3));
}
function inGate(x, z) { for (const g of GATES) if (Math.hypot(x, z - g.z) < g.r) return true; return false; }
function place() {
  const r = rng(20260), out = [], dens = QUAL === 0 ? 0.4 : QUAL === 1 ? 0.9 : 1.2;
  const rhoMax = 1 / ((0.6 * 0.8 + 1.6) * 0.42);
  const RMAX = DISH_R + 3, tries = Math.round(RMAX * RMAX * 4 * rhoMax * dens);
  for (let i = 0; i < tries; i++) {
    let x = (r() * 2 - 1) * RMAX, z = (r() * 2 - 1) * RMAX; const rr = Math.hypot(x, z);
    if (rr > RMAX || rr < 8) continue;
    const L0 = rowLen(x, z), sRow = (0.6 * L0 + 1.6) * (L0 > 3.2 ? 0.5 : 1), sAl = Math.max(0.5, 0.40 * (L0 * 0.20 + 0.9));   // shoulder to shoulder along a line
    // towards the rim the sand thins into clumps with bare brass between
    const clump = ss(0.30, 0.62, fbm(x * 0.035 + 5, z * 0.035, 3, 41)), thin = ss(70, 124, rr);
    if (r() > (1 / (sRow * sAl)) / rhoMax * (1 - thin * (0.25 + 0.75 * (1 - clump)))) continue;
    // snap onto the nearest field line; line spacing follows the local spire size
    for (let k = 0; k < 7; k++) {
      const e = 0.05, p0 = psi(x, z), gx = (psi(x + e, z) - p0) / e, gz = (psi(x, z + e) - p0) / e, g2 = gx * gx + gz * gz;
      if (g2 < 1e-12) break;
      const want = sRow * Math.sqrt(g2), D = 0.002 * Math.pow(2, Math.round(Math.log2(want / 0.002)));
      const pt = Math.round(p0 / D) * D, gl = Math.sqrt(g2), step = clamp((pt - p0) / gl, -2.5, 2.5);
      x += gx / gl * step * 0.9; z += gz / gl * step * 0.9;
    }
    x += (r() - 0.5) * 0.22; z += (r() - 0.5) * 0.22;
    const rad = Math.hypot(x, z);
    if (rad > RMAX || stoneLocalH(x, z) > 0.05) continue;
    const gate = inGate(x, z);
    if (Math.abs(x) < PATH_W * (0.75 + r() * 0.5) && z > 0 && !gate) continue;                       // the parting: the way in
    let L = spikeLen(x, z) * (0.55 + r() * 0.8), R = 0.25 + r() * 0.10;
    const ang = Math.atan2(x, z);
    if (Math.abs(rad - ARC_R) < 6.5 && Math.abs(ang) < ARC_HALF + 0.12) { L *= 0.22 + r() * 0.2; R *= 1.5; }      // over the arc the sand lies in low heaps
    if (rad > DISH_R - 8) L *= 0.55;
    if (gate) { L = 3.0 + r() * 2.6; R = 0.22 + r() * 0.06; }
    out.push(x, 0, z, r(), L, L * R + 0.05, 0, r());
  }
  // thickets in the three gates: the path itself is choked
  for (const g of GATES) for (let i = 0; i < (QUAL === 0 ? 70 : 150); i++) {
    const a = r() * 6.28, q = Math.sqrt(r()) * g.r * 0.95, x = Math.cos(a) * q, z = g.z + Math.sin(a) * q;
    if (Math.abs(x) > PATH_W + 2.2 && r() < 0.6) continue;
    const L = 3.2 + r() * 2.8; out.push(x, 0, z, r(), L, L * 0.23 + 0.04, 0, r());
  }
  // a fur of fine filings on the stone itself, thickest at the two ends; none on top
  const nf = QUAL === 0 ? 1100 : 4200;
  for (let i = 0, n = 0; n < nf && i < nf * 60; i++) {
    const x = (r() * 2 - 1) * (STONE.ax + 2), z = (r() * 2 - 1) * (STONE.az + 2), h = stoneLocalH(x, z);
    if (h < 0.15 || h > STONE.h * 0.15) continue;
    const pole = Math.min(Math.hypot(x, z - POLE_A.z), Math.hypot(x, z - POLE_B.z));
    // it hangs on where the pull is: thick round the foot, thinning upwards, a little more at the two ends
    if (r() > (0.3 + Math.exp(-pole / 11)) * Math.exp(-h / 1.7)) continue;
    const L = (0.6 + r() * 1.3) * Math.exp(-h / 6) + 0.3;
    out.push(x, h - 0.08, z, r(), L, L * 0.26 + 0.05, 1, r()); n++;
  }
  return new Float32Array(out);
}

export const SPIKE_VERT_PARS = /* glsl */`
attribute vec4 aBase; attribute vec4 aDim; attribute vec4 aSide;
uniform float uTime, uRot, uMess, uLieR, uSpin, uRoad;
uniform vec4 uFinger; uniform vec4 uGate[3]; uniform vec3 uWalker; uniform sampler2D uComb;
varying vec3 vGrain; varying float vT; varying vec3 vRnd; varying float vSub;
const vec3 PA = ${f3(POLE_A)}; const vec3 PB = ${f3(POLE_B)};
vec2 rotv(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(p.x*c + p.y*s, -p.x*s + p.y*c); }
const float GRAIN = ${QUAL === 0 ? '8.5' : '11.0'};
float hs(float n){ return fract(sin(n*91.3458)*47453.5453); }
void spike(out vec3 wpos, out vec3 wnrm){
  float seed = aBase.w, kind = aDim.z;
  vec3 B0 = aBase.xyz; float r0 = length(B0.xz);
  float lie = clamp((uLieR - r0)/14.0, 0.0, 1.0) * step(kind, 0.5);
  float ang = uRot + uSpin*lie;
  vec3 Pw = vec3(rotv(B0.xz, ang), B0.y).xzy;
  // the field of two poles, in the stone's own frame
  vec3 q = B0 + vec3(0.0, 0.6, 0.0);
  vec3 a = q - PA, b = q - PB; float la = dot(a,a), lb = dot(b,b);
  vec3 f = normalize(a/(la*sqrt(la)) - b/(lb*sqrt(lb)));
  if (f.y < 0.0) f = -f;
  vec3 d = normalize(f + vec3(0.0, 1.15, 0.0));
  if (kind > 0.5) d = normalize(normalize(B0 - (B0.z > 0.0 ? PA : PB)) + vec3(0.0, 0.25, 0.0));
  d.xz = rotv(d.xz, uRot);
  float L = aDim.x, R = aDim.y, sc = 1.0;
  vec3 jit = vec3(hs(seed*3.1), hs(seed*5.7)*0.8, hs(seed*7.3)) * 2.0 - vec3(1.0, 0.5, 1.0);
  float far = smoothstep(40.0, 118.0, r0);
  float mess = (0.05 + 0.28*far*far + uMess*(0.20 + 0.32*far)) * (1.0 - lie);
  // the three thickets: chaos until combed, then an arch
  vec3 ad = d; float archW = 0.0, La = L;
  for (int i = 0; i < 3; i++) {
    vec2 gd = B0.xz - uGate[i].xy; float gr = length(gd)/uGate[i].z;
    if (gr < 1.0) {
      float w = smoothstep(1.0, 0.8, gr), c = uGate[i].w;
      mess = mix(mess, 1.9, w*(1.0 - c)*(1.0 - lie));
      float sx = gd.x, ax = abs(sx);
      ad = normalize(vec3(-sign(sx)*0.95*smoothstep(0.0, 1.5, ax), 1.0, (hs(seed*11.0)-0.5)*0.2));
      La = clamp(ax*1.25 + 3.4, 4.0, 9.5) * (0.9 + 0.2*hs(seed*13.0));
      archW = w*c*(1.0 - lie);
      sc *= mix(1.0, smoothstep(1.5, 2.6, ax), w*c);
    }
  }
  d = normalize(d + jit*mess); L *= 1.0 + (hs(seed*17.0)-0.5)*min(mess, 1.0)*0.9;
  vec3 adw = vec3(rotv(ad.xz, uRot), ad.y).xzy;
  d = normalize(mix(d, adw, archW)); R *= mix(1.0, 0.7*La/L, archW); L = mix(L, La, archW);
  // combed by the finger earlier (kept in the filings' own frame), and the finger right now
  vec4 cb = texture2D(uComb, B0.xz/${(DISH_R * 2).toFixed(1)} + 0.5);
  vec2 lean = rotv((cb.rg - 0.50196)*2.0, uRot);
  d = normalize(d + vec3(lean.x, 0.0, lean.y)*2.2*(1.0 - lie));
  vec3 tf = uFinger.xyz - Pw; float fw = uFinger.w * exp(-dot(tf,tf)/110.0) * (1.0 - lie);
  d = normalize(mix(d, normalize(tf + vec3(0.0, 1.0, 0.0)), min(fw, 0.94))); L *= 1.0 + 0.4*fw;
  // the walker wades through: tufts part round his feet (a standing thicket does not)
  vec2 wk = Pw.xz - uWalker.xy; float ww = uWalker.z * exp(-dot(wk,wk)/3.2) * (1.0 - lie) * step(kind, 0.5) * (1.0 - clamp(mess - 0.9, 0.0, 1.0));
  d = normalize(d + vec3(wk.x, 0.0, wk.y)*ww*1.6); L *= 1.0 - 0.55*ww;
  // brushed away / the road
  float cl = texture2D(uComb, Pw.xz/${(DISH_R * 2).toFixed(1)} + 0.5).a;
  sc *= 1.0 - smoothstep(0.12, 0.55, cl);
  vec2 prd = rotv(Pw.xz, -uRot);
  sc *= 1.0 - uRoad*smoothstep(5.4, 3.8, abs(prd.x))*step(0.0, prd.y)*step(kind, 0.5);
  // lying down into the grooves
  vec3 dl = normalize(vec3(-Pw.z, 0.0, Pw.x)/max(r0, 0.01) + vec3(0.0, 0.05 + 0.07*hs(seed*19.0), 0.0));
  d = normalize(mix(d, dl, lie)); L = mix(L, clamp(L*0.8, 1.0, 3.4), lie); R = mix(R, min(R, 0.3), lie);
  sc *= mix(1.0, step(0.88, hs(seed*23.0))*0.45, smoothstep(0.35, 1.0, lie));   // most of them sink into the grooves; a few grains stay on top
  d = normalize(d + vec3(sin(uTime*1.7 + seed*40.0), 0.0, cos(uTime*1.3 + seed*31.0))*0.010*(1.0 - lie));   // the grains never sit quite still
  L *= sc; R *= mix(sc, 1.0, 0.3) * step(0.02, sc);
  // nearly straight: it only leans into the field towards its tip (a long curve reads as a blade of grass)
  vec3 u0 = normalize(mix(vec3(0.0,1.0,0.0), d, mix(0.72, 1.0, max(max(lie, archW*0.0), step(0.5, kind)))));
  float ts = position.y, t = ts*aSide.z, rf = aSide.w;
  vec2 off = aSide.xy * R * (1.0 + 0.36*ts);
  vec3 c = L*((1.0 - t)*t*u0 + t*t*d);
  vec3 T = normalize((1.0 - 2.0*t)*u0 + 2.0*t*d);
  vec3 S1 = normalize(cross(T, abs(T.y) < 0.95 ? vec3(0.0,1.0,0.0) : vec3(1.0,0.0,0.0))), S2 = cross(T, S1);
  wpos = Pw + c + S1*off.x + S2*off.y + (S1*position.x + S2*position.z)*R*rf;
  wnrm = normalize(S1*normal.x + S2*normal.z + T*normal.y);
  vec3 gl0 = vec3(off.x + position.x*R*rf, t*L, off.y + position.z*R*rf) * (GRAIN * (0.85 + 0.3*hs(seed*29.0)));
  vGrain = vec3(gl0.x + 0.37*gl0.y, gl0.y + 0.61*gl0.z, gl0.z + 0.43*gl0.x - 0.29*gl0.y) + seed*57.0 + aSide.z*13.0;   // skewed, so the grains don't line up along the spire
  vT = t; vSub = aSide.z; vRnd = vec3(seed, hs(seed*23.0), lie);
}`;
const VOR = /* glsl */`vec3 h33(vec3 c){ return fract(sin(vec3(dot(c, vec3(127.1,311.7,74.7)), dot(c, vec3(269.5,183.3,246.1)), dot(c, vec3(113.5,271.9,124.6))))*43758.5453); }
// nearest of the scattered points round p: xyz = that point's own random numbers, w = how far inside its cell we are (0 on the border)
vec4 vor(vec3 p){
  vec3 b = floor(p - 0.5), f = p - b, id = vec3(0.0); float d1 = 9.0, d2 = 9.0;
  for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) for (int k = 0; k < 2; k++) {
    vec3 o = vec3(float(i), float(j), float(k)), h = h33(b + o), r = o + 0.15 + 0.7*h - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = h; } else if (d < d2) d2 = d;
  }
  return vec4(id, sqrt(d2) - sqrt(d1));
}`;
const SPIKE_FRAG = /* glsl */`
{
  // every flake of iron is one cell: one flat face, one tilt, one brightness
  vec4 vc = vor(vGrain); vec3 hh = vc.xyz;
  float px = length(fwidth(vGrain));
  float fade = 1.0/(1.0 + px*px*1.6);                                     // when a flake is smaller than a pixel it stops flashing on its own
  float vd = length(vViewPosition);
  if (vd < 1.5 && hh.z > (vd - 0.7)/0.8) discard;                          // don't let a spire fill the lens when the walker brushes past it
  float ndv = abs(dot(normal, normalize(vViewPosition)));
  if (ndv < 0.50 && hh.x*mix(0.35, 1.0, fade) > ndv/0.50 + 0.03) discard; // flakes stick out of the outline, or are missing from it
  vec3 g2 = floor(vGrain*0.24 + 11.0); float h2 = fract(sin(dot(g2, vec3(41.3,289.1,97.7)))*43758.5453);   // clumps of a dozen flakes
  vec3 tilt = (hh - 0.5)*2.0;
  normal = normalize(normal + (tilt*0.85 + (h2 - 0.5)*0.35)*fade);
  float seam = mix(1.0, smoothstep(0.0, 0.11, vc.w), fade*0.7);            // black between flakes
  float flake = step(0.82, hh.y) * fade;                                   // one in five lies flat enough to mirror the room
  // filed iron: charcoal grey, a little blue in it; the bright flakes are bare steel
  vec3 col = mix(vec3(0.050,0.052,0.060)*(0.40 + 1.0*h2), mix(vec3(0.66,0.68,0.74), vec3(0.78,0.66,0.50), step(0.6, hh.x)*0.6), flake);
  col = mix(col, vec3(0.30,0.17,0.08), step(0.955, hh.z)*0.55*fade);     // a grain of rust here and there
  float ao = mix(0.05, 1.0, smoothstep(0.0, 0.66, vT)) * mix(0.5, 1.0, smoothstep(0.25, 0.9, vSub));
  diffuseColor.rgb = col * mix(1.0, ao, 1.0 - vRnd.z*0.6) * seam;
  roughnessFactor = mix(0.60, 0.14, flake) + (1.0 - fade)*0.10;
  metalnessFactor = mix(0.72, 1.0, flake);
}`;

export function spikeMaterial(extraKey = '') {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.4, side: THREE.DoubleSide });
  const U = { uTime: G.uTime, uRot: G.uRot, uMess: G.uMess, uLieR: G.uLieR, uSpin: G.uSpin, uRoad: G.uRoad, uFinger: G.uFinger, uGate: G.uGate, uComb: G.uComb, uWalker: G.uWalker };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SPIKE_VERT_PARS)
      .replace('#include <beginnormal_vertex>', 'vec3 sPos, sNrm; spike(sPos, sNrm);\nvec3 objectNormal = sNrm;')
      .replace('#include <begin_vertex>', 'vec3 transformed = sPos;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrain; varying float vT; varying vec3 vRnd; varying float vSub;\n' + VOR)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SPIKE_FRAG);
  };
  m.customProgramCacheKey = () => 'spike' + extraKey;
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  dm.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SPIKE_VERT_PARS)
      .replace('#include <begin_vertex>', 'vec3 sPos, sNrm; spike(sPos, sNrm);\nvec3 transformed = sPos;');
  };
  dm.customProgramCacheKey = () => 'spikeDepth' + extraKey;
  return { m, dm };
}

// ---- the comb / clear map the finger paints into
export const COMB_N = 128;
export function makeComb() {
  const data = new Uint8Array(COMB_N * COMB_N * 4);
  for (let i = 0; i < COMB_N * COMB_N; i++) { data[i * 4] = 128; data[i * 4 + 1] = 128; }
  const tex = new THREE.DataTexture(data, COMB_N, COMB_N, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  G.uComb.value = tex;
  const S = COMB_N / (DISH_R * 2);
  let dirty = false, decayAcc = 0;
  function paint(x, z, rad, fn) {
    const cx = (x + DISH_R) * S, cz = (z + DISH_R) * S, pr = rad * S;
    for (let j = Math.max(0, Math.floor(cz - pr)); j <= Math.min(COMB_N - 1, Math.ceil(cz + pr)); j++)
      for (let i = Math.max(0, Math.floor(cx - pr)); i <= Math.min(COMB_N - 1, Math.ceil(cx + pr)); i++) {
        const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / pr; if (d >= 1) continue;
        fn((j * COMB_N + i) * 4, (1 - d * d));
      }
    dirty = true;
  }
  return {
    tex, data,
    // lean: world-space drag direction, stored in the filings' frame
    comb(x, z, dx, dz, rad = 6) {
      const a = -G.uRot.value, c = Math.cos(a), s = Math.sin(a);
      const fx = x * c + z * s, fz = -x * s + z * c, lx = dx * c + dz * s, lz = -dx * s + dz * c;
      paint(fx, fz, rad, (o, w) => {
        data[o] = clamp(data[o] + lx * w * 90, 8, 248); data[o + 1] = clamp(data[o + 1] + lz * w * 90, 8, 248);
      });
    },
    clear(x, z, rad = 3) { paint(x, z, rad, (o, w) => { data[o + 3] = Math.min(255, data[o + 3] + w * 150); }); },
    clearedAt(x, z) { const i = clamp(Math.floor((x + DISH_R) * S), 0, COMB_N - 1), j = clamp(Math.floor((z + DISH_R) * S), 0, COMB_N - 1); return data[(j * COMB_N + i) * 4 + 3] / 255; },
    update(dt) {
      decayAcc += dt;
      if (decayAcc > 0.25) {       // combed spires slowly stand back up
        const k = Math.exp(-decayAcc / 14); decayAcc = 0;
        for (let i = 0; i < COMB_N * COMB_N; i++) {
          const o = i * 4, a = data[o] - 128, b = data[o + 1] - 128;
          if (a || b) { data[o] = 128 + (Math.abs(a) < 2 ? 0 : a * k); data[o + 1] = 128 + (Math.abs(b) < 2 ? 0 : b * k); dirty = true; }
        }
      }
      if (dirty) { tex.needsUpdate = true; dirty = false; }
    },
  };
}

export function buildFilings(scene) {
  const inst = place(), n = inst.length / 8;
  const big = [], small = [];
  for (let i = 0; i < n; i++) { const o = i * 8, dst = inst[o + 4] >= 2.1 && inst[o + 6] < 0.5 ? big : small; for (let k = 0; k < 8; k++) dst.push(inst[o + k]); }
  const { m, dm } = spikeMaterial();
  const group = new THREE.Group(), geos = []; let tris = 0;
  for (const [arr, isSmall] of [[big, false], [small, true]]) {
    const geo = new THREE.InstancedBufferGeometry().copy(makeTuft(isSmall));
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(arr), 8);
    geo.setAttribute('aBase', new THREE.InterleavedBufferAttribute(ib, 4, 0)); geo.setAttribute('aDim', new THREE.InterleavedBufferAttribute(ib, 4, 4));
    geo.instanceCount = arr.length / 8; tris += geo.instanceCount * geo.index.count / 3; geos.push([geo, arr.length / 8]);
    const mesh = new THREE.Mesh(geo, m); mesh.customDepthMaterial = dm; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
  }
  scene.add(group);
  console.log('tufts', big.length / 8, small.length / 8, 'tris', Math.round(tris));
  // the tufts were scattered in random order, so drawing only the first part of the list thins the forest evenly (phones that run hot)
  const setDensity = f => { for (const [g, full] of geos) g.instanceCount = Math.max(1, Math.round(full * f)); };
  return { mesh: group, count: n, tris, setDensity };
}
