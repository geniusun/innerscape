// Innerscape 003 · 十二点四十七 · a flooded paddy at noon whose water shows midnight. Wander; nothing tells you where to go.
import { THREE, QUERY, SHOT, TOUCH, LOW, G, EYE, SPAWN, TREE, BELL, WELL, BENCH, STAR, groundH, rimU, fieldKind, sunDir, SUN_AZ, clamp, ss, lerp, GLSL_COMMON, GLSL_SKY, commonUniforms } from './core.js';
import { buildSky, buildWater, bakeGround, makeMirror, buildGround, buildBanks, buildHills, MIRROR_LAYER } from './env.js';
import { buildTree, buildPlants } from './flora.js';
import { buildBell, buildWell, buildBench, buildStakes, STAKES, buildSeedlings, buildUnder } from './props.js';
import { buildGlints, buildParticles } from './fx.js';
import * as AU from './audio.js';

const $ = id => document.getElementById(id);
if (TOUCH) document.body.classList.add('touch');
if (QUERY.get('hud') === '0') document.body.classList.add('nohud');

// ------------------------------------------------------------ who is this: the owner (a link with a key, remembered on this phone) or a friend
const cyrb = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
const OWNER_KEY_HASH = '1sis7fidp9l';
const FRESH = QUERY.has('fresh') || !!SHOT, LS_KEY = 'innerscape-1247';
const ST = Object.assign({ owner: false, found: {}, flipped: false, visits: 0, carve: '', seeds: [], mine: null, petals: 0, pebbles: 0, pulled: false, flipSaid: false },
  (() => { if (FRESH) return {}; try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch (e) { return {}; } })());
const save = () => { if (FRESH) return; try { localStorage.setItem(LS_KEY, JSON.stringify(ST)); } catch (e) { /* private mode */ } };
if (QUERY.get('k') && cyrb(QUERY.get('k')) === OWNER_KEY_HASH) ST.owner = true;
const OWNER = ST.owner && !QUERY.has('friend');
if (OWNER) document.body.classList.add('owner');
const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = s => { try { return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; } };
const hp = new URLSearchParams(location.hash.slice(1));
const SHARED = hp.get('s') ? dec(hp.get('s')) : null, RET = hp.get('r') ? dec(hp.get('r')) : null;
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
const cleanSeed = s => s && isFinite(+s.x) && isFinite(+s.z) ? { n: str(s.n, 10) || '有人', x: clamp(+s.x, -46, 46), z: clamp(+s.z, -46, 46), m: str(s.m, 22), t: +s.t || 0 } : null;
let arrived = null;      // a seedling that came back to the owner with this link
if (OWNER && RET) { const s = cleanSeed(RET); if (s && !ST.seeds.some(o => o.n === s.n && Math.abs(o.x - s.x) < 0.05 && Math.abs(o.z - s.z) < 0.05)) { s.t = s.t || Date.now(); ST.seeds.push(s); arrived = s; } }
const SEEDS = OWNER ? ST.seeds : [...((SHARED && Array.isArray(SHARED.s) ? SHARED.s : []).slice(0, 150).map(a => cleanSeed({ n: a[0], x: a[1], z: a[2] })).filter(Boolean)), ...(RET && cleanSeed(RET) ? [cleanSeed(RET)] : []), ...(ST.mine ? [ST.mine] : [])];
const CARVE = OWNER ? ST.carve : str(SHARED && SHARED.c, 24);
const OWNER_NAME = str(SHARED && SHARED.o, 8);
const REVISIT = ST.visits > 0;
const T = OWNER ? '你' : '他';
const LINES = {
  bell: '满冲都是要长的东西。硬的，就我这一口——',
  vine: `缠了这么多年。${T}一回也没舍得扯——`,
  well: '漫到田里的，只是面上那一层——',
  still: '上面一动不动。底下，一直在转——',
  wbell: '上面那口，不敲不响。我这口——',
  star: '踩过去多少脚了。我还在原地——',
  bench: '干的就这一道。窄，没断过——',
  flip: '晌午和半夜，头一回待在同一冲田里。',
  inbell: '里头这层黑，是出炉那天留的——',
  carve: OWNER ? '最矮的那一道，到你的膝盖。' : '最矮的那一道，才到膝盖。九八年——',
  well2: '都翻过来了。就我，还跟别处反着——',
  rope: '这根绳，只放一个人下去。',
  vine2: '扯过一回，缠得更紧了——',
  noon: `十二点四十七分。${T}就是这一刻到的。`,
  noseed: '还没有人来插过秧。',
};
const CORE = ['bell', 'vine', 'well', 'still', 'wbell', 'star', 'bench'];
const foundN = () => Object.keys(ST.found).length;

// ------------------------------------------------------------ renderer
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!SHOT, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xc7d6e0, 0.0026);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2600);
camera.rotation.order = 'YXZ';
const mirror = makeMirror(renderer);
const PR_MAX = Math.min(window.devicePixelRatio || 1, 2), PR_MIN = Math.min(PR_MAX, 0.8);
let pr = SHOT ? +QUERY.get('pr') || 1 : Math.min(PR_MAX, LOW ? 1.5 : 2), mirScale = 0.5;
const portrait = () => innerWidth < innerHeight;
let world = null;
function resize() {
  const w = Math.max(2, Math.round(innerWidth * pr)), h = Math.max(2, Math.round(innerHeight * pr));
  renderer.setSize(w, h, false);
  mirror.setSize(w * mirScale, h * mirScale);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 68 : 56;
  camera.updateProjectionMatrix();
  if (world) { world.water.U.uRes.value.set(w, h); world.glints.U.uPx.value = h / 720; world.parts.U.uPx.value = h / 720; }
}
let rszRaf = 0, rszT = 0;
function onResize() { if (!rszRaf) rszRaf = requestAnimationFrame(() => { rszRaf = 0; resize(); }); clearTimeout(rszT); rszT = setTimeout(resize, 380); }
addEventListener('resize', onResize); addEventListener('orientationchange', onResize);

// ------------------------------------------------------------ build (in slices, so the cover can paint between them)
const loadBar = document.querySelector('#load i');
const progress = f => { loadBar.style.transform = `scaleX(${f})`; return new Promise(r => SHOT ? r() : setTimeout(r, 0)); };
const T0 = performance.now();
resize();
// lights
const sun = new THREE.DirectionalLight(0xfff0d8, 3.1); sun.castShadow = true;
sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
{ const c = sun.shadow.camera; c.left = -19; c.right = 19; c.top = 19; c.bottom = -19; c.near = 2; c.far = 90; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; }
sun.shadow.camera.updateProjectionMatrix();
sun.position.copy(G.uSunTop.value).multiplyScalar(45).add(new THREE.Vector3(0, 3, 2)); sun.target.position.set(0, 3, 2);
const sunB = new THREE.DirectionalLight(0xffd49a, 0); sunB.position.set(G.uSunBot.value.x * 30, -26, G.uSunBot.value.z * 30);
const hemi = new THREE.HemisphereLight(0xa8c4ee, 0x4a4a3a, 0.5);
const glow = new THREE.PointLight(0xffd8a0, 0, 0, 1.0); glow.position.set(2, 0.5, 14);
for (const l of [sun, sunB, hemi, glow]) { l.layers.enable(MIRROR_LAYER); scene.add(l); }
scene.add(sun.target);

const sky = buildSky(scene);
await progress(0.08);
const groundTex = bakeGround();
const water = buildWater(scene, mirror.rt.texture, groundTex);
await progress(0.2);
const ground = buildGround(scene);
const banks = buildBanks(scene);
const hills = buildHills(scene);
await progress(0.36);
const tree = buildTree(scene);
await progress(0.55);
const plants = buildPlants(scene);
await progress(0.7);
const bell = buildBell(scene, tree.bellBranchY);
const well = buildWell(scene);
const bench = buildBench(scene);
const stakes = buildStakes(scene);
const seedlings = buildSeedlings(scene);
const under = buildUnder(scene, bell);
const glints = buildGlints(scene);
const parts = buildParticles(scene);
world = { sky, water, ground, banks, hills, tree, plants, bell, well, bench, seedlings, under, glints, parts };
resize();
bell.under.layers.enable(MIRROR_LAYER); bell.bronze.envMapIntensity = 2.6;
bell.setCarve(CARVE);
if (!OWNER && bell.dateBand) bell.dateBand.visible = false;      // a visitor is not shown the date
seedlings.set(SEEDS.map(s => Object.assign({ age: s.t ? (Date.now() - s.t) / 864e5 : 0 }, s)));
await progress(0.8);

// environment light for the bronze and stone: what is overhead above, what the water shows below
const pm = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
  uniforms: commonUniforms({}), side: THREE.BackSide,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: GLSL_COMMON + GLSL_SKY + `varying vec3 vDir; void main(){ vec3 d = normalize(vDir); vec3 c = d.y > 0. ? skyTop(d) : skyBot(vec3(d.x, -d.y, d.z)) * .9; gl_FragColor = vec4(min(c, vec3(6.)), 1.); }`,
})));
G.uFlip.value = 0; const envDay = pm.fromScene(envScene, 0.03).texture;
G.uFlip.value = 1; const envNight = pm.fromScene(envScene, 0.03).texture;
G.uFlip.value = 0; pm.dispose();
scene.environment = envDay;
await progress(0.88);

// ------------------------------------------------------------ state
const NIGHT_HOUR = QUERY.has('night') || (() => { const h = new Date().getHours(); return h >= 22 || h < 4; })();
const S = {
  mode: 'cover', t: 0, flip: NIGHT_HOUR && (ST.visits > 0 || QUERY.has('night')) && !SHOT && !QUERY.has('day') ? 1 : 0, flipDir: 0, flipT: 0, under: false,
  stillT: 0, sit: 0, sitT: 0, sinceFound: 0, nudges: 0, pending: [], moonEl: -9, moonBob: 0, shake: 0, swingT: 99, swingA: 0, vineT: 99,
  rot: 0.4, rotV: 0, stir: 0, stepT: 0, tellT: 4, noonDone: false, seedNear: -1, seedT: 0, bundle: null, underSaid: 0, underT: 0, lineQ: [], lineT: 0, inbellT: 0,
};
const PITCH0 = () => portrait() ? -0.10 : -0.03;
const player = { x: SPAWN.x, z: SPAWN.z, yaw: Math.atan2(SPAWN.x, SPAWN.z), pitch: PITCH0(), y: groundH(SPAWN.x, SPAWN.z) + EYE, bob: 0, slide: 1, stuckT: 0, auto: null, speed: 0 };
const keys = {};
const joy = { x: 0, y: 0, sx: 0, sy: 0, id: null, cx: 0, cy: 0 };
const look = { yaw: 0, pitch: 0, t: -9 };

// glints: a little light on each thing not yet found
const GL = {
  bell: glints.add(BELL.x - 0.12, BELL.y + 0.8, BELL.z + 0.29, [1, 0.84, 0.55], 26, 0.75),
  vine: glints.add(BELL.x + 0.34, BELL.y + 0.62, BELL.z + 0.3, [0.82, 0.62, 1], 15, 0.7),
  well: glints.add(WELL.x + 0.1, well.top + 0.04, WELL.z + 0.55, [0.62, 0.8, 1], 18, 0.7),
  bench: glints.add(BENCH.x, groundH(BENCH.x, BENCH.z) + 0.53, BENCH.z, [1, 0.95, 0.82], 20, 0.7),
  star: glints.add(STAR.x, 0.02, STAR.z, [1, 0.76, 0.42], 40, 0.06),
  bundle: glints.add(0, -5, 0, [0.7, 1, 0.6], 16, 0.6),
  rope: glints.add(WELL.x + 0.4, well.top + 0.06, WELL.z + 0.2, [0.75, 0.86, 1], 16, 0.7),
};
const GL_BASE = glints.count();
function syncGlints() {
  for (const k of ['bell', 'vine', 'well', 'bench']) glints.on(GL[k], !S.under && !ST.found[k] ? 1 : 0);
  glints.on(GL.star, S.under ? 0 : 1);
  glints.on(GL.bundle, !S.under && S.bundle ? 1 : 0);
  glints.on(GL.rope, !S.under && S.flip > 0.99 && OWNER && !ST.found.down ? 1 : 0);
}

// ------------------------------------------------------------ words: only ever after something is found; the thing's own half-sentence
const lineEl = $('line'), lineQ = []; let lineOn = false, lineShown = -9, lineUntil = 0, lineGap = 0;
// the last few characters stay together, so a dash is never left alone on a line
function setLine(text) { lineEl.textContent = text.slice(0, -5); const tail = document.createElement('span'); tail.style.whiteSpace = 'nowrap'; tail.textContent = text.slice(-5); lineEl.appendChild(tail); }
function say(text, dur = 5.2) { if (!text) return; lineQ.push([text, dur]); if (lineQ.length > 3) lineQ.splice(0, lineQ.length - 3); }
// one line at a time; a line that has just come up is given three seconds before the next may replace it
function lineStep() {
  const now = performance.now() / 1000;
  if (lineOn) { if (now >= lineUntil || (lineQ.length && now - lineShown >= 3)) { lineEl.classList.remove('on'); lineOn = false; lineGap = now + 0.9; } }
  else if (lineQ.length && now >= lineGap) { const l = lineQ.shift(); setLine(l[0]); lineEl.classList.add('on'); lineOn = true; lineShown = now; lineUntil = now + l[1]; }
}
function moonTarget() { const n = foundN(); return n <= 0 ? -9 : n === 1 ? 11 : n === 2 ? 15.5 : 20; }
const moonReady = () => foundN() >= 3 && S.moonEl > 19.2;
function discover(id, quiet) {
  if (ST.found[id]) return false;
  ST.found[id] = 1; save(); S.sinceFound = 0; S.nudges = 0;
  if (!quiet) say(LINES[id]);
  syncGlints();
  return true;
}

// ------------------------------------------------------------ the look of each state: noon above / turned over / under the water
const C = (r, g, b) => new THREE.Vector3(r, g, b);
const K = {
  l1Day: C(1.0, 0.95, 0.84).multiplyScalar(2.1), l1Night: C(0.10, 0.14, 0.26), l2: C(1.0, 0.80, 0.50).multiplyScalar(1.5),
  ambTDay: C(0.30, 0.39, 0.54), ambTNight: C(0.016, 0.03, 0.07), ambBDay: C(0.19, 0.21, 0.13), ambBNight: C(0.50, 0.40, 0.25),
  fogDay: C(0.72, 0.81, 0.89), fogNight: C(0.016, 0.03, 0.07), silDay: C(0.004, 0.006, 0.013), silNight: C(0.012, 0.03, 0.022), silFogDay: C(0.013, 0.022, 0.05), silFogNight: C(0.5, 0.6, 0.68),
  hemiSkyDay: new THREE.Color(0.70, 0.78, 0.92), hemiSkyNight: new THREE.Color(0.03, 0.05, 0.12), hemiGDay: new THREE.Color(0.30, 0.29, 0.22), hemiGNight: new THREE.Color(1.0, 0.82, 0.55),
};
const moonLightDir = G.uMoonTop.value.clone();
let envIsNight = false;
function applyLook() {
  const f = S.flip, u = S.under;
  G.uFlip.value = f; G.uUnder.value = u ? 1 : 0;
  const dayK = Math.pow(1 - f, 1.6), nk = ss(0.3, 1, f);
  if (u) {
    G.uL1.value.set(0.1, 0.99, -0.1).normalize(); G.uL1c.value.set(0.16, 0.36, 0.38); G.uL2c.value.set(0, 0, 0);
    G.uAmbT.value.set(0.02, 0.06, 0.08); G.uAmbB.value.set(0.003, 0.012, 0.018); G.uFogC.value.set(0.008, 0.03, 0.045); G.uFogD.value = 0.014;
    sun.intensity = 0.7; sun.color.setRGB(0.35, 0.8, 1.0); sunB.intensity = 0; glow.intensity = 0; hemi.intensity = 0.3; hemi.color.setRGB(0.2, 0.6, 0.7); hemi.groundColor.setRGB(0.01, 0.03, 0.04);
    scene.environmentIntensity = 0.1; renderer.toneMappingExposure = 1.15;
  } else {
    if (f < 0.5) G.uL1.value.copy(G.uSunTop.value); else G.uL1.value.copy(moonLightDir);
    G.uL1c.value.copy(K.l1Day).multiplyScalar(dayK).addScaledVector(K.l1Night, nk * (0.4 + 0.6 * G.uMoonPh.value));
    G.uL2.value.set(G.uSunBot.value.x * 0.55, -0.8, G.uSunBot.value.z * 0.55).normalize(); G.uL2c.value.copy(K.l2).multiplyScalar(nk);
    G.uAmbT.value.lerpVectors(K.ambTDay, K.ambTNight, f); G.uAmbB.value.lerpVectors(K.ambBDay, K.ambBNight, nk);
    G.uFogC.value.lerpVectors(K.fogDay, K.fogNight, ss(0, 0.85, f)); G.uFogD.value = lerp(0.0026, 0.0022, f);
    G.uSilC.value.lerpVectors(K.silDay, K.silNight, f); G.uSilFogC.value.lerpVectors(K.silFogDay, K.silFogNight, f);
    sun.intensity = 3.1 * dayK; sun.color.setRGB(1, 0.94, 0.85); sunB.intensity = 2.3 * nk; glow.intensity = 26 * nk;
    hemi.intensity = 0.5; hemi.color.lerpColors(K.hemiSkyDay, K.hemiSkyNight, f); hemi.groundColor.lerpColors(K.hemiGDay, K.hemiGNight, nk);
    const night = f > 0.5; if (night !== envIsNight) { envIsNight = night; scene.environment = night ? envNight : envDay; }
    scene.environmentIntensity = night ? 0.6 * ss(0.5, 1, f) : 0.34 * (1 - ss(0, 0.5, f));
    renderer.toneMappingExposure = lerp(1.0, 1.12, f);
  }
  scene.fog.color.setRGB(G.uFogC.value.x, G.uFogC.value.y, G.uFogC.value.z); scene.fog.density = G.uFogD.value;
}

// ------------------------------------------------------------ input
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys[e.code] = true; });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const ptr = new Map();
const joyEl = $('joy'), joyK = joyEl.firstElementChild;
const JOY_R = 48, JOY_DEAD = 0.14;
const inJoyZone = (x, y) => portrait() ? x < innerWidth * 0.46 && y > innerHeight * 0.56 : x < innerWidth * 0.4 && y > innerHeight * 0.3;
function joyDown(e) {
  joyEl.style.transform = '';
  const r = joyEl.getBoundingClientRect(), hx = r.left + r.width / 2, hy = r.top + r.height / 2, half = r.width / 2;
  const on = Math.hypot(e.clientX - hx, e.clientY - hy) < half * 0.55;
  joy.cx = on ? hx : clamp(e.clientX, half + 6, innerWidth - half - 6); joy.cy = on ? hy : clamp(e.clientY, half + 6, innerHeight - half - 6);
  joyEl.style.transform = `translate(${(joy.cx - hx).toFixed(1)}px,${(joy.cy - hy).toFixed(1)}px)`; joyEl.classList.add('act');
  joy.sx0 = e.clientX; joy.sy0 = e.clientY; joy.t0 = performance.now(); joy.moved = false;
  joyMove(e);
}
function joyMove(e) {
  let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const m = Math.hypot(dx, dy);
  if (Math.hypot(e.clientX - joy.sx0, e.clientY - joy.sy0) > 9) joy.moved = true;
  if (m > JOY_R) { dx *= JOY_R / m; dy *= JOY_R / m; }
  const n = Math.min(1, m / JOY_R), out = n < JOY_DEAD ? 0 : Math.pow((n - JOY_DEAD) / (1 - JOY_DEAD), 1.25);
  joy.x = m > 0 ? dx / Math.min(m, JOY_R) * out : 0; joy.y = m > 0 ? dy / Math.min(m, JOY_R) * out : 0;
  joyK.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
}
canvas.addEventListener('pointerdown', e => {
  AU.resume();
  if (S.mode !== 'play') return;
  if (panelOpen) { closePanel(); return; }
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
  const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), mode: 'look' };
  if (TOUCH && joy.id === null && inJoyZone(e.clientX, e.clientY)) { p.mode = 'joy'; joy.id = e.pointerId; joyDown(e); }
  ptr.set(e.pointerId, p);
});
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (p.mode === 'joy') joyMove(e);
  else if (e.pointerType === 'touch' || (TOUCH && e.pointerType !== 'mouse')) { const k = 0.0038; look.yaw -= dx * k; look.pitch -= dy * k * 0.8; look.t = S.t; }
  else { const k = 0.0034 * (camera.fov / 58); player.yaw -= dx * k; player.pitch = clamp(player.pitch - dy * k, -1.4, 1.45); look.t = S.t; }
});
function endPtr(e) {
  const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId);
  const wasTap = Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 9 && performance.now() - p.t < 400;
  if (p.mode === 'joy') { const quick = !joy.moved && wasTap; joy.id = null; joy.x = joy.y = 0; joyK.style.transform = ''; joyEl.style.transform = ''; joyEl.classList.remove('act'); if (!quick) return; }
  if (wasTap && e.type !== 'pointercancel') tap(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('lostpointercapture', endPtr);
function dropPointers() { ptr.clear(); joy.id = null; joy.x = joy.y = joy.sx = joy.sy = 0; joyK.style.transform = ''; joyEl.style.transform = ''; joyEl.classList.remove('act'); }
const np = { passive: false };
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault(), np);
document.addEventListener('touchmove', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }, np);
document.addEventListener('dblclick', e => e.preventDefault(), np);
document.addEventListener('selectstart', e => { if (e.target.tagName !== 'INPUT' && e.target.id !== 'p-text') e.preventDefault(); });
document.addEventListener('contextmenu', e => { if (TOUCH && e.target.tagName !== 'INPUT') e.preventDefault(); });
addEventListener('scroll', () => { if (!document.body.classList.contains('kb') && (scrollX || scrollY)) scrollTo(0, 0); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { AU.suspend(); dropPointers(); for (const k in keys) keys[k] = false; } else { AU.resume(); last = performance.now(); } });
addEventListener('pageshow', () => AU.resume());
document.addEventListener('touchend', () => AU.resume(), { passive: true });
const vv = window.visualViewport;
if (vv) {
  const onVV = () => { const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop); document.documentElement.style.setProperty('--kb', kb + 'px'); document.body.classList.toggle('kb', kb > 80); };
  vv.addEventListener('resize', onVV); vv.addEventListener('scroll', onVV);
}
$('mute').onclick = () => { AU.setMuted(!AU.isMuted()); $('mute').textContent = AU.isMuted() ? '声 · 关' : '声 · 开'; };

// ------------------------------------------------------------ leaving things: a small form
let panelOpen = false, panelOk = null;
function openPanel(o) {
  panelOpen = true; panelOk = o.onOk; document.body.classList.add('form');
  $('p-title').textContent = o.title || ''; $('p-text').textContent = o.text || ''; $('p-text').style.display = o.text ? '' : 'none';
  for (const [id, f] of [['p-a', o.a], ['p-b', o.b]]) { const el = $(id); el.style.display = f ? '' : 'none'; if (f) { el.value = f.value || ''; el.placeholder = f.ph; el.maxLength = f.max; } }
  $('p-ok').textContent = o.ok || '好'; $('p-no').textContent = o.no || '算了'; $('p-no').style.display = o.no === '' ? 'none' : '';
  $('panel').classList.add('on'); for (const k in keys) keys[k] = false; dropPointers();
}
function closePanel() { panelOpen = false; panelOk = null; document.body.classList.remove('form'); $('panel').classList.remove('on'); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
$('panel').addEventListener('submit', e => { e.preventDefault(); const fn = panelOk; if (fn) fn($('p-a').value.trim(), $('p-b').value.trim()); });
$('p-no').onclick = closePanel;
function copy(text) {
  const fb = () => { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { /* shown on screen anyway */ } ta.remove(); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(fb); else fb(); } catch (e) { fb(); }
}
const BASE = location.origin + location.pathname.replace(/index\.html$/, '');
const friendLink = () => BASE + '#s=' + enc({ c: ST.carve || '', s: ST.seeds.slice(-60).map(s => [s.n, +s.x.toFixed(1), +s.z.toFixed(1)]) });
function showLink(title, link, note) {
  copy(link);
  openPanel({ title, text: note + '\n' + link, ok: '再复制一次', no: '好了', onOk: () => { copy(link); if (navigator.share) navigator.share({ url: link }).catch(() => {}); } });
}
$('share').onclick = () => showLink('带人来', friendLink(), '链接已复制。发给谁，谁就能进这片田；他们插的秧，会跟着回执链接回到你这里。');
function carvePanel() {
  openPanel({ title: '在这块石头上刻一行', a: { ph: '不超过二十四个字', max: 24, value: ST.carve }, ok: '刻下', onOk: a => {
    ST.carve = str(a, 24); save(); bell.setCarve(ST.carve); AU.click(); closePanel(); if (ST.carve) copy(friendLink());
    if (ST.carve) setTimeout(() => showLink('刻好了', friendLink(), '这行字已经铸在上面那口钟的背面。链接已复制，拿到的人绕到钟后面看得见。'), 500);
  } });
}
function plantPanel() {
  openPanel({ title: '在脚下插一蔸秧', a: { ph: '你的名字', max: 8 }, b: { ph: '留一句（可以不写）', max: 20 }, ok: '插下', onOk: (a, b) => {
    if (!a) { $('p-a').focus(); return; }
    let x = player.x, z = player.z; if (groundH(x, z) > -0.05) { x = S.bundle.x; z = S.bundle.z; }
    ST.mine = { n: str(a, 8), x: +x.toFixed(2), z: +z.toFixed(2), m: str(b, 20), t: Date.now() }; save();
    SEEDS.push(ST.mine); seedlings.set(SEEDS); S.bundle = null; seedlings.bundle.visible = false; syncGlints();
    water.ring(x, z, 0.16, 1.8); AU.plop(); closePanel(); copy(BASE + '#r=' + enc(ST.mine));
    setTimeout(() => showLink('插下了', BASE + '#r=' + enc(ST.mine), `把这蔸秧带给${OWNER_NAME || '他'}：链接已复制，发给他，这蔸秧就长进他的田里。`), 900);
  } });
}

// ------------------------------------------------------------ what can be touched
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const ray = { o: V3(0, 0, 0), d: V3(0, 0, 0) }, tmp = V3(0, 0, 0), tmp2 = V3(0, 0, 0);
function setRay(cx, cy) { tmp.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1, 0.5).unproject(camera); ray.o.copy(camera.position); ray.d.copy(tmp).sub(camera.position).normalize(); }
function sphereHit(c, r) { tmp.subVectors(c, ray.o); const b = tmp.dot(ray.d); if (b < 0) return -1; const d2 = tmp.lengthSq() - b * b; return d2 < r * r ? b : -1; }
function floorHit(max = 70) {      // march the ray down onto the ground / water
  if (ray.d.y > -0.01) return null;
  let t = 0.5;
  for (let i = 0; i < 90; i++) { const x = ray.o.x + ray.d.x * t, y = ray.o.y + ray.d.y * t, z = ray.o.z + ray.d.z * t, h = Math.max(groundH(x, z), 0); if (y <= h) return { x, z, y: h, t }; t += Math.max(0.25, (y - h) * 0.6); if (t > max) return null; }
  return null;
}
const TARGETS = [];
const target = (id, pos, r, act, on = () => true, reach = 4) => TARGETS.push({ id, pos, r, act, on, reach });
const up = () => !S.under, dn = () => S.under;
target('bell', V3(BELL.x, BELL.y + 0.48, BELL.z), 0.6, strike, up);
target('bell', V3(BELL.x, BELL.y - 0.35, BELL.z), 0.34, strike, up);
target('vine', V3(BELL.x + 0.12, BELL.y + BELL.h + 0.2, BELL.z + 0.1), 0.42, pullVine, up, 3.4);
target('vine', V3(BELL.x, BELL.y + BELL.h + 1.1, BELL.z), 0.4, pullVine, up, 3.4);
target('well', V3(WELL.x, well.top - 0.15, WELL.z), 0.86, tapWell, () => !S.under, 3.2);
target('coil', V3(WELL.x + WELL.r + 0.48, well.top - 0.5, WELL.z + 0.46), 0.36, tapCoil, up, 3.2);
target('bench', V3(BENCH.x, groundH(BENCH.x, BENCH.z) + 0.45, BENCH.z), 0.8, () => { S.sit = 1; }, up, 2.2);
STAKES.forEach(s => target('stake', V3(s.x, s.y, s.z), 0.34, () => { AU.thunk(); water.ring(s.x, s.z, 0.05, 1.5); }, up, 3));
const bundlePos = V3(0, 0.05, 0);
target('bundle', bundlePos, 0.55, plantPanel, () => !S.under && !!S.bundle, 4.5);
target('ustone', under.stonePos, 0.6, carvePanel, dn, 3.5);
target('urope', under.ropePos, 0.6, () => travel(false), dn, 3.5);
target('urope', V3(under.ropePos.x, under.ropePos.y + 1.6, under.ropePos.z), 0.6, () => travel(false), dn, 3.5);
target('ubell', V3(BELL.x, groundH(BELL.x, BELL.z) + 0.85, BELL.z), 0.62, underBellLines, dn, 3.5);
const mirrorBell = V3(BELL.x, -(BELL.y + 0.5), BELL.z);

function tap(cx, cy) {
  if (S.mode !== 'play') return;
  setRay(cx, cy);
  let best = null, bt = 1e9;
  for (const t of TARGETS) { if (!t.on()) continue; const h = sphereHit(t.pos, t.r); if (h >= 0 && h < bt) { bt = h; best = t; } }
  if (S.under) for (let i = 0; i < SEEDS.length; i++) { tmp2.set(SEEDS[i].x, 12.5, SEEDS[i].z); const h = sphereHit(tmp2, 1.3); if (h >= 0 && h < bt) { bt = h; best = { act: () => { const s = SEEDS[i]; say(s.m ? `${s.n}：${s.m}` : `${s.n} 来过，没有留话。`, 6); }, pos: null, reach: 1e9 }; } }
  const g = floorHit();
  if (best && (!g || bt < g.t + 0.5)) {
    if (!best.pos || Math.hypot(best.pos.x - player.x, best.pos.z - player.z) <= best.reach) best.act();
    else walkTo(best.pos.x, best.pos.z, best.reach * 0.62, best.act);
    return;
  }
  if (S.under) { if (g) walkTo(g.x, g.z, 0.3); return; }
  // the bell in the water
  if (camera.position.y > 0.2) {
    tmp.copy(mirrorBell).project(camera);
    if (tmp.z < 1 && Math.hypot((tmp.x * 0.5 + 0.5) * innerWidth - cx, (-tmp.y * 0.5 + 0.5) * innerHeight - cy) < (TOUCH ? 48 : 36) && g && g.y <= 0.001) { waterBell(g); return; }
  }
  if (!g) return;
  // flowers: shake a stem, pollen comes off
  const u = rimU(g.x, g.z);
  if (g.t < 7 && ((u > 1 && fieldKind(g.x, g.z) === 0) || nearStrip(g.x, g.z))) { pollen(g.x, g.y + 0.8, g.z); return; }
  walkTo(g.x, g.z, 0.25);
  if (g.y <= 0.001) water.ring(g.x, g.z, 0.045, 1.4);
}
function nearStrip(x, z) { const h = groundH(x, z); return h > 0.02 && h < 0.3 && Math.hypot(x, z) > 10 && (Math.abs(z - 37.4) < 1.6 || (x > 18 && x < 24 && z > 6 && z < 35)); }
function walkTo(x, z, stop, then) { player.auto = { x, z, stop, then: then || null, t: 0 }; S.sit = 0; }
function pollen(x, y, z) { AU.rustle(); for (let i = 0; i < 16; i++) parts.spawn(0, x + (Math.random() - 0.5) * 0.5, y + Math.random() * 0.4, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.7, 0.2 + Math.random() * 0.5, (Math.random() - 0.5) * 0.7, [1, 0.86, 0.25], 3 + Math.random() * 3, 1.6 + Math.random() * 1.4); }

// ---- the things themselves
function strike() {
  AU.bell(0.2); S.swingT = 0; S.swingA = 0.05; S.shake = 1; S.moonBob = 1;
  water.ring(BELL.x, BELL.z, 0.3, 7); S.pending.push({ t: S.t + 0.35, f: () => water.ring(BELL.x, BELL.z, 0.2, 7) }, { t: S.t + 0.7, f: () => water.ring(BELL.x, BELL.z, 0.12, 7) });
  const first = discover('bell');
  if (S.flipDir === 0 && !first) {
    if (S.flip < 0.5 && moonReady()) startFlip(1); else if (S.flip > 0.5) startFlip(-1);
  }
}
function startFlip(dir) { S.flipDir = dir; S.flipT = 0; AU.set('duck', 0.04); }
function endFlip() {
  const now = S.flipDir > 0; S.flipDir = 0; S.flip = now ? 1 : 0; ST.flipped = now; save(); AU.set('duck', 1); AU.set('insects', now ? 1 : 0);
  if (now && !ST.flipSaid) { ST.flipSaid = true; save(); say(LINES.flip, 6.5); }
  well.hung.visible = now; well.coil.scale.setScalar(now ? 0.72 : 1);
  if (now && !OWNER && !ST.mine) placeBundle(); else if (!now) { S.bundle = null; seedlings.bundle.visible = false; }
  syncGlints();
}
function placeBundle() {
  const s = Math.sin(player.yaw), c = Math.cos(player.yaw); let x = player.x - s * 2.6, z = player.z - c * 2.6;
  for (let i = 0; i < 30 && (groundH(x, z) > -0.08 || Math.hypot(x, z) > 40); i++) { const a = i * 2.4, r = 1.5 + i * 0.5; x = player.x + Math.sin(a) * r; z = player.z + Math.cos(a) * r; }
  S.bundle = { x, z }; bundlePos.set(x, 0.05, z); seedlings.bundle.position.set(x, 0, z); seedlings.bundle.visible = true; glints.move(GL.bundle, x, 0.12, z);
}
function pullVine() {
  S.vineT = 0; AU.twang();
  for (let i = 0; i < 7; i++) parts.spawn(1, bell.vineTip.x + (Math.random() - 0.5) * 0.5, bell.vineTip.y - 0.3 - Math.random() * 0.5, bell.vineTip.z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3, [0.62, 0.42, 0.9], 5 + Math.random() * 2, 240);
  ST.petals = Math.min(24, (ST.petals || 0) + 7);
  if (REVISIT && ST.pulled && !ST.found.vine2 && ST.found.vine) { ST.found.vine2 = 1; save(); say(LINES.vine2); } else discover('vine');
  ST.pulled = true; save();
}
function tapWell() {
  if (S.flip > 0.99 && S.flipDir === 0) {
    if (OWNER) { if (!ST.found.well2) { discover('well2'); return; } travel(true); return; }
    if (discover('well2')) return; AU.ropeThud(); say(LINES.rope); return;
  }
  const first = discover('well');
  const p = well.pebbles.find(o => o.visible);
  if (!first && p) { p.visible = false; ST.pebbles = (ST.pebbles || 0) + 1; save(); AU.click(); S.pending.push({ t: S.t + 2.7, f: () => AU.plop() }); } else if (!first) AU.drip();
}
function tapCoil() { if (S.flip > 0.99 && S.flipDir === 0) { tapWell(); return; } AU.ropeThud(); S.coilT = 0; }
function waterBell(g) { AU.bellFar(); water.ring(g.x, g.z, 0.1, 1.6); discover('wbell'); }
function underBellLines() {
  if (S.underSaid) { AU.click(); return; }
  S.underSaid = 1;
  for (const s of ['你不响的时候，水也没停过。', '上面的人看见的是晌午。这一面只有你下得来。', '上面那根藤，根在这一面。']) say(s, 5.4);
}
// down the well and back (owner only): the picture goes under water for a moment, never a hard cut
function travel(down) {
  if (S.mode !== 'play') return;
  S.mode = 'cine'; document.body.classList.add('cine'); player.auto = null; AU.sink(); AU.set('duck', 0.15);
  S.sinkT = 0; S.sinkDir = down ? -1 : 1;
  setTimeout(() => $('fade').classList.add('on'), 900);
  setTimeout(() => {
    setUnder(down);
    const a = 2.2; player.x = WELL.x + Math.sin(a) * 1.7; player.z = WELL.z + Math.cos(a) * 1.7; player.yaw = Math.atan2(player.x - BELL.x, player.z - BELL.z); player.pitch = down ? 0.12 : -0.05;
    player.y = groundH(player.x, player.z) + EYE; S.sinkT = -1;
    $('fade').classList.remove('on');
    setTimeout(() => { S.mode = 'play'; document.body.classList.remove('cine'); AU.set('duck', down ? 0.3 : 1); if (down) { ST.found.down = 1; save(); if (!SEEDS.length) say(LINES.noseed, 6); } }, 1300);
  }, 2400);
}
function setUnder(on) {
  S.under = on;
  plants.flowers.visible = !on; tree.leaves.visible = !on; bell.pivot.visible = !on; under.group.visible = on; seedlings.mesh.visible = !on; well.hung.visible = !on && S.flip > 0.99; well.coil.visible = !on;
  glints.truncate(GL_BASE);
  if (on) SEEDS.forEach(s => glints.add(s.x, 12.5, s.z, [1.8, 1.5, 0.9], 150, 0.25));
  AU.set('insects', on ? 0 : S.flip > 0.5 ? 1 : 0); AU.set('wind', on ? 0.25 : 1);
  syncGlints(); applyLook(); renderer.shadowMap.needsUpdate = true;
}

// ------------------------------------------------------------ walking
const SLIDE = [0, 0.45, -0.45, 0.9, -0.9, 1.3, -1.3, 1.5708, -1.5708];
const COLL = [[TREE.x, TREE.z, 1.42, 0], [WELL.x, WELL.z, WELL.r + 0.3, 0], [BENCH.x, BENCH.z, 0.62, 1], [BELL.x, BELL.z, 0.62, 2], [under.stonePos.x, under.stonePos.z, 0.55, 2]];   // last number: 0 both sides, 1 above only, 2 below only
function blocked(x, z) {
  for (const c of COLL) { if ((c[3] === 1 && S.under) || (c[3] === 2 && !S.under)) continue; const d1 = Math.hypot(x - c[0], z - c[1]); if (d1 < c[2] && d1 < Math.hypot(player.x - c[0], player.z - c[1]) - 1e-4) return true; }
  const u = rimU(x, z); if (u > 5.6 && u > rimU(player.x, player.z)) return true;      // deep in the rapeseed the bank is too steep: that is the edge
  return false;
}
function movePlayer(dt) {
  if (look.yaw || look.pitch) {
    const a = 1 - Math.exp(-dt * 28), dy = Math.abs(look.yaw) < 1e-4 ? look.yaw : look.yaw * a, dp = Math.abs(look.pitch) < 1e-4 ? look.pitch : look.pitch * a;
    player.yaw += dy; look.yaw -= dy; player.pitch = clamp(player.pitch + dp, -1.4, 1.45); look.pitch -= dp;
  }
  const jk = Math.min(1, dt * 14); joy.sx += (joy.x - joy.sx) * jk; joy.sy += (joy.y - joy.sy) * jk;
  if (Math.abs(joy.sx) < 0.002 && joy.x === 0) joy.sx = 0; if (Math.abs(joy.sy) < 0.002 && joy.y === 0) joy.sy = 0;
  if (joy.id !== null && S.t - look.t > 1.2) { const lim = player.pitch > 0.5 ? 0.5 : player.pitch < -0.55 ? -0.55 : player.pitch; player.pitch += (lim - player.pitch) * Math.min(1, dt * 1.1); }
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.sx;
  let mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.sy;
  let l = Math.hypot(mx, mz), vx = 0, vz = 0;
  const wet = !S.under && groundH(player.x, player.z) < -0.03;
  const u0 = rimU(player.x, player.z);
  const sp = (keys.ShiftLeft || keys.ShiftRight ? 7.4 : 4.3) * (wet ? 0.9 : 1);
  if (l > 0.05) {
    if (panelOpen) closePanel();
    player.auto = null; S.sit = 0;
    if (l > 1) { mx /= l; mz /= l; }
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    vx = (-s * mz + c * mx) * sp * dt; vz = (-c * mz - s * mx) * sp * dt;
  } else if (player.auto) {
    const a = player.auto, dx = a.x - player.x, dz = a.z - player.z, d = Math.hypot(dx, dz); a.t += dt;
    if (d <= a.stop || a.t > 30 || player.stuckT > 1.2) { const then = d <= a.stop + 0.6 ? a.then : null; player.auto = null; if (then) then(); }
    else {
      const k = Math.min(1, sp * dt / d); vx = dx * k; vz = dz * k; l = 1;
      if (S.t - look.t > 0.8) { let dy = Math.atan2(-dx, -dz) - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); player.yaw += clamp(dy, -1.5 * dt, 1.5 * dt); player.pitch += (PITCH0() - player.pitch) * Math.min(1, dt * 0.8); }
    }
  }
  player.speed = 0;
  if (l > 0.05) {
    // going up the bank through the flowers gets slower and slower; coming back is free
    let moved = false;
    for (const a of SLIDE) {
      const an = a * player.slide, ca = Math.cos(an), sa = Math.sin(an), k = Math.max(Math.cos(a), 0.4);
      let tx = (vx * ca - vz * sa) * k, tz = (vx * sa + vz * ca) * k;
      const u1 = rimU(player.x + tx, player.z + tz); if (u1 > u0 && u1 > 1.5) { const slow = 1 - 0.93 * ss(1.5, 5.6, u1); tx *= slow; tz *= slow; }
      if (!blocked(player.x + tx, player.z + tz)) { player.x += tx; player.z += tz; moved = true; player.speed = Math.hypot(tx, tz) / dt; if (a) player.slide = Math.sign(an); break; }
    }
    if (!moved || player.speed < 0.25) {
      player.stuckT += dt;
      if (player.stuckT > 3 && u0 < 4) { const r = Math.hypot(player.x, player.z) || 1; for (let k = 1; k < 8; k++) { const x = player.x - player.x / r * k * 0.5 + (k % 2 ? 0.6 : -0.6), z = player.z - player.z / r * k * 0.5; if (!blocked(x, z)) { player.x = x; player.z = z; break; } } player.stuckT = 0; }
    } else player.stuckT = 0;
    if (player.speed > 0.4) {
      player.bob += dt * player.speed * 1.5; S.stepT += dt * player.speed;
      if (S.stepT > 2.5) { S.stepT = 0; const w2 = !S.under && groundH(player.x, player.z) < -0.03; AU.step(w2); if (w2) water.ring(player.x, player.z, 0.085, 1.5); }
    }
  } else if (u0 > 3.2) { const r = Math.hypot(player.x, player.z); player.x -= player.x / r * 0.35 * dt; player.z -= player.z / r * 0.35 * dt; }   // set down again, gently
}
function placeCamera(dt) {
  const gy = groundH(player.x, player.z);
  let ty = gy + EYE - S.sit * 0.52;
  if (S.sinkT >= 0 && S.mode === 'cine') { S.sinkT += dt; ty += S.sinkDir * Math.min(2.2, S.sinkT * 0.95); }
  player.y += (ty - player.y) * Math.min(1, dt * (S.mode === 'cine' ? 3 : 8));
  camera.position.set(player.x, player.y + Math.sin(player.bob) * 0.018, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
}

// ------------------------------------------------------------ the world's side of it, every frame
const NUDGE_AFTER = OWNER ? 45 : 20, NUDGE_AMP = OWNER ? 0.085 : 0.15;
const SPOTS = [['bell', BELL.x, BELL.z], ['well', WELL.x, WELL.z], ['bench', BENCH.x, BENCH.z], ['star', STAR.x, STAR.z], ['vine', BELL.x, BELL.z], ['wbell', BELL.x + 1, BELL.z + 9]];   // the plain ones first, two by two
const SPOTS2 = [['inbell', BELL.x, BELL.z], ['carve', 0, 2.2], ['well2', WELL.x, WELL.z]];
function nudgeTarget() {
  if (S.under || S.flipDir) return null;
  let best = null, bd = 1e9;
  const see = (x, z) => { const d = Math.hypot(x - player.x, z - player.z); if (d < bd && d > 1.5) { bd = d; best = [x, z]; } };
  if (S.flip < 0.5) { if (moonReady()) return [BELL.x, BELL.z]; for (let tier = 0; tier < 3 && !best; tier++) for (let i = tier * 2; i < tier * 2 + 2; i++) if (!ST.found[SPOTS[i][0]]) see(SPOTS[i][1], SPOTS[i][2]); }
  else { for (const s of SPOTS2) if (!ST.found[s[0]]) see(s[1], s[2]); if (S.bundle) see(S.bundle.x, S.bundle.z); if (OWNER && ST.found.well2 && !ST.found.down) see(WELL.x, WELL.z); if (!best) for (const s of SPOTS) if (!ST.found[s[0]]) see(s[1], s[2]); }
  return best;
}
function nudge() {
  const t = nudgeTarget(); if (!t) return false;
  const dx = t[0] - player.x, dz = t[1] - player.z, d = Math.hypot(dx, dz) || 1;
  for (let i = 0; i < 3; i++) S.pending.push({ t: S.t + i * 0.55, f: () => water.ring(player.x, player.z, NUDGE_AMP * (1 - i * 0.22), 3.3, dx / d, dz / d, 0.84) });
  AU.lap(); S.lastNudge = { x: dx / d, z: dz / d, t: S.t };
  return true;
}
function worldStep(dt) {
  // pending little events
  for (let i = S.pending.length - 1; i >= 0; i--) if (S.pending[i].t <= S.t) { const f = S.pending[i].f; S.pending.splice(i, 1); f(); }
  const wet = !S.under && groundH(player.x, player.z) < -0.03, moving = player.speed > 0.3;
  // standing still: the water goes flat, and then you can see the night in it turning
  if (moving || S.mode !== 'play') S.stillT = 0; else S.stillT += dt;
  if (wet && S.stillT > 6 && !S.under && S.flipDir === 0) discover('still');
  S.stir += ((moving && wet ? 1 : 0) - S.stir) * Math.min(1, dt * (moving ? 6 : 1.2));
  const calm = ss(1.5, 5.5, S.stillT);
  water.U.uCalm.value = 1 - calm * 0.94; water.U.uFeet.value.set(player.x, player.z, S.stir);
  S.shake *= Math.pow(0.35, dt); water.U.uShake.value = S.shake;
  // the star that stays: stand on it and the whole sky is seen to turn about it
  const onStar = !S.under && Math.hypot(player.x - STAR.x, player.z - STAR.z) < 1.3;
  if (onStar && !ST.found.star) { discover('star'); S.pending.push({ t: S.t + 0.1, f: () => water.ring(STAR.x, STAR.z, 0.2, 1.4) }, { t: S.t + 0.8, f: () => water.ring(STAR.x, STAR.z, 0.14, 1.4) }); }
  const want = onStar ? 0.085 : calm > 0.5 ? 0.03 * calm : 0.0006;
  S.rotV += (want - S.rotV) * Math.min(1, dt * 0.8); S.rot += S.rotV * dt; G.uSkyRot.value = S.rot;
  // moon: one step up for each thing found
  const mt = moonTarget(); S.moonEl += clamp(mt - S.moonEl, -dt * 2.2, dt * 2.2);
  S.moonBob *= Math.pow(0.25, dt);
  const el = (S.moonEl + Math.sin(S.t * 5) * S.moonBob * 0.7 + S.moonBob * 1.3) * Math.PI / 180, az = SUN_AZ * Math.PI / 180;
  G.uMoonBot.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  G.uMoonPh.value = clamp(0.2 + (foundN() - 3) / 4 * 0.8, 0.2, 1);
  const ready = moonReady() && S.flip < 0.5 && !S.under;
  bell.under.intensity += ((ready ? 2.4 : 0) - bell.under.intensity) * Math.min(1, dt);
  AU.set('hum', ready ? 1 : 0);
  // turning over
  if (S.flipDir) { S.flipT += dt; const k = ss(0, 1, clamp(S.flipT / 8, 0, 1)); S.flip = S.flipDir > 0 ? k : 1 - k; if (S.flipT >= 8) endFlip(); }
  // bell swing, vine spring-back, rope
  S.swingT += dt; bell.pivot.rotation.x = Math.sin(S.swingT * 2.6) * S.swingA * Math.exp(-S.swingT * 0.35);
  bell.pull.rotation.x = Math.sin(S.swingT * 5.2) * S.swingA * 3 * Math.exp(-S.swingT * 0.8);
  S.vineT += dt; bell.vine.rotation.z = Math.sin(S.vineT * 11) * 0.09 * Math.exp(-S.vineT * 2.2); bell.vine.position.y = -0.05 * Math.exp(-S.vineT * 6);
  if (S.coilT != null) { S.coilT += dt; well.coil.rotation.y = Math.sin(S.coilT * 9) * 0.12 * Math.exp(-S.coilT * 2.5); }
  // the bench: stop there a moment and you sit
  const bd = Math.hypot(player.x - BENCH.x, player.z - BENCH.z);
  if (!S.under && bd < 1.7 && S.stillT > 0.9 && !S.sit) S.sit = 1;
  if (S.sit && (bd > 2.3 || S.under)) S.sit = 0;
  if (S.sit) { S.sitT += dt; if (S.sitT > 0.8) discover('bench'); if (S.t - look.t > 1 && S.sitT < 3) { let dy = Math.atan2(player.x, player.z) - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); player.yaw += dy * Math.min(1, dt * 1.6); } } else S.sitT = 0;
  // after the turn: inside the bell, the marks on the trunk
  if (S.flip > 0.99 && !S.under) {
    if (!ST.found.inbell && Math.hypot(player.x - BELL.x, player.z - BELL.z) < 0.75 && player.pitch > 0.75) { S.inbellT += dt; if (S.inbellT > 0.5) discover('inbell'); } else S.inbellT = 0;
    if (!ST.found.carve && player.z > 0.4 && Math.abs(player.x) < 1.5 && Math.hypot(player.x, player.z) < 3.1 && Math.cos(player.yaw) > 0.55) discover('carve');
  }
  // seedlings: come near one and it says whose it is
  S.seedT -= dt;
  if (S.seedT <= 0 && !S.under) { S.seedT = 0.35; let ni = -1; for (let i = 0; i < SEEDS.length; i++) if (Math.hypot(SEEDS[i].x - player.x, SEEDS[i].z - player.z) < 1.8) { ni = i; break; } if (ni !== S.seedNear) { S.seedNear = ni; if (ni >= 0) { const s = SEEDS[ni]; say(OWNER ? (s.m ? `${s.n}：${s.m}` : `${s.n} 插的。`) : `${s.n} 插的。`, 4.5); } } }
  if (S.bundle) { seedlings.bundle.position.y = Math.sin(S.t * 1.3) * 0.008; seedlings.bundle.rotation.y = S.t * 0.05; }
  // nothing found for a while: one soft ripple leaves your feet towards the nearest thing you have not met
  if (S.mode === 'play' && !panelOpen) {
    S.sinceFound += dt;
    const holdStill = S.stillT > 1.2 && !ST.found.still && wet;
    if (S.sinceFound > NUDGE_AFTER * (1 + Math.min(S.nudges, 2) * 0.25) && !holdStill) { if (nudge()) S.nudges++; S.sinceFound = 0; }
    // sound tells: a breath of the bell, a drip in the well, when you are near and have not met them
    S.tellT -= dt;
    if (S.tellT <= 0 && !S.under) { S.tellT = 6 + Math.random() * 5; if (!ST.found.bell && Math.hypot(player.x - BELL.x, player.z - BELL.z) < 16) AU.bellHint(); else if (!ST.found.well && Math.hypot(player.x - WELL.x, player.z - WELL.z) < 9) AU.drip(); }
    // 12:47 on the clock: the cord touches the bell by itself
    if (!S.noonDone && S.t > 3) { const d = new Date(); if ((d.getHours() === 12 && d.getMinutes() === 47) || QUERY.has('noon')) { S.noonDone = true; AU.bell(0.09); S.swingT = 0; S.swingA = 0.02; S.shake = 0.6; water.ring(BELL.x, BELL.z, 0.16, 7); say(LINES.noon, 7); } }
  }
  AU.set('wind', S.under ? 0.25 : 0.6 + 0.4 * ss(12, 2, Math.abs(rimU(player.x, player.z) - 2)));
  parts.update(dt, S.t);
  lineStep();
  AU.update();
}

// ------------------------------------------------------------ quality: phones walk down a ladder when frames run long
const TIERS = [{ pr: 1.5, dens: 1, mir: 0.5 }, { pr: 1.3, dens: 1, mir: 0.5 }, { pr: 1.15, dens: 0.8, mir: 0.42 }, { pr: 1.0, dens: 0.65, mir: 0.38 }, { pr: 0.85, dens: 0.5, mir: 0.33 }];
const Q = { tier: 0, ceil: 0, n: 0, sum: 0, sq: 0, skip: 0.8, good: 0, sinceUp: 99, long: 0, locked: QUERY.has('tier'), cap30: false };
function setTier(i) { i = clamp(i, 0, TIERS.length - 1); const t = TIERS[i]; Q.tier = i; pr = Math.min(PR_MAX, t.pr); mirScale = t.mir; plants.setDensity(t.dens); Q.skip = 0.5; Q.n = Q.sum = Q.sq = Q.long = 0; resize(); }
function adaptivePhone(dt) {
  if (Q.locked || document.hidden) return;
  if (dt > 0.09) { if (++Q.long < 4) return; Q.good = 0; if (Q.tier < TIERS.length - 1) setTier(Q.tier + 2); else Q.long = 0; return; }
  Q.long = 0;
  if (Q.skip > 0) { Q.skip -= dt; return; }
  Q.n++; Q.sum += dt; Q.sq += dt * dt;
  if (Q.n < 90 && Q.sum < 2) return;
  const avg = Q.sum / Q.n, sd = Math.sqrt(Math.max(0, Q.sq / Q.n - avg * avg)); Q.n = Q.sum = Q.sq = 0; Q.sinceUp++;
  if (avg > 0.031 && avg < 0.036 && sd < 0.0022 && Q.tier >= 2) { Q.cap30 = Q.locked = true; setTier(1); return; }      // Low Power Mode: pinned at 30, nothing to gain by giving up more
  if (avg > 0.0192) { if (Q.sinceUp <= 3) Q.ceil = Q.tier + 1; Q.good = 0; if (Q.tier < TIERS.length - 1) setTier(Q.tier + (avg > 0.028 ? 2 : 1)); }
  else if (avg < 0.0176) { if (++Q.good >= 14 && Q.tier > Q.ceil) { Q.good = 0; Q.sinceUp = 0; setTier(Q.tier - 1); } } else Q.good = 0;
}
let frames = 0, acc = 0, lastAdj = 0;
function adaptiveDesktop(dt, now) {
  frames++; acc += dt; if (frames < 40) return;
  const avg = acc / frames; frames = 0; acc = 0; if (now - lastAdj < 1500) return;
  let n = pr; if (avg > 0.034) n = Math.max(PR_MIN, pr * 0.8); else if (avg > 0.024) n = Math.max(PR_MIN, pr * 0.92); else if (avg < 0.0145) n = Math.min(PR_MAX, pr * 1.08);
  if (Math.abs(n - pr) > 0.02) { pr = n; lastAdj = now; resize(); }
}

// ------------------------------------------------------------ frame
const NORENDER = QUERY.has('norender'), SPEED = +QUERY.get('speed') || 1, CAP60 = TOUCH && !NORENDER;
const fwd = V3(0, 0, 0), rgt = V3(0, 0, 0);
function update(dt) {
  S.t += dt; G.uTime.value = S.t;
  if (S.mode === 'play') movePlayer(dt); else player.speed = 0;
  worldStep(dt);
  placeCamera(dt);
  applyLook();
}
function render() {
  camera.updateMatrixWorld();
  if (NORENDER) return;
  sky.position.copy(camera.position);
  camera.getWorldDirection(fwd); rgt.set(1, 0, 0).applyQuaternion(camera.quaternion);
  water.U.uCamF.value.set(fwd.x, fwd.z).normalize(); water.U.uCamR.value.set(rgt.x, rgt.z).normalize();
  if (!S.under) {
    // in the water the bell is seen swinging, slowly, though the one above hangs still
    const rx = bell.pivot.rotation.x; bell.pivot.rotation.x = 0; bell.pivot.rotation.z = Math.sin(S.t * 1.26) * 0.15; bell.pivot.updateMatrixWorld(true);
    const fc = plants.flowers.geometry.instanceCount; plants.flowers.geometry.instanceCount = Math.round(fc * 0.45);      // shapes only: fewer will do
    mirror.render(scene, camera);
    plants.flowers.geometry.instanceCount = fc;
    bell.pivot.rotation.z = 0; bell.pivot.rotation.x = rx; bell.pivot.updateMatrixWorld(true);
  }
  renderer.setRenderTarget(null); renderer.render(scene, camera);
}
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const raw = now - last;
  if (CAP60 && raw < 13.5) return;
  const dt = Math.min(0.1, raw / 1000); last = now;
  update(dt * SPEED); render();
  if (S.mode !== 'cover') { if (!LOW) adaptiveDesktop(dt, now); else adaptivePhone(raw / 1000); }
}

function enter() {
  if (S.mode !== 'cover') return;
  S.mode = 'play'; AU.start(); AU.set('insects', S.flip > 0.5 ? 1 : 0);
  player.pitch = PITCH0();
  $('cover').classList.add('off'); $('hud').classList.add('on');
  ST.visits++; save();
  if (S.flip > 0.99 && !OWNER && !ST.mine) { placeBundle(); syncGlints(); }
  if (arrived) setTimeout(() => say(arrived.m ? `${arrived.n} 插了一蔸秧：${arrived.m}` : `${arrived.n} 来插了一蔸秧。`, 7), 1500);
  else if (!OWNER) setTimeout(() => say(OWNER_NAME ? `这是 ${OWNER_NAME} 的田。` : '这是他的田。', 3.2), 900);
}
$('enter').onclick = enter;

// ------------------------------------------------------------ starting state
for (let i = 0; i < Math.min(4, ST.pebbles || 0); i++) well.pebbles[i].visible = false;
for (let i = 0; i < Math.min(24, ST.petals || 0); i++) parts.spawn(1, 5.5 + Math.sin(i * 2.1) * 2.6, 0.012, 9.5 + Math.cos(i * 1.7) * 1.6, 0, 0, 0, [0.62, 0.42, 0.9], 5.5, 240);
if (REVISIT && ST.pulled) bell.vine.scale.set(1.12, 1.0, 1.12);
S.moonEl = moonTarget();
if (S.flip > 0.5) { well.hung.visible = true; well.coil.scale.setScalar(0.72); }
syncGlints(); applyLook();
renderer.shadowMap.needsUpdate = true;

// ------------------------------------------------------------ stills (?shot=...)
function runShot() {
  $('cover').style.display = 'none'; if (QUERY.has('ui')) $('hud').classList.add('on');
  if (QUERY.has('cover')) { $('cover').style.display = ''; $('load').classList.add('done'); $('enter').disabled = false; $('enter').textContent = '进去'; $('hud').classList.remove('on'); }
  if (QUERY.has('say')) { lineEl.style.transition = 'none'; setLine(LINES[QUERY.get('say')] || QUERY.get('say')); lineEl.classList.add('on'); }
  const pn = QUERY.get('panel'); if (pn) { $('panel').style.transition = 'none'; if (pn === 'plant') plantPanel(); else if (pn === 'carve') carvePanel(); else showLink('插下了', BASE + '#r=' + enc({ n: '阿青', x: 6, z: 20, m: '你田里的水真凉', t: 1 }), '把这蔸秧带给他：链接已复制，发给他，这蔸秧就长进他的田里。'); }
  const lookAt = (px, py, pz, tx, ty, tz) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); };
  const nfound = +QUERY.get('found') || 0; CORE.slice(0, nfound).forEach(id => { ST.found[id] = 1; });
  if (QUERY.has('flip')) { S.flip = +QUERY.get('flip'); well.hung.visible = S.flip > 0.99; }
  for (let i = 0; i < (+QUERY.get('seeds') || 0); i++) { const a = i * 2.4, r = 5 + (i * 7.3) % 26; SEEDS.push({ n: ['阿青', '小满', '老周', '禾', '阿树', '三三', '北北'][i % 7], x: Math.sin(a) * r, z: Math.cos(a) * r + 4, m: i % 2 ? '' : '来过了', t: 0 }); }
  if (QUERY.has('seeds')) seedlings.set(SEEDS);
  S.moonEl = moonTarget(); S.t = 20; S.rot = 0.4;
  let cam = null;
  const shots = {
    spawn: () => { player.pitch = PITCH0(); },
    water: () => { cam = [1.5, 1.42, 31, 0.6, -3.4, 22]; for (let i = 0; i < 6; i++) water.ring(0.4 + i * 0.2, 22.5 + i * 0.95, 0.085, 1.5), S.t += 0.42; G.uTime.value = S.t; water.U.uFeet.value.set(1.4, 27.2, 1); S.stir = 1; S.shotFeet = [1.4, 27.2]; },
    still: () => { cam = [1.5, 1.42, 31, 0.6, -3.4, 22]; S.stillT = 9; },
    tree: () => { cam = [9.5, 1.5, 17, 1.2, 3.6, 1.5]; },
    bell: () => { cam = [5.6, 2.1, 8.3, BELL.x, BELL.y + 0.75, BELL.z]; },
    well: () => { cam = [WELL.x + 0.9, well.top + 1.05, WELL.z + 1.5, WELL.x - 0.1, well.top - 0.9, WELL.z - 0.1]; },
    wellfar: () => { cam = [WELL.x + 2.2, 1.8, WELL.z + 4.2, WELL.x, 0.6, WELL.z]; },
    flip: () => { S.flip = 1; well.hung.visible = true; cam = [1.5, 1.45, 30, 0.5, 5.6, 0]; },
    flipmid: () => { S.flip = 0.5; cam = [1.5, 1.45, 30, 0.5, 5.6, 0]; },
    under: () => { setUnder(true); cam = [BELL.x + 4.4, 2.0, BELL.z + 6.6, BELL.x - 1.2, 5.6, BELL.z - 3]; },
    seeds: () => { S.flip = 1; cam = [SEEDS[0].x + 1.2, 1.3, SEEDS[0].z + 2.4, SEEDS[0].x, 0.1, SEEDS[0].z]; },
    bench: () => { cam = [BENCH.x - 1.2, 1.45, BENCH.z + 0.9, 0, 4, 0]; },
    star: () => { cam = [STAR.x + 2.5, 1.42, STAR.z + 5, STAR.x, 0, STAR.z]; },
    east: () => { cam = [-20, 1.42, 24, 0, 5, 0]; },
    back: () => { cam = [6, 1.42, -30, 0, 5.5, 0]; },
    high: () => { cam = [8, 30, 70, 0, 0, 0]; },
    carve: () => { S.flip = 1; cam = [0.3, 2.2, 3.4, 0, 1.75, 0]; },
    inbell: () => { S.flip = 1; cam = [BELL.x + 0.05, groundH(BELL.x, BELL.z) + 1.58, BELL.z + 0.1, BELL.x, 9, BELL.z - 0.02]; },
    ubell: () => { setUnder(true); cam = [BELL.x + 1.5, 2.1, BELL.z + 1.9, BELL.x, 1.1, BELL.z]; },
  };
  (shots[SHOT] || shots.spawn)();
  const cv = QUERY.get('view'); if (cv) cam = cv.split(',').map(Number);
  S.mode = 'shot';
  let n = 0;
  const step = () => {
    const keepStill = S.stillT, keepStir = S.stir;
    update(0.016); S.stillT = keepStill; if (keepStir) { S.stir = keepStir; water.U.uFeet.value.set(S.shotFeet[0], S.shotFeet[1], keepStir); } if (keepStill) water.U.uCalm.value = 0.06;
    if (cam) lookAt(...cam); else placeCamera(1);
    renderer.shadowMap.needsUpdate = true;
    render();
    if (++n < 3) { requestAnimationFrame(step); return; }
    const url = canvas.toDataURL(QUERY.has('png') ? 'image/png' : 'image/jpeg', 0.93);
    if (QUERY.has('dom')) { const img = new Image(); img.src = url; img.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; canvas.replaceWith(img); renderer.forceContextLoss(); }
    window.SHOT = url;
  };
  requestAnimationFrame(step);
}

window.__w = { world, S, ST, G, player, joy, look, TARGETS, Q, TIERS, setTier, water, bell, well, OWNER, SEEDS, strike, tap, nudgeTarget, discover, travel, renderer, camera, info: renderer.info, moonReady, startFlip };
if (LOW && !SHOT) setTier(QUERY.has('tier') ? +QUERY.get('tier') : 0);
if (SHOT) { canvas.classList.add('on'); runShot(); }
else {
  await progress(0.92);
  placeCamera(1);
  if (!NORENDER) { try { if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 5000))]); else renderer.compile(scene, camera); } catch (e) { /* compiles on first draw instead */ } }
  await progress(1);
  last = performance.now();
  requestAnimationFrame(loop);
  requestAnimationFrame(() => { canvas.classList.add('on'); $('enter').disabled = false; $('enter').textContent = '进去'; $('load').classList.add('done'); window.__ready = true; console.log('ready in', Math.round(performance.now() - T0), 'ms'); });
}
