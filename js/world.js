// 铁砂桌 · the room, the lamp, the brass dish, the lodestone, the ring
import { THREE, G, LOW, LAMP, WINDOW, DISH_R, POLE_A, STONE, ARC_R, ARC_W, ARC_HALF, RING_R, RING_TUBE, rng, h2, vnoise, fbm, stoneLocalH, dishY, ss } from './core.js';

const v3 = v => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
export const INSCRIPTION = '端稳了，不用回头看。';

// ------------------------------------------------------------------ room (backdrop + reflections)
const ROOM_GLSL = /* glsl */`
const vec3 LAMP = ${v3(LAMP)};
const vec3 WIN = ${v3(WINDOW)};
vec3 room(vec3 d, float soft){
  float up = smoothstep(-0.15, 0.9, d.y);
  vec3 c = mix(vec3(0.030,0.021,0.014), vec3(0.060,0.046,0.036), up);
  // the lamp: the lit inside of a shade, seen from below, and its spill on the wall
  float la = max(dot(d, LAMP), 0.0);
  c += vec3(1.0,0.60,0.27) * (smoothstep(0.962-soft*0.05, 0.990, la)*30.0 + pow(la, 14.0)*1.6 + pow(la, 3.0)*0.16);
  // the window: a tall cool rectangle with one cross bar
  vec3 wu = normalize(cross(vec3(0.0,1.0,0.0), WIN)), wv = cross(WIN, wu);
  float wd = dot(d, WIN);
  vec2 w = vec2(dot(d, wu), dot(d, wv)) / max(wd, 0.05);
  float e = 0.06 + soft*0.10;
  float rect = smoothstep(0.50+e, 0.50-e, abs(w.x)) * smoothstep(0.68+e, 0.68-e, abs(w.y-0.12)) * step(0.0, wd);
  float bars = 1.0 - 0.75*smoothstep(0.045+e*0.4, 0.015, abs(w.x)) - 0.6*smoothstep(0.04+e*0.4, 0.012, abs(w.y-0.2));
  c += vec3(0.36,0.52,0.86) * rect * max(bars, 0.15) * (3.4 + 1.2*w.y);
  c += vec3(0.10,0.15,0.26) * (pow(max(wd,0.0), 3.0) * 1.0 + pow(wd*0.5+0.5, 2.0)*0.10);
  // the table top below the horizon: dark wood catching the lamp
  float dn = smoothstep(0.02, -0.25, d.y);
  vec3 wood = vec3(0.070,0.040,0.022) + vec3(0.42,0.22,0.08)*pow(max(dot(normalize(vec3(d.x,0.0,d.z)), normalize(vec3(LAMP.x,0.0,LAMP.z))),0.0), 3.0)*0.35;
  c = mix(c, wood, dn);
  // a shelf along the far wall: spines, some catching the lamp
  float sh = smoothstep(0.03, 0.10, d.y) * smoothstep(0.40, 0.30, d.y) * (1.0 - dn);
  float bk = 0.5 + 0.5*sin(atan(d.x, d.z)*23.0 + sin(atan(d.x, d.z)*5.0)*2.0);
  c += vec3(0.20,0.11,0.05) * sh * bk*bk * 0.22;
  // things standing on the desk, far out of focus: a stack of books, a mug
  float az = atan(d.x, d.z);
  float sil = smoothstep(0.03, 0.0, d.y - (0.10 + 0.07*sin(az*3.0+1.0) + 0.05*sin(az*7.0))*step(0.0, sin(az*1.5+0.6)));
  c *= mix(1.0, 0.45, sil*(1.0-dn));
  // glass and brass things on the far shelf catching the lamp: from down here they are only discs of light
  for (int i = 0; i < 11; i++) {
    float fi = float(i);
    float h1 = fract(sin(fi*12.9898 + 4.1)*43758.5453), h2 = fract(sin(fi*78.233 + 1.7)*24634.6345), h3 = fract(sin(fi*39.425 + 9.2)*13758.5453);
    float ga = -2.933 + (h1 - 0.5)*1.25, ge = 0.17 + h2*h2*0.50;
    vec3 gd = vec3(sin(ga)*cos(ge), sin(ge), cos(ga)*cos(ge));
    float rad = (0.012 + 0.022*h3) * (1.0 + soft*0.25);
    float disc = smoothstep(rad, rad*0.55, acos(clamp(dot(d, gd), -1.0, 1.0)));
    c += vec3(1.0,0.50,0.17) * disc * (0.12 + 0.55*h3*h2 + 0.12*h1);
  }
  return c;
}`;
function buildRoom(scene, renderer) {
  const mk = soft => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position*900.0 + cameraPosition, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vD; ${ROOM_GLSL} void main(){ gl_FragColor = vec4(room(normalize(vD), ${soft.toFixed(1)}), 1.0); }`,
  });
  const geo = new THREE.SphereGeometry(1, 48, 32);
  const back = new THREE.Mesh(geo, mk(1.0)); back.frustumCulled = false; back.renderOrder = -10;
  scene.add(back);
  // reflections: same room, crisp, baked once
  const es = new THREE.Scene(); es.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position*50.0, 1.0); }`,
    fragmentShader: `varying vec3 vD; ${ROOM_GLSL} void main(){ gl_FragColor = vec4(room(normalize(vD), 0.0), 1.0); }`,
  })));
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(es, 0, 0.1, 100).texture;
  scene.environmentIntensity = 1.0;
  pm.dispose();
  return back;
}

// ------------------------------------------------------------------ hammered-brass texture (made here, no files)
function makeHammerTexture() {
  const N = LOW ? 512 : 1024, C = 13, cell = N / C, r = rng(4411);
  const dim = [];
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) dim.push([(i + 0.1 + r() * 0.8) * cell, (j + 0.1 + r() * 0.8) * cell, cell * (0.78 + r() * 0.42), 0.55 + r() * 0.45, 0.7 + r() * 0.6, r() * 3.14]);
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const ci = Math.floor(x / cell), cj = Math.floor(y / cell);
    let h = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const d = dim[((cj + dj + C) % C) * C + (ci + di + C) % C];
      let dx = x - d[0], dy = y - d[1];
      if (dx > N / 2) dx -= N; else if (dx < -N / 2) dx += N;
      if (dy > N / 2) dy -= N; else if (dy < -N / 2) dy += N;
      const c = Math.cos(d[5]), s = Math.sin(d[5]), ex = (dx * c + dy * s) * d[4], ey = (-dx * s + dy * c) / d[4];   // slightly oval blows
      const q = (ex * ex + ey * ey) / (d[2] * d[2]);
      const v = (q - 1) * d[3];
      if (v < h) h = v;
    }
    H[y * N + x] = h;
  }
  // scratches: drawn with the 2D canvas, wrapped
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
  const k = N / 1024;
  for (let i = 0; i < 2300; i++) {
    const x = r() * N, y = r() * N, fam = r();
    const a = fam < 0.45 ? 0.35 + (r() - 0.5) * 0.5 : fam < 0.7 ? 1.9 + (r() - 0.5) * 0.4 : r() * 6.28;
    const len = (12 + Math.pow(r(), 3) * 420) * k, bend = (r() - 0.5) * 0.3;
    g.strokeStyle = `rgba(255,255,255,${0.10 + Math.pow(r(), 2) * 0.55})`; g.lineWidth = (0.5 + Math.pow(r(), 4) * 1.6) * k;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const X = x + ox * N, Y = y + oy * N, X2 = X + Math.cos(a) * len, Y2 = Y + Math.sin(a) * len;
      if (Math.max(X, X2) < 0 || Math.min(X, X2) > N || Math.max(Y, Y2) < 0 || Math.min(Y, Y2) > N) continue;
      g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo((X + X2) / 2 - Math.sin(a) * len * bend, (Y + Y2) / 2 + Math.cos(a) * len * bend, X2, Y2); g.stroke();
    }
  }
  const sc = g.getImageData(0, 0, N, N).data;
  const data = new Uint8Array(N * N * 4), S = 0.5 * cell;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = y * N + x, xm = y * N + (x + N - 1) % N, xp = y * N + (x + 1) % N, ym = ((y + N - 1) % N) * N + x, yp = ((y + 1) % N) * N + x;
    data[o * 4] = Math.min(255, Math.max(0, 127.5 - (H[xp] - H[xm]) * S * 127.5));
    data[o * 4 + 1] = Math.min(255, Math.max(0, 127.5 - (H[yp] - H[ym]) * S * 127.5));
    data[o * 4 + 2] = Math.min(255, -H[o] * 255);
    data[o * 4 + 3] = sc[o * 4];
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = LOW ? 4 : 8; t.needsUpdate = true;
  return t;
}
function makeInscription() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 96;
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 96);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '500 46px "Songti SC","Noto Serif CJK SC","Source Han Serif SC","STSong","SimSun",serif';
  const chars = [...INSCRIPTION], step = 74, x0 = 512 - (chars.length - 1) * step / 2;
  chars.forEach((c, i) => g.fillText(c, x0 + i * step, 50));
  const t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.generateMipmaps = true;
  return t;
}

// ------------------------------------------------------------------ brass dish
export const dishU = { uHammer: { value: null }, uText: { value: null }, uWear: { value: 0 } };
const DISH_PARS = /* glsl */`
varying vec3 vWP; varying vec3 vWN;
uniform sampler2D uHammer, uNoise, uText, uComb;
uniform float uTime, uRot, uSpin, uLieR, uRoad, uArcGlow, uMess;
vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(p.x*c + p.y*s, -p.x*s + p.y*c); }
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
const float PZ = ${POLE_A.z.toFixed(1)}; const float PY = ${POLE_A.y.toFixed(1)};
float psiF(vec2 p){ return (p.y + PZ)/sqrt((p.y+PZ)*(p.y+PZ) + p.x*p.x + 6.25) - (p.y - PZ)/sqrt((p.y-PZ)*(p.y-PZ) + p.x*p.x + 6.25); }
float ridgeF(float x){ float c = 0.5 + 0.5*cos(6.2831853*x); return c*c*c; }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+7.1)); }
`;
const DISH_FRAG = /* glsl */`
{
  vec3 P = vWP; vec3 Ng = normalize(vWN);
  float r = length(P.xz);
  vec2 er = P.xz / max(r, 1e-3);
  float wall = smoothstep(${(DISH_R - 4).toFixed(1)}, ${(DISH_R + 3).toFixed(1)}, r);
  // --- hammer marks: flat coords on the floor, wrapped coords on the wall
  vec2 uvF = P.xz / 41.0;
  vec2 uvW = vec2(atan(P.x, P.z) * 3.0, (r + P.y*0.8) / 41.0);
  vec4 hF = texture2D(uHammer, uvF), hW = texture2D(uHammer, uvW);
  vec4 hF2 = texture2D(uHammer, rot2(P.xz, 0.6) / 173.0 + 0.37);
  vec3 eT = vec3(-er.y, 0.0, er.x), eP = normalize(cross(eT, Ng));
  vec2 nF = (hF.rg - 0.5) * 2.0 + (hF2.rg - 0.5) * 0.7, nW = (hW.rg - 0.5) * 2.0;
  float bump = 0.24;
  vec3 Nf = normalize(Ng + (vec3(nF.x, 0.0, nF.y)) * bump);
  vec3 Nwl = normalize(Ng + (eT * nW.x + eP * nW.y) * bump * 0.5);
  vec3 N = normalize(mix(Nf, Nwl, wall));
  float cav = mix(hF.b, hW.b, wall);
  float scr = mix(max(hF.a, hF2.a*0.7), hW.a, wall);
  // --- brass: bright where touched, brown where not
  vec4 n1 = texture2D(uNoise, P.xz/197.0 + P.y*0.011), n2 = texture2D(uNoise, rot2(P.xz, 1.1)/61.0 + 0.3 + P.y*0.03), n3 = texture2D(uNoise, rot2(P.xz, 2.3)/17.0 + P.y*0.2);
  float pat = smoothstep(0.36, 0.80, n1.r*0.62 + n2.g*0.30 + cav*0.22 + wall*0.16 - 0.04);   // dirt sits in the lows and where no hand reaches
  vec3 bright = vec3(0.86, 0.60, 0.235), brown = vec3(0.30, 0.185, 0.075), dark = vec3(0.105, 0.070, 0.036);
  vec3 col = mix(bright, brown, pat);
  col = mix(col, dark, smoothstep(0.55, 1.0, pat) * (0.45 + 0.5*n3.b));
  col = mix(col, vec3(0.20,0.27,0.19), smoothstep(0.74, 0.92, n2.g*pat + wall*0.1) * 0.30);   // a breath of verdigris in the worst corners
  float rough = mix(0.21, 0.56, pat) + n3.b*0.07 + wall*0.16;
  rough += scr * 0.20 * (1.0 - pat*0.6);
  col *= 1.0 - scr * 0.10;
  N = normalize(N + eT * (scr - 0.3) * 0.05 * (1.0-pat));
  // smudges: where fingers rested, a greasy oval with ridges in it
  vec2 fp = P.xz - vec2(-23.0, 88.0); float fd = length(fp*vec2(1.0,0.7));
  float fmask = smoothstep(9.0, 4.0, fd) * (1.0 - wall);
  float ridge = sin((fd + 0.5*sin(atan(fp.y, fp.x)*3.0)) * 9.0);
  rough = mix(rough, 0.30 + 0.16*ridge, fmask*0.75);
  // --- the arc a hand has polished, with a line cut into it
  float aa = atan(P.x, P.z);
  float arcR = (r - ${ARC_R.toFixed(1)}) / ${ARC_W.toFixed(1)};
  float arc = smoothstep(1.0, 0.72, abs(arcR)) * smoothstep(${ARC_HALF.toFixed(2)}, ${(ARC_HALF * 0.82).toFixed(2)}, abs(aa)) * (1.0 - wall);
  float lathe = texture2D(uNoise, vec2(aa*3.0, r*1.7)).b;
  col = mix(col, vec3(0.95, 0.72, 0.33), arc*0.92);
  rough = mix(rough, 0.10 + lathe*0.10, arc);
  N = normalize(mix(N, normalize(Ng + (N-Ng)*0.35 + vec3(er.x,0.0,er.y)*(lathe-0.5)*0.06), arc));
  vec2 tuv = vec2(0.5 - aa/(${(ARC_HALF * 0.74).toFixed(3)}*2.0), 0.5 - arcR*0.62);
  float ink = (tuv.x > 0.0 && tuv.x < 1.0 && tuv.y > 0.0 && tuv.y < 1.0) ? texture2D(uText, tuv).r : 0.0;
  ink *= arc;
  col = mix(col, vec3(0.045,0.030,0.018) + vec3(1.0,0.72,0.36)*uArcGlow*0.55, ink*0.92);
  rough = mix(rough, 0.62, ink);
  float metal = 1.0;
  // --- iron filings lying on the floor (they turn with the stone)
  vec2 pf = rot2(P.xz, -(uRot + uSpin));
  float lie = clamp((uLieR - r) / 16.0, 0.0, 1.0);
  vec2 pf2 = rot2(pf, 0.9), pf3 = rot2(pf, 2.1);
  vec4 f1 = texture2D(uNoise, pf/151.0), f2 = texture2D(uNoise, pf2/53.0 + 0.5), f3 = texture2D(uNoise, pf3/19.0);
  float dens = mix(1.25, 0.30, smoothstep(34.0, 122.0, r)) + (f1.r - 0.5)*0.9 + (f2.g - 0.5)*0.45;
  dens = mix(dens, 1.3, lie);
  // the sand gathers along the field lines: the same lines the spires stand on
  float ps = psiF(pf);
  vec2 gp = vec2(psiF(pf + vec2(0.25, 0.0)) - ps, psiF(pf + vec2(0.0, 0.25)) - ps) / 0.25; float gl = max(length(gp), 1e-7);
  float dpole = min(length(vec3(pf.x, PY, pf.y - PZ)), length(vec3(pf.x, PY, pf.y + PZ)));
  float Lf = 0.8 + 18.0/(1.0 + pow(dpole/44.0, 3.0));
  float lg = log2((0.6*Lf + 1.6) * gl / 0.002) + 0.5, oc = floor(lg), fo = lg - oc, Dq = 0.002*exp2(oc);
  float fz = smoothstep(0.55, 1.0, fo);
  float stripe = mix(ridgeF(ps/Dq), ridgeF(ps/(Dq*2.0)), fz);
  float ps2 = ps + gl*0.3;
  float stripe2 = mix(ridgeF(ps2/Dq), ridgeF(ps2/(Dq*2.0)), fz);
  float thin = smoothstep(40.0, 120.0, r);
  dens += (stripe - 0.30) * mix(0.30, 0.85, thin) * (1.0 - lie) * (1.0 - wall);
  vec4 cb = texture2D(uComb, P.xz/${(DISH_R * 2).toFixed(1)} + 0.5);
  dens *= 1.0 - cb.a;
  dens *= 1.0 - smoothstep(0.0, 3.0, P.y);
  vec2 prd = rot2(P.xz, -uRot);                                             // the road belongs to the stone: it runs out from the gully
  float road = uRoad * smoothstep(4.6, 3.4, abs(prd.x)) * step(0.0, prd.y);
  dens *= 1.0 - road;
  dens *= 1.0 - smoothstep(0.55, 0.95, arc) * 0.0;
  float cover = smoothstep(0.42, 0.74, dens);
  // single grains at the thin edge of the sand: each grain is a cell, kept or not
  float gs = 5.5;
  vec2 gc = floor(pf*gs), gf = fract(pf*gs);
  vec2 gr = h22(gc);
  float grainD = length(gf - 0.5 - (gr-0.5)*0.5);
  float px = length(fwidth(pf*gs));
  float keep = step(1.0 - smoothstep(0.30, 0.66, dens), gr.x) * smoothstep(0.46, 0.46 - max(px, 0.08), grainD);
  float filings = max(cover, keep * step(0.2, dens));
  filings = mix(filings, smoothstep(0.30, 0.60, dens), smoothstep(0.5, 1.6, px));
  if (filings > 0.001) {
    // facets: every grain gets its own tilt
    vec3 fn = vec3(gr.x - 0.5, 0.0, gr.y - 0.5) * 2.0;
    vec2 gc2 = floor(pf*gs*2.3 + 3.7); vec2 gr2 = h22(gc2);
    fn += vec3(gr2.x - 0.5, 0.0, gr2.y - 0.5) * 1.6;
    float fade = 1.0 / (1.0 + px*px*1.6);
    // heaps and ripples of the sand bed
    vec2 dh = vec2(f2.g - texture2D(uNoise, (pf2+vec2(0.5,0.0))/53.0 + 0.5).g, f2.g - texture2D(uNoise, (pf2+vec2(0.0,0.5))/53.0 + 0.5).g) * 7.0
            + vec2(f3.g - texture2D(uNoise, (pf3+vec2(0.15,0.0))/19.0).g, f3.g - texture2D(uNoise, (pf3+vec2(0.0,0.15))/19.0).g) * 3.0;
    // after the ring: concentric grooves, like a record
    float gw = sin(r * 5.2 + f1.g*1.5);
    vec2 rdg = -(gp/gl) * (stripe2 - stripe) / 0.3 * 1.1 * (1.0 - lie);            // the ridges have height
    vec2 rdw = rot2(rdg, uRot + uSpin);
    vec3 Nfil = normalize(vec3(0.0,1.0,0.0) + fn * (0.62*(1.0 - lie*0.55)) * fade + vec3(dh.x, 0.0, dh.y) * (1.0-lie) + vec3(rdw.x, 0.0, rdw.y) + vec3(er.x, 0.0, er.y) * gw * 0.58 * lie);
    Nfil = normalize(mix(Ng, Nfil, 1.0 - wall));
    float flake = step(0.88, gr2.y);
    vec3 fcol = mix(vec3(0.070,0.072,0.080)*(0.5+0.9*gr.y), vec3(0.60,0.61,0.65), flake*fade);
    fn += vec3(gf.x - 0.5, 0.0, gf.y - 0.5) * 1.8;
    fcol *= mix(1.0, smoothstep(0.62, 0.30, grainD), fade*cover);
    N = normalize(mix(N, Nfil, filings));
    col = mix(col, fcol, filings);
    rough = mix(rough, mix(mix(0.58, 0.18, flake*fade), 0.27, lie) + (1.0-fade)*0.04, filings);
    metal = mix(metal, mix(0.80, 1.0, max(flake*fade, lie)), filings);
  }
  diffuseColor.rgb = col;
  roughnessFactor = clamp(rough, 0.05, 1.0);
  metalnessFactor = metal;
  normal = normalize((viewMatrix * vec4(N, 0.0)).xyz);
}
`;
function brassMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.3, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, dishU, { uNoise: G.uNoise, uComb: G.uComb, uTime: G.uTime, uRot: G.uRot, uSpin: G.uSpin, uLieR: G.uLieR, uRoad: G.uRoad, uArcGlow: G.uArcGlow, uMess: G.uMess });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + DISH_PARS)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + DISH_FRAG);
  };
  m.customProgramCacheKey = () => 'dish';
  return m;
}
function buildDish(scene) {
  dishU.uHammer.value = makeHammerTexture(); dishU.uText.value = makeInscription();
  const mat = brassMaterial();
  // floor: one fan of rings (shading is all per pixel), wall: lathe
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector2(DISH_R * i / 10, 0));
  for (let i = 1; i <= 40; i++) { const r = DISH_R + 29.6 * i / 40; pts.push(new THREE.Vector2(r, dishY(r))); }
  const yl = dishY(DISH_R + 29.6);
  pts.push(new THREE.Vector2(DISH_R + 30.6, yl + 1.2), new THREE.Vector2(DISH_R + 32.4, yl + 1.9), new THREE.Vector2(DISH_R + 34.0, yl + 1.6), new THREE.Vector2(DISH_R + 34.3, yl + 0.4),
    new THREE.Vector2(DISH_R + 32.2, yl - 0.6), new THREE.Vector2(DISH_R + 31.4, yl - 3));
  for (let i = 39; i >= 0; i--) { const r = DISH_R + 29.6 * i / 40; pts.push(new THREE.Vector2(r + 1.6, dishY(r) - 1.2)); }
  pts.push(new THREE.Vector2(DISH_R * 0.8, -1.4));
  const geo = new THREE.LatheGeometry(pts, LOW ? 120 : 220);
  const dish = new THREE.Mesh(geo, mat); dish.receiveShadow = true; dish.castShadow = true;
  scene.add(dish);
  // the desk the dish stands on
  const tm = new THREE.MeshStandardMaterial({ color: 0x3a2314, roughness: 0.46, metalness: 0 });
  tm.onBeforeCompile = sh => {
    sh.uniforms.uNoise = G.uNoise;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform sampler2D uNoise;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 p = vWP.xz; float warp = texture2D(uNoise, p/vec2(900.0, 160.0)).r;
          float g1 = texture2D(uNoise, vec2(p.x/700.0, (p.y + warp*60.0)/22.0)).g, g2 = texture2D(uNoise, vec2(p.x/160.0, p.y/5.0)).b;
          float ring = sin((p.y + warp*90.0)*0.55 + g1*6.0)*0.5+0.5;
          vec3 c = mix(vec3(0.115,0.058,0.028), vec3(0.30,0.165,0.075), g1*0.6 + ring*0.3);
          c *= 0.82 + 0.3*g2; diffuseColor.rgb = c; roughnessFactor = 0.34 + g2*0.2 + ring*0.08; }`);
  };
  const table = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), tm);
  table.position.y = -1.45; table.receiveShadow = true; scene.add(table);
  return { dish, mat, table };
}

// ------------------------------------------------------------------ lodestone
function buildStone(scene) {
  const x0 = -STONE.ax - 5, x1 = STONE.ax + 5, z0 = -STONE.az - 5, z1 = STONE.az + 5, st = LOW ? 0.55 : 0.34;
  const nx = Math.ceil((x1 - x0) / st), nz = Math.ceil((z1 - z0) / st);
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); geo.rotateX(-Math.PI / 2); geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const h = stoneLocalH(p.getX(i), p.getZ(i)); p.setY(i, h > 0.001 ? h : -0.6); }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.4 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uNoise = G.uNoise;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON; varying vec3 vTX; varying vec3 vTY; varying vec3 vTZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal; vTX = normalMatrix[0]; vTY = normalMatrix[1]; vTZ = normalMatrix[2];');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP; varying vec3 vON; varying vec3 vTX; varying vec3 vTY; varying vec3 vTZ; uniform sampler2D uNoise; float sDim = 1.0;
      vec4 tri(vec3 p, vec3 w, float s){ return texture2D(uNoise, p.zy*s)*w.x + texture2D(uNoise, p.xz*s)*w.y + texture2D(uNoise, p.xy*s)*w.z; }
      vec3 h33(vec3 c){ return fract(sin(vec3(dot(c, vec3(127.1,311.7,74.7)), dot(c, vec3(269.5,183.3,246.1)), dot(c, vec3(113.5,271.9,124.6))))*43758.5453); }
      // nearest of the scattered points round p: xyz = that point's own random numbers, w = how far inside its cell we are (0 on the border)
      vec4 vor(vec3 p){
        vec3 b = floor(p - 0.5), f = p - b, id = vec3(0.0); float d1 = 9.0, d2 = 9.0;
        for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) for (int k = 0; k < 2; k++) {
          vec3 o = vec3(float(i), float(j), float(k)), h = h33(b + o), r = o + 0.15 + 0.7*h - f; float d = dot(r, r);
          if (d < d1) { d2 = d1; d1 = d; id = h; } else if (d < d2) d2 = d;
        }
        return vec4(id, sqrt(d2) - sqrt(d1));
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec3 P = vOP; vec3 on = normalize(vON);
        vec3 w = pow(abs(on), vec3(4.0)); w /= (w.x+w.y+w.z);
        vec4 a = tri(P, w, 1.0/93.0), b = tri(P + 7.0, w, 1.0/41.0), c = tri(P + 3.0, w, 1.0/17.0);
        float px = length(fwidth(P));
        // only the broad swell of the surface is bumped; everything finer is done with whole crystal faces below
        float hgt = a.r*1.0 + b.g*0.55;
        vec3 dpx = dFdx(vViewPosition), dpy = dFdy(vViewPosition);
        float hx = dFdx(hgt), hy = dFdy(hgt);
        vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
        normal = normalize(abs(det)*normal - sign(det)*(hx*r1 + hy*r2) * 0.9);
        // magnetite breaks along flat faces: big planes first, then smaller ones on the fresh breaks, then crystal glints
        vec3 q = vec3(P.x + 0.41*P.y, P.y + 0.63*P.z, P.z + 0.47*P.x - 0.3*P.y);
        vec4 k1 = vor(q*0.13), k2 = vor(q*0.55 + 5.0), k3 = vor(q*2.6 + 9.0);
        float f1 = 1.0/(1.0 + px*px*0.13*0.13*4.0), f2 = 1.0/(1.0 + px*px*0.55*0.55*4.0), f3 = 1.0/(1.0 + px*px*2.6*2.6*5.0);
        // most of it is fresh fracture (iron black, grey sheen); patches of older weathered skin
        float fresh = smoothstep(0.34, 0.50, a.r*0.62 + b.g*0.50 + (k1.x - 0.5)*0.22);
        vec3 tl = (k1.xyz - 0.5)*0.62*f1 + (k2.xyz - 0.5)*0.42*f2*mix(0.4, 1.0, fresh) + (k3.xyz - 0.5)*0.22*f3*fresh;
        normal = normalize(normal + vTX*tl.x + vTY*tl.y + vTZ*tl.z);
        vec3 col = mix(vec3(0.020,0.020,0.023), vec3(0.060,0.062,0.070), k1.y*0.5*f1 + k2.x*0.5*f2);
        col = mix(col, vec3(0.030,0.029,0.028), (1.0 - fresh)*0.6);
        // cracks run where two faces meet; rust sits only in them and in the pits of the old skin
        float w1 = fwidth(k1.w) + 0.012, w2 = fwidth(k2.w) + 0.03;
        float open1 = smoothstep(0.38, 0.62, b.r + (a.g - 0.5)*0.6);                 // a crack opens along some edges, not round every face
        float seam = max((1.0 - smoothstep(0.0, 0.03 + w1, k1.w)) * f1 * open1, (1.0 - smoothstep(0.0, 0.05 + w2, k2.w)) * 0.30 * f2 * (1.0 - fresh*0.6));
        float pit = smoothstep(0.66, 0.78, c.g) * (1.0 - fresh) * 0.6;
        float crev = clamp(max(seam, pit), 0.0, 1.0);
        float rusty = crev * smoothstep(0.35, 0.6, b.r + (k1.z - 0.5)*0.3);
        col = mix(col * (1.0 - crev*0.75), vec3(0.090,0.040,0.016), rusty*0.75);
        // the few faces that happen to mirror the lamp or the window
        float spark = min((step(0.86, k3.y)*f3 + step(0.80, k2.y)*f2*0.5) * fresh * (1.0 - crev), 1.0);
        float rough = mix(0.84, 0.46, fresh) - k2.z*0.14*f2 - k1.z*0.10*f1 + crev*0.3;
        rough = mix(rough, 0.16, spark); col = mix(col, vec3(0.40,0.41,0.46), spark*0.6);
        // the foot stands in filings
        float foot = smoothstep(4.5, 0.3, P.y + (b.r - 0.5)*3.0);
        col = mix(col, vec3(0.034,0.035,0.040), foot*0.85); rough = mix(rough, 0.62, foot*0.7);
        float ao = mix(0.30, 1.0, smoothstep(0.0, 3.5, P.y)) * (1.0 - seam*0.5);
        diffuseColor.rgb = col * ao;
        roughnessFactor = clamp(rough, 0.08, 1.0);
        metalnessFactor = mix(0.70, 0.92, fresh) * (1.0 - rusty*0.7) + spark*0.08;
        sDim = mix(0.38, 1.0, max(fresh*0.8, spark));       // weathered skin has no glaze: it must not flare when the lamp grazes it
      }`)
      .replace('#include <opaque_fragment>', 'outgoingLight *= sDim;\n#include <opaque_fragment>');
  };
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// ------------------------------------------------------------------ the ring that arrives late
function buildRing(scene) {
  const geo = new THREE.TorusGeometry(RING_R, RING_TUBE, 28, LOW ? 120 : 220); geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.2 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uNoise = G.uNoise;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; uniform sampler2D uNoise;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float a = atan(vOP.x, vOP.z); float rr = length(vOP.xz) - ${RING_R.toFixed(1)}; float t = atan(vOP.y, rr);
        float line = texture2D(uNoise, vec2(a*0.35, t*2.4)).b;               // turned on a lathe: lines run round the ring
        float wear = texture2D(uNoise, vec2(a*2.0, t*0.6)).r;
        vec3 col = mix(vec3(0.88,0.63,0.26), vec3(0.62,0.40,0.15), smoothstep(0.45,0.8,wear)*0.55);
        diffuseColor.rgb = col * (0.92 + line*0.12);
        roughnessFactor = 0.15 + line*0.15 + smoothstep(0.5,0.85,wear)*0.16;
        vec3 vt = normalize((viewMatrix * vec4(0.0,1.0,0.0,0.0)).xyz);
        normal = normalize(normal + vt*(line-0.5)*0.10); }`);
  };
  const ring = new THREE.Mesh(geo, mat); ring.castShadow = true; ring.receiveShadow = true; ring.visible = false; ring.position.y = 190;
  scene.add(ring);
  return ring;
}

// ------------------------------------------------------------------ dust in the lamp light
function buildDust(scene) {
  const n = LOW ? 140 : 320, r = rng(9), pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = (r() - 0.5) * 44; pos[i * 3 + 1] = 0.4 + r() * 9; pos[i * 3 + 2] = (r() - 0.5) * 44; seed[i] = r(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const U = { uTime: G.uTime, uC: { value: new THREE.Vector3() }, uFocus: { value: 30 }, uPx: { value: 720 }, uAmt: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uTime, uFocus, uPx; uniform vec3 uC; varying float vA; varying float vBlur;
      void main(){ vec3 p = position; p.xz = mod(p.xz - uC.xz + 22.0, 44.0) - 22.0 + uC.xz; p.y += uC.y - 1.6;
        float t = uTime*0.12 + aSeed*40.0;
        p += vec3(sin(t*1.3 + aSeed*9.0), sin(t*0.7)*0.6 - mod(uTime*0.05*(0.5+aSeed), 2.0)*0.0, cos(t*1.1 + aSeed*5.0)) * 1.4;
        vec4 mv = viewMatrix * vec4(p, 1.0); float z = -mv.z;
        float coc = abs(1.0/uFocus - 1.0/max(z, 0.3)) * 26.0;
        float size = (0.03/ max(z,0.3) + coc*0.016) * uPx;
        vBlur = clamp(coc*1.6, 0.0, 1.0);
        vA = (0.5 + 0.5*sin(t*3.0 + aSeed*20.0)) * smoothstep(0.4, 2.0, z) * smoothstep(24.0, 9.0, z) * min(1.0, 3.0/(size*size*0.25+1.0));
        gl_PointSize = clamp(size, 1.5, 64.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; varying float vBlur; uniform float uAmt;
      void main(){ float d = length(gl_PointCoord - 0.5)*2.0; float a = mix(smoothstep(1.0, 0.0, d), smoothstep(1.0, 0.82, d)*(0.55+0.45*d), vBlur);
        gl_FragColor = vec4(vec3(1.0,0.74,0.42) * a * vA * uAmt * 0.38, 1.0); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 20; scene.add(pts);
  return { pts, U };
}

// ------------------------------------------------------------------ assemble
export function buildWorld(scene, renderer) {
  buildRoom(scene, renderer);
  scene.fog = new THREE.FogExp2(0x191009, 0.0012);
  const lamp = new THREE.DirectionalLight(0xffbe7c, 3.4);
  lamp.castShadow = true; lamp.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
  lamp.shadow.bias = -0.0009; lamp.shadow.normalBias = 0.11; lamp.shadow.radius = 2.2;
  scene.add(lamp, lamp.target);
  const win = new THREE.DirectionalLight(0x86a8e0, 1.15); win.position.copy(WINDOW).multiplyScalar(300); scene.add(win);
  scene.add(new THREE.HemisphereLight(0x4f6a96, 0x4a3520, 0.42));
  function aimShadow(cx, cz, half) {
    const c = lamp.shadow.camera; if (c.right !== half) { c.left = c.bottom = -half; c.right = c.top = half; c.near = 10; c.far = 700; c.updateProjectionMatrix(); }
    // snap to texels so the shadow edge doesn't swim while walking
    const tex = half * 2 / lamp.shadow.mapSize.x; cx = Math.round(cx / tex) * tex; cz = Math.round(cz / tex) * tex;
    lamp.target.position.set(cx, 0, cz); lamp.position.set(cx, 0, cz).addScaledVector(LAMP, 350); lamp.target.updateMatrixWorld();
  }
  aimShadow(0, 60, 70);
  const setShadowSize = n => { if (lamp.shadow.mapSize.x === n) return; lamp.shadow.mapSize.set(n, n); if (lamp.shadow.map) { lamp.shadow.map.dispose(); lamp.shadow.map = null; } };
  const d = buildDish(scene), stone = buildStone(scene), ring = buildRing(scene), dust = buildDust(scene);
  return { ...d, stone, ring, dust, lamp, aimShadow, setShadowSize };
}
