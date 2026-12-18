// the walk through (the stone comes down a little with each step): opening -> day -> hour -> place -> the moment -> six light questions -> the end -> ../
import { createGL } from './gl.js';
import { read, SEASON } from './script.js';
import { HOURS, PLACES, daysIn, jdn, termOf } from './almanac.js';

const Q = new URLSearchParams(location.search), $ = id => document.getElementById(id);
const NOR = Q.has('norender'), SLOW = +Q.get('slow') || 0, STAY = Q.has('stay'), CLX = +Q.get('clx') || 0, KEY = 'innerscape.onboard';
const gl = createGL($('gl'), { q: +Q.get('q') || 0, keep: Q.has('keep') });
const st = { stage: '', birth: { y: 1998, m: 6, d: 15, h: null, place: null }, dated: false, houred: false, placed: false, n: 0, answers: {}, reading: null, ending: false, qi: 0 };
let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { }
if (saved && saved.birth && !Q.has('fresh')) Object.assign(st.birth, { y: saved.birth.y, m: saved.birth.m, d: saved.birth.d, h: saved.birth.h ?? null, place: saved.birth.place ?? null });

// ---------- the picture follows the answers: every confirmation lets the stone down a little further
const NEUT = [1, .86, .66], COLD = [.55, .68, .85];
const SEAS = [[1, .92, .66], [1, .84, .56], [1, .7, .42], [.86, .92, 1]];
const SKY = { amber: [1, .64, .34], afterrain: [1, .93, .7], mist: [.9, .95, .96], noon: [1, .95, .8], snow: [.78, .88, 1], dusk: [1, .74, .46] };
const QGAP = [.54, .45, .37, .3, .23, .17];
const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function apply(soft) {
  const b = st.birth, n = st.n, o = {};
  o.gap = !st.stage || st.stage === 'open' ? 1.25 : !st.dated ? 1 : !st.houred ? .8 : !st.placed ? .72 : n === 0 ? .64 : QGAP[n - 1];
  o.soft = !!soft; o.glow = 1 + (1.25 - o.gap) * .75; o.seed = 1;
  let C = NEUT, K = COLD, x = 0;
  if (st.dated && st.reading) C = mix3(NEUT, SEAS[st.reading.season], .8);
  if (st.houred && b.h != null) { const ch = b.h * 2, night = ch < 5 || ch > 19; x = (night ? ((ch + 12) % 24 - 12) : (ch - 12)) / 6 * .13; if (night) { C = mix3(C, [.74, .85, 1], .7); o.glow *= .8; } }
  if (n >= 5 && SKY[st.answers.sky]) C = SKY[st.answers.sky];
  o.C = C; o.K = K; o.sunX = x;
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
const tick = () => liveDate();
const wy = wheel($('w-y'), range(1930, YEAR_NOW, y => y + '<small>年</small>'), b0.y - 1930, tick);
const wm = wheel($('w-m'), range(1, 12, m => m + '<small>月</small>'), b0.m - 1, tick);
const wd = wheel($('w-d'), range(1, daysIn(b0.y, b0.m), d => d + '<small>日</small>'), b0.d - 1, tick);
const wh = wheel($('w-h'), [['不知道', null], ...HOURS.map((h, i) => [`${h[0]}<small>${h[1]}</small>`, i])], b0.h == null ? 0 : b0.h + 1, () => liveHour());
const wp = wheel($('w-p'), [['不说', null], ...PLACES.map(p => [p, p])], b0.place ? Math.max(0, PLACES.indexOf(b0.place) + 1) : 0);
const wheels = { y: wy, m: wm, d: wd, h: wh, p: wp };
function liveDate() {
  const y = wy.value(), m = wm.value(), n = daysIn(y, m);
  if (wd.items.length !== n) wd.fill(range(1, n, d => d + '<small>日</small>'), Math.min(wd.idx, n - 1));
  st.birth.y = y; st.birth.m = m; st.birth.d = wd.value();
}
function liveHour() { st.birth.h = wh.value(); }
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
// sound, all made here: a low air that is always there, and the weight each time the stone stops
let AC = null, master = null;
function sound() { try { const A = window.AudioContext || window.webkitAudioContext; if (!A || NOR || AC) return; AC = new A(); try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { }
  master = AC.createGain(); master.gain.value = 0; master.gain.linearRampToValueAtTime(.9, AC.currentTime + 3.5); master.connect(AC.destination);
  for (const [f, g] of [[55, .09], [82.6, .05], [110.4, .028], [165.3, .012]]) { const o = AC.createOscillator(), v = AC.createGain(); o.frequency.value = f; v.gain.value = g; o.connect(v); v.connect(master); o.start(); }
  const len = AC.sampleRate * 3, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0); let z = 0; for (let i = 0; i < len; i++) { z = z * .985 + (Math.random() * 2 - 1) * .015; d[i] = z * 6; }
  const src = AC.createBufferSource(), bp = AC.createBiquadFilter(), v = AC.createGain(); src.buffer = buf; src.loop = true; bp.type = 'lowpass'; bp.frequency.value = 420; v.gain.value = .05; src.connect(bp); bp.connect(v); v.connect(master); src.start(); sound.noise = buf;
} catch (e) { } }
function thud(str, last) { try { if (!AC) return; if (AC.state !== 'running') AC.resume(); const t = AC.currentTime, g = Math.min(1, .3 * str), long = last ? 4.5 : 1.8;
  for (const [f0, f1, a, d] of [[92, 30, 1, long], [184, 58, .5, long * .5], [330, 120, .16, .25]]) { const o = AC.createOscillator(), v = AC.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + .6); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g * a, t + .012); v.gain.exponentialRampToValueAtTime(1e-4, t + d); o.connect(v); v.connect(master); o.start(t); o.stop(t + d + .1); }
  const s = AC.createBufferSource(), lp = AC.createBiquadFilter(), v = AC.createGain(); s.buffer = sound.noise; lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(90, t + long); v.gain.setValueAtTime(g * 1.6, t); v.gain.exponentialRampToValueAtTime(1e-4, t + long); s.connect(lp); lp.connect(v); v.connect(master); s.start(t); s.stop(t + long + .1);
} catch (e) { } }
gl.onImpact = (str, last) => { thud(str, last); try { if (navigator.vibrate) navigator.vibrate(last ? [60, 40, 120] : 30); } catch (e) { } };
document.addEventListener('visibilitychange', () => { if (AC) document.hidden ? AC.suspend() : AC.resume(); });
document.addEventListener('touchend', () => { if (AC && AC.state !== 'running' && !document.hidden) AC.resume(); }, { passive: true });
$('b-open').addEventListener('click', () => { sound(); show('date'); apply(true); });
$('b-date').addEventListener('click', () => { liveDate(); st.dated = true; st.reading = read(st.birth); show('hour'); apply(); rec(); });
$('b-hour').addEventListener('click', () => { st.birth.h = wh.value(); st.houred = true; st.reading = read(st.birth); show('place'); apply(); rec(); });
$('b-place').addEventListener('click', () => {
  st.birth.place = wp.value(); st.placed = true; st.reading = read(st.birth); apply(); save(false);
  $('m-lines').innerHTML = st.reading.moment.map(s => `<span>${s}</span>`).join(''); show('moment'); rec();
  later(MOMENT, () => { askQ(0); show('q'); rec(); });
});
for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => { const to = b.dataset.back; if (to === 'date') { st.dated = st.houred = false; } else st.houred = st.placed = false; show(to); apply(); rec(); });
const MOMENT = 5200, GROW = 2300, LAND = 3400;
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
  st.answers[q.id] = v; if (how) st.answers[q.id + 'How'] = how; st.n = st.qi + 1; apply(); save(false);
  $('nick').blur(); $('s-q').classList.add('swap');
  if (st.n >= st.reading.qs.length) return later(1900, finish);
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
  st.ending = true; const out = save(true); window.__done = out; rec();
  $('e-lines').innerHTML = st.reading.ending(st.answers.nick).map(s => `<span>${s}</span>`).join('');
  gl.land(LAND);                                                             // the last of the way down, onto the water
  later(LAND + 500, () => { show('end');
    later(6400, () => { $('mk').textContent = st.reading.making; show('make'); gl.dawn(4600);
      if (CLX) return gl.hold(CLX);
      later(4300, () => $('veil').classList.add('on'));
      later(5500, () => { window.__gone = true; if (!STAY) location.href = '../'; }); }); });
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
