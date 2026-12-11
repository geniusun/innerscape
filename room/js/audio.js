// All sound is synthesised: room tone, steps, brass, shutters. Created inside the first tap.
export class Sound {
  constructor() { this.ctx = null; }
  start(place) {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { }
    const c = this.ctx = new AC(); this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination); this.master.gain.linearRampToValueAtTime(0.9, c.currentTime + 3);
    // hall reverb from a decaying noise impulse
    const len = c.sampleRate * 4.2, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) * (i < 600 ? i / 600 : 1); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg); rg.connect(this.master);
    const nb = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), nd = nb.getChannelData(0); let b0 = 0; for (let i = 0; i < nd.length; i++) { b0 = b0 * 0.985 + (Math.random() * 2 - 1) * 0.12; nd[i] = b0; } this.noise = nb;
    const wn = c.createBuffer(1, c.sampleRate, c.sampleRate), wd = wn.getChannelData(0); for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1; this.white = wn;
    this.tone = c.createGain(); this.tone.gain.value = 0; this.tone.connect(this.master); this.setPlace(place || 1);
  }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => { }); }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => { }); }
  setPlace(a, rain) { // 0 sea: slow wash, 1 mountain: wind, 2 city: low hum, 3 books: near silence
    const c = this.ctx; if (!c) return; if (this.bed) { try { this.bed.forEach(n => n.stop && n.stop()); } catch (e) { } }
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = [420, 300, 150, 200][a]; const g = c.createGain(); g.gain.value = [0.5, 0.45, 0.6, 0.2][a];
    const lfo = c.createOscillator(); lfo.frequency.value = [0.09, 0.05, 0.02, 0.03][a]; const lg = c.createGain(); lg.gain.value = [0.4, 0.25, 0.08, 0.05][a]; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    s.connect(f); f.connect(g); g.connect(this.tone); s.start(); this.bed = [s, lfo];
    if (rain) { const r = c.createBufferSource(); r.buffer = this.white; r.loop = true; const hf = c.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 2600; hf.Q.value = 0.4; const rg = c.createGain(); rg.gain.value = 0.035; r.connect(hf); hf.connect(rg); rg.connect(this.tone); r.start(); this.bed.push(r); }
    this.tone.gain.cancelScheduledValues(c.currentTime); this.tone.gain.linearRampToValueAtTime(1, c.currentTime + 2);
  }
  bell(freq, vol, dur, dry) { // inharmonic brass partials
    const c = this.ctx; if (!c) return; const t = c.currentTime, out = c.createGain(); out.gain.value = vol; out.connect(this.rev); if (dry !== 0) { const d = c.createGain(); d.gain.value = dry === undefined ? 0.5 : dry; out.connect(d); d.connect(this.master); }
    [[1, 1], [2.01, 0.5], [2.76, 0.4], [4.1, 0.22], [5.43, 0.16], [6.8, 0.08]].forEach(([m, a], i) => { const o = c.createOscillator(); o.frequency.value = freq * m * (1 + (i ? 0.002 : 0)); const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, t + dur / (1 + i * 0.7)); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.1); });
  }
  ping(i) { this.bell([392, 440, 523, 587, 659, 784, 880, 988, 1175][i % 9], 0.07, 2.6, 0.3); }
  dull() { this.bell(92, 0.16, 0.7, 0.8); this.thud(0.25); }
  strike() { this.bell(61.7, 0.5, 14, 0.5); this.bell(123.5, 0.2, 9, 0.3); this.thud(0.5); }
  thud(v) { const c = this.ctx; if (!c) return; const t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; const g = c.createGain(); g.gain.setValueAtTime(v * 3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); s.connect(f); f.connect(g); g.connect(this.master); g.connect(this.rev); s.start(t, Math.random() * 2, 0.6); }
  shutter(i) { this.thud(0.3); const c = this.ctx; if (!c) return; setTimeout(() => this.bell(98 * Math.pow(2, [0, 3, 7, 10, 12, 15, 19][i % 7] / 12), 0.1, 6, 0.15), 120); }
  step(soft) { const c = this.ctx; if (!c) return; const t = c.currentTime, s = c.createBufferSource(); s.buffer = this.white; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = soft ? 380 : 900 + Math.random() * 300; f.Q.value = 1.2; const g = c.createGain(); g.gain.setValueAtTime(soft ? 0.03 : 0.045, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.09); s.connect(f); f.connect(g); g.connect(this.master); const g2 = c.createGain(); g2.gain.value = 0.5; g.connect(g2); g2.connect(this.rev); s.start(t, Math.random() * 0.8, 0.12); }
}
