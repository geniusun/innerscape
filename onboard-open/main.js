import { makeGL } from './gl.js'; import { build, MAX } from './world.js'; import * as SC from './scenes.js';
const Q = new URLSearchParams(location.search), num = (k, d) => Q.has(k) ? +Q.get(k) : d; window.__keep = Q.has('pin');
const cv = document.getElementById('c'), dpr = num('q', Math.min(devicePixelRatio, 3)); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
const t0 = performance.now(), G = makeGL(cv), scene = (SC[Q.get('w')] || SC.springNoon)(), S = build(scene, num('n', MAX)); G.load(S);
const N = scene.lands.length, st = Q.get('st') || 'end', on = (Q.get('on') || '').split(',');
const uG = new Float32Array(12), uR = new Float32Array(12).fill(1);
scene.lands.forEach((L, i) => { uG[i] = st === 'end' ? 1 : st === 'open' ? 0 : on.includes(L.name) ? num('g', 1) : 0; });
const cam = [0, 0, -num('z', st === 'end' ? 0 : st === 'open' ? 4.6 : 3.6)];
const U = { uCam: cam, uAsp: innerHeight / innerWidth, uT: num('t', 4), uPx: cv.width * .5, uMinS: Math.max(.85, .6 * dpr * .62), uGain: num('gain', 8) * (st === 'open' ? 1.1 : scene.gain || 1) * Math.sqrt(MAX / Math.max(S.n, 1)), uG, uR, uC: [num('cx', 0), num('cy', .04)], uRes: [cv.width, cv.height], uLooseA: num('la', 1.5), uLoose: [1, .68, .28], cGlow: scene.glow, uHeart: st === 'open' ? 1.35 : 1.1 };
console.log('dots', S.n, 'tris', S.I.length / 3, 'built', Math.round(performance.now() - t0), 'ms');
G.draw(U, cv.width, cv.height); if (Q.has('pin')) { cv.getContext('webgl2').finish(); window.__shot = 1; } else { const s = performance.now(); const f = () => { U.uT = 4 + (performance.now() - s) / 1000; G.draw(U, cv.width, cv.height); requestAnimationFrame(f); }; f(); }
