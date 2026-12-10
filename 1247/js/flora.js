// the camphor tree, rapeseed, grass. Leaf and flower shapes are drawn in code onto canvases.
import { THREE, G, GLSL_COMMON, GLSL_SIL, commonUniforms, patch, groundH, rimU, fieldKind, RIDGES, ridgePoint, ridgeLen, BELL, RIM, rng, vnoise, clamp, ss, LOW } from './core.js';
import { MIRROR_LAYER } from './env.js';
import { carveTexture } from './props.js';

const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const mirrored = o => { o.layers.enable(MIRROR_LAYER); return o; };
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// ------------------------------------------------------------ camphor leaves: a spray of pointed oval leaves
function leafTexture() {
  return canvasTex(512, 512, (x, W) => {
    const r = rng(5);
    const leaf = (cx, cy, a, L, col, rib) => {
      x.save(); x.translate(cx, cy); x.rotate(a);
      x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(L * 0.25, -L * 0.48, L * 0.75, -L * 0.36, L, 0); x.bezierCurveTo(L * 0.75, L * 0.36, L * 0.25, L * 0.48, 0, 0);
      x.fillStyle = col; x.fill();
      x.strokeStyle = rib; x.lineWidth = 0.8; x.beginPath(); x.moveTo(1, 0); x.lineTo(L * 0.94, 0); x.stroke();
      x.restore();
    };
    const cols = ['#1d3d14', '#234a17', '#2b571b', '#34641f', '#3f7324', '#4f842a', '#639432', '#7fa53c'];
    // twigs first
    x.strokeStyle = '#3b2f20'; x.lineWidth = 2.2; x.lineCap = 'round';
    const tw = [];
    for (let i = 0; i < 13; i++) { const a = r() * 6.283, l = 90 + r() * 135; const p = [256 + Math.cos(a) * l, 256 + Math.sin(a) * l, a]; tw.push(p); x.beginPath(); x.moveTo(256 + Math.cos(a) * 16, 256 + Math.sin(a) * 16); x.quadraticCurveTo(256 + Math.cos(a + 0.3) * l * 0.5, 256 + Math.sin(a + 0.3) * l * 0.5, p[0], p[1]); x.stroke(); }
    for (let i = 0; i < 1000; i++) {
      const t = tw[i % tw.length], k = 0.12 + r() * 0.95, px = 256 + (t[0] - 256) * k + (r() - 0.5) * 60, py = 256 + (t[1] - 256) * k + (r() - 0.5) * 60;
      if (Math.hypot(px - 256, py - 256) > 232) continue;
      const ci = Math.min(cols.length - 1, Math.floor(Math.pow(r(), 1.25) * cols.length * (0.45 + 0.55 * i / 1000)));
      leaf(px, py, r() * 6.283, 12 + r() * 9, r() < 0.02 ? '#8a5a2a' : cols[ci], 'rgba(170,200,110,.4)');
    }
  });
}

// ------------------------------------------------------------ tree
function tubes(paths, sides = 7) {
  const pos = [], nor = [], uv = [], idx = [];
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), up = new THREE.Vector3(0.21, 0.3, 0.93).normalize();
  for (const path of paths) {
    const curve = new THREE.CatmullRomCurve3(path.map(p => p.p)), rings = path.rings || Math.max(4, path.length * 3), base = pos.length / 3;
    for (let i = 0; i <= rings; i++) {
      const t = i / rings; curve.getPoint(t, P); curve.getTangent(t, T);
      const ft = t * (path.length - 1), i0 = Math.min(path.length - 2, Math.floor(ft)), rr = path[i0].r + (path[i0 + 1].r - path[i0].r) * (ft - i0);
      N.crossVectors(T, up).normalize(); B.crossVectors(T, N).normalize();
      for (let s = 0; s <= sides; s++) {
        const a = s / sides * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        const k = 1 + (path.rough || 0) * (vnoise(s * 1.9 + path.seed, t * 6, 71) - 0.5);
        pos.push(P.x + (N.x * c + B.x * sn) * rr * k, P.y + (N.y * c + B.y * sn) * rr * k, P.z + (N.z * c + B.z * sn) * rr * k);
        nor.push(N.x * c + B.x * sn, N.y * c + B.y * sn, N.z * c + B.z * sn); uv.push(s / sides, t * curve.getLength() * 0.2);
      }
    }
    const W = sides + 1;
    for (let i = 0; i < rings; i++) for (let s = 0; s < sides; s++) { const a = base + i * W + s, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

export function buildTree(scene) {
  const r = rng(1247), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const paths = [], puffs = [];
  const y0 = groundH(0, 0) - 0.25;
  // trunk: short, very thick, leaning a little
  const trunk = [{ p: V(0, y0, 0), r: 2.1 }, { p: V(0.03, y0 + 0.5, 0), r: 1.5 }, { p: V(0.08, y0 + 1.3, 0.02), r: 1.26 }, { p: V(0.14, y0 + 2.3, 0.05), r: 1.16 }, { p: V(0.18, y0 + 3.3, 0.06), r: 1.08 }];
  trunk.rings = 14; trunk.rough = 0.22; trunk.seed = 1; paths.push(trunk);
  // roots fanning out over the mound
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * 6.283 + r() * 0.5, L = 2.2 + r() * 1.6, c = Math.sin(a), s = Math.cos(a);
    const rt = [0, 0.4, 0.75, 1].map(k => ({ p: V(c * (0.7 + L * k), Math.max(groundH(c * (0.7 + L * k), s * (0.7 + L * k)) - 0.03 - k * 0.12, y0 + 0.9 - k * 2.2), s * (0.7 + L * k)), r: 0.34 * (1 - k * 0.8) + 0.04 }));
    rt.rough = 0.3; rt.seed = 20 + i; paths.push(rt);
  }
  const top = V(0.18, y0 + 3.0, 0.06);
  const grow = (start, az, el, len, r0, depth, bend) => {
    const n = depth === 0 ? 5 : 4, path = [{ p: start.clone(), r: r0 }], p = start.clone();
    for (let i = 1; i <= n; i++) {
      el = Math.min(1.25, el + bend * (0.6 + r() * 0.8)); az += (r() - 0.5) * 0.5;
      p.add(V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(len / n));
      path.push({ p: p.clone(), r: r0 * (1 - i / n * 0.72) });
      if (depth < 2 && i >= 2 && (i < n || depth === 0)) {
        const kids = depth === 0 ? 2 : 1;
        for (let k = 0; k < kids; k++) grow(p.clone(), az + (k ? -1 : 1) * (0.6 + r() * 0.7), 0.15 + r() * 0.7, len * (0.52 + r() * 0.16), r0 * (1 - i / n * 0.72) * 0.62, depth + 1, 0.16);
      }
    }
    path.seed = paths.length; path.rough = 0.15; paths.push(path);
    puffs.push({ c: p.clone(), R: depth === 0 ? 3.3 : 2.5 + r() * 0.9 });
    if (depth < 2) puffs.push({ c: path[n - 1].p.clone().lerp(path[n - 2].p, 0.4), R: 2.3 + r() * 0.7 });
    return path;
  };
  // the limb the bell hangs from: laid out by hand so it passes right over the bell
  const bellAz = Math.atan2(BELL.x, BELL.z), bl = [{ p: top.clone().add(V(0, -0.3, 0)), r: 0.6 }, { p: V(BELL.x * 0.45, 4.6, BELL.z * 0.45), r: 0.46 }, { p: V(BELL.x, BELL.y + BELL.h + 2.15, BELL.z), r: 0.31 }, { p: V(BELL.x * 1.7, 6.9, BELL.z * 1.65), r: 0.22 }, { p: V(BELL.x * 2.2, 8.8, BELL.z * 2.1), r: 0.08 }];
  bl.rings = 16; bl.rough = 0.15; bl.seed = 9; paths.push(bl);
  puffs.push({ c: bl[4].p.clone(), R: 3.1 }, { c: bl[3].p.clone().add(V(0.4, 1.8, -0.3)), R: 2.7 });
  grow(bl[3].p.clone(), bellAz + 0.9, 0.35, 3.6, 0.14, 1, 0.16); grow(bl[3].p.clone(), bellAz - 1.0, 0.5, 3.4, 0.13, 1, 0.16);
  for (let i = 1; i < 6; i++) grow(top.clone().add(V(0, (r() - 0.5) * 0.7, 0)), bellAz + i / 6 * 6.283 + (r() - 0.5) * 0.35, 0.36 + r() * 0.26, 9.0 + r() * 1.6, 0.52 + r() * 0.1, 0, 0.10);
  grow(top.clone(), r() * 6, 1.15, 6.6, 0.5, 0, 0.02);                 // leader
  // fill the dome where the branches left holes
  const cc = V(0, 8.6, 0);
  for (let i = 0; i < 30; i++) { const a = r() * 6.283, e = 0.2 + r() * 1.25; const c = V(Math.sin(a) * Math.cos(e) * 8.8, 7.6 + Math.sin(e) * 4.6, Math.cos(a) * Math.cos(e) * 8.8); puffs.push({ c, R: 2.5 + r() * 0.9 }); }
  const carveTex = carveTexture();
  const bark = patch(new THREE.MeshStandardMaterial({ color: 0x3b2d21, roughness: 0.97, metalness: 0 }), {
    albedo: `float bk = texture2D(uNoiseT, vec2(atan(vWorld.x, vWorld.z) * 1.3 + vWorld.y * .05, vWorld.y * .22)).a; float bk2 = texture2D(uNoiseT, vWorld.xy * .9 + vWorld.z * .7).b;
      diffuseColor.rgb *= (.35 + 1.0 * bk) * (.7 + .6 * bk2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .15, .06), smoothstep(.6, .85, texture2D(uNoiseT, vWorld.xy * .13 + vWorld.z * .1).r) * .4);
      vec2 cuv = vec2(atan(vWorld.x, vWorld.z) / .62 + .5, (vWorld.y - .95) / 1.6);
      if (cuv.x > 0. && cuv.x < 1. && cuv.y > 0. && cuv.y < 1. && vWorld.z > 0. && length(vWorld.xz) < 1.8) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .70, .50), texture2D(uCarve, cuv).r * smoothstep(.3, 1., uFlip) * .9);`, key: 'bark', fpars: 'uniform sampler2D uCarve;', uniforms: { uCarve: { value: carveTex } },
  });
  const wood = mirrored(new THREE.Mesh(tubes(paths), bark)); wood.castShadow = true; wood.receiveShadow = true; wood.userData.carve = carveTex;
  scene.add(wood);

  // leaves
  for (const [x, z, R] of [[0.5, 0.4, 3.2], [3.2, -1.6, 2.8], [-2.8, 1.8, 2.8], [-1.2, -3.2, 2.7], [1.6, 3.4, 2.7]]) puffs.push({ c: V(x, 16.2, z), R });
  // an old camphor is wider than it is tall: press the top of the crown down
  const sq = y => y > 8 ? 8 + (y - 8) * 0.6 : y;
  for (const path of paths) for (const k of path) k.p.y = sq(k.p.y);
  for (const pf of puffs) pf.c.y = sq(pf.c.y);
  // the crown is a handful of rounded masses with dark creases between them: every card belongs to its nearest mass
  const lumps = [puffs[0].c];
  while (lumps.length < 17) { let best = null, bd = -1; for (const pf of puffs) { let m = 1e9; for (const l of lumps) m = Math.min(m, pf.c.distanceTo(l)); if (m > bd) { bd = m; best = pf.c; } } lumps.push(best); }
  const sun = G.uSunTop.value, cards = [], want = LOW ? 4600 : 6000;
  const d = V(0, 0, 0), o = V(0, 0, 0), q = V(0, 0, 0);
  for (let tries = 0; cards.length < want && tries < want * 5; tries++) {
    const pf = puffs[tries % puffs.length];
    d.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); if (d.lengthSq() > 1 || d.lengthSq() < 0.01) continue; d.normalize();
    const p = pf.c.clone().add(V(d.x, d.y * 0.75, d.z).multiplyScalar(pf.R * (0.45 + 0.55 * Math.pow(r(), 0.6))));
    if (p.y < 4.3) p.y = 4.3 + r() * 0.9;
    let d1 = 1e9, d2 = 1e9, c1 = null;
    for (const l of lumps) { const dd = p.distanceTo(l); if (dd < d1) { d2 = d1; d1 = dd; c1 = l; } else if (dd < d2) d2 = dd; }
    const crease = clamp((d2 - d1) / 2.4, 0, 1), local = clamp(d1 / 3.6, 0, 1), fromC = p.distanceTo(cc);
    if (crease < 0.16 && r() < 0.75) continue;
    if (local < 0.45 && r() < 0.7) continue;
    o.copy(p).sub(cc).normalize(); q.copy(p).sub(c1).normalize();
    const n = q.clone().add(o.clone().multiplyScalar(0.5)).add(V(0, 0.2, 0)).normalize();
    const expo = clamp(0.5 + 0.55 * o.dot(sun) + 0.3 * n.dot(sun), 0, 1);
    cards.push({ p, n, out: clamp(0.2 + 0.8 * crease, 0, 1) * clamp(0.3 + 0.7 * local, 0, 1) * clamp(0.35 + 0.65 * fromC / 10, 0, 1), expo, s: 1.5 + r() * 0.9, rnd: r() });
  }
  const geo = new THREE.PlaneGeometry(1, 1), N = cards.length;
  const aN = new Float32Array(N * 3), aO = new Float32Array(N * 3);
  const leafMat = new THREE.ShaderMaterial({
    uniforms: commonUniforms({ uMap: { value: leafTexture() }, uWind: G.uWind }), side: THREE.DoubleSide,
    vertexShader: GLSL_COMMON + `uniform float uWind; attribute vec3 aN, aO; varying vec2 vUv; varying vec3 vWorld, vN, vO;
void main(){ vUv = uv; vN = aN; vO = aO;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
  float ph = aO.y * 6.283;
  w.xyz += vec3(sin(uTime * 1.1 + ph + w.x * .3), sin(uTime * .9 + ph * 1.7) * .5, cos(uTime * 1.3 + ph + w.z * .3)) * .05 * uWind * (.3 + aO.x);
  vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLSL_COMMON + `#define SILK 1.\nuniform sampler2D uMap; varying vec2 vUv; varying vec3 vWorld, vN, vO;
void main(){
  vec4 t = texture2D(uMap, vUv); if (t.a < .3) discard;
  float cov = clamp((t.a - .42) / max(fwidth(t.a), 1e-4) + .5, 0., 1.);
  vec3 N = normalize(vN), Vd = normalize(vWorld - cameraPosition);
  vec3 alb = t.rgb * mix(vec3(.70, .80, .62), vec3(1.08, 1.06, .82), vO.y);
  float ao = mix(.16, 1., vO.x * vO.x);
  float dif = smoothstep(-.15, .9, dot(N, uL1)) * mix(.05, 1., smoothstep(.3, .85, vO.z));
  vec3 amb = mix(uAmbB * .8 * smoothstep(14., 5., vWorld.y), uAmbT, smoothstep(-.6, .9, N.y)) * ao;
  float back = pow(max(dot(Vd, uL1), 0.), 2.) * vO.x * vO.x;
  vec3 col = alb * (amb + uL1c * dif * ao * 1.25) + vec3(.55, .70, .08) * (alb.g * 1.5) * uL1c * back * .42;
  float dn = smoothstep(-.1, .8, dot(N, uL2)) * smoothstep(13.5, 5., vWorld.y);
  col += (alb * .6 + vec3(.10, .07, .01)) * uL2c * (dn * 1.7 + .05);
  col = mix(col, uFogC, fogF(distance(vWorld, cameraPosition)));
  gl_FragColor = vec4(col, cov);` + END + `if (uSil > .5 && t.a < .42) discard;` + GLSL_SIL + `}`,
  });
  leafMat.alphaToCoverage = true;
  const leaves = mirrored(new THREE.InstancedMesh(geo, leafMat, N));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Zq = new THREE.Quaternion(), S = new THREE.Vector3(), Z = V(0, 0, 1), ax = V(0, 0, 1);
  cards.forEach((c, i) => {
    d.copy(c.n).add(V((r() - 0.5) * 1.1, (r() - 0.5) * 1.1, (r() - 0.5) * 1.1)).normalize();
    Q.setFromUnitVectors(Z, d); Zq.setFromAxisAngle(ax, r() * 6.283); Q.multiply(Zq);
    S.set(c.s, c.s, c.s); M.compose(c.p, Q, S); leaves.setMatrixAt(i, M);
    aN.set([c.n.x, c.n.y, c.n.z], i * 3); aO.set([c.out, c.rnd, c.expo], i * 3);
  });
  geo.setAttribute('aN', new THREE.InstancedBufferAttribute(aN, 3)); geo.setAttribute('aO', new THREE.InstancedBufferAttribute(aO, 3));
  leaves.frustumCulled = false; leaves.castShadow = true;
  leaves.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMat.uniforms.uMap.value, alphaTest: 0.42 });
  scene.add(leaves);
  let ty = 0; for (const c of cards) ty = Math.max(ty, c.p.y); console.log('tree top', ty.toFixed(1), 'cards', cards.length);
  return { wood, leaves, puffs, bellBranchY: BELL.y + BELL.h + 2.15 };
}

// ------------------------------------------------------------ rapeseed + grass: upright cards that turn to face you
function plantAtlas() {
  return canvasTex(512, 256, (x) => {
    const r = rng(9);
    for (let v = 0; v < 3; v++) {
      const ox = v * 128;
      const stems = 6 + Math.floor(r() * 3);
      for (let s = 0; s < stems; s++) {
        const bx = ox + 64 + (r() - 0.5) * 26, tx = ox + 64 + (s / (stems - 1) - 0.5) * 92 + (r() - 0.5) * 10, ty = 16 + r() * 60;
        const cx = (bx + tx) / 2 + (r() - 0.5) * 14, cy = 150;
        x.strokeStyle = r() < 0.5 ? '#5f8f2c' : '#4f7d26'; x.lineWidth = 2.6; x.lineCap = 'round';
        x.beginPath(); x.moveTo(bx, 256); x.quadraticCurveTo(cx, cy, tx, ty); x.stroke();
        // leaves low on the stem
        for (let l = 0; l < 3; l++) { const k = 0.08 + r() * 0.3, px = bx + (cx - bx) * k * 2 * (1 - k) + (tx - bx) * k * k, py = 256 + (cy - 256) * 2 * k * (1 - k) + (ty - 256) * k * k; x.fillStyle = ['#44742a', '#52852c', '#3c6a26'][l % 3]; x.beginPath(); x.ellipse(px + (r() - 0.5) * 16, py, 11 + r() * 7, 4 + r() * 3, (r() - 0.5) * 1.6, 0, 6.283); x.fill(); }
        // flowers up the top two thirds, buds at the tip
        for (let f = 0; f < 46; f++) {
          const k = 0.34 + Math.pow(r(), 0.8) * 0.66, px = bx * (1 - k) * (1 - k) + cx * 2 * k * (1 - k) + tx * k * k + (r() - 0.5) * 20 * (1.1 - k * 0.5), py = 256 * (1 - k) * (1 - k) + cy * 2 * k * (1 - k) + ty * k * k + (r() - 0.5) * 12;
          if (px < ox + 4 || px > ox + 124) continue;
          const bud = k > 0.95, R = bud ? 2.4 : 3.6 + r() * 2.4;
          x.fillStyle = bud ? '#b6c23c' : ['#f2c80c', '#f8d414', '#e6b606', '#fbdc28'][Math.floor(r() * 4)];
          if (bud) { x.beginPath(); x.arc(px, py, R, 0, 6.283); x.fill(); continue; }
          const a0 = r() * 1.57;
          for (let p4 = 0; p4 < 4; p4++) { const a = a0 + p4 * 1.5708; x.beginPath(); x.ellipse(px + Math.cos(a) * R * 0.62, py + Math.sin(a) * R * 0.62, R * 0.62, R * 0.46, a, 0, 6.283); x.fill(); }
          x.fillStyle = '#c99a06'; x.beginPath(); x.arc(px, py, 1, 0, 6.283); x.fill();
        }
      }
    }
    // grass tuft
    const ox = 384;
    for (let b = 0; b < 70; b++) {
      const bx = ox + 64 + (r() - 0.5) * 70, lean = (r() - 0.5) * 70, h = 60 + Math.pow(r(), 1.6) * 185;
      x.strokeStyle = ['#2f5a1c', '#3b6b20', '#4a7b26', '#5c8a2c', '#274f18', '#6f8f34'][Math.floor(r() * 6)]; x.lineWidth = 1.1 + r() * 1.5; x.lineCap = 'round';
      x.beginPath(); x.moveTo(bx, 256); x.quadraticCurveTo(bx + lean * 0.2, 256 - h * 0.6, clamp(bx + lean, ox + 5, ox + 123), 256 - h); x.stroke();
    }
  });
}
function cardMesh(list, mat) {
  const base = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.setAttribute('position', base.getAttribute('position')); g.setAttribute('uv', base.getAttribute('uv'));
  const aP = new Float32Array(list.length * 4), aR = new Float32Array(list.length * 3);
  list.forEach((c, i) => { aP.set([c.x, c.y, c.z, c.s], i * 4); aR.set([c.rnd, c.v, c.w || 0.62], i * 3); });
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 3));
  g.instanceCount = list.length;
  const m = mirrored(new THREE.Mesh(g, mat)); m.frustumCulled = false; m.userData.full = list.length;
  return m;
}
export function buildPlants(scene) {
  const r = rng(303), flowers = [], grass = [];
  // banks
  const want = LOW ? 12500 : 19000; let tries = 0;
  while (flowers.length < want && tries++ < want * 6) {
    const a = r() * 6.283, rad = RIM - 3 + Math.pow(r(), 1.25) * 30, x = Math.sin(a) * rad, z = Math.cos(a) * rad, u = rimU(x, z);
    if (u < 1.0 || fieldKind(x, z) !== 0) continue;
    if (u > 6) { const f = ((u - 6) / 8.5) % 1; if (f > 0.66) continue; }
    flowers.push({ x, y: groundH(x, z) - 0.04, z, s: 1.0 + r() * 0.5, rnd: r(), v: Math.floor(r() * 3) });
  }
  // strips along three of the ridges, on one shoulder
  for (const [i, side, t0, t1] of [[0, 0.62, 0, 999], [5, 0.6, 3, 30], [4, -0.6, 2, 40], [3, 0.62, 16, 42]]) {
    const L = Math.min(t1, ridgeLen(i));
    for (let t = t0; t < L; t += 0.2 + r() * 0.16) {
      if (vnoise(t * 0.15, i * 5.5, 81) < 0.3) continue;                       // gaps: nobody planted there
      const p = ridgePoint(i, t, side + (r() - 0.5) * 0.3); if (Math.hypot(p[0], p[1]) < 10) continue;
      flowers.push({ x: p[0], y: groundH(p[0], p[1]) - 0.05, z: p[1], s: 0.78 + r() * 0.34, rnd: r(), v: Math.floor(r() * 3) });
    }
  }
  // shuffle so that thinning for slow phones takes plants evenly
  for (let i = flowers.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = flowers[i]; flowers[i] = flowers[j]; flowers[j] = t; }
  // grass on every ridge shoulder, round the mound, along the shore
  for (let i = 0; i < RIDGES.length; i++) for (const side of [-1, 1]) for (let t = 0; t < ridgeLen(i); t += 0.16 + r() * 0.2) {
    const p = ridgePoint(i, t, side * (0.36 + r() * 0.34)); const y = groundH(p[0], p[1]); if (y < -0.02) continue;
    grass.push({ x: p[0], y: y - 0.03, z: p[1], s: 0.2 + r() * 0.24, rnd: r(), v: 3, w: 1.3 });
  }
  for (let k = 0; k < 420; k++) { const a = r() * 6.283, rad = 4.6 + Math.pow(r(), 0.6) * 4.0, x = Math.sin(a) * rad, z = Math.cos(a) * rad, y = groundH(x, z); if (y < -0.02 || (vnoise(x * 0.5, z * 0.5, 44) < 0.45)) continue; grass.push({ x, y: y - 0.03, z, s: 0.16 + r() * 0.22, rnd: r(), v: 3, w: 1.3 }); }
  for (let k = 0; k < 2600; k++) { const a = r() * 6.283, rad = RIM - 3.5 + r() * 9, x = Math.sin(a) * rad, z = Math.cos(a) * rad, u = rimU(x, z); if (u < 0.5 || u > 2.6) continue; grass.push({ x, y: groundH(x, z) - 0.03, z, s: 0.24 + r() * 0.3, rnd: r(), v: 3, w: 1.3 }); }

  const mat = new THREE.ShaderMaterial({
    uniforms: commonUniforms({ uMap: { value: plantAtlas() }, uWind: G.uWind }), side: THREE.DoubleSide,
    vertexShader: GLSL_COMMON + `uniform float uWind; attribute vec4 aP; attribute vec3 aR; varying vec2 vUv; varying vec3 vWorld; varying float vR;
void main(){
  vec3 c = aP.xyz; vec2 toC = cameraPosition.xz - c.xz; vec2 rt = normalize(vec2(toC.y, -toC.x) + 1e-5);
  float h = position.y * aP.w;
  vec3 w = c + vec3(rt.x, 0., rt.y) * (position.x * aP.w * aR.z) + vec3(0., h, 0.);
  float gust = sin(uTime * .7 + dot(c.xz, vec2(.13, .09))) * .5 + sin(uTime * 1.7 + c.x * .6 + aR.x * 6.) * .25;
  w.xz += vec2(.8, .5) * gust * .09 * position.y * position.y * aP.w * uWind;
  vUv = vec2((position.x + .5 + aR.y) * .25, position.y); vR = aR.x; vWorld = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: GLSL_COMMON + `#define SILK 1.\nuniform sampler2D uMap; varying vec2 vUv; varying vec3 vWorld; varying float vR;
void main(){
  vec4 t = texture2D(uMap, vUv); if (t.a < .25) discard;
  float cov = clamp((t.a - .4) / max(fwidth(t.a), 1e-4) + .5, 0., 1.);
  vec3 Vd = normalize(vWorld - cameraPosition);
  float yel = smoothstep(.15, .5, t.r - t.b) * smoothstep(.45, .8, t.r);
  vec3 alb = t.rgb * (.86 + .28 * vR);
  float ao = mix(.42, 1., smoothstep(0., .7, vUv.y));
  vec3 col = alb * (uAmbT * .75 + uAmbB * .3 + uL1c * .30) * ao * mix(1., .55, step(.75, vUv.x));
  col += alb * uL1c * pow(max(dot(Vd, normalize(vec3(uL1.x, 0., uL1.z))), 0.), 2.) * (.10 + .34 * yel);      // petals let the sun through
  col += alb * uL2c * (.55 + .9 * yel) * (1.15 - .5 * vUv.y);
  col = mix(col, uFogC, fogF(distance(vWorld, cameraPosition)));
  gl_FragColor = vec4(col, cov);` + END + `if (uSil > .5 && t.a < .4) discard;` + GLSL_SIL + `}`,
  });
  mat.alphaToCoverage = true;
  const fm = cardMesh(flowers, mat), gm = cardMesh(grass, mat);
  scene.add(fm, gm);
  return { flowers: fm, grass: gm, setDensity(k) { fm.geometry.instanceCount = Math.round(fm.userData.full * k); } };
}
