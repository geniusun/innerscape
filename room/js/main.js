import * as THREE from 'three';
import { BAKERS } from './tex.js';
import { FX, U } from './fx.js';
import { buildRoom, applyVariant, applyAccent, setThing, setTexts, setCups, setTree, DISC, WIN0, ACCENTS } from './room.js';
import * as D from './data.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search), V3 = THREE.Vector3;
const TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window, NOR = qs.has('norender'), TEST = qs.has('t');
const show = (el, on = true) => el.classList.toggle('hid', !on), tick = () => new Promise(r => setTimeout(r, 0));
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cal = D.calendar(), snd = new Sound();
let st, owner = false, firstTime = false, R, fx, renderer, mode = 'boot', now = 0, lastFound = 0, toastMsg = '';
const canvas = $('c'), cam = new THREE.PerspectiveCamera(60, 1, 0.08, 80), scene = new THREE.Scene();

// ---------- who is at the door ------------------------------------------------
async function identify() {
  const k = qs.get('k'); let def = qs.get('w') ? D.dec(qs.get('w')) : null;
  if (qs.has('new')) { let id = localStorage.getItem('innerscape.room.mine'); if (!id) { id = 'n' + Math.random().toString(36).slice(2, 9); try { localStorage.setItem('innerscape.room.mine', id); } catch (e) { } } def = { i: id }; }
  const id = clean((def && def.i) || 'h'), saved = D.load(id);
  if (qs.has('new') || (saved && saved.owner) || (k && id === 'h' && await D.sha(k) === D.OWNER_HASH)) owner = true;
  if (k) { qs.delete('k'); try { history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '')); } catch (e) { } }
  if (owner) { st = saved || Object.assign({}, D.HER, { i: id, owner: true }); firstTime = !st.done; }
  else { const f = D.load(id + '.f') || {}; st = Object.assign({}, D.HER, def || {}, { owner: false, found: f.found, days: f.days, mine: f.mine }); if (!def) st.i = 'h'; }
  st.c = (st.c || []).map(x => D.clean(x, 24)); st.n = D.clean(st.n, 12); st.a = clamp(st.a | 0, 0, 3); st.b = clamp(st.b | 0, 0, 5); st.d = clamp(st.d | 0, 0, 5); st.e = clamp(st.e | 0, 0, 4);
  st.found = st.found || {}; st.days = st.days || []; st.f = st.f || []; st.t = st.t | 0; if (st.l === undefined) st.l = 31;
  if (!st.days.includes(cal.day)) { st.prev = st.last; st.last = cal.str; st.days.push(cal.day); }
  if (qs.get('days')) st.days = Array.from({ length: +qs.get('days') }, (_, i) => i);
  if (owner && qs.get('m')) { const m = D.dec(qs.get('m')); if (m && m.n && !st.f.some(x => x.n === m.n && x.t === m.t)) { st.f.push({ n: D.clean(m.n, 10), l: D.clean(m.l, 30), t: m.t | 0 }); toastMsg = `${D.clean(m.n, 10)} 在桌上留了一只杯子`; } }
  persist();
}
function clean(s) { return String(s).replace(/[^a-z0-9.]/gi, '').slice(0, 16) || 'h'; }
function persist() { if (owner) D.save(st); else D.save({ i: st.i + '.f', found: st.found, days: st.days, mine: st.mine }); }
const you = s => s.replace(/\{你\}/g, owner ? '你' : '她');
const growth = () => owner ? st.days.length : Math.max(1, st.g | 0);
const birthday = () => owner && st.i === 'h' && cal.md === (D.HER_DAY ^ 0x9a5);
const nFound = () => D.SPOT_IDS.filter(k => st.found[k]).length;
const availLv = () => 1 + (st.days.length >= 2 ? 1 : 0) + (owner && st.days.length >= 4 ? 1 : 0);

// ---------- light: four looks around the clock; the shaft is dead-centre only at her hour -------------
const LOOKS = [
  { h: 6, s: [1, 0.60, 0.46], i: 6.5, sky: [4.4, 4.6, 5.6], he: [0.32, 0.40, 0.58], hi: 0.55, lamp: 0.75, vol: 0.75, fog: 0.022, exp: 1.2, tint: [0.9, 0.98, 1.12] },
  { h: 12, s: [1, 0.95, 0.86], i: 10, sky: [9, 9.5, 10], he: [0.46, 0.52, 0.62], hi: 0.5, lamp: 0.3, vol: 0.5, fog: 0.010, exp: 0.95, tint: [0.94, 1, 1.08] },
  { h: 16, s: [1, 0.64, 0.30], i: 10, sky: [6, 6.6, 8.5], he: [0.24, 0.34, 0.56], hi: 0.55, lamp: 0.7, vol: 0.6, fog: 0.012, exp: 1.05, tint: [0.88, 0.98, 1.14] },
  { h: 18.5, s: [1, 0.36, 0.13], i: 7.5, sky: [3.2, 2.6, 3.6], he: [0.18, 0.24, 0.50], hi: 0.5, lamp: 1.0, vol: 0.7, fog: 0.016, exp: 1.2, tint: [0.86, 0.95, 1.18] },
  { h: 23, s: [0.50, 0.64, 1], i: 2.6, sky: [0.5, 0.7, 1.3], he: [0.08, 0.12, 0.24], hi: 0.36, lamp: 1.2, vol: 0.8, fog: 0.012, exp: 1.5, tint: [0.85, 0.97, 1.2] },
];
const LK = {}, D0 = DISC.clone().sub(WIN0).add(new V3(0, -2.6, 0)).normalize(), sunDir = new V3(), YAX = new V3(0, 1, 0), tmpC = new THREE.Color();
let hourNow = 16, hourTo = 16, open = [1, 0, 0, 0, 0, 0, 0], openTo = [1, 0, 0, 0, 0, 0, 0], envDirty = 0, fade = 0, fadeTo = 1;
function lookAt(h) {
  let k = 4; for (let i = 0; i < 5; i++) if (h >= LOOKS[i].h) k = i; if (h < LOOKS[0].h) k = 4;
  const a = LOOKS[k], b = LOOKS[(k + 1) % 5], span = ((b.h - a.h) + 24) % 24, t = ease((((h - a.h) + 24) % 24) / span);
  for (const key in a) LK[key] = Array.isArray(a[key]) ? a[key].map((v, i) => lerp(v, b[key][i], t)) : lerp(a[key], b[key], t); return LK;
}
function applyLight() {
  const L = lookAt(hourNow), dh = ((hourNow - D.HOURS[st.e] + 36) % 24) - 12, rainy = st.e === 3 ? 1.25 : 1;
  sunDir.copy(D0).applyAxisAngle(YAX, clamp(dh * 0.06, -0.35, 0.35)); U.uSunDir.value.copy(sunDir);
  R.sun.color.setRGB(...L.s); R.sun.intensity = L.i; R.sun.target.position.set(0, 4, 0); R.sun.position.copy(R.sun.target.position).addScaledVector(sunDir, -32);
  U.uSunCol.value.setRGB(L.s[0] * L.i, L.s[1] * L.i, L.s[2] * L.i); R.mat.sky.color.setRGB(...L.sky);
  R.hemi.color.setRGB(...L.he); R.hemi.groundColor.setRGB(L.he[0] * 0.35 + 0.05, L.he[1] * 0.3 + 0.04, L.he[2] * 0.25 + 0.03); R.hemi.intensity = L.hi * 1.8 * (1 - 0.4 * ((open[1] + open[3] + open[5]) / 3));
  const others = (open[1] + open[2] + open[3] + open[4] + open[5] + open[6]) / 6, wc = R.variant.wc;
  R.bounce.color.setRGB(L.s[0] * (0.5 + wc[0] * 0.5), L.s[1] * (0.5 + wc[1] * 0.5), L.s[2] * (0.5 + wc[2] * 0.5)); R.bounce.intensity = L.i * 0.55 * open[0]; R.bounce2.color.copy(R.bounce.color); R.bounce2.intensity = L.i * 1.0 * others;
  R.lamps.forEach((l, i) => { const on = (st.l >> i) & 1; l.pl.intensity = on ? 5.5 * L.lamp : 0; l.bulb.material.color.setRGB(on ? 9 * L.lamp + 1 : 0.05, on ? 5 * L.lamp + 0.6 : 0.05, on ? 2 * L.lamp + 0.2 : 0.05); l.gl.material.opacity = on ? 0.5 * L.lamp : 0; });
  R.readLamp.pl.intensity = 4 * L.lamp; R.readLamp.bulb.material.color.setRGB(8 * L.lamp + 1, 4.4 * L.lamp + 0.6, 1.8 * L.lamp + 0.2);
  const u = fx.uni; u.uVolK.value = L.vol * 0.115 * rainy; u.uFog.value = L.fog * 0.35 * rainy; u.uFogCol.value.setRGB(L.he[0] * 0.5, L.he[1] * 0.5, L.he[2] * 0.5); u.uExp.value = L.exp * (1 - others * 0.22); R.dust.material.uniforms.uDustN.value = 1 - others * 0.6; u.uTint.value.setRGB(...L.tint);
  fx.floorU.uReflK.value = R.reflBase * 1.3; scene.environmentIntensity = R.envK;
  if (R.praiseMesh) R.praiseMesh.material.color.setRGB(L.s[0] * L.i * 0.42, L.s[1] * L.i * 0.42, L.s[2] * L.i * 0.42);
  R.tick.material.color.setRGB(L.s[0] * 3 + 1, L.s[1] * 3 + 0.8, L.s[2] * 3 + 0.4);
  for (let i = 0; i < 7; i++) { R.shutters[i].rotation.y = -Math.PI / 2 * open[i]; U.uOpen.value[i] = open[i]; }
  fx.shadowDirty = true;
}
function applyAll(what) {
  if (!what || what.a) { applyVariant(R, fx, st.a); R.colliders.length = R.baseCol; if (R.variant.books) R.colliders.push([-4.5, -4.05, -8.5, 1.0]); snd.setPlace(st.a, st.e === 3); }
  if (!what || what.e) { applyAccent(R, st.e); document.documentElement.style.setProperty('--acc', '#' + tmpC.setRGB(...ACCENTS[st.e].map(v => Math.min(1, Math.pow(v, 0.45) * 1.05))).getHexString()); U.uSnow.value = cal.season === 3 ? 0.8 : 0; }
  if (!what || what.b || what.e) setThing(R, st.b, st.t, st.bl);
  if (!what || what.c || what.d || what.a) setTexts(R, { wins: st.c, name: st.n, praise: st.dOff ? '' : D.PRAISE[st.d], firstDay: st.fd ? '初次开门 ' + st.fd : '', home: st.home ? '自 ' + st.home : '', note: st.note, owner, dark: st.a === 2 });
  if (!what) { setCups(R, st.f.length); setTree(R, growth(), cal.season, birthday()); R.tick.position.set(2.05, 0.004, -7.7 + cal.termIdx * 0.6); }
  applyLight(); envDirty = 2;
}

// ---------- camera -------------------------------------------------------------
const P = { x: 0, z: 9.9, yaw: 0, pitch: 0.1, ty: 0, tp: 0.1, bob: 0, dist: 0 }, cine = { p: new V3(), l: new V3(), fov: 60, p0: new V3(), l0: new V3(), fov0: 60, p1: new V3(), l1: new V3(), fov1: 60, t: 1, dur: 1 };
const portrait = () => innerHeight > innerWidth * 1.05;
const SHOTS = {
  poster: () => portrait() ? [0, 1.5, 9.9, 0, 4.7, -11, 67] : [0, 1.45, 9.9, 0, 4.3, -11, 52],
  far: () => portrait() ? [0, 1.5, 10.6, 0, 4.7, -11, 67] : [0, 1.45, 10.6, 0, 4.3, -11, 52],
  b: () => { const p = R.thing.position; return [p.x + 0.12, 1.17, p.z + 1.3, p.x, 0.86, p.z - 0.5, portrait() ? 40 : 28]; },
  c: () => portrait() ? [1.25, 1.5, 2.3, 4.5, 1.4, 1.72, 56] : [2.0, 1.5, 2.0, 4.5, 1.5, 1.72, 44],
  d: () => portrait() ? [-1.5, 2.3, -0.5, -2.9, 0, -3.3, 62] : [-1.5, 1.9, -0.6, -2.9, 0, -3.4, 44],
  climax: () => portrait() ? [1.7, 1.0, 9.5, -0.4, 4.6, -10, 70] : [1.7, 1.0, 9.5, -0.3, 3.4, -10, 48],
  sit: () => [0, 1.2, -9.0, 0, 1.75, 6, portrait() ? 74 : 52],
};
function camTo(name, dur) { const s = SHOTS[name](); cine.p0.copy(cine.p); cine.l0.copy(cine.l); cine.fov0 = cine.fov; cine.p1.set(s[0], s[1], s[2]); cine.l1.set(s[3], s[4], s[5]); cine.fov1 = s[6]; cine.t = dur ? 0 : 1; cine.dur = dur || 1; if (!dur) { cine.p.copy(cine.p1); cine.l.copy(cine.l1); cine.fov = cine.fov1; } cine.name = name; }
const walkFov = () => portrait() ? 74 : 56;
function toWalk() { const d = cine.l.clone().sub(cine.p).normalize(); P.x = cine.p.x; P.z = cine.p.z; P.yaw = P.ty = Math.atan2(-d.x, -d.z); P.pitch = P.tp = Math.asin(d.y); }
function updateCam(dt) {
  if (mode === 'walk') {
    cam.fov = lerp(cam.fov, walkFov(), 1 - Math.exp(-dt * 3)); cam.position.set(P.x, lerp(cam.position.y, 1.6 + Math.sin(P.bob) * 0.022, 1 - Math.exp(-dt * 6)), P.z); cam.rotation.set(P.pitch, P.yaw, 0, 'YXZ');
    fx.uni.uAper.value = lerp(fx.uni.uAper.value, 0, 1 - Math.exp(-dt * 4));
  } else {
    if (cine.t < 1) { cine.t = Math.min(1, cine.t + dt / cine.dur); const e = ease(cine.t); cine.p.lerpVectors(cine.p0, cine.p1, e); cine.l.lerpVectors(cine.l0, cine.l1, e); cine.fov = lerp(cine.fov0, cine.fov1, e); }
    cam.fov = cine.fov; cam.position.copy(cine.p); cam.position.x += Math.sin(now * 0.23) * 0.012; cam.position.y += Math.sin(now * 0.31) * 0.008; cam.lookAt(cine.l);
    if (mode === 'sit') { cam.rotation.set(clamp(P.pitch, -0.6, 0.9), Math.PI + P.yaw, 0, 'YXZ'); }
    const foc = cine.name === 'b' ? 1.35 : cine.name === 'c' ? 3.3 : cine.name === 'd' ? 3.8 : 17; fx.uni.uFocus.value = lerp(fx.uni.uFocus.value, foc, 1 - Math.exp(-dt * 3)); fx.uni.uAper.value = lerp(fx.uni.uAper.value, mode === 'sit' ? 0 : (foc < 5 ? 0.9 : 3.2) * (portrait() ? 1 : 0.45), 1 - Math.exp(-dt * 3));
  }
  cam.updateProjectionMatrix();
}

// ---------- walking --------------------------------------------------------------
const joy = { id: -1, x: 0, y: 0, ox: 0, oy: 0, vx: 0, vy: 0 }, look = { id: -1, x: 0, y: 0, moved: 0 }, keys = {}; let auto = null;
function blocked(x, z) { if (Math.abs(x) < 0.78 && z > 10 && z < 12.9) return false; if (x < -4.12 || x > 4.12 || z < -10.55 || z > 10.7) return true; for (const c of R.colliders) if (x > c[0] - 0.3 && x < c[1] + 0.3 && z > c[2] - 0.3 && z < c[3] + 0.3) return true; return false; }
function walk(dt) {
  let ix = joy.x, iy = joy.y; if (keys.KeyW || keys.ArrowUp) iy -= 1; if (keys.KeyS || keys.ArrowDown) iy += 1; if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  let wx = 0, wz = 0; const m = Math.hypot(ix, iy);
  if (m > 0.01) { auto = null; const k = Math.min(1, m) / m, c = Math.cos(P.yaw), s = Math.sin(P.yaw); wx = (ix * c + iy * s) * k; wz = (-ix * s + iy * c) * k; }
  else if (auto) { const dx = auto.x - P.x, dz = auto.z - P.z, d = Math.hypot(dx, dz); auto.t += dt; if (d < auto.r || auto.t > 9 || auto.stuck > 0.6) auto = null; else { wx = dx / d; wz = dz / d; } }
  const a = 1 - Math.exp(-dt / 0.07); joy.vx += (wx - joy.vx) * a; joy.vy += (wz - joy.vy) * a;
  const sp = 2.7 * dt, nx = P.x + joy.vx * sp, nz = P.z + joy.vy * sp, ox = P.x, oz = P.z;
  if (!blocked(nx, P.z)) P.x = nx; if (!blocked(P.x, nz)) P.z = nz;
  const moved = Math.hypot(P.x - ox, P.z - oz); if (auto) auto.stuck = moved < sp * 0.2 ? auto.stuck + dt : 0;
  P.dist += moved; P.bob += moved * 4.2; if (P.dist > 0.78) { P.dist = 0; snd.step(Math.abs(P.x) < 1.9 && P.z < -2.4 && P.z > -8.8); }
  const la = 1 - Math.exp(-dt / 0.035); P.yaw += (P.ty - P.yaw) * la; P.pitch += (P.tp - P.pitch) * la;
}
function bindInput() {
  const stick = $('stick'), knob = $('knob');
  const setStick = (x, y) => { stick.style.left = (x - 66) + 'px'; stick.style.top = (y - 66) + 'px'; stick.style.bottom = 'auto'; };
  canvas.addEventListener('pointerdown', e => {
    snd.resume(); if (mode !== 'walk' && mode !== 'sit') return; canvas.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'mouse' && joy.id < 0 && e.clientX < innerWidth * 0.5 && e.clientY > innerHeight * 0.42) { joy.id = e.pointerId; joy.ox = clamp(e.clientX, 100, innerWidth * 0.5); joy.oy = clamp(e.clientY, 80, innerHeight - 76); setStick(joy.ox, joy.oy); stick.style.opacity = 0.9; }
    else if (look.id < 0) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; look.moved = 0; }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId === joy.id) { let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const d = Math.hypot(dx, dy), mx = 58; if (d > mx) { dx *= mx / d; dy *= mx / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; let n = Math.min(1, d / mx); n = n < 0.14 ? 0 : Math.pow((n - 0.14) / 0.86, 1.25); const k = d > 0 ? n / Math.min(d, mx) : 0; joy.x = dx * k; joy.y = dy * k; if (n > 0 && mode === 'sit') stand(); }
    else if (e.pointerId === look.id) { const dx = e.clientX - look.x, dy = e.clientY - look.y, s = portrait() ? 0.0038 : 0.0034; look.x = e.clientX; look.y = e.clientY; look.moved += Math.abs(dx) + Math.abs(dy); P.ty -= dx * s; P.tp = clamp(P.tp - dy * s * 0.8, -1.05, 1.3); if (mode === 'sit') { P.yaw = P.ty = clamp(P.ty, -1.4, 1.4); P.pitch = P.tp; } }
  });
  const up = e => { if (e.pointerId === joy.id) { joy.id = -1; joy.x = joy.y = 0; knob.style.transform = ''; stick.style.opacity = ''; } if (e.pointerId === look.id) { look.id = -1; if (look.moved < 8) hideSay(); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys[e.code] = 1; if (mode === 'sit') stand(); }); addEventListener('keyup', e => { keys[e.code] = 0; });
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', e => { if (!e.target.closest('#sheetBody')) e.preventDefault(); }, { passive: false });
  document.addEventListener('visibilitychange', () => { if (document.hidden) snd.suspend(); else snd.resume(); }); document.addEventListener('touchend', () => snd.resume(), { passive: true });
  let rz = 0; const onRz = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(resize); }; addEventListener('resize', onRz); addEventListener('orientationchange', () => { onRz(); setTimeout(resize, 380); });
}

// ---------- discoveries -----------------------------------------------------------
const spots = []; let sayTimer = 0, actFn = null;
function buildSpots() {
  const def = { seat: [0, 1.5, -9.3], thing: null, wins: [4.42, 1.5, 1.75], praise: [-2.9, 0.06, -3.4], line: null, tree: [-2.7, 1.7, 1.0], table: [0, 0.95, -3.4], book: [4.05, 3.82, -2.2], door: [0, 3.72, 10.9], disc: [0, 3.6, -10.5] };
  for (const id in def) { const el = document.createElement('div'); el.className = 'spot'; $('spots').appendChild(el); const s = { id, el, pos: new V3(...(def[id] || [0, 0, 0])), d: 99 }; el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); tapSpot(s); }); spots.push(s); }
}
const v4 = new V3();
function updateSpots() {
  const on = mode === 'walk', W = innerWidth, H = innerHeight, lv = availLv();
  for (const s of spots) {
    if (s.id === 'thing') s.pos.copy(R.thing.position).y += 0.16; if (s.id === 'line') s.pos.set(2.05, 0.06, R.tick.position.z);
    v4.copy(s.pos).project(cam); s.d = Math.hypot(s.pos.x - P.x, s.pos.z - P.z); const vis = on && v4.z < 1 && Math.abs(v4.x) < 0.98 && Math.abs(v4.y) < 0.96 && (s.id !== 'disc' || true);
    if (!vis) { if (s.vis) { s.el.style.display = 'none'; s.vis = false; } continue; }
    if (!s.vis) { s.el.style.display = 'block'; s.vis = true; }
    const sc = clamp(5 / (s.d + 1.5), 0.42, 1.25); s.el.style.transform = `translate(${(v4.x * 0.5 + 0.5) * W}px,${(-v4.y * 0.5 + 0.5) * H}px) scale(${sc.toFixed(2)})`;
    const seen = s.id === 'disc' ? nFound() < 3 && !st.climax : (st.found[s.id] || 0) >= lv; if (seen !== s.seen) { s.seen = seen; s.el.classList.toggle('seen', seen); }
  }
  if (on && now - lastFound > 38) { lastFound = now - 22; let best = null; for (const s of spots) if (!s.seen && s.id !== 'disc' && (!best || s.d < best.d)) best = s; if (!best && (nFound() >= 3)) best = spots.find(s => s.id === 'disc'); if (best) { best.el.classList.add('nudge'); snd.ping(7); setTimeout(() => best.el.classList.remove('nudge'), 5200); } }
}
function say(t, act, fn) { $('sayt').textContent = t; const a = $('act'); a.style.display = act ? '' : 'none'; a.textContent = act || ''; actFn = fn || null; show($('say'), true); clearTimeout(sayTimer); sayTimer = setTimeout(hideSay, act ? 11000 : 7000); }
function hideSay() { show($('say'), false); actFn = null; }
function tapSpot(s) {
  snd.start(st.a); if (mode !== 'walk') return; const reach = s.id === 'book' || s.id === 'door' || s.id === 'disc' ? 5.5 : 4.2;
  if (s.d > reach) { auto = { x: s.pos.x, z: s.pos.z, r: reach - 1.2, t: 0, stuck: 0 }; const dx = s.pos.x - P.x, dz = s.pos.z - P.z; P.ty = P.yaw + Math.atan2(Math.sin(Math.atan2(-dx, -dz) - P.yaw), Math.cos(Math.atan2(-dx, -dz) - P.yaw)); return; }
  auto = null; const id = s.id;
  if (id === 'disc') { if (nFound() >= 3 || st.climax) return climax(); snd.dull(); return say(D.SPOTS.disc[0]); }
  const max = availLv(), had = st.found[id] || 0, lv = Math.min(max, had + 1); let t = D.SPOTS[id][lv - 1];
  if (id === 'door' && lv === 3 && !st.home) t = D.SPOTS.door[1]; if (id === 'wins' && !st.c.length) t = owner ? '这面墙留给你自己刻。' : '这面墙是留给她自己刻的，现在还空着。';
  t = you(t).replace('{term}', cal.term); if (id === 'line' && cal.termDay) t += `今天正好是${cal.term}。`; if (id === 'tree') t += ` 现在是第 ${growth()} 天。`; if (id === 'table') t += st.f.length ? ` 现在有 ${st.f.length} 只。` : ' 现在一只还没有。';
  if (id === 'book' && lv === 3) t += st.prev ? `（${st.prev}）` : ''; if (id === 'seat' && !owner && lv === 1) t += '别人坐不上去。';
  if (lv > had) { st.found[id] = lv; lastFound = now; snd.ping(D.SPOT_IDS.indexOf(id)); persist(); if (nFound() === 3 && had === 0) setTimeout(() => { snd.bell(61.7, 0.12, 6, 0.1); const d = spots.find(x => x.id === 'disc'); d.el.classList.add('nudge'); setTimeout(() => d.el.classList.remove('nudge'), 6000); }, 2400); } else snd.ping(D.SPOT_IDS.indexOf(id));
  let act = null, fn = null;
  if (owner) { if (id === 'seat') { act = '坐下'; fn = sit; } if (id === 'thing') { act = '换个地方放'; fn = () => { st.t = (st.t + 1) % 4; setThing(R, st.b, st.t, st.bl); fx.shadowDirty = true; persist(); hideSay(); }; } if (id === 'wins') { act = '再刻一句'; fn = carve; } if (id === 'table') { act = '谁来过 · 留字条'; fn = guests; } }
  else { if (id === 'table') { act = st.mine ? '你的杯子在桌上' : '留一只杯子'; fn = st.mine ? null : leaveMark; } }
  if (id === 'table' && !owner && st.note) t = `桌上压着一张字条：「${st.note}」`;
  say(t, act, fn);
}
function sit() { hideSay(); mode = 'sit'; cine.p.copy(cam.position); cine.l.set(P.x - Math.sin(P.yaw), 1.5, P.z - Math.cos(P.yaw)); cine.fov = cam.fov; camTo('sit', 1.6); P.yaw = P.ty = 0; P.pitch = P.tp = 0.05; show($('stick'), true); say('从这儿看出去，整间屋子都朝着你。推一下摇杆就站起来。'); }
function stand() { if (mode !== 'sit') return; mode = 'walk'; P.x = 0.95; P.z = -9.2; P.yaw = P.ty = Math.PI + P.yaw; hideSay(); }

// ---------- sheets (share, carve, guests, mark) ------------------------------------
function sheet(html) { $('sheetBody').innerHTML = html; show($('sheet'), true); joy.x = joy.y = 0; return $('sheetBody'); }
function closeSheet() { show($('sheet'), false); }
$('sheet').addEventListener('click', e => { if (e.target.id === 'sheet' || e.target.dataset.x) closeSheet(); });
function toast(t, ms = 3200) { $('toast').textContent = t; show($('toast'), true); setTimeout(() => show($('toast'), false), ms); }
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('链接已复制'); } catch (e) { const b = sheet(`<h3>复制这条链接</h3><input value="${t.replace(/"/g, '&quot;')}" readonly><div class="row"><button class="pill" data-x="1">好</button></div>`); b.querySelector('input').select(); } }
function carve() { hideSay(); const b = sheet(`<h3>再刻一句</h3><p>最近又得意了什么？刻上去就不擦了。</p><input id="cv" maxlength="24" placeholder="一句话"><div class="row"><button class="pill" data-x="1">算了</button><button class="pill solid" id="cvok">刻上去</button></div>`); b.querySelector('#cvok').onclick = () => { const t = D.clean(b.querySelector('#cv').value, 24); if (t) { st.c.push(t); applyAll({ c: 1 }); persist(); snd.thud(0.3); } closeSheet(); }; }
function guests() { hideSay(); const list = st.f.length ? st.f.map(x => `<p><b>${x.n}</b>${x.l ? '：' + x.l : ''}</p>`).join('') : '<p>还没有人留杯子。把屋子发给朋友，他们留的杯子会通过一条链接回到这张桌上。</p>';
  const b = sheet(`<h3>这张桌子</h3>${list}<p style="margin-top:8px">给来的人留张字条（放在桌上，谁来都看得到）：</p><input id="nt" maxlength="20" value="${(st.note || '').replace(/"/g, '&quot;')}" placeholder="比如：坐，别客气"><div class="row"><button class="pill" data-x="1">关上</button><button class="pill solid" id="ntok">放在桌上</button></div>`);
  b.querySelector('#ntok').onclick = () => { st.note = D.clean(b.querySelector('#nt').value, 20); applyAll({ c: 1 }); persist(); closeSheet(); toast(st.note ? '字条放在桌上了' : '字条收起来了'); }; }
function leaveMark() { hideSay(); const b = sheet(`<h3>留一只杯子</h3><p>写上名字，再留一句话。会生成一条链接，发回给她，她一打开，杯子就留在她的桌上了。</p><input id="mn" maxlength="10" placeholder="你的名字"><input id="ml" maxlength="30" placeholder="一句话（可不写）"><div class="row"><button class="pill" data-x="1">算了</button><button class="pill solid" id="mok">留下</button></div>`);
  b.querySelector('#mok').onclick = () => { const n = D.clean(b.querySelector('#mn').value, 10); if (!n) return; const m = { n, l: D.clean(b.querySelector('#ml').value, 30), t: Math.floor(Date.now() / 1000) }; st.mine = m; st.f.push(m); setCups(R, st.f.length); fx.shadowDirty = true; persist();
    const url = D.baseUrl() + '?' + (qs.get('w') ? 'w=' + qs.get('w') + '&' : '') + 'm=' + D.enc(m); window.__ret = url;
    const s = sheet(`<h3>杯子放下了</h3><p>把这条链接发回给她。她打开，就知道你来过。</p><div class="row"><button class="pill solid" id="ms">发给她</button><button class="pill" data-x="1">之后再说</button></div>`); s.querySelector('#ms').onclick = async () => { try { if (navigator.share) await navigator.share({ title: '我在你的房间留了一只杯子', url }); else await copy(url); } catch (e) { await copy(url); } }; }; }
function shareUrl() { return owner ? D.baseUrl() + '?w=' + D.enc(D.payload(Object.assign({}, st, { g: growth() }))) : D.baseUrl() + (qs.get('w') ? '?w=' + qs.get('w') : ''); }
function caption() { return D.CAPTION[st.d]; }
function makePoster() {
  const W = 720, H = 1280, pm = mode, keepA = cam.aspect, keepF = cam.fov; renderer.setPixelRatio(1); renderer.setSize(W, H, false); fx.setSize(W, H, 1); cam.aspect = W / H;
  if (mode !== 'walk' && mode !== 'sit') { const s = cine.name === 'climax' ? [1.7, 1.0, 9.5, -0.4, 4.6, -10, 70] : [0, 1.5, 9.9, 0, 4.7, -11, 67]; cam.position.set(s[0], s[1], s[2]); cam.lookAt(s[3], s[4], s[5]); cam.fov = s[6]; fx.uni.uAper.value = 3.2; fx.uni.uFocus.value = 17; } else cam.fov = 74;
  cam.updateProjectionMatrix(); const pf = fx.uni.uFade.value; fx.uni.uFade.value = 1; fx.render(); fx.uni.uFade.value = pf;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(canvas, 0, 0, W, H);
  const gr = g.createLinearGradient(0, H * 0.58, 0, H); gr.addColorStop(0, 'rgba(3,3,4,0)'); gr.addColorStop(0.55, 'rgba(3,3,4,0.66)'); gr.addColorStop(1, 'rgba(3,3,4,0.93)'); g.fillStyle = gr; g.fillRect(0, H * 0.58, W, H * 0.42);
  const serif = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif', cap = caption(), lines = []; let ln = ''; for (const ch of cap) { ln += ch; if (ch === '。' || (ln.length >= 5 && ch === '，') || ln.length >= 11) { lines.push(ln); ln = ''; } } if (ln) lines.push(ln);
  g.fillStyle = '#f4eee2'; g.textBaseline = 'alphabetic'; g.font = `700 54px ${serif}`; g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 18; let y = H - 190 - (lines.length - 1) * 76; for (const l of lines) { g.fillText(l, 56, y); y += 76; }
  g.shadowBlur = 0; g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--acc') || '#d08a2a'; g.fillRect(56, H - 138, 54, 4);
  g.fillStyle = 'rgba(244,238,226,0.9)'; g.font = `500 27px ${serif}`; g.fillText((st.n ? st.n + ' 的房间' : '她的房间'), 128, H - 126); g.fillStyle = 'rgba(244,238,226,0.45)'; g.font = '500 17px -apple-system,"Helvetica Neue",sans-serif'; g.fillText('I N N E R S C A P E', 56, H - 72);
  cam.aspect = keepA; cam.fov = keepF; resize(); mode = pm; return c;
}
async function share() {
  snd.start(st.a); const c = makePoster(), url = shareUrl(), data = c.toDataURL('image/jpeg', 0.9);
  const b = sheet(`<img src="${data}" alt="海报"><p>长按图片可以存下来。</p><div class="row"><button class="pill solid" id="sh1">发出去</button><button class="pill" id="sh2">复制链接</button><button class="pill" data-x="1">关上</button></div>`);
  b.querySelector('#sh2').onclick = () => copy(url);
  b.querySelector('#sh1').onclick = async () => { try { const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9)), file = new File([blob], 'room.jpg', { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: caption(), text: caption() + ' ' + url }); else if (navigator.share) await navigator.share({ title: caption(), url }); else await copy(url); } catch (e) { if (e && e.name !== 'AbortError') copy(url); } };
}

// ---------- opening: interview at the door, then the poster --------------------------
const STEPS = ['a', 'b', 'c', 'n', 'd', 'e']; let ivI = 0, ivT = 0;
function ivShow() {
  const k = STEPS[ivI], q = D.Q[k], o = $('ivo'), inp = $('ivin'); $('ivq').textContent = q.q; $('ivg').textContent = (k === 'd' || k === 'e') && st.i === 'h' ? q.guess + q.opts[st[k]] : ''; o.innerHTML = ''; inp.classList.remove('on');
  $('dots').innerHTML = STEPS.map((_, i) => `<b class="${i <= ivI ? 'on' : ''}"></b>`).join('');
  camTo(k === 'b' ? 'b' : k === 'c' || k === 'n' ? 'c' : k === 'd' ? 'd' : 'poster', 2.4);
  if (k === 'd') { st.dOff = 0; applyAll({ d: 1 }); }
  const chip = (t, on, fn) => { const b = document.createElement('button'); b.className = 'chip' + (on ? ' on' : ''); b.textContent = t; b.onclick = () => { snd.start(st.a); [...o.children].forEach(c => c.classList.remove('on')); b.classList.add('on'); fn(); }; o.appendChild(b); };
  const next = (ms = 1500) => { clearTimeout(ivT); ivT = setTimeout(() => { ivI++; if (ivI >= STEPS.length) ivDone(); else ivShow(); }, ms); };
  const ask = (ph, fn) => { inp.classList.add('on'); $('in1').value = ''; $('in1').placeholder = ph; $('in2').style.display = 'none'; $('in1').focus(); $('inok').onclick = () => { const v = D.clean($('in1').value, 24); $('in1').blur(); if (v) fn(v); inp.classList.remove('on'); next(1600); }; };
  if (k === 'n') { inp.classList.add('on'); $('in1').value = st.n || ''; $('in1').placeholder = q.ph; $('in2').style.display = ''; $('in2').value = st.home || ''; $('in2').placeholder = q.ph2; $('inok').onclick = () => { st.n = D.clean($('in1').value, 12); st.home = D.clean($('in2').value, 12); $('in1').blur(); $('in2').blur(); applyAll({ c: 1 }); snd.thud(0.25); next(1700); }; return; }
  q.opts.forEach((t, i) => chip(t, (k === 'd' || k === 'e') && st[k] === i, () => {
    if (k === 'a') { st.a = i; dip(() => applyAll({ a: 1 })); } if (k === 'b') { st.b = i; applyAll({ b: 1 }); R.thing.position.y += 0.5; drop = 1; } if (k === 'c') { st.c = [t]; applyAll({ c: 1 }); snd.thud(0.25); }
    if (k === 'd') { st.d = i; applyAll({ d: 1 }); } if (k === 'e') { st.e = i; applyAll({ e: 1 }); hourNow = hourTo = D.HOURS[i]; applyLight(); snd.setPlace(st.a, i === 3); } next(k === 'e' ? 2200 : 1500); }));
  if (q.other) chip(q.other, false, () => ask(k === 'b' ? '是什么？' : '一句话', v => { if (k === 'b') { st.b = 5; st.bl = D.clean(v, 8); applyAll({ b: 1 }); } else { st.c = [v]; applyAll({ c: 1 }); } }));
}
let drop = 0;
function dip(fn) { fadeTo = 0; setTimeout(() => { fn(); fadeTo = 1; }, 320); }
function ivDone() { clearTimeout(ivT); st.done = 1; st.dOff = 0; if (!st.fd) st.fd = cal.str; applyAll({ c: 1 }); persist(); show($('iv'), false); camTo('poster', 2.6); setTimeout(showPoster, 1500); }
function showPoster(after) {
  mode = 'poster'; $('cap').textContent = after ? '七道窗，全开了。' : caption(); $('sub').textContent = st.n ? st.n + ' 的房间' : (owner ? '你的房间' : '她的房间');
  $('enter').textContent = after ? '接着逛' : (st.days.length > 1 ? `走进去 · 第 ${st.days.length} 天` : '走进去'); $('mine').style.display = owner ? 'none' : ''; if (birthday() && !after) $('sub').textContent += ' · 今天七道窗自己全开了'; show($('poster'), true); show($('top'), true); show($('stick'), false);
  if (toastMsg) { toast(toastMsg, 5000); toastMsg = ''; }
}
function enter() {
  snd.start(st.a); show($('poster'), false); toWalk(); mode = 'walk'; hourTo = TEST && qs.get('hour') ? +qs.get('hour') : cal.hour; lastFound = now; if (TOUCH) show($('stick'), true);
  if (!st.walked) { st.walked = 1; persist(); }
}
// ---------- climax: she strikes the disc; the other six windows open, far to near ---------
let cx = null;
function climax() {
  if (cx) return; hideSay(); snd.strike(); cx = { t: 0, cut: false }; mode = 'climax'; show($('stick'), false); show($('top'), false); show($('bars'), true);
  cine.p.copy(cam.position); cine.l.copy(DISC); cine.fov = cam.fov; camTo('climax', 0); cine.p.copy(cam.position); cine.l.copy(DISC); cine.p1.copy(cam.position); cine.l1.copy(DISC); cine.fov = cine.fov1 = cam.fov; cine.name = 'hold';
}
function updateClimax(dt) {
  cx.t += dt; const t = cx.t;
  if (t > 1.5 && !cx.cut) { cx.cut = true; fadeTo = 0; setTimeout(() => { camTo('climax', 0); cine.p.z += 0.9; cine.p0.copy(cine.p); cine.l0.copy(cine.l); cine.fov0 = cine.fov; cine.t = 0; cine.dur = 12; fadeTo = 1; }, 420); }
  for (let i = 1; i < 7; i++) { const t0 = 3.0 + (i - 1) * 1.05; if (t > t0 && openTo[i] < 1) { openTo[i] = 1; snd.shutter(i); } }
  if (t > 11.5 && !cx.done) { cx.done = true; st.climax = (st.climax | 0) + 1; persist(); envDirty = 2; show($('bars'), false); showPoster(true); mode = 'poster2'; }
}
function afterClimax() { cx = null; show($('poster'), false); cine.name = 'climax'; toWalk(); mode = 'walk'; lastFound = now; if (TOUCH) show($('stick'), true); show($('top'), true); }

// ---------- frame ---------------------------------------------------------------------
const TIERS = [{ pr: 2, vol: 26, dof: 18, refl: 0.5, msaa: 4 }, { pr: 1.5, vol: 18, dof: 12, refl: 0.5, msaa: 2 }, { pr: 1.25, vol: 14, dof: 10, refl: 0.35, msaa: 0 }, { pr: 1.0, vol: 10, dof: 0, refl: 0.25, msaa: 0 }, { pr: 0.85, vol: 8, dof: 0, refl: 0, msaa: 0 }];
let tier = TOUCH ? 1 : 0, ft = 16, ftN = 0, ftT = 0, tierLock = 99, lastT = 0, slow = 0;
function setTier(n) { tier = clamp(n, 0, 4); const q = TIERS[tier]; fx.setQuality({ vol: q.vol, dof: q.dof, refl: q.refl, msaa: q.msaa }); resize(); }
function resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, TIERS[tier].pr); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); fx.setSize(w, h, pr); cam.aspect = w / h; cam.updateProjectionMatrix(); R.dust.material.uniforms.uPx.value = pr * (h / 800); if (mode !== 'walk' && mode !== 'boot' && cine.name && SHOTS[cine.name] && cine.t >= 1) camTo(cine.name, 0); }
function update(dt) {
  now += dt; U.uTime.value = now;
  let lightDirty = false;
  if (Math.abs(hourTo - hourNow) > 0.001) { let d = ((hourTo - hourNow + 36) % 24) - 12; const stp = Math.sign(d) * Math.min(Math.abs(d), dt * Math.max(1.2, Math.abs(d) * 0.9)); hourNow = (hourNow + stp + 24) % 24; lightDirty = true; if (Math.abs(d) - Math.abs(stp) < 0.001) { hourNow = hourTo; envDirty = 2; } }
  for (let i = 0; i < 7; i++) if (open[i] !== openTo[i]) { open[i] = openTo[i] > open[i] ? Math.min(openTo[i], open[i] + dt / 1.6) : Math.max(openTo[i], open[i] - dt / 1.6); lightDirty = true; }
  if (lightDirty) applyLight();
  if (fade !== fadeTo) { fade = fadeTo > fade ? Math.min(fadeTo, fade + dt * 1.6) : Math.max(fadeTo, fade - dt * 4); fx.uni.uFade.value = fade * fade; }
  if (drop > 0) { drop = Math.max(0, drop - dt * 2.2); const P0 = R.thing.position; P0.y = (P0.y0 === undefined ? (P0.y0 = P0.y - 0.5) : P0.y0) + drop * drop * 0.5; if (drop === 0) { P0.y0 = undefined; snd.thud(0.12); } fx.shadowDirty = true; }
  if (mode === 'walk') walk(dt); if (mode === 'climax') updateClimax(dt);
  if (mode === 'intro') { introT += dt; if (introT > 3.4 && !introDone) { introDone = true; if (firstTime) { mode = 'iv'; show($('iv'), true); show($('top'), true); ivShow(); } else showPoster(); } }
  updateCam(dt); updateSpots();
  if (envDirty && --envDirty === 0 && !NOR) fx.captureEnv();
}
let introT = 0, introDone = false;
function frame(t) {
  requestAnimationFrame(frame); if (document.hidden || window.__freeze) return; const raw = t - lastT; lastT = t; if (TOUCH && raw < 12) { lastT -= raw; return; } const dt = Math.min(0.05, raw / 1000);
  update(dt); if (!NOR) fx.render();
  if (raw < 400) { ft += (raw - ft) * 0.08; ftN++; slow = raw > 90 ? slow + 1 : 0; if (slow >= 4 && tier < 4) { setTier(tier + 2); tierLock = tier - 1; slow = 0; ftN = 0; ftT = t; } }
  if (t - ftT > 1500 && ftN > 20 && !NOR && !TEST) { ftT = t; ftN = 0; const lowPower = ft > 31 && ft < 35.5; if (ft > 21 && !(lowPower && tier >= 1) && tier < 4) { tierLock = tier; setTier(tier + 1); } else if (ft < 14 && tier > 0 && tier - 1 > tierLock - 1 && tier - 1 !== tierLock) { setTier(tier - 1); } }
}

// ---------- boot ----------------------------------------------------------------------
async function boot() {
  await identify(); document.title = (owner ? '你的房间' : (st.n ? st.n + ' 的房间' : '她的房间')) + ' · Innerscape'; $('title').textContent = owner ? '你 的 房 间' : '她 的 房 间'; $('veil').firstElementChild.textContent = owner ? '你的房间' : '她的房间';
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x000000);
  const low = TOUCH && Math.min(innerWidth, innerHeight) < 500 && (navigator.hardwareConcurrency || 4) <= 4, T = {}, names = Object.keys(BAKERS), pct = $('pct');
  for (let i = 0; i < names.length; i++) { const n = names[i]; T[n] = BAKERS[n](n === 'brass' ? 512 : n === 'cloth' ? 256 : (low || qs.has('lowtex') ? 512 : 1024)); pct.textContent = Math.round((i + 1) / names.length * 80); await tick(); }
  const aniso = renderer.capabilities.getMaxAnisotropy(); for (const k in T) for (const m in T[k]) T[k][m].anisotropy = Math.min(aniso, T[k][m].anisotropy);
  fx = new FX(renderer, scene, cam); fx.q = Object.assign(fx.q, { vol: TIERS[tier].vol, dof: TIERS[tier].dof, refl: TIERS[tier].refl, msaa: TIERS[tier].msaa }); fx.build();
  R = buildRoom(scene, T, fx, low); R.baseCol = R.colliders.length; buildSpots(); pct.textContent = 88; await tick();
  if (birthday()) { open = [1, 1, 1, 1, 1, 1, 1]; openTo = open.slice(); }
  hourNow = hourTo = qs.get('hour0') ? +qs.get('hour0') : D.HOURS[st.e]; if (firstTime) st.dOff = 1; applyAll(); resize(); bindInput();
  camTo('far', 0); camTo('poster', 5.5); mode = 'intro'; show($('top'), true); fx.uni.uAper.value = 3.2; fx.uni.uFocus.value = 17;
  if (!NOR) { try { await renderer.compileAsync(scene, cam); } catch (e) { } fx.captureEnv(); envDirty = 0; fx.render(); } pct.textContent = 100;
  $('share').onclick = share; $('share2').onclick = share; $('enter').onclick = () => (mode === 'poster2' ? afterClimax() : enter()); $('mine').onclick = () => { location.href = D.baseUrl() + '?new=1'; }; $('act').onclick = () => { if (actFn) actFn(); };
  $('skip').onclick = () => { snd.start(st.a); ivDone(); };
  if (window.visualViewport) visualViewport.addEventListener('resize', () => { const k = innerHeight - visualViewport.height - visualViewport.offsetTop; $('iv').style.bottom = Math.max(0, k) + 'px'; $('sheet').style.paddingBottom = Math.max(16, k + 8) + 'px'; });
  fade = 0; fadeTo = 1; $('veil').classList.add('off'); lastT = performance.now(); requestAnimationFrame(frame);
  if (TEST) window.T = { st, R, fx, P, cam, cine, D, spots, get mode() { return mode; }, set mode(m) { mode = m; }, applyAll, applyLight, camTo, shareUrl, enter, climax, tapSpot, makePoster, showPoster, ivDone, blocked,
    set(o) { Object.assign(st, o); applyAll(); if (o.e !== undefined && o.hour === undefined) hourNow = hourTo = D.HOURS[st.e]; if (o.hour !== undefined) hourNow = hourTo = o.hour; applyLight(); }, openAll(v) { open = [1, v, v, v, v, v, v]; openTo = open.slice(); applyLight(); },
    go(x, z, yaw, pitch) { mode = 'walk'; P.x = x; P.z = z; P.yaw = P.ty = yaw; P.pitch = P.tp = pitch; cam.fov = walkFov(); },
    snap(n = 3) { fade = fadeTo = 1; fx.uni.uFade.value = 1; for (let i = 0; i < n; i++) update(0.016); fx.captureEnv(); update(0.016); fx.render(); return canvas.toDataURL('image/png'); } };
  window.READY = 1;
}
boot().catch(e => { console.error('boot', e && e.stack || e); $('pct').textContent = '打不开：' + (e && e.message || e); });
