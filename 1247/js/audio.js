// 十二点四十七 · sound, all synthesised: a bronze bell, water underfoot, wind in rapeseed, a stone down a well. No music.
let ctx = null, master = null, bus = null, muted = false, noiseBuf = null;
const T = { wind: 0.3, hum: 0, insects: 0, duck: 1 };
const N = {};
function noise() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(0, Math.random() * 2); return s; }
function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
function filt(type, f, q = 0.7) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
function gain(v) { const g = ctx.createGain(); g.gain.value = v; return g; }

export function start() {
  if (ctx) { resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* older Safari */ }
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
  master = gain(0); master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime + 0.05, 0.4);
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
  chain(master, comp, ctx.destination);
  bus = gain(1); bus.connect(master);                       // everything but the bell: this is what goes quiet while the sky turns over
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  N.wind = gain(0); N.windF = filt('bandpass', 520, 0.5); chain(noise(), N.windF, N.wind, bus);
  N.leaf = gain(0); chain(noise(), filt('highpass', 3200), N.leaf, bus);
  N.hum = gain(0); const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.frequency.value = 49; o2.frequency.value = 98.3; const g2 = gain(0.35); o1.connect(N.hum); chain(o2, g2, N.hum); N.hum.connect(master); o1.start(); o2.start();
  // night insects: thin high tones, pulsing
  N.ins = gain(0); const hp = filt('highpass', 2500);
  for (const [f, rate] of [[4350, 31], [4720, 27.5], [5160, 34]]) { const o = ctx.createOscillator(); o.frequency.value = f; const a = gain(0), l = ctx.createOscillator(); l.type = 'square'; l.frequency.value = rate; const lg = gain(0.5); a.gain.value = 0.5; chain(l, lg, a.gain); chain(o, a, hp); o.start(); l.start(); }
  chain(hp, N.ins, bus);
}
export function resume() { if (ctx && ctx.state !== 'running' && !document.hidden) { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } }
export function suspend() { if (ctx && ctx.state === 'running') { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } }
export function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.2); }
export const isMuted = () => muted;
export function set(k, v) { T[k] = v; }

function ping(f, g, dur, when = 0, type = 'sine', out = bus, attack = 0.005) {
  if (!ctx) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), a = gain(0);
  o.type = type; o.frequency.value = f;
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + attack); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  chain(o, a, out); o.start(t); o.stop(t + dur + 0.05); return o;
}
function burst(f, q, dur, g, type = 'bandpass', when = 0, out = bus) {
  if (!ctx) return;
  const t = ctx.currentTime + when, s = noise(), b = filt(type, f, q), a = gain(0);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  chain(s, b, a, out); s.stop(t + dur + 0.1);
}
// a cast bell: low, long, the partials beating slowly against their twins
const PART = [[0.5, 0.55, 15], [1, 1, 12], [1.19, 0.42, 8.5], [1.5, 0.26, 6.5], [2.0, 0.46, 5.5], [2.51, 0.2, 4], [3.01, 0.14, 3], [4.16, 0.08, 2.2]];
export function bell(g = 0.2) {
  if (!ctx) return;
  burst(700, 0.6, 0.09, g * 0.9, 'lowpass', 0, master);
  for (const [m, a, d] of PART) { ping(98 * m, g * a, d, 0, 'sine', master); ping(98 * m * 1.0035, g * a * 0.55, d * 0.92, 0, 'sine', master); }
}
// the one in the water: the same bell heard through a field of water
export function bellFar() {
  if (!ctx) return;
  const lp = filt('lowpass', 230, 0.4), g = gain(1.5); chain(lp, g, master);
  for (const [m, a, d] of PART.slice(0, 5)) ping(98 * m * 0.995, 0.16 * a, d * 0.8, 0.05, 'sine', lp, 0.12);
  setTimeout(() => { try { g.disconnect(); } catch (e) { /* gone */ } }, 16000);
}
export function step(wet) {
  if (!ctx) return;
  if (wet) { burst(1100 + Math.random() * 700, 0.9, 0.16, 0.05, 'bandpass'); const o = ping(260 + Math.random() * 60, 0.035, 0.14); if (o) o.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.13); burst(3800, 0.5, 0.2, 0.012, 'highpass', 0.04); }
  else burst(190 + Math.random() * 60, 0.8, 0.07, 0.07, 'lowpass');
}
export function lap() { burst(700, 0.7, 0.5, 0.03, 'bandpass'); burst(1500, 0.8, 0.35, 0.018, 'bandpass', 0.18); }
export function plop() { if (!ctx) return; const o = ping(420, 0.09, 0.3); if (o) o.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.25); burst(1300, 0.7, 0.5, 0.05, 'bandpass', 0.02); ping(620, 0.02, 0.9, 0.12); }
export function drip() { const o = ping(900 + Math.random() * 300, 0.012, 0.25); if (o && ctx) o.frequency.exponentialRampToValueAtTime(1700, ctx.currentTime + 0.06); }
export function click() { ping(1500, 0.03, 0.05, 0, 'triangle'); burst(2400, 1.5, 0.05, 0.03); }
export function twang() { if (!ctx) return; const o = ping(150, 0.09, 0.5, 0, 'triangle'); if (o) o.frequency.exponentialRampToValueAtTime(95, ctx.currentTime + 0.4); burst(2600, 0.6, 0.3, 0.03, 'highpass', 0.03); }
export function thunk() { ping(118, 0.14, 0.16, 0, 'triangle'); burst(420, 1.2, 0.08, 0.1, 'bandpass'); }
export function rustle() { for (let i = 0; i < 4; i++) burst(3600 + Math.random() * 2400, 0.5, 0.22, 0.03, 'highpass', i * 0.06); }
export function ropeThud() { ping(74, 0.16, 0.35, 0, 'sine'); burst(240, 0.8, 0.1, 0.06, 'lowpass'); }
export function sink() { if (!ctx) return; burst(300, 0.5, 2.4, 0.1, 'lowpass'); const o = ping(200, 0.05, 2.2); if (o) o.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 2); }
export function bellHint() { ping(196, 0.006, 3.5, 0, 'sine', master, 1.2); ping(294, 0.003, 2.6, 0, 'sine', master, 1.0); }

export function update() {
  if (!ctx) return;
  const t = ctx.currentTime;
  bus.gain.setTargetAtTime(T.duck, t, 0.6);
  N.wind.gain.setTargetAtTime(T.wind * (0.05 + 0.03 * Math.sin(t * 0.21) + 0.02 * Math.sin(t * 0.53)), t, 0.6);
  N.windF.frequency.setTargetAtTime(480 + 160 * Math.sin(t * 0.17) + 70 * Math.sin(t * 0.61), t, 0.5);
  N.leaf.gain.setTargetAtTime(T.wind * (0.006 + 0.005 * Math.sin(t * 0.33 + 1)), t, 0.5);
  N.hum.gain.setTargetAtTime(T.hum * 0.05, t, 1.5);
  N.ins.gain.setTargetAtTime(T.insects * 0.012, t, 2);
}
