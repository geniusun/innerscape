// synthesized ambience: wind, glass tinkle, pane tones. No samples.
let ctx = null, master, windG, windBP, rumbleG, hissG, noiseBuf, drone = null;
let muted = false, windLevel = 1, windTarget = 1;
export const NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

export function start() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.0; master.connect(ctx.destination);
  master.gain.linearRampToValueAtTime(muted ? 0 : 0.9, ctx.currentTime + 2.5);
  const n = ctx.sampleRate * 3; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); let b = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b = b * 0.985 + w * 0.12; d[i] = b * 1.6 + w * 0.25; }
  const src = () => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(0, Math.random() * 2); return s; };
  windBP = ctx.createBiquadFilter(); windBP.type = 'bandpass'; windBP.frequency.value = 420; windBP.Q.value = 0.7;
  windG = ctx.createGain(); windG.gain.value = 0.3; src().connect(windBP).connect(windG).connect(master);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140;
  rumbleG = ctx.createGain(); rumbleG.gain.value = 0.5; src().connect(lp).connect(rumbleG).connect(master);
  const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 3200; hp.Q.value = 1.2;
  hissG = ctx.createGain(); hissG.gain.value = 0.02; src().connect(hp).connect(hissG).connect(master);
}
export function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.2); }
export const isMuted = () => muted;
export function setWind(v) { windTarget = v; }

function ping(f, gain, dur, pan = 0, when = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when, g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out = g;
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
  out.connect(master);
  [[1, 1], [2.76, 0.4], [5.4, 0.15]].forEach(([m, a]) => { if (f * m > 16000) return; const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * m; const og = ctx.createGain(); og.gain.value = a; o.connect(og).connect(g); o.start(t); o.stop(t + dur + 0.05); });
}
export function tinkle(n = 1, gain = 0.03) { for (let i = 0; i < n; i++) ping(2300 + Math.random() * 3600, gain * (0.4 + Math.random() * 0.6), 0.18 + Math.random() * 0.45, Math.random() * 2 - 1, n > 1 ? Math.random() * 0.25 : 0); }
export function tone(i, gain = 0.2) {
  if (!ctx) return;
  const f = NOTES[i], t = ctx.currentTime, g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
  g.connect(master);
  [[1, 1, 0], [2.0, 0.22, 3], [2.76, 0.3, -2], [5.4, 0.1, 5], [0.5, 0.25, 0]].forEach(([m, a, det]) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * m; o.detune.value = det; const og = ctx.createGain(); og.gain.setValueAtTime(a, t); og.gain.exponentialRampToValueAtTime(a * (m > 2 ? 0.02 : 0.4), t + 0.9); o.connect(og).connect(g); o.start(t); o.stop(t + 3); });
  burst(4000, 2, 0.03, gain * 0.5);
}
function burst(freq, q, dur, gain, type = 'bandpass') {
  if (!ctx) return;
  const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
}
export function stroke(dir) { if (dir > 0) burst(520 + Math.random() * 200, 0.8, 0.32, 0.22, 'lowpass'); else { burst(2600, 1.5, 0.18, 0.1); tinkle(4, 0.05); } }
export function tick() { burst(900, 3, 0.09, 0.25); ping(1500 + Math.random() * 300, 0.05, 0.3); }
export function chime() { [0, 2, 4, 6].forEach((n, k) => setTimeout(() => tone(n, 0.13), k * 140)); }
export function wrong() { ping(220, 0.08, 0.5); }

// climax: wind dies, a low tone rises from the stone
export function climax() {
  if (!ctx) return;
  const t = ctx.currentTime; drone = ctx.createGain(); drone.gain.setValueAtTime(0.0001, t);
  drone.gain.exponentialRampToValueAtTime(0.16, t + 14); drone.gain.setTargetAtTime(0.05, t + 24, 5);
  drone.connect(master);
  [55, 82.6, 110.4, 164.9].forEach((f, i) => { const o = ctx.createOscillator(); o.type = i < 2 ? 'sine' : 'triangle'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = [1, 0.6, 0.25, 0.08][i]; o.connect(g).connect(drone); o.start(t); });
}

let acc = 0;
export function update(dt, time) {
  if (!ctx) return;
  windLevel += (windTarget - windLevel) * Math.min(1, dt * 0.5);
  const gust = 0.55 + 0.45 * Math.sin(time * 0.23) * Math.sin(time * 0.071 + 1.3) + 0.2 * Math.sin(time * 0.9);
  const w = Math.max(0, gust) * windLevel, t = ctx.currentTime, q = windLevel < 0.05;
  windG.gain.setTargetAtTime(q ? 0 : (0.10 + w * 0.42) * Math.min(1, windLevel * 2), t, 0.3);
  rumbleG.gain.setTargetAtTime(q ? 0 : (0.25 + w * 0.5) * Math.min(1, windLevel * 2), t, 0.5);
  hissG.gain.setTargetAtTime(q ? 0 : 0.008 + w * 0.03, t, 0.3);
  windBP.frequency.setTargetAtTime(300 + w * 420, t, 0.6);
  acc += dt * (0.6 + w * 5.5) * windLevel;
  while (acc > 1) { acc -= 1 + Math.random(); tinkle(1, 0.012 + w * 0.03); }
}
