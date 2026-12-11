// Innerscape · 出水石 · a moss garden with one stone in it. Water comes out of the stone; where it runs, grey moss goes green. Wander; nothing tells you where to go.
import { THREE, QUERY, SHOT, TOUCH, LOW, G, EYE, SPAWN, GATE, R_FENCE, AZ, U, V, RIDGE_D, RIDGE_H, STREAMS, LUMP, EAVE, BASIN, OUTS, ROOT, GULLY, ST8, toWorld, toLocal, groundH, moundD, sunDir, clamp, ss, lerp, segD } from './core.js';
import { buildSky, buildRanges, buildHill, buildGround, buildShells, buildCushions, buildFence, makeWetMap, makeTextSheet, makeShadeMap } from './env.js';
import { buildStone, buildTree, buildBasinLeaves, buildLump, makeFlakes } from './stone.js';
import { buildStreams, buildPool, buildBead, buildPoints } from './water.js';
import * as AU from './audio.js';

const $ = id => document.getElementById(id);
if (TOUCH) document.body.classList.add('touch');
if (QUERY.get('hud') === '0') document.body.classList.add('nohud');

// ------------------------------------------------------------ who is this: the owner (a link with a key, remembered on this phone) or a friend
const cyrb = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
const OWNER_KEY_HASH = 'p3bytwqz94';
const FRESH = QUERY.has('fresh') || !!SHOT, LS_KEY = 'innerscape-stone';
const ST = Object.assign({ owner: false, found: {}, visits: 0, sun: false, cleared: 0, fill: 0, fur: [[], [], []], anchor: [-1, -1, -1], hands: [], petal: -1, words: ['', '', ''], hidden: null, eave: '', name: '', friends: [], mine: null, steamSaid: false },
  (() => { if (FRESH) return {}; try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch (e) { return {}; } })());
const save = () => { if (FRESH) return; try { localStorage.setItem(LS_KEY, JSON.stringify(ST)); } catch (e) { /* private mode */ } };
if (QUERY.get('k')) {
  if (cyrb(QUERY.get('k')) === OWNER_KEY_HASH) { ST.owner = true; save(); }
  try { const u = new URL(location.href); u.searchParams.delete('k'); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) { /* stays in the bar */ }      // so a screenshot does not carry the key
}
const OWNER = ST.owner && !QUERY.has('friend');
if (OWNER) document.body.classList.add('owner');
const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = s => { try { return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; } };
const hp = new URLSearchParams(location.hash.slice(1));
const SHARED = !OWNER && hp.get('s') ? dec(hp.get('s')) || {} : {}, RET = hp.get('r') ? dec(hp.get('r')) : null;
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
const num = (v, lim = 41) => clamp(+v || 0, -lim, lim);
const cleanPts = (a, max) => (Array.isArray(a) ? a : []).slice(0, max).filter(p => Array.isArray(p) && isFinite(+p[0]) && isFinite(+p[1])).map(p => [num(p[0]), num(p[1])]);
const cleanFriend = r => r && typeof r === 'object' && str(r.n, 8) ? { n: str(r.n, 8), m: str(r.m, 16), si: clamp(Math.floor(+r.si) || 0, 0, 2), f: cleanPts(r.f, 24), r: cleanPts(r.r, 40), h: Array.isArray(r.h) ? [num(r.h[0], 9), num(r.h[1], 9), +r.h[2] || 0] : null, p: r.p === 0 || r.p === 1 || r.p === 2 ? r.p : -1, t: +r.t || 0 } : null;
let arrived = null;      // a friend's traces that came back to the owner with this link
if (OWNER && RET) { const f = cleanFriend(RET); if (f && !ST.friends.some(o => o.n === f.n && o.m === f.m && o.t === f.t)) { f.t = f.t || Date.now(); ST.friends.push(f); if (ST.friends.length > 12) ST.friends.shift(); arrived = f; save(); } }
const FRIENDS = OWNER ? ST.friends : [];
const OWNER_NAME = str(SHARED.o, 8);
const T = OWNER ? '你' : '他';
const WORDS = (() => {
  const def = [`这水，${T}没跟谁借过`, '要绿的地方，比水多', '引到这头，那头就灰了'];
  if (OWNER) { const fm = FRIENDS.filter(f => f.m).slice(-3).reverse(); return def.map((d, i) => fm[i] ? { t: fm[i].m, by: fm[i].n } : { t: ST.words[i] || d, by: '' }); }
  const w = Array.isArray(SHARED.w) ? SHARED.w : []; return def.map((d, i) => ({ t: str(w[i], 12) || d, by: '' }));
})();
const HIDDEN = OWNER ? ST.hidden : (Array.isArray(SHARED.h) && str(SHARED.h[0], 12) ? { t: str(SHARED.h[0], 12), x: num(SHARED.h[1], 39), z: num(SHARED.h[2], 39) } : { t: '篱笆外面的，他也惦记过', x: GATE.x * 0.86 + 5.5, z: GATE.z * 0.86 - 4.5 });
const EAVE_TEXT = OWNER ? ST.eave : '一'.repeat(clamp(+SHARED.e || 7, 3, 12));
const LINES = {
  steps: '踩过的地方绿了。过一阵，又灰回去——',
  lead: '沟往哪开，我往哪走。出去了，就不回头——',
  lump: '今天，又冲走两指宽。',
  lump2: '这堆土，是他自己拍的。',
  fill: '按实了。漏掉的那一半，回水路上了——',
  knock: '实心的。满园子，硬的就这一块——',
  clear: '堵着的时候，三股都细——',
  petal: '三个口子，它只走得了一个——',
  root: '这条根横在水路上。水，先过它——',
  eave: OWNER ? (ST.eave ? '这一行，是你写的——' : '这一小块，水淋不到。你还没在这写过——') : '这里有人写过一行。抹过了——',
  hint: '他在篱笆那边，还埋了一句——',
  steam: '我刚被晒出来。',
  sun: '太阳到得晚。晒到的这几条，数得清了——',
  back: '最远那一截，晒回去了——',
};
const KEYS = [
  ['只有一块', '园里找不出第二块。你拿什么跟它比——'],
  ['水是它自己出的', '流了这么久，石头一分没小——'],
  ['三股，停不下', '堵上那会儿，三股都细。你试过的——'],
  ['要绿的地方比水多', '先绿哪条，今天你又选了一回——'],
  ['树长在它身上，先喝', '它开花，也落叶子堵你的石窝——'],
  ['垫着它的是一堆土', '石檐底下那一行是你写的。记得回去按两把——'],
  ['太阳后到', '它一来，你少绿几米。可三条水路，头一回数得清——'],
];
const CORE = ['steps', 'lead', 'word', 'fill', 'knock', 'clear', 'petal', 'root', 'eave'];
const foundN = () => CORE.reduce((n, k) => n + (ST.found[k] ? 1 : 0), 0);

// ------------------------------------------------------------ renderer
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!SHOT, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 4000);
camera.rotation.order = 'YXZ';
const PR_MAX = Math.min(window.devicePixelRatio || 1, 2), PR_MIN = Math.min(PR_MAX, 0.8);
let pr = SHOT ? +QUERY.get('pr') || 1 : Math.min(PR_MAX, LOW ? 1.5 : 2);
const portrait = () => innerWidth < innerHeight;
let world = null;
function resize() {
  const w = Math.max(2, Math.round(innerWidth * pr)), h = Math.max(2, Math.round(innerHeight * pr));
  renderer.setSize(w, h, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 68 : 56;
  camera.updateProjectionMatrix();
  if (world) world.points.U.uPx.value = h / 720;
}
let rszRaf = 0, rszT = 0;
function onResize() { if (!rszRaf) rszRaf = requestAnimationFrame(() => { rszRaf = 0; resize(); }); clearTimeout(rszT); rszT = setTimeout(resize, 380); }
addEventListener('resize', onResize); addEventListener('orientationchange', onResize);

// ------------------------------------------------------------ build (in slices, so the cover can paint between them)
const loadBar = document.querySelector('#load i');
const progress = f => { loadBar.style.transform = `scaleX(${f})`; return new Promise(r => SHOT ? r() : setTimeout(r, 0)); };
const T0 = performance.now();
resize();
const sky = buildSky(scene);
const ranges = buildRanges(scene);
await progress(0.1);
const hill = buildHill(scene);
await progress(0.2);
const wet = makeWetMap(), sheet = makeTextSheet();
const stone = buildStone(scene);
await progress(0.38);
const tree = buildTree(scene, stone);
const shade = makeShadeMap(stone.topAt, tree.blobs);
await progress(0.5);
const ground = buildGround(scene);
const shells = buildShells(scene);
await progress(0.6);
const cushions = buildCushions(scene, STREAMS.map(s => s.pts));
await progress(0.72);
const fence = buildFence(scene);
const leaves = buildBasinLeaves(scene, stone);
const lump = buildLump(scene);
const ribbons = buildStreams(scene, 3);
const basinPos = stone.surf(BASIN.a, BASIN.b);
const basinWater = buildPool(scene, basinPos.x, basinPos.y + 0.15, basinPos.z, BASIN.r * 0.92, 0.06);
const POOL = toWorld(5.05, -0.1);
const pool = buildPool(scene, POOL[0], groundH(POOL[0], POOL[1]) + 0.02, POOL[1], 0.62, 0.22, true);
const bead = buildBead(scene);
const points = buildPoints(scene);
const petals = makeFlakes(scene, 96, true);
world = { sky, ranges, hill, stone, tree, ground, shells, cushions, fence, leaves, lump, ribbons, bead, points, petals };
resize();
for (const k of (QUERY.get('hide') || '').split(',')) { const o = world[k]; if (o) (o.mesh || o).visible = false; if (k === 'ribbons') ribbons.forEach(r => { r.mesh.visible = false; }); if (k === 'pools') { pool.visible = false; } }
await progress(0.82);

// ------------------------------------------------------------ state
const S = { mode: 'cover', t: 0, el: 7, sunT: -1, flow: 0.55, fillK: 0, stepT: 0, feet: 0, dryPrints: 0, sinceFound: 0, nudges: 0, tellT: 4, stillT: 0, pending: [], paintT: 0, dirty: true, lead: null, steamT: 0, petalT: 3, rootT: 0, eaveT: 0, clackT: 5, birdT: 2, routeD: 0, myFur: 0, friendNear: -1, friendT: 0, hiddenSaid: false, shown: [0, 0, 0, 0], shownTo: [0, 0, 0, 0], sheetT: 0 };
const player = { x: SPAWN.x, z: SPAWN.z, y: groundH(SPAWN.x, SPAWN.z) + EYE, yaw: Math.atan2(SPAWN.x, SPAWN.z), pitch: 0, bob: 0, speed: 0, slide: 1, stuckT: 0, auto: null };
const PITCH0 = () => (portrait() ? 0.1 : 0.04);
const keys = {}, joy = { id: null, x: 0, y: 0, sx: 0, sy: 0, cx: 0, cy: 0 }, look = { yaw: 0, pitch: 0, t: -9 };
const ROUTE = [[+SPAWN.x.toFixed(1), +SPAWN.z.toFixed(1)]], PRINTS = [];
// the owner's furrows are part of the garden a friend walks into
if (!OWNER && Array.isArray(SHARED.f) && !ST.fur.some(f => f.length)) for (let i = 0; i < 3; i++) { const f = cleanPts(SHARED.f[i], 24); if (f.length > 1) { ST.fur[i] = f; ST.anchor[i] = clamp(Math.round(+((SHARED.a || [])[i]) || 0), 4, STREAMS[i].pts.length - 1); } }
const OWN_FUR = ST.fur.map(f => f.length);      // how much of each furrow was here before this visitor drew anything

// ---- the three runs: each is its worn path, cut short where a furrow was led off, plus the furrow
const RUN = STREAMS.map((s, i) => ({ i, base: s.base, pts: s.pts, reach: 0, target: 0 }));
function rebuildRun(i) {
  const s = STREAMS[i], f = ST.fur[i], run = RUN[i];
  if (f.length && ST.anchor[i] >= 0) { run.pts = s.pts.slice(0, ST.anchor[i] + 1).concat(f); run.furLen = f.length * 0.5; } else { run.pts = s.pts; run.furLen = 0; }
  ribbons[i].set(run.pts); S.dirty = true;
}
const FLOWK = [0.8, 0.87, 0.94, 1];
function natural(i) { return STREAMS[i].base * FLOWK[ST.cleared] * (i === 1 ? lerp(0.5, 1, S.fillK) : 1) * (1 - 0.09 * G.uGlow.value); }
function targets() {
  for (const run of RUN) {
    let others = 0; for (const o of RUN) if (o !== run) others += o.furLen || 0;
    const anchorS = ST.anchor[run.i] * 0.5, len = (run.pts.length - 1) * 0.5;
    run.target = clamp((run.furLen ? Math.min(natural(run.i), anchorS) + run.furLen : natural(run.i)) - others * 0.5, 3, len);
  }
}
const at = (pts, s, out) => { const k = clamp(s * 2, 0, pts.length - 1.001), i = Math.floor(k), f = k - i; out[0] = lerp(pts[i][0], pts[i + 1][0], f); out[1] = lerp(pts[i][1], pts[i + 1][1], f); out[2] = pts[i + 1][0] - pts[i][0]; out[3] = pts[i + 1][1] - pts[i][1]; return out; };
const bandW = (s, reach) => lerp(2.1, 0.95, clamp(s / 28, 0, 1)) * (0.78 + 0.22 * S.flow) * ss(reach + 0.2, reach - 1.6, s) + 0.1;
const _a = [0, 0, 0, 0];
// how near is running water? (and which run)
function waterNear(x, z) {
  let best = 1e9, bi = -1, bs = 0;
  for (const run of RUN) { const n = Math.min(run.pts.length - 1, Math.ceil(run.reach * 2)); for (let k = 0; k <= n; k += 1) { const p = run.pts[k], d = (p[0] - x) * (p[0] - x) + (p[1] - z) * (p[1] - z); if (d < best) { best = d; bi = run.i; bs = k * 0.5; } } }
  return [Math.sqrt(best), bi, bs];
}
function wetAt(x, z) { const w = waterNear(x, z); if (w[1] < 0) return 0; const half = bandW(w[2], RUN[w[1]].reach) * 0.42; return w[0] < half ? 1 : 0; }

// ---- writing in the moss: three that anyone who leads water there can read, and one put somewhere on purpose
const tipA0 = at(STREAMS[0].pts, STREAMS[0].base * FLOWK[0], [0, 0, 0, 0]);
const PATCH = (() => {
  const out = [], mk = (x, z, ux, uz, w) => out.push({ x, z, ux, uz, t: w.t, by: w.by });
  { const h = Math.atan2(tipA0[3], tipA0[2]) - 1.0, ux = Math.cos(h), uz = Math.sin(h); mk(tipA0[0] + ux * 4.4, tipA0[1] + uz * 4.4, ux, uz, WORDS[0]); }
  for (const [si, s, side, k] of [[1, 16.5, 1, 1], [2, 25, -1, 2]]) { const p = at(STREAMS[si].pts, s, [0, 0, 0, 0]), l = Math.hypot(p[2], p[3]), nx = -p[3] / l * side, nz = p[2] / l * side; mk(p[0] + nx * 1.5, p[1] + nz * 1.5, nx, nz, WORDS[k]); }
  if (HIDDEN) { const l = Math.hypot(HIDDEN.x, HIDDEN.z) || 1; mk(HIDDEN.x, HIDDEN.z, HIDDEN.x / l, HIDDEN.z / l, { t: HIDDEN.t, by: '' }); } else mk(999, 999, 1, 0, { t: '', by: '' });
  return out;
})();
function setPatch(i) { const p = PATCH[i]; G.uPatch.value[i].set(p.x, p.z, -p.uz, p.ux); G.uPatchK.value[i].set(S.shown[i], p.t ? 1 : 0); sheet.set(i, p.t, p.by ? '— ' + p.by : ''); }
for (let i = 0; i < 4; i++) setPatch(i);
sheet.set(4, EAVE_TEXT);
ground.U.uEave.value.set(EAVE.x, EAVE.z, U[0], U[1]); ground.U.uEaveK.value.set(EAVE_TEXT ? 1 : 0, OWNER ? 0 : 1);
ground.U.uLump.value.set(LUMP.x, LUMP.z, 1);
const STUB = (() => { const p = PATCH[0], l = Math.hypot(p.x - tipA0[0], p.z - tipA0[1]), dx = (p.x - tipA0[0]) / l, dz = (p.z - tipA0[1]) / l; return [[tipA0[0] + dx * 0.25, tipA0[1] + dz * 0.25], [tipA0[0] + dx * 0.55, tipA0[1] + dz * 0.55], [tipA0[0] + dx * 0.85, tipA0[1] + dz * 0.85]]; })();

// ---- hand prints on the mound
function syncHands() {
  const H = ground.U.uHands.value; let k = 0;
  for (const h of ST.hands.slice(-5)) H[k++].set(h[0], h[1], h[2], 0.95);
  for (const f of FRIENDS) if (f.h && k < 8) H[k++].set(f.h[0], f.h[1], f.h[2], 0.6);
  for (; k < 8; k++) H[k].set(999, 999, 0, 0);
}
syncHands();

// ---- painting the wet map
function paint() {
  wet.begin();
  for (const run of RUN) {
    if (run.reach > 0.3) wet.band(run.pts, 0, run.reach, bandW(0, 99), bandW(run.reach, 99) * 0.8, false);
    wet.groove(run.pts, 0, run.furLen ? (run.pts.length - 1) * 0.5 : run.reach + 0.2, 0.24);
  }
  wet.groove(STUB, 0, 1, 0.13);
  for (const f of FRIENDS) { if (f.f.length > 1) { wet.band(f.f, 0, (f.f.length - 1) * 0.5, 0.8, 0.5, true); wet.groove(f.f, 0, (f.f.length - 1) * 0.5, 0.12); } for (const p of f.r) wet.blob(p[0], p[1], 0.3, 0.42, true); }
  for (const p of PRINTS) { const age = S.t - p[2]; wet.blob(p[0], p[1], 0.3, clamp((40 - age) / 9, 0, 1), false); }
  wet.end(); S.dirty = false; S.paintT = 0;
}

// ---- starting state
for (let i = 0; i < 3; i++) rebuildRun(i);
S.fillK = ST.fill / 5; ST8.fill = S.fillK; G.uFill.value = S.fillK;
S.flow = [0.5, 0.66, 0.82, 1][ST.cleared]; G.uFlow.value = S.flow;
leaves.set(ST.cleared); lump.set(S.fillK);
if (ST.sun) S.el = 15;
targets(); for (const r of RUN) r.reach = r.target;
const restPetals = [];      // petals that were sent out and stayed where the water ends
const rest = (si, mine, name) => { if (mine) { const k = restPetals.findIndex(p => p.mine); if (k >= 0) restPetals.splice(k, 1); } restPetals.push({ si, mine, name }); };
if (ST.petal >= 0) rest(ST.petal, true, '');
for (const f of FRIENDS) if (f.p >= 0) rest(f.p, false, f.n);

// ------------------------------------------------------------ line of text on screen
const lineEl = $('line'), lineQ = []; let lineT = 0;
function setLine(text) { if (text.endsWith('——')) { lineEl.textContent = text.slice(0, -2); const tail = document.createElement('span'); tail.textContent = '——'; tail.style.opacity = '.55'; lineEl.appendChild(tail); } else lineEl.textContent = text; }
function say(text, dur = 5.2) { if (!text) return; lineQ.push([text, dur]); if (lineQ.length > 3) lineQ.splice(0, lineQ.length - 3); }
function lineStep(dt) {
  if (lineT > 0) { lineT -= dt; if (lineT <= 0) { lineEl.classList.remove('on'); lineT = -1.3; } } else if (lineT < 0) { lineT = Math.min(0, lineT + dt); }
  else if (lineQ.length) { const [t, d] = lineQ.shift(); setLine(t); lineEl.classList.add('on'); lineT = d; }
}
const sunReady = () => !ST.sun && S.sunT < 0 && foundN() >= 3;
function discover(id, line) {
  if (ST.found[id]) return false;
  ST.found[id] = 1; S.sinceFound = 0; S.nudges = 0; save();
  say(line === undefined ? LINES[id] : line);
  return true;
}

// ------------------------------------------------------------ light: one thing changes all morning, the height of the sun
const TAN = d => Math.tan(d * Math.PI / 180);
function applyLook() {
  const el = S.el, glow = ss(8.6, 14.6, el);
  G.uSun.value.copy(sunDir(el));
  G.uTermK.value = TAN(el); G.uTermH.value = RIDGE_H - RIDGE_D * TAN(el);
  G.uGlow.value = glow;
  G.uSunC.value.set(2.8, 2.3 + 0.1 * glow, 1.62 + 0.3 * glow);
  G.uAmbT.value.set(lerp(0.54, 0.58, glow), lerp(0.66, 0.68, glow), lerp(0.86, 0.86, glow));
  G.uAmbB.value.set(lerp(0.33, 0.42, glow), lerp(0.35, 0.41, glow), lerp(0.25, 0.25, glow));
  G.uFogC.value.set(lerp(0.76, 0.86, glow), lerp(0.83, 0.85, glow), lerp(0.89, 0.84, glow));
  renderer.toneMappingExposure = lerp(0.92, 0.8, glow);
  shade.bake(el);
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
  else if (!S.lead && leadHit(e.clientX, e.clientY, false)) p.mode = 'lead';      // a finger put down on the front of a run: the only drag that is not a turn of the head
  ptr.set(e.pointerId, p);
});
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (p.mode === 'joy') joyMove(e);
  else if (p.mode === 'lead') leadMove(e.clientX, e.clientY);
  else if (e.pointerType === 'touch' || (TOUCH && e.pointerType !== 'mouse')) { const k = portrait() ? 0.0038 : 0.0034; look.yaw -= dx * k; look.pitch -= dy * k * 0.8; look.t = S.t; }
  else { const k = 0.0034 * (camera.fov / 58); player.yaw -= dx * k; player.pitch = clamp(player.pitch - dy * k, -1.4, 1.45); look.t = S.t; }
});
function endPtr(e) {
  const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId);
  const wasTap = Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 9 && performance.now() - p.t < 400;
  if (p.mode === 'lead') { leadEnd(); if (!wasTap) return; }
  if (p.mode === 'joy') { const quick = !joy.moved && wasTap; joy.id = null; joy.x = joy.y = 0; joyK.style.transform = ''; joyEl.style.transform = ''; joyEl.classList.remove('act'); if (!quick) return; }
  if (wasTap && e.type !== 'pointercancel') tap(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('lostpointercapture', endPtr);
function dropPointers() { ptr.clear(); if (S.lead) leadEnd(); joy.id = null; joy.x = joy.y = joy.sx = joy.sy = 0; joyK.style.transform = ''; joyEl.style.transform = ''; joyEl.classList.remove('act'); }
const np = { passive: false };
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault(), np);
document.addEventListener('touchmove', e => { if (e.target.tagName !== 'INPUT' && !(e.target.closest && e.target.closest('#rv'))) e.preventDefault(); }, np);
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
const FIELDS = ['p-a', 'p-b', 'p-c', 'p-d'];
function openPanel(o) {
  panelOpen = true; panelOk = o.onOk; document.body.classList.add('form');
  $('p-title').textContent = o.title || ''; $('p-text').textContent = o.text || ''; $('p-text').style.display = o.text ? '' : 'none';
  FIELDS.forEach((id, i) => { const el = $(id), f = (o.f || [])[i]; el.style.display = f ? '' : 'none'; if (f) { el.value = f.value || ''; el.placeholder = f.ph; el.maxLength = f.max; } });
  $('p-ok').textContent = o.ok || '好'; $('p-no').textContent = o.no || '算了'; $('p-no').style.display = o.no === '' ? 'none' : '';
  $('panel').classList.add('on'); for (const k in keys) keys[k] = false; dropPointers();
}
function closePanel() { panelOpen = false; panelOk = null; document.body.classList.remove('form'); $('panel').classList.remove('on'); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
$('panel').addEventListener('submit', e => { e.preventDefault(); const fn = panelOk; if (fn) fn(...FIELDS.map(id => $(id).value.trim())); });
$('p-no').onclick = closePanel;
function copy(text) {
  const fb = () => { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { /* shown on screen anyway */ } ta.remove(); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(fb); else fb(); } catch (e) { fb(); }
}
const BASE = location.origin + location.pathname.replace(/index\.html$/, '');
const r1 = v => +(+v).toFixed(1);
// what a friend is handed: a name, the lines, the furrows. Never the key, the date, or what is written under the stone (only how long it is)
const friendLink = () => BASE + '#s=' + enc({ o: ST.name || '', w: ST.words, h: ST.hidden ? [ST.hidden.t, r1(ST.hidden.x), r1(ST.hidden.z)] : 0, e: Array.from(ST.eave || '').length, f: ST.fur.map(f => f.slice(0, 24).map(p => [r1(p[0]), r1(p[1])])), a: ST.anchor });
function showLink(title, link, note) {
  copy(link);
  openPanel({ title, text: note + '\n' + link, ok: '再复制一次', no: '好了', onOk: () => { copy(link); if (navigator.share) navigator.share({ url: link }).catch(() => {}); } });
}
$('share').onclick = () => { closeSheet(); if (!ST.name) { writePanel(true); return; } showLink('带人来', friendLink(), '链接已复制。里面没有你的生日。谁拿到，谁就能进这座园子；他们留下的东西，要他们把回执链接发还给你，你才看得到。'); };
function writePanel(thenShare) {
  openPanel({ title: '留给来的人', f: [{ ph: '园子叫谁的（你的名字）', max: 8, value: ST.name }, { ph: '苔里的第一句（十二字内）', max: 12, value: ST.words[0] }, { ph: '第二句', max: 12, value: ST.words[1] }, { ph: '第三句', max: 12, value: ST.words[2] }], ok: thenShare ? '好，生成链接' : '留下', no: OWNER && !thenShare ? '在脚下藏一句' : '算了', onOk: (a, b, c, d) => {
    ST.name = str(a, 8); ST.words = [str(b, 12), str(c, 12), str(d, 12)]; save(); AU.click(); closePanel();
    for (let i = 0; i < 3; i++) if (!WORDS[i].by) { PATCH[i].t = ST.words[i] || WORDS[i].t; setPatch(i); }
    if (thenShare) setTimeout(() => showLink('带人来', friendLink(), '链接已复制。里面没有你的生日。他们留下的东西，要他们把回执链接发还给你，你才看得到。'), 350);
  } });
  if (OWNER && !thenShare) $('p-no').onclick = () => { $('p-no').onclick = closePanel; hidePanel(); };
}
function hidePanel() {
  openPanel({ title: '在脚下的苔里藏一句', text: '没有人会被告诉它在哪。水引到这里，才看得见。', f: [{ ph: '十二字内', max: 12, value: ST.hidden ? ST.hidden.t : '' }], ok: '藏下', onOk: a => {
    const t = str(a, 12); ST.hidden = t ? { t, x: r1(player.x), z: r1(player.z) } : null; save(); AU.click(); closePanel();
    if (t) { const l = Math.hypot(player.x, player.z) || 1; Object.assign(PATCH[3], { x: player.x, z: player.z, ux: player.x / l, uz: player.z / l, t }); S.shown[3] = S.shownTo[3] = 0; setPatch(3); }
  } });
}
$('write').onclick = () => { closeSheet(); $('p-no').onclick = closePanel; writePanel(false); };
function eavePanel() {
  openPanel({ title: '在这块干土上写一行', text: '托着你的，是谁，是什么。只有你读得到；别人只看得出这里写过。', f: [{ ph: '十二字内', max: 12, value: ST.eave }], ok: '写下', onOk: a => { ST.eave = str(a, 12); save(); sheet.set(4, ST.eave); ground.U.uEaveK.value.x = ST.eave ? 1 : 0; AU.pat(); closePanel(); } });
}
function leavePanel() {
  closeSheet();
  openPanel({ title: `留一句，带回去给${OWNER_NAME || '他'}`, f: [{ ph: '你的名字', max: 8, value: ST.mine ? ST.mine.n : '' }, { ph: '一句话（十六字内，可以不写）', max: 16, value: ST.mine ? ST.mine.m : '' }], ok: '生成回执链接', onOk: (a, b) => {
    if (!a) { $('p-a').focus(); return; }
    let si = 0, f = [];
    for (let i = 0; i < 3; i++) { const mine = ST.fur[i].slice(OWN_FUR[i]); if (mine.length > f.length) { f = mine; si = i; } }
    const step = Math.max(1, Math.ceil(ROUTE.length / 40)), h = ST.hands.length ? ST.hands[ST.hands.length - 1] : null;
    ST.mine = { n: str(a, 8), m: str(b, 16), si, f: f.slice(0, 24).map(p => [r1(p[0]), r1(p[1])]), r: ROUTE.filter((_, i) => i % step === 0).slice(0, 40), h: h ? [r1(h[0]), r1(h[1]), +h[2].toFixed(2)] : 0, p: ST.petal, t: Date.now() }; save();
    closePanel(); const link = BASE + '#r=' + enc(ST.mine);
    setTimeout(() => showLink('带回去', link, `链接已复制。发给${OWNER_NAME || '他'}，他才看得到：你划的沟、走过的地方、按的手印、推的那片花瓣，和这句话。`), 350);
  } });
}

// ------------------------------------------------------------ the sheet at the end: seven plain facts. The owner can open each; a friend is handed a way to send something back
function openSheet() {
  const rv = $('rv'); rv.textContent = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; rv.appendChild(e); return e; };
  for (const [k, d] of KEYS) {
    if (OWNER) { const b = el('button', 'k', k), dd = el('div', 'd', d); b.onclick = () => { dd.classList.toggle('on'); AU.click(); }; }
    else el('div', 'k', k);
  }
  if (OWNER) {
    if (FRIENDS.length) { const tr = el('div', 'tr'); tr.textContent = FRIENDS.map(f => `${f.n}：${[f.f.length > 1 ? '划了一道沟' : '', f.h ? '按了一个手印' : '', f.p >= 0 ? '推了一片花瓣' : '', f.m ? `「${f.m}」` : ''].filter(Boolean).join('，') || '来过'}`).join('\n'); tr.style.whiteSpace = 'pre-line'; }
    el('div', 'q', '这一处，你想带谁来看？');
  } else {
    el('div', 'who', `这是${OWNER_NAME || '他'}的园子。`);
    const b = el('button', 'big', `把你留下的带回去给${OWNER_NAME || '他'}`); b.onclick = leavePanel;
    el('div', 'note', '发给他，他才看得到。');
    el('div', 'q', '你那座园子里，会是一块什么？');
  }
  const x = el('button', 'x', '回园子'); x.onclick = closeSheet;
  $('reveal').classList.add('on'); document.body.classList.add('cine'); dropPointers(); S.mode = 'sheet';
}
function closeSheet() { if (S.mode !== 'sheet') return; $('reveal').classList.remove('on'); document.body.classList.remove('cine'); S.mode = 'play'; }
$('sheet').onclick = openSheet;

// ------------------------------------------------------------ what can be touched
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const ray = { o: V3(0, 0, 0), d: V3(0, 0, 0) }, tmp = V3(0, 0, 0), tmp2 = V3(0, 0, 0);
const caster = new THREE.Raycaster();
function setRay(cx, cy) { tmp.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1, 0.5).unproject(camera); ray.o.copy(camera.position); ray.d.copy(tmp).sub(camera.position).normalize(); }
function sphereHit(c, r) { tmp.subVectors(c, ray.o); const b = tmp.dot(ray.d); if (b < 0) return -1; const d2 = tmp.lengthSq() - b * b; return d2 < r * r ? b : -1; }
function floorHit(max = 60) {
  if (ray.d.y > -0.01) return null;
  let t = 0.4;
  for (let i = 0; i < 90; i++) { const x = ray.o.x + ray.d.x * t, y = ray.o.y + ray.d.y * t, z = ray.o.z + ray.d.z * t, h = groundH(x, z); if (y <= h) return { x, z, y: h, t }; t += Math.max(0.2, (y - h) * 0.6); if (t > max) return null; }
  return null;
}
function stoneHit() { caster.ray.origin.copy(ray.o); caster.ray.direction.copy(ray.d); caster.far = 60; const h = caster.intersectObject(stone.mesh, false); return h.length ? h[0] : null; }
const LUMP_POS = V3(LUMP.x, groundH(LUMP.x, LUMP.z) + 0.1, LUMP.z), BASIN_POS = V3(basinPos.x, basinPos.y + 0.15, basinPos.z), EAVE_POS = V3(EAVE.x, groundH(EAVE.x, EAVE.z), EAVE.z);
const ROOT_POS = stone.surf(ROOT[1][0], ROOT[1][1], 0.1);
const BASIN_STAND = (() => { let a = 7; while (a > 3.6 && !stone.solidAt(...toWorld(a - 0.1, -0.1))) a -= 0.1; const w = toWorld(a + 0.08, -0.1); return V3(w[0], 0, w[1]); })();      // as near the basin as the stone lets you stand
const TARGETS = [
  { id: 'lump', pos: LUMP_POS, r: 0.5, act: pressLump, on: () => ST.fill < 5, reach: 2.6 },
  { id: 'basin', pos: BASIN_POS, r: 0.6, act: tapBasin, on: () => true, reach: 2.9, stand: BASIN_STAND },
  { id: 'eave', pos: EAVE_POS, r: 0.6, act: () => { if (OWNER) eavePanel(); }, on: () => OWNER, reach: 2.6 },
];
let tapXY = [0, 0];
function tap(cx, cy) {
  if (S.mode !== 'play') return;
  setRay(cx, cy); tapXY = [cx, cy];
  let best = null, bt = 1e9;
  for (const t of TARGETS) { if (!t.on()) continue; const h = sphereHit(t.pos, t.r * (TOUCH ? 1.25 : 1)); if (h >= 0 && h < bt) { bt = h; best = t; } }
  const sh = stoneHit(), g = floorHit();
  if (best && (!g || bt < g.t + 0.6) && (!sh || bt < sh.distance + 0.7)) {
    const sp = best.stand || best.pos;
    if (Math.hypot(best.pos.x - player.x, best.pos.z - player.z) <= best.reach) best.act();
    else walkTo(sp.x, sp.z, best.stand ? 0.3 : best.reach * 0.62, best.act);
    return;
  }
  if (sh && (!g || sh.distance < g.t)) {      // the stone: knock on it
    const p = sh.point, d = Math.hypot(p.x - player.x, p.z - player.z);
    if (d <= 3.4) knock(p); else walkTo(p.x, p.z, 2.4, () => knock(p));
    return;
  }
  if (g && Math.hypot(g.x, g.z) < R_FENCE - 0.6) walkTo(g.x, g.z, 0.25);
}
function walkTo(x, z, stop, then) { player.auto = { x, z, stop, then: then || null, t: 0 }; }
function knock(p) { AU.knock(); stone.U.uKnock.value.set(p.x, p.y, p.z, S.t); discover('knock'); }
function pressLump() {
  if (ST.fill >= 5) return;
  ST.fill++; AU.pat();
  const t = 0.12 + ST.fill * 0.16, hx = lerp(GULLY[0], GULLY[2], t) + (Math.random() - 0.5) * 0.12, hz = lerp(GULLY[1], GULLY[3], t) + (Math.random() - 0.5) * 0.12;
  ST.hands.push([r1(hx), r1(hz) + (Math.random() - 0.5) * 0.08, +(Math.atan2(GULLY[2] - GULLY[0], GULLY[3] - GULLY[1]) + 1.2 + (Math.random() - 0.5) * 0.9).toFixed(2)]); if (ST.hands.length > 6) ST.hands.shift();
  syncHands(); save();
  if (ST.fill === 1) say(LINES.lump, 4.2); else if (ST.fill === 3 && !OWNER) say(LINES.lump2, 4.2);
  if (ST.fill >= 5) { discover('fill'); AU.gurgle(); }
}
function tapBasin() {
  if (ST.cleared < 3) {
    ST.cleared++; AU.leaves(); save();
    const dx = BASIN_POS.x - player.x, dz = BASIN_POS.z - player.z, l = Math.hypot(dx, dz) || 1;
    leaves.scoop(ST.cleared, -dz / l * (ST.cleared % 2 ? 1 : -1), dx / l * (ST.cleared % 2 ? 1 : -1));
    if (ST.cleared >= 3) { AU.rush(); discover('clear'); S.petalT = 1.2; }
    return;
  }
  // a petal turning in the basin: push it at one of the three gaps
  const pt = FLOAT.find(p => p.stage === 0); if (!pt) return;
  setRay(tapXY[0], tapXY[1]); const sh = stoneHit(); let k = 0;
  if (sh) { const l = toLocal(sh.point.x, sh.point.z), an = Math.atan2(l[1] - BASIN.b, l[0] - BASIN.a); let bd = 9; OUTS.forEach((o, i) => { const oa = Math.atan2(o[2][1] - BASIN.b, o[2][0] - BASIN.a); let d = Math.abs(an - oa); d = Math.min(d, 6.283 - d); if (d < bd) { bd = d; k = i; } }); }
  pt.stage = 1; pt.si = k; pt.s = 0; pt.sent = true; AU.plip();
}

// ---- leading water: a finger down on the front of a run, dragged over the moss
function leadHit(cx, cy, peek) {
  if (S.mode !== 'play' || panelOpen) return false;
  setRay(cx, cy); const g = floorHit(14); if (!g) return false;
  for (const run of RUN) {
    at(run.pts, run.reach, _a);
    if (Math.hypot(g.x - _a[0], g.z - _a[1]) < (TOUCH ? 0.8 : 0.6) && Math.hypot(_a[0] - player.x, _a[1] - player.z) < 6) {
      if (peek) return true;
      const i = run.i;
      if (!ST.fur[i].length) { ST.anchor[i] = clamp(Math.round(run.reach * 2), 4, STREAMS[i].pts.length - 1); const p = STREAMS[i].pts[ST.anchor[i]]; S.lead = { i, lx: p[0], lz: p[1] }; }
      else { const f = ST.fur[i], p = f[f.length - 1]; S.lead = { i, lx: p[0], lz: p[1] }; }
      player.auto = null; return true;
    }
  }
  return false;
}
function leadMove(cx, cy) {
  const L = S.lead; if (!L) return;
  setRay(cx, cy); const g = floorHit(16); if (!g) return;
  const f = ST.fur[L.i]; let guard = 0;
  while (guard++ < 8 && f.length < 24) {
    const dx = g.x - L.lx, dz = g.z - L.lz, d = Math.hypot(dx, dz); if (d < 0.5) break;
    const nx = L.lx + dx / d * 0.5, nz = L.lz + dz / d * 0.5;
    if (Math.hypot(nx, nz) > R_FENCE - 1.6 || moundD(nx, nz) < 6.1 || stone.solidAt(nx, nz, 0.5)) break;
    f.push([+nx.toFixed(2), +nz.toFixed(2)]); L.lx = nx; L.lz = nz; S.myFur += 0.5;
    if (f.length % 2 === 0) AU.gurgle();
  }
  rebuildRun(L.i); targets();
}
function leadEnd() { const L = S.lead; S.lead = null; if (!L) return; if (!ST.fur[L.i].length) ST.anchor[L.i] = -1; rebuildRun(L.i); targets(); save(); }

// ------------------------------------------------------------ walking
const SLIDE = [0, 0.45, -0.45, 0.9, -0.9, 1.3, -1.3, 1.5708, -1.5708];
function blocked(x, z) {
  const r = Math.hypot(x, z);
  if (r > R_FENCE - 0.45 && r > Math.hypot(player.x, player.z)) return true;          // the fence (and the shut gate in it)
  if (r < 8 && stone.solidAt(x, z)) { if (!stone.solidAt(player.x, player.z)) return true; const a = toLocal(x, z), b = toLocal(player.x, player.z); return Math.hypot(a[0] * 0.5, a[1]) < Math.hypot(b[0] * 0.5, b[1]); }      // the stone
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
  const sp = keys.ShiftLeft || keys.ShiftRight ? 7.4 : 4.2;
  if (l > 0.05) {
    if (panelOpen) closePanel();
    player.auto = null;
    if (l > 1) { mx /= l; mz /= l; }
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    vx = (-s * mz + c * mx) * sp * dt; vz = (-c * mz - s * mx) * sp * dt;
  } else if (player.auto) {
    const a = player.auto, dx = a.x - player.x, dz = a.z - player.z, d = Math.hypot(dx, dz); a.t += dt;
    if (d <= a.stop || a.t > 30 || player.stuckT > 1.2) { const then = d <= a.stop + 1.2 ? a.then : null; player.auto = null; if (then) then(); }
    else {
      const k = Math.min(1, sp * dt / d); vx = dx * k; vz = dz * k; l = 1;
      if (S.t - look.t > 0.8) { let dy = Math.atan2(-dx, -dz) - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); player.yaw += clamp(dy, -1.5 * dt, 1.5 * dt); }
    }
  }
  player.speed = 0;
  if (l > 0.05) {
    let moved = false;
    for (const a of SLIDE) {
      const an = a * player.slide, ca = Math.cos(an), sa = Math.sin(an), k = Math.max(Math.cos(a), 0.4);
      const tx = (vx * ca - vz * sa) * k, tz = (vx * sa + vz * ca) * k;
      if (!blocked(player.x + tx, player.z + tz)) { player.x += tx; player.z += tz; moved = true; player.speed = Math.hypot(tx, tz) / dt; if (a) player.slide = Math.sign(an); break; }
    }
    if (!moved || player.speed < 0.25) {
      player.stuckT += dt;
      if (player.stuckT > 3) { const r = Math.hypot(player.x, player.z) || 1, out = r < 12 ? 1 : -1; for (let k = 1; k < 8; k++) { const x = player.x + player.x / r * k * 0.5 * out, z = player.z + player.z / r * k * 0.5 * out; if (!blocked(x, z) || k === 7) { player.x = x; player.z = z; break; } } player.stuckT = 0; }
    } else player.stuckT = 0;
    if (player.speed > 0.4) {
      player.bob += dt * player.speed * 1.5; S.stepT += dt * player.speed;
      if (S.stepT > 1.5) { S.stepT = 0; footfall(); }
    }
  }
}
function footfall() {
  const x = player.x, z = player.z, w = waterNear(x, z), inRun = w[0] < 0.16, wetHere = wetAt(x, z) > 0.5, onEarth = moundD(x, z) < 5.6;
  AU.step(inRun ? 2 : onEarth ? 3 : wetHere || S.feet > 0.35 ? 1 : 0);
  if (wetHere || inRun) S.feet = 1;
  else if (S.feet > 0.1 && !onEarth) {      // out of the water onto grey moss: what you tread goes green behind you, for a while
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw), side = (PRINTS.length % 2 ? 1 : -1) * 0.14;
    PRINTS.push([x + c * side, z - s * side, S.t]); if (PRINTS.length > 60) PRINTS.shift();
    S.feet -= 1 / 22; S.dirty = true;
    if (++S.dryPrints >= 4) discover('steps');
  }
  S.routeD += 1.5; if (S.routeD >= 3) { S.routeD = 0; ROUTE.push([r1(x), r1(z)]); if (ROUTE.length > 160) ROUTE.splice(1, 2); }
}
function placeCamera(dt) {
  const ty = groundH(player.x, player.z) + EYE;
  player.y += (ty - player.y) * Math.min(1, dt * 8);
  camera.position.set(player.x, player.y + Math.sin(player.bob) * 0.016, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
}

// ------------------------------------------------------------ petals: falling from the tree, turning in the basin, riding a run out to where it ends
const FLOAT = [];      // stage 0 in the basin, 1 on the way out, 2 at rest at the end of a run, 3 in the air
function spawnPetalAir(from, vx, vz, life) { if (FLOAT.length > 70) return; FLOAT.push({ stage: 3, x: from.x, y: from.y, z: from.z, vx, vz, vy: -0.25 - Math.random() * 0.2, t: 0, life: life || 14, ph: Math.random() * 6.28, sz: 0.035 + Math.random() * 0.012 }); }
function spawnPetalBasin() { if (FLOAT.filter(p => p.stage === 0).length >= 3) return; FLOAT.push({ stage: 0, ang: Math.random() * 6.28, rad: 0.1 + Math.random() * 0.16, ph: Math.random() * 6.28, sz: 0.042, t: 0, glint: 0 }); }
function spawnPetalRun() { const run = RUN[Math.floor(Math.random() * 3)]; if (FLOAT.filter(p => p.stage === 1).length < 7) FLOAT.push({ stage: 1, si: run.i, s: Math.random() * 2, ph: Math.random() * 6.28, sz: 0.036, t: 0, drift: true }); }
const outAt = (k, s, out) => { const o = OUTS[k], f = clamp(s / 1.6, 0, 0.999) * 2, i = Math.floor(f), t = f - i, a = lerp(o[i][0], o[i + 1][0], t), b = lerp(o[i][1], o[i + 1][1], t), w = toWorld(a, b); out.set(w[0], Math.max(stone.topL(a, b), groundH(w[0], w[1])) + 0.03, w[1]); return out; };
function petalStep(dt) {
  S.petalT -= dt;
  if (S.petalT <= 0) {
    const ready = sunReady(); S.petalT = ready ? 1.6 : S.el > 9 ? 2.2 : 4.5;
    const tip = tree.tips[Math.floor(Math.random() * tree.tips.length)];
    spawnPetalAir(tip, -AZ[0] * 0.35 + (Math.random() - 0.5) * 0.5, -AZ[1] * 0.35 + (Math.random() - 0.5) * 0.5);
    if (ST.cleared >= 3) spawnPetalBasin();
    if (Math.random() < 0.6) spawnPetalRun();
  }
  let n = 0;
  for (let i = FLOAT.length - 1; i >= 0; i--) {
    const p = FLOAT[i]; p.t += dt; let x, y, z, yaw = p.ph + p.t * 0.6, tilt = 0.08;
    if (p.stage === 3) {
      p.x += (p.vx + Math.sin(p.t * 1.7 + p.ph) * 0.35) * dt; p.z += (p.vz + Math.cos(p.t * 1.3 + p.ph) * 0.35) * dt; p.y += p.vy * dt;
      const gh = Math.max(groundH(p.x, p.z), stone.topAt(p.x, p.z)); if (p.y < gh + 0.02) { p.y = gh + 0.02; p.vx = p.vz = p.vy = 0; p.landed = true; }
      if (p.t > p.life) { FLOAT.splice(i, 1); continue; }
      x = p.x; y = p.y; z = p.z; yaw = p.ph + (p.landed ? 0 : p.t * 3); tilt = p.landed ? 0.06 : Math.sin(p.t * 4 + p.ph) * 1.2;
    } else if (p.stage === 0) {
      p.ang += dt * (0.7 + S.flow * 0.6); const w = toWorld(BASIN.a + Math.cos(p.ang) * p.rad, BASIN.b + Math.sin(p.ang) * p.rad);
      x = w[0]; y = BASIN_POS.y + 0.012; z = w[1];
    } else if (p.stage === 1) {
      const run = RUN[p.si];
      if (p.sent && p.s < 1.6) { p.s += dt * 1.3; outAt(p.si, p.s, tmp2); x = tmp2.x; y = tmp2.y; z = tmp2.z; tilt = 0.5; }
      else {
        const s = p.sent ? p.s - 1.6 : p.s; p.s += dt * (p.sent ? 2.0 : 1.1) * (0.7 + 0.3 * S.flow);
        if (s >= run.reach - 0.25) { if (p.sent) { p.stage = 2; ST.petal = p.si; save(); rest(p.si, true, ''); FLOAT.splice(i, 1); discover('petal'); if (sunReady() || (foundN() >= 3 && !ST.sun && S.sunT < 0)) startSun(); } else FLOAT.splice(i, 1); continue; }
        at(run.pts, s, _a); x = _a[0] + Math.sin(p.t * 2 + p.ph) * 0.02; z = _a[1]; y = groundH(x, z) + 0.022;
      }
    }
    petals.put(n++, x, y, z, yaw, tilt, p.sz, 3 + (p.ph % 1) * 0.9);
  }
  for (const rp of restPetals) { const run = RUN[rp.si]; at(run.pts, Math.max(0.5, run.reach - 0.12), _a); const o = restPetals.indexOf(rp) * 0.09; petals.put(n++, _a[0] + o, groundH(_a[0], _a[1]) + 0.05, _a[1] + o * 0.6, o * 9, 0.1, 0.045, 3.5); }
  petals.commit(n);
}

// ------------------------------------------------------------ the sun comes over the hill
function startSun() { if (S.sunT >= 0 || ST.sun) return; S.sunT = 0; S.el0 = S.el; AU.set('wind', 0.9); }
function sunStep(dt) {
  if (S.sunT < 0) {      // before: every thing met lets it a little higher behind the ridge. At three, the top of the tree is in it.
    const want = ST.sun ? 15 : 7 + Math.min(foundN(), 3) * 0.44; S.el += clamp(want - S.el, -dt * 0.25, dt * 0.25);
    return;
  }
  S.sunT += dt; const k = clamp(S.sunT / 25, 0, 1);
  S.el = lerp(S.el0, 15, k * k * (3 - 2 * k));
  S.birdT -= dt; if (S.birdT <= 0 && S.sunT > 4) { S.birdT = 2.5 + Math.random() * 4; AU.bird(); }
  if (S.sunT > 25 && !ST.sun) { ST.sun = true; save(); document.body.classList.add('sun'); S.pending.push({ t: S.t + 3, f: () => say(LINES.sun, 6.5) }, { t: S.t + 16, f: () => say(LINES.back, 5.5) }); }
}

// ------------------------------------------------------------ the world's side of it, every frame
const NUDGE_AFTER = OWNER ? 45 : 20, NUDGE_K = OWNER ? 0.6 : 1;
function nudgeTarget() {
  if (sunReady() && ST.cleared >= 3) return [BASIN_STAND.x, BASIN_STAND.z];
  let best = null, bd = 1e9;
  const see = (x, z) => { const d = Math.hypot(x - player.x, z - player.z); if (d < bd && d > 1.5) { bd = d; best = [x, z]; } };
  // first the thing that needs no hands: into the green a little way up from its end, where feet get wet
  if (!ST.found.steps) { at(RUN[0].pts, Math.max(2, RUN[0].reach - 3.5), _a); return [_a[0], _a[1]]; }
  at(RUN[0].pts, RUN[0].reach, _a);
  if (!ST.found.lead) see(_a[0], _a[1]);
  if (!ST.found.word && ST.found.lead) see(PATCH[0].x, PATCH[0].z);
  if (!ST.found.fill) see(LUMP.x, LUMP.z);
  if (!ST.found.clear || !ST.found.petal) see(BASIN_STAND.x, BASIN_STAND.z);
  if (!ST.found.knock) see(BASIN_STAND.x - 1, BASIN_STAND.z + 2.5);
  if (!ST.found.eave) see(EAVE.x + V[0] * 1.2, EAVE.z + V[1] * 1.2);
  if (!ST.found.root) { const w = toWorld(-0.5, 5.2); see(w[0], w[1]); }
  return best;
}
function nudge() {      // a breath of wind runs over the moss from your feet towards it, and takes a few petals along
  const t = nudgeTarget(); if (!t) return false;
  const dx = t[0] - player.x, dz = t[1] - player.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  G.uGust.value.set(player.x, player.z, ux, uz); G.uGustT.value = S.t; AU.gust(); S.lastNudge = { x: ux, z: uz, t: S.t };
  const n = Math.round(7 * NUDGE_K);
  for (let i = 0; i < n; i++) { tmp.set(player.x + ux * (1.5 + i * 0.5) - uz * (Math.random() - 0.5) * 2.4, groundH(player.x, player.z) + 0.25 + Math.random() * 0.5, player.z + uz * (1.5 + i * 0.5) + ux * (Math.random() - 0.5) * 2.4); spawnPetalAir(tmp, ux * (3.2 + Math.random()), uz * (3.2 + Math.random()), 7); }
  return true;
}
const TELLS = [
  ['lead', () => { at(RUN[0].pts, RUN[0].reach, _a); return tmp.set(_a[0], groundH(_a[0], _a[1]) + 0.08, _a[1]); }, 0.5],
  ['fill', () => tmp.copy(LUMP_POS).setY(LUMP_POS.y + 0.12), 0.55],
  ['clear', () => tmp.copy(BASIN_POS).setY(BASIN_POS.y + 0.1), 0.6],
  ['root', () => tmp.copy(ROOT_POS), 0.7],
  ['eave', () => tmp.copy(EAVE_POS).setY(EAVE_POS.y + 0.04), 0.5],
  ['word', () => tmp.set(PATCH[0].x, groundH(PATCH[0].x, PATCH[0].z) + 0.06, PATCH[0].z), 0.45],
];
function worldStep(dt) {
  for (let i = S.pending.length - 1; i >= 0; i--) if (S.pending[i].t <= S.t) { const f = S.pending[i].f; S.pending.splice(i, 1); f(); }
  sunStep(dt);
  // water: how freely the basin lets it through, how much of the gully is shut, and so how far each run gets
  const flowT = [0.5, 0.66, 0.82, 1][ST.cleared]; S.flow += clamp(flowT - S.flow, -dt * 0.5, dt * 0.5); G.uFlow.value = S.flow;
  const fk = ST.fill / 5; if (S.fillK !== fk) { S.fillK += clamp(fk - S.fillK, -dt * 0.5, dt * 0.5); ST8.fill = S.fillK; G.uFill.value = S.fillK; lump.set(S.fillK); }
  ground.U.uLump.value.z = 1 - S.fillK;
  targets();
  for (const run of RUN) {
    const d = run.target - run.reach;
    if (Math.abs(d) > 0.004) { run.reach += clamp(d, -dt * 0.7, dt * 1.7); S.dirty = true; if (d > 0.3 && Math.random() < dt * 2.2) AU.soak(); }
    ribbons[run.i].U.uReach.value = run.reach; ribbons[run.i].U.uW.value = 0.75 + 0.5 * S.flow;
  }
  at(RUN[0].pts, RUN[0].reach, _a); bead.put(_a[0], _a[1], 1 + 0.08 * Math.sin(S.t * 2.1));
  if (S.myFur >= 1.5 && !S.lead) { if (discover('lead') && !OWNER && !S.hiddenSaid) { S.hiddenSaid = true; S.pending.push({ t: S.t + 7, f: () => say(LINES.hint, 5.5) }); } }
  // moss writing: water come near it brings the strokes up green
  for (let i = 0; i < 4; i++) {
    const p = PATCH[i]; if (!p.t) continue;
    let near = false;
    for (const o of [0, -1.5, 1.5]) { const x = p.x - p.uz * o, z = p.z + p.ux * o, w = waterNear(x, z); if (w[0] < 1.7) near = true; }
    if (!near) for (let k = PRINTS.length - 1, c = 0; k >= 0 && !near; k--) { if (S.t - PRINTS[k][2] < 30 && Math.hypot(PRINTS[k][0] - p.x, PRINTS[k][1] - p.z) < 1.6 && ++c >= 2) near = true; }
    if (near && !S.shownTo[i]) { S.shownTo[i] = 1; AU.soak(); S.pending.push({ t: S.t + 1.6, f: () => { say(p.by ? `${p.t}  ${p.by}` : p.t, 6); discover('word', ''); } }); }
    S.shownTo[i] = near ? 1 : Math.min(S.shownTo[i], 0.22);      // read once, it stays as a faint print
    if (S.shown[i] !== S.shownTo[i]) { S.shown[i] += clamp(S.shownTo[i] - S.shown[i], -dt * 0.12, dt * 0.45); G.uPatchK.value[i].x = S.shown[i]; }
  }
  // the root across the channel, the line under the overhang: stand by them and look
  camera.getWorldDirection(tmp2);
  { tmp.copy(ROOT_POS).sub(camera.position); const d = tmp.length(); if (!ST.found.root && d < 9.5 && tmp.dot(tmp2) / d > 0.93) { S.rootT += dt; if (S.rootT > 0.9) discover('root'); } else S.rootT = 0; }
  { tmp.copy(EAVE_POS).sub(camera.position); const d = tmp.length(); if (d < 3.6 && tmp.dot(tmp2) / d > 0.9) { S.eaveT += dt; if (S.eaveT > 0.7 && !ST.found.eave) discover('eave'); if (S.eaveT > 0.7 && OWNER && ST.eave && G.uGlow.value > 0.9 && !S.eaveRead) { S.eaveRead = true; say(ST.eave, 6); } } else S.eaveT = 0; }
  // friends' furrows: come to the end of one and it says whose it is
  S.friendT -= dt;
  if (S.friendT <= 0 && FRIENDS.length) { S.friendT = 0.4; let ni = -1; FRIENDS.forEach((f, i) => { if (f.f.length > 1) { const e = f.f[f.f.length - 1]; if (Math.hypot(e[0] - player.x, e[1] - player.z) < 2) ni = i; } }); if (ni !== S.friendNear) { S.friendNear = ni; if (ni >= 0) say(`${FRIENDS[ni].n} 划的。`, 4); } }
  // vapour: only where wet moss is in the sun
  const glow = G.uGlow.value;
  if (glow > 0.25) {
    S.steamT -= dt;
    while (S.steamT <= 0) {
      S.steamT += (LOW ? 0.07 : 0.04) / glow;
      const run = RUN[Math.floor(Math.random() * 3)], s = 2 + Math.random() * Math.max(1, run.reach - 2); at(run.pts, s, _a);
      const far = 0.5 + 0.9 * s / 28, x = _a[0] + (Math.random() - 0.5) * 1.4, z = _a[1] + (Math.random() - 0.5) * 1.4, gy = groundH(x, z);
      const lit = gy + 0.2 > G.uTermH.value + (x * AZ[0] + z * AZ[1]) * G.uTermK.value;
      if (lit && Math.random() < far) { points.spawn(0, x, gy + 0.09, z, -AZ[0] * 0.12 + (Math.random() - 0.5) * 0.1, 0.06 + Math.random() * 0.05, -AZ[1] * 0.12 + (Math.random() - 0.5) * 0.1, 0.7 + Math.random() * 0.7, 4.5 + Math.random() * 3, 1); if (!ST.steamSaid && Math.hypot(x - player.x, z - player.z) < 7) { ST.steamSaid = true; say(LINES.steam, 4); } }
    }
    if (Math.random() < dt * 0.5) { const p = stone.surf(4.3 + Math.random() * 0.4, (Math.random() - 0.5) * 2.4, -0.3); points.spawn(2, p.x, p.y, p.z, 0, 0, 0, 0.03, 0.6, 1); AU.drip(); }
  }
  if (S.mode === 'play' && !panelOpen) {
    S.stillT = player.speed > 0.3 ? 0 : S.stillT + dt;
    S.sinceFound += dt;
    if (S.sinceFound > NUDGE_AFTER * (1 + Math.min(S.nudges, 2) * 0.25) && !S.lead) { if (nudge()) S.nudges++; S.sinceFound = 0; }
    // tells: a catch of light on what has not been met; a drip by the gully
    S.tellT -= dt;
    if (S.tellT <= 0) {
      S.tellT = 2.6 + Math.random() * 2.2;
      const c = TELLS.filter(t => !ST.found[t[0]] || (t[0] === 'clear' && sunReady()));
      if (c.length) { const t = c[Math.floor(Math.random() * c.length)], p = t[1](); if (p.distanceTo(camera.position) < 34) points.spawn(1, p.x, p.y, p.z, 0, 0, 0, t[2] * (OWNER ? 0.75 : 1), 1.5, OWNER ? 0.6 : 0.9); }
      if (!ST.found.fill && Math.hypot(player.x - LUMP.x, player.z - LUMP.z) < 9) AU.drip();
    }
  }
  bead.U.uTell.value = ST.found.lead ? 0 : 0.5 + 0.5 * Math.sin(S.t * 1.7);
  lump.U.uTell.value = ST.found.fill ? 0 : 0.5 + 0.5 * Math.sin(S.t * 1.3);
  // sound: water by how near it is, the fence in the wind
  const wn = waterNear(player.x, player.z), db = Math.hypot(player.x - BASIN_POS.x, player.z - BASIN_POS.z);
  AU.set('water', Math.max(ss(11, 0.5, wn[0]) * 0.8, ss(9, 1.5, db))); AU.set('flow', S.flow); AU.set('pitch', wn[1] < 0 ? 0.5 : [0.35, 0.6, 0.85][wn[1]] * (db < 5 ? 0.6 : 1));
  S.clackT -= dt; if (S.clackT <= 0) { S.clackT = (glow > 0.5 ? 2.5 : 6) + Math.random() * 6; if (Math.hypot(player.x, player.z) > R_FENCE - 14) AU.clack(); }
  if (S.sunT < 0) AU.set('wind', 0.45 + 0.4 * glow);
  // repaint the wet map when water has moved, and while footprints are drying out
  S.paintT += dt;
  if (PRINTS.length && S.t - PRINTS[0][2] > 41) { PRINTS.shift(); S.dirty = true; }
  if ((S.dirty || PRINTS.length) && S.paintT > 0.12) paint();
  leaves.update(dt); petalStep(dt); points.update(dt);
  shells.U.uC.value.set(player.x, player.z);
  basinWater.visible = ST.cleared >= 2;
  lineStep(dt);
  AU.update();
}

// ------------------------------------------------------------ quality: phones walk down a ladder when frames run long
const TIERS = [{ pr: 1.5, dens: 1, lay: 7 }, { pr: 1.3, dens: 0.9, lay: 6 }, { pr: 1.15, dens: 0.72, lay: 5 }, { pr: 1.0, dens: 0.55, lay: 4 }, { pr: 0.85, dens: 0.4, lay: 3 }];
const Q = { tier: 0, ceil: 0, n: 0, sum: 0, sq: 0, skip: 0.8, good: 0, sinceUp: 99, long: 0, locked: QUERY.has('tier'), cap30: false };
function setTier(i) { i = clamp(i, 0, TIERS.length - 1); const t = TIERS[i]; Q.tier = i; pr = Math.min(PR_MAX, t.pr); cushions.setDensity(t.dens); shells.setLayers(t.lay); Q.skip = 0.5; Q.n = Q.sum = Q.sq = Q.long = 0; resize(); }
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
function update(dt) {
  S.t += dt; G.uTime.value = S.t;
  if (S.mode === 'play') movePlayer(dt); else player.speed = 0;
  placeCamera(dt); camera.updateMatrixWorld();
  worldStep(dt);
  applyLook();
}
function render() {
  camera.updateMatrixWorld();
  if (NORENDER) return;
  sky.position.copy(camera.position);
  renderer.render(scene, camera);
}
let last = performance.now(), half = false;
function loop(now) {
  requestAnimationFrame(loop);
  const raw = now - last;
  if (CAP60 && raw < 13.5) return;
  if (S.mode === 'sheet' && (half = !half)) return;      // the sheet is over the picture: half rate will do
  const dt = Math.min(0.1, raw / 1000); last = now;
  update(dt * SPEED); render();
  if (S.mode !== 'cover') { if (!LOW) adaptiveDesktop(dt, now); else adaptivePhone(raw / 1000); }
}

function enter() {
  if (S.mode !== 'cover') return;
  S.mode = 'play'; AU.start();
  player.pitch = PITCH0();
  $('cover').classList.add('off'); $('hud').classList.add('on');
  ST.visits++; save();
  if (arrived) setTimeout(() => say(arrived.m ? `${arrived.n} 来过，留了一句：${arrived.m}` : `${arrived.n} 来过。`, 7), 1500);
}
$('enter').onclick = enter;
$('whose').textContent = OWNER ? '你的园子' : `${OWNER_NAME || '他'}的园子`;
if (ST.sun) document.body.classList.add('sun');
applyLook(); paint();

// ------------------------------------------------------------ stills (?shot=...)
function runShot() {
  $('cover').style.display = 'none'; if (QUERY.has('ui')) $('hud').classList.add('on');
  if (QUERY.has('cover')) { $('cover').style.display = ''; $('load').classList.add('done'); $('enter').disabled = false; $('enter').textContent = '进去'; $('hud').classList.remove('on'); }
  if (QUERY.has('say')) { lineEl.style.transition = 'none'; setLine(LINES[QUERY.get('say')] || QUERY.get('say')); lineEl.classList.add('on'); }
  if (QUERY.has('cleared')) { ST.cleared = 3; leaves.set(3); S.flow = 1; G.uFlow.value = 1; }
  if (QUERY.has('fill')) { ST.fill = 5; S.fillK = 1; ST8.fill = 1; G.uFill.value = 1; lump.set(1); }
  if (QUERY.has('sun')) { S.el = +QUERY.get('sun') || 15; ST.sun = S.el >= 15; } else if (SHOT === 'climax') { S.el = 15; ST.sun = true; }
  if (QUERY.has('fur')) { ST.anchor[0] = Math.round(RUN[0].reach * 2); const a = PATCH[0], p0 = STREAMS[0].pts[ST.anchor[0]]; for (let k = 1; k <= 8; k++) ST.fur[0].push([lerp(p0[0], a.x, k / 8) + Math.sin(k) * 0.2, lerp(p0[1], a.z, k / 8)]); rebuildRun(0); S.shown[0] = 1; G.uPatchK.value[0].x = 1; }
  if (QUERY.has('prints')) for (let k = 0; k < 9; k++) { at(RUN[0].pts, RUN[0].reach - 2, _a); PRINTS.push([_a[0] - 0.9 - k * 0.42 + (k % 2) * 0.1, _a[1] - 0.6 - k * 0.62 + (k % 2 ? 0.16 : -0.16), -k * 2.5]); }
  if (QUERY.has('eave')) { sheet.set(4, QUERY.get('eave')); ground.U.uEaveK.value.x = 1; }
  if (QUERY.has('sheet')) { ST.sun = true; openSheet(); $('reveal').style.transition = 'none'; }
  const pn = QUERY.get('panel'); if (pn) { $('panel').style.transition = 'none'; if (pn === 'write') writePanel(false); else if (pn === 'leave') { S.mode = 'sheet'; leavePanel(); } else showLink('带回去', BASE + '#r=' + enc({ n: '阿青', m: '你这块石头真沉', si: 0, f: [], r: [], h: 0, p: 1, t: 1 }), '链接已复制。发给他，他才看得到。'); }
  applyLook(); targets(); for (const r of RUN) { r.reach = r.target; ribbons[r.i].U.uReach.value = r.reach; }
  const glow = G.uGlow.value;
  if (glow > 0.3) for (let k = 0; k < 110; k++) { const run = RUN[k % 3], s = 2 + (k * 7.31 % 1) * (run.reach - 2); at(run.pts, s, _a); points.spawn(0, _a[0] + Math.sin(k * 3.1) * 0.9, groundH(_a[0], _a[1]) + 0.1 + (k * 0.37 % 1) * 0.45, _a[1] + Math.cos(k * 1.7) * 0.9, 0, 0, 0, 0.6 + (k * 0.61 % 1) * 0.7, 40, 0.7 + 0.3 * s / 28).t = 6 + k % 20; }
  for (let k = 0; k < 14; k++) { const tip = tree.tips[k % tree.tips.length]; spawnPetalAir(tip, 0, 0); FLOAT[FLOAT.length - 1].y -= 0.4 + (k * 0.77 % 1) * 5; FLOAT[FLOAT.length - 1].x -= (k * 0.31 % 1) * 2; }
  for (let k = 0; k < 8; k++) { spawnPetalRun(); FLOAT[FLOAT.length - 1].s = 1 + k * 2.6; FLOAT[FLOAT.length - 1].si = k % 3; }
  const mid = at(RUN[0].pts, Math.min(15, RUN[0].reach - 4), [0, 0, 0, 0]), tip = at(RUN[0].pts, RUN[0].reach, [0, 0, 0, 0]);
  const gy = (x, z) => groundH(x, z) + EYE;
  const lw = toWorld(5.6, -0.6), sw = toWorld(6.4, 4.6);
  let cam = null;
  const shots = {
    spawn: () => { player.pitch = PITCH0(); },
    stone: () => { cam = [sw[0], gy(sw[0], sw[1]), sw[1], 0.6, 2.9, 0.2]; },
    stone2: () => { const q = toWorld(9.5, -5.5); cam = [q[0], gy(q[0], q[1]), q[1], 0.3, 2.6, 0.2]; },
    top: () => { cam = [-9, 15, -11, 0.5, 2.5, 0.5]; },
    stone3: () => { const q = toWorld(1, 12); cam = [q[0], gy(q[0], q[1]), q[1], 0, 3.2, 0]; },
    basin: () => { cam = [BASIN_STAND.x, gy(BASIN_STAND.x, BASIN_STAND.z), BASIN_STAND.z, BASIN_POS.x, BASIN_POS.y - 0.25, BASIN_POS.z]; },
    moss: () => { const q = at(RUN[0].pts, RUN[0].reach - 3.5, [0, 0, 0, 0]), l = Math.hypot(q[2], q[3]), nx = -q[3] / l, nz = q[2] / l; cam = [q[0] + nx * 2.3 + q[2] / l * 1.2, gy(q[0], q[1]) - 0.5, q[1] + nz * 2.3 + q[3] / l * 1.2, q[0] - q[2] / l * 2.5, groundH(q[0], q[1]) + 0.1, q[1] - q[3] / l * 2.5]; },
    trail: () => { cam = [tip[0] - 3.5, gy(tip[0], tip[1]), tip[1] - 2.6, mid[0], 1.2, mid[1]]; },
    climax: () => { if (!QUERY.has('sun')) { S.el = 15; ST.sun = true; } cam = [mid[0] - 0.5, gy(mid[0], mid[1]), mid[1] - 0.4, 0.3, 3.3, 0.2]; },
    gully: () => { cam = [LUMP.x - 1.9, gy(LUMP.x - 1.9, LUMP.z - 1.6) - 0.3, LUMP.z - 1.6, LUMP.x + 0.4, groundH(LUMP.x, LUMP.z), LUMP.z + 0.5]; },
    eave: () => { cam = [EAVE.x + V[0] * 2.2, gy(EAVE.x, EAVE.z) - 0.4, EAVE.z + V[1] * 2.2, EAVE.x, groundH(EAVE.x, EAVE.z), EAVE.z]; },
    back: () => { cam = [20, gy(20, 14), 14, 0, 3, 0]; },
    fence: () => { cam = [GATE.x * 0.8 + 3, gy(GATE.x * 0.8, GATE.z * 0.8), GATE.z * 0.8 - 2, GATE.x, 0.9, GATE.z]; },
    high: () => { cam = [-30, 38, -34, 0, 0, 0]; },
    word: () => { const p = PATCH[0]; cam = [p.x - p.ux * 3.4, gy(p.x, p.z) + 0.1, p.z - p.uz * 3.4, p.x + p.ux * 0.4, groundH(p.x, p.z), p.z + p.uz * 0.4]; },
  };
  (shots[SHOT] || shots.spawn)();
  if (SHOT === 'climax' && !QUERY.has('sun')) { applyLook(); targets(); for (const r of RUN) { r.reach = r.target; ribbons[r.i].U.uReach.value = r.reach; } }
  const cv = QUERY.get('view'); if (cv) cam = cv.split(',').map(Number);
  const keepMode = S.mode; if (S.mode !== 'sheet') S.mode = 'shot';
  S.t = 30; paint();
  let n = 0;
  const step = () => {
    const el = S.el; update(0.016); S.el = el; applyLook();
    if (cam) { camera.position.set(cam[0], cam[1], cam[2]); camera.lookAt(cam[3], cam[4], cam[5]); shells.U.uC.value.set(cam[0], cam[2]); } else placeCamera(1);
    render();
    if (++n < 4) { requestAnimationFrame(step); return; }
    const url = canvas.toDataURL(QUERY.has('png') ? 'image/png' : 'image/jpeg', 0.93);
    if (QUERY.has('dom')) { const img = new Image(); img.src = url; img.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; canvas.replaceWith(img); renderer.forceContextLoss(); }
    window.SHOT = url;
  };
  requestAnimationFrame(step);
}

const screenOf = (x, y, z) => { camera.updateMatrixWorld(); const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight, v.z]; };
window.__w = { screenOf, groundH, at, BASIN_POS, LUMP_POS, EAVE_POS, ROOT_POS, world, S, ST, G, player, joy, look, RUN, PATCH, TARGETS, Q, TIERS, setTier, OWNER, FRIENDS, tap, nudgeTarget, discover, startSun, foundN, sunReady, renderer, camera, info: renderer.info, pressLump, tapBasin, FLOAT, PRINTS, friendLink, stone, wetAt, waterNear, LUMP, EAVE, BASIN_STAND, openSheet };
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
