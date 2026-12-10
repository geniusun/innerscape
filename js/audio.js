// 铁砂桌 · sound, all synthesised: dry hiss of filings, a low magnetic hum, brass rubbed and struck.
let ctx = null, master = null, muted = false, noiseBuf = null;
const T = { hiss: 0.05, hum: 0.5, detune: 1, wind: 0, rub: 0, record: 0 };
const N = {};

function noise() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random() * 2; s.start(0, Math.random() * 2); return s; }
function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
function filt(type, f, q = 0.7) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
function gain(v) { const g = ctx.createGain(); g.gain.value = v; return g; }

export function start() {
  if (ctx) { resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  // iOS: play as "ambient" — obeys the ring/silent switch and doesn't cut off the owner's own music
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* older Safari */ }
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
  master = gain(0); master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime + 0.05, 0.3);   // fade in: no click when the context wakes
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  chain(master, comp, ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // filings: dry, thin, like rain on tin but without the water
  N.hiss = gain(0); const hp = filt('highpass', 4200), bp = filt('peaking', 7600, 1.2); bp.gain.value = 8; chain(noise(), hp, bp, N.hiss, master);
  N.hissLfo = ctx.createOscillator(); N.hissLfo.frequency.value = 0.31; const lg = gain(0.012); chain(N.hissLfo, lg, N.hiss.gain); N.hissLfo.start();
  // the stone: two low tones that beat against each other until the forest lines up
  N.hum = gain(0); const hl = filt('lowpass', 240);
  N.o1 = ctx.createOscillator(); N.o1.type = 'sawtooth'; N.o1.frequency.value = 55;
  N.o2 = ctx.createOscillator(); N.o2.type = 'sawtooth'; N.o2.frequency.value = 55.9;
  N.o3 = ctx.createOscillator(); N.o3.type = 'sine'; N.o3.frequency.value = 110.2;
  const g3 = gain(0.5); N.o1.connect(hl); N.o2.connect(hl); chain(N.o3, g3, hl); chain(hl, N.hum, master);
  N.o1.start(); N.o2.start(); N.o3.start();
  // summit wind
  N.wind = gain(0); N.windF = filt('bandpass', 420, 0.5); chain(noise(), N.windF, N.wind, master);
  // brass under a rubbing finger
  N.rub = gain(0); N.rubF = filt('bandpass', 310, 9); const rubF2 = filt('bandpass', 930, 14), rg2 = gain(0.5);
  const rn = noise(); chain(rn, N.rubF, N.rub, master); chain(rn, rubF2, rg2, N.rub);
  // the record after the ring: even, with dust in the groove
  N.rec = gain(0); chain(noise(), filt('bandpass', 2600, 0.4), N.rec, master);
}
// iOS suspends or "interrupts" the context (a call, the app switcher, a locked screen); any later touch brings it back
export function resume() { if (ctx && ctx.state !== 'running' && !document.hidden) { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } }
export function suspend() { if (ctx && ctx.state === 'running') { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } }
export function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.2); }
export const isMuted = () => muted;
export function set(k, v) { T[k] = v; }

function ping(f, g, dur, when = 0, type = 'sine') {
  if (!ctx) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), a = gain(0);
  o.type = type; o.frequency.value = f;
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  chain(o, a, master); o.start(t); o.stop(t + dur + 0.05);
}
function burst(f, q, dur, g, type = 'bandpass', when = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when, s = noise(), b = filt(type, f, q), a = gain(0);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  chain(s, b, a, master); s.stop(t + dur + 0.1);
}
// grains knocking: very short, very high, dry
export function clink(n = 1, g = 0.035) { for (let i = 0; i < n; i++) ping(3800 + Math.random() * 5200, g * (0.4 + Math.random() * 0.6), 0.03 + Math.random() * 0.05, Math.random() * 0.12, 'triangle'); }
export function comb(speed) { burst(6500 + Math.random() * 2000, 0.7, 0.16, Math.min(0.11, 0.03 + speed * 0.05), 'highpass'); if (Math.random() < 0.6) clink(1 + (speed > 0.6 ? 2 : 0), 0.03); }
export function rustle() { for (let i = 0; i < 6; i++) burst(5200 + Math.random() * 3000, 0.6, 0.35, 0.05, 'highpass', i * 0.09 + Math.random() * 0.05); clink(8, 0.03); }
// struck brass: inharmonic partials, long tail
export function brass(f = 392, g = 0.12, dur = 3.2) { [[1, 1], [2.76, 0.5], [5.4, 0.28], [8.93, 0.14]].forEach(([m, a], i) => ping(f * m, g * a, dur / (1 + i * 0.7))); }
export function chime() { brass(523, 0.07, 2.2); setTimeout(() => brass(784, 0.05, 2.4), 160); }
export function tick() { ping(1900 + Math.random() * 300, 0.04, 0.12, 0, 'triangle'); }
export function step(onSand) { if (onSand) burst(5200 + Math.random() * 2500, 0.8, 0.07, 0.035, 'highpass'); else ping(1400 + Math.random() * 500, 0.012, 0.05, 0, 'triangle'); }
export function voice(kind) {
  if (kind === 'pan') { ping(98, 0.10, 1.3); ping(98 * 2.76, 0.035, 1.0); }
  else if (kind === 'gui') { ping(2400, 0.03, 0.05, 0, 'square'); ping(2400, 0.03, 0.05, 0.11, 'square'); }
  else clink(4, 0.03);
}
// the ring comes down: one long bright tone, then the room is quiet
export function ringDrop() {
  if (!ctx) return;
  burst(180, 0.7, 0.5, 0.35, 'lowpass');
  [[196, 1, 14], [196 * 2.01, 0.6, 12], [196 * 2.76, 0.45, 10], [196 * 4.07, 0.3, 8], [196 * 5.4, 0.22, 6.5], [196 * 8.93, 0.10, 4]].forEach(([f, a, d]) => { ping(f, 0.11 * a, d); ping(f * 1.004, 0.06 * a, d * 0.9); });
}
export function ringHum(v) { T.ring = v; }

export function update(dt) {
  if (!ctx) return;
  const t = ctx.currentTime, k = 0.25;
  N.hiss.gain.setTargetAtTime(T.hiss, t, k);
  N.hum.gain.setTargetAtTime(T.hum * 0.085, t, 0.5);
  N.o2.frequency.setTargetAtTime(55 + T.detune * 1.7, t, 0.3); N.o3.frequency.setTargetAtTime(110 + T.detune * 0.9, t, 0.3);
  N.wind.gain.setTargetAtTime(T.wind * 0.16, t, 0.8); N.windF.frequency.setTargetAtTime(380 + 160 * Math.sin(t * 0.23) + 90 * Math.sin(t * 0.61), t, 0.5);
  N.rub.gain.setTargetAtTime(T.rub * 0.5, t, 0.08);
  N.rec.gain.setTargetAtTime(T.record * 0.035, t, 1.2);
  T.rub *= Math.pow(0.02, dt);
  if (T.record > 0.5 && Math.random() < dt * 5) ping(2500 + Math.random() * 4000, 0.012, 0.012, 0, 'square');   // dust in the groove
}
