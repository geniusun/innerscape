// Innerscape 005 · 先绿的那一块 · a grey early-spring mountain, and the one round patch of it that is already green
import { THREE, QUERY, SHOT, TOUCH, LOW, G, groundH, clamp, ss, lerp, POOL, CABIN, EYE, CRAG, CAIRN, OLDTREE, MEET, BLOSSOM } from './core.js';
import { buildTerrain, buildSky, buildRidges, buildForest, buildBeam, buildVapour } from './land.js';
import { makePost } from './post.js';
import { buildGrove, buildGrass, buildSpecks, TREES } from './grove.js';
import { buildHome, buildWater, ROCKS, HOUSE } from './home.js';

const $ = id => document.getElementById(id);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const canvas = $('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: !!SHOT, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.toneMapping = THREE.NoToneMapping;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(50, 1, 0.12, 9000);
camera.rotation.order = 'YXZ';
export const post = makePost(renderer, LOW);
const PR_MAX = Math.min(window.devicePixelRatio || 1, 2);
export const view = { pr: SHOT ? +QUERY.get('pr') || 1 : Math.min(PR_MAX, LOW ? 1.5 : 2), fov: 0 };
export const portrait = () => innerWidth < innerHeight;
export function resize() {
  const w = Math.max(2, Math.round(innerWidth * view.pr)), h = Math.max(2, Math.round(innerHeight * view.pr));
  renderer.setSize(w, h, false); post.setSize(w, h);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (W.specks) W.specks.U.uPx.value = h / (2 * Math.tan(camera.fov * Math.PI / 360));
}
let rszRaf = 0, rszT = 0;
function onResize() { if (!rszRaf) rszRaf = requestAnimationFrame(() => { rszRaf = 0; resize(); }); clearTimeout(rszT); rszT = setTimeout(resize, 380); }
addEventListener('resize', onResize); addEventListener('orientationchange', onResize);

// ---- the hour she chose: light, air, grade
const PAL = {
  morning: { sun: [-0.2, 0.96, -0.16], sunC: [0.62, 0.52, 0.38], sky: [0.4, 0.46, 0.5], gnd: [0.15, 0.14, 0.135], fog: [0.6, 0.64, 0.64], beam: [1.45, 1.26, 0.92], leaf: [0.36, 0.5, 0.11], fogD: [0.0045, 55, -130, 0.00016], band: 0.36, exp: 1.12, sh: [0.94, 1.0, 1.06], hi: [1.05, 1.0, 0.93], night: 0 },
  rain: { sun: [-0.12, 0.98, -0.1], sunC: [0.4, 0.45, 0.48], sky: [0.4, 0.48, 0.54], gnd: [0.13, 0.14, 0.145], fog: [0.56, 0.64, 0.68], beam: [1.2, 1.24, 1.2], leaf: [0.28, 0.5, 0.14], fogD: [0.002, 80, -60, 0.0004], band: 0.7, exp: 1.1, sh: [0.9, 1.0, 1.08], hi: [0.98, 1.0, 1.0], night: 0 },
  dusk: { sun: [-0.5, 0.82, -0.2], sunC: [0.85, 0.42, 0.2], sky: [0.4, 0.36, 0.42], gnd: [0.14, 0.11, 0.11], fog: [0.66, 0.47, 0.38], beam: [1.7, 0.86, 0.36], leaf: [0.42, 0.46, 0.1], fogD: [0.0015, 70, -70, 0.00032], band: 0.5, exp: 1.08, sh: [0.95, 0.96, 1.08], hi: [1.08, 0.99, 0.9], night: 0 },
  moon: { sun: [-0.26, 0.94, -0.2], sunC: [0.1, 0.13, 0.2], sky: [0.07, 0.1, 0.17], gnd: [0.03, 0.035, 0.05], fog: [0.085, 0.115, 0.18], beam: [0.62, 0.78, 1.15], leaf: [0.2, 0.36, 0.2], fogD: [0.0015, 70, -70, 0.0003], band: 0.5, exp: 1.5, sh: [0.9, 0.98, 1.12], hi: [0.96, 1.0, 1.06], night: 1 },
};
export const S = { mode: 'boot', t: 0, pal: QUERY.get('pal') || 'morning', veil: 0, wake: 0, flow: 0 };
export const W = {};
export function applyLook() {
  const p = PAL[S.pal] || PAL.morning, k = S.wake;
  G.uSun.value.set(...p.sun).normalize();
  G.uBeam.value.x = G.uSun.value.x / G.uSun.value.y; G.uBeam.value.y = G.uSun.value.z / G.uSun.value.y;
  G.uSunC.value.set(...p.sunC).multiplyScalar(1 + 0.9 * k); if (k > 0) G.uSunC.value.lerp(V3(p.sunC[0] * 2.2 + 0.3, p.sunC[1] * 1.7 + 0.12, p.sunC[2] * 1.2), k * 0.7);
  G.uSkyC.value.set(...p.sky); G.uGndC.value.set(...p.gnd); G.uFogC.value.set(...p.fog); G.uBeamC.value.set(...p.beam); G.uLeafC.value.set(...p.leaf);
  G.uFog.value.set(p.fogD[0] * (1 - 0.45 * k), p.fogD[1], p.fogD[2] - 40 * k, p.fogD[3] * (1 - 0.4 * k));
  G.uBand.value.x = p.band * (1 - 0.35 * k); G.uBand.value.z = 150 + 60 * k;
  G.uVeil.value = S.veil; G.uWake.value = k; G.uFlow.value = S.flow;
  post.U.uExp.value = p.exp; post.U.uShadow.value.set(...p.sh); post.U.uHigh.value.set(...p.hi);
  if (W.sky) W.sky.material.uniforms.uNight.value = p.night;
}

// ---- the poster: the whole mountain, and her round green patch small on its side
export function posterCam(out) {
  const land = !portrait(), x = 150, z = 940, y = groundH(x, z) + 50;
  out.pos.set(x, y, z); out.tgt.set(land ? -30 : 4, land ? 40 : 30, 0); out.fov = land ? 22 : 34;
  return out;
}
const camA = { pos: V3(0, 0, 0), tgt: V3(0, 0, 0), fov: 40 };
export function setCam(c) { camera.position.copy(c.pos); camera.lookAt(c.tgt); if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); } }

// ---- build, in slices
const slice = () => new Promise(r => setTimeout(r, 0));
export async function build(progress = () => {}) {
  W.terrain = buildTerrain(scene, LOW); progress(0.3); await slice();
  W.sky = buildSky(scene); W.ridges = buildRidges(scene); await slice();
  W.forest = buildForest(scene, LOW); progress(0.5); await slice();
  W.beam = buildBeam(scene);
  W.steam = buildVapour(scene, { n: 130, x: POOL.x, y: POOL.y, z: POOL.z, spread: 1.5, height: 150, size0: 0.5, size1: 19, col: [1, 1, 1], speed: 0.022, seed: 3, low: 0.16, amt: 0.8 });
  progress(0.6); await slice();
  W.grove = buildGrove(scene, LOW); progress(0.7); await slice();
  W.home = buildHome(scene, CFG); progress(0.8); await slice();
  W.water = buildWater(scene); W.grass = buildGrass(scene, LOW); await slice();
  W.specks = buildSpecks(scene, W.home.tips, W.home.shoots, LOW); progress(0.9); await slice();
}
export const CFG = { name: QUERY.get('name') || '', path: QUERY.get('path') || 'steps', place: QUERY.get('place') || 'deep', cairn: 0 };
export const doorSpot = () => { const fx = Math.sin(CABIN.yaw), fz = Math.cos(CABIN.yaw); return [CABIN.x + fx * 4.45, CABIN.z + fz * 4.45]; };

function update(dt) { S.t += dt; G.uTime.value = S.t; applyLook(); }
function render() { if (W.sky) W.sky.position.copy(camera.position); camera.updateMatrixWorld(); post.render(scene, camera, S.t); }

// ---- stills (?shot=...)
async function runShot() {
  document.body.classList.add('nohud');
  await build(); resize();
  resize(); S.t = 40; S.wake = +QUERY.get('wake') || 0; S.flow = +QUERY.get('flow') || 0; S.veil = +QUERY.get('veil') || 0;
  const at = (x, z, tx, ty, tz, fov = portrait() ? 68 : 56, up = 0) => { camA.pos.set(x, groundH(x, z) + EYE + up, z); camA.tgt.set(tx, ty, tz); camA.fov = fov; setCam(camA); };
  const shots = { poster: () => setCam(posterCam(camA)),
    door: () => { const d = doorSpot(); at(d[0], d[1], 0, 1.2, 0, undefined, 0.3); },
    spring: () => at(-2.6, 3.9, 0.9, 0.5, -0.9),
    pool: () => at(-1.6, 2.4, 0.3, -0.6, -0.3),
    cabin: () => at(-6.5, 7.5, CABIN.x, groundH(CABIN.x, CABIN.z) + 1.9, CABIN.z),
    gate: () => at(-6, 39, -5, 1.2, 10),
    seat: () => at(CRAG.x, CRAG.z - 0.2, 0, -1, 0),
    cairn: () => at(CAIRN.x - 1.5, CAIRN.z - 2.5, CAIRN.x + 6, CAIRN.h + 3, CAIRN.z + 30),
    old: () => at(OLDTREE.x - 3, OLDTREE.z + 7, OLDTREE.x, groundH(OLDTREE.x, OLDTREE.z) + 5, OLDTREE.z),
    meet: () => at(MEET.x - 4, MEET.z - 3.5, MEET.x, groundH(MEET.x, MEET.z), MEET.z),
    up: () => at(-1.2, 1.9, 0.6, 30, -0.4),
    climax: () => { posterCam(camA); camA.pos.set(60, 120, 300); camA.tgt.set(14, -30, 110); camA.fov = portrait() ? 50 : 34; setCam(camA); } };
  (shots[SHOT] || shots.poster)();
  const cv = QUERY.get('view'); if (cv) { const a = cv.split(',').map(Number); camA.pos.set(a[0], a[1], a[2]); camA.tgt.set(a[3], a[4], a[5]); camA.fov = a[6] || camA.fov; setCam(camA); }
  let n = 0;
  const step = () => { update(0.016); render(); if (++n < 3) { requestAnimationFrame(step); return; } window.SHOT = canvas.toDataURL('image/jpeg', 0.93); };
  requestAnimationFrame(step);
}
resize();
if (SHOT) runShot();
window.__w = { W, S, G, camera, renderer, scene, post };
