// the made things: bronze bell + vine, stone well, bench, field stakes, seedlings; and what is on the other side of the water
import { THREE, G, GLSL_COMMON, GLSL_SKY, commonUniforms, patch, groundH, BELL, WELL, BENCH, RIDGES, ridgePoint, rng, vnoise } from './core.js';
import { MIRROR_LAYER } from './env.js';

const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const mirrored = o => { o.traverse(c => c.layers.enable(MIRROR_LAYER)); return o; };
const SERIF = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';
function textTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.redraw = fn => { x.clearRect(0, 0, w, h); fn(x, w, h); t.needsUpdate = true; };
  t.userData.redraw(draw);
  return t;
}
const ringText = (text, size, color) => (x, w, h) => {
  x.font = `${size}px ${SERIF}`; x.textBaseline = 'middle'; x.textAlign = 'center';
  const chars = [...text], step = Math.min(size * 1.22, w / (chars.length + 1));
  chars.forEach((ch, i) => { const px = w / 2 + (i - (chars.length - 1) / 2) * step; x.fillStyle = 'rgba(0,0,0,.55)'; x.fillText(ch, px + 1.5, h / 2 + 2); x.fillStyle = color; x.fillText(ch, px, h / 2); });
};

const stoneMat = (joints = 0, cx = 0, cz = 0, off = 0) => patch(new THREE.MeshStandardMaterial({ color: joints ? 0xcbbfa6 : 0xa39a86, roughness: 0.95, metalness: 0 }), {
  albedo: `float sn = texture2D(uNoiseT, vWorld.xz * 2.6 + vWorld.y * 1.9).g, sn2 = texture2D(uNoiseT, vWorld.xy * 5.3 + vWorld.z * 3.1).b;
    diffuseColor.rgb *= (.62 + .6 * sn) * (.6 + .8 * sn2) * (.7 + .6 * texture2D(uNoiseT, vWorld.xz * 13.1 + vWorld.y * 11.3).b); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .15, .06), smoothstep(.56, .8, texture2D(uNoiseT, vWorld.xz * .31 + vWorld.y * .4).r) * .5);` + (joints ? `
    { float jn = abs(fract(atan(vWorld.x - ${cx.toFixed(2)}, vWorld.z - ${cz.toFixed(2)}) * ${(joints / 6.2832).toFixed(4)} + ${off.toFixed(2)}) - .5) * length(vWorld.xz - vec2(${cx.toFixed(2)}, ${cz.toFixed(2)})); diffuseColor.rgb *= mix(.38, 1., smoothstep(.0, .018, jn)); }` : ''), key: 'stone' + joints + '_' + off,
});
const ropeMat = () => patch(new THREE.MeshStandardMaterial({ color: 0x7a6440, roughness: 1 }), { albedo: `diffuseColor.rgb *= .6 + .7 * texture2D(uNoiseT, vec2(vWorld.y * 3. + atan(vWorld.x, vWorld.z), vWorld.y * .4)).b;`, key: 'rope' });

// ------------------------------------------------------------ bell
function bellParts(bronze, inner, opts = {}) {
  const g = new THREE.Group(), H = BELL.h;
  const prof = [[0.395, 0], [0.40, 0.012], [0.392, 0.04], [0.365, 0.075], [0.345, 0.13], [0.332, 0.24], [0.322, 0.40], [0.314, 0.56], [0.305, 0.70], [0.288, 0.79], [0.255, 0.87], [0.20, 0.93], [0.12, 0.975], [0.05, 0.995], [0, 1.0]].map(p => new THREE.Vector2(p[0], p[1] * H));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 44), bronze); body.castShadow = true; g.add(body);
  const inProf = [[0.395, 0], [0.37, 0.004], [0.335, 0.08], [0.31, 0.25], [0.292, 0.56], [0.27, 0.78], [0.2, 0.9], [0, 0.96]].map(p => new THREE.Vector2(p[0], p[1] * H));
  const ins = new THREE.Mesh(new THREE.LatheGeometry(inProf, 44), inner); g.add(ins);
  for (const [y, r, t] of [[0.165, 0.343, 0.014], [0.205, 0.338, 0.008], [0.63, 0.312, 0.012], [0.80, 0.289, 0.012]]) { const b = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 44), bronze); b.rotation.x = Math.PI / 2; b.position.y = y * H; g.add(b); }
  // four round bosses where it is struck
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6, b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 6), bronze); b.scale.set(1, 1, 0.35); b.position.set(Math.sin(a) * 0.336, 0.3 * H, Math.cos(a) * 0.336); b.rotation.y = a; g.add(b); }
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.026, 8, 18), bronze); loop.position.y = H + 0.055; g.add(loop);
  if (opts.text) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.3155, 0.3215, 0.1 * H, 40, 1, true, -1.35, 2.7), new THREE.MeshStandardMaterial({ map: opts.text, transparent: true, metalness: 0.5, roughness: 0.6, color: 0xb8c8a8, depthWrite: false }));
    band.position.y = 0.48 * H; g.add(band); g.userData.band = band;
  }
  if (opts.carve) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.332, 0.341, 0.09 * H, 40, 1, true, Math.PI - 1.5, 3.0), new THREE.MeshStandardMaterial({ map: opts.carve, transparent: true, metalness: 0.3, roughness: 0.7, color: 0xe8e2c8, depthWrite: false }));
    band.position.y = 0.3 * H; g.add(band);
  }
  return g;
}
export function buildBell(scene, branchY) {
  const bronze = patch(new THREE.MeshStandardMaterial({ color: 0x6e4c28, metalness: 0.9, roughness: 0.46 }), {
    albedo: `float pt = texture2D(uNoiseT, vec2(atan(vWorld.x - ${BELL.x.toFixed(2)}, vWorld.z - ${BELL.z.toFixed(2)}) * .32, vWorld.y * .45)).r + texture2D(uNoiseT, vWorld.xy * 1.7 + vWorld.z * 1.3).g * .35;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .30, .25), smoothstep(.70, 1.0, pt) * .55); diffuseColor.rgb *= .7 + .6 * texture2D(uNoiseT, vWorld.xy * 5. + vWorld.z * 4.).b;`, silk: 9, key: 'bronze',
  });
  const insideText = textTex(1024, 256, (x, w, h) => { x.fillStyle = '#0b0906'; x.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${40 + r() * 40},${24 + r() * 22},${10 + r() * 12},${0.08 + r() * 0.16})`; x.beginPath(); x.ellipse(r() * w, r() * h, 20 + r() * 70, 8 + r() * 40, 0, 0, 6.283); x.fill(); } ringText('午后  十二点四十七分  出炉', 44, '#8a6a40')(x, w, h * 0.7); });
  insideText.wrapS = THREE.RepeatWrapping; insideText.repeat.x = -2;
  const inner = patch(new THREE.MeshStandardMaterial({ map: insideText, metalness: 0.3, roughness: 0.85, side: THREE.BackSide }), { key: 'bellin' });
  const dateTex = textTex(1024, 96, ringText('一九九五年二月初十 午后 铸', 58, '#d6dcc0'));
  const carveTex = textTex(1024, 96, () => {});
  const pivot = new THREE.Group(); pivot.position.set(BELL.x, branchY, BELL.z);
  const hang = bellParts(bronze, inner, { text: dateTex, carve: carveTex }); hang.position.y = BELL.y - branchY; pivot.add(hang);
  const rm = ropeMat(), L = branchY - (BELL.y + BELL.h + 0.1);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, L, 7), rm); rope.position.y = -L / 2; rope.castShadow = true; pivot.add(rope);
  const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 6, 20), rm); wrap.rotation.y = Math.atan2(BELL.x, BELL.z) + Math.PI / 2; wrap.scale.set(1, 1.05, 2.2); wrap.position.y = 0.02; pivot.add(wrap);
  // the cord you strike it with
  const pull = new THREE.Group(); pull.position.y = BELL.y - branchY + BELL.h * 0.8;
  const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.52, 5), rm); pl.position.y = -0.76; pull.add(pl);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), rm); knot.position.y = -1.54; pull.add(knot);
  const striker = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0x4d3b28, roughness: 0.9 })); striker.position.y = -0.74; pull.add(striker);
  pivot.add(pull);
  // vine: comes down the rope, loops the bell's shoulder, hangs flowers
  const vine = new THREE.Group(), r = rng(21), pts = [];
  for (let i = 0; i <= 44; i++) { const t = i / 44, a = t * 21; pts.push(new THREE.Vector3(Math.sin(a) * (0.05 + t * 0.012), 0.25 - t * (L + 0.22), Math.cos(a) * (0.05 + t * 0.012))); }
  const vm = patch(new THREE.MeshStandardMaterial({ color: 0x5a4a2c, roughness: 1 }), { key: 'vine' });
  vine.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, 0.011, 5), vm));
  const tendrils = [[0.27, -0.2, 0.2, 0.62], [-0.3, -0.12, 0.14, 0.5], [0.08, -0.3, -0.3, 0.72], [-0.12, 0.3, 0.26, 0.42]];
  const blossoms = [], leaves = [];
  for (const [tx, tz0, sag, len] of tendrils) {
    const y0 = -(L + 0.12), tp = [new THREE.Vector3(tx * 0.2, y0 + 0.02, tz0 * 0.2), new THREE.Vector3(tx * 0.8, y0 - 0.06, tz0 * 0.8), new THREE.Vector3(tx * 1.25, y0 - 0.2 - sag * 0.3, tz0 * 1.25), new THREE.Vector3(tx * 1.34, y0 - 0.34 - sag * 0.5, tz0 * 1.34)];
    vine.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tp), 16, 0.007, 4), vm));
    const e = tp[3];
    for (let k = 0; k < 30; k++) { const t = k / 29, rr = (1 - t) * 0.07 + 0.012, a = r() * 6.283; blossoms.push([e.x + Math.sin(a) * rr * r(), e.y - t * len * 0.6, e.z + Math.cos(a) * rr * r(), 0.024 + (1 - t) * 0.016, t]); }
    for (let k = 0; k < 5; k++) { const t = 0.2 + k * 0.18, p = new THREE.CatmullRomCurve3(tp).getPoint(t); leaves.push([p.x + (r() - 0.5) * 0.08, p.y + 0.02, p.z + (r() - 0.5) * 0.08, r() * 6.283]); }
  }
  for (let k = 0; k < 9; k++) { const p = pts[6 + k * 4]; leaves.push([p.x * 1.6, p.y, p.z * 1.6, r() * 6.283]); }
  const bm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), patch(new THREE.MeshStandardMaterial({ roughness: 0.7, emissive: 0x2a1840, emissiveIntensity: 0.35 }), { key: 'bloom' }), blossoms.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color();
  blossoms.forEach((b, i) => { P.set(b[0], b[1], b[2]); Q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3)); S.set(b[3], b[3] * 1.25, b[3]); M.compose(P, Q, S); bm.setMatrixAt(i, M); C.setRGB(0.62 - b[4] * 0.26 + r() * 0.06, 0.50 - b[4] * 0.26, 0.86 - b[4] * 0.12); bm.setColorAt(i, C); });
  bm.castShadow = true; vine.add(bm);
  const lm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), patch(new THREE.MeshStandardMaterial({ color: 0x5e8f34, roughness: 0.8 }), { key: 'vleaf' }), leaves.length);
  leaves.forEach((l, i) => { P.set(l[0], l[1], l[2]); Q.setFromEuler(new THREE.Euler(0.5, l[3], 0.4)); S.set(0.05, 0.006, 0.024); M.compose(P, Q, S); lm.setMatrixAt(i, M); });
  vine.add(lm);
  pivot.add(vine);
  mirrored(pivot); scene.add(pivot);
  // a cold light under the mouth, lit once the moon has come all the way up
  const under = new THREE.PointLight(0x9fc4ff, 0, 5, 1.6); under.position.set(BELL.x, BELL.y - 0.35, BELL.z); scene.add(under);
  return {
    pivot, hang, pull, vine, under, dateBand: hang.userData.band, bronze,
    setCarve(text) { carveTex.userData.redraw(text ? ringText(text, text.length > 16 ? 40 : 52, '#efe9d0') : () => {}); },
    vineTip: new THREE.Vector3(BELL.x + 0.3, BELL.y + BELL.h - 0.1, BELL.z + 0.25),
    parts: () => bellParts(bronze, inner),
  };
}

// ------------------------------------------------------------ well
export function buildWell(scene) {
  const g = new THREE.Group(), y0 = groundH(WELL.x, WELL.z) - 0.05; g.position.set(WELL.x, y0, WELL.z);
  const sm = stoneMat(7, WELL.x, WELL.z, 0.13), R = WELL.r;
  const prof = [[R + 0.05, 0], [R + 0.04, 0.1], [R, 0.16], [R - 0.01, 0.5], [R - 0.03, 0.57], [R - 0.08, 0.6], [0.56, 0.6], [0.515, 0.585], [0.5, 0.54], [0.5, -0.2]].map(p => new THREE.Vector2(p[0], p[1]));
  const ringG = new THREE.LatheGeometry(prof, 48), pa = ringG.getAttribute('position');
  for (let i = 0; i < pa.count; i++) {      // grooves the rope has worn into the lip, and a hand-cut unevenness
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), a = Math.atan2(x, z);
    if (y > 0.5) { let d = 0; for (const ga of [0.4, 1.1, -2.2, 2.9]) { let da = Math.abs(a - ga); da = Math.min(da, 6.283 - da); d = Math.max(d, 1 - da / 0.09); } pa.setY(i, y - Math.max(0, d) * 0.045 + (vnoise(a * 3, 1, 91) - 0.5) * 0.02); }
  }
  ringG.computeVertexNormals();
  const ring = new THREE.Mesh(ringG, sm); ring.castShadow = ring.receiveShadow = true; g.add(ring);
  // a ring of flat slabs laid round the foot
  const r = rng(8);
  { const pg = new THREE.LatheGeometry([[R + 0.66, -0.2], [R + 0.66, 0.0], [R + 0.6, 0.045], [0.6, 0.045]].map(p => new THREE.Vector2(p[0], p[1])), 40), pp = pg.getAttribute('position');
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i), a = Math.atan2(x, z), k = 1 + (vnoise(a * 2.2, 3, 92) - 0.5) * 0.16; if (Math.hypot(x, z) > 0.7) { pp.setX(i, x * k); pp.setZ(i, z * k); } if (pp.getY(i) > 0.03) pp.setY(i, pp.getY(i) + (vnoise(x * 3, z * 3, 93) - 0.5) * 0.02); }
    pg.computeVertexNormals();
    const pave = new THREE.Mesh(pg, stoneMat(11, WELL.x, WELL.z, 0.4)); pave.position.y = 0.04; pave.receiveShadow = true; g.add(pave); }
  // shaft: lit from the bottom by whatever sky is down there
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.0, 28, 1, true), new THREE.ShaderMaterial({
    uniforms: commonUniforms({}), side: THREE.BackSide,
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: GLSL_COMMON + `varying vec3 vP; void main(){ float d = (.5 - vP.y) / 1.0; float cr = texture2D(uNoise, vec2(atan(vP.x, vP.z) * .32, vP.y * .9)).r * .7 + step(.82, fract(vP.y * 3.1 + .2)) * -.25 + .3;
      vec3 glow = mix(vec3(.30, .50, .85), vec3(.012, .02, .05), uFlip) * (1. - uUnder);
      vec3 col = vec3(.05, .055, .06) * (.3 + cr) * (uAmbT + uAmbB) * (1. - d * .8) + glow * pow(d, 2.2) * (.35 + .4 * cr);
      gl_FragColor = vec4(col, 1.);` + END + `}`,
  })); shaft.position.y = -0.7; g.add(shaft);
  const sky = new THREE.Mesh(new THREE.CircleGeometry(0.5, 28).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: commonUniforms({}),
    vertexShader: `varying vec3 vWorld; varying vec2 vL; void main(){ vL = position.xz; vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLSL_COMMON + GLSL_SKY + `varying vec3 vWorld; varying vec2 vL; void main(){
      vec3 V = normalize(cameraPosition - vWorld); vec2 wob = (texture2D(uNoise, vL * .6 + uTime * .02).rg - .5) * .05;
      vec3 d = normalize(vec3(-V.x * .5 + vL.x * .5 + wob.x, 1., -V.z * .5 + vL.y * .5 + wob.y));
      vec3 col = vec3(0.);
      if (uFlip < .999) col += daySky(d, normalize(vec3(.5, .8, -.6)), .4) * (1. - uFlip) * .85;
      if (uFlip > .001) col += (nightSky(d, 1.) * 5. + vec3(.004, .008, .02)) * uFlip;
      col *= (1. - uUnder) * smoothstep(.5, .36, length(vL)) * 1.25;
      gl_FragColor = vec4(col, 1.);` + END + `}`,
  })); sky.position.y = 0.06; g.add(sky);
  // pebbles on the lip
  const pm = new THREE.MeshStandardMaterial({ color: 0x6f6a62, roughness: 0.8 }), pebbles = [];
  for (let i = 0; i < 4; i++) { const a = -0.7 + i * 0.34, p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.036 + r() * 0.018, 1), pm); p.scale.set(1.25, 0.55, 0.85 + r() * 0.3); p.position.set(Math.sin(a) * 0.63, 0.625, Math.cos(a) * 0.63); p.rotation.y = r() * 3; p.castShadow = true; g.add(p); pebbles.push(p); }
  // rope: coiled beside the well; after the turn it is found hanging down the shaft
  const rm = ropeMat(), cp = [];
  for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * 6.283 * 6.4, rr = 0.17 + Math.sin(t * 40) * 0.012 + t * 0.03; cp.push(new THREE.Vector3(Math.sin(a) * rr, 0.02 + t * 0.11 + Math.sin(a * 1.3) * 0.008, Math.cos(a) * rr * 0.9)); }
  const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 260, 0.011, 5), rm); coil.position.set(R + 0.48, 0.02, 0.46); coil.castShadow = true; g.add(coil);
  const hp = [new THREE.Vector3(R + 0.42, 0.06, 0.4), new THREE.Vector3(R * 0.9, 0.52, 0.3), new THREE.Vector3(0.56, 0.635, 0.22), new THREE.Vector3(0.42, 0.5, 0.17), new THREE.Vector3(0.38, 0.3, 0.15), new THREE.Vector3(0.38, 0.05, 0.15)];
  const hung = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 40, 0.022, 5), rm); hung.visible = false; g.add(hung);
  ring.layers.enable(MIRROR_LAYER);
  scene.add(g);
  return { group: g, ring, pebbles, coil, hung, sky, top: y0 + 0.6 };
}

// ------------------------------------------------------------ bench, stakes
export function buildBench(scene) {
  const g = new THREE.Group(), sm = stoneMat(), y0 = groundH(BENCH.x, BENCH.z);
  g.position.set(BENCH.x, y0, BENCH.z); g.rotation.y = Math.atan2(-BENCH.x, -BENCH.z) + Math.PI / 2;
  const slabG = new THREE.BoxGeometry(1.36, 0.13, 0.44, 6, 1, 3), pa = slabG.getAttribute('position');
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); pa.setY(i, pa.getY(i) + (pa.getY(i) > 0 ? -0.018 * Math.cos(x * 1.6) * Math.cos(z * 4) : 0) + (vnoise(x * 3, z * 5, 95) - 0.5) * 0.012); }
  slabG.computeVertexNormals();
  const slab = new THREE.Mesh(slabG, sm); slab.position.y = 0.44; slab.castShadow = slab.receiveShadow = true; g.add(slab);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.44, 0.36), sm); leg.position.set(s * 0.46, 0.2, 0); leg.rotation.y = s * 0.06; g.add(leg); }
  mirrored(g); scene.add(g);
  return g;
}
export const STAKES = [];
export function buildStakes(scene) {
  const r = rng(61), spots = [[0, 3.5, 0.7], [5, 16, 0.7], [4, 20, -0.7], [3, 30, -0.7], [2, 24, 0.7], [1, 17, 0.7], [0, 44, -0.7]];
  const wm = patch(new THREE.MeshStandardMaterial({ color: 0x6b5238, roughness: 0.95 }), { albedo: `diffuseColor.rgb *= .55 + .8 * texture2D(uNoiseT, vec2(vWorld.x * 6. + vWorld.z * 5., vWorld.y * .5)).a;`, key: 'stake' });
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.055, 0.95, 6), wm, spots.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  spots.forEach(([i, t, side], k) => { const p = ridgePoint(i, t, side); const y = groundH(p[0], p[1]); P.set(p[0], y + 0.3, p[1]); Q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.22, r() * 3, (r() - 0.5) * 0.22)); M.compose(P, Q, S); im.setMatrixAt(k, M); STAKES.push({ x: p[0], y: y + 0.45, z: p[1] }); });
  im.castShadow = true; mirrored(im); scene.add(im);
  return im;
}

// ------------------------------------------------------------ seedlings: one small clump of rice shoots each
export function buildSeedlings(scene, max = 160) {
  const pos = [], r = rng(13);
  for (let b = 0; b < 9; b++) { const a = r() * 6.283, lean = 0.05 + r() * 0.09, h = 0.3 + r() * 0.2, w = 0.016; const c = Math.sin(a), s = Math.cos(a), bx = c * 0.02, bz = s * 0.02;
    pos.push(bx - s * w, 0, bz + c * w, bx + s * w, 0, bz - c * w, bx + c * lean, h, bz + s * lean); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const m = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ color: 0x8fd03a, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x2c5a0c, emissiveIntensity: 0.6 }), { key: 'seed' }), max);
  m.count = 0; m.frustumCulled = false; scene.add(m);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  // the bundle a visitor finds floating by their feet after the turn
  const bundle = new THREE.Group();
  for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(g, m.material); t.rotation.set(1.35, i * 0.5 - 1, 0); t.position.set((i - 2) * 0.035, 0.03, 0); t.scale.setScalar(1.3); bundle.add(t); }
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 5, 10), ropeMat()); tie.position.set(0, 0.035, 0.1); bundle.add(tie);
  bundle.visible = false; scene.add(bundle);
  return {
    mesh: m, bundle,
    set(list) { m.count = Math.min(max, list.length); for (let i = 0; i < m.count; i++) { const s = list[i]; P.set(s.x, Math.max(groundH(s.x, s.z), -0.14) , s.z); Q.setFromEuler(new THREE.Euler(0, i * 2.4, 0)); const k = 1 + Math.min(1.2, (s.age || 0) * 0.25); S.set(1.2, k * 1.25, 1.2); M.compose(P, Q, S); m.setMatrixAt(i, M); } m.instanceMatrix.needsUpdate = true; },
  };
}

// ------------------------------------------------------------ carvings on the trunk: drawn into the bark, seen only when light comes from below
export function carveTexture() {
  const t = textTex(128, 256, (x, w, h) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineCap = 'round'; x.font = `17px ${SERIF}`; x.textBaseline = 'middle';
    [[0.87, '九八'], [0.57, '〇一'], [0.40, '〇五'], [0.25, '〇九']].forEach(([v, yr], i) => { const y = v * h; x.lineWidth = 2.4; x.beginPath(); x.moveTo(26 + i * 2, y + (i % 2 ? 1.5 : -1)); x.lineTo(74 + i * 3, y + (i % 2 ? -1.5 : 1.2)); x.stroke(); x.fillText(yr, 82, y + 1); });
  });
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// ------------------------------------------------------------ the other side of the water (owner only)
export function buildUnder(scene, bell) {
  const g = new THREE.Group(); g.visible = false;
  const gy = groundH(BELL.x, BELL.z);
  // the bell, mouth up: you can look into it
  const lines = textTex(1024, 256, (x, w, h) => { x.fillStyle = '#0d0b08'; x.fillRect(0, 0, w, h); x.font = `34px ${SERIF}`; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = '#b99a62';
    ['你不响的时候，水也没停过。', '上面的人看见的是晌午。这一面只有你下得来。', '上面那根藤，根在这一面。'].forEach((s, i) => x.fillText(s, w / 2, 52 + i * 62)); });
  lines.wrapS = THREE.RepeatWrapping; lines.repeat.x = -1;
  const inner = patch(new THREE.MeshStandardMaterial({ map: lines, metalness: 0.2, roughness: 0.8, side: THREE.BackSide, emissive: 0x6a5a38, emissiveMap: lines, emissiveIntensity: 0.9 }), { key: 'bellin2' });
  const b = new THREE.Group();
  const proto = bell.parts(); proto.children[1].material = inner;
  proto.rotation.x = Math.PI; proto.position.y = BELL.h; b.add(proto);
  b.position.set(BELL.x, gy + 0.32, BELL.z); g.add(b);
  const bl = new THREE.PointLight(0xfff0c8, 2.2, 7, 1.4); bl.position.set(BELL.x + 0.5, gy + 1.9, BELL.z + 0.6); g.add(bl);
  const rm = ropeMat(), rp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), rm); rp.position.set(BELL.x, gy + 0.1, BELL.z); g.add(rp);
  // a flat stone to cut a line into
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 7), stoneMat()); st.scale.z = 0.72; st.position.set(BELL.x + 1.25, gy - 0.02, BELL.z + 0.5); st.rotation.y = 0.5; g.add(st);
  // the vine's roots come down from the water overhead
  const r = rng(77), vm = new THREE.MeshStandardMaterial({ color: 0x6a5a3c, roughness: 1 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + r(), rr = 0.5 + r() * 0.5, tx = BELL.x - 0.9 + Math.sin(a) * rr, tz = BELL.z - 0.6 + Math.cos(a) * rr, pts = [];
    for (let k = 0; k <= 7; k++) { const t = k / 7; pts.push(new THREE.Vector3(BELL.x + (tx - BELL.x) * t + Math.sin(t * 9 + i) * 0.12 * (1 - t), 15 - t * (15 - groundH(tx, tz) + 0.05), BELL.z + (tz - BELL.z) * t + Math.cos(t * 7 + i) * 0.12 * (1 - t))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.014 + r() * 0.012, 5), vm));
  }
  // the rope you came down, and the round of noon it hangs from
  const wy = groundH(WELL.x, WELL.z), wr = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 16, 6), rm); wr.position.set(WELL.x + 0.38, wy + 8, WELL.z + 0.15); g.add(wr);
  const shaftM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vUv; void main(){ float e = sin(vUv.x * 3.1416 * 2.); gl_FragColor = vec4(vec3(.5, .8, .85) * .05 * pow(vUv.y, 1.5) * (.6 + .4 * e * e), 1.); }` });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.5, 16, 20, 1, true), shaftM); shaft.position.set(WELL.x, wy + 8, WELL.z); g.add(shaft);
  scene.add(g);
  return { group: g, bell: b, stone: st, stonePos: st.position, ropePos: new THREE.Vector3(WELL.x + 0.38, wy + 1.5, WELL.z + 0.15) };
}
