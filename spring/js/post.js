// the lens: scene into a float target, a small bloom, then filmic curve, grade, grain, vignette
import { THREE } from './core.js';

export function makePost(renderer, low) {
  const type = THREE.HalfFloatType;
  const scene = new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: true, samples: low ? 0 : 4 });
  const mk = () => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const a = mk(), b = mk(), c = mk(), d = mk();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
  const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const down = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float thr;
void main(){ vec3 s = texture2D(t, vUv + px * vec2(-1., -1.)).rgb + texture2D(t, vUv + px * vec2(1., -1.)).rgb + texture2D(t, vUv + px * vec2(-1., 1.)).rgb + texture2D(t, vUv + px * vec2(1., 1.)).rgb; s *= .25;
  float l = max(s.r, max(s.g, s.b)); s *= thr > 0. ? smoothstep(thr, thr * 2.2, l) : 1.; gl_FragColor = vec4(min(s, vec3(24.)), 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 0 } });
  const blur = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 dir;
void main(){ vec3 s = texture2D(t, vUv).rgb * .227; s += (texture2D(t, vUv + dir * 1.385).rgb + texture2D(t, vUv - dir * 1.385).rgb) * .316; s += (texture2D(t, vUv + dir * 3.231).rgb + texture2D(t, vUv - dir * 3.231).rgb) * .0703; gl_FragColor = vec4(s, 1.); }`, { t: { value: null }, dir: { value: new THREE.Vector2() } });
  const U = { t: { value: null }, b1: { value: null }, b2: { value: null }, uTime: { value: 0 }, uExp: { value: 1 }, uBloom: { value: 0.5 }, uGrain: { value: 0.045 }, uVig: { value: 0.5 },
    uShadow: { value: new THREE.Vector3(0.96, 1.0, 1.05) }, uHigh: { value: new THREE.Vector3(1.04, 1.0, 0.94) }, uSat: { value: 1 }, uLift: { value: 0.012 }, uRes: { value: new THREE.Vector2(1, 1) }, uBlack: { value: 0 } };
  const comp = M(`varying vec2 vUv; uniform sampler2D t, b1, b2; uniform float uTime, uExp, uBloom, uGrain, uVig, uSat, uLift, uBlack; uniform vec3 uShadow, uHigh; uniform vec2 uRes;
vec3 film(vec3 x){ x *= .62; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){ vec3 c = texture2D(t, vUv).rgb; vec3 bl = texture2D(b1, vUv).rgb * .6 + texture2D(b2, vUv).rgb * .4;
  c = (c + bl * uBloom) * uExp;
  float l0 = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l0), c, uSat);
  c = film(c);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(c, c * c * (3. - 2. * c), .45);
  c *= mix(uShadow, uHigh, smoothstep(.05, .7, l));
  c = c * (1. - uLift) + uLift;
  vec2 q = vUv - .5; q.x *= min(1., uRes.x / uRes.y) ; q.y *= min(1., uRes.y / uRes.x);
  c *= 1. - uVig * smoothstep(.22, .95, length(q) * 1.55);
  c = pow(c, vec3(1. / 2.2));
  float g = h(gl_FragCoord.xy + fract(uTime) * 91.7) - .5; c += g * uGrain * (1.15 - l);
  gl_FragColor = vec4(c * (1. - uBlack), 1.); }`, U);
  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(quad, cam); };
  return {
    U, scene,
    setSize(w, h) { scene.setSize(w, h); const w2 = Math.max(2, w >> 1), h2 = Math.max(2, h >> 1), w4 = Math.max(2, w >> 2), h4 = Math.max(2, h >> 2), w8 = Math.max(2, w >> 3), h8 = Math.max(2, h >> 3); a.setSize(w2, h2); b.setSize(w4, h4); c.setSize(w4, h4); d.setSize(w8, h8); this.d2 = this.d2 || mk(); this.d2.setSize(w8, h8); U.uRes.value.set(w, h); },
    render(sc, camera, t) {
      renderer.setRenderTarget(scene); renderer.render(sc, camera);
      down.uniforms.t.value = scene.texture; down.uniforms.px.value.set(0.5 / scene.width, 0.5 / scene.height); down.uniforms.thr.value = 0.85; pass(down, a);
      down.uniforms.t.value = a.texture; down.uniforms.px.value.set(1 / a.width, 1 / a.height); down.uniforms.thr.value = 0; pass(down, b);
      blur.uniforms.t.value = b.texture; blur.uniforms.dir.value.set(1 / b.width, 0); pass(blur, c);
      blur.uniforms.t.value = c.texture; blur.uniforms.dir.value.set(0, 1 / b.height); pass(blur, b);
      down.uniforms.t.value = b.texture; down.uniforms.px.value.set(1 / b.width, 1 / b.height); pass(down, d);
      blur.uniforms.t.value = d.texture; blur.uniforms.dir.value.set(1.6 / d.width, 0); pass(blur, this.d2);
      blur.uniforms.t.value = this.d2.texture; blur.uniforms.dir.value.set(0, 1.6 / d.height); pass(blur, d);
      U.t.value = scene.texture; U.b1.value = b.texture; U.b2.value = d.texture; U.uTime.value = t; pass(comp, null);
    },
  };
}
