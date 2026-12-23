import * as W from './world.js';
import { makeGL } from './gl.js';
const Q = new URLSearchParams(location.search), qf = (k, d) => Q.has(k) ? +Q.get(k) : d;
window.__keep = Q.has('pin');
const cv = document.getElementById('c');
const N = qf('n', 320000);
let G = makeGL(cv, e => console.error(e.message));
const P = new Float32Array(N * 4), C = new Uint8Array(N * 4), S = new Uint8Array(N * 4);
for (let i = 0; i < N; i++) { S[i * 4] = W.h1(i, 60) * 255; S[i * 4 + 1] = W.h1(i, 61) * 255; S[i * 4 + 2] = W.role(i); S[i * 4 + 3] = 0; }
W.bakeEgg(N, P, C); G.cloud(N, P, C, S);
const dpr = qf('q', 1.5), w = cv.width = innerWidth * dpr | 0, h = cv.height = innerHeight * dpr | 0, asp = w / h, tanV = asp < 1 ? .47 : .40;
const bt = qf('bt', 99), t = qf('t', 20);
const seed = bt < 1.5 ? Math.min(1, bt / 1.2) * 1.2 : Math.max(.0, 1.2 - (bt - 1.5) * .45);
G.draw({ uCam: [0, W.EYE, 0], uF: [1 / tanV / asp, 1 / tanV], uShift: qf('sh', .0), uT: t, uSea: 0, uAir: 0, uOpen: 1, uFog: .01, uAsp: asp, cZen: [0, 0, 0], cHor: [0, 0, 0], cSun: [1, .8, .5], uSun: [0, 0, .03, 0], uSeed: [seed, 9000 - 6000 * Math.min(1, bt / 1.5), 1], uGlow: bt < 9 ? Math.min(1, bt / 5) : 1, uLine: 0, uRing: 0, uFlash: 0, uSweep: -1, uRes: [w, h], cLine: [1, .78, .42], uM: 0, uEgg: 1, uCrack: 0, uTilt: 1, uBirth: bt, uPx: h * .5, uBright: qf('br', 1), uWind: 0, uSwirl: 1, uDrift: [0, 0, 0], uMinS: 1.0 * dpr * .75, uCover: 0, uSolid: 0 }, N, w, h);
document.getElementById('top').innerHTML = '<h1>一切还没有分开。</h1><p>没有天，没有地，也还没有你。</p>';
document.getElementById('bot').innerHTML = '<button class="go">从我出生那天说起</button>';
document.getElementById('ui').classList.remove('out');
window.__shot = true;
