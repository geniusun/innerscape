// walking about: the stick, the look, what stops you (all of it visible), what answers a touch, what gets found
import { THREE, TOUCH, G, groundH, clamp, ss, lerp, dyn, polyDist, EYE, POOL, CABIN, YARD, CRAG, RAMP, CAIRN, OLDTREE, MEET, BLOSSOM, PATH, OPENINGS, OLDWALL, GATE_S, GATE_N, yardR, yardAng, edgeR } from './core.js';
import { TREES } from './grove.js';
import { ROCKS, HOUSE } from './home.js';
import { AU } from './audio.js';
import { ST, save, OWNER, R, LINES, CORE, foundN, HER, TEMPLATES, clean, returnLink } from './store.js';
import { say, openPanel, closePanel, showLink } from './ui.js';
import * as UI from './ui.js';

const $ = id => document.getElementById(id);
export const player = { x: 0, z: 0, yaw: 0, pitch: 0, speed: 0, bob: 0, stepAcc: 0, vx: 0, vz: 0 };
export const look = { yaw: 0, pitch: 0 };
export const joy = { id: null, x: 0, y: 0, cx: 0, cy: 0, sx0: 0, sy0: 0, moved: false };
const keys = {}, ptr = new Map();
let C = null;      // { W, S, camera, canvas, portrait, climax }
export const gates = { s: OWNER ? 1 : 0, n: 0, sT: OWNER ? 1 : 0, nT: 0, door: OWNER ? 1 : 0 };
export const trail = [];

// ---- what stops you
const cabinLocal = (x, z, o) => { const dx = x - CABIN.x, dz = z - CABIN.z, c = Math.cos(CABIN.yaw), s = Math.sin(CABIN.yaw); o[0] = dx * c - dz * s; o[1] = dx * s + dz * c; return o; };
const _l = [0, 0];
export function blocked(x, z) {
  if (Math.hypot(x, z) > edgeR(x, z) - 0.7) return 'edge';
  const a = yardAng(x, z), yd = Math.hypot(x - YARD.x, z - YARD.z) - yardR(a);
  if (Math.abs(yd) < 0.45) {
    let open = false;
    for (let i = 0; i < OPENINGS.length; i++) { let d = Math.abs(a - OPENINGS[i][0]); d = Math.min(d, 6.2832 - d); if (d * YARD.r < OPENINGS[i][1] - 0.12) { open = i === 0 ? gates.s > 0.5 : i === 1 ? gates.n > 0.5 : true; break; } }
    if (!open) return 'wall';
  }
  for (let i = 0; i < TREES.length; i++) { const t = TREES[i], dx = x - t[0], dz = z - t[1], rr = t[2] + 0.3; if (dx * dx + dz * dz < rr * rr) return 'tree'; }
  for (let i = 0; i < ROCKS.length; i++) { const t = ROCKS[i]; if (!t[2]) continue; const dx = x - t[0], dz = z - t[1], rr = t[2] + 0.28; if (dx * dx + dz * dz < rr * rr) return 'rock'; }
  cabinLocal(x, z, _l); if (Math.abs(_l[0]) < HOUSE.hw + 0.32 && _l[1] > HOUSE.back - 0.32 && _l[1] < HOUSE.front + 0.3) return 'cabin';
  return null;
}
export function floorH(x, z) {
  const g = groundH(x, z); cabinLocal(x, z, _l);
  if (Math.abs(_l[0]) < HOUSE.hw + 0.05 && _l[1] > 0 && _l[1] < HOUSE.porch + 1.1 && C && C.W.home) { const by = C.W.home.cabinY; if (_l[1] < HOUSE.porch) return Math.max(g, by + HOUSE.deck); if (Math.abs(_l[0] + 0.75) < 0.8) return Math.max(g, by + (_l[1] < HOUSE.porch + 0.55 ? 0.38 : 0.2)); }
  return g;
}
const SLIDE = [0.45, -0.45, 0.9, -0.9, 1.3, -1.3];      // blocked straight ahead: slip round it
function tryMove(nx, nz) {
  if (blocked(nx, nz)) return false;
  const dh = groundH(nx, nz) - groundH(player.x, player.z), d = Math.hypot(nx - player.x, nz - player.z);
  if (d > 1e-4 && Math.abs(dh) / d > 1.25 && Math.abs(dh) > 0.05) return false;      // the crag's sides, the drop beside its steps
  player.x = nx; player.z = nz; return true;
}
const surface = () => { const x = player.x, z = player.z, r = Math.hypot(x, z); if (r < POOL.r) return 'water'; cabinLocal(x, z, _l); if (Math.abs(_l[0]) < HOUSE.hw && _l[1] > 0 && _l[1] < HOUSE.porch) return 'wood'; if (r < POOL.r + 0.7 || (Math.abs(x - RAMP.x) < 1 && z < RAMP.z0 && z > RAMP.z1 - 4) || Math.hypot(x - MEET.x, z - MEET.z) < 2) return r < POOL.r + 0.7 || z < 0 ? 'stone' : 'water'; if (dyn.read(0, x, z) > 0.4) return 'dirt'; return r < G.uGreenR.value * 0.9 || dyn.read(1, x, z) > 0.5 ? 'grass' : 'leaf'; };
export function movePlayer(dt) {
  const S = C.S; let mx = 0, mz = 0;
  if (keys.KeyW || keys.ArrowUp) mz += 1; if (keys.KeyS || keys.ArrowDown) mz -= 1; if (keys.KeyA) mx -= 1; if (keys.KeyD) mx += 1;
  if (keys.ArrowLeft) player.yaw += dt * 1.6; if (keys.ArrowRight) player.yaw -= dt * 1.6;
  if (joy.id !== null) { mx += joy.x; mz -= joy.y; }
  const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
  // look eases after the finger
  const k = 1 - Math.exp(-dt / 0.035); const dy = look.yaw * k, dp = look.pitch * k; look.yaw -= dy; look.pitch -= dp; player.yaw += dy; player.pitch = clamp(player.pitch + dp, -1.35, 1.4);
  const sp = 2.7 * (Math.hypot(player.x, player.z) < POOL.r ? 0.55 : 1), fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
  const tx = (fx * mz + rx * mx) * sp, tz = (fz * mz + rz * mx) * sp, e = 1 - Math.exp(-dt / 0.07);
  player.vx += (tx - player.vx) * e; player.vz += (tz - player.vz) * e;
  const sx = player.vx * dt, sz = player.vz * dt;
  if (Math.abs(sx) + Math.abs(sz) > 1e-5) { const ox = player.x, oz = player.z; if (!tryMove(ox + sx, oz + sz)) { let ok = false; for (let i = 0; i < SLIDE.length && !ok; i++) { const c = Math.cos(SLIDE[i]), sn = Math.sin(SLIDE[i]); ok = tryMove(ox + (sx * c - sz * sn) * c, oz + (sx * sn + sz * c) * c); } if (!ok) { player.vx *= 0.5; player.vz *= 0.5; } } const moved = Math.hypot(player.x - ox, player.z - oz); player.speed = moved / Math.max(dt, 1e-4); player.stepAcc += moved; player.bob += moved; ST.walked += moved; }
  else player.speed = 0;
  if (player.stepAcc > 0.78) { player.stepAcc = 0; AU.step(surface()); if (OWNER) { if (dyn.read(0, player.x, player.z) < 0.5 && Math.hypot(player.x, player.z) > POOL.r + 1) dyn.splat(0, player.x, player.z, 0.6, 0.035, 1); } const t = trail[trail.length - 1]; if (!OWNER && trail.length < 40 && (!t || Math.hypot(t[0] - player.x, t[1] - player.z) > 4)) trail.push([Math.round(player.x * 10) / 10, Math.round(player.z * 10) / 10]); }
}
export function placeCamera(cam) {
  const y = floorH(player.x, player.z) + EYE + Math.sin(player.bob * 3.9) * 0.022 * clamp(player.speed, 0, 1);
  cam.pos.set(player.x, cam.y == null ? y : (cam.y += (y - cam.y) * 0.25), player.z);
  C.camera.position.copy(cam.pos); C.camera.rotation.set(player.pitch, player.yaw, 0);
}

// ---- input
const JOY_R = 48, JOY_DEAD = 0.14;
let joyEl, joyK;
const inJoyZone = (x, y) => C.portrait() ? x < innerWidth * 0.46 && y > innerHeight * 0.56 : x < innerWidth * 0.4 && y > innerHeight * 0.3;
function joyDown(e) {
  joyEl.style.transform = ''; const r = joyEl.getBoundingClientRect(), hx = r.left + r.width / 2, hy = r.top + r.height / 2, half = r.width / 2;
  const on = Math.hypot(e.clientX - hx, e.clientY - hy) < half * 0.55;
  joy.cx = on ? hx : clamp(e.clientX, half + 6, innerWidth - half - 6); joy.cy = on ? hy : clamp(e.clientY, half + 6, innerHeight - half - 6);
  joyEl.style.transform = `translate(${(joy.cx - hx).toFixed(1)}px,${(joy.cy - hy).toFixed(1)}px)`; joyEl.classList.add('act');
  joy.sx0 = e.clientX; joy.sy0 = e.clientY; joy.moved = false; joyMove(e);
}
function joyMove(e) {
  let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const m = Math.hypot(dx, dy);
  if (Math.hypot(e.clientX - joy.sx0, e.clientY - joy.sy0) > 9) joy.moved = true;
  if (m > JOY_R) { dx *= JOY_R / m; dy *= JOY_R / m; }
  const n = Math.min(1, m / JOY_R), out = n < JOY_DEAD ? 0 : Math.pow((n - JOY_DEAD) / (1 - JOY_DEAD), 1.25);
  joy.x = m > 0 ? dx / Math.min(m, JOY_R) * out : 0; joy.y = m > 0 ? dy / Math.min(m, JOY_R) * out : 0;
  joyK.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
}
export function dropPointers() { ptr.clear(); joy.id = null; joy.x = joy.y = 0; if (joyK) { joyK.style.transform = ''; joyEl.style.transform = ''; joyEl.classList.remove('act'); } for (const k in keys) keys[k] = false; }
export function initPlay(ctx) {
  C = ctx; joyEl = $('joy'); joyK = joyEl.firstElementChild; const canvas = C.canvas;
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys[e.code] = true; if (e.code === 'Space' || e.code === 'Enter') C.anyTap(); });
  addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  canvas.addEventListener('pointerdown', e => {
    AU.resume();
    if (C.S.mode !== 'play') return;
    if (UI.panelOpen) { closePanel(); return; }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), mode: 'look', drag: 0 };
    if (TOUCH && joy.id === null && inJoyZone(e.clientX, e.clientY)) { p.mode = 'joy'; joy.id = e.pointerId; joyDown(e); }
    else if (hitSlab(e.clientX, e.clientY)) p.mode = 'slab';
    ptr.set(e.pointerId, p);
  });
  canvas.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (p.mode === 'joy') joyMove(e);
    else if (p.mode === 'slab') { p.drag += Math.abs(dx) + Math.abs(dy) * 0.5; pushSlab((Math.abs(dx) + Math.abs(dy) * 0.5) / 170); }
    else if (e.pointerType === 'touch' || (TOUCH && e.pointerType !== 'mouse')) { const k = C.portrait() ? 0.0038 : 0.0034; look.yaw -= dx * k; look.pitch -= dy * k * 0.8; }
    else if (e.buttons) { const k = 0.0034; player.yaw -= dx * k; player.pitch = clamp(player.pitch - dy * k, -1.35, 1.4); }
  });
  const end = e => {
    const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId);
    const wasTap = Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 9 && performance.now() - p.t < 400;
    if (p.mode === 'joy') { const quick = !joy.moved && wasTap; joy.id = null; joy.x = joy.y = 0; joyK.style.transform = ''; joyEl.style.transform = ''; joyEl.classList.remove('act'); if (!quick) return; }
    if (p.mode === 'slab') { if (wasTap) pushSlab(0.3); else settleSlab(); return; }
    if (wasTap && e.type !== 'pointercancel') tap(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('lostpointercapture', end);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  const np = { passive: false };
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault(), np);
  document.addEventListener('touchmove', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }, np);
  document.addEventListener('dblclick', e => e.preventDefault(), np);
  document.addEventListener('selectstart', e => { if (e.target.tagName !== 'INPUT' && e.target.id !== 'p-text') e.preventDefault(); });
  document.addEventListener('contextmenu', e => { if (TOUCH && e.target.tagName !== 'INPUT' && e.target.tagName !== 'IMG') e.preventDefault(); });
  addEventListener('scroll', () => { if (!document.body.classList.contains('kb') && (scrollX || scrollY)) scrollTo(0, 0); });
  const vv = window.visualViewport;
  if (vv) { const onVV = () => { const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop); document.documentElement.style.setProperty('--kb', kb + 'px'); document.body.classList.toggle('kb', kb > 80); }; vv.addEventListener('resize', onVV); vv.addEventListener('scroll', onVV); }
}

// ---- touching things
const ray = { o: new THREE.Vector3(), d: new THREE.Vector3() }, tmp = new THREE.Vector3();
function setRay(cx, cy) { tmp.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1, 0.5).unproject(C.camera); ray.o.copy(C.camera.position); ray.d.copy(tmp).sub(ray.o).normalize(); }
function sphereHit(x, y, z, r) { tmp.set(x, y, z).sub(ray.o); const b = tmp.dot(ray.d); if (b < 0) return -1; const d2 = tmp.lengthSq() - b * b; return d2 < r * r ? b : -1; }
const near = (x, z, d) => Math.hypot(player.x - x, player.z - z) < d;
const slabPos = () => C.W.home.slab.position;
function hitSlab(cx, cy) { if (ST.released || R.released) return false; setRay(cx, cy); const p = slabPos(); const t = sphereHit(p.x, p.y + 0.1, p.z, 0.6); return t > 0 && t < 5; }
function pushSlab(amt) {
  const S = C.S;
  if (!OWNER || foundN() < 3) { if (S.slabJ < 0.05) { AU.grind(0.7); if (!OWNER && !S.slabSaid) { S.slabSaid = true; say(LINES.slabNo, 3); } } S.slabJ = 1; return; }
  S.slab = Math.min(1, S.slab + amt); if (Math.random() < 0.4) AU.grind(1);
  if (S.slab >= 0.62) C.climax();
}
function settleSlab() { const S = C.S; if (S.slab < 0.62 && S.mode === 'play') S.slabBack = true; }
export function discover(id, quiet) {
  if (ST.found[id]) return false;
  ST.found[id] = Date.now(); C.S.sinceFound = 0; C.S.lastFound = id; save();
  if (!quiet) { AU.found(); say(LINES[id], 6); }
  if (foundN() === 3 && OWNER && !ST.released) C.S.loose = 1;
  return true;
}
function touchWater(x, z) {
  const S = C.S, W = C.W; W.water.ring(x, z, S.t, 1); AU.plink(); S.pulse = 0.01;
  if (OWNER) { if (ST.touches.length < 12) { ST.touches.push([x, z]); G.uGreenR.value += 0.7; } save(); }
  if (discover('gold') && OWNER && !ST.rare) { ST.rare = true; save(); setTimeout(() => say(LINES.rare, 7.5), 7600 / UI.SPEED); }
  else if (OWNER && ST.visits > 1 && !ST.deep.gold && ST.found.gold) { ST.deep.gold = 1; save(); say(LINES.gold2, 6); }
}
function hide(slot) {
  if (OWNER) { if (!foundN()) return; openPanel({ title: ST.hidden[slot] ? '换一样东西' : '在这儿给朋友留点什么', chips: TEMPLATES, input: TEMPLATES[0][1], value: ST.hidden[slot] || '', max: 60, ok: '放下', onOk: v => { const t = clean(v, 60); if (t) ST.hidden[slot] = t; else delete ST.hidden[slot]; save(); C.W.home.paper[slot].visible = !!t; AU.paper(); if (t) say(LINES.left, 4.5); } }); return; }
  const text = R.hidden[slot]; if (!text) return;
  AU.paper(); ST.opened[slot] = 1; save();
  openPanel({ title: `${HER}留在这儿的`, text, input: '回一句，带回给' + HER, max: 40, ok: '回话', no: '放回去', onOk: v => leave(clean(v, 40), slot) });
}
export function leave(m, slot = '') {
  const id = (ST.mine && ST.mine.id) || Math.random().toString(36).slice(2, 10); ST.mine = { id, m, tr: trail.slice() }; save();
  showLink('带回给' + HER, returnLink({ id, m, slot, tr: trail }), `把这条链接发给${HER}。${HER}再来的时候，潭沿上会多一只杯子，你走过的地方会先绿。`);
}
function tap(cx, cy) {
  const S = C.S, W = C.W, H = W.home; setRay(cx, cy);
  // the water first: it is what the falling petal points at
  if (ray.d.y < -0.02) { const t = (POOL.y - ray.o.y) / ray.d.y, x = ray.o.x + ray.d.x * t, z = ray.o.z + ray.d.z * t; if (t > 0 && t < 9 && Math.hypot(x, z) < POOL.r + 0.1) { touchWater(x, z); return; } }
  let t = sphereHit(H.birdAt[0], H.birdAt[1], H.birdAt[2], 1.0); if (t > 0 && t < 12) { AU.bird(); AU.flutter(); for (const b of H.birds) b.hop = 0.2 + Math.random() * 0.5; discover('birds'); return; }
  const gs = H.gateS.position; t = sphereHit(gs.x + 0.9 * Math.cos(H.gateSYaw), gs.y + 0.6, gs.z - 0.9 * Math.sin(H.gateSYaw), 1.2);
  if (t > 0 && t < 6 && gates.sT < 0.5) { AU.knock(); setTimeout(() => { gates.sT = 1; AU.latch(); }, 700 / UI.SPEED); return; }
  const gn = H.gateN.position; t = sphereHit(gn.x, gn.y + 0.7, gn.z, 1.1);
  if (t > 0 && t < 5) { if (OWNER) { if (gates.nT < 0.5) { gates.nT = 1; AU.latch(); } } else { AU.knock(); say(LINES.gateN, 4); } return; }
  t = sphereHit(H.hollow[0], H.hollow[1], H.hollow[2], 0.8); if (t > 0 && t < 5) { hide('hollow'); return; }
  t = sphereHit(H.bottle.position.x, H.bottle.position.y, H.bottle.position.z, 0.6); if (t > 0 && t < 5) { hide('bottle'); return; }
  if (OWNER) {
    t = sphereHit(H.cairnTop[0], H.cairnTop[1] - 0.5, H.cairnTop[2], 0.9); if (t > 0 && t < 4.5 && ST.found.cairn && ST.cairn < 12) { ST.cairn++; H.addStone(); save(); AU.stone(); if (!ST.deep.cairn) { ST.deep.cairn = 1; say(LINES.cairn2, 4); } return; }
    t = sphereHit(H.handAt[0], H.handAt[1], H.handAt[2], 0.7); if (t > 0 && t < 3.5 && ST.found.wall && !ST.hand) { ST.hand = true; H.hand2.visible = true; save(); AU.step('stone'); say(LINES.wall2, 5); return; }
  }
}

// ---- the world's side of it
export function worldStep(dt) {
  const S = C.S, W = C.W, H = W.home; if (!H) return;
  // gates and door swing; the freed slab slides
  gates.s += (gates.sT - gates.s) * Math.min(1, dt * 2.2); gates.n += (gates.nT - gates.n) * Math.min(1, dt * 2.2);
  H.gateS.rotation.y = H.gateSYaw + gates.s * 1.25; H.gateN.rotation.y = H.gateNYaw - gates.n * 1.35; H.door.rotation.y = H.doorYaw - gates.door * 1.15;
  if (S.slabBack) { S.slab = Math.max(0, S.slab - dt * 1.5); if (S.slab <= 0) S.slabBack = false; }
  S.slabJ = Math.max(0, (S.slabJ || 0) - dt * 5);
  const a = H.gapA, off = (ST.released || R.released ? 1 : S.slab) * 0.95, hx = H.slabHome[0], hz = H.slabHome[2];
  H.slab.position.set(hx - Math.sin(a) * off + Math.cos(a) * off * 0.25, H.slabHome[1] - off * 0.02 + Math.sin(S.slabJ * 20) * 0.006 * S.slabJ, hz + Math.cos(a) * off + Math.sin(a) * off * 0.25);
  H.slab.rotation.set(0, H.slabHome[3] + off * 0.5, (S.loose ? 0.05 : 0) + off * 0.3);
  // water held back shows itself once three things are found: it laps over, again and again
  if (S.loose && !ST.released && S.mode === 'play') { S.lap = (S.lap || 0) - dt; if (S.lap <= 0) { S.lap = 2.6; W.water.ring(hx * 0.86, hz * 0.86, S.t, 0.7); if (near(0, 0, 9)) AU.bubble(); } }
  // birds: settle after a shuffle; now and then one looks round
  for (const b of H.birds) { if (b.hop > 0) { b.hop -= dt; b.g.position.y = b.y + Math.abs(Math.sin(b.hop * 14)) * 0.03; b.g.rotation.y = b.yaw + Math.sin(b.hop * 9) * 0.4; } else { b.g.position.y = b.y; b.g.rotation.y = b.yaw + Math.sin(S.t * 0.4 + b.seed * 30) * 0.25 * ss(0.6, 1, Math.sin(S.t * 0.23 + b.seed * 50)); } }
  H.bottle.rotation.y += dt * 0.3; H.bottle.position.y = H.bottleY + Math.sin(S.t * 1.1) * 0.012;
  if (S.pulse > 0) { S.pulse += dt * 7; if (S.pulse > 40) S.pulse = 0; } G.uPulse.value = S.pulse;
  if (S.mode !== 'play') return;
  // standing at the rim: the steam parts, the water stills, the round of sky sits whole in it
  const r = Math.hypot(player.x, player.z), atRim = r < POOL.r + 2.2 && player.speed < 0.3;
  S.calm += ((atRim ? 1 : 0) - S.calm) * Math.min(1, dt * 0.8); W.water.U.uCalm.value = S.calm; W.steam.U.uPart.value = S.calm;
  AU.set('spring', 0.05 + 0.22 * (1 - ss(3, 26, r)), 0.6);
  if (Math.random() < dt * 0.9 * (1 - ss(2, 12, r))) AU.bubble();
  // finding, by being there
  if (!ST.found.blossom && near(BLOSSOM.x, BLOSSOM.z, 3.0)) discover('blossom');
  if (!ST.found.path && polyDist(PATH, player.x, player.z) < 1.3 && Math.hypot(player.x - PATH[0][0], player.z - PATH[0][1]) > 11) discover('path');
  if (!ST.found.birds && near(H.birdAt[0], H.birdAt[2], 2.6) && player.pitch > 0.2) discover('birds');
  if (!ST.found.cairn && near(CAIRN.x, CAIRN.z, 3)) discover('cairn');
  if (!ST.found.meet && near(MEET.x - 1, MEET.z - 1, 3.2)) discover('meet');
  if (!ST.found.old && near(OLDTREE.x, OLDTREE.z, 4.6)) discover('old');
  if (!ST.found.wall && near(OLDWALL.x, OLDWALL.z, 2.4)) discover('wall');
  if (OWNER && !S.seatSaid && near(CRAG.x, CRAG.z, 1.6)) { S.seatSaid = true; say(LINES.seat, 4.5); if (!ST.noon) { ST.noon = true; save(); say(LINES.noon, 7); } }
  if (OWNER && gates.nT < 0.5 && near(RAMP.x, RAMP.z0 + 1.4, 1.5)) { gates.nT = 1; AU.latch(); }
  if (OWNER && ST.visits > 1 && ST.found.blossom && !ST.deep.blossom && near(BLOSSOM.x, BLOSSOM.z, 2.6)) { ST.deep.blossom = 1; save(); say(LINES.blossom2, 6); }
  // sounds that say where things are
  S.birdT = (S.birdT || 3) - dt; if (S.birdT <= 0) { S.birdT = 4 + Math.random() * 9; AU.bird(clamp(1.3 - Math.hypot(player.x - H.birdAt[0], player.z - H.birdAt[2]) / 40, 0.15, 1)); }
  AU.set('creek', (C.S.sound === 1 ? 0.07 : 0) + 0.4 * (1 - ss(3, 24, Math.hypot(player.x - MEET.x, player.z - MEET.z))), 0.6);
  // nothing new for a minute: a gust leans the steam and sends petals toward the nearest thing not yet found
  S.sinceFound += dt;
  if (S.sinceFound > 60 && foundN() < CORE.length) { S.sinceFound = 22; const T = { blossom: BLOSSOM, path: { x: PATH[3][0], z: PATH[3][1] }, birds: BLOSSOM, cairn: CAIRN, meet: MEET, old: OLDTREE, wall: OLDWALL, gold: POOL }; let best = null, bd = 1e9; for (const id of CORE) { if (ST.found[id]) continue; const d = Math.hypot(T[id].x - player.x, T[id].z - player.z); if (d < bd) { bd = d; best = T[id]; } } if (best) { const dx = best.x - BLOSSOM.x, dz = best.z - BLOSSOM.z, l = Math.hypot(dx, dz) || 1; S.gust = 1; S.gx = dx / l; S.gz = dz / l; } }
  if (S.gust > 0) { S.gust = Math.max(0, S.gust - dt * 0.14); }
  const gk = ss(0, 0.25, S.gust) * ss(1, 0.7, S.gust);
  G.uWind.value = 1 + gk * 2.6; W.specks.U.uGust.value.set(lerp(1, S.gx * 2.2, gk), 0, lerp(0.3, S.gz * 2.2, gk));
}
