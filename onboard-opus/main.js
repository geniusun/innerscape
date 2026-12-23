import * as W from './world.js';
import * as A from './almanac.js';
import { makeGL } from './gl.js';
const Q = new URLSearchParams(location.search), qf = (k, d) => Q.has(k) ? +Q.get(k) : d;
const KEY = 'innerscape.onboard', STILL = Q.has('still'), PIN = Q.has('pin') || STILL, FAST = Q.has('fast') || STILL,   // still: the real flow, one settled frame per screen, for shots
   STAY = Q.has('stay'), NOGL = Q.has('norender') || Q.has('nogl');
if (Q.has('fresh')) try { localStorage.removeItem(KEY); } catch (e) {}
window.__keep = PIN;
const CALM = Q.has('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv = document.getElementById('c'), { clamp, mix, ss } = W;
if (FAST) document.body.classList.add('fast');
const wait = ms => new Promise(r => setTimeout(r, FAST ? Math.min(ms, ms > 2000 ? (STILL ? 2500 : 420) : 20) : ms));

// ---------------------------------------------------------------- how much this machine can carry
// n: points, d: pixels per css pixel. Fewer points first, then fewer pixels
const TIERS = [{ n: 60000, d: 1.25 }, { n: 110000, d: 2 }, { n: 200000, d: 2.5 }, { n: 320000, d: 3 }];
let G = null, tier = 3, N = 0, P, C, S, slow = false, W0 = 0, H0 = 0, gpu = '';
function start() {
  if (NOGL) return false;
  try { G = makeGL(cv, e => console.error(e.message)); } catch (e) { G = null; }
  if (!G) return false;
  const gl = G.gl, x = gl.getExtension('WEBGL_debug_renderer_info'); gpu = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const soft = /swiftshader|llvmpipe|software|basic render/i.test(gpu), touch = matchMedia('(pointer: coarse)').matches, ap = /apple/i.test(gpu);
  tier = soft ? 0 : ap ? 3 : touch ? (/adreno.*[78]\d\d|mali-g7[1-9]\d|immortalis|xclipse/i.test(gpu) ? 3 : /adreno.*6\d\d|mali-g/i.test(gpu) ? 2 : 1) : 3;
  if (Q.has('tier')) tier = clamp(+Q.get('tier'), 0, 3) | 0;
  return true;
}
function cloud() { // the arrays, and the chaos in them
  N = qf('n', TIERS[tier].n); P = new Float32Array(N * 4); C = new Uint8Array(N * 4); S = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) { S[i * 4] = W.h1(i, 60) * 255; S[i * 4 + 1] = W.h1(i, 61) * 255; S[i * 4 + 2] = W.role(i); }
}
const lens = () => { const asp = innerWidth / innerHeight, tanV = asp < 1 ? .47 : .40; return { asp, tanV, kx: tanV * asp * 1.25 + .06 }; };
let L = lens();
function size() {
  const d = Q.has('q') ? +Q.get('q') : Math.min(TIERS[tier].d, Math.max(1, devicePixelRatio || 1)), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } W0 = w; H0 = h; L = lens();
}

// ---------------------------------------------------------------- the state on screen
const OPEN = [.13, .24, .52, .74, .76, .80, 3], AIR = [.42, .62, .84, 1, 1, 1, 1.02], LINE = [.75, .24, .14, .05, .03, .02, 0], EDGE = [.62, .55, .60, .55, .55, .55, 1.12];
const GOLD0 = { cZen: [0, 0, 0], cHor: [0, 0, 0], cSun: [1, .82, .5], uSun: [0, .1, .02, 0], uRing: 0, cGround: [0, 0, 0], cSnow: [0, 0, 0], uFog: .004, uSea: 0, uDrift: [0, 0, 0], cLine: [1, .78, .42], cam: [0, W.EYE, 0], shift: 0, uSolid: 0, uOpen: 1, uAir: 0, uLine: 0, uEdge: 1 };
let from = GOLD0, to = GOLD0, st = null, field = null, seaA = 0, seaB = 0, windA = 0, windB = 0;
const target = s => { const p = W.palette(s), k = s.step; return { ...p, uSolid: k ? 1 : 0, uOpen: OPEN[k], uAir: AIR[k], uLine: LINE[k], uEdge: EDGE[k] }; };
const lp = (a, b, t) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : mix(a, b, t);
let rise = 0, form = 0, time = qf('t', 0), birth = CALM ? 90 : 0, egg = 1, M = 0, Mdur = 2.6, moving = false, pal = 1, crack = -1, tilt = 1, kickT = 9, kickA = 0, flash = 0, sweep = -1, push = 0, held = 1, dip = 0;
const kickZ = t => { if (t < .16) { const k = t / .16; return k * k * k; } if (t > 1.5) return 0; const u = t - .16; return Math.exp(-u * 4.2) * Math.cos(u * 7.5); };
const kick = a => { if (CALM) return; kickT = 0; kickA = a; };
const drag = { x: 0, y: 0, tx: 0, ty: 0, on: false, sx: 0, sy: 0, bx: 0, by: 0 };

const RISE = s => !s || !s.a.land ? 0 : s.a.way === 'high' ? 6 : { forest: 9.5, sea: 8, mountain: 10, plain: 7 }[s.a.land];   // how far the eye lifts when everything opens
function uniforms() {
  const k = pal >= 1 ? 1 : pal * pal * (3 - 2 * pal), U = {}; for (const n in to) if (n !== 'night' && n !== 'land') U[n] = lp(from[n] ?? to[n], to[n], k);
  const sway = CALM ? 0 : 1, z = kickZ(kickT) * kickA, wide = egg && M < 1 ? 1 : egg ? 1 : 0;
  const cx = (drag.x * (wide ? 5 : 3.4) + sway * Math.sin(time * .23) * (wide ? .8 : .6)), cy = drag.y * (wide ? 3 : 1.6) + sway * Math.sin(time * .17 + 1) * .25, foc = wide && M < .5 ? 30 : 90;
  const tv = L.tanV * (1 + .17 * rise), cam = [U.cam[0] + cx, U.cam[1] + cy + RISE(st) * rise, U.cam[2] - z * (wide ? 9 : 5) - push + form * 9 * (wide ? 1 - ss(0, .3, M) : 0)], fx = 1 / tv / L.asp, fy = 1 / tv;
  const br = Math.min(birth, 90), seed = br < 1.6 ? 1.25 * Math.pow(clamp(br / 1.3), 1.6) * (1 + .08 * Math.sin(br * 9) * (br < 1.3 ? 0 : 1)) : Math.max(0, 1.25 - (br - 1.6) * .6);
  const n = Math.min(N, TIERS[tier].n), eggOn = egg ? 1 - (crack > 1.4 ? ss(0, .5, M) : 0) : 0;
  Object.assign(U, {
    uCam: cam, uF: [fx, fy], uShift: U.shift + cy / foc * fy + (st && st.a.way === 'high' ? .03 : .13) * rise + (L.asp < 1 ? .15 : .1) * form * (wide ? 1 - ss(0, .3, M) : 0), uShiftX: cx / foc * fx, uT: time, uAsp: L.asp, uSeed: [egg && crack < 0 ? seed : 0, 9000 - 6000 * clamp(br / 1.6), mix(26, 2.2, crack < 0 ? 1 : ss(0, .9, crack))],
    uGlow: eggOn * (br < 9 ? ss(1.4, 5, br) : 1), uSunK: 1 + .5 * rise, uLit: (to.uLitK || 0) * rise, uLine: U.uLine * (crack >= 0 && egg ? 1 : 1) + (crack >= 0 && egg ? 1.5 * ss(.45, .8, crack) * (1 - ss(1.6, 3.4, crack)) : 0), uFlash: flash, uSweep: sweep, uRes: [W0, H0],
    uM: M, uEgg: egg, uCrack: crack < 0 ? 0 : 1.5 * ss(.55, 1.7, crack), uTilt: tilt * ss(4.2, 8.5, br), uBirth: br, uPx: H0 * .5, uBright: held * Math.sqrt(Math.min(2.2, 320000 / Math.max(n, 1))) * (.0 + 1), uSwirl: CALM ? 0 : .55, uMinS: Math.max(.9, .75 * W0 / innerWidth) * (n < 150000 ? 1.25 : 1), uCover: .7,
    uSeaA: seaA, uSeaB: seaB, uWindA: windA, uWindB: windB,
  });
  U.uAir *= held; if (dip) { U.uAir *= 1 - .75 * dip; U.uOpen = mix(U.uOpen, .05, dip); U.uLine += dip * .8; }
  return U;
}
// ---------------------------------------------------------------- baking: a slice each frame, so a tap never freezes the page
const breathe = () => new Promise(r => setTimeout(r, 0));
async function bake(s, prev, morph = true) {
  if (!G) return;
  const F = W.field(s); await breathe(); const T = W.treesOf(s, F); const [V, I] = W.solids(s, F, prev, T); F.hadTrees = T.length > 0; await breathe();
  let t0 = performance.now(); for (const _ of W.bakeWorld(N, s, P, C, F, T)) if (performance.now() - t0 > 7) { await breathe(); t0 = performance.now(); }
  G.solid(V, I); field = F; return F;
}
async function go(step, day, a) { // the world takes one more thing
  const s = { step, day, a: { ...a }, kx: L.kx, landed: st && st.step >= 5 };
  if (moving) await moving;
  if (G) { await bake(s, field); if (CALM) { cv.style.opacity = 0; await wait(380); } G.next(P, C); }
  if (step >= 1) egg = 0;
  from = pal >= 1 ? to : lpAll(); to = target(s); st = s; seaA = seaB; windA = windB; seaB = to.uSea; windB = to.uWind; pal = 0; M = 0; Mdur = step ? 2.5 : 2.9; if (CALM) { M = pal = 1; crack = egg ? 9 : crack; cv.style.opacity = 1; } draw1 = true;
  if (step) { flash = CALM ? 0 : .55; kick(.55); }
  document.body.style.background = G ? '#000' : css(to);
  if (STILL) { M = pal = 1; crack = egg ? 9 : crack; tilt = kickA = flash = 0; }
  moving = G && !CALM && !STILL ? new Promise(r => { settle = r; }) : null;
}
const lpAll = () => { const o = {}; for (const n in to) o[n] = typeof to[n] === 'boolean' ? to[n] : lp(from[n] ?? to[n], to[n], pal); return o; };
let settle = null, draw1 = true;
const css = p => { const c = (v, k) => `rgb(${v.map(x => Math.round(clamp(x * k) * 255))})`, k = Math.min(1, p.uAir + .1); return `linear-gradient(${c(p.cZen, k)},${c(p.cHor, k)} 50%,${c(p.cGround, 1)} 51%,#000)`; };

// ---------------------------------------------------------------- the clock, and the ladder
let fences = [], gpuMs = 16, raf = 0, last = 0, fc = 0, acc = 0, cnt = 0, bad = 0, best = 3, grace = 1.5, tryUp = 1, avg = 0, lastDraw = 0, saver = false;
const hud = Q.has('perf') ? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'hud' })) : null;
function ladder(dt) { // dt in ms. Slides down a rung when frames run long; four very long ones in a row, two rungs
  if (grace > 0) { grace -= dt / 1000; return; }
  if (dt > 90) { if (++bad >= 4) { drop(2); bad = 0; } } else bad = 0;
  acc += dt; cnt++; if (acc < 1200) return; avg = acc / cnt; acc = cnt = 0;
  if (avg > 31 && avg < 35.5 && tier <= 2) { saver = true; return; }            // a phone in power-saving mode is locked to 30: going lower buys nothing
  if (avg > 21.5) drop(1); else if (avg < 17.6 && tryUp && tier < best && !Q.has('tier')) { tryUp = 0; tier++; size(); grace = 1; }
}
function drop(k) { if (Q.has('tier')) return; if (tier === 0) { if (avg > 60) slow = true; return; } tier = Math.max(0, tier - k); best = tier; size(); grace = .8; }
function tick(dt) { // seconds
  time += CALM ? dt * .3 : dt; if (birth < 90) birth += dt; kickT += dt; flash *= Math.exp(-dt * 2.6); if (flash < .003) flash = 0;
  if (crack >= 0) { crack += dt; tilt = 1 - ss(0, .9, crack); }
  if (M < 1 && !(egg && crack < 1.35)) { M = Math.min(1, M + dt / Mdur); if (M >= 1 && settle) { const r = settle; settle = null; moving = null; r(); } }
  if (pal < 1 && !(egg && crack < 1.0)) pal = Math.min(1, pal + dt / 2.4);
  if (sweep >= 0 && sweep < 2) sweep += dt / 2.6; if (sweep >= 1.4) sweep = -1;
  const k = 1 - Math.exp(-dt * 5); drag.x += (drag.tx - drag.x) * k; drag.y += (drag.ty - drag.y) * k; if (!drag.on) { drag.tx *= Math.exp(-dt * .5); drag.ty *= Math.exp(-dt * .5); }
  for (const a of anims) { a.t += dt / a.d; const u = clamp(a.t); a.f(u * u * (3 - 2 * u)); if (u >= 1) { anims.delete(a); a.r(); } }
}
const anims = new Set(); const anim = (d, f) => new Promise(r => { if (CALM || STILL || !G) { f(1); r(); } else anims.add({ t: 0, d: FAST ? .02 : d, f, r }); });
function frame(now) {
  raf = requestAnimationFrame(frame); if (!last) { last = now; return; }
  let dt = now - last; if (dt < 12) return;                                       // 60 a second is enough on a 120 Hz screen
  // never more than two frames in the GPU's hands: a queue is what freezes a page
  if (G && !lost) while (fences.length) { const gl = G.gl, f = fences[0]; if (gl.clientWaitSync(f.s, 0, 0) === gl.TIMEOUT_EXPIRED && now - f.t < 3000) { if (fences.length > 1 || slow) return; break; } gl.deleteSync(f.s); fences.shift(); gpuMs = now - f.t; }
  if (slow && now - lastDraw < clamp(gpuMs * 1.6, 60, 600)) return;
  // once the world has settled it only breathes: half the frames are enough, and the phone stays cool
  const idle = !egg && M >= 1 && pal >= 1 && !anims.size && !drag.on && sweep < 0 && flash === 0; if ((idle || CALM && !draw1) && dt < (CALM ? 90 : 30)) return;
  last = now; tick(Math.min(dt / 1000, slow ? .5 : .1)); if (!G || lost) return;
  if (!slow && !idle && !CALM) ladder(dt);
  G.draw(uniforms(), Math.min(N, TIERS[tier].n), W0, H0); lastDraw = now; draw1 = false; fc++; window.__frames = fc; fences.push({ s: G.gl.fenceSync(G.gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t: now }); G.gl.flush();
  if (slow && fc % 8 === 0 && gpuMs < 45) { slow = false; grace = 1; }
  if (hud && fc % 15 === 0) hud.textContent = `${(1000 / (avg || dt)).toFixed(0)} fps  ${(avg || dt).toFixed(1)} ms\ntier ${tier}${slow ? ' slow' : ''}${saver ? ' 30hz' : ''}  ${(Math.min(N, TIERS[tier].n) / 1000) | 0}k pts\n${W0}x${H0}\n${gpu.slice(0, 40)}`;
}
const pause = () => { cancelAnimationFrame(raf); raf = 0; }, resume = () => { if (raf || document.hidden || PIN) return; last = 0; grace = Math.max(grace, .6); raf = requestAnimationFrame(frame); };
document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume()); addEventListener('pagehide', pause); addEventListener('pageshow', resume);
let lost = false;
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; fences = []; if (settle) { M = pal = 1; settle(); settle = null; moving = null; } });
cv.addEventListener('webglcontextrestored', async () => { G = makeGL(cv); if (!G) return; await refill(); lost = false; });
async function refill() { if (egg && !st) { W.bakeEgg(N, P, C); G.cloud(N, P, C, S); return; } const s = st; if (!s) return; if (lost) { W.bakeEgg(N, P, C); G.cloud(N, P, C, S); } await bake({ ...s, landed: true }, null); if (G) { G.next(P, C); egg = 0; M = 1; pal = 1; } }
let rz = 0; const onSize = () => { clearTimeout(rz); rz = setTimeout(async () => { const k0 = L.kx; size(); draw1 = true; if (st && G && !lost && Math.abs(L.kx - k0) > .04) { if (moving) await moving; st = { ...st, kx: L.kx }; await refill(); } }, 60); };
addEventListener('resize', onSize); addEventListener('orientationchange', () => setTimeout(onSize, 380));
// a finger on the picture slides the eye sideways
const pt = e => e.touches ? e.touches[0] : e;
const down = e => { if (e.target.closest('button,select,input')) return; const p = pt(e); drag.on = true; drag.sx = p.clientX; drag.sy = p.clientY; drag.bx = drag.tx; drag.by = drag.ty; if (birth < 5.6 && !born) skip(); };
const move = e => { if (!drag.on) return; const p = pt(e), w = Math.min(innerWidth, 500); drag.tx = clamp(drag.bx - (p.clientX - drag.sx) / w * 1.6, -1, 1); drag.ty = clamp(drag.by + (p.clientY - drag.sy) / w * 1.2, -.7, 1); };
document.addEventListener('pointerdown', down); document.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { drag.on = false; });
document.addEventListener('touchmove', e => { if (!e.target.closest('select,input')) e.preventDefault(); }, { passive: false });
for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
let born = false, skip = () => {};

// ---------------------------------------------------------------- words
const esc = s => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const LEAD = ['春天生的人，心里总有东西在往外长。', '夏天生的人，心里装得下很大的地方。', '秋天生的人，看得远，要的是开阔。', '冬天生的人，沉得住气，心里有底。'];
const LAND = [['forest', '一片林子', '重的沉下去，成了地。<br>林子从地里长出来。'], ['sea', '一片海', '重的沉下去，汇到一处，<br>成了海。'], ['mountain', '连绵的山', '重的沉下去，又顶起来，<br>成了山。'], ['plain', '望不到边的平野', '重的沉下去，一路铺开，<br>成了平野。']];
const skyName = (id, night) => ({ clear: night ? '满天星的' : '晴得通透的', rain: '雨刚停、挂着虹的', mist: '贴着地起雾的', cloud: '大朵云堆起来的' })[id] + (night ? '夜' : '天');
const SKYS = ['clear', 'rain', 'mist', 'cloud'];
const NATURE = [['grow', '认准的事，不用人推，自己就往上长。', '光往上长。'], ['warm', '人一到，场子就热了。', '光很满，照得到所有人。'], ['steady', '答应过的事，没有落空的。', '光稳稳挂住了。'], ['sharp', '眼光准，下手快，该断就断。', '光很利，一眼就看见。'], ['deep', '话不多，看得深，再绕的路也走得到。', '光藏着一半，越看越深。']];
const OUTLET = [['say', '说出来', '一条大河，直直地开过来。'], ['write', '写下来', '一条细长的河，一笔写到底。'], ['move', '动起来', '河水散开又合上，一刻不停。'], ['make', '做出点什么', '河一折一折，走出自己的道。'], ['draw', '画下来、拍下来', '河划了一道大弧，绕到你跟前。'], ['sing', '唱出来、弹出来', '五条水，并着往前走。']];
const WAYS = [['high', '往高处去', '一座主峰，立在你正前方。'], ['far', '往远处去', '两排石柱，一直排到天边。'], ['deep', '往深处去', '两面崖，让出一道口子。'], ['root', '在一处扎下根', '一棵大树，在这儿站住了。']];

const ui = document.getElementById('ui'), top = document.getElementById('top'), bot = document.getElementById('bot'); let pending = null;
const pick = () => new Promise(r => { pending = r; });
bot.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b || b.disabled || !pending || ui.classList.contains('out')) return; b.classList.add('on'); const r = pending; pending = null; r(b.dataset.v); });
const lines = a => a.map((h, i) => h.replace(/^<(\w+)/, `<$1 style="--i:${i}"`)).join('');
async function hide() { ui.classList.add('out'); await wait(400); }
async function show(scene, a, b) { await hide(); document.body.dataset.scene = scene; top.innerHTML = lines(a); bot.innerHTML = b; void ui.offsetWidth; ui.classList.remove('out'); if (STILL && G) { if (scene === 'end') { rise = 1; pal = 1; flash = 0; sweep = -1; kickA = 0; push = 3; } if (!st) birth = 90; time = 20; G.draw(uniforms(), N, W0, H0); window.__still = (window.__still || 0) + 1; } }
const opts = (l, c = 'o') => l.map(([v, t]) => `<button class="${c}" data-v="${v}">${t}</button>`).join('');
// the answer goes into the world: the screen is left to the picture, then one line says what came of it
async function answer(step, day, a, html) { ui.classList.add('out'); await Promise.all([go(step, day, a), wait(260)]); await wait(1150); await show('said', [`<p class="q">${html}</p>`], ''); await wait(2100); if (moving) await moving; }

function birthForm() {
  const now = new Date().getFullYear(); let ys = ''; for (let y = now; y >= 1930; y--) ys += `<option${y === 1998 ? ' selected' : ''}>${y}</option>`;
  let ms = '<option value="">月</option>'; for (let m = 1; m <= 12; m++) ms += `<option value="${m}">${m} 月</option>`;
  const hs = '<option value="">几点出生（可不填）</option>' + A.HOURS.map((h, i) => `<option value="${i}">${h[0]}　${h[1]}</option>`).join(''), ps = '<option value="">出生地（可不填）</option>' + A.PLACES.map(p => `<option>${p}</option>`).join('');
  return `<div class="form"><div class="row"><select id="by" aria-label="年">${ys}</select><select id="bm" aria-label="月">${ms}</select><select id="bd" aria-label="日"><option value="">日</option></select></div><div class="row opt"><select id="bh" aria-label="几点出生">${hs}</select><select id="bp" aria-label="出生地">${ps}</select></div><button class="go" id="ok" data-v="ok" disabled>就是这一天</button></div>`;
}
function wireBirth() {
  const [by, bm, bd, ok] = ['by', 'bm', 'bd', 'ok'].map(i => bot.querySelector('#' + i));
  const days = () => { const n = bm.value ? A.daysIn(+by.value, +bm.value) : 31, cur = +bd.value; let h = '<option value="">日</option>'; for (let d = 1; d <= n; d++) h += `<option value="${d}"${d === cur ? ' selected' : ''}>${d} 日</option>`; bd.innerHTML = h; ok.disabled = !(bm.value && bd.value); };
  by.onchange = bm.onchange = days; bd.onchange = () => { ok.disabled = !(bm.value && bd.value); }; days();
}
const readDay = (y, m, d, slot) => { const t = A.termOf(y, m, d); return { term: t.name, since: t.since, words: A.dayWords(t), season: A.season(t.k), part: A.part(slot), key: A.key(y, m, d) }; };

async function run() {
  if (!CALM && G && !FAST) await Promise.race([wait(6100), new Promise(r => { skip = () => { birth = Math.max(birth, 7.2); r(); }; })]);
  born = true; if (FAST) birth = 90;
  await show('open', ['<h1>一切还没分开</h1>', '<p>没有天，没有地，也还没有你。</p>'], '<button class="go" data-v="go">从我出生那天说起</button>');
  await pick(); birth = 90; kick(.7); anim(1.1, u => { form = u; });
  await show('birth', ['<p class="q">你是哪一天来的？</p>', '<p>天地从这一天开。</p>'], birthForm()); wireBirth();
  await pick();
  const v = id => bot.querySelector(id).value, b = { y: +v('#by'), m: +v('#bm'), d: +v('#bd'), slot: v('#bh') === '' ? null : +v('#bh'), place: v('#bp') || null };
  const day = readDay(b.y, b.m, b.d, b.slot), a = {}, hr = b.slot == null ? null : A.HOURS[b.slot], night = day.part === 3;
  // the waist of the chaos opens: one hard push in, and as the eye springs back the light breaks through
  ui.classList.add('out'); await go(0, day, a); crack = CALM || STILL ? 9 : 0; if (CALM || STILL) tilt = 0; kick(1); setTimeout(() => { if (!CALM && !STILL) flash = 1; }, 520);
  await wait(3300);
  await show('seam', [`<p class="date">${b.y} 年 ${b.m} 月 ${b.d} 日</p>`, `<h2>${day.words}${hr ? '，' + hr[0] : ''}</h2>`, `<p>${hr ? hr[2] + '的时候，' : ''}你来了。<br>混沌从这里分开，有了上，有了下。</p>`], '<button class="go" data-v="go">看它开出什么</button>');
  await pick();

  await show('q1', [`<p>${LEAD[day.season]}</p>`, '<p class="q">光进来了，你最想先看见——</p>'], opts(LAND));
  a.land = await pick(); await answer(1, day, a, LAND.find(l => l[0] === a.land)[2]);

  window.__guess = { sky: SKYS[(day.key + day.season) % 4], nature: NATURE[day.key][0] };
  const guess = SKYS[(day.key + day.season) % 4], when = A.SEASON[day.season] + (hr ? hr[0] : '');
  await show('q2', ['<p>轻的要升上去，成你的天。</p>', `<p class="q">你像${when}，<br class="pb">${skyName(guess, night)}。</p>`], opts([['yes', '是，就是这样'], ['no', '更像别的']]));
  a.sky = guess;
  if (await pick() === 'no') { await show('q2b', [`<p class="q">那你更像${when}——</p>`], opts(SKYS.filter(s => s !== guess).map(s => [s, skyName(s, night)]), 'w')); a.sky = await pick(); }
  await answer(2, day, a, `轻的升上去，成了天。<br>${skyName(a.sky, night)}，归你。`);

  const nat = NATURE[day.key];
  await show('q3', [`<p>${day.words}来的人，朋友常这样说：</p>`, `<p class="q">「${nat[1]}」</p>`], opts([['yes', '是我'], ['no', '不太像']]));
  a.nature = nat[0];
  if (await pick() === 'no') { await show('q3b', ['<p class="q">那哪一句更像你？</p>'], opts(NATURE.filter(n => n !== nat).map(n => [n[0], n[1]]), 'w')); a.nature = await pick(); }
  await answer(3, day, a, `${night ? '月亮' : '太阳'}出来了。<br>${NATURE.find(n => n[0] === a.nature)[2]}`);

  await show('q4', ['<p>你身上有股闲不住的劲儿，总得有个出口。</p>', '<p class="q">它最常从哪儿出去？</p>'], opts(OUTLET));
  a.outlet = await pick(); await answer(4, day, a, OUTLET.find(o => o[0] === a.outlet)[2]);

  await show('q5', ['<p>天有了，地有了，只差方向。</p>', '<p class="q">往后，你更想——</p>'], opts(WAYS));
  a.way = await pick(); await answer(5, day, a, WAYS.find(w => w[0] === a.way)[2]);

  await show('nick', ['<p>这片天地是你的了。</p>', '<p class="q">朋友们平时怎么叫你？</p>'], '<input type="text" id="nick" maxlength="12" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="昵称"><button class="o" data-v="ok">就叫这个</button><button class="o plain" data-v="skip">跳过</button>');
  const inp = bot.querySelector('#nick'); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); bot.querySelector('[data-v=ok]').click(); } });
  const how = await pick(), nick = how === 'ok' ? inp.value.trim().slice(0, 12) : ''; inp.blur();
  try { localStorage.setItem(KEY, JSON.stringify({ v: 3, birth: b, day, answers: a, nick: nick || null, at: new Date().toISOString() })); } catch (e) {}

  // everything draws back into the line for one beat, and then all of it opens
  await hide(); await anim(.75, u => { dip = u; }); await wait(220);
  st = { ...st, step: 6 }; from = to; to = target(st); if (CALM) pal = 1; else { pal = 0; kick(1.15); flash = 1.3; sweep = 0; } anim(.5, u => { dip = 1 - u; }); anim(3.4, u => { rise = u; }); anim(18, u => { push = 10 * u; });
  document.body.style.background = G ? '#000' : css(to);
  await wait(3400);
  await show('end', [`<h1>${nick ? esc(nick) : '你'}的天地，开了</h1>`, `<p>${day.words}，就定下的样子。</p>`], '<button class="go" data-v="go">走进去</button>');
  await Promise.race([pick(), STAY ? new Promise(() => {}) : wait(12000)]);
  document.getElementById('veil').classList.add('on'); push += 0; await wait(1000); location.href = '../';
}
if (window.visualViewport) { const vv = visualViewport, fit = () => { const kb = innerHeight - vv.height - vv.offsetTop > 120; ui.style.height = kb ? vv.height + 'px' : ''; ui.style.top = kb ? vv.offsetTop + 'px' : ''; ui.style.bottom = kb ? 'auto' : ''; ui.style.paddingTop = kb ? '14px' : ''; ui.style.paddingBottom = kb ? '12px' : ''; }; vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }

// ---------------------------------------------------------------- pinned frames, for looking: ?pin=1&st=3&b=1995-3-10-6&a=forest,clear,grow,say,root  m= crack= bt= flash= sweep= push= par=
async function pinned() {
  time = qf('t', 20); birth = qf('bt', 90); size();
  if (Q.has('st')) {
    const n = +Q.get('st'), b = (Q.get('b') || '1995-3-10-6').split('-').map(Number), q = (Q.get('a') || 'forest,clear,grow,say,root').split(','), day = readDay(b[0], b[1], b[2], isNaN(b[3]) ? null : b[3]), a = { land: q[0], sky: q[1], nature: q[2], outlet: q[3], way: q[4] };
    for (let k = Q.has('m') ? Math.max(0, n - 1) : n; k <= n; k++) { moving = null; settle = null; await go(k, day, a); M = pal = 1; if (!k) { crack = 9; tilt = 0; } }
    M = qf('m', 1); pal = qf('pal', ss(0, 1, M)); egg = n ? 0 : 1; crack = qf('crack', 9); tilt = qf('tilt', crack > 1 ? 0 : 1); flash = qf('flash', 0); sweep = qf('sweep', -1); push = qf('push', n === 6 ? 3 : 0); rise = qf('rise', n === 6 ? 1 : 0); if (Q.has('kick')) { kickT = .16; kickA = +Q.get('kick'); } if (Q.has('par')) [drag.x, drag.y] = Q.get('par').split(',').map(Number); dip = qf('dip', 0);
  }
  G.draw(uniforms(), Math.min(N, TIERS[3].n), W0, H0); window.__shot = true;
}
window.__ob = { get tier() { return tier; }, get slow() { return slow; }, get M() { return M; }, get birth() { return birth; }, get st() { return st; }, get gl() { return !!G; }, get N() { return N; }, get avg() { return avg; }, get raf() { return raf; }, drag,
  // share of the picture that is lit, drawn now and read back: a black screen must not pass a test
  lit() { if (!G) return -1; const gl = G.gl, w = W0, h = H0, d = new Uint8Array(w * h * 4); G.draw(uniforms(), Math.min(N, TIERS[tier].n), w, h); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 36) n++; return n / (w * h); } };
if (start()) { if (PIN) tier = 3; best = Math.min(3, tier + 1); cloud(); size(); W.bakeEgg(N, P, C); G.cloud(N, P, C, S); if (PIN && !STILL) pinned(); else { resume(); run(); } }
else { G = null; document.body.style.background = 'radial-gradient(circle at 50% 50%,#ffe9b8 0,#b9822f 2%,#3a2508 16%,#000 52%)'; cv.style.display = 'none'; resume(); run(); }
