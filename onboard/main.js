// the walk through: opening -> day -> hour -> place -> the moment -> six light questions -> the end -> ../
import { createGL } from './gl.js';
import { read, SEASON } from './script.js';
import { HOURS, PLACES, daysIn, jdn, termOf } from './almanac.js';

const Q = new URLSearchParams(location.search), $ = id => document.getElementById(id);
const NOR = Q.has('norender'), SLOW = +Q.get('slow') || 0, STAY = Q.has('stay'), CLX = +Q.get('clx') || 0, KEY = 'innerscape.onboard';
const gl = createGL($('gl'), { q: +Q.get('q') || 0, keep: Q.has('keep') });
const st = { stage: '', birth: { y: 1998, m: 6, d: 15, h: null, place: null }, dated: false, houred: false, placed: false, n: 0, answers: {}, reading: null, ending: false, qi: 0 };
let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { }
if (saved && saved.birth && !Q.has('fresh')) Object.assign(st.birth, { y: saved.birth.y, m: saved.birth.m, d: saved.birth.d, h: saved.birth.h ?? null, place: saved.birth.place ?? null });

// ---------- the picture follows the answers
const NEUT = { uA: [.044, .058, .068], uB: [.27, .3, .31], uC: [1, .9, .76] };
const SEAS = [{ uA: [.04, .07, .058], uB: [.34, .41, .33], uC: [1, .93, .72] }, { uA: [.02, .068, .066], uB: [.2, .42, .37], uC: [1, .88, .6] }, { uA: [.072, .056, .05], uB: [.46, .33, .24], uC: [1, .74, .44] }, { uA: [.044, .06, .08], uB: [.36, .42, .48], uC: [.92, .95, 1] }];
const SKY = { amber: { uA: [.058, .058, .074], uB: [.52, .36, .25], uC: [1, .66, .36] }, afterrain: { uA: [.04, .07, .06], uB: [.42, .49, .38], uC: [1, .95, .74] }, mist: { uA: [.06, .075, .08], uB: [.5, .55, .55], uC: [.95, .97, .95] },
  noon: { uA: [.02, .07, .06], uB: [.3, .5, .4], uC: [1, .95, .8] }, snow: { uA: [.03, .05, .08], uB: [.25, .33, .46], uC: [.85, .92, 1] }, dusk: { uA: [.08, .06, .044], uB: [.5, .38, .25], uC: [1, .78, .5] } };
const SKYH = { amber: .075, afterrain: .15, mist: .13, noon: .31, snow: .22, dusk: .05 };
const SHAPE = { forest: [2.2, .17, 1, 0], sea: [1.2, .022, 0, 0], stream: [3.1, .3, .3, 0], city: [2, .13, 0, 1], plain: [1.1, .07, .12, 0] };
const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function apply() {
  const b = st.birth, n = st.n, land = innerWidth > innerHeight, hy = land ? -.07 : -.1, o = { uCond: 0, uSeam: 0, uTilt: 0, uRidge: 0, uSettle: 0, uLight: .95, uSea: 0, uExp: 1 };
  // the rings: the day's place on the year ring (the sun's longitude, from the same reckoning as the words), the hour's cell, how far the points have come in
  const tm = termOf(b.y, b.m, b.d); o.lam = (tm.k * 15 + Math.min(14.5, tm.since * .986)) * Math.PI / 180; o.term = tm.k; o.dated = st.dated ? 1 : 0; o.hour = st.houred && b.h != null ? b.h : -1;
  o.uInst = !st.stage || st.stage === 'open' ? .6 : n >= 5 ? .42 : n >= 3 ? .5 : n >= 1 ? .66 : st.dated ? .95 : .75; o.uGa = n / 6;
  const doy = jdn(b.y, b.m, b.d) - jdn(b.y, 1, 1), ang = doy / 365.25 * Math.PI * 2, tilt0 = Math.sin(ang * 3 + b.y) * .2 + (Math.cos(ang) > 0 ? .16 : -.16);
  let L = [.04, -.16], pal = NEUT, pm = 0, night = false;
  o.flow = ang + .6; o.seed = (jdn(b.y, b.m, b.d) % 997) * .137 + 1;
  if (st.dated) { o.uCond = .52; o.uSeam = .42; o.uTilt = tilt0; o.uLight = .85; L = [Math.sin(ang) * .1, hy + .03]; pal = SEAS[st.reading.season]; pm = .22; }
  if (st.houred) {
    o.uCond = .7; o.uSeam = .62; o.uTilt = tilt0 * .5; o.uLight = .9; pm = .3;
    if (b.h == null) L = [0, hy + .15];
    else { const ch = b.h * 2; night = ch < 5 || ch > 19; const x = night ? ((ch + 12) % 24 - 12) / 6 * .3 : (ch - 12) / 6 * .34, e = night ? .08 + .2 * Math.cos(((ch + 12) % 24 - 12) / 6 * Math.PI / 2) : .05 + .26 * Math.sin(Math.PI * (ch - 6) / 12);
      L = [x * (land ? 2 : 1), hy + e * (n >= 3 ? 1 : n >= 1 ? .55 : .4)]; if (night) o.uLight = .7; }
  }
  if (st.placed) { o.uCond = .85; o.uSeam = .92; o.uTilt = tilt0 * .22; }
  if (n >= 1) { const sc = st.answers.sound; o.uSh = SHAPE[sc]; o.uSea = sc === 'sea' ? 1 : 0; o.uRidge = .5; o.uTilt = 0; o.uCond = .8; pm = .4; }
  if (n >= 2) { o.uLight = 1; o.uRidge = .62; pm = .5; }
  if (n >= 3) { o.uSettle = .55; o.uRidge = .82; o.uSeam = .6; }
  if (n >= 4) { pm = 1; o.uSettle = .72; }
  if (n >= 5) { pal = SKY[st.answers.sky]; pm = 1; o.uSettle = 1; o.uRidge = 1; o.uSeam = .4; o.uLight = 1.05; L = [L[0] || (Math.cos(ang) > 0 ? .16 : -.16), hy + SKYH[st.answers.sky]]; }
  if (n >= 6) o.uExp = 1.1;
  let C = mix3(NEUT.uC, pal.uC, pm); if (night && n < 5) C = mix3(C, [.84, .9, 1], .55);
  o.uA = mix3(NEUT.uA, pal.uA, pm); o.uB = mix3(NEUT.uB, pal.uB, pm); o.uC = C; o.uL = L;
  gl.set(o);
}

// ---------- wheels
function wheel(el, items, idx, onTick) {
  const W = { el, items: [], idx: 0, settle: null }; let timer = 0, lastI = -1, nodes = [];
  const rowH = () => nodes[0] ? nodes[0].offsetHeight || 44 : 44;
  W.fill = (list, i) => { W.items = list; el.innerHTML = '<div class="pad"></div>' + list.map(o => `<div class="it">${o[0]}</div>`).join('') + '<div class="pad"></div>'; nodes = [...el.querySelectorAll('.it')]; lastI = -1; W.go(Math.max(0, Math.min(list.length - 1, i)), false); };
  W.go = (i, smooth) => { W.idx = i; mark(i); const top = i * rowH(); if (smooth && el.scrollTo) el.scrollTo({ top, behavior: 'smooth' }); else el.scrollTop = top; };
  W.value = () => W.items[W.idx][1];
  const mark = i => { if (i === lastI) return; if (nodes[lastI]) nodes[lastI].classList.remove('sel'); if (nodes[i]) nodes[i].classList.add('sel'); lastI = i; };
  el.addEventListener('scroll', () => { const i = Math.max(0, Math.min(W.items.length - 1, Math.round(el.scrollTop / rowH())));
    if (i !== W.idx) { const dir = i > W.idx ? 1 : -1; W.idx = i; mark(i); onTick && onTick(dir); }
    clearTimeout(timer); timer = setTimeout(() => W.settle && W.settle(), 140); }, { passive: true });
  el.addEventListener('click', e => { const it = e.target.closest('.it'); if (it) W.go(nodes.indexOf(it), true); });
  W.fix = () => { el.scrollTop = W.idx * rowH(); };
  W.fill(items, idx); return W;
}
const range = (a, b, f) => { const r = []; for (let i = a; i <= b; i++) r.push([f(i), i]); return r; };
const b0 = st.birth, YEAR_NOW = new Date().getFullYear();
const tick = dir => { gl.spin(dir * .16); liveDate(); };
const wy = wheel($('w-y'), range(1930, YEAR_NOW, y => y + '<small>年</small>'), b0.y - 1930, tick);
const wm = wheel($('w-m'), range(1, 12, m => m + '<small>月</small>'), b0.m - 1, tick);
const wd = wheel($('w-d'), range(1, daysIn(b0.y, b0.m), d => d + '<small>日</small>'), b0.d - 1, tick);
const wh = wheel($('w-h'), [['不知道', null], ...HOURS.map((h, i) => [`${h[0]}<small>${h[1]}</small>`, i])], b0.h == null ? 0 : b0.h + 1, dir => { gl.spin(dir * .12); liveHour(); });
const wp = wheel($('w-p'), [['不说', null], ...PLACES.map(p => [p, p])], b0.place ? Math.max(0, PLACES.indexOf(b0.place) + 1) : 0, dir => gl.spin(dir * .08));
const wheels = { y: wy, m: wm, d: wd, h: wh, p: wp };
function liveDate() {
  const y = wy.value(), m = wm.value(), n = daysIn(y, m);
  if (wd.items.length !== n) wd.fill(range(1, n, d => d + '<small>日</small>'), Math.min(wd.idx, n - 1));
  st.birth.y = y; st.birth.m = m; st.birth.d = wd.value(); if (st.stage === 'date') apply();   // the drift already leans with the day being turned to
}
function liveHour() { st.birth.h = wh.value(); if (st.stage === 'hour') { st.houred = true; st.reading = read(st.birth); apply(); rec(); } }
wy.settle = wm.settle = wd.settle = liveDate; wh.settle = liveHour;

// ---------- stages
const STAGES = ['open', 'date', 'hour', 'place', 'moment', 'q', 'end', 'make'];
function show(name) { st.stage = name; for (const s of STAGES) $('s-' + s).classList.toggle('on', s === name); document.body.dataset.stage = name; if (name === 'date' || name === 'hour' || name === 'place') requestAnimationFrame(() => { for (const k in wheels) wheels[k].fix(); }); }
function rec() {
  const b = st.birth, r = st.reading, parts = [];
  if (st.dated && r) { parts.push(r.dayWords); if (st.houred && r.hourWords) parts.push(r.hourWords); if (st.placed && b.place) parts.push(b.place); }
  $('rec').innerHTML = parts.join('<i>/</i>'); $('rec').classList.toggle('on', parts.length > 0 && st.stage !== 'moment' && !st.ending);
}
function save(done) {
  const r = st.reading, o = { v: 1, at: new Date().toISOString(), done: !!done, birth: { ...st.birth }, read: r ? { term: r.term.name, dayWords: r.dayWords, hourWords: r.hourWords, season: SEASON[r.season], k: r.k } : null, answers: { ...st.answers } };
  try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } return o;
}
const later = (ms, f) => setTimeout(f, ms);
// one very light touch of metal when the rings stop (made here, a few partials that die away fast)
let AC = null;
function clink(g, wait) { try { const A = window.AudioContext || window.webkitAudioContext; if (!A || NOR) return; AC = AC || new A(); if (AC.state === 'suspended') AC.resume(); const t = AC.currentTime + wait;
  for (const [f, a, d] of [[2489, 1, .55], [3731, .45, .34], [5870, .3, .2], [6893, .16, .14], [1244, .2, .8]]) { const o = AC.createOscillator(), v = AC.createGain(); o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g * a, t + .003); v.gain.exponentialRampToValueAtTime(1e-4, t + d); o.connect(v); v.connect(AC.destination); o.start(t); o.stop(t + d + .05); } } catch (e) { } }
$('b-open').addEventListener('click', () => { show('date'); apply(); gl.spin(.3); });
$('b-date').addEventListener('click', () => { liveDate(); st.dated = true; st.reading = read(st.birth); show('hour'); apply(); gl.pulse(); clink(.035, .62); rec(); });
$('b-hour').addEventListener('click', () => { st.birth.h = wh.value(); st.houred = true; st.reading = read(st.birth); show('place'); apply(); gl.pulse(); if (st.birth.h != null) clink(.018, .45); rec(); });
$('b-place').addEventListener('click', () => {
  st.birth.place = wp.value(); st.placed = true; st.reading = read(st.birth); apply(); gl.pulse(); save(false);
  $('m-lines').innerHTML = st.reading.moment.map(s => `<span>${s}</span>`).join(''); show('moment'); rec();
  later(MOMENT, () => { askQ(0); show('q'); rec(); });
});
for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => { const to = b.dataset.back; if (to === 'date') { st.dated = st.houred = false; } else st.houred = st.placed = false; if (to === 'hour') { st.houred = false; } apply(); show(to); rec(); });
const MOMENT = 5200, GROW = 1700;
function askQ(i) {
  const q = st.reading.qs[i], sq = $('s-q'); st.qi = i;
  sq.classList.remove('alt', 'name'); $('q-say').textContent = q.say; $('q-quote').textContent = q.quote ? `「${q.quote}」` : '';
  $('ticks').innerHTML = st.reading.qs.map((_, j) => `<b class="${j <= i ? 'on' : ''}"></b>`).join('');
  if (q.name) { sq.classList.add('name'); $('nick').value = st.answers.nick || ''; return; }
  $('b-yes').textContent = q.yes; $('b-no').textContent = q.no;
  $('alts').innerHTML = q.alts.map(a => `<button data-v="${a[0]}">${q.quoted ? '「' + a[1] + '」' : a[1]}</button>`).join('');
}
function answer(v, how) {
  const q = st.reading.qs[st.qi]; if ($('s-q').classList.contains('swap')) return;
  st.answers[q.id] = v; if (how) st.answers[q.id + 'How'] = how; st.n = st.qi + 1; apply(); gl.pulse(); save(false);
  $('nick').blur(); $('s-q').classList.add('swap');
  if (st.n >= st.reading.qs.length) return later(900, finish);
  later(GROW, () => { askQ(st.n); $('s-q').classList.remove('swap'); });
}
$('b-yes').addEventListener('click', () => answer(st.reading.qs[st.qi].guess[0], 'nod'));
$('b-no').addEventListener('click', () => { const q = st.reading.qs[st.qi]; $('q-say').textContent = q.ask; $('q-quote').textContent = ''; $('s-q').classList.add('alt'); });
$('alts').addEventListener('click', e => { const b = e.target.closest('button'); if (b) answer(b.dataset.v, 'corrected'); });
const nickOf = () => $('nick').value.trim().slice(0, 12);
$('b-nick').addEventListener('click', () => answer(nickOf() || null));
$('b-skip').addEventListener('click', () => { $('nick').value = ''; answer(null); });
$('nick').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); answer(nickOf() || null); } });
function finish() {
  st.ending = true; const out = save(true); window.__done = out;
  $('e-lines').innerHTML = st.reading.ending(st.answers.nick).map(s => `<span>${s}</span>`).join(''); show('end'); rec();
  later(6200, () => { $('mk').textContent = st.reading.making; show('make'); gl.collapse(5200);
    if (CLX) return gl.hold(CLX);
    later(4700, () => $('veil').classList.add('on'));
    later(5900, () => { window.__gone = true; if (!STAY) location.href = '../'; }); });
}

// ---------- phone manners
document.addEventListener('touchmove', e => { if (!e.target.closest || !e.target.closest('.col')) e.preventDefault(); }, { passive: false });
for (const ev of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu']) document.addEventListener(ev, e => e.preventDefault());
const vv = window.visualViewport;
const kb = () => { const k = vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0; document.documentElement.style.setProperty('--kb', k + 'px'); if (k < 1) scrollTo(0, 0); };
if (vv) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); }
let rz = 0; const onResize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { apply(); for (const k in wheels) wheels[k].fix(); kb(); }); };
addEventListener('resize', onResize); addEventListener('orientationchange', () => setTimeout(onResize, 380));

// ---------- the loop
let lastDraw = 0, raf = 0;
function loop(now) {
  raf = requestAnimationFrame(loop);
  if (NOR || document.hidden) return;
  if (now - lastDraw < (SLOW || 12)) return;                                 // touch screens at 120 Hz draw every other frame
  lastDraw = now; gl.frame(now); if (!window.READY) window.READY = true;
}
document.addEventListener('visibilitychange', () => { gl.S.last = 0; });
apply(); gl.snap(); show('open'); raf = requestAnimationFrame(loop); if (NOR || !gl.ok()) window.READY = true;
window.__ob = { st, gl, wheels, apply, read };
