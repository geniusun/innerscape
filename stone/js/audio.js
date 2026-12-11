// 出水石 · sound, all synthesised: thin water over moss, footsteps that tell you what you are standing on, one stone that sounds solid. No music.
let ctx = null, master = null, bus = null, muted = false, noiseBuf = null;
const T = { wind: 0.3, water: 0, flow: 0.4, pitch: 0.5 };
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
  master = gain(0); master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime + 0.05, 0.5);
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
  chain(master, comp, ctx.destination);
  bus = gain(1); bus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  N.wind = gain(0); N.windF = filt('bandpass', 420, 0.5); chain(noise(), N.windF, N.wind, bus);
  // water: a body and a trickle; the trickle is broken up by two slow wobbles so it never settles into a hiss
  N.body = gain(0); N.bodyF = filt('bandpass', 620, 0.8); chain(noise(), N.bodyF, N.body, bus);
  N.tr = gain(0); N.trF = filt('bandpass', 2300, 2.2); const am = gain(0.5); chain(noise(), N.trF, am, N.tr, bus);
  for (const f of [5.3, 8.9]) { const l = ctx.createOscillator(); l.frequency.value = f; const lg = gain(0.25); chain(l, lg, am.gain); l.start(); }
  N.trL = ctx.createOscillator(); N.trL.frequency.value = 0.9; N.trLg = gain(600); chain(N.trL, N.trLg, N.trF.frequency); N.trL.start();
}
export function resume() { if (ctx && ctx.state !== 'running' && !document.hidden) { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } }
export function suspend() { if (ctx && ctx.state === 'running') { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } }
export function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.2); }
export const isMuted = () => muted;
export function set(k, v) { T[k] = v; }

function ping(f, g, dur, when = 0, type = 'sine', out = bus, attack = 0.005) {
  if (!ctx) return null;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), a = gain(0);
  o.type = type; o.frequency.setValueAtTime(f, t);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + attack); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  chain(o, a, out); o.start(t); o.stop(t + dur + 0.05); return o;
}
function burst(f, q, dur, g, type = 'bandpass', when = 0, attack = 0.012) {
  if (!ctx) return;
  const t = ctx.currentTime + when, s = noise(), b = filt(type, f, q), a = gain(0);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + attack); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  chain(s, b, a, bus); s.stop(t + dur + 0.1);
}
const glide = (o, f, d, when = 0) => { if (o && ctx) o.frequency.exponentialRampToValueAtTime(f, ctx.currentTime + when + d); };
// 0 dry moss: brittle. 1 wet moss: soft, a little water in it. 2 in the run itself. 3 beaten earth.
export function step(kind) {
  if (!ctx) return;
  if (kind === 0) { burst(4200 + Math.random() * 1500, 0.7, 0.07, 0.05, 'highpass'); burst(2600, 1.2, 0.05, 0.035, 'bandpass', 0.03); burst(260, 0.8, 0.06, 0.03, 'lowpass'); }
  else if (kind === 1) { burst(240 + Math.random() * 50, 0.7, 0.11, 0.075, 'lowpass'); burst(1500, 0.8, 0.12, 0.014, 'bandpass', 0.03); }
  else if (kind === 2) { burst(1400 + Math.random() * 600, 0.9, 0.14, 0.05, 'bandpass'); glide(ping(300 + Math.random() * 60, 0.03, 0.13), 120, 0.12); }
  else burst(170 + Math.random() * 40, 0.8, 0.08, 0.08, 'lowpass');
}
export function gurgle() { for (let i = 0; i < 3; i++) glide(ping(380 + Math.random() * 260, 0.022, 0.1, i * 0.07 + Math.random() * 0.03), 900 + Math.random() * 500, 0.06, i * 0.07); }
export function soak() { burst(5200, 0.5, 0.9, 0.011, 'highpass', 0, 0.3); }
export function pat() { glide(ping(120, 0.2, 0.16, 0, 'sine'), 58, 0.14); burst(300, 0.7, 0.07, 0.11, 'lowpass'); burst(1800, 0.8, 0.05, 0.02, 'bandpass', 0.01); }
export function knock() { ping(172, 0.2, 0.06, 0, 'triangle', bus, 0.002); ping(431, 0.07, 0.035, 0, 'sine', bus, 0.002); burst(900, 1.5, 0.03, 0.09, 'bandpass', 0, 0.002); }
export function leaves() { for (let i = 0; i < 5; i++) burst(3000 + Math.random() * 2500, 0.6, 0.16, 0.035, 'highpass', i * 0.045); burst(700, 0.8, 0.3, 0.03, 'bandpass', 0.05); }
export function rush() { burst(900, 0.5, 1.6, 0.11, 'bandpass', 0, 0.12); burst(2600, 0.6, 1.1, 0.05, 'bandpass', 0.08, 0.1); for (let i = 0; i < 6; i++) glide(ping(300 + Math.random() * 300, 0.02, 0.12, 0.1 + i * 0.09), 800 + Math.random() * 500, 0.08, 0.1 + i * 0.09); }
export function plip() { glide(ping(700 + Math.random() * 300, 0.02, 0.2), 1500, 0.05); }
export function drip() { glide(ping(980 + Math.random() * 400, 0.014, 0.22), 1900, 0.05); }
export function clack() { const f = 540 + Math.random() * 260; ping(f, 0.035, 0.07, 0, 'triangle', bus, 0.002); ping(f * 2.71, 0.012, 0.04, 0, 'sine', bus, 0.002); if (Math.random() < 0.6) ping(f * 0.84, 0.022, 0.06, 0.09 + Math.random() * 0.1, 'triangle', bus, 0.002); }
export function bird() { const b = 2500 + Math.random() * 900, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) glide(ping(b * (1 + i * 0.07), 0.016, 0.13, i * 0.16, 'sine', bus, 0.02), b * (1.22 + (i % 2) * 0.12), 0.1, i * 0.16); }
export function gust() { burst(520, 0.5, 2.6, 0.06, 'bandpass', 0, 0.8); burst(3400, 0.5, 2.0, 0.012, 'highpass', 0.2, 0.7); }
export function click() { ping(1500, 0.03, 0.05, 0, 'triangle'); }

export function update() {
  if (!ctx) return;
  const t = ctx.currentTime;
  N.wind.gain.setTargetAtTime(T.wind * (0.035 + 0.02 * Math.sin(t * 0.21) + 0.015 * Math.sin(t * 0.53)), t, 0.6);
  N.windF.frequency.setTargetAtTime(400 + 140 * Math.sin(t * 0.17) + 60 * Math.sin(t * 0.61), t, 0.5);
  const broken = 1 - T.flow;      // a choked basin: thin and coming in fits
  N.body.gain.setTargetAtTime(T.water * (0.012 + 0.05 * T.flow), t, 0.4);
  N.bodyF.frequency.setTargetAtTime(480 + 420 * T.pitch, t, 0.5);
  N.tr.gain.setTargetAtTime(T.water * (0.03 + 0.035 * T.flow) * (1 - broken * 0.5 * (0.5 + 0.5 * Math.sin(t * 2.3) * Math.sin(t * 0.71))), t, 0.15);
  N.trF.frequency.setTargetAtTime(1700 + 1500 * T.pitch, t, 0.5);
}
