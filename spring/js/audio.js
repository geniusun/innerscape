// all sound is made here from noise and sine: wind, a creek, rain, far thunder, the spring, birds, feet, wood
let ctx = null, master = null, muted = false, noiseBuf = null;
const L = {};      // looping layers: name -> gain node
const now = () => ctx.currentTime;
function noise() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random() * 2; return s; }
function layer(name, build) { const g = ctx.createGain(); g.gain.value = 0; g.connect(master); build(g); L[name] = g; }
function start() {
  if (ctx) { resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* older Safari */ }
  ctx = new AC(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  const n = ctx.sampleRate * 3; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate); const d = noiseBuf.getChannelData(0); let b = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b = b * 0.97 + w * 0.03; d[i] = w * 0.5 + b * 4; }
  layer('wind', g => { const s = noise(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.5; const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 180; lfo.connect(lg); lg.connect(f.frequency); const l2 = ctx.createOscillator(), g2 = ctx.createGain(), am = ctx.createGain(); l2.frequency.value = 0.11; g2.gain.value = 0.35; am.gain.value = 0.65; l2.connect(g2); g2.connect(am.gain); s.connect(f); f.connect(am); am.connect(g); s.start(); lfo.start(); l2.start(); });
  layer('creek', g => { for (const [fq, q, lf] of [[900, 1.2, 0.9], [1900, 2, 1.7], [3300, 3, 2.9]]) { const s = noise(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q; const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = lf; lg.gain.value = fq * 0.25; lfo.connect(lg); lg.connect(f.frequency); const a = ctx.createGain(); a.gain.value = 0.3; s.connect(f); f.connect(a); a.connect(g); s.start(); lfo.start(); } });
  layer('rain', g => { const s = noise(), f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2600; const a = ctx.createGain(); a.gain.value = 0.35; s.connect(f); f.connect(a); a.connect(g); s.start(); });
  layer('spring', g => { const s = noise(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 3; const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.3; lg.gain.value = 240; lfo.connect(lg); lg.connect(f.frequency); const a = ctx.createGain(); a.gain.value = 0.5; s.connect(f); f.connect(a); a.connect(g); s.start(); lfo.start(); });
  master.gain.setTargetAtTime(muted ? 0 : 0.9, now(), 1.2);
}
function resume() { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }
function suspend() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }
function set(name, v, tc = 1.5) { if (ctx && L[name]) L[name].gain.setTargetAtTime(v, now(), tc); }
function burst(fq, q, dur, vol, type = 'bandpass', delay = 0) { if (!ctx) return; const s = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = now() + delay; f.type = type; f.frequency.value = fq; f.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05); }
function tone(fq, dur, vol, delay = 0, slide = 1, type = 'sine') { if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = now() + delay; o.type = type; o.frequency.setValueAtTime(fq, t); o.frequency.exponentialRampToValueAtTime(fq * slide, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05); }
export const AU = {
  start, resume, suspend, set,
  setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, now(), 0.2); }, isMuted: () => muted,
  thunder(vol = 0.5) { burst(70, 0.6, 5.5, vol, 'lowpass'); burst(120, 0.8, 3.2, vol * 0.7, 'lowpass', 0.35); burst(55, 0.5, 7, vol * 0.6, 'lowpass', 1.1); },
  step(kind) { const k = { stone: [1500, 1.2, 0.07, 0.11], dirt: [420, 0.9, 0.1, 0.13], grass: [2400, 0.7, 0.12, 0.07], leaf: [3200, 0.8, 0.16, 0.1], water: [800, 2, 0.22, 0.12], wood: [260, 3, 0.09, 0.16] }[kind] || [600, 1, 0.1, 0.1]; burst(k[0] * (0.85 + Math.random() * 0.3), k[1], k[2], k[3]); if (kind === 'leaf') burst(5200, 1, 0.1, 0.05, 'bandpass', 0.03); },
  plink() { tone(880 + Math.random() * 200, 0.5, 0.16, 0, 1.9); burst(1800, 3, 0.25, 0.08); },
  bubble() { tone(300 + Math.random() * 500, 0.09, 0.035, 0, 1.6); },
  door() { tone(180, 0.5, 0.05, 0, 1.5, 'sawtooth'); burst(140, 2, 0.25, 0.3, 'lowpass', 0.42); },
  knock() { burst(230, 5, 0.12, 0.5); burst(210, 5, 0.12, 0.42, 'bandpass', 0.2); },
  latch() { burst(900, 6, 0.06, 0.2); tone(140, 0.9, 0.04, 0.1, 1.25, 'sawtooth'); },
  bird(far = 1) { const f = 2600 + Math.random() * 1400; for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) tone(f * (1 + i * 0.04), 0.09, 0.05 * far, i * 0.12, 1.25); },
  flutter() { for (let i = 0; i < 5; i++) burst(1200, 1, 0.05, 0.08, 'bandpass', i * 0.06); },
  stone() { burst(160, 1.5, 0.5, 0.4, 'lowpass'); burst(900, 2, 0.3, 0.1, 'bandpass', 0.05); },
  grind(v) { if (!ctx) return; burst(220 + Math.random() * 80, 1.2, 0.18, 0.14 * v, 'lowpass'); },
  gush() { burst(700, 0.6, 2.8, 0.35); burst(1800, 0.8, 2.2, 0.2, 'bandpass', 0.2); },
  paper() { burst(3800, 1.2, 0.18, 0.12); burst(2600, 1, 0.14, 0.1, 'bandpass', 0.12); },
  found() { tone(660, 1.6, 0.05, 0, 1); tone(990, 2.0, 0.035, 0.12, 1); },
};
