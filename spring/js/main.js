// Innerscape 005 · 先绿的那一块 · a grey early-spring mountain, and the one round patch of it that is already green
import { THREE, QUERY, SHOT, TOUCH, LOW, G, groundH, clamp, ss, lerp, dyn, POOL, CABIN, EYE, CRAG, CAIRN, OLDTREE, MEET, BLOSSOM, GREEN_R, STREAM } from './core.js';
import { buildTerrain, buildSky, buildRidges, buildForest, buildBeam, buildVapour } from './land.js';
import { makePost } from './post.js';
import { buildGrove, buildGrass, buildSpecks } from './grove.js';
import { buildHome, buildWater } from './home.js';
import { AU } from './audio.js';
import { ST, save, OWNER, R, arrived, SOUNDS, PLACES, PATHS, HOURS, LINES, OPENING, HER, posterLine, posterSub, friendLink, foundN } from './store.js';
import * as UI from './ui.js';
import { player, look, joy, gates, initPlay, movePlayer, placeCamera, worldStep, dropPointers, leave, discover, blocked } from './play.js';

const $ = id => document.getElementById(id), T0 = performance.now();
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const canvas = $('c');
const NORENDER = QUERY.has('norender');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: !!SHOT, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.12, 9000);
camera.rotation.order = 'YXZ';
const post = makePost(renderer, LOW);
const PR_MAX = Math.min(window.devicePixelRatio || 1, 2);
const view = { pr: SHOT ? +QUERY.get('pr') || 1 : Math.min(PR_MAX, LOW ? 1.5 : 2) };
const portrait = () => innerWidth < innerHeight;
const playFov = () => portrait() ? 68 : 56;
const S = { mode: 'boot', t: 0, pal: QUERY.get('pal') || HOURS[R.ans[4]] || 'morning', sound: R.ans[0], veil: 0.02, beamK: 1, wake: 0, flow: 0, calm: 0, slab: 0, loose: 0, pulse: 0, gust: 0, gx: 1, gz: 0, sinceFound: 0, mt: 0 };
const W = {};
function resize() {
  const w = Math.max(2, Math.round(innerWidth * view.pr)), h = Math.max(2, Math.round(innerHeight * view.pr));
  renderer.setSize(w, h, false); post.setSize(w, h);
  camera.aspect = innerWidth / innerHeight; if (S.mode === 'play') camera.fov = playFov(); camera.updateProjectionMatrix();
  if (W.specks) W.specks.U.uPx.value = h / (2 * Math.tan(camera.fov * Math.PI / 360));
}
let rszRaf = 0, rszT = 0;
function onResize() { if (!rszRaf) rszRaf = requestAnimationFrame(() => { rszRaf = 0; resize(); }); clearTimeout(rszT); rszT = setTimeout(resize, 380); }
addEventListener('resize', onResize); addEventListener('orientationchange', onResize);

// ---- the hour she chose: light, air, grade
const PAL = {
  morning: { sun: [-0.2, 0.96, -0.16], sunC: [0.62, 0.52, 0.38], sky: [0.4, 0.46, 0.5], gnd: [0.15, 0.14, 0.135], fog: [0.6, 0.64, 0.64], beam: [1.4, 1.28, 1.02], leaf: [0.36, 0.5, 0.11], fogD: [0.0045, 55, -130, 0.0002], band: 0.46, exp: 1.12, sh: [0.94, 1.0, 1.06], hi: [1.05, 1.0, 0.93], night: 0 },
  rain: { sun: [-0.12, 0.98, -0.1], sunC: [0.4, 0.45, 0.48], sky: [0.4, 0.48, 0.54], gnd: [0.13, 0.14, 0.145], fog: [0.54, 0.62, 0.66], beam: [1.2, 1.3, 1.3], leaf: [0.26, 0.5, 0.14], fogD: [0.005, 58, -125, 0.0002], band: 0.44, exp: 1.1, sh: [0.9, 1.0, 1.08], hi: [0.98, 1.0, 1.0], night: 0 },
  dusk: { sun: [-0.44, 0.86, -0.2], sunC: [0.9, 0.44, 0.2], sky: [0.42, 0.36, 0.4], gnd: [0.15, 0.115, 0.11], fog: [0.7, 0.5, 0.4], beam: [1.9, 0.98, 0.42], leaf: [0.44, 0.46, 0.1], fogD: [0.0045, 55, -130, 0.00016], band: 0.36, exp: 1.06, sh: [0.95, 0.96, 1.08], hi: [1.08, 0.99, 0.9], night: 0 },
  moon: { sun: [-0.24, 0.95, -0.18], sunC: [0.1, 0.13, 0.2], sky: [0.075, 0.105, 0.18], gnd: [0.03, 0.036, 0.052], fog: [0.085, 0.118, 0.19], beam: [0.66, 0.84, 1.25], leaf: [0.2, 0.36, 0.2], fogD: [0.0045, 55, -130, 0.00014], band: 0.34, exp: 1.6, sh: [0.9, 0.98, 1.12], hi: [0.96, 1.0, 1.06], night: 1 },
};
const CFG = { name: R.name, path: PATHS[R.ans[2]] || 'steps', place: PLACES[R.ans[1]] || 'deep', cairn: R.cairn, hidden: R.hidden, hand: R.hand, cups: R.cups };
function applyLook() {
  const p = PAL[S.pal] || PAL.morning, k = S.wake;
  G.uSun.value.set(...p.sun).normalize();
  const noon = S.noonNow ? 0 : 1; G.uBeam.value.x = G.uSun.value.x / G.uSun.value.y * noon; G.uBeam.value.y = G.uSun.value.z / G.uSun.value.y * noon; G.uBeam.value.w = S.beamK;
  G.uSunC.value.set(p.sunC[0] * (1 + 0.9 * k) + 0.14 * k, p.sunC[1] * (1 + 0.7 * k) + 0.07 * k, p.sunC[2] * (1 + 0.4 * k));
  G.uKey.value.set(-0.62, lerp(0.5, 0.3, k), -0.6).normalize();
  G.uSkyC.value.set(...p.sky); G.uGndC.value.set(...p.gnd); G.uFogC.value.set(...p.fog); G.uBeamC.value.set(...p.beam); G.uLeafC.value.set(...p.leaf);
  const dens = S.sound === 3 ? 1.15 : 1;
  G.uFog.value.set(p.fogD[0] * (1 - 0.3 * k) * dens, p.fogD[1], p.fogD[2] - 50 * k, p.fogD[3] * (1 - 0.45 * k) * dens);
  G.uBand.value.x = p.band * (1 - 0.5 * k) * dens; G.uBand.value.z = 150 + 70 * k;
  G.uVeil.value = S.veil; G.uWake.value = k; G.uFlow.value = S.flow; G.uWet.value = S.sound === 2 ? 0.6 : 0;
  post.U.uExp.value = p.exp * (1 + 0.06 * k); post.U.uShadow.value.set(...p.sh); post.U.uHigh.value.set(p.hi[0] + 0.03 * k, p.hi[1], p.hi[2] - 0.03 * k);
  if (W.sky) W.sky.material.uniforms.uNight.value = p.night;
}

// ---- cameras: the poster (the whole mountain, her patch small on its side), the way in, the frame after the water is let go
const cam = { pos: V3(0, 0, 0), tgt: V3(0, 0, 0), fov: 40, y: null };
function posterCam(out, lift = 0) {
  const land = !portrait(), x = 150, z = 940, y = groundH(x, z) + 58 + lift;
  out.pos.set(x, y, z); out.tgt.set(land ? -10 : 4, (land ? 74 : 46) - lift * 1.4, lift ? 70 : 0); out.fov = (land ? 27 : 39) + (lift ? 2 : 0);
  return out;
}
function setCam(c) { camera.position.copy(c.pos); camera.lookAt(c.tgt); if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); if (W.specks) W.specks.U.uPx.value = renderer.domElement.height / (2 * Math.tan(c.fov * Math.PI / 360)); } }
const doorSpot = () => { const fx = Math.sin(CABIN.yaw), fz = Math.cos(CABIN.yaw); return [CABIN.x + fx * 4.45, CABIN.z + fz * 4.45]; };
const spawn = () => OWNER ? { p: doorSpot(), t: [0, 0.9, 0] } : { p: [-6, 38.6], t: [-6.5, 1.4, 12] };
function cr(P, u, out) {      // Catmull-Rom through P, u in 0..1
  const n = P.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n, i + 2)], t2 = t * t, t3 = t2 * t;
  return out.set(0, 0, 0).addScaledVector(p0, -0.5 * t3 + t2 - 0.5 * t).addScaledVector(p1, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(p2, -1.5 * t3 + 2 * t2 + 0.5 * t).addScaledVector(p3, 0.5 * t3 - 0.5 * t2);
}
let fly = null;
function startFly(P, Tg, fov0, fov1, dur, onEnd) { fly = { P, Tg, fov0, fov1, dur, t: 0, onEnd }; }
function flyStep(dt) {
  fly.t += dt; const u = clamp(fly.t / fly.dur, 0, 1), e = u * u * u * (u * (u * 6 - 15) + 10);
  cr(fly.P, e, cam.pos); cr(fly.Tg, e, cam.tgt); cam.fov = lerp(fly.fov0, fly.fov1, e); setCam(cam);
  if (u >= 1) { const f = fly; fly = null; f.onEnd(); }
}
function eyeAt(sp) { return V3(sp.p[0], groundH(sp.p[0], sp.p[1]) + EYE + (OWNER ? 0.2 : 0), sp.p[1]); }
function facePlayer(sp) { const e = eyeAt(sp); player.x = sp.p[0]; player.z = sp.p[1]; const dx = sp.t[0] - e.x, dy = sp.t[1] - e.y, dz = sp.t[2] - e.z; player.yaw = Math.atan2(-dx, -dz); player.pitch = Math.asin(dy / Math.hypot(dx, dy, dz)); cam.y = null; look.yaw = look.pitch = 0; }
const glidePath = (sp) => { const e = eyeAt(sp), p0 = posterCam({ pos: V3(0, 0, 0), tgt: V3(0, 0, 0) }), back = V3(e.x - sp.t[0], 0, e.z - sp.t[2]).normalize(); return { P: [p0.pos.clone(), V3(96, 120, 520), V3(34, 46, 150), V3(e.x + back.x * 26 + 4, e.y + 9, e.z + back.z * 26), e], Tg: [p0.tgt.clone(), V3(0, 8, 0), V3(0, 3, 0), V3(sp.t[0], sp.t[1] + 1, sp.t[2]), V3(...sp.t)], fov: p0.fov }; };

// ---- build, in steps (so the questions can be answered while the mountain is made behind the fog)
const slice = () => new Promise(r => setTimeout(r, 0));
const STEPS = [
  () => { W.terrain = buildTerrain(scene, LOW); },
  () => { W.sky = buildSky(scene); W.ridges = buildRidges(scene); W.forest = buildForest(scene, LOW); },
  () => { W.beam = buildBeam(scene); W.steam = buildVapour(scene, { n: 130, x: POOL.x, y: POOL.y, z: POOL.z, spread: 1.5, height: 150, size0: 0.4, size1: 19, col: [1, 1, 1], speed: 0.022, seed: 3, low: 0.3, amt: 0.8, nearK: 0.4 }); W.water = buildWater(scene); },
  () => { if (CFG.place === 'door') { CABIN.x = -7.6; CABIN.z = 9.4; CABIN.yaw = Math.atan2(-CABIN.x, -CABIN.z); } W.grove = buildGrove(scene, LOW); },
  () => { W.grass = buildGrass(scene, LOW); },
  () => { W.home = buildHome(scene, CFG); W.specks = buildSpecks(scene, W.home.tips, W.home.shoots, LOW); },
];
let built = 0, building = false;
async function buildTo(n, progress) { while (building) await slice(); building = true; while (built < Math.min(n, STEPS.length)) { STEPS[built++](); if (progress) progress(built / (STEPS.length + 1)); await slice(); await slice(); } building = false; }
function settle() {      // state that depends on what is remembered
  G.uGreenR.value = GREEN_R + Math.min(12, R.touches.length) * 0.7 + Math.min(10, ST.visits) * 0.6;
  for (const tr of R.trails) for (const p of tr) dyn.splat(1, p[0], p[1], 2.6, 0.9);
  if (R.released) { S.flow = 1; S.wake = 1; S.slab = 1; }
  const days = ST.last ? (Date.now() - ST.last) / 864e5 : 0; S.cold = OWNER && days > 3;
  W.home.smoke.U.uAmt.value = S.cold ? 0 : 0.4; W.home.cupSteam.U.uAmt.value = S.cold ? 0 : 0.5;
  gates.door = OWNER ? 1 : 0; gates.sT = gates.s = OWNER || ST.opened.gate ? 1 : 0;
  const d = new Date(); S.noonNow = d.getHours() === 12 && d.getMinutes() >= 45 && d.getMinutes() <= 49;
  resize(); applyLook();
}
function bed(on = 1) { const s = S.sound; AU.set('wind', on * [0.22, 0.1, 0.08, 0.14][s]); AU.set('creek', on * (s === 1 ? 0.07 : 0)); AU.set('rain', on * (s === 2 ? 0.1 : 0)); }

// ---- the one reveal, the poster, the way in
function reveal(first) {
  S.mode = 'reveal'; S.mt = 0; S.revDur = first ? 15 : 6.5; S.veil = 0.02; S.beamK = 0; document.body.classList.add('cine');
  posterCam(cam); setCam(cam);
  UI.fogOff(!first); if (first || S.sound === 3) setTimeout(() => AU.thunder(0.3), 900 / UI.SPEED);
}
function showPoster() {
  S.mode = 'poster'; S.veil = 0; S.beamK = 1;
  const pre = OWNER ? '惊蛰后第五天正午出生的人，\n生来就有一眼暖泉。' : `${HER}的山里，有一眼暖泉。`;
  const hasNote = !OWNER && (R.hidden.hollow || R.hidden.bottle);
  UI.poster({ pre, line: posterLine(), sub: posterSub(), go: OWNER ? '走进去' : hasNote ? '进去找' : '进去看看', onGo: glide, onShare: OWNER ? () => share() : () => UI.openPanel({ title: '生成我的世界', text: LINES.newWorld, ok: '好', no: '关上' }),
    nameLabel: OWNER && ST.name ? `署名 · ${ST.showName ? '开' : '关'}` : '', onName: () => { ST.showName = !ST.showName; save(); showPoster(); } });
  $('po-share').textContent = OWNER ? '分享' : '生成我的世界';
}
function glide() {
  if (S.mode !== 'poster') return; AU.start(); bed(); UI.posterOff(); S.mode = 'glide';
  const g = glidePath(spawn()); startFly(g.P, g.Tg, g.fov, playFov(), 11, enterPlay);
}
function enterPlay() {
  S.mode = 'play'; facePlayer(spawn()); camera.fov = playFov(); camera.updateProjectionMatrix(); resize();
  document.body.classList.remove('cine'); $('hud').classList.add('on');
  ST.visits++; ST.last = Date.now(); save();
  if (S.cold) { S.cold = false; setTimeout(() => { W.home.smoke.U.uAmt.value = 0.4; W.home.cupSteam.U.uAmt.value = 0.5; }, 4000 / UI.SPEED); }
  if (OWNER) { if (arrived) setTimeout(() => UI.say(arrived.m ? `${arrived.n}来过，留了一句：${arrived.m}` : `${arrived.n}来过。潭沿上多了一只杯子。`, 7), 1600 / UI.SPEED); }
  else setTimeout(() => UI.say(LINES.arrive, 4), 700 / UI.SPEED);
  $('share').textContent = OWNER ? '分享' : '留个记号';
}
function anyTap() {
  if (S.mode === 'reveal') S.mt = Math.max(S.mt, S.revDur - 0.6);
  else if (fly && (S.mode === 'glide' || S.mode === 'back')) fly.t = Math.max(fly.t, fly.dur - 0.5);
  else if (S.mode === 'hold' && S.mt > 2.5) backToPlay();
}
canvas.addEventListener('pointerup', () => { if (S.mode !== 'play') anyTap(); });
document.addEventListener('pointerdown', () => { AU.start(); if (S.mode !== 'boot' && S.mode !== 'interview') bed(); }, { passive: true });

// ---- she moves the stone: the water goes down the mountain and everything along it wakes
function climax() {
  if (S.mode !== 'play' || ST.released) return;
  S.mode = 'climax'; S.mt = 0; ST.released = true; R.released = true; save(); dropPointers();
  document.body.classList.add('cine'); AU.stone(); AU.gush(); AU.set('creek', 0.3, 2);
  const e = camera.position.clone(), pc = posterCam({ pos: V3(0, 0, 0), tgt: V3(0, 0, 0) }, 30);
  startFly([e, V3(e.x + 10, e.y + 14, e.z + 26), V3(70, 110, 420), pc.pos.clone()], [V3(STREAM[2][0], 0, STREAM[2][1]), V3(STREAM[4][0], 0, STREAM[4][1]), V3(20, -20, 80), pc.tgt.clone()], camera.fov, pc.fov, 13, () => { S.mode = 'hold'; S.mt = 0; UI.say(LINES.flow, 7); });
}
function backToPlay() {
  S.mode = 'back'; const fy = groundH(player.x, player.z), e = V3(player.x, fy + EYE, player.z);
  startFly([camera.position.clone(), V3(60, 70, 260), V3(e.x + 6, e.y + 8, e.z + 16), e], [cam.tgt.clone(), V3(10, 0, 30), V3(8, 0, 16), V3(player.x + 2, fy + 0.5, player.z + 3)], camera.fov, playFov(), 6, () => { S.mode = 'play'; player.yaw = Math.atan2(-2, -3); player.pitch = -0.1; cam.y = null; camera.fov = playFov(); camera.updateProjectionMatrix(); resize(); document.body.classList.remove('cine'); });
}

// ---- the picture to send. What can be sent grows as she goes further in; the link never carries her birthday.
function grab(setup, o) {
  const keep = { p: camera.position.clone(), q: camera.quaternion.clone(), f: camera.fov };
  if (setup) setup(); camera.updateProjectionMatrix(); render(); const url = UI.compose(canvas, o);
  camera.position.copy(keep.p); camera.quaternion.copy(keep.q); camera.fov = keep.f; camera.updateProjectionMatrix(); render();
  return url;
}
function share() {
  const tabs = [{ id: 'poster', label: '海报' }];
  if (S.mode === 'play' && S.lastFound) tabs.push({ id: 'here', label: '这一处', tip: '半句话，后半句留给进来的人' });
  if (ST.hidden.hollow || ST.hidden.bottle) tabs.push({ id: 'invite', label: '邀请' });
  if (ST.released) tabs.push({ id: 'flow', label: '水下山' });
  UI.openCard({ tabs, link: friendLink(), image: async id => {
    if (id === 'here') return grab(null, { line: LINES[S.lastFound], sub: posterSub() });
    if (id === 'flow') return grab(() => setCam(posterCam(cam, 30)), { line: LINES.flow.replace('你', '她'), sub: posterSub() });
    return grab(() => setCam(posterCam(cam)), { line: id === 'invite' ? '进来找我给你留的东西。' : posterLine(), sub: posterSub() });
  } });
}
$('share').onclick = () => { if (OWNER) share(); else UI.openPanel({ title: '留个记号', input: `给${HER}留一句`, max: 40, ok: '留下', onOk: v => leave(String(v || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 40)) }); };
$('mute').onclick = () => { AU.setMuted(!AU.isMuted()); $('mute').textContent = AU.isMuted() ? '声 · 关' : '声 · 开'; };
let last = performance.now();
document.addEventListener('visibilitychange', () => { if (document.hidden) { AU.suspend(); dropPointers(); } else { AU.resume(); last = performance.now(); } });
addEventListener('pageshow', () => AU.resume());
document.addEventListener('touchend', () => AU.resume(), { passive: true });

// ---- quality: phones walk down a ladder when frames run long
const TIERS = [{ pr: 1.5, d: 1 }, { pr: 1.3, d: 1 }, { pr: 1.15, d: 0.8 }, { pr: 1.0, d: 0.62 }, { pr: 0.85, d: 0.45 }];
const QL = { tier: 0, ceil: 0, n: 0, sum: 0, sq: 0, skip: 1.5, good: 0, sinceUp: 99, long: 0, locked: QUERY.has('tier') };
function setTier(i) { i = clamp(i, 0, TIERS.length - 1); const t = TIERS[i]; QL.tier = i; view.pr = Math.min(PR_MAX, t.pr); if (W.grass && W.home) { W.grass.setDensity(t.d); W.forest.setDensity(0.5 + 0.5 * t.d); W.grove.setDensity(t.d); } QL.skip = 0.6; QL.n = QL.sum = QL.sq = QL.long = 0; resize(); }
function adaptivePhone(dt) {
  if (QL.locked || document.hidden) return;
  if (dt > 0.09) { if (++QL.long < 4) return; QL.good = 0; if (QL.tier < TIERS.length - 1) setTier(QL.tier + 2); else QL.long = 0; return; }
  QL.long = 0; if (QL.skip > 0) { QL.skip -= dt; return; }
  QL.n++; QL.sum += dt; QL.sq += dt * dt; if (QL.n < 90 && QL.sum < 2) return;
  const avg = QL.sum / QL.n, sd = Math.sqrt(Math.max(0, QL.sq / QL.n - avg * avg)); QL.n = QL.sum = QL.sq = 0; QL.sinceUp++;
  if (avg > 0.031 && avg < 0.036 && sd < 0.0022 && QL.tier >= 2) { QL.locked = true; setTier(1); return; }
  if (avg > 0.0192) { if (QL.sinceUp <= 3) QL.ceil = QL.tier + 1; QL.good = 0; if (QL.tier < TIERS.length - 1) setTier(QL.tier + (avg > 0.028 ? 2 : 1)); }
  else if (avg < 0.0176) { if (++QL.good >= 14 && QL.tier > QL.ceil) { QL.good = 0; QL.sinceUp = 0; setTier(QL.tier - 1); } } else QL.good = 0;
}
let frames = 0, acc = 0, lastAdj = 0;
function adaptiveDesktop(dt, now) { frames++; acc += dt; if (frames < 40) return; const avg = acc / frames; frames = 0; acc = 0; if (now - lastAdj < 1500) return; let n = view.pr; if (avg > 0.034) n = Math.max(0.8, view.pr * 0.8); else if (avg > 0.024) n = Math.max(0.8, view.pr * 0.92); else if (avg < 0.0145) n = Math.min(PR_MAX, view.pr * 1.08); if (Math.abs(n - view.pr) > 0.02) { view.pr = n; lastAdj = now; resize(); } }

// ---- frame
function update(dt) {
  S.t += dt; S.mt += dt; G.uTime.value = S.t;
  if (S.mode === 'reveal') {
    const u = clamp(S.mt / S.revDur, 0, 1); S.veil = 0.02 * Math.exp(-u * 7.5) * (1 - u); S.beamK = ss(0.45, 0.85, u);
    posterCam(cam); const back = (1 - u) * (1 - u) * 70; cam.pos.z += back; cam.pos.y += back * 0.12; setCam(cam);
    if (u >= 1) showPoster();
  } else if (S.mode === 'poster') { posterCam(cam); cam.pos.x += Math.sin(S.t * 0.07) * 5; cam.pos.y += Math.sin(S.t * 0.05) * 1.5; setCam(cam); }
  else if (fly) flyStep(dt);
  else if (S.mode === 'play') { movePlayer(dt); placeCamera(cam); }
  else if (S.mode === 'hold') { posterCam(cam, 30); cam.pos.x += Math.sin(S.t * 0.07) * 5; setCam(cam); if (S.mt > 16) backToPlay(); }
  if (S.mode === 'climax' || S.mode === 'hold' || S.mode === 'back') { S.slab = Math.min(1, S.slab + dt * 0.8); S.flow = Math.min(1, S.flow + dt * (S.flow < 0.25 ? 0.05 : 0.085)); if ((S.mode !== 'climax' || S.mt > 6.5) && !S.thundered) { S.thundered = true; AU.thunder(0.42); } if (S.thundered) S.wake = Math.min(1, S.wake + dt * 0.14); }
  worldStep(dt); applyLook(); UI.lineStep(dt);
}
function render() { camera.updateMatrixWorld(); if (NORENDER) return; if (W.sky) W.sky.position.copy(camera.position); post.render(scene, camera, S.t); }
const CAP60 = TOUCH && !NORENDER;
function loop(now) {
  requestAnimationFrame(loop);
  const raw = now - last; if (CAP60 && raw < 13.5) return;
  const dt = Math.min(0.1, raw / 1000); last = now;
  if (S.mode === 'boot' || S.mode === 'interview') return;
  update(dt * UI.SPEED); render();
  if (!LOW) adaptiveDesktop(dt, now); else adaptivePhone(raw / 1000);
}

// ---- start
async function compile() { if (NORENDER) return; posterCam(cam); setCam(cam); try { if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 6000))]); else renderer.compile(scene, camera); } catch (e) { /* compiles on first draw instead */ } }
async function begin() {
  initPlay({ W, S, camera, canvas, portrait, climax, anyTap });
  if (TOUCH) document.body.classList.add('touch');
  if (LOW) setTier(QUERY.has('tier') ? +QUERY.get('tier') : 0);
  UI.fogOn(); requestAnimationFrame(loop);
  const first = OWNER && !ST.done && !QUERY.has('skip');
  if (first) {
    S.mode = 'interview'; await UI.wait(1500);
    const res = await UI.interview((i, v) => {
      AU.start(); UI.fogCue(i, v);
      if (i === 0) { S.sound = v; bed(0.6); if (v === 3) AU.thunder(0.25); }
      if (i === 1) { CFG.place = PLACES[v]; AU.set('spring', 0.14); }
      if (i === 2) { CFG.path = PATHS[v]; const k = ['stone', 'dirt', 'grass', 'leaf'][v]; for (let s = 0; s < 5; s++) setTimeout(() => AU.step(k), 300 + s * 520); }
      if (i === 4) S.pal = QUERY.get('pal') || HOURS[v];
      if (i === 5) { CFG.name = v; AU.door(); }
      buildTo(i === 0 ? 1 : i === 1 ? 2 : i === 2 ? 3 : 5);
    });
    ST.ans = res.ans; ST.name = res.name; ST.done = true; R.ans = ST.ans; R.name = ST.name; save();
    await buildTo(9); settle(); await compile();
    await UI.fogSay(OPENING[0], 3000);
  } else {
    await buildTo(9, UI.pct); settle(); await compile(); UI.pct(1);
    if (!QUERY.has('quick')) await UI.fogSay(OWNER ? '山还在。' : OPENING[0], 1900);
  }
  window.__ready = true; console.log('ready in', Math.round(performance.now() - T0), 'ms');
  reveal(first);
}

// ---- stills (?shot=...)
async function runShot() {
  if (!QUERY.has('ui') && SHOT !== 'interview') document.body.classList.add('nohud');
  if (SHOT === 'interview') { UI.fogOn(); const n = +QUERY.get('q') || 0; for (let i = 0; i < n; i++) UI.fogCue(i, +QUERY.get('v') || 0); UI.interview(() => {}); for (let i = 0; i < n; i++) { $('iv-skip').click(); await UI.wait(1700); } await UI.wait(4500); window.SHOT = 'dom'; return; }
  $('fog').classList.add('gone');
  await buildTo(9); initPlay({ W, S, camera, canvas, portrait, climax, anyTap }); settle();
  S.t = 40; S.wake = +QUERY.get('wake') || S.wake; S.flow = +QUERY.get('flow') || S.flow; S.veil = +QUERY.get('veil') || 0; if (S.flow > 0.9) S.slab = 1;
  const at = (x, z, tx, ty, tz, fov = playFov(), up = 0) => { cam.pos.set(x, groundH(x, z) + EYE + up, z); cam.tgt.set(tx, ty, tz); cam.fov = fov; setCam(cam); };
  const sp = spawn();
  const shots = { poster: () => setCam(posterCam(cam)),
    door: () => at(sp.p[0], sp.p[1], sp.t[0], sp.t[1], sp.t[2], undefined, OWNER ? 0.2 : 0),
    spring: () => at(-2.6, 3.9, 0.9, 0.5, -0.9), pool: () => at(-1.6, 2.4, 0.3, -0.6, -0.3), rim: () => at(2.9, 3.2, 0.6, 0.2, 0.2),
    cabin: () => at(CABIN.x + 8, CABIN.z - 9, CABIN.x, groundH(CABIN.x, CABIN.z) + 1.9, CABIN.z),
    gate: () => at(-6, 38.6, -6.5, 1.4, 12), seat: () => at(CRAG.x, CRAG.z - 0.2, 0, -1, 0),
    cairn: () => at(CAIRN.x - 1.5, CAIRN.z - 2.5, CAIRN.x + 6, CAIRN.h + 3, CAIRN.z + 30),
    old: () => at(OLDTREE.x - 3, OLDTREE.z + 7, OLDTREE.x, groundH(OLDTREE.x, OLDTREE.z) + 5, OLDTREE.z),
    meet: () => at(MEET.x - 4, MEET.z - 3.5, MEET.x, groundH(MEET.x, MEET.z), MEET.z), up: () => at(-1.2, 1.9, 0.6, 30, -0.4),
    glide: () => { const g = glidePath(sp), u = +QUERY.get('u') || 0.62; cr(g.P, u, cam.pos); cr(g.Tg, u, cam.tgt); cam.fov = lerp(g.fov, playFov(), u); setCam(cam); },
    climax: () => { S.flow = 1; S.wake = 1; S.slab = 1; setCam(posterCam(cam, 30)); } };
  (shots[SHOT] || shots.poster)();
  const cv = QUERY.get('view'); if (cv) { const a = cv.split(',').map(Number); cam.pos.set(a[0], a[1], a[2]); cam.tgt.set(a[3], a[4], a[5]); cam.fov = a[6] || cam.fov; setCam(cam); }
  S.mode = 'shot'; let n = 0;
  const step = () => {
    S.t += 0.016; G.uTime.value = S.t; worldStep(0.016); applyLook(); if (QUERY.has('calm')) { W.water.U.uCalm.value = 1; W.steam.U.uPart.value = 1; } render();
    if (++n < 3) { requestAnimationFrame(step); return; }
    let url = QUERY.has('png') ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.93);
    if (QUERY.has('card')) url = UI.compose(canvas, { line: SHOT === 'climax' ? LINES.flow.replace('你', '她') : posterLine(), sub: posterSub() });
    if (QUERY.has('ui')) { const img = new Image(); img.src = url; img.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; canvas.replaceWith(img); renderer.forceContextLoss(); S.mode = 'poster'; showPoster(); $('poster').style.transition = 'none'; }
    window.SHOT = url;
  };
  requestAnimationFrame(step);
}
resize();
window.__w = { friendLink, UI, AU, share, W, S, ST, R, G, camera, renderer, scene, post, player, joy, look, gates, QL, TIERS, setTier, blocked, discover, climax, glide, anyTap, foundN, OWNER, info: renderer.info };
if (SHOT) runShot(); else begin();
