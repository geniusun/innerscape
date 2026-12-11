// 出水石 · sky, far ranges, the east hill, the moss ground (base, fur shells, cushions), the bamboo fence, and the two maps the ground reads (wet, shade)
import { QUERY, THREE, G, GL, END, U_, LOW, AZ, R_FENCE, RIDGE_D, RIDGE_H, GATE, groundH, moundD, clamp, ss, lerp, rng, fbm, vnoise } from './core.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------ sky
export function buildSky(scene) {
  const m = new THREE.ShaderMaterial({
    uniforms: U_({}), side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: GL + `varying vec3 vD;
    void main(){
      vec3 d = normalize(vD); vec3 c = skyCol(d);
      // a few high thin clouds, lit from underneath
      vec2 uv = d.xz / (d.y + .12) * .07 + uTime * vec2(.0006, .0002);
      float n = texture2D(uNoise, uv * vec2(.55, 1.6)).r * .65 + texture2D(uNoise, uv * vec2(1.6, 4.) + .3).g * .35;
      float cl = smoothstep(.52, .78, n) * smoothstep(.03, .22, d.y) * (1. - smoothstep(.5, .9, d.y));
      float tw = dot(normalize(d.xz + 1e-5), uAz) * .5 + .5;
      vec3 cc = mix(vec3(.93, .90, .93), vec3(1.5, 1.08, .78), pow(tw, 1.5) * (.6 + .4 * uGlow));
      c = mix(c, cc, cl * .62);
      float mu = dot(d, uSun);
      c += vec3(1., .93, .78) * smoothstep(.99955, .9998, mu) * 30.;
      c += vec3(1., .82, .55) * pow(max(mu, 0.), 900.) * 3.;
      c = mix(c, uFogC, smoothstep(.03, -.05, d.y));
      gl_FragColor = vec4(c, 1.);` + END + `}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10; scene.add(mesh);
  return mesh;
}

// ------------------------------------------------------------ far ranges: five rings of ridges. The ones to the west are already in the sun.
export function buildRanges(scene) {
  const SEG = 220, L = 5, pos = [], hv = [], lay = [], idx = [];
  for (let l = 0; l < L; l++) {
    const R = 520 + l * 420, base = -60 - l * 40, amp = 70 + l * 85;
    for (let i = 0; i <= SEG; i++) {
      const a = i / SEG * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
      const pr = fbm(Math.cos(a) * 2.2 + l * 9.1, Math.sin(a) * 2.2 - l * 3.7, 5, 40 + l) * 1.25 + Math.abs(vnoise(a * 9 + l, l * 5.1, 3) - 0.5) * 0.5;
      // lower towards the sunrise so the east hill is what stands there, higher in the west
      const west = -(Math.cos(a) * AZ[0] + Math.sin(a) * AZ[1]) * 0.5 + 0.5;
      const top = base + amp * (0.35 + pr) * (0.5 + 0.75 * west);
      const o = pos.length / 3;
      pos.push(x, base - 260, z, x, top, z); hv.push(0, 1); lay.push(l, l);
      if (i < SEG) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(hv, 1)); g.setAttribute('aL', new THREE.Float32BufferAttribute(lay, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: U_({}), side: THREE.DoubleSide,
    vertexShader: `attribute float aH, aL; varying float vH, vL; varying vec3 vW; void main(){ vH = aH; vL = aL; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: GL + `varying float vH, vL; varying vec3 vW;
    void main(){
      vec2 dir = normalize(vW.xz); float west = -dot(dir, uAz);
      float y = vW.y, far = vL / 4.;
      float ang = atan(dir.y, dir.x);
      float rid = texture2D(uNoise, vec2(ang * 2.2 + vL, y * .004)).r, gul = texture2D(uNoise, vec2(ang * 9. + vL * 3., y * .0015)).g;
      vec3 shade = mix(vec3(.17, .26, .38), vec3(.44, .56, .72), far) * (.86 + .22 * gul);
      vec3 lit = mix(vec3(1.25, .78, .38), vec3(1.15, .86, .62), far) * (.6 + .6 * rid + .22 * gul);
      float line = mix(70., -140., uGlow) + (1. - west) * 240. + (rid - .5) * 90.;      // where the sunlight has got down to
      float s = smoothstep(line, line + 90., y) * smoothstep(-.25, .5, west);
      vec3 c = mix(shade, lit, s * (.92 - .2 * far));
      float haze = (1. - smoothstep(-90., 150. + far * 150., y)) * (.6 + .35 * far);
      vec3 hz = uFogC + vec3(.5, .30, .12) * pow(max(-west, 0.), 2.) * (.4 + .6 * uGlow);
      c = mix(c, hz, clamp(haze + (.08 + .16 * far) * (1. - .6 * s), 0., 1.));
      gl_FragColor = vec4(c, 1.);` + END + `}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -9; scene.add(mesh);
  return mesh;
}

// ------------------------------------------------------------ the east hill: close, wooded, taller than the garden. The sun is behind it.
const PERP = [-AZ[1], AZ[0]];
function hillH(e, l) {
  const k = 1 - 0.42 * ss(140, 420, Math.abs(l)) + 0.1 * Math.sin(l * 0.013 + 1.2) + 0.05 * Math.sin(l * 0.041);
  const n = (fbm(e * 0.02 + 3, l * 0.02 - 1, 4, 61) - 0.5) * 9 * ss(55, 110, e);
  return -5 + (RIDGE_H + 2.5) * ss(50, RIDGE_D, e) * k + n + ss(RIDGE_D, 260, e) * 6;
}
export function buildHill(scene) {
  const NE = 46, NL = 110, pos = [], idx = [];
  for (let j = 0; j <= NL; j++) for (let i = 0; i <= NE; i++) {
    const e = 40 + Math.pow(i / NE, 1.25) * 230, l = (j / NL - 0.5) * 900;
    const x = AZ[0] * e + PERP[0] * l, z = AZ[1] * e + PERP[1] * l;
    pos.push(x, Math.max(hillH(e, l), groundH(x, z) - 0.3), z);
  }
  for (let j = 0; j < NL; j++) for (let i = 0; i < NE; i++) { const a = j * (NE + 1) + i, b = a + 1, c = a + NE + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const frag = body => GL + `varying vec3 vW, vN; varying float vS;
    void main(){ vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW);
      ${body}
      float ridge = smoothstep(0., 30., vW.y);
      vec3 amb = skyAmb(n) * .9;
      vec3 c = alb * (amb * (1. - .3 * uGlow) + uSunC * max(dot(n, uSun), 0.) * .14 * uGlow);
      c += vec3(1.2, .82, .42) * rim * ridge * (.35 + .65 * uGlow);
      gl_FragColor = vec4(mix(c, fogged(c, vW), .34), 1.);` + END + `}`;
  const m = new THREE.ShaderMaterial({
    uniforms: U_({}),
    vertexShader: `varying vec3 vW, vN; varying float vS; void main(){ vW = position; vN = normal; vS = 0.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: frag(`float cell = texture2D(uNoise, vW.xz * .028 + vW.y * .01).a, big = texture2D(uNoise, vW.xz * .006).r;
      vec3 alb = mix(vec3(.03, .06, .045), vec3(.07, .115, .055), cell * .7 + big * .5);
      float rim = 0.;`),
  });
  const mesh = new THREE.Mesh(g, m); scene.add(mesh);
  // crowns: what breaks the skyline, and catches the light first
  const r = rng(404), N = LOW ? 1000 : 1700, cg = new THREE.IcosahedronGeometry(1, 1); cg.setAttribute('normal', cg.attributes.position.clone());
  const cm = new THREE.ShaderMaterial({
    uniforms: U_({}),
    vertexShader: `attribute float aT; varying vec3 vW, vN; varying float vS;
      void main(){ vec4 w = instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); vS = aT; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: frag(`float k = vS;
      vec3 alb = mix(vec3(.035, .07, .05), vec3(.085, .135, .06), fract(k * 7.3));
      if (k > .965) alb = vec3(.16, .20, .09);
      alb *= .75 + .5 * texture2D(uNoise, vW.xz * .09 + vW.y * .07).g;
      float rim = pow(1. - abs(dot(n, v)), 2.5) * pow(max(dot(-v, uSun), 0.), 6.) * .45;`),
  });
  const crowns = new THREE.InstancedMesh(cg, cm, N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V3(1, 1, 1), P = V3(0, 0, 0), tones = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const onRidge = i < N * 0.3, e = onRidge ? RIDGE_D - 22 + r() * 30 : 56 + Math.pow(r(), 0.75) * 96, l = (r() - 0.5) * (onRidge ? 800 : 620);
    const x = AZ[0] * e + PERP[0] * l, z = AZ[1] * e + PERP[1] * l, s = 1.5 + r() * 2.1, tall = r() < 0.35 ? 2.3 : 1.1 + r() * 0.4;
    P.set(x, Math.max(hillH(e, l), groundH(x, z)) + s * tall * 0.7, z); S.set(s, s * tall, s); Q.setFromAxisAngle(V3(0, 1, 0), r() * 6.28);
    M.compose(P, Q, S); crowns.setMatrixAt(i, M); tones[i] = r();
  }
  cg.setAttribute('aT', new THREE.InstancedBufferAttribute(tones, 1));
  crowns.frustumCulled = false; scene.add(crowns);
  return { mesh, crowns };
}

// ------------------------------------------------------------ what the moss looks like: one function, used by the ground, the fur and the cushions
export const PATCH = /* glsl */`
uniform sampler2D uText;
uniform vec4 uPatch[4]; uniform vec2 uPatchK[4];
// x: strokes that have come up green, y: strokes still dry
vec2 strokes(vec2 p, float n){
  vec2 o = vec2(0.);
  for (int i = 0; i < 4; i++) {
    vec2 q = p - uPatch[i].xy, cs = uPatch[i].zw;
    vec2 l = vec2(dot(q, cs), dot(q, vec2(cs.y, -cs.x)));
    if (abs(l.x) < 2.4 && abs(l.y) < .75) {
      float gl = texture2D(uText, vec2(l.x / 4.8 + .5, 1. - (float(i) + .5 - l.y / 1.5) / 5.)).r;
      gl = smoothstep(.3, .6, gl + (n - .5) * .14) * uPatchK[i].y;
      o = max(o, vec2(gl * uPatchK[i].x, gl * (1. - uPatchK[i].x)));
    }
  }
  return o;
}
`;
export const MOSS = PATCH + /* glsl */`
// x: how green (0 dry .. 1 soaked), y: a groove pressed in the ground, z: someone else's trace, w: a written stroke that has not been watered
vec4 wetAt(vec2 p){
  vec4 m = texture2D(uWet, p / 96. + .5);
  float n = texture2D(uNoise, p * .37).g, c = texture2D(uNoise, p * 1.3).a;
  float w = smoothstep(.44, .56, m.r + (n - .5) * .26 + (c - .5) * .1);
  vec2 st = strokes(p, n);
  return vec4(max(w, st.x), m.g, m.b, st.y);
}
vec3 mossAlb(vec2 p, vec4 w, out float plush){
  float big = texture2D(uNoise, p * .021).r, mid = texture2D(uNoise, p * .17).g, cell = texture2D(uNoise, p * .62).a;
  float fine = texture2D(uNoise, p * 1.9).b;
  float l1 = texture2D(uNoise, p * .52).g, l2 = texture2D(uNoise, p * 1.63 + .21).g;
  float crease = clamp(.30 + l1 * .85 + l2 * .5, 0., 1.4) / 1.05;
  vec3 dry = mix(vec3(.50, .47, .345), vec3(.60, .49, .27), smoothstep(.3, .75, big * .35 + mid * .5 + l1 * .3));
  dry = mix(dry, vec3(.40, .40, .27), smoothstep(.5, .9, texture2D(uNoise, p * .071 + .3).r) * .4);
  dry *= (.52 + .5 * crease) * (.74 + .5 * fine);
  dry = mix(dry, dry * vec3(.80, .86, .78), w.w * step(.35, mid));          // strokes: a little taller, a little darker, broken up
  vec3 wet = mix(vec3(.055, .17, .030), vec3(.21, .36, .060), mid * .55 + fine * .5);
  wet = mix(wet, vec3(.26, .30, .08), smoothstep(.55, .8, big) * .35);
  wet *= (.55 + .45 * crease) * (.85 + .3 * fine);
  wet = mix(wet, vec3(.30, .50, .10), w.z * .6);                             // a visitor's water: newer green
  plush = mix(.46 + .12 * w.w, 1., w.x);
  return mix(dry, wet, w.x) * (1. + .55 * gustAt(p));
}
`;

// ------------------------------------------------------------ ground
export function buildGround(scene) {
  const rings = [0]; let r = 0;
  while (r < 300) { r += r < 12 ? 0.4 : r < 46 ? 0.8 : (r - 46) * 0.22 + 1.2; rings.push(r); }
  const SEG = 144, pos = [], idx = [];
  for (let i = 0; i < rings.length; i++) for (let j = 0; j <= SEG; j++) { const a = j / SEG * Math.PI * 2; pos.push(Math.cos(a) * rings[i], 0, Math.sin(a) * rings[i]); }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + 1, c = a + SEG + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const U = U_({ uHands: { value: Array.from({ length: 8 }, () => new THREE.Vector4(999, 999, 0, 0)) }, uEave: { value: new THREE.Vector4(0, 0, 1, 0) }, uEaveK: { value: new THREE.Vector2(0, 0) }, uLump: { value: new THREE.Vector3(0, 0, 1) } });
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: GL + `varying vec3 vW, vN;
      void main(){ vec3 p = position; p.y = groundH(p.xz); float e = .12;
        vN = normalize(vec3(groundH(p.xz - vec2(e, 0.)) - groundH(p.xz + vec2(e, 0.)), 2. * e, groundH(p.xz - vec2(0., e)) - groundH(p.xz + vec2(0., e))));
        vW = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: GL + MOSS + `varying vec3 vW, vN;
    uniform vec4 uHands[8], uEave; uniform vec2 uEaveK; uniform vec3 uLump;
    float hand(vec2 q){
      float d = length(q / vec2(.055, .062)) - 1.; d *= .05;
      for (int i = 0; i < 4; i++) { float fx = (float(i) - 1.5) * .029, ln = i == 0 ? .062 : i == 3 ? .05 : .078; d = min(d, segD(q, vec2(fx, .055), vec2(fx * 1.35, .06 + ln)) - .0118); }
      d = min(d, segD(q, vec2(-.05, -.012), vec2(-.094, .05)) - .0145);
      return d;
    }
    void main(){
      vec2 p = vW.xz; float r = length(p); vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW);
      vec4 w = wetAt(p); float plush;
      vec3 alb = mossAlb(p, w, plush);
      float cell = texture2D(uNoise, p * .62).a, fine = texture2D(uNoise, p * 2.3).b, mid = texture2D(uNoise, p * .17).g;
      float hb = fine * .4 + texture2D(uNoise, p * .52).g * 1.1 + texture2D(uNoise, p * 1.63 + .21).g * .6;      // a height to bump with
      float bumpK = .06 + .05 * plush, gloss = 0.;
      // the furrow someone drew: pressed earth, dark; shining when there is water in it
      float gr = smoothstep(.25, .7, w.y);
      alb = mix(alb, vec3(.10, .085, .06), gr * .9); hb -= gr * 1.4;
      // the mound: beaten earth, with palm prints all over it
      float md = moundD(p), earth = 0., press = 0.;
      if (r < 11.) {
        earth = smoothstep(5.95, 5.3, md + (mid - .5) * 1.1);
        vec3 ea = mix(vec3(.30, .205, .125), vec3(.43, .31, .19), texture2D(uNoise, p * .09).r * .6 + fine * .4);
        float damp = max(w.x, smoothstep(.55, .0, segD(p, uGul.xy, uGul.zw)) * (1. - uFill * .6));
        damp = max(damp, smoothstep(.55, .0, distance(p, uLump.xy)) * uLump.z);
        ea *= 1. - .5 * damp; gloss = damp * .04 * earth;
        // old pats: one print to a cell
        vec2 cid = floor(p / .42), cf = fract(p / .42) - .5; float hh = fract(sin(dot(cid, vec2(12.99, 78.23))) * 43758.5);
        if (hh > .62) { float an = hh * 40.; vec2 q = mat2(cos(an), -sin(an), sin(an), cos(an)) * (cf * .42 - (vec2(fract(hh * 7.1), fract(hh * 13.3)) - .5) * .12); press = smoothstep(.006, -.012, hand(q * .9)) * .32; }
        for (int i = 0; i < 8; i++) { vec2 q = p - uHands[i].xy; if (dot(q, q) < .05) { float an = uHands[i].z; q = mat2(cos(an), -sin(an), sin(an), cos(an)) * q; press = max(press, smoothstep(.005, -.012, hand(q)) * uHands[i].w); } }
        // under the overhang: a line someone wrote with a finger
        vec2 q = p - uEave.xy; vec2 l = vec2(dot(q, uEave.zw), dot(q, vec2(uEave.w, -uEave.z)));
        float wr = 0.;
        if (abs(l.x) < 1.6 && abs(l.y) < .26) {
          vec2 uv = vec2(l.x / 3.2 + .5, 1. - (4.5 - l.y / .52 * .62) / 5.);
          wr = texture2D(uText, uv).r;
          float sm = (texture2D(uText, uv + vec2(.012, .01)).r + texture2D(uText, uv - vec2(.014, .006)).r + texture2D(uText, uv + vec2(-.008, .014)).r + wr) * .25;
          wr = mix(wr, smoothstep(.12, .5, sm + (fine - .5) * .5) * .55, uEaveK.y) * uEaveK.x;
          }
        ea = mix(ea, vec3(.50, .40, .28), .4 * (1. - damp) * smoothstep(1.5, .9, abs(l.x) + (mid - .5) * .5) * smoothstep(.36, .12, abs(l.y) + (fine - .5) * .2));      // this bit is never rained on: paler
        press = max(press, wr * .8);
        ea *= 1. - press * (.34 + .25 * uGlow * step(.01, wr));
        hb = mix(hb, fine * .5 + mid * .4 - press * 1.3, earth); bumpK = mix(bumpK, .06, earth);
        alb = mix(alb, ea, earth); plush *= 1. - earth;
      }
      // outside the fence: rough hillside grass
      float out_ = smoothstep(${(R_FENCE - 0.4).toFixed(1)}, ${(R_FENCE + 1.6).toFixed(1)}, r + (mid - .5) * 1.5);
      if (out_ > 0.) { vec3 gs = mix(vec3(.21, .27, .11), vec3(.37, .36, .17), texture2D(uNoise, p * .013).r * .7 + mid * .4) * (.8 + .4 * cell); alb = mix(alb, gs, out_); }
      // bump
      vec3 dpx = dFdx(vW), dpy = dFdy(vW); float bx = dFdx(hb), by = dFdy(hb); vec3 r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
      float dist = distance(vW, cameraPosition);
      n = normalize(abs(det) * n - bumpK * (1. - smoothstep(7., 20., dist)) * sign(det) * (bx * r1 + by * r2));
      vec4 sh = texture2D(uShade, p / 96. + .5);
      float lit = termLit(vW) * sh.r, ao = mix(1., sh.g, smoothstep(48., 44., r));
      float nl = max(dot(n, uSun), 0.);
      vec3 amb = mix(uAmbB, uAmbT, n.y * .5 + .5) * ao;
      float rake = max(dot(normalize(n + (n - normalize(vN)) * 2.5), uSun), 0.);
      vec3 c = alb * (amb * (1. - .22 * lit * uGlow) + uSunC * (rake + .04) * lit * .62);
      // green moss with the sun behind it lights up from inside
      float back = pow(max(dot(-v, uSun), 0.), 2.5);
      c += vec3(.50, .58, .05) * w.x * (1. - earth) * lit * (.25 + .75 * back) * .30;
      // water in a groove, wet earth: a little of the sky
      float fr = pow(1. - max(dot(n, v), 0.), 4.);
      c = mix(c, skyCol(reflect(-v, n)), clamp(gr * smoothstep(.5, .9, texture2D(uWet, p / 96. + .5).r) * (.1 + .4 * fr) + gloss * fr, 0., 1.));
      gl_FragColor = vec4(fogged(c, vW), 1.);
      ` + (QUERY.get('dbg') === '1' ? 'gl_FragColor = vec4(alb, 1.);' : QUERY.get('dbg') === '2' ? 'gl_FragColor = vec4(n * .5 + .5, 1.);' : QUERY.get('dbg') === '3' ? 'gl_FragColor = vec4(amb, 1.);' : QUERY.get('dbg') === '4' ? 'gl_FragColor = vec4(c, 1.);' : QUERY.get('dbg') === '5' ? 'gl_FragColor = vec4(vec3(fr, lit, back), 1.);' : QUERY.get('dbg') === '6' ? 'gl_FragColor = vec4(alb * amb, 1.);' : QUERY.get('dbg') === '7' ? 'gl_FragColor = vec4(gr, w.x, gloss, 1.);' : QUERY.get('dbg') === '8' ? 'gl_FragColor = vec4(vec3(lit, nl, ao) , 1.);' : '') + END + `}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, U };
}

// ------------------------------------------------------------ fur: a few thin shells riding with you, so the ground near your feet has a pile to it
export function buildShells(scene) {
  const RN = 30, SEG = 56, RAD = 15, pos = [], idx = [];
  for (let i = 0; i <= RN; i++) for (let j = 0; j <= SEG; j++) { const a = j / SEG * Math.PI * 2, rr = Math.pow(i / RN, 1.5) * RAD; pos.push(Math.cos(a) * rr, 0, Math.sin(a) * rr); }
  for (let i = 0; i < RN; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + 1, c = a + SEG + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const NL = LOW ? 7 : 11, lay = new Float32Array(NL); for (let i = 0; i < NL; i++) lay[i] = (i + 1) / NL;
  g.setAttribute('aLay', new THREE.InstancedBufferAttribute(lay, 1)); g.instanceCount = NL;
  const U = U_({ uC: { value: new THREE.Vector2(0, 0) } });
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: GL + `attribute float aLay; uniform vec2 uC; varying vec3 vW; varying float vL;
      void main(){ vec2 p = position.xz + uC; vL = aLay; vW = vec3(p.x, groundH(p) + aLay * .062, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: GL + PATCH + `varying vec3 vW; varying float vL; uniform vec2 uC;
    void main(){      // the pile: kept cheap, it is drawn several times over
      vec2 p = vW.xz; float r = length(p);
      if (r > ${(R_FENCE - 0.2).toFixed(1)}) discard;
      vec4 m = texture2D(uWet, p / 96. + .5);
      vec4 n1 = texture2D(uNoise, p * .45), n2 = texture2D(uNoise, p * 1.9);
      float wet = smoothstep(.44, .56, m.r + (n1.g - .5) * .3);
      vec2 st = strokes(p, n1.g); wet = max(wet, st.x);
      float len = mix(.5 + .3 * st.y, 1., wet) * (.55 + .6 * n1.r) * (1. - smoothstep(.3, .7, m.g)) * (1. - smoothstep(${(RAD * 0.6).toFixed(1)}, ${(RAD * 0.97).toFixed(1)}, distance(p, uC)));
      if ((n1.b * .55 + n2.b * .45) * len * 1.9 < vL) discard;
      if (moundD(p) < 5.5) discard;
      vec3 dry = mix(vec3(.50, .47, .345), vec3(.60, .49, .27), n1.g) * (.8 + .4 * n2.g);
      vec3 grn = mix(vec3(.055, .17, .030), vec3(.21, .36, .060), n1.g * .6 + n2.b * .4);
      vec3 alb = mix(dry * (1. - .22 * st.y), grn, wet);
      vec2 sh = texture2D(uShade, p / 96. + .5).rg;
      float lit = termLit(vW) * sh.r;
      vec3 v = normalize(cameraPosition - vW);
      vec3 c = alb * (.5 + .8 * vL) * (mix(uAmbB, uAmbT, .82) * sh.g * (1. - .22 * lit * uGlow) + uSunC * lit * (.25 + .35 * vL) * max(uSun.y * 2.2, .3));
      float back = pow(max(dot(-v, uSun), 0.), 2.5);
      c += vec3(.55, .62, .06) * wet * lit * (.25 + .75 * back) * (.2 + .3 * vL);
      gl_FragColor = vec4(fogged(c, vW), 1.);` + END + `}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; if (!QUERY.has('noshell')) scene.add(mesh);
  return { mesh, U, setLayers: n => { g.instanceCount = clamp(n, 2, NL); } };
}

// ------------------------------------------------------------ cushions: solid little domes of moss, so the ground has a silhouette at eye level
export function buildCushions(scene, paths) {
  const N = LOW ? 5200 : 9000, r = rng(909);
  const dome = new THREE.SphereGeometry(1, 11, 3, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const g = new THREE.InstancedBufferGeometry(); g.index = dome.index; g.setAttribute('position', dome.attributes.position);
  const io = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    let x, z;
    for (let k = 0; k < 20; k++) {
      if (i % 5 !== 0) { const s = paths[i % paths.length], p = s[Math.floor(r() * s.length)], d = (r() + r() - 1) * 2.2, a = r() * 6.28; x = p[0] + Math.cos(a) * d; z = p[1] + Math.sin(a) * d; }
      else { const a = r() * 6.28, d = Math.sqrt(r()) * (R_FENCE - 1); x = Math.cos(a) * d; z = Math.sin(a) * d; }
      if (moundD(x, z) > 6.0 && Math.hypot(x, z) < R_FENCE - 0.8) break;
    }
    io[i * 4] = x; io[i * 4 + 1] = z; io[i * 4 + 2] = 0.10 + Math.pow(r(), 2.0) * 0.22; io[i * 4 + 3] = r();
  }
  g.setAttribute('aI', new THREE.InstancedBufferAttribute(io, 4)); g.instanceCount = N;
  const m = new THREE.ShaderMaterial({
    uniforms: U_({}),
    vertexShader: GL + `attribute vec4 aI; varying vec3 vW, vN; varying vec2 vC; varying float vK, vT, vWet;
      void main(){
        vec2 c = aI.xy; float wet = smoothstep(.44, .56, texture2D(uWet, c / 96. + .5).r + (aI.w - .5) * .2);
        float groove = texture2D(uWet, c / 96. + .5).g;
        float s = aI.z * wet * 1.25 * (1. - smoothstep(.08, .4, groove)), an = aI.w * 6.28;
        vec3 p = position; p.xz = mat2(cos(an), -sin(an), sin(an), cos(an)) * (p.xz * vec2(1., .72 + .5 * fract(aI.w * 5.)));
        vN = normalize(vec3(p.x, p.y * 1.6 + .25, p.z) * vec3(mix(.08, 1., wet), 1., mix(.08, 1., wet)) + vec3(0., mix(2., 0., wet), 0.)); vWet = wet;
        vT = p.y;
        p *= vec3(s, s * mix(.075, .20 + .14 * fract(aI.w * 9.), wet), s);
        vW = vec3(c.x + p.x, groundH(c) + p.y - .012, c.y + p.z); vC = c; vK = aI.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: GL + MOSS + `varying vec3 vW, vN; varying vec2 vC; varying float vK, vT, vWet;
    void main(){
      vec2 p = mix(vW.xz, vC, .5); vec4 w = wetAt(p); float plush;
      vec3 alb = mossAlb(vW.xz, vec4(vWet, w.yzw), plush) * mix(1., .9 + .12 * vK, vWet);
      vec3 n = normalize(vN); float g = texture2D(uNoise, vW.xz * 2.3 + vW.y * 3.).b; n = normalize(n + (g - .5) * .7);
      vec3 v0 = normalize(cameraPosition - vW);
      alb *= mix(1., (.80 + .36 * g) * (.62 + .5 * vT), vWet);
      vec4 sh = texture2D(uShade, vW.xz / 96. + .5);
      float lit = termLit(vW) * sh.r;
      vec3 v = normalize(cameraPosition - vW);
      vec3 c = alb * (mix(uAmbB, uAmbT, n.y * .5 + .5) * sh.g * mix(1., .72 + .28 * vT, vWet) * (1. - .22 * lit * uGlow) + uSunC * (max(dot(n, uSun), 0.) * mix(.62, .9, vWet) + .04 + .1 * vWet) * lit);
      float back = pow(max(dot(-v, uSun), 0.), 2.5);
      c += vec3(.55, .62, .06) * vWet * lit * (.3 + .7 * back) * .34;
      gl_FragColor = vec4(fogged(c, vW), 1.);` + END + `}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, setDensity: k => { g.instanceCount = Math.round(N * clamp(k, 0.2, 1)); } };
}

// ------------------------------------------------------------ the fence: yotsume-gaki, waist high, all the way round. Two shut leaves of bamboo where you came in.
export function buildFence(scene) {
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); cyl.translate(0, 0.5, 0);
  const items = [], r = rng(31);
  const add = (x, y, z, rad, len, dirx, diry, dirz, tone) => items.push([x, y, z, rad, len, dirx, diry, dirz, tone]);
  const NP = 132, gateHalf = 1.35 / R_FENCE;
  const at = (a, rr = R_FENCE) => [Math.cos(a) * rr, Math.sin(a) * rr];
  for (let i = 0; i < NP; i++) {
    const a0 = i / NP * Math.PI * 2, a1 = (i + 1) / NP * Math.PI * 2;
    let da = a0 - GATE.ang; da = Math.atan2(Math.sin(da), Math.cos(da));
    const [x0, z0] = at(a0), [x1, z1] = at(a1), y0 = groundH(x0, z0), y1 = groundH(x1, z1);
    add(x0, y0 - 0.1, z0, 0.045, 1.2, 0, 1, 0, 0.42 + r() * 0.15);                                                 // post
    const L = Math.hypot(x1 - x0, z1 - z0, y1 - y0);
    for (const [h, off] of [[0.28, 0.035], [0.62, -0.035], [0.94, 0.035]]) { const [ox, oz] = at(a0, off); add(x0 + ox / R_FENCE * 0, y0 + h, z0, 0.017, L, (x1 - x0) / L, (y1 - y0) / L, (z1 - z0) / L, 0.8 + r() * 0.3); }
    for (let k = 1; k <= 5; k++) { const a = lerp(a0, a1, k / 6), side = k % 2 ? 0.03 : -0.03, [x, z] = at(a, R_FENCE + side); add(x, groundH(x, z) - 0.03, z, 0.0155, 1.02 + r() * 0.06, (r() - 0.5) * 0.03, 1, (r() - 0.5) * 0.03, 0.78 + r() * 0.36); }
    if (Math.abs(da) < Math.PI / NP * 1.01) {     // the gate stands in this bay
      for (const s of [-1, 1]) { const [x, z] = at(GATE.ang + s * gateHalf, R_FENCE - 0.02), y = groundH(x, z); add(x, y - 0.1, z, 0.07, 2.05, 0, 1, 0, 0.36); }
      const [xa, za] = at(GATE.ang - gateHalf * 1.25, R_FENCE - 0.02), [xb, zb] = at(GATE.ang + gateHalf * 1.25, R_FENCE - 0.02), yl = groundH(xa, za) + 1.86, Lg = Math.hypot(xb - xa, zb - za);
      add(xa, yl, za, 0.05, Lg, (xb - xa) / Lg, 0, (zb - za) / Lg, 0.4);
      for (let k = 0; k <= 26; k++) { if (k === 13) continue; const a = GATE.ang + (k / 26 - 0.5) * 2 * gateHalf * 0.93, [x, z] = at(a, R_FENCE - 0.1); add(x, groundH(x, z) + 0.05, z, 0.0165, 1.52 + (k % 2) * 0.04, 0, 1, 0, 0.74 + r() * 0.34); }
      for (const s of [-1, 1]) for (const h of [0.35, 1.3]) { const [xc, zc] = at(GATE.ang + s * gateHalf * 0.93, R_FENCE - 0.14), [xd, zd] = at(GATE.ang + s * gateHalf * 0.04, R_FENCE - 0.14), Ld = Math.hypot(xd - xc, zd - zc); add(xc, groundH(xc, zc) + h, zc, 0.019, Ld, (xd - xc) / Ld, 0, (zd - zc) / Ld, 0.7); }
    }
  }
  const m = new THREE.ShaderMaterial({
    uniforms: U_({}),
    vertexShader: `attribute vec2 aT; varying vec3 vW, vN; varying float vY, vT;
      void main(){ vec4 w = instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(instanceMatrix) * vec3(normal.x, 0., normal.z)); vY = position.y * aT.y; vT = aT.x; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GL + `varying vec3 vW, vN; varying float vY, vT;
    void main(){ vec3 n = normalize(vN);
      float node = smoothstep(.47, .49, abs(fract(vY / .27 + vT * 3.) - .5));
      vec3 alb = vT < .5 ? vec3(.34, .27, .19) * (.7 + vT) : mix(vec3(.62, .55, .34), vec3(.78, .70, .46), fract(vT * 5.)) * (vT * .95);
      alb *= 1. - .4 * node; alb *= .86 + .28 * texture2D(uNoise, vec2(vT * 9., vY * .8)).g;
      float lit = termLit(vW);
      vec3 c = alb * (skyAmb(normalize(n + vec3(0., .8, 0.))) * (.7 + .3 * smoothstep(0., .4, vY)) + uSunC * (max(dot(n, uSun), 0.) * .7 + .1) * lit);
      gl_FragColor = vec4(fogged(c, vW), 1.);` + END + `}`,
  });
  const mesh = new THREE.InstancedMesh(cyl, m, items.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = V3(0, 1, 0), d = V3(0, 0, 0), tn = new Float32Array(items.length * 2);
  items.forEach((it, i) => { d.set(it[5], it[6], it[7]).normalize(); Q.setFromUnitVectors(up, d); M.compose(V3(it[0], it[1], it[2]), Q, V3(it[3], it[4], it[3])); mesh.setMatrixAt(i, M); tn[i * 2] = it[8]; tn[i * 2 + 1] = it[4]; });
  cyl.setAttribute('aT', new THREE.InstancedBufferAttribute(tn, 2));
  mesh.frustumCulled = false; scene.add(mesh);
  return mesh;
}

// ------------------------------------------------------------ the wet map: a picture of the garden from above, drawn again whenever water moves. Red: wet. Green: a groove. Blue: a visitor's.
export function makeWetMap() {
  const N = LOW ? 640 : 1024, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const cx = cv.getContext('2d'), K = N / 96, X = x => (x / 96 + 0.5) * N;
  const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.colorSpace = THREE.NoColorSpace;
  G.uWet.value = tex;
  const stroke = (pts, s0, s1, w0, w1, col, passes) => {      // pts 0.5 m apart; draw from s0 to s1 metres, width tapering w0 -> w1
    const i1 = Math.min(pts.length - 1, Math.ceil(s1 * 2)), i0 = Math.max(0, Math.floor(s0 * 2));
    if (i1 <= i0) return;
    cx.strokeStyle = col; cx.lineCap = 'round';
    for (const [wk, al] of passes) {
      cx.globalAlpha = al;
      for (let i = i0; i < i1; i++) {
        const f = clamp((s1 - i * 0.5) / 0.5, 0, 1), a = pts[i], b = pts[i + 1], t = (i * 0.5 - s0) / Math.max(0.5, s1 - s0);
        cx.lineWidth = Math.max(0.6, lerp(w0, w1, t) * wk * K);
        cx.beginPath(); cx.moveTo(X(a[0]), X(a[1])); cx.lineTo(X(lerp(a[0], b[0], f)), X(lerp(a[1], b[1], f))); cx.stroke();
      }
    }
  };
  const SOFT = [[1, 0.36], [0.7, 0.36], [0.4, 0.5]], HARD = [[1, 1]];
  return {
    tex, N,
    begin() { cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1; cx.fillStyle = '#000'; cx.fillRect(0, 0, N, N); cx.globalCompositeOperation = 'lighter'; },
    band(pts, s0, s1, w0, w1, friend) { stroke(pts, s0, s1, w0, w1, friend ? '#f0f' : '#f00', SOFT); },
    groove(pts, s0, s1, w) { stroke(pts, s0, s1, w, w, '#0f0', HARD); },
    blob(x, z, rad, a, friend) { cx.globalAlpha = a; const gr = cx.createRadialGradient(X(x), X(z), 0, X(x), X(z), rad * K); gr.addColorStop(0, friend ? '#f0f' : '#f00'); gr.addColorStop(0.55, friend ? '#f0f' : '#f00'); gr.addColorStop(1, '#000'); cx.fillStyle = gr; cx.beginPath(); cx.arc(X(x), X(z), rad * K, 0, 6.3); cx.fill(); },
    end() { tex.needsUpdate = true; },
  };
}

// ------------------------------------------------------------ writing: five lines on one sheet. Four are grown in moss, the fifth is drawn in dry earth.
export function makeTextSheet() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640;
  const cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.colorSpace = THREE.NoColorSpace;
  G.uText.value = tex;
  const FONT = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","PingFang SC","Noto Sans CJK SC","Microsoft YaHei",serif';
  return {
    tex,
    set(row, text, by) {
      cx.fillStyle = '#000'; cx.fillRect(0, row * 128, 1024, 128);
      if (!text) { tex.needsUpdate = true; return; }
      const chars = Array.from(text), two = chars.length > 9 && row < 4, lines = two ? [chars.slice(0, Math.ceil(chars.length / 2)).join(''), chars.slice(Math.ceil(chars.length / 2)).join('')] : [text];
      if (by && row < 4) lines[lines.length - 1] += '  ' + by;
      const size = row === 4 ? 58 : two ? 54 : Math.min(92, 940 / Math.max(1, Array.from(lines[0]).length));
      cx.font = `900 ${size}px ${FONT}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#fff'; cx.strokeStyle = '#fff'; cx.lineWidth = row === 4 ? 2 : size * 0.025; cx.lineJoin = 'round';
      lines.forEach((ln, i) => { const y = row * 128 + (two ? 34 + i * 60 : 64); cx.strokeText(ln, 512, y, 990); cx.fillText(ln, 512, y, 990); });
      tex.needsUpdate = true;
    },
  };
}

// ------------------------------------------------------------ the shade map: where the stone and the tree keep the sun off the ground (red), and how much sky the ground near them sees (green)
export function makeShadeMap(topAt, blobs) {
  const N = 256, data = new Uint8Array(N * N * 4), ao = new Uint8Array(N * N);
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  G.uShade.value = tex;
  const W = j => (j + 0.5) / N * 96 - 48;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = W(i), z = W(j); let o = 1;
    if (x * x + z * z < 144) {
      let open = 0;
      for (let k = 0; k < 8; k++) { const a = k * 0.785, dx = Math.cos(a), dz = Math.sin(a); let blockd = 0; for (const t of [0.4, 0.9, 1.6]) { const h = topAt(x + dx * t, z + dz * t) - groundH(x, z); if (h > t * 0.9) { blockd = 1; break; } } open += 1 - blockd; }
      o = 0.42 + 0.58 * open / 8;
    }
    ao[j * N + i] = o * 255;
  }
  let lastEl = -1;
  return {
    tex,
    bake(el) {
      if (Math.abs(el - lastEl) < 0.12) return; lastEl = el;
      const tn = Math.tan(el * Math.PI / 180), ax = AZ[0], az = AZ[1];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = W(i), z = W(j), o = (j * N + i) * 4; let lit = 1;
        const along = x * ax + z * az, lat = -x * az + z * ax;
        if (along < 6 && along > -46 && Math.abs(lat) < 8 && el > 8) {
          const g0 = groundH(x, z);
          let occ = 0;
          for (let t = 0.3; t < 44; t += 0.45) {
            const qx = x + ax * t, qz = z + az * t; if (qx * ax + qz * az > 6) break;
            const top = topAt(qx, qz); if (top > -50) { const d = top - (g0 + 0.03 + t * tn); if (d > 0) occ = Math.max(occ, Math.min(1, d / (0.1 + t * 0.012))); }
            if (occ >= 1) break;
          }
          if (occ < 1) for (const b of blobs) {     // the tree: clumps of blossom, each lets some light through
            const t = (b[0] - x) * ax + (b[2] - z) * az; if (t < 0) continue;
            const dx = x + ax * t - b[0], dz = z + az * t - b[2], dy = g0 + t * tn - b[1], d2 = dx * dx + dz * dz + dy * dy;
            if (d2 < b[3] * b[3]) occ = Math.max(occ, 0.55 * (1 - d2 / (b[3] * b[3])) + occ * 0.5);
          }
          lit = 1 - Math.min(1, occ);
        }
        data[o] = lit * 255; data[o + 1] = ao[j * N + i]; data[o + 3] = 255;
      }
      tex.needsUpdate = true;
    },
  };
}
