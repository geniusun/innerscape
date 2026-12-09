// the worn fur rug: shell fur, bald patches, stitched figures, stroke reveal
import { THREE, COMMON, COMMON_V, TAIL, sharedUniforms, LOW, RUG_R, rng, vnoise } from './core.js';
import { PANE_COLORS } from './glass.js';

const SIZE = 56, HALF = SIZE / 2;
const GA = new THREE.Vector2(0.78, 0.62).normalize();          // base grain direction (xz)
const GP = new THREE.Vector2(-GA.y, GA.x);
export const SEQUENCE = [2, 5, 0, 4, 6, 1, 3];                  // pane order hidden in the knots

export function grainAt(x, z) {
  const u = x * GA.x + z * GA.y;
  const k = -4.0 * 0.09 * Math.cos(u * 0.09 + 1.0);
  const gx = GA.x + k * GP.x, gz = GA.y + k * GP.y, l = Math.hypot(gx, gz);
  return [gx / l, gz / l];
}
export function rugOutline(a) { return RUG_R * (0.93 + 0.07 * Math.cos(4 * a + 0.6) + 0.035 * Math.cos(7 * a + 1.3) + 0.02 * Math.cos(13 * a + 0.4)); }
export function onRug(x, z, pad = 0) { return Math.hypot(x, z) < rugOutline(Math.atan2(z, x)) - pad; }

// paper-doll outline; template feet at z=8.2, head top around z=-9.8
function figure(cx, zFeet, s, handL, handR) {
  const t = [[-0.55, -6.9], [-2.5, -6.3], handL, [handL[0] + 0.9, handL[1] + 0.7], [-1.9, -3.9], [-1.9, 1.2], [-2.7, 8.0], [-1.1, 8.2], [0, 2.8], [1.1, 8.2], [2.7, 8.0], [1.9, 1.2], [1.9, -3.9], [handR[0] - 0.9, handR[1] + 0.7], handR, [2.5, -6.3], [0.55, -6.9]];
  const W = p => [cx + p[0] * s, zFeet + (p[1] - 8.2) * s];
  const body = t.map(W);
  const head = []; for (let i = 0; i <= 22; i++) { const a = Math.PI / 2 + 0.38 + i / 22 * (Math.PI * 2 - 0.76); head.push(W([Math.cos(a) * 1.55, -8.35 + Math.sin(a) * 1.55])); }
  return { body, head, W };
}
const BIG = figure(-3.6, 8.6, 1.0, [-4.7, -1.4], [4.9, 0.2]);
const SMALL = figure(4.7, 8.6, 0.58, [-4.75, -4.6], [4.3, -1.8]);
export const KNOTS = [BIG.W([0, -9.9]), BIG.W([-4.7, -1.4]), BIG.W([-1.9, 8.1]), [1.62, 0.72], SMALL.W([0, -9.9]), SMALL.W([1.9, 8.1]), SMALL.W([4.3, -1.8])];

export function buildRug(scene) {
  const S = LOW ? 1024 : 2048, px = m => (m + HALF) / SIZE * S;
  // --- channel R: stitches, G: bald mask, B: hide panel tone
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); return [c, g]; };
  const [cS, gS] = mk(), [cB, gB] = mk();
  const path = (g, pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(px(p[0]), px(p[1])) : g.moveTo(px(p[0]), px(p[1]))); };
  const allPaths = [BIG.body, BIG.head, SMALL.body, SMALL.head];
  // bald, worn zones follow the figures (people walked the seams bare), plus a few stray ones
  gB.lineCap = gB.lineJoin = 'round'; gB.strokeStyle = '#fff'; gB.fillStyle = '#fff';
  gB.globalCompositeOperation = 'lighter'; gB.globalAlpha = 0.15;
  const r = rng(5), strays = [];
  for (let i = 0; i < 9; i++) { const a = r() * 6.283, R = 9 + r() * 10; strays.push([Math.cos(a) * R, Math.sin(a) * R, 1 + r() * 2.2, 0.7 + r() * 1.4, r() * 3]); }
  for (let k = 0; k < 9; k++) {            // stacked strokes = soft falloff without ctx.filter
    const f = 1 - k / 9;
    gB.lineWidth = S / SIZE * (0.45 + 1.5 * f); allPaths.forEach(p => { path(gB, p); gB.stroke(); });
    strays.forEach(e => { gB.beginPath(); gB.ellipse(px(e[0]), px(e[1]), S / SIZE * e[2] * (0.4 + f), S / SIZE * e[3] * (0.4 + f), e[4], 0, 6.283); gB.fill(); });
  }
  gB.globalAlpha = 1; gB.globalCompositeOperation = 'source-over';
  // stitches: running stitch, slightly irregular
  gS.lineCap = 'round'; gS.strokeStyle = '#fff';
  const stitch = (pts, w, dash, gap) => {
    gS.lineWidth = w;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (dash + gap)));
      for (let k = 0; k < n; k++) {
        const t0 = (k + 0.12) / n, t1 = (k + dash / (dash + gap)) / n, j = () => (r() - 0.5) * 0.07;
        gS.beginPath(); gS.moveTo(px(a[0] + (b[0] - a[0]) * t0 + j()), px(a[1] + (b[1] - a[1]) * t0 + j())); gS.lineTo(px(a[0] + (b[0] - a[0]) * t1 + j()), px(a[1] + (b[1] - a[1]) * t1 + j())); gS.stroke();
      }
    }
  };
  const tw = S / SIZE * 0.085;
  allPaths.forEach(p => stitch(p, tw, 0.42, 0.24));
  // small cross-stitches along the big seams
  const cross = (x, z, a) => { const c = Math.cos(a) * 0.16, s = Math.sin(a) * 0.16; gS.lineWidth = tw * 0.7; gS.beginPath(); gS.moveTo(px(x - c), px(z - s)); gS.lineTo(px(x + c), px(z + s)); gS.stroke(); };
  [BIG.body, SMALL.body].forEach(pts => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / 1.3), an = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2; for (let k = 1; k < n; k++) cross(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, an); } });
  // merge channels + voronoi hide panels
  const dS = gS.getImageData(0, 0, S, S).data, dB = gB.getImageData(0, 0, S, S).data;
  const [cM, gM] = mk(), img = gM.createImageData(S, S), o = img.data;
  const CELL = 6.5, P = 512, pan = new Uint8Array(P * P);
  const jit = (i, j, k) => vnoise(i * 7.13 + k * 3.1, j * 5.77 + k, 31) ;
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
    const wx = x / P * SIZE, wz = y / P * SIZE, ci = Math.floor(wx / CELL), cj = Math.floor(wz / CELL);
    let f1 = 1e9, f2 = 1e9, id = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = ci + di, j = cj + dj, qx = (i + 0.15 + jit(i, j, 0) * 0.7) * CELL, qz = (j + 0.15 + jit(i, j, 1) * 0.7) * CELL, d = Math.hypot(qx - wx, qz - wz);
      if (d < f1) { f2 = f1; f1 = d; id = jit(i, j, 2); } else if (d < f2) f2 = d;
    }
    const seam = Math.min(1, (f2 - f1) / 0.22);
    pan[y * P + x] = Math.round((0.25 + id * 0.6) * 255 * (0.78 + 0.22 * seam));
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    o[i] = dS[i]; o[i + 1] = dB[i]; o[i + 2] = pan[((y * P / S) | 0) * P + ((x * P / S) | 0)]; o[i + 3] = 255;
  }
  gM.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(cM); map.anisotropy = 8; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
  map.flipY = false;

  // --- reveal canvas (R: combed/revealed, G: ruffled)
  const RS = 256, cR = document.createElement('canvas'); cR.width = cR.height = RS;
  const gR = cR.getContext('2d'); gR.fillStyle = '#000'; gR.fillRect(0, 0, RS, RS);
  const rev = new THREE.CanvasTexture(cR); rev.flipY = false; rev.generateMipmaps = false; rev.minFilter = THREE.LinearFilter;
  const rpx = m => (m + HALF) / SIZE * RS;
  const blob = (x, z, rad, col) => {
    const g = gR.createRadialGradient(rpx(x), rpx(z), 0, rpx(x), rpx(z), rad / SIZE * RS);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    gR.globalCompositeOperation = 'lighter'; gR.fillStyle = g; gR.beginPath(); gR.arc(rpx(x), rpx(z), rad / SIZE * RS, 0, 6.283); gR.fill();
    rev.needsUpdate = true;
  };

  // checkpoints along the stitch lines
  const checks = [];
  allPaths.forEach(pts => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.4)); for (let k = 0; k < n; k++) checks.push({ x: a[0] + (b[0] - a[0]) * k / n, z: a[1] + (b[1] - a[1]) * k / n, on: false }); } });

  // --- shell fur
  const NL = LOW ? 9 : 16;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-HALF, 0, -HALF, HALF, 0, -HALF, HALF, 0, HALF, -HALF, 0, HALF], 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  g.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: NL }, (_, i) => i / (NL - 1))), 1));
  g.instanceCount = NL;
  const knotU = KNOTS.map(k => new THREE.Vector3(k[0], k[1], 0));
  const U = sharedUniforms({
    uMap: { value: map }, uRev: { value: rev }, uKnots: { value: knotU },
    uKCol: { value: SEQUENCE.map(i => PANE_COLORS[i]) }, uAll: { value: 0 },
  });
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      attribute float aL; varying vec3 vW; varying float vL;
      void main(){ vL = aL; vW = vec3(position.x, 0.03 + aL*0.095, position.z); gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.0); }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec3 vW; varying float vL;
      uniform sampler2D uMap, uRev; uniform vec3 uKnots[7]; uniform vec3 uKCol[7]; uniform float uAll;
      const vec2 GA = vec2(${GA.x.toFixed(4)}, ${GA.y.toFixed(4)}); const vec2 GP = vec2(${GP.x.toFixed(4)}, ${GP.y.toFixed(4)});
      void main(){
        vec2 p = vW.xz; float L = vL;
        float rr = length(p), an = atan(p.y, p.x);
        float ro = ${RUG_R.toFixed(1)} * (0.93 + 0.07*cos(4.0*an+0.6) + 0.035*cos(7.0*an+1.3) + 0.02*cos(13.0*an+0.4));
        vec4 nA = texture2D(uNoise, p*0.045);
        vec4 nB = texture2D(uNoise, p*0.33 + 0.2);
        float edge = ro - rr + (nB.r-0.5)*0.9;
        if (edge < 0.0) discard;
        vec2 uv = (p + ${HALF.toFixed(1)}) / ${SIZE.toFixed(1)};
        vec4 m = texture2D(uMap, uv);
        vec4 rv = texture2D(uRev, uv); rv.r = max(rv.r, uAll);
        float ug = dot(p, GA);
        float kk = -0.36*cos(ug*0.09 + 1.0);
        vec2 grain = normalize(GA + kk*GP);
        float tone = m.b;
        float bald = smoothstep(0.30, 0.62, m.g*1.25 - nB.g*0.42 + smoothstep(0.66, 0.8, nA.g)*0.5);
        float len = (1.0 - bald) * (0.45 + 0.55*nB.b) * smoothstep(0.0, 1.6, edge) * (0.55 + 0.45*smoothstep(0.1,0.35,tone));
        len *= 1.0 - 0.30*rv.r; len = max(len - rv.g*0.2*nB.r, 0.0);
        // strand cells, long along the grain
        vec2 q = p - grain * (L*0.09 + L*L*0.06) * (1.0 + 0.6*rv.r);
        float lock = texture2D(uNoise, vec2(dot(p, GA)*0.035, (dot(p, GP) + 4.0*sin(ug*0.09 + 1.0))*0.55)).r;
        len *= 0.7 + 0.6*lock;
        vec2 cell = vec2(dot(q, GA), dot(q, GP) + 4.0*sin(dot(q, GA)*0.09 + 1.0)) * vec2(9.0, 190.0);
        cell.y += sin(cell.x*2.1 + hash21(vec2(floor(cell.y*0.25), 5.0))*6.28)*0.9;
        cell.x += hash21(vec2(floor(cell.y), 3.0))*7.0;
        vec2 id = floor(cell), fc = fract(cell) - 0.5;
        float aa = clamp(max(fwidth(cell.x), fwidth(cell.y))*0.55, 0.0, 1.0);
        float rnd = mix(hash21(id), 0.62, aa);
        float sh = (0.35 + 0.65*rnd) * len;
        vec3 V = normalize(cameraPosition - vW);
        vec3 col;
        // fur colour: sewn hides in different greys, guard hairs
        vec3 dark = vec3(0.040,0.035,0.033), mid = vec3(0.150,0.128,0.112), pale = vec3(0.36,0.325,0.28);
        float tv = tone*1.15 - 0.12 + (rnd-0.5)*0.55 + (nA.r-0.5)*0.5 + (lock-0.5)*0.5;
        vec3 fur = mix(dark, mid, smoothstep(0.15, 0.6, tv)); fur = mix(fur, pale, smoothstep(0.65, 1.15, tv));
        fur *= 0.82 + 0.36*mix(hash21(id + 7.0), 0.5, aa);
        fur = mix(fur, fur*1.35 + 0.03, rv.r*0.6);                // combed track
        fur *= 1.0 - rv.g*0.3;
        float leanF = 0.55 - 0.3*rv.r + (rnd-0.5)*0.3 + rv.g*0.5;
        vec3 Tf = normalize(vec3(grain.x, leanF, grain.y));
        float TLf = dot(Tf, SUN), THf = dot(Tf, normalize(SUN + V));
        vec3 Nf = vec3(0.0,1.0,0.0);
        float far = smoothstep(0.30, 0.95, aa);
        float vg = dot(p, GP) + 4.0*sin(ug*0.09 + 1.0);
        float fib = texture2D(uNoise, vec2(ug*0.9, vg*2.6)).r * 0.55 + texture2D(uNoise, vec2(ug*3.1, vg*8.0)).g * 0.45;
        if (L < 0.001) {
          // hide / leather under the fur
          vec4 nC = texture2D(uNoise, p*0.41 + nB.rg*0.3);
          float crease = 1.0 - smoothstep(0.0, 0.07, nC.a);
          vec3 leather = mix(vec3(0.085,0.066,0.052), vec3(0.17,0.135,0.105), nC.r) * (1.0 - crease*0.5);
          float dust = (1.0 - rv.r) * (0.55 + 0.45*nB.r);
          leather = mix(leather, vec3(0.17,0.175,0.19), dust*0.5);
          vec3 N = normalize(vec3((nC.g-0.5)*0.5, 1.0, (nC.b-0.5)*0.5));
          vec3 skin = leather*(SUNC*max(dot(N,SUN),0.0) + ambient(N));
          // stitches (raised thread)
          float st = m.r * max(rv.r, 0.05) * bald;
          vec3 thread = mix(vec3(0.86,0.80,0.66), vec3(0.95,0.93,0.86), nC.b) * (SUNC*0.45 + ambient(vec3(0.0,1.0,0.0)));
          skin = mix(skin, thread, smoothstep(0.25, 0.7, st*1.6));
          // knots
          for (int i = 0; i < 7; i++) {
            float d = length(p - uKnots[i].xy);
            float disc = smoothstep(0.40, 0.30, d) * smoothstep(0.3, 0.8, rv.r);
            float ringK = smoothstep(0.06, 0.0, abs(d-0.5)) * smoothstep(0.3, 0.8, rv.r) * 0.5;
            vec3 kc = uKCol[i];
            skin = mix(skin, kc*(SUNC*0.30 + ambient(vec3(0.0,1.0,0.0))*0.8) + kc*uKnots[i].z*5.0, clamp(disc + ringK, 0.0, 1.0));
            skin += kc * uKnots[i].z * exp(-d*d*0.5) * 0.8;
          }
          vec3 under = mix(vec3(0.03,0.025,0.022), vec3(0.10,0.085,0.07), tone) * (SUNC*0.10 + ambient(vec3(0.0,1.0,0.0))*0.6);
          col = mix(under, skin, smoothstep(0.0, 0.5, bald));
          vec3 farFur = fur * (SUNC*(0.20*sqrt(max(1.0-TLf*TLf,0.0)) + 0.19)*0.62 + ambient(Nf)*0.6) + SUNC*(fur*0.6+0.05)*pow(max(1.0-THf*THf,0.0), 38.0)*0.3;
          farFur *= 0.72 + 0.56*fib;
          col = mix(col, farFur, smoothstep(0.0, 0.6, far)*smoothstep(0.05, 0.3, len));
          col += mix(vec3(0.3,0.27,0.24), leather, bald) * redSpill(vW, vec3(0.0,1.0,0.0));
        } else {
          float hN = L / max(sh*(1.0 - far), 0.001);
          if (hN > 1.0) discard;
          float wdt = (1.0 - hN*hN) * 0.30 + 0.04 + aa;
          if (abs(fc.y + (rnd-0.5)*0.3) > wdt || abs(fc.x) > 0.5 - 0.03*(1.0-aa)) discard;
          float tip = hN*hN;
          fur = mix(fur, vec3(0.62,0.67,0.76), tip * smoothstep(0.6, 0.9, nB.g + rnd*0.3) * 0.18 * (1.0-rv.r));   // frost on tips
          float ao = mix(0.42, 1.0, L);
          float diff = sqrt(max(1.0 - TLf*TLf, 0.0));
          float spec = pow(max(1.0 - THf*THf, 0.0), 38.0);
          col = fur * (SUNC*(0.20*diff + 0.19) * ao + ambient(Nf)*ao*0.9);
          col += SUNC * (fur*0.6 + 0.05) * spec * 0.55 * ao;
          col = mix(col, fur * (SUNC*(0.20*diff + 0.19)*0.62 + ambient(Nf)*0.6) * (0.72 + 0.56*fib), far);
          col += fur * redSpill(vW, Nf) * ao;
        }
        col = applyFog(col, vW);
        gl_FragColor = vec4(col, 1.0);
        ${TAIL}
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = -40;
  scene.add(mesh);

  const api = {
    U, checks, revealed: 0, done: false,
    // returns +1 with grain, -1 against, 0 neither
    stroke(x, z, dx, dz) {
      if (!onRug(x, z)) return 0;
      const l = Math.hypot(dx, dz); if (l < 1e-4) return 0;
      const [gx, gz] = grainAt(x, z), d = (dx * gx + dz * gz) / l;
      if (d > 0.35) {
        blob(x, z, 1.9, 'rgba(120,0,0,0.5)');
        let n = 0; for (const c of checks) { if (!c.on && Math.hypot(c.x - x, c.z - z) < 1.7) c.on = true; if (c.on) n++; }
        api.revealed = n / checks.length;
        return 1;
      }
      if (d < -0.35) { blob(x, z, 1.5, 'rgba(0,90,0,0.5)'); return -1; }
      return 0;
    },
    setKnotPulse(i, v) { knotU[i].z = v; },
  };
  return api;
}
