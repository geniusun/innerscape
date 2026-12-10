// Innerscape · sample world 001 · 铁砂桌
import { THREE, G, SHOT, CAM, HUD, TOUCH, LOW, QUERY, EYE, DISH_R, WALK_R, STONE, GATES, ARC_R, ARC_W, ARC_HALF, RING_R, RING_TUBE, ROT_TARGET, PATH_W, clamp, ss, stoneH, groundH as baseH } from './core.js';
import { buildWorld, INSCRIPTION } from './world.js';
import { buildFilings, makeComb, spikeLen } from './filings.js';
import { makePost } from './post.js';
import { buildNPCs } from './npc.js';
import * as AU from './audio.js';
import * as CHAT from './dialogue.js';

const $ = id => document.getElementById(id);
const FRIEND = QUERY.has('friend');
if (TOUCH) document.body.classList.add('touch');
if (!HUD) document.body.classList.add('nohud');
if (FRIEND) document.querySelector('#cover .date').style.display = 'none';

// ------------------------------------------------------------ renderer
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: !!SHOT, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.12, 3000);
camera.rotation.order = 'YXZ';
const post = makePost(renderer, camera);

const PR_MAX = Math.min(window.devicePixelRatio || 1, LOW ? 1.5 : 2), PR_MIN = Math.min(PR_MAX, LOW ? 0.7 : 0.8);
let pr = SHOT ? +QUERY.get('pr') || 1 : Math.min(PR_MAX, 1.5), world = null;
const portrait = () => innerWidth < innerHeight;
function resize() {
  const w = Math.max(2, Math.round(innerWidth * pr)), h = Math.max(2, Math.round(innerHeight * pr));
  renderer.setSize(w, h, false);
  if (post) post.setSize(w, h);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 64 : 42;                 // a longer lens in landscape; wider when the phone is upright
  camera.updateProjectionMatrix();
  if (world) world.dust.U.uPx.value = h;
}
// Safari fires a burst of resizes while the phone turns and reports stale sizes at first: coalesce, then look again once it has settled
let rszRaf = 0, rszT = 0;
function onResize() {
  if (!rszRaf) rszRaf = requestAnimationFrame(() => { rszRaf = 0; resize(); });
  clearTimeout(rszT); rszT = setTimeout(resize, 380);
}
addEventListener('resize', onResize); addEventListener('orientationchange', onResize);

// ------------------------------------------------------------ world, built in steps so the cover can show how far along it is
const loadBar = document.querySelector('#load i');
const progress = f => {
  if (SHOT) return null;
  $('enter').textContent = `载入中 ${Math.round(f * 100)}%`; if (loadBar) loadBar.style.transform = `scaleX(${f})`;
  return new Promise(r => setTimeout(r, 24));          // let the page paint (and stay scrollable/tappable) between the heavy steps
};
const T0 = performance.now();
await progress(0.12);
const comb = makeComb();
world = buildWorld(scene, renderer);
await progress(0.46);
const filings = buildFilings(scene);
await progress(0.8);
const npcs = buildNPCs(scene);
const [xie, pan, gui] = npcs;
resize();
const MESS0 = 0.6;
G.uMess.value = MESS0;

// ------------------------------------------------------------ state
const S = {
  mode: SHOT ? 'play' : 'cover',          // cover | play | climax | after
  t: 0, gatesDone: 0, arcDone: false, arcFrac: 0, onSummit: false, alignT: 0, turned: false,
  climaxT: 0, revealShown: false, spin: 0, hinted: {}, focus: 60, aperture: 7, fingerT: 9, shadowDirty: 3, shadowC: [0, 60, 70],
};
const PITCH0 = () => innerWidth < innerHeight * 0.8 ? 0.09 : 0.115;      // upright: the stone's top a third of the way down, more floor to walk and comb on
const player = { x: 22, z: 104, yaw: Math.atan2(22, 104), pitch: PITCH0(), bob: 0, y: EYE, stepAcc: 0, slide: 1, stuckT: 0, wade: 0 };
const keys = {};
const joy = { x: 0, y: 0, sx: 0, sy: 0, id: null, cx: 0, cy: 0 };
const look = { yaw: 0, pitch: 0, t: -9 };          // touch look: what the finger asked for and the eye hasn't caught up with yet

// once the ring has landed it is part of the ground: the walker climbs over it
function groundH(x, z) {
  const g = baseH(x, z);
  if (S.mode !== 'after') return g;
  const d = Math.abs(Math.hypot(x, z) - RING_R), w = RING_TUBE + 0.7;
  return d < w ? Math.max(g, RING_TUBE * 0.96 + Math.sqrt(1 - (d / w) * (d / w)) * RING_TUBE) : g;
}

// a point given along the stone's own axis (the road, the gully), in world coordinates
function roadPt(x, z) { const a = G.uRot.value, c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, -x * s + z * c]; }

// the three thickets stand in the filings' frame: they turn with the stone
const _gp = [[0, 0], [0, 0], [0, 0]]; let _gpRot = NaN;
function gatePos(i) {
  const a = G.uRot.value;
  if (a !== _gpRot) { _gpRot = a; const c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 3; k++) { _gp[k][0] = GATES[k].z * s; _gp[k][1] = GATES[k].z * c; } }
  return _gp[i];
}
const THICKET_R = 4.7;

// ------------------------------------------------------------ hud helpers
let hintTimer = 0;
function hint(text, dur = 5.5) { const el = $('hint'); el.textContent = text; el.classList.add('on'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('on'), dur * 1000); }
function hintOnce(key, text, dur) { if (S.hinted[key]) return; S.hinted[key] = 1; hint(text, dur); }
function caption(text) { const el = $('caption'); if (text) { el.textContent = text; el.classList.add('on'); } else el.classList.remove('on'); }
function setGates() { const d = $('gates').children; for (let i = 0; i < 3; i++) d[i].firstElementChild.style.transform = `scaleY(${G.uGate.value[i].w.toFixed(2)})`; }

// ------------------------------------------------------------ input
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Escape') CHAT.close(); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

const ray = { o: new THREE.Vector3(), d: new THREE.Vector3() };
function setRay(cx, cy) {
  ray.d.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
  ray.o.copy(camera.position);
}
// where a ray meets the dish floor (not the stone); null if it looks at the sky or too far
function floorHit(max = 34) {
  if (ray.d.y > -0.015) return null;
  const t = (0.05 - ray.o.y) / ray.d.y; if (t <= 0 || t > max) return null;
  const x = ray.o.x + ray.d.x * t, z = ray.o.z + ray.d.z * t;
  if (Math.hypot(x, z) > DISH_R - 1 || stoneH(x, z) > 0.4) return null;
  return { x, z, t };
}
const tmp = new THREE.Vector3();
// what the finger lands on: a standing thicket (pressed anywhere on it), else the floor
function aimHit(max) {
  if (S.mode === 'play') for (let i = 0; i < 3; i++) {
    if (G.uGate.value[i].w >= 1) continue;
    const c = gatePos(i), t = sphereHit(tmp2.set(c[0], 2.4, c[1]), GATES[i].r + 0.5);
    if (t > 0 && t < 26) { const f = floorHit(max); if (f && f.t < t) return f; return { x: ray.o.x + ray.d.x * t, z: ray.o.z + ray.d.z * t, t, thicket: true }; }
  }
  return floorHit(max);
}
const tmp2 = new THREE.Vector3();
function sphereHit(c, r) { tmp.subVectors(c, ray.o); const b = tmp.dot(ray.d); if (b < 0) return -1; const d2 = tmp.lengthSq() - b * b; return d2 < r * r ? b : -1; }
const inArc = (x, z, pad = 0) => Math.abs(Math.hypot(x, z) - ARC_R) < ARC_W + 3.5 + pad && Math.abs(Math.atan2(x, z)) < ARC_HALF + 0.14 + pad * 0.03;

// On a phone the thumb that turns the head rests low on the glass, right where the near floor is: there only a thicket or the buried arc takes a comb, everything else turns the head.
function combable(g) {
  if (g.thicket || (!TOUCH && g.t < 9)) return true;
  for (let i = 0; i < 3; i++) { const c = gatePos(i); if (Math.hypot(g.x - c[0], g.z - c[1]) < GATES[i].r + 3 && g.t < 30) return true; }
  return inArc(g.x, g.z, 2) && !S.arcDone && g.t < 24;
}
const ptr = new Map();
let combing = 0;                                   // fingers combing right now
const joyEl = $('joy'), joyK = joyEl.firstElementChild;
const JOY_R = 48, JOY_DEAD = 0.14;
// the left thumb's corner. The stick comes to the thumb, wherever in that corner it lands.
const inJoyZone = (x, y) => portrait() ? x < innerWidth * 0.46 && y > innerHeight * 0.56 : x < innerWidth * 0.4 && y > innerHeight * 0.3;
function joyDown(e) {
  joyEl.style.transform = '';
  const r = joyEl.getBoundingClientRect(), hx = r.left + r.width / 2, hy = r.top + r.height / 2, half = r.width / 2;
  // a touch on the resting stick grabs it where it is; a touch beside it calls it over
  const on = Math.hypot(e.clientX - hx, e.clientY - hy) < half * 0.55;
  joy.cx = on ? hx : clamp(e.clientX, half + 6, innerWidth - half - 6); joy.cy = on ? hy : clamp(e.clientY, half + 6, innerHeight - half - 6);
  joyEl.style.transform = `translate(${(joy.cx - hx).toFixed(1)}px,${(joy.cy - hy).toFixed(1)}px)`; joyEl.classList.add('act');
  joyMove(e);
}
function joyMove(e) {
  let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const m = Math.hypot(dx, dy);
  if (m > JOY_R) { dx *= JOY_R / m; dy *= JOY_R / m; }
  const n = Math.min(1, m / JOY_R), out = n < JOY_DEAD ? 0 : Math.pow((n - JOY_DEAD) / (1 - JOY_DEAD), 1.25);   // dead centre, then a soft start: small pushes are slow steps
  joy.x = m > 0 ? dx / Math.min(m, JOY_R) * out : 0; joy.y = m > 0 ? dy / Math.min(m, JOY_R) * out : 0;
  joyK.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
}
canvas.addEventListener('pointerdown', e => {
  AU.resume();
  if (S.mode !== 'play' && S.mode !== 'after') return;
  if (CHAT.isOpen()) { CHAT.close(); return; }
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
  const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), mode: 'look', last: null };
  if (TOUCH && joy.id === null && inJoyZone(e.clientX, e.clientY)) { p.mode = 'joy'; joy.id = e.pointerId; joyDown(e); }
  else if (S.onSummit && S.mode === 'play' && e.clientY > innerHeight * 0.45) p.mode = 'turn';
  else if (S.mode === 'play') {
    setRay(e.clientX, e.clientY);
    const g = aimHit();
    if (g && combable(g)) { p.mode = 'comb'; combing++; p.last = g; G.uFinger.value.set(g.x, 2.4, g.z, G.uFinger.value.w); S.fingerT = 0; }
  }
  ptr.set(e.pointerId, p);
});
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (p.mode === 'joy') joyMove(e);
  else if (p.mode === 'look') {
    if (e.pointerType === 'touch' || (TOUCH && e.pointerType !== 'mouse')) {
      // a thumb: a full sweep across the glass is a bit over a quarter turn held upright, a third lying down; up-down is gentler; the eye follows with a very short ease
      const k = portrait() ? 0.0038 : 0.0034;
      look.yaw -= dx * k; look.pitch -= dy * k * 0.8; look.t = S.t;
    } else {
      const k = 0.0032 * (camera.fov / 58);
      player.yaw -= dx * k; player.pitch = clamp(player.pitch - dy * k, -1.35, 1.2);
    }
  } else if (p.mode === 'turn') {
    turnStone(dx * (TOUCH ? 0.006 : 0.004));
  } else if (p.mode === 'comb') {
    setRay(e.clientX, e.clientY);
    const g = aimHit(46); if (!g) return;
    const sx = g.x - p.last.x, sz = g.z - p.last.z, l = Math.hypot(sx, sz);
    G.uFinger.value.set(g.x, 2.4, g.z, G.uFinger.value.w); S.fingerT = 0;
    if (l > 0.35) { combAt(g, sx / l, sz / l, Math.min(l, 6)); p.last = g; }
  }
});
function endPtr(e) {
  const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId);
  if (p.mode === 'comb') combing = Math.max(0, combing - 1);
  if (p.mode === 'joy') { joy.id = null; joy.x = joy.y = 0; joyK.style.transform = ''; joyEl.style.transform = ''; joyEl.classList.remove('act'); return; }
  if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 9 && performance.now() - p.t < 400) tap(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('lostpointercapture', endPtr);
function dropPointers() { ptr.clear(); combing = 0; joy.id = null; joy.x = joy.y = joy.sx = joy.sy = 0; joyK.style.transform = ''; joyEl.style.transform = ''; joyEl.classList.remove('act'); }

// ---- iOS Safari: the page must never scroll, bounce, zoom or select; the only thing that may pan is the chat log
const np = { passive: false };
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault(), np);
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || !(e.target.closest && e.target.closest('#chat-log'))) e.preventDefault(); }, np);
document.addEventListener('dblclick', e => e.preventDefault(), np);
document.addEventListener('selectstart', e => { if (e.target.id !== 'chat-input') e.preventDefault(); });
document.addEventListener('contextmenu', e => { if (TOUCH && e.target.id !== 'chat-input') e.preventDefault(); });
addEventListener('scroll', () => { if (!document.body.classList.contains('kb') && (scrollX || scrollY)) scrollTo(0, 0); });
// sound and touches across the app switcher / a call / a locked screen
document.addEventListener('visibilitychange', () => { if (document.hidden) { AU.suspend(); dropPointers(); for (const k in keys) keys[k] = false; } else { AU.resume(); last = performance.now(); } });
addEventListener('pageshow', () => AU.resume());
document.addEventListener('touchend', () => AU.resume(), { passive: true });
// the keyboard: iOS lays it over the page without telling the layout. Keep the chat sitting on top of it.
const vv = window.visualViewport;
if (vv) {
  const onVV = () => {
    const kb = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)), up = kb > 80 && document.activeElement === $('chat-input');
    document.documentElement.style.setProperty('--kb', (up ? kb : 0) + 'px'); document.documentElement.style.setProperty('--vvh', Math.round(vv.height) + 'px');
    document.body.classList.toggle('kb', up);
    if (up) { const l = $('chat-log'); l.scrollTop = l.scrollHeight; }
  };
  vv.addEventListener('resize', onVV); vv.addEventListener('scroll', onVV);
  $('chat-input').addEventListener('focus', () => setTimeout(onVV, 60)); $('chat-input').addEventListener('blur', () => { setTimeout(onVV, 60); setTimeout(() => scrollTo(0, 0), 80); });
}

function tap(cx, cy) {
  // on a phone the talk button sits where the right thumb rests, so it doesn't swallow touches: a drag that starts on it still turns the head, a tap on it talks
  if (TOUCH && talkTarget && $('talk').classList.contains('on')) { const r = $('talk').getBoundingClientRect(); if (cx > r.left - 6 && cx < r.right + 6 && cy > r.top - 6 && cy < r.bottom + 6) { openChat(talkTarget); return; } }
  setRay(cx, cy);
  let best = null, bt = 1e9;
  for (const n of npcs) { if (n.visible === false) continue; const t = sphereHit(n.pos, n.r + 0.4); if (t > 0 && t < bt) { bt = t; best = n; } }
  if (!best) return;
  if (bt > best.range) { if (bt < 60) hint('再走近一点。', 2.5); return; }
  openChat(best);
}

// ------------------------------------------------------------ interactions
// the finger is a second magnet: spires lean after it, and stay leaning for a while
function combAt(g, dx, dz, len) {
  comb.comb(g.x, g.z, dx, dz, 6.5); S.shadowDirty = 2;
  AU.comb(len / 4);
  let inGate = false;
  for (let i = 0; i < 3; i++) {
    const gt = G.uGate.value[i]; if (gt.w >= 1) continue;
    const gc = gatePos(i);
    if (Math.hypot(g.x - gc[0], g.z - gc[1]) < gt.z + 1.5) {
      inGate = true; gt.w = Math.min(1, gt.w + len * 0.045); gt.hold = 2.2;
      if (gt.w >= 1) { S.gatesDone++; AU.chime(); AU.rustle(); hint(S.gatesDone < 3 ? '立住了，是一道拱门。从底下穿过去。' : '三道门都立住了。山脚就在前面。', 6); }
      setGates();
    }
  }
  if (inGate) { S.hinted.thicket = 1; hintOnce('gate', '它们跟着手倒了。再梳几下。', 4); }
  // at the foot of the stone the same stroke pushes the sand aside
  if (inArc(g.x, g.z, 2)) {
    comb.clear(g.x, g.z, 3.4); AU.set('rub', 1);
    hintOnce('brush', '砂被拨开了。底下是铜，有一道比别处都亮。', 6);
    measureArc();
  }
}
function measureArc() {
  if (S.arcDone) return;
  let n = 0, c = 0;
  for (let i = 0; i <= 22; i++) for (const dr of [-1.2, 1.2]) { const a = (i / 22 * 2 - 1) * ARC_HALF * 0.8, r = ARC_R + dr; n++; if (comb.clearedAt(Math.sin(a) * r, Math.cos(a) * r) > 0.45) c++; }
  S.arcFrac = c / n;
  if (S.arcFrac > 0.72) {
    S.arcDone = true; AU.brass(294, 0.08, 4);
    setTimeout(() => { caption(`「${INSCRIPTION}」`); setTimeout(() => caption(''), 7000); }, 900);
    setTimeout(() => hint('山脚有一道坡，通到顶上。', 7), 9000);
  }
}
function turnStone(d) {
  if (S.turned) return;
  G.uRot.value = clamp(G.uRot.value + d, -1.75, 0.5); S.shadowDirty = 2; S.alignT = 0;
  if (Math.abs(d) > 0.004 && Math.random() < 0.4) AU.clink(2, 0.02);
}
function openChat(n) { if (S.mode !== 'play' && S.mode !== 'after') return; CHAT.open(n); $('talk').classList.remove('on'); for (const k in keys) keys[k] = false; dropPointers(); document.body.classList.add('chat'); }
CHAT.init();
CHAT.configure({
  getState: () => ({ gates: S.gatesDone, arc: S.arcDone, summit: S.onSummit, climax: S.mode === 'after' }),
  onClose: () => document.body.classList.remove('chat'),
  onSpeak: (n, dur) => { n.speak(dur); AU.voice(n.voice); },
});
let talkTarget = null, chatNpc = null;
$('talk').onclick = () => { if (talkTarget) openChat(talkTarget); };
$('mute').onclick = () => { AU.setMuted(!AU.isMuted()); $('mute').textContent = AU.isMuted() ? '声 · 关' : '声 · 开'; };

// ------------------------------------------------------------ climax: the ring comes down, the forest lies down, the dish turns
const CL_P1 = new THREE.Vector3(46, 58, 118), CL_P2 = new THREE.Vector3(30, 38, 122), CL_LOOK = new THREE.Vector3(0, 3, 6);
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), mLook = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), pA = new THREE.Vector3();
function startClimax() {
  S.mode = 'climax'; S.climaxT = 0; S.turned = true; CHAT.close(); dropPointers(); look.yaw = look.pitch = 0; document.body.classList.add('cine');
  $('talk').classList.remove('on'); $('hint').classList.remove('on'); $('gates').classList.remove('on');
  S.cine = { from: camera.position.clone(), q0: camera.quaternion.clone() };
  G.uRot.value = ROT_TARGET; G.uFinger.value.w = 0; S.fingerDemo = 0; swipeEl.classList.remove('on');
  AU.set('hum', 0.9); AU.set('detune', 0);
}
function setClimaxVisual(t) {
  const ring = world.ring; ring.visible = t > 1.2;
  const fall = ss(1.2, 8.4, t); ring.position.y = RING_TUBE * 0.96 + (1 - fall * fall * (3 - 2 * fall) * 0 - Math.pow(fall, 1.6)) * 150;
  ring.rotation.z = (1 - fall) * 0.05 * Math.sin(t * 1.1); ring.rotation.x = (1 - fall) * 0.035 * Math.cos(t * 0.9);
  G.uLieR.value = t < 8.4 ? 0 : 22 + (t - 8.4) * 26;
  G.uRoad.value = ss(10.5, 15, t);
  G.uMess.value = MESS0 * 0 + 0.0;
}
function updateClimax(dt) {
  const t = (S.climaxT += dt);
  const was = t - dt;
  setClimaxVisual(t);
  if (was < 8.4 && t >= 8.4) { AU.ringDrop(); AU.set('hum', 0.35); }
  if (t > 8.6 && t < 15 && Math.random() < dt * 5) AU.rustle();
  if (was < 15.5 && t >= 15.5) { AU.set('record', 1); AU.set('hiss', 0.02); }
  if (t > 15) S.spin += dt * 0.085 * ss(15, 20, t);
  G.uSpin.value = S.spin;
  // camera: lift off the summit, watch from above, then come down low over the grooves
  const k1 = ss(0, 5.5, t), k2 = ss(13, 24, t);
  pA.lerpVectors(CL_P1, CL_P2, k2);
  camera.position.lerpVectors(S.cine.from, pA, k1);
  mLook.lookAt(pA, CL_LOOK, UP); qA.setFromRotationMatrix(mLook);
  camera.quaternion.slerpQuaternions(S.cine.q0, qA, ss(0, 4.2, t));
  S.focus = camera.position.distanceTo(CL_LOOK) * (0.82 + 0.1 * k2); S.aperture = 7 + 9 * k1;
  S.shadowC = [0, 0, 150]; S.shadowDirty = 2;
  if (t > 26 && !S.revealShown) showReveal();
}

// ------------------------------------------------------------ reveal: a few words; each opens one layer, then one more
const KEYS = [
  ['一块石头', '整只盘里，这种东西只有这一块。它没有动过，也没有出过声。', '铁砂有一整盘，黄铜有一整只，石头只有它。你绕着它走了一圈，没找到第二块。'],
  ['满盘跟着它排', '铁砂立成什么样，看的是它，不看自己。你把它转了五十四度，一整盘跟着转了五十四度。', '离它近的站得直，离它远的站得乱。没有一根是它伸手去扶的。'],
  ['山顶什么都没有', '脚下那么多刺，到了顶上一粒都不沾。那里只有风声。', '它把砂都留在了山脚和盘边，自己头顶是空的。你在上面站了一会儿。'],
  ['被手磨亮的盘底', '砂最厚的地方底下，有一道比别处都亮的弧。有人常年把手放在那儿。', `弧里刻着一行字：「${INSCRIPTION}」刻字的人没有留名字。`],
  ['后来才套上的环', '开头没有环。环落下来以后，满盘的刺才第一次躺平，排成一圈一圈。', '它到得晚。规说，环的内径是量过才做的，不是碰巧。'],
];
function buildReveal() {
  const box = $('keys'); let cur = null;
  KEYS.forEach((k, i) => {
    if (i) { const s = document.createElement('span'); s.textContent = '·'; box.appendChild(s); }
    const b = document.createElement('button'); b.textContent = k[0];
    b.onclick = () => {
      cur = k; [...box.querySelectorAll('button')].forEach(x => x.classList.toggle('sel', x === b));
      $('key-line').textContent = k[1]; $('key-deep').classList.remove('on'); $('key-deep').textContent = ''; $('key-more').textContent = '往 下 一 层'; $('key-more').classList.add('on'); $('key-more').disabled = false;
    };
    box.appendChild(b);
  });
  $('key-more').onclick = () => {
    if (!cur) return;
    if (!$('key-deep').classList.contains('on')) { $('key-deep').textContent = cur[2]; $('key-deep').classList.add('on'); $('key-more').textContent = '再 往 下 · 还 没 开'; $('key-more').disabled = true; }
  };
  $('back').onclick = () => {
    $('reveal').classList.remove('on'); S.mode = 'after'; S.revealOpen = false; look.yaw = look.pitch = 0; document.body.classList.remove('cine');
    [player.x, player.z] = roadPt(0.4, 112); player.y = EYE; player.yaw = Math.atan2(player.x, player.z); player.pitch = 0.08;
    gui.show(); hint('路通了，从盘沿一直到山顶。', 7);
  };
  $('share').onclick = async () => {
    const url = location.origin + location.pathname + '?friend=1', text = '我的世界是一张桌面：一块石头，让一整盘铁砂站了起来。 ' + url;
    try { await navigator.clipboard.writeText(text); $('share').textContent = '已复制'; } catch (e) { prompt('复制这段话', text); }
    setTimeout(() => $('share').textContent = '复制分享语', 2400);
  };
}
buildReveal();
function showReveal() { S.revealShown = true; S.revealOpen = true; caption(''); $('reveal').classList.add('on'); }

// ------------------------------------------------------------ per-frame
const SLIDE = [0, 0.45, -0.45, 0.9, -0.9, 1.3, -1.3, 1.5708, -1.5708];
function movePlayer(dt) {
  // the eye catches up with the thumb (a 35 ms ease: takes the grain out of touch samples without feeling late)
  if (look.yaw || look.pitch) {
    const a = 1 - Math.exp(-dt * 28), dy = Math.abs(look.yaw) < 1e-4 ? look.yaw : look.yaw * a, dp = Math.abs(look.pitch) < 1e-4 ? look.pitch : look.pitch * a;
    player.yaw += dy; look.yaw -= dy; player.pitch = clamp(player.pitch + dp, -1.35, 1.2); look.pitch -= dp;
  }
  // the stick eases in and out, so a step doesn't start or stop with a jolt
  const jk = Math.min(1, dt * 14); joy.sx += (joy.x - joy.sx) * jk; joy.sy += (joy.y - joy.sy) * jk;
  if (Math.abs(joy.sx) < 0.002 && joy.x === 0) joy.sx = 0; if (Math.abs(joy.sy) < 0.002 && joy.y === 0) joy.sy = 0;
  // walking with the head left staring at the floor or the ceiling: bring it back towards level, slowly
  if (joy.id !== null && S.t - look.t > 1.2) { const lim = player.pitch > 0.6 ? 0.6 : player.pitch < -0.5 ? -0.5 : player.pitch; player.pitch += (lim - player.pitch) * Math.min(1, dt * 1.1); }
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.sx;
  let mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.sy;
  const l = Math.hypot(mx, mz);
  if (CHAT.isOpen() && l > 0.3) CHAT.close();
  if (l > 0.05) {
    if (l > 1) { mx /= l; mz /= l; }
    const onStone = player.y - EYE > 0.6;
    const sp = (keys.ShiftLeft || keys.ShiftRight ? 9.5 : 5.6) * (onStone ? 0.72 : 1) * (1 - 0.3 * player.wade);
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    const vx = (-s * mz + c * mx) * sp * dt, vz = (-c * mz - s * mx) * sp * dt;
    const after = S.mode === 'after';
    const r0 = Math.hypot(player.x, player.z), h0 = groundH(player.x, player.z);
    // what stops the walker is only what he can see: the rim, a standing thicket, the rock face, a sprite. Stepping away from any of them is always allowed.
    const ok = (x, z) => {
      const r1 = Math.hypot(x, z);
      if (r1 > WALK_R && (r1 > r0 + 1e-3 || r1 > WALK_R + 1.5)) return false;
      if (!after) for (let i = 0; i < 3; i++) {
        if (G.uGate.value[i].w >= 0.97) continue;
        const c = gatePos(i), d1 = Math.hypot(x - c[0], z - c[1]);
        if (d1 < THICKET_R && d1 < Math.hypot(player.x - c[0], player.z - c[1]) - 1e-3) return false;
      }
      const h1 = groundH(x, z), run = Math.hypot(x - player.x, z - player.z) || 1e-4;
      const onRing = after && Math.abs(r1 - RING_R) < RING_TUBE + 0.8;
      if (!onRing && (h1 - h0) / run > 2.3) return false;                                              // a rock face: slide along its foot to the gully
      if (!onRing && (h0 - h1) / run > 3.2 && h0 > 9 && player.stuckT < 0.5) return false;                // don't step off a cliff by accident; lean on it and you go down
      for (const n of npcs) if (n.solid && n.visible !== false) { const d1 = Math.hypot(x - n.pos.x, z - n.pos.z); if (d1 < n.solid && d1 < Math.hypot(player.x - n.pos.x, player.z - n.pos.z)) return false; }
      return true;
    };
    // straight on if possible; otherwise slide along whatever is in the way (try turning a little, then more, keeping to the side that worked last)
    let moved = false;
    for (const a of SLIDE) {
      const an = a * player.slide, ca = Math.cos(an), sa = Math.sin(an), k = Math.max(Math.cos(a), 0.4);
      const tx = (vx * ca - vz * sa) * k, tz = (vx * sa + vz * ca) * k;
      if (ok(player.x + tx, player.z + tz)) { player.x += tx; player.z += tz; moved = true; if (a) player.slide = Math.sign(an); break; }
    }
    if (!moved) { player.stuckT += dt; return; }
    player.stuckT = 0;
    // wading through tall filings is slower going and it rustles
    let tall = 0;
    if (!after && stoneH(player.x, player.z) < 0.2) { const ra = -G.uRot.value, rc = Math.cos(ra), rs = Math.sin(ra); tall = spikeLen(player.x * rc + player.z * rs, -player.x * rs + player.z * rc); }
    player.wade += (clamp((tall - 1.6) / 2.2, 0, 1) - player.wade) * Math.min(1, dt * 4);
    if (player.wade > 0.3 && Math.random() < dt * 2.2 * player.wade) AU.rustle();
    player.bob += dt * sp * 1.3; player.stepAcc += dt * sp;
    if (player.stepAcc > 2.3) { player.stepAcc = 0; AU.step(stoneH(player.x, player.z) < 0.2 && Math.hypot(player.x, player.z) < 100 && !(Math.abs(player.x) < PATH_W)); }
  }
}
function placeCamera(dt) {
  const gy = groundH(player.x, player.z);
  player.y += (gy + EYE - player.y) * Math.min(1, dt * 9);
  camera.position.set(player.x, player.y + Math.sin(player.bob) * 0.025, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
}
const fwd = new THREE.Vector3();
// focus the lens on whatever the middle of the frame rests on
function autoFocus(dt) {
  camera.getWorldDirection(fwd);
  let d = 110;
  for (let t = 3; t < 150; t += Math.max(1.2, t * 0.07)) {
    const x = camera.position.x + fwd.x * t, y = camera.position.y + fwd.y * t - t * 0.02, z = camera.position.z + fwd.z * t;
    if (y < groundH(x, z) + 0.6 || Math.hypot(x, z) > DISH_R + 12) { d = t; break; }
  }
  let ap = 4.8;
  if (S.fingerT < 0.5 && G.uFinger.value.w > 0.3 && !S.fingerDemo) d = Math.min(d, camera.position.distanceTo(tmp.set(G.uFinger.value.x, 1.5, G.uFinger.value.z)));
  if (chatNpc) { d = camera.position.distanceTo(chatNpc.pos); ap = 9; }
  d = clamp(d * 0.9, 5, 120);
  S.focus += (d - S.focus) * Math.min(1, dt * 2.2); S.aperture += (ap - S.aperture) * Math.min(1, dt * 2);
}
function updateTalk() {
  if (CHAT.isOpen() || (S.mode !== 'play' && S.mode !== 'after')) { $('talk').classList.remove('on'); return; }
  camera.getWorldDirection(fwd);
  let best = null, bs = 0.9;
  for (const n of npcs) { if (n.visible === false) continue; tmp.subVectors(n.pos, camera.position); const d = tmp.length(); if (d > n.range) continue; const a = tmp.dot(fwd) / d; if (a > bs) { bs = a; best = n; } }
  if (best !== talkTarget) { talkTarget = best; if (best) $('talk').textContent = `和${best.name}说话`; }
  $('talk').classList.toggle('on', !!best);
}
// the first thicket shows what a hand does to it: a ring sweeps across, and the spires lean after it. No words needed.
const swipeEl = $('swipe'); let swipeOn = false, swipeT = 0;
function swipeDemo(dt) {
  let show = false;
  if (!S.hinted.gate && !CHAT.isOpen() && !combing) {
    let bi = -1, bd = 25;
    for (let i = 0; i < 3; i++) { if (G.uGate.value[i].w >= 1) continue; const c = gatePos(i), d = Math.hypot(c[0] - player.x, c[1] - player.z); if (d < bd) { bd = d; bi = i; } }
    if (bi >= 0) {
      const c = gatePos(bi); swipeT += dt;
      camera.getWorldDirection(fwd); const rl = Math.hypot(fwd.x, fwd.z) || 1, rx = -fwd.z / rl, rz = fwd.x / rl, k = Math.sin(swipeT * 2.4) * 3.6;
      const x = c[0] + rx * k, z = c[1] + rz * k;
      tmp.set(x, 1.4, z).project(camera);
      if (tmp.z < 1 && Math.abs(tmp.x) < 0.92 && Math.abs(tmp.y) < 0.9) {
        show = true;
        swipeEl.style.transform = `translate(${((tmp.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((-tmp.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px)`;
        G.uFinger.value.set(x, 2.4, z, G.uFinger.value.w); S.fingerDemo = 1;
        hintOnce('thicket', TOUCH ? '按住乱刺，来回拖。' : '按住乱刺，来回拖。', 6);
      }
    }
  }
  if (!show) S.fingerDemo = 0;
  if (show !== swipeOn) { swipeOn = show; swipeEl.classList.toggle('on', show); }
}
function stations(dt) {
  if (S.mode !== 'play') return;
  const r = Math.hypot(player.x, player.z);
  // gates fall back into a tangle if left half-combed
  for (let i = 0; i < 3; i++) {
    const g = G.uGate.value[i]; if (g.w <= 0 || g.w >= 1) continue;
    g.hold = (g.hold || 0) - dt; if (g.hold < 0) { g.w = Math.max(0, g.w - dt * 0.07); setGates(); S.shadowDirty = 2; }
  }
  swipeDemo(dt);
  if (S.gatesDone > 0 && S.gatesDone < 3) $('gates').classList.add('on'); else $('gates').classList.remove('on');
  if (!S.arcDone && inArc(player.x, player.z, 9)) hintOnce('foot', '山脚的砂最厚。在地上来回拨。', 7);
  // once most of the arc shows, the rest slides off by itself
  if (S.arcDone && S.arcFrac < 1.5) { S.arcFrac += dt * 0.5; const a = (Math.random() * 2 - 1) * ARC_HALF, rr = ARC_R + (Math.random() * 2 - 1) * ARC_W; comb.clear(Math.sin(a) * rr, Math.cos(a) * rr, 3); G.uArcGlow.value = Math.max(0, 1 - Math.abs(S.arcFrac - 0.75) * 1.6); }
  // summit
  const top = player.y - EYE > STONE.h * 0.9;
  if (top !== S.onSummit) { S.onSummit = top; if (top) hint(TOUCH ? '顶上一粒砂都没有。按住屏幕下半边，左右拖。' : '顶上一粒砂都没有。按住画面下半边，左右拖。', 9); }
  const off = Math.abs(G.uRot.value - ROT_TARGET);
  G.uMess.value = MESS0 * Math.pow(clamp(off / Math.abs(ROT_TARGET), 0, 1), 0.7);
  world.stone.rotation.y = G.uRot.value;
  if (S.onSummit && !S.turned) {
    if (off < 0.07) { S.alignT += dt; G.uRot.value += (ROT_TARGET - G.uRot.value) * Math.min(1, dt * 2.5); S.shadowDirty = 2; if (S.alignT > 1.3) startClimax(); }
    else if (off < 0.5) hintOnce('near', '刺林在跟着转。转到它们最齐的地方，停住。', 7);
  }
}
function updateAudio(dt) {
  const r = Math.hypot(player.x, player.z), h = player.y - EYE;
  if (S.mode === 'play' || S.mode === 'cover') {
    AU.set('hiss', (0.018 + 0.03 * ss(110, 50, r)) * (1 - ss(6, 20, h)) + (S.fingerT < 0.3 ? 0.03 : 0));
    AU.set('hum', 0.25 + 0.75 * ss(100, 25, r));
    AU.set('detune', Math.abs(G.uRot.value - ROT_TARGET) / Math.abs(ROT_TARGET));
    AU.set('wind', ss(8, 21, h));
  } else if (S.mode === 'after') { AU.set('wind', ss(8, 21, h) * 0.6); }
  AU.update(dt);
}

// ---- quality that follows the machine
// desktop: only the pixel ratio breathes (as before).
let frames = 0, acc = 0, lastAdj = 0;
function adaptiveDesktop(dt, now) {
  frames++; acc += dt;
  if (frames < 40) return;
  const avg = acc / frames; frames = 0; acc = 0;
  if (now - lastAdj < 1500) return;
  let np = pr;
  if (avg > 0.034) np = Math.max(PR_MIN, pr * 0.8); else if (avg > 0.024) np = Math.max(PR_MIN, pr * 0.92); else if (avg < 0.0145) np = Math.min(PR_MAX, pr * 1.08);
  if (Math.abs(np - pr) > 0.02) { pr = np; lastAdj = now; resize(); }
}
// phone: a ladder. Each rung gives up something the eye misses least: pixels first, then lens samples, then some of the far tufts, then shadow detail.
// It watches ~1.5 s of frames at a time, steps down when they run long, and only climbs back one careful rung at a time.
const TIERS = [
  { pr: 1.5, taps: 22, dens: 1, sh: 1024 },
  { pr: 1.3, taps: 22, dens: 1, sh: 1024 },
  { pr: 1.15, taps: 14, dens: 0.88, sh: 1024 },
  { pr: 1.0, taps: 14, dens: 0.8, sh: 768 },
  { pr: 0.85, taps: 10, dens: 0.72, sh: 512 },
];
const Q = { tier: 0, ceil: 0, n: 0, sum: 0, sq: 0, skip: 0.8, good: 0, sinceUp: 99, long: 0, locked: QUERY.has('tier'), cap30: false };
function setTier(i) {
  i = clamp(i, 0, TIERS.length - 1); const t = TIERS[i]; Q.tier = i;
  pr = Math.min(PR_MAX, t.pr); if (post) post.setQuality(t.taps); filings.setDensity(t.dens); world.setShadowSize(t.sh);
  S.shadowDirty = Math.max(S.shadowDirty, 2); Q.skip = 0.5; Q.n = Q.sum = Q.sq = Q.long = 0; resize();
}
function adaptivePhone(dt) {
  if (Q.locked || document.hidden) return;
  if (dt > 0.09) {
    // one long frame is a hitch (app switch, a shader compiling); a run of them is a machine far out of its depth: drop two rungs now, don't wait for a full window
    if (++Q.long < 4) return;
    Q.good = 0; if (Q.tier < TIERS.length - 1) setTier(Q.tier + 2); else Q.long = 0;
    return;
  }
  Q.long = 0;
  if (Q.skip > 0) { Q.skip -= dt; return; }                // let a change settle before judging it
  Q.n++; Q.sum += dt; Q.sq += dt * dt;
  if (Q.n < 90 && Q.sum < 2) return;
  const avg = Q.sum / Q.n, sd = Math.sqrt(Math.max(0, Q.sq / Q.n - avg * avg)); Q.n = Q.sum = Q.sq = 0; Q.sinceUp++;
  // Low Power Mode pins Safari to 30 fps whatever is drawn: dead-steady 33 ms frames. Giving up quality buys nothing there.
  if (avg > 0.031 && avg < 0.036 && sd < 0.0022 && Q.tier >= 2) { Q.cap30 = Q.locked = true; setTier(1); return; }
  if (avg > 0.0192) {
    if (Q.sinceUp <= 3) Q.ceil = Q.tier + 1;              // the rung just tried didn't hold: never try it again
    Q.good = 0; if (Q.tier < TIERS.length - 1) setTier(Q.tier + (avg > 0.028 ? 2 : 1));
  } else if (avg < 0.0176) {
    if (++Q.good >= 14 && Q.tier > Q.ceil) { Q.good = 0; Q.sinceUp = 0; setTier(Q.tier - 1); }
  } else Q.good = 0;
}

let timeScale = 1, frameNo = 0;
const npcState = { chat: null, mode: '' }, COVER_PL = { x: 22, z: 104, y: EYE };
function update(dt) {
  dt *= timeScale;
  S.t += dt; G.uTime.value = S.t;
  if (S.mode === 'cover') {
    const a = S.t * 0.03;
    camera.position.set(22 + Math.sin(a) * 7, 1.75 + 0.2 * Math.sin(a * 1.7), 104 + Math.cos(a) * 2);
    camera.lookAt(Math.sin(a * 0.7) * 3, 14, 0);
    S.focus += (62 - S.focus) * 0.05; S.aperture = 4.6;
  } else if (S.mode === 'climax') { updateClimax(dt); }
  else if (S.mode !== 'shot') {
    movePlayer(dt); placeCamera(dt); autoFocus(dt);
  }
  // the finger's pull fades when it lifts
  S.fingerT += dt;
  const fw = G.uFinger.value.w, ft = S.fingerT < 0.25 && combing ? 1 : S.fingerDemo ? 0.8 : 0;
  if (fw !== ft) { G.uFinger.value.w = fw + (ft - fw) * Math.min(1, dt * (ft ? 9 : 2.2)); if (Math.abs(G.uFinger.value.w - ft) < 0.004) G.uFinger.value.w = ft; S.shadowDirty = 2; }
  comb.update(dt);
  stations(dt);
  if (S.mode === 'after') { S.spin += dt * 0.085; G.uSpin.value = S.spin; S.shadowDirty = Math.max(S.shadowDirty, 1); }
  const st = npcState; st.chat = chatNpc; st.mode = S.mode;
  const pl = S.mode === 'cover' ? COVER_PL : player;
  chatNpc = CHAT.isOpen() ? chatNpc || talkTarget : null;
  for (const n of npcs) n.update(dt, S.t, pl, st);
  if (S.mode !== 'cover') updateTalk();
  // shadows: the forest stands still most of the time, so only redraw the shadow map when something moved
  if (S.mode !== 'climax') {
    const cx = camera.position.x + fwd.x * 22, cz = camera.position.z + fwd.z * 22, half = S.mode === 'after' ? 110 : camera.position.y > 12 ? 120 : 64;
    if (Math.hypot(cx - S.shadowC[0], cz - S.shadowC[1]) > 14 || half !== S.shadowC[2]) { S.shadowC = S.mode === 'after' ? [0, 0, half] : [cx, cz, half]; S.shadowDirty = 2; }
  }
  // (a phone redraws the shadow map on every other frame at most: it is the whole forest drawn a second time)
  if (S.shadowDirty > 0 && (!LOW || SHOT || (++frameNo & 1))) { S.shadowDirty--; world.aimShadow(S.shadowC[0], S.shadowC[1], S.shadowC[2]); renderer.shadowMap.needsUpdate = true; }
  G.uWalker.value.set(player.x, player.z, S.mode === 'play' ? 1 : 0);
  world.dust.U.uC.value.copy(camera.position); world.dust.U.uFocus.value = S.focus;
  updateAudio(dt);
}
const NORENDER = QUERY.has('norender');
function render() {
  if (NORENDER) { camera.updateMatrixWorld(); return; }
  if (post) post.render(scene, camera, S.focus, S.aperture);
  else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
}

let last = performance.now();
const SPEED = +QUERY.get('speed') || 1;
const CAP60 = TOUCH && !NORENDER;                       // a 120 Hz phone screen gains nothing here from 120 fps but heat
function loop(now) {
  requestAnimationFrame(loop);
  const raw = now - last;
  if (CAP60 && raw < 13.5) return;
  // behind the closing words nothing moves fast: half rate is plenty, and the phone cools
  if (CAP60 && S.revealOpen && raw < 30) return;
  const dt = Math.min(0.1, raw / 1000); last = now;
  update(dt * SPEED); render();
  if (!LOW) adaptiveDesktop(dt, now); else if (!S.revealOpen) adaptivePhone(raw / 1000);
}

// ------------------------------------------------------------ enter
function enter() {
  if (S.mode !== 'cover') return;
  S.mode = 'play'; AU.start();
  player.pitch = PITCH0();
  $('cover').classList.add('off'); $('hud').classList.add('on');
  setTimeout(() => hint(TOUCH ? '左下摇杆走路，拖画面转头。' : 'W A S D 走路，拖画面转头。', 6), 500);
}
$('enter').onclick = enter;

// ------------------------------------------------------------ fixed cameras (checks, ?cam=, ?shot=)
const VIEWS = {
  hero: { p: [22, 1.7, 104], l: [0, 14, 0], f: 62, a: 4.6 },
  forest: { p: [30, 1.7, 72], l: [22, 5, 52], f: 20, a: 4.2 },
  spikes: { p: [15, 2.1, 62], l: [7, 2.4, 50], f: 11, a: 5 },
  stone: { p: [30, 5, 60], l: [1, 15, 4], f: 52, a: 3.2 },
  dish: { p: [22, 1.1, 116], l: [16, 0.2, 109], f: 6.5, a: 6 },
  away: { p: [30, 1.7, 100], l: [-40, 4, 118], f: 30, a: 4.8 },
  summit: { p: [0, STONE.h + EYE, 0], l: [40, 0, 70], f: 80, a: 4 },
  climax: { p: [46, 58, 118], l: [0, 3, 6], f: 130, a: 12 },
};
function setView(name) {
  const v = VIEWS[name]; if (!v) return false;
  S.mode = 'shot'; camera.position.set(...v.p); camera.lookAt(...v.l); S.focus = v.f; S.aperture = v.a;
  camera.getWorldDirection(fwd); S.shadowC = [v.p[0] + fwd.x * 22, v.p[2] + fwd.z * 22, v.p[1] > 12 ? 150 : 64]; if (v.p[1] > 12) { S.shadowC[0] = 0; S.shadowC[1] = 0; }
  S.shadowDirty = 2;
  if (name === 'climax') { setClimaxVisual(30); S.spin = 0.8; G.uSpin.value = 0.8; G.uRot.value = ROT_TARGET; world.stone.rotation.y = ROT_TARGET; S.turned = true; }
  return true;
}
window.__worldTaste = {
  ready: Promise.resolve(), cameras: Object.keys(VIEWS),
  setCamera(name) { if (!setView(name)) throw new Error('no camera ' + name); $('cover').style.display = 'none'; },
  setTimeScale(s) { timeScale = s; },
};

// ------------------------------------------------------------ stills (?shot=...)
function runShot() {
  $('cover').style.display = 'none'; $('hud').classList.add('on');
  const look = (px, py, pz, tx, ty, tz, f, a = 7) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); S.focus = f; S.aperture = a; };
  const gate = (i, w) => { G.uGate.value[i].w = w; };
  const afterState = () => { setClimaxVisual(30); S.spin = 0.8; G.uSpin.value = 0.8; G.uRot.value = ROT_TARGET; world.stone.rotation.y = ROT_TARGET; S.turned = true; G.uMess.value = 0; gui.show(); };
  const special = {
    comb: () => { gate(0, 0.45); G.uFinger.value.set(-2.5, 2.4, 85.5, 1); for (let i = 0; i < 14; i++) comb.comb(-9 + i * 0.6, 89 - i * 0.3, 0.9, -0.3, 6.5); look(2.6, 1.6, 98, -1.2, 2.2, 84, 14, 4.8); },
    arch: () => { gate(0, 1); gate(1, 1); look(0.7, 1.6, 95, 0, 3.2, 79, 12, 4.8); },
    arc: () => { [0, 1, 2].forEach(i => gate(i, 1)); for (let i = 0; i <= 40; i++) { const a = (i / 40 * 2 - 1) * ARC_HALF * 0.9; comb.clear(Math.sin(a) * ARC_R, Math.cos(a) * ARC_R, 4.4); } look(1.5, 2.6, 52, 0, 0, 43, 9.5, 4.2); },
    summit: () => { G.uRot.value = -0.55; world.stone.rotation.y = -0.55; G.uMess.value = MESS0 * Math.pow(0.42, 0.7); const v = VIEWS.summit; look(...v.p, ...v.l, v.f, v.a); },
    climax: () => { afterState(); look(46, 58, 118, 0, 3, 6, 130, 12); },
    climaxhi: () => { afterState(); look(46, 58, 118, 0, 3, 6, 130, 12); },
    drop: () => { setClimaxVisual(6.2); G.uRot.value = ROT_TARGET; world.stone.rotation.y = ROT_TARGET; G.uMess.value = 0; look(46, 58, 118, 0, 3, 6, 125, 12); },
    after: () => { afterState(); const [x, z] = roadPt(2.2, 108); look(x, 1.7, z, 0, 13, 0, 66, 4.8); },
    gui: () => { afterState(); gui.px = 1.2; gui.pz = 86; gui.th = Math.PI / 2; gui.phase = 0.38; gui.pause = 0; const [x, z] = roadPt(-6.5, 100), [tx, tz] = roadPt(1.6, 86); look(x, 1.7, z, tx, 4.6, tz, 16, 4.8); },
    chat: () => { xie.pos.set(12.4, 0.6, 105.6); look(11.2, 1.5, 110.6, 12.6, 0.8, 105.4, 5.4, 6); xie.spike = 1; CHAT.open(xie, true); xie.talkT = 9; },
    pan: () => { look(14, 1.7, 112, pan.pos.x, pan.pos.y + 0.6, pan.pos.z, 26, 4.8); CHAT.open(pan, true); },
    mobile: () => { const v = VIEWS.hero; look(...v.p, 0, v.p[1] + Math.hypot(v.p[0], v.p[2]) * Math.tan(PITCH0()), 0, v.f, v.a); $('hint').style.transition = 'none'; hint('左下摇杆走路，拖画面转头。', 99); },
    cover: () => { $('cover').style.display = ''; $('load').classList.add('done'); $('hud').classList.remove('on'); $('enter').disabled = false; $('enter').textContent = '进入'; const v = VIEWS.hero; look(...v.p, ...v.l, v.f, v.a); },
    reveal: () => { afterState(); document.body.classList.add('cine'); look(20, 24, 124, 0, 3, 6, 108, 16); $('reveal').style.transition = 'none'; $('reveal').classList.add('on'); document.querySelectorAll('#keys button')[3].click(); $('key-more').click(); },
  };
  S.t = 41.3; G.uTime.value = S.t;
  const cv = QUERY.get('view');
  if (cv) { const v = cv.split(',').map(Number); look(v[0], v[1], v[2], v[3], v[4], v[5], v[6] || 30, v[7] || 4.8); }
  else if (special[SHOT]) special[SHOT](); else if (VIEWS[SHOT]) { const v = VIEWS[SHOT]; look(...v.p, ...v.l, v.f, v.a); } else { const v = VIEWS.hero; look(...v.p, ...v.l, v.f, v.a); }
  S.mode = 'shot';
  camera.getWorldDirection(fwd);
  const hi = camera.position.y > 12;
  S.shadowC = hi ? [0, 0, 150] : [camera.position.x + fwd.x * 22, camera.position.z + fwd.z * 22, 64];
  const cam = { p: camera.position.clone(), q: camera.quaternion.clone(), f: S.focus, a: S.aperture };
  let n = 0;
  const step = () => {
    S.shadowDirty = 1;
    const keepW = G.uFinger.value.w, keepMess = G.uMess.value;
    update(0.016);
    G.uFinger.value.w = keepW; G.uMess.value = keepMess;
    camera.position.copy(cam.p); camera.quaternion.copy(cam.q); S.focus = cam.f; S.aperture = cam.a;
    world.dust.U.uC.value.copy(camera.position); world.dust.U.uFocus.value = S.focus;
    $('talk').classList.remove('on');
    render();
    if (++n < 3) { requestAnimationFrame(step); return; }
    const url = canvas.toDataURL(QUERY.has('png') ? 'image/png' : 'image/jpeg', 0.93);
    if (QUERY.has('dom')) { const img = new Image(); img.src = url; img.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; canvas.replaceWith(img); renderer.forceContextLoss(); }
    window.SHOT = url;
  };
  requestAnimationFrame(step);
}

resize();
if (LOW && !SHOT) setTier(QUERY.has('tier') ? +QUERY.get('tier') : 0);
else if (SHOT && QUERY.has('tier')) { const t = TIERS[clamp(+QUERY.get('tier'), 0, TIERS.length - 1)]; if (post) post.setQuality(t.taps); filings.setDensity(t.dens); world.setShadowSize(t.sh); }
if (SHOT) { canvas.classList.add('on'); runShot(); }
else {
  if (CAM && setView(CAM)) { $('cover').style.display = 'none'; }
  // compile every shader before the first frame, off the main thread where the browser can (the ring too: it only shows at the climax, and would hitch there)
  await progress(0.9);
  if (!NORENDER) {
    world.ring.visible = true;
    try { await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 4000))]); } catch (e) { /* falls back to compiling on first draw */ }
    world.ring.visible = false;
  }
  await progress(1);
  last = performance.now();
  requestAnimationFrame(loop);
  requestAnimationFrame(() => {
    canvas.classList.add('on'); $('enter').disabled = false; $('enter').textContent = '进入'; $('load').classList.add('done');
    console.log('ready in', Math.round(performance.now() - T0), 'ms');
  });
}
window.__innerscape = { S, G, player, world, comb, npcs, startClimax, combAt, turnStone, setView, Q, TIERS, setTier, joy, look, renderer };
window.__openChat = openChat;
