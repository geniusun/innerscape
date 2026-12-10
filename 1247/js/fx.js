// small lights (sun glints, the star that stays, seedling stars) and loose bits (pollen, petals, splashes)
import { THREE, G, GLSL_COMMON, commonUniforms } from './core.js';

export function buildGlints(scene, max = 240) {
  const pos = new Float32Array(max * 3), aC = new Float32Array(max * 4), aT = new Float32Array(max * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 4)); g.setAttribute('aT', new THREE.BufferAttribute(aT, 3));
  const U = { uTime: G.uTime, uPx: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime, uPx; attribute vec4 aC; attribute vec3 aT; varying vec3 vC; varying float vK;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
  float d = -mv.z; vK = aT.z * (1. - aT.y + aT.y * (.5 + .5 * sin(uTime * (1.1 + aT.x) + aT.x * 40.)) * (.6 + .4 * sin(uTime * .37 + aT.x * 9.)));
  vC = aC.rgb; gl_PointSize = aT.z > 0. ? aC.w * uPx * clamp(13. / d, .42, 2.2) : 0.; }`,
    fragmentShader: `varying vec3 vC; varying float vK;
void main(){ vec2 p = gl_PointCoord * 2. - 1.; float d = length(p);
  float core = exp(-d * d * 22.), halo = exp(-d * 3.6) * .22, rays = (exp(-abs(p.x) * 26.) * exp(-abs(p.y) * 3.4) + exp(-abs(p.y) * 26.) * exp(-abs(p.x) * 3.4)) * .5;
  float a = (core * 1.5 + halo + rays) * vK * smoothstep(1., .7, d);
  gl_FragColor = vec4(vC * a, 1.); }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  let n = 0;
  return {
    U, mesh: pts,
    add(x, y, z, rgb, size, twinkle = 0.6) { const i = n++; pos.set([x, y, z], i * 3); aC.set([rgb[0], rgb[1], rgb[2], size], i * 4); aT.set([Math.random(), twinkle, 1], i * 3); g.attributes.position.needsUpdate = g.attributes.aC.needsUpdate = g.attributes.aT.needsUpdate = true; g.setDrawRange(0, n); return i; },
    on(i, v) { if (i == null || aT[i * 3 + 2] === v) return; aT[i * 3 + 2] = v; g.attributes.aT.needsUpdate = true; },
    move(i, x, y, z) { pos.set([x, y, z], i * 3); g.attributes.position.needsUpdate = true; },
    truncate(k) { n = k; g.setDrawRange(0, n); },
    count: () => n,
  };
}

export function buildParticles(scene, max = 320) {
  const pos = new Float32Array(max * 3), aC = new Float32Array(max * 4), aS = new Float32Array(max);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 4)); g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: commonUniforms({ uPx: { value: 1 } }), transparent: true, depthWrite: false,
    vertexShader: `uniform float uPx; attribute vec4 aC; attribute float aS; varying vec4 vC;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; vC = aC; gl_PointSize = aS * uPx * clamp(9. / -mv.z, .1, 5.); }`,
    fragmentShader: GLSL_COMMON + `varying vec4 vC;
void main(){ float d = length(gl_PointCoord * 2. - 1.); if (d > 1. || vC.a <= 0.) discard;
  vec3 col = vC.rgb * (uAmbT + uAmbB * .5 + uL1c * .7 + uL2c * .9);
  gl_FragColor = vec4(col, vC.a * smoothstep(1., .55, d));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 4; scene.add(pts);
  const P = Array.from({ length: max }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, kind: 0, max: 1, a: 1 }));
  let cur = 0;
  const api = {
    U: mat.uniforms, list: P,
    spawn(kind, x, y, z, vx, vy, vz, rgb, size, life) {
      let i = cur; for (let k = 0; k < max; k++) { i = (cur + k) % max; if (P[i].life <= 0) break; } cur = (i + 1) % max;
      const p = P[i]; p.kind = kind; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = p.max = life; p.a = 1;
      aC.set([rgb[0], rgb[1], rgb[2], 1], i * 4); aS[i] = size; g.attributes.aC.needsUpdate = g.attributes.aS.needsUpdate = true; return p;
    },
    // kind 0: drifting dust (pollen). 1: a petal: falls, then floats on the water and stays. 2: a splash drop
    update(dt, t) {
      let any = false;
      for (let i = 0; i < max; i++) {
        const p = P[i]; if (p.life <= 0) { if (aC[i * 4 + 3] !== 0) { aC[i * 4 + 3] = 0; any = true; } continue; }
        any = true; if (p.kind !== 1 || p.y > 0.012) p.life -= dt; else p.life -= dt * 0.02;
        if (p.kind === 0) { p.vy -= dt * 0.25; p.vx *= 1 - dt * 1.2; p.vz *= 1 - dt * 1.2; p.x += (p.vx + 0.12) * dt; p.y += p.vy * dt; p.z += (p.vz + 0.05) * dt; }
        else if (p.kind === 1) { if (p.y > 0.012) { p.vy = Math.max(-0.7, p.vy - dt * 1.4); p.x += (p.vx + Math.sin(t * 3 + i) * 0.18) * dt; p.z += (p.vz + Math.cos(t * 2.3 + i) * 0.18) * dt; p.y = Math.max(0.012, p.y + p.vy * dt); } else { p.x += 0.035 * dt; p.z += 0.012 * dt; } }
        else { p.vy -= dt * 6; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0) p.life = 0; }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; aC[i * 4 + 3] = Math.min(1, p.life / Math.min(1, p.max) ) * p.a;
      }
      if (any) { g.attributes.position.needsUpdate = true; g.attributes.aC.needsUpdate = true; }
    },
  };
  return api;
}
