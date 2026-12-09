// Innerscape · sample world 001 · 玻璃原
import { THREE, G, SHOT, TOUCH, LOW, QUERY, SUN, MONO_Y, RUG_R } from './core.js';
import { buildEnv, makePost, terrainH } from './env.js';
import { buildGlass } from './glass.js';
import { buildRug, onRug, SEQUENCE, grainAt } from './rug.js';
import { buildNPCs } from './npc.js';
import * as AU from './audio.js';
import * as CHAT from './dialogue.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const FRIEND = QUERY.has('friend');
if (TOUCH) document.body.classList.add('touch');
if (FRIEND) document.querySelector('#cover .date').style.display = 'none';

// ------------------------------------------------------------ renderer
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: true, preserveDrawingBuffer: !!SHOT, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.08, 6000);
camera.rotation.order = 'YXZ';
const post = QUERY.has('nopost') ? null : makePost(renderer);

const PR_MAX = Math.min(window.devicePixelRatio || 1, LOW ? 1.6 : 2), PR_MIN = Math.min(PR_MAX, LOW ? 0.7 : 0.8);
let pr = SHOT ? 1 : Math.min(PR_MAX, LOW ? 1.25 : 1.5), glass = null;
function resize() {
  const w = Math.max(2, Math.round(innerWidth * pr)), h = Math.max(2, Math.round(innerHeight * pr));
  renderer.setSize(w, h, false);
  if (post) post.setSize(w, h);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 70 : 54;                 // taller view on phones held upright
  camera.updateProjectionMatrix();
  if (glass) glass.shardU.uPx.value = (camera.fov * Math.PI / 180) / h;
}
addEventListener('resize', resize);

// ------------------------------------------------------------ world
const LOW_FEET = [[-7.5, 46.5], [6.8, 48.5], [0.8, 55.5]];
const env = buildEnv(scene, LOW_FEET);
glass = buildGlass(scene, env.shadowMat);
const rug = buildRug(scene);
const npcs = buildNPCs(scene, env.shadowMat);
resize();

const colliders = env.colliders.slice();
glass.panes.forEach(p => colliders.push({ x: p.pos.x, z: p.pos.z, r: 0.75 }));
npcs.filter(n => n.solid).forEach(n => colliders.push({ x: n.pos.x, z: n.pos.z, r: n.solid }));
// low panes: face the bisector between the sun and the spot their light lands on
const sunA = new THREE.Vector2(SUN.x, SUN.z).normalize();
glass.low.forEach(l => {
  const d = new THREE.Vector2(glass.arrowAt.x - l.pos.x, glass.arrowAt.z - l.pos.z).normalize().add(sunA).normalize();
  l.base = Math.atan2(d.x, d.y);
});

// ------------------------------------------------------------ state
const S = {
  mode: SHOT ? 'play' : 'cover',          // cover | play | cine | climax | after
  t: 0, orbT: 30, spinT: 30, orbSpeed: 1,
  panesSolved: false, rugDone: false, rugAll: 0, seq: [], wrongs: 0,
  cine: null, climaxT: 0, revealShown: false,
  hinted: {},
};
const player = { x: 0, z: 90, yaw: 0, pitch: 0.12, bob: 0, y: 7.2 };
const keys = {};
const joy = { x: 0, y: 0, id: null };

// ------------------------------------------------------------ hud helpers
let hintTimer = 0;
function hint(text, dur = 5.5) { const el = $('hint'); el.textContent = text; el.classList.add('on'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('on'), dur * 1000); }
function hintOnce(key, text, dur) { if (S.hinted[key]) return; S.hinted[key] = 1; hint(text, dur); }
function caption(text) { const el = $('caption'); if (text) { el.textContent = text; el.classList.add('on'); } else el.classList.remove('on'); }
function setDots() { const d = $('dots').children; for (let i = 0; i < 7; i++) d[i].classList.toggle('f', i < S.seq.length); }

// ------------------------------------------------------------ input
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Escape') CHAT.close(); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

const ray = { o: new THREE.Vector3(), d: new THREE.Vector3() };
function setRay(cx, cy) {
  ray.d.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
  ray.o.copy(camera.position);
}
function groundHit(y = 0.07) { if (ray.d.y > -0.02) return null; const t = (y - ray.o.y) / ray.d.y; return t > 0 && t < 60 ? { x: ray.o.x + ray.d.x * t, z: ray.o.z + ray.d.z * t, t } : null; }
const tmp = new THREE.Vector3();
function sphereHit(c, r) { tmp.subVectors(c, ray.o); const b = tmp.dot(ray.d); if (b < 0) return -1; const d2 = tmp.lengthSq() - b * b; return d2 < r * r ? b : -1; }

const ptr = new Map();
const joyEl = $('joy'), joyK = joyEl.firstElementChild;
canvas.addEventListener('pointerdown', e => {
  if (S.mode !== 'play' && S.mode !== 'after') return;
  if (CHAT.isOpen()) { CHAT.close(); return; }
  canvas.setPointerCapture(e.pointerId);
  const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), mode: 'look', last: null };
  if (TOUCH && joy.id === null && e.clientX < innerWidth * 0.42 && e.clientY > innerHeight * 0.52) { p.mode = 'joy'; joy.id = e.pointerId; }
  else {
    setRay(e.clientX, e.clientY);
    const g = groundHit();
    if (g && g.t < 6.5 && onRug(g.x, g.z) && onRug(player.x, player.z, -2)) { p.mode = 'stroke'; p.last = g; }
  }
  ptr.set(e.pointerId, p);
});
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (p.mode === 'joy') {
    const r = joyEl.getBoundingClientRect(), jx = clamp((e.clientX - (r.left + r.width / 2)) / 46, -1, 1), jy = clamp((e.clientY - (r.top + r.height / 2)) / 46, -1, 1);
    joy.x = jx; joy.y = jy; joyK.style.transform = `translate(${jx * 34}px,${jy * 34}px)`;
  } else if (p.mode === 'look') {
    const k = (TOUCH ? 0.0052 : 0.0034) * (camera.fov / 58);
    player.yaw -= dx * k; player.pitch = clamp(player.pitch - dy * k, -1.35, 1.35);
  } else if (p.mode === 'stroke') {
    setRay(e.clientX, e.clientY);
    const g = groundHit(); if (!g || g.t > 9) return;
    const sx = g.x - p.last.x, sz = g.z - p.last.z, l = Math.hypot(sx, sz);
    if (l > 0.22) {
      const res = rug.stroke(g.x, g.z, sx, sz); p.last = g;
      if (res > 0) { AU.stroke(1); hintOnce('with', '毛顺过去了。秃的地方底下有线。', 5); }
      else if (res < 0) { AU.stroke(-1); glass.kickUp(g.x, g.z, sx / l, sz / l, 7); hintOnce('against', '逆着了，只扬起碎玻璃。换个方向。', 5); }
    }
  }
});
function endPtr(e) {
  const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId);
  if (p.mode === 'joy') { joy.id = null; joy.x = joy.y = 0; joyK.style.transform = ''; return; }
  if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 9 && performance.now() - p.t < 400) tap(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('contextmenu', e => e.preventDefault());

function tap(cx, cy) {
  setRay(cx, cy);
  let best = null, bt = 1e9;
  const test = (c, r, obj, max) => { const t = sphereHit(c, r); if (t > 0 && t < bt) { bt = t; best = { obj, max }; } };
  npcs.forEach(n => test(n.pos, n.r + 0.25, { npc: n }, 9));
  glass.panes.forEach(p => test(p.pos, 1.35, { pane: p }, 9));
  glass.low.forEach(l => test(l.pos, 1.0, { low: l }, 9));
  if (!best) return;
  if (bt > best.max) { if (bt < 40) hint('再走近一点。', 2.5); return; }
  const o = best.obj;
  if (o.npc) openChat(o.npc);
  else if (o.pane) strike(o.pane);
  else if (o.low) turnLow(o.low);
}

// ------------------------------------------------------------ interactions
function turnLow(l) {
  if (S.panesSolved) { AU.tick(); return; }
  l.step++; l.ring = 0.6; AU.tick(); AU.tinkle(2, 0.04);
  if (glass.low.every(x => x.step % 12 === 0)) {
    S.panesSolved = true; AU.chime();
    setTimeout(() => hint('三块光拼成了一个箭头，指着北边那张毛皮。', 7), 500);
  } else hintOnce('turn', '每点一下，它转一格。看地上那块光往哪走。', 6);
}
function strike(p) {
  p.ring = 1; AU.tone(p.idx);
  if (S.mode !== 'play') return;
  S.seq.push(p.idx);
  const n = S.seq.length;
  if (S.seq[n - 1] !== SEQUENCE[n - 1]) {
    const had = n > 1; S.seq = p.idx === SEQUENCE[0] ? [p.idx] : [];
    if (had) { S.wrongs++; setTimeout(AU.wrong, 350); hint(S.rugDone ? '顺序不对。从头再敲。' : '顺序不对。顺序缝在毛皮里。', 4); if (S.rugDone && S.wrongs % 3 === 0) setTimeout(replayKnots, 900); }
    else hintOnce('pane', S.rugDone ? '七片，七个音。按结的先后敲。' : '七片，七个音。先后顺序缝在毛皮里。', 6);
  }
  setDots(); $('dots').classList.add('on');
  if (S.seq.length === 7) startClimax();
}
let knotPulse = new Array(7).fill(0);
function replayKnots(withPanes = true) {
  SEQUENCE.forEach((pi, k) => setTimeout(() => { knotPulse[k] = 1; AU.tone(pi, 0.11); if (withPanes) glass.panes[pi].ring = 1; }, 400 + k * 780));
}
function openChat(n) { if (S.mode !== 'play' && S.mode !== 'after') return; CHAT.open(n); $('talk').classList.remove('on'); for (const k in keys) keys[k] = false; }
CHAT.init();
CHAT.configure({
  getState: () => ({ panes: S.panesSolved, rug: S.rugDone, sequence: S.seq.length, climax: S.mode === 'after' }),
  onAction: a => { if (a === 'replay') { if (S.rugDone) setTimeout(() => replayKnots(true), 1600); } },
});
let talkTarget = null;
$('talk').onclick = () => { if (talkTarget) openChat(talkTarget); };
$('mute').onclick = () => { AU.setMuted(!AU.isMuted()); $('mute').textContent = AU.isMuted() ? '声 · 关' : '声 · 开'; };

// ------------------------------------------------------------ cine: rise above the rug
const CINE_POS = new THREE.Vector3(0, 18.5, 25.5), CINE_LOOK = new THREE.Vector3(0, 0, -2.2);
function startCine() {
  S.mode = 'cine'; S.cine = { t: 0, from: camera.position.clone(), q0: camera.quaternion.clone(), demo: false };
  CHAT.close(); ptr.clear(); joy.x = joy.y = 0; $('talk').classList.remove('on');
}
const qA = new THREE.Quaternion(), mLook = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
function updateCine(dt) {
  const c = S.cine; c.t += dt;
  const T1 = 3.2, HOLD = 9.2, T2 = 2.6;
  mLook.lookAt(CINE_POS, CINE_LOOK, UP); qA.setFromRotationMatrix(mLook);
  let k = c.t < T1 ? ss(0, T1, c.t) : c.t < T1 + HOLD ? 1 : 1 - ss(T1 + HOLD, T1 + HOLD + T2, c.t);
  camera.position.lerpVectors(c.from, CINE_POS, k);
  camera.quaternion.slerpQuaternions(c.q0, qA, k);
  if (c.t > 1.2 && c.t < T1 + HOLD - 1) caption(c.t < T1 + 2.2 ? '针脚连起来：一大，一小，两个人' : '线上有七个结。先缝的先响'); else caption('');
  if (!c.demo && c.t > T1 + 2.4) { c.demo = true; replayKnots(true); }
  if (c.t > T1 + HOLD + T2) { S.mode = 'play'; S.cine = null; hint('毛皮边上立着七片玻璃。按结的先后去敲。', 8); $('dots').classList.add('on'); }
}

// ------------------------------------------------------------ climax
function startClimax() {
  S.mode = 'climax'; S.climaxT = 0; CHAT.close(); ptr.clear(); joy.x = joy.y = 0;
  $('talk').classList.remove('on'); $('hint').classList.remove('on'); $('dots').classList.remove('on');
  AU.climax(); AU.setWind(0);
  S.aim = { yaw0: player.yaw, pitch0: player.pitch };
}
function setClimaxVisual(t) {
  S.orbSpeed = 1 - ss(0, 3.2, t);
  glass.shardU.uAlign.value = ss(2.2, 12.5, t);
  G.uDim.value = 1 - 0.74 * ss(2.5, 11, t);
  G.uAur.value = ss(4, 12.5, t);
  glass.shardU.uLens.value = ss(9.5, 13.5, t);
  glass.beam.visible = t > 10.5; glass.beamU.uBeam.value = ss(10.5, 14.5, t);
  G.uGlow.value = ss(13, 19, t) * (0.92 + 0.08 * Math.sin(t * 0.8));
  G.uWind.value = 1 - ss(1, 6, t);
  glass.fleckU.uFade.value = 1 - 0.85 * ss(2, 9, t);
  renderer.toneMappingExposure = 0.85 + 0.12 * ss(3, 11, t);
}
function updateClimax(dt) {
  const t = (S.climaxT += dt);
  setClimaxVisual(t);
  // turn the head towards the stone, then let go
  const tx = 0 - player.x, tz = -10 - player.z, ty = MONO_Y + 6 - player.y;
  let wy = Math.atan2(-tx, -tz), wp = clamp(Math.atan2(ty, Math.hypot(tx, tz)), -0.2, 1.1);
  let dy = wy - S.aim.yaw0; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  const k = ss(0.3, 4.5, t);
  if (t < 4.6) { player.yaw = S.aim.yaw0 + dy * k; player.pitch = S.aim.pitch0 + (wp - S.aim.pitch0) * k; }
  if (t > 19 && t < 25) caption('风停了'); else caption('');
  if (t > 26.5 && !S.revealShown) showReveal();
}

// ------------------------------------------------------------ reveal
const KEYS = [
  ['硬', '那块石头从来没有落过地。敲它，它不出声。'],
  ['孤', '满原的玻璃都绕着它转，没有一片和它是同一种东西。'],
  ['被拿走的光', '它身上的反光，被一片一片带走，落在别处的霜上。它自己是暗的。'],
  ['有人托着', '它正下方一直铺着那张磨秃的毛皮。针脚是一大一小两个人。'],
  ['晚一点的秩序', '头顶那道绿光挂了很久。七个音都响过以后，才第一次照到它身上。'],
];
function buildReveal() {
  const box = $('keys');
  KEYS.forEach(([k, line], i) => {
    if (i) { const s = document.createElement('span'); s.textContent = '·'; box.appendChild(s); }
    const b = document.createElement('button'); b.textContent = k;
    b.onclick = () => { [...box.querySelectorAll('button')].forEach(x => x.classList.toggle('sel', x === b)); $('key-line').textContent = line; };
    box.appendChild(b);
  });
  $('back').onclick = () => { $('reveal').classList.remove('on'); S.mode = 'after'; AU.setWind(0.45); hint('它还亮着。你可以再走走。', 6); };
  $('share').onclick = async () => {
    const url = location.origin + location.pathname + '?friend=1', text = '我的世界里有一块不落地的石头。 ' + url;
    try { await navigator.clipboard.writeText(text); $('share').textContent = '已复制'; } catch (e) { prompt('复制这段话', text); }
    setTimeout(() => $('share').textContent = '复制分享语', 2400);
  };
}
buildReveal();
function showReveal() { S.revealShown = true; caption(''); $('reveal').classList.add('on'); }

// ------------------------------------------------------------ per-frame
function movePlayer(dt) {
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
  let mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y;
  const l = Math.hypot(mx, mz);
  if (CHAT.isOpen() && l > 0.3) CHAT.close();
  if (l > 0.05) {
    if (l > 1) { mx /= l; mz /= l; }
    const sp = (keys.ShiftLeft || keys.ShiftRight ? 9.5 : 5.4) * (S.mode === 'after' ? 0.9 : 1);
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    player.x += (-s * mz + c * mx) * sp * dt; player.z += (-c * mz - s * mx) * sp * dt;
    player.bob += dt * sp * 1.35;
    for (const o of colliders) { const dx = player.x - o.x, dz = player.z - o.z, d = Math.hypot(dx, dz), m = o.r + 0.45; if (d < m && d > 1e-4) { player.x = o.x + dx / d * m; player.z = o.z + dz / d * m; } }
    const R = Math.hypot(player.x, player.z); if (R > 320) { player.x *= 320 / R; player.z *= 320 / R; }
  }
  const gy = terrainH(player.x, player.z) + (onRug(player.x, player.z) ? 0.08 : 0);
  player.y += (gy + 1.65 - player.y) * Math.min(1, dt * 10);
}
function placeCamera() {
  camera.position.set(player.x, player.y + Math.sin(player.bob) * 0.028, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
}
const fwd = new THREE.Vector3();
function updateTalk() {
  if (CHAT.isOpen() || (S.mode !== 'play' && S.mode !== 'after')) { $('talk').classList.remove('on'); return; }
  camera.getWorldDirection(fwd);
  let best = null, bs = 0.86;
  for (const n of npcs) { tmp.subVectors(n.pos, camera.position); const d = tmp.length(); if (d > n.range) continue; const a = tmp.dot(fwd) / d; if (a > bs) { bs = a; best = n; } }
  if (best !== talkTarget) { talkTarget = best; if (best) $('talk').textContent = `和${best.name}说话`; }
  $('talk').classList.toggle('on', !!best);
}
function proximityHints() {
  if (S.mode !== 'play') return;
  const dl = Math.min(...glass.low.map(l => Math.hypot(l.pos.x - player.x, l.pos.z - player.z)));
  if (!S.panesSolved && dl < 9) hintOnce('low', '三片矮玻璃，各自往霜上投了一块光。点一下玻璃。', 7);
  if (onRug(player.x, player.z, 1)) hintOnce('rug', TOUCH ? '脚下是毛皮。低头，按住脚边的毛拖一下。' : '脚下是毛皮。低头，按住脚边的毛拖动。', 8);
}

let frames = 0, acc = 0, lastAdj = 0;
function adaptive(dt, now) {
  if (SHOT) return; frames++; acc += dt;
  if (frames < 45) return;
  const avg = acc / frames; frames = 0; acc = 0;
  if (now - lastAdj < 1500) return;
  let np = pr;
  if (avg > 0.030) np = Math.max(PR_MIN, pr * 0.82); else if (avg > 0.022) np = Math.max(PR_MIN, pr * 0.92); else if (avg < 0.0145) np = Math.min(PR_MAX, pr * 1.08);
  if (Math.abs(np - pr) > 0.02) { pr = np; lastAdj = now; resize(); }
}

function update(dt) {
  S.t += dt; G.uTime.value = S.t;
  S.orbT += dt * S.orbSpeed; S.spinT += dt * S.orbSpeed;
  glass.shardU.uOrbT.value = S.orbT; glass.shardU.uSpinT.value = S.spinT;
  env.driftU.uDriftT.value += dt * G.uWind.value;

  if (S.mode === 'cover') {
    const a = S.t * 0.018 + 0.25;
    camera.position.set(Math.sin(a) * 80, 8.5, Math.cos(a) * 80);
    camera.lookAt(Math.sin(a + 1.2) * 8, 9, 0);
  } else if (S.mode === 'cine') { updateCine(dt); }
  else {
    if (S.mode === 'climax') updateClimax(dt);
    if (S.mode === 'play' || S.mode === 'after' || (S.mode === 'climax' && S.climaxT > 5)) movePlayer(dt);
    placeCamera();
  }
  // rug reveal completes itself once enough has been found
  if (!S.rugDone && rug.revealed > 0.42 && S.mode === 'play') { S.rugDone = true; setTimeout(() => { if (S.mode === 'play') startCine(); }, 1400); }
  if (S.rugDone && S.rugAll < 1) { S.rugAll = Math.min(1, S.rugAll + dt / 3); rug.U.uAll.value = S.rugAll; }
  for (let i = 0; i < 7; i++) { knotPulse[i] = Math.max(0, knotPulse[i] - dt * 1.3); rug.setKnotPulse(i, knotPulse[i]); }
  for (const p of glass.panes) { p.ring = Math.max(0, p.ring - dt * 0.9); p.mat.uniforms.uRing.value = p.ring * p.ring; }
  for (const l of glass.low) {
    l.cur += (l.step - l.cur) * Math.min(1, dt * 6);
    l.mesh.rotation.y = l.base + l.cur * Math.PI / 6; l.pivot.rotation.y = l.cur * Math.PI / 6;
    l.ring = Math.max(0, l.ring - dt * 1.5); l.mat.uniforms.uRing.value = l.ring;
    l.pu.uOn.value += ((S.panesSolved ? 1 : 0) - l.pu.uOn.value) * Math.min(1, dt * 2);
  }
  glass.fleckU.uPlayer.value.lerp(tmp.set(player.x, 0, player.z), Math.min(1, dt * 1.2));
  glass.updateKick(dt);
  const pl = S.mode === 'cover' ? { x: 0, z: 84 } : player;
  for (const n of npcs) n.update(dt, S.t, pl);
  if (S.mode !== 'cover') { updateTalk(); proximityHints(); }
  AU.update(dt, S.t);
}
function render() { if (post) post.render(scene, camera); else { renderer.setRenderTarget(null); renderer.render(scene, camera); } }

let last = performance.now();
const SPEED = +QUERY.get('speed') || 1;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt * SPEED); render(); adaptive(dt, now);
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------ enter
function enter() {
  if (S.mode !== 'cover') return;
  S.mode = 'play'; AU.start();
  $('cover').classList.add('off'); $('hud').classList.add('on');
  setTimeout(() => hint(TOUCH ? '左下摇杆走路，拖动屏幕转头。' : '拖动鼠标转头，W A S D 走路，Shift 快走。', 7), 1800);
  setTimeout(() => hintOnce('go', '往那块石头走。路上有三片矮玻璃。', 7), 10500);
}
$('enter').onclick = enter;

// ------------------------------------------------------------ debug stills (?shot=...)
function runShot() {
  $('cover').style.display = 'none'; $('hud').classList.add('on');
  const look = (px, py, pz, tx, ty, tz) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); };
  const shots = {
    overview: () => look(5, 7.2, 89, -1.5, 20, 0),
    near: () => look(7, 1.7, 50, -1.5, 19, 0),
    wide: () => look(-38, 2.2, 92, 6, 15, 0),
    under: () => look(9, 1.7, 17, -1, 27, -2),
    rug: () => { rug.U.uAll.value = 1; knotPulse = [0, 0, 0.9, 0, 0, 0, 0]; look(-9.5, 1.7, 12.5, -3, 0, 4); },
    fur: () => look(6, 1.55, 14, 7.6, 0, 12.4),
    zhan: () => look(9.2, 1.5, 18.4, 12.5, 0.5, 15),
    top: () => { rug.U.uAll.value = 1; knotPulse = [0.2, 0.9, 0.3, 0, 0, 0, 0]; camera.position.copy(CINE_POS); camera.lookAt(CINE_LOOK); $('caption').style.transition = 'none'; caption('线上有七个结。先缝的先响'); },
    glass: () => look(12.3, 1.6, -28.0, 8.6, 2.6, -20.5),
    low: () => { glass.low.forEach(l => { l.step = l.cur = 0; }); S.panesSolved = true; glass.low.forEach(l => l.pu.uOn.value = 1); look(1.5, 1.7, 52, -0.3, 0.2, 40); },
    lowoff: () => look(1.5, 1.7, 62, -0.3, 0.6, 48),
    climax: () => { setClimaxVisual(22); S.orbSpeed = 0; look(13, 1.7, 44, -1, 30, -14); },
    climax2: () => { setClimaxVisual(22); S.orbSpeed = 0; look(-6, 1.7, 21, 0.5, 27, 0); },
    chat: () => { player.x = 3; player.z = 52; look(4.2, 1.65, 57.5, 1, 9, 20); CHAT.open(npcs[0], true); },
    mobile: () => { look(3, 7.2, 89, -0.5, 22, 0); $('hint').style.transition = 'none'; hint('左下摇杆走路，拖动屏幕转头。', 99); },
    cover: () => { $('cover').style.display = ''; $('hud').classList.remove('on'); $('enter').disabled = false; $('enter').textContent = '进入'; look(Math.sin(0.25) * 80, 8.5, Math.cos(0.25) * 80, Math.sin(1.45) * 8, 9, 0); },
    reveal: () => { setClimaxVisual(27); S.orbSpeed = 0; look(13, 1.7, 44, -1, 30, -14); $('reveal').style.transition = 'none'; $('reveal').classList.add('on'); document.querySelectorAll('#keys button')[3].click(); },
  };
  const fn = shots[SHOT] || shots.overview;
  S.t = 41.3; G.uTime.value = S.t; S.orbT = 71.3; S.spinT = 71.3;
  fn();
  const cam = { p: camera.position.clone(), q: camera.quaternion.clone() };
  let n = 0;
  const step = () => {
    S.mode = 'shot';
    const keep = [G.uDim.value, G.uAur.value, G.uGlow.value];
    update(0.016);
    camera.position.copy(cam.p); camera.quaternion.copy(cam.q);
    $('talk').classList.remove('on');
    render();
    if (++n < 3) { requestAnimationFrame(step); return; }
    const url = canvas.toDataURL('image/png');
    if (QUERY.has('dom')) { canvas.style.display = 'none'; document.body.style.background = `url(${url}) center/cover`; renderer.dispose(); }
    window.SHOT = url;
  };
  requestAnimationFrame(step);
}

if (SHOT) runShot();
else {
  requestAnimationFrame(loop);
  setTimeout(() => { $('enter').disabled = false; $('enter').textContent = '进入'; }, 400);
}
window.__innerscape = { S, player, glass, rug, npcs, turnLow, strike, openChat, startClimax, startCine, replayKnots, SEQUENCE, grainAt };
