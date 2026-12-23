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
let BP, BC, BS; // the ball has its own points; they never change place
function cloud() { // the arrays: the world, empty so far, and the ball
  N = qf('n', TIERS[tier].n); P = new Float32Array(N * 4); C = new Uint8Array(N * 4); S = new Uint8Array(N * 4); BP = new Float32Array(N * 4); BC = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) { S[i * 4] = W.h1(i, 60) * 255; S[i * 4 + 1] = W.h1(i, 61) * 255; S[i * 4 + 2] = W.role(i); S[i * 4 + 3] = W.isBird(i) ? 1 + W.span(i) * 254 : 0; P[i * 4 + 2] = -60; }
  W.bakeEgg(N, BP, BC); fill();
}
const fill = () => { G.ball(N, BP, BC, S); G.cloud(N, P, C, S); };
const lens = () => { const asp = innerWidth / innerHeight, tanV = asp < 1 ? .47 : .40; return { asp, tanV, kx: Math.max(.47, tanV * asp * 1.25 + .06) }; };
let L = lens();
function size() {
  const d = Q.has('q') ? +Q.get('q') : Math.min(TIERS[tier].d, Math.max(1, devicePixelRatio || 1)), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } W0 = w; H0 = h; L = lens();
}

// ---------------------------------------------------------------- the state on screen
const OPEN = [.80, .72, .80, .90, .95, 1.1, 3], AIR = [.96, .92, .96, 1, 1, 1, 1.02], LINE = [.10, .04, 0, 0, 0, 0, 0], EDGE = [.55, .6, .7, .8, .85, .95, 1.1];   // how much of the inside is lit, step by step
const GOLD0 = { uMist: 1, cTurf: [0, 0, 0], cBloom: [0, 0, 0], uGl: 0, uNight: 0, uDustH: 6, uPatch: 0, uCl: [0, .6, .1], cRock: [0, 0, 0], cZen: [0, 0, 0], cHor: [0, 0, 0], cSun: [1, .82, .5], uSun: [0, .1, .02, 0], uBeam: 0, cGround: [0, 0, 0], cSnow: [0, 0, 0], uFog: .004, uSea: 0, uDrift: [0, 0, 0], cLine: [1, .78, .42], cam: [0, W.EYE, 0], shift: 0, uSolid: 0, uOpen: 1, uAir: 0, uLine: 0, uEdge: 1 };
let from = GOLD0, to = GOLD0, st = null, field = null, seaA = 0, seaB = 0, windA = 0, windB = 0;
const target = s => { const p = W.palette(s), k = s.step; return { ...p, uSolid: 1, uOpen: OPEN[k], uAir: AIR[k], uLine: LINE[k], uEdge: EDGE[k] }; };
const lp = (a, b, t) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : mix(a, b, t);
let rise = 0, form = 0, time = qf('t', 0), birth = CALM ? 90 : 0, M = 1, Mdur = 2.6, moving = false, pal = 1, kickT = 9, kickA = 0, flash = 0, sweep = -1, push = 0;
// where the eye is: 'out' in front of the ball; 'in' in the world; way: 0 outside, 1 inside. The way in and the way back out are two different paths
let where = 'out', way = 0, back = false;
const kickZ = t => { if (t < .16) { const k = t / .16; return k * k * k; } if (t > 1.5) return 0; const u = t - .16; return Math.exp(-u * 4.2) * Math.cos(u * 7.5); };
const kick = a => { if (CALM) return; kickT = 0; kickA = a; };
const drag = { x: 0, y: 0, tx: 0, ty: 0, on: false, sx: 0, sy: 0, bx: 0, by: 0 };

const RISE = s => !s || !s.a.land ? 0 : s.a.way === 'high' ? 6 : { forest: 9.5, sea: 8, mountain: 10, plain: 7 }[s.a.land];   // how far the eye lifts on the way out
const HEART = .2, FULL = .246, WHOLE = 1.1;       // radius of the world as it sits in the ball at first; how large the world looks in the ball at the end; from here on it covers the screen
function world() {
  const k = pal >= 1 ? 1 : pal * pal * (3 - 2 * pal), U = {}; for (const n in to) if (n !== 'night' && n !== 'land') U[n] = lp(from[n] ?? to[n], to[n], k);
  const sway = CALM ? 0 : 1, z = kickZ(kickT) * kickA, n = Math.min(N, TIERS[tier].n);
  const cx = drag.x * 3.4 + sway * Math.sin(time * .23) * .6, cy = drag.y * 1.6 + sway * Math.sin(time * .17 + 1) * .25, foc = 90, tv = L.tanV, fx = 1 / tv / L.asp, fy = 1 / tv;
  Object.assign(U, {
    uCam: [U.cam[0] + cx, U.cam[1] + cy + RISE(st) * rise, U.cam[2] - z * 5 - push], uF: [fx, fy], uShift: U.shift + cy / foc * fy + (st && st.a.way === 'high' ? .03 : .10) * rise, uShiftX: cx / foc * fx, uT: time, uAsp: L.asp,
    uFog: U.uFog * (1 - .45 * rise * ss(.003, .008, U.uFog)), uSunK: 1 + .3 * rise, uLit: (to.uLitK || 0) * rise, uFlash: flash, uSweep: sweep, uRes: [W0, H0], uM: M, uPx: H0 * .5, uBright: Math.sqrt(Math.min(2.2, 320000 / Math.max(n, 1))), uSwirl: CALM ? 0 : .55, uMinS: Math.max(.9, .75 * W0 / innerWidth) * (n < 150000 ? 1.25 : 1), uCover: .7,
    uSeaA: seaA, uSeaB: seaB, uWindA: windA, uWindB: windB,
  });
  return U;
}
// the ball, and the world as it is seen inside it
function ball(U) {
  if (where === 'in') return null;
  let D, rho; const z = kickZ(kickT) * kickA, wide = L.asp > 1;
  if (back) { const v = 1 - way; D = HEART * Math.pow(W.EGG_Z / HEART, v); rho = Math.exp(mix(Math.log(WHOLE), Math.log(FULL), v)); }
  else { D = (W.EGG_Z + 9 * form * (1 - way)) * Math.pow(HEART / W.EGG_Z, way); rho = D <= HEART * 1.02 ? 9 : Math.tan(Math.asin(HEART / D)); }
  D *= 1 - .22 * z * (back ? 0 : 1);
  const L0 = D * Math.sin(Math.atan(rho)), far = clamp((D - .5) / 16), fy = 1 / L.tanV, fx = fy / L.asp, n = Math.min(N, TIERS[tier].n), on = st ? ss(.022, .06, rho) : 0;
  const c = [(wide ? .43 * L.asp * L.tanV * 1.04 : 0) * far, (wide ? .0 : mix(-.030, .075, form * (back ? 0 : 1))) * far];
  const br = Math.min(birth, 90), seed = br < 1.6 ? 1.25 * Math.pow(clamp(br / 1.3), 1.6) * (1 + .08 * Math.sin(br * 9) * (br < 1.3 ? 0 : 1)) : Math.max(0, 1.25 - (br - 1.6) * .6);
  const T = Math.pow(Math.pow(rho, 6) + Math.pow(.44, 6), 1 / 6), warp = 1 - ss(.30, .8, rho), m = on && rho > .1 ? n * .5 | 0 : n;
  const B = { uF: [fx, fy], uC: c, uPar: [drag.x * .5, drag.y * .3], uD: D, uL: on ? L0 : 0, uRho: rho, uT: time, uBirth: br, uPx: H0 * .5, uBright: Math.sqrt(Math.min(2.6, 320000 / Math.max(m, 1))), uMinS: U.uMinS, uShow: 1, cTint: U.cSun,
    uRes: [W0, H0], uTv: T, uWarp: warp, uIn: on, uGlow: (br < 9 ? ss(1.4, 5, br) : 1) * (back ? 0 : 1 - ss(.02, .10, rho)), uLd: back ? 0 : 1 - ss(.05, .2, rho), uSeed: [seed, 9000 - 6000 * clamp(br / 1.6)], cLine: [1, .78, .42], cHor: U.cHor, cSun: U.cSun, uE: [1, 1], uUV: [1, 1] };
  let X = null;
  if (on) {
    const fw = wide ? Math.min(W0, Math.round(H0 * 1.25)) : W0, fh = wide ? H0 : Math.min(H0, Math.round(W0 * 1.25)), Ex = Math.min(T, (1.02 / fx + Math.abs(c[0])) * T / rho), Ey = Math.min(T, (1.02 / fy + Math.abs(c[1])) * T / rho), px = H0 / 2 * fy;
    const pp = Math.min(fw / 2 / Ex, fh / 2 / Ey, px * Math.max(rho / T / .6, .2) * 1.05), w = Math.max(8, Math.round(pp * 2 * Ex)), h = Math.max(8, Math.round(pp * 2 * Ey)); B.uE = [Ex, Ey]; B.uUV = [w / fw, h / fh];
    X = { w, h, fw, fh, aa: tier > 1 ? 4 : 0, U: { ...U, uF: [1 / Ex, 1 / Ey], uShift: U.uShift / U.uF[1] / Ey, uShiftX: U.uShiftX / U.uF[0] / Ex, uPx: h / 2, uRes: [w, h], uMinS: Math.max(.9, U.uMinS * Math.min(1, pp / px)) } };
  }
  return { B, m, X };
}
function render(n = Math.min(N, TIERS[tier].n)) { const U = world(), b = ball(U); G.draw(U, n, W0, H0, b && b.B, b && b.m, b && b.X); }
// ---------------------------------------------------------------- baking: a slice each frame, so a tap never freezes the page
const breathe = () => new Promise(r => setTimeout(r, 0));
async function bake(s, prev, morph = true) {
  if (!G) return;
  let t0 = performance.now(); const work = async g => { let r; while (!(r = g.next()).done) if (performance.now() - t0 > 7) { await breathe(); t0 = performance.now(); } return r.value; };
  const F = await work(W.field(s)), T = W.treesOf(s, F), [V, I] = await work(W.solids(s, F, prev, T)); F.hadTrees = T.length > 0; await breathe();
  t0 = performance.now(); for (const _ of W.bakeWorld(N, s, P, C, F, T)) if (performance.now() - t0 > 7) { await breathe(); t0 = performance.now(); }
  G.solid(V, I); field = F; return F;
}
async function go(step, day, a) { // the world takes one more thing
  const s = { step, day, a: { ...a }, kx: L.kx, landed: st && st.step >= 5 };
  if (moving) await moving;
  if (G) { await bake(s, field); if (CALM && step) { cv.style.opacity = 0; await wait(380); } G.next(P, C); }
  from = pal >= 1 ? to : lpAll(); to = target(s); if (!step) from = to; st = s; seaA = seaB; windA = windB; seaB = to.uSea; windB = to.uWind; pal = 0; M = 0; Mdur = 2.5; if (CALM) { M = pal = 1; cv.style.opacity = 1; } draw1 = true;
  if (step) { flash = CALM ? 0 : .35; kick(.55); }
  document.body.style.background = G ? '#000' : css(to);
  if (STILL || !step) { M = pal = 1; if (STILL) kickA = flash = 0; }
  moving = G && step && !CALM && !STILL ? new Promise(r => { settle = r; }) : null;
}
const lpAll = () => { const o = {}; for (const n in to) o[n] = typeof to[n] === 'boolean' ? to[n] : lp(from[n] ?? to[n], to[n], pal); return o; };
let settle = null, draw1 = true;
const small = p => { const c = v => `rgb(${v.map(x => Math.round(clamp(x) * 255))})`; return `radial-gradient(circle at 50% 53%,transparent 0 min(41vw,25vh),#d9a552 calc(min(41vw,25vh) + 1px) calc(min(41vw,25vh) + 2px),rgba(120,84,30,.35) calc(min(41vw,25vh) + 4px),#000 calc(min(41vw,25vh) + 26px)),linear-gradient(${c(p.cZen)} 30%,${c(p.cHor)} 55%,${c(p.cGround)} 56%,#000 78%)`; };   // no WebGL: the same ball, with a sky and a ground in it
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
  if (M < 1) { M = Math.min(1, M + dt / Mdur); if (M >= 1 && settle) { const r = settle; settle = null; moving = null; r(); } }
  if (pal < 1) pal = Math.min(1, pal + dt / 2.4);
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
  const idle = (where === 'in' || back) && M >= 1 && pal >= 1 && !anims.size && !drag.on && sweep < 0 && flash === 0; if ((idle || CALM && !draw1) && dt < (CALM ? 90 : 30)) return;
  last = now; tick(Math.min(dt / 1000, slow ? .5 : .1)); if (!G || lost) return;
  if (!slow && !idle && !CALM) ladder(dt);
  render(); lastDraw = now; draw1 = false; fc++; window.__frames = fc; fences.push({ s: G.gl.fenceSync(G.gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t: now }); G.gl.flush();
  if (slow && fc % 8 === 0 && gpuMs < 45) { slow = false; grace = 1; }
  if (hud && fc % 15 === 0) hud.textContent = `${(1000 / (avg || dt)).toFixed(0)} fps  ${(avg || dt).toFixed(1)} ms\ntier ${tier}${slow ? ' slow' : ''}${saver ? ' 30hz' : ''}  ${(Math.min(N, TIERS[tier].n) / 1000) | 0}k pts\n${W0}x${H0}\n${gpu.slice(0, 40)}`;
}
const pause = () => { cancelAnimationFrame(raf); raf = 0; }, resume = () => { if (raf || document.hidden || PIN) return; last = 0; grace = Math.max(grace, .6); raf = requestAnimationFrame(frame); };
document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume()); addEventListener('pagehide', pause); addEventListener('pageshow', resume);
let lost = false;
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; fences = []; if (settle) { M = pal = 1; settle(); settle = null; moving = null; } });
cv.addEventListener('webglcontextrestored', async () => { G = makeGL(cv); if (!G) return; await refill(); lost = false; });
async function refill() { if (lost) { P.fill(0); C.fill(0); for (let i = 0; i < N; i++) P[i * 4 + 2] = -60; fill(); } if (!st) return; await bake({ ...st, landed: true }, null); if (G) { G.next(P, C); M = pal = 1; } }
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
const LAND = [['forest', '一片林子', '你心里有一片林子。<br>累了，就进去走走。'], ['sea', '一片海', '你心里有一片海。<br>很多事，都装得下。'], ['mountain', '连绵的山', '你心里有连绵的山。<br>遇上事，稳得住。'], ['plain', '望不到边的平野', '你心里有一大片平野。<br>没什么放不开的。']];
const skyName = (id, night) => ({ clear: night ? '满天星星的晴夜' : '通透的大晴天', rain: night ? '雨刚停的夜晚' : '雨刚停，挂着彩虹', mist: night ? '起着薄雾的夜晚' : '起着薄雾的天', cloud: night ? '月亮边上堆满云' : '大朵大朵的云' })[id];
const SKYS = ['clear', 'rain', 'mist', 'cloud'], SKYSAY = { clear: '多半是晴的。<br>看得清，也想得开。', rain: '下过雨，也总会放晴。', mist: '不急着跟人说清楚，<br>你自己有数。', cloud: '想法一朵接一朵，<br>装满一整片天。' };
const NATURE = [['grow', '认准的事，不用人推，自己就往前走。', (s, n) => `${s}升起来，光一直往上照。<br>你的那股劲，就是这样。`], ['warm', '人一到，场子就热了。', (s, n) => `又大又亮，人人都照得到。<br>难怪大家爱跟你待着。`], ['steady', '答应过的事，没有落空的。', (s, n) => `稳稳挂在那儿，天天都在。<br>难怪大家信得过你。`], ['sharp', '眼光准，下手快，该断就断。', (s, n) => `一道光，又亮又准。<br>难怪大家拿不定主意就找你。`], ['deep', '话不多，看得深，再绕的路也走得到。', (s, n) => `光从高处，一直照到最远。<br>你看见的，比说出来的多。`]];
const OUTLET = [['say', '说出来', '说出来，就通了。<br>一条大河，直直往前。'], ['write', '写下来', '写下来，就顺了。<br>一条细长的河，流到最远处。'], ['move', '动起来', '动起来，就松快了。<br>河水分开，又合上，一直往前。'], ['make', '做出点什么', '做出来，心里就踏实了。<br>一条河，一折一折往前。'], ['draw', '画下来、拍下来', '画下来，就留住了。<br>一条河，绕个大弯到你跟前。'], ['sing', '唱出来、弹出来', '唱出来，就痛快了。<br>五条水，并排往前流。']];
const WAYS = [['high', '往高处去', '一座高峰，就在正前方。<br>你一抬头就看得见。'], ['far', '往远处去', '一道又一道山脊，排到天边。<br>后面还有很多地方。'], ['deep', '往深处去', '两面高崖，中间有一条路。<br>越往里走，看到的越多。'], ['root', '在一处扎下根', '一棵大树，站在正中间。<br>风再大，它也站得稳。']];

const ui = document.getElementById('ui'), top = document.getElementById('top'), bot = document.getElementById('bot'); let pending = null;
const pick = () => new Promise(r => { pending = r; });
bot.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b || b.disabled || !pending || ui.classList.contains('out')) return; b.classList.add('on'); const r = pending; pending = null; r(b.dataset.v); });
const lines = a => a.map((h, i) => h.replace(/^<(\w+)/, `<$1 style="--i:${i}"`)).join('');
async function hide() { ui.classList.add('out'); await wait(400); }
async function show(scene, a, b) { await hide(); document.body.dataset.scene = scene; top.innerHTML = lines(a); bot.innerHTML = b; void ui.offsetWidth; ui.classList.remove('out'); if (STILL && G) { pal = 1; flash = 0; sweep = -1; kickA = 0; birth = 90; time = 20; render(N); window.__still = (window.__still || 0) + 1; } }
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

// the eye goes in through the shells, or comes back out through them. With reduced motion there is no travel: one picture gives way to the other
async function travel(u0, u1, secs, f = () => { }) {
  if (CALM && G) { cv.style.opacity = 0; await wait(420); f(1); way = u1; draw1 = true; cv.style.opacity = 1; await wait(420); }
  else await anim(secs, u => { way = mix(u0, u1, u); f(u); });
}
async function run() {
  if (!CALM && G && !FAST) await Promise.race([wait(6100), new Promise(r => { skip = () => { birth = Math.max(birth, 7.2); r(); }; })]);
  born = true; if (FAST) birth = 90;
  await show('open', ['<h1>你心里，<br>有一整个世界</h1>', '<p>从外面看不出来，平时只有你自己知道。</p>'], '<button class="go" data-v="go">进去看看</button>');
  await pick(); birth = 90; kick(.7); anim(1.1, u => { form = u; });
  await show('birth', ['<p class="q">你是哪天出生的？</p>', '<p>那天的季节和钟点，决定里面是什么光。</p>'], birthForm()); wireBirth();
  await pick();
  const v = id => bot.querySelector(id).value, b = { y: +v('#by'), m: +v('#bm'), d: +v('#bd'), slot: v('#bh') === '' ? null : +v('#bh'), place: v('#bp') || null };
  const day = readDay(b.y, b.m, b.d, b.slot), a = {}, hr = b.slot == null ? null : A.HOURS[b.slot], night = day.part === 3;
  // from outside it is only this big; then in, through one shell after another, until there is no edge any more
  ui.classList.add('out'); anim(.9, u => { form = 1 - u; });
  await Promise.all([show('outside', ['<p class="q">从外面看，你就这么大。</p>'], ''), go(0, day, a)]); await wait(2100); await hide();
  document.body.style.background = G ? '#000' : css(to); kick(-.5); await travel(0, 1, 5.6); where = 'in';
  await show('seam', ['<h2>里面，这么大。</h2>', `<p>${day.words}${hr ? '，' + hr[0] : ''}，<br class="pb">${hr ? hr[2] + '的时候，' : ''}你出生了。<br>你心里的光，就是那天的光。</p>`], '<button class="go" data-v="go">再往里走</button>');
  await pick();

  await show('q1', ['<p>一个人静下来的时候，</p>', '<p class="q">你心里会去哪儿？</p>'], opts(LAND));
  a.land = await pick(); await answer(1, day, a, LAND.find(l => l[0] === a.land)[2]);

  window.__guess = { sky: SKYS[(day.key + day.season) % 4], nature: NATURE[day.key][0] };
  const guess = SKYS[(day.key + day.season) % 4];
  await show('q2', ['<p>要是把你平时的心情，比作一种天气，</p>', `<p class="q">是不是${skyName(guess, night)}？</p>`], opts([['yes', '是，就是这样'], ['no', '更像别的']]));
  a.sky = guess;
  if (await pick() === 'no') { await show('q2b', ['<p class="q">那更像哪一种？</p>'], opts(SKYS.filter(s => s !== guess).map(s => [s, skyName(s, night)]), 'w')); a.sky = await pick(); }
  await answer(2, day, a, SKYSAY[a.sky]);

  const nat = NATURE[day.key];
  await show('q3', ['<p>别人眼里的你，是不是这样？</p>', `<p class="q">「${nat[1]}」</p>`], opts([['yes', '是我'], ['no', '不太像']]));
  a.nature = nat[0];
  if (await pick() === 'no') { await show('q3b', ['<p class="q">那哪一句更像你？</p>'], opts(NATURE.filter(n => n !== nat).map(n => [n[0], n[1]]), 'w')); a.nature = await pick(); }
  await answer(3, day, a, NATURE.find(n => n[0] === a.nature)[2](night ? '月亮' : '太阳'));

  await show('q4', ['<p>心里攒着一股劲的时候，</p>', '<p class="q">你一般怎么放出来？</p>'], opts(OUTLET));
  a.outlet = await pick(); await answer(4, day, a, OUTLET.find(o => o[0] === a.outlet)[2]);

  await show('q5', ['<p>最后一个问题。</p>', '<p class="q">你心里一直想去的，<br class="pb">是哪个方向？</p>'], opts(WAYS));
  a.way = await pick(); await answer(5, day, a, WAYS.find(w => w[0] === a.way)[2]);

  await show('nick', ['<p>这些，都在你心里。</p>', '<p class="q">朋友们平时怎么叫你？</p>'], '<input type="text" id="nick" maxlength="12" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="昵称"><button class="o" data-v="ok">就叫这个</button><button class="o plain" data-v="skip">跳过</button>');
  const inp = bot.querySelector('#nick'); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); bot.querySelector('[data-v=ok]').click(); } });
  const how = await pick(), nick = how === 'ok' ? inp.value.trim().slice(0, 12) : ''; inp.blur();
  try { localStorage.setItem(KEY, JSON.stringify({ v: 3, birth: b, day, answers: a, nick: nick || null, at: new Date().toISOString() })); } catch (e) {}

  // and back out, through the same shells: all of it was inside the ball
  await hide(); st = { ...st, step: 6 }; from = to; to = target(st); if (CALM || STILL) pal = 1; else { pal = 0; sweep = 0; }
  document.body.style.background = G ? '#000' : small(to);
  await travel(1, 0, 6.2, u => { where = 'out'; back = true; rise = ss(0, .7, u); }); await wait(500);
  await show('end', [`<h1>${nick ? esc(nick) : '你'}心里，<br>有这么大一个世界</h1>`, '<p>从外面看，还是安安静静的一个人。</p>'], '<button class="go" data-v="go">走进去</button>');
  await Promise.race([pick(), STAY ? new Promise(() => {}) : wait(12000)]);
  ui.classList.add('out'); const go2 = travel(0, 1, 1.9); await wait(FAST || CALM ? 0 : 900); document.getElementById('veil').classList.add('on'); await wait(1000); if (!FAST) await go2; location.href = '../';
}
if (window.visualViewport) { const vv = visualViewport, fit = () => { const kb = innerHeight - vv.height - vv.offsetTop > 120; ui.style.height = kb ? vv.height + 'px' : ''; ui.style.top = kb ? vv.offsetTop + 'px' : ''; ui.style.bottom = kb ? 'auto' : ''; ui.style.paddingTop = kb ? '14px' : ''; ui.style.paddingBottom = kb ? '12px' : ''; }; vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }

// ---------------------------------------------------------------- pinned frames, for looking: ?pin=1&st=3&b=1995-3-10-6&a=forest,clear,grow,say,root  in=0..1 (the way in) out=0..1 (the way out) m= bt= flash= sweep= push= par=
async function pinned() {
  time = qf('t', 20); birth = qf('bt', 90); size();
  if (Q.has('st')) {
    const n = +Q.get('st'), b = (Q.get('b') || '1995-3-10-6').split('-').map(Number), q = (Q.get('a') || 'forest,clear,grow,say,root').split(','), day = readDay(b[0], b[1], b[2], isNaN(b[3]) ? null : b[3]), a = { land: q[0], sky: q[1], nature: q[2], outlet: q[3], way: q[4] };
    for (let k = Q.has('m') ? Math.max(0, n - 1) : n; k <= n; k++) { moving = null; settle = null; await go(k, day, a); M = pal = 1; }
    M = qf('m', 1); pal = qf('pal', ss(0, 1, M)); flash = qf('flash', 0); sweep = qf('sweep', -1); push = qf('push', 0); where = 'in';
    if (Q.has('in')) { where = 'out'; way = +Q.get('in'); } if (Q.has('out')) { where = 'out'; back = true; way = 1 - +Q.get('out'); } rise = qf('rise', Q.has('out') ? ss(0, .7, 1 - way) : 0);
    kickA = 0; if (Q.has('kick')) { kickT = .16; kickA = +Q.get('kick'); } if (Q.has('par')) [drag.x, drag.y] = Q.get('par').split(',').map(Number);
  }
  form = qf('form', 0); render(Math.min(N, TIERS[3].n)); window.__shot = true;
}
window.__ob = { get tier() { return tier; }, get slow() { return slow; }, get M() { return M; }, get birth() { return birth; }, get st() { return st; }, get gl() { return !!G; }, get N() { return N; }, get avg() { return avg; }, get raf() { return raf; }, drag,
  // share of the picture that is lit, drawn now and read back: a black screen must not pass a test
  lit() { if (!G) return -1; const gl = G.gl, w = W0, h = H0, d = new Uint8Array(w * h * 4); render(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 36) n++; return n / (w * h); } };
if (start()) { if (PIN) tier = 3; best = Math.min(3, tier + 1); cloud(); size(); if (PIN && !STILL) pinned(); else { resume(); run(); } }
else { G = null; document.body.style.background = 'radial-gradient(circle at 50% 50%,#ffe9b8 0,#b9822f 2%,#3a2508 16%,#000 52%)'; cv.style.display = 'none'; resume(); run(); }
