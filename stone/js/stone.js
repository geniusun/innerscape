// 出水石 · the one stone, the cherry growing out of its crack, the root across the channel, the leaves in the basin, the lump of wet earth
import { QUERY, THREE, G, GL, END, U_, LOW, DOME, MOUND_H, U, V, toWorld, toLocal, CHANNEL, OUTS, ROOT, TREE, SPRING, BASIN, LUMP, groundH, clamp, ss, lerp, rng, fbm, vnoise, segD } from './core.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const polyD = (a, b, pl) => { let d = 1e9; for (let i = 0; i < pl.length - 1; i++) d = Math.min(d, segD(a, b, pl[i][0], pl[i][1], pl[i + 1][0], pl[i + 1][1])); return d; };

// ------------------------------------------------------------ the stone: a loft of cross-sections, cut by a few planes into flats and folds, then worn
export function buildStone(scene) {
  const NT = 100, NP = 76, P = new Float32Array((NT + 1) * NP * 3), Y0 = DOME + MOUND_H - 0.55, BASE = 0.42 + Y0;
  const cap = t => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 5)), 0.42), capT = t => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 9)), 0.3);
  for (let i = 0; i <= NT; i++) {
    const t = i / NT, a = -4.5 + 9 * t;
    const top = (6.05 - 0.35 * ss(0.05, 0.36, t) - 2.0 * ss(0.36, 0.5, t) - 0.9 * ss(0.5, 0.72, t) - 1.15 * ss(0.72, 0.84, t) - 0.42) * capT(t);
    const wn = lerp(3.35, 2.0, t) * cap(t), ws = lerp(2.7, 1.6, t) * cap(t);
    const under = ss(0.56, 0.64, t) * (1 - ss(0.78, 0.86, t));
    for (let j = 0; j < NP; j++) {
      const ps = j / NP * Math.PI * 2, c = Math.cos(ps), s = Math.sin(ps), o = (i * NP + j) * 3;
      let b, y;
      if (s >= 0) {
        y = top * Math.pow(s, c > 0 ? 0.62 : 0.5);
        b = c > 0 ? wn * Math.pow(c, 0.72) : -ws * Math.pow(-c, 0.55);
        b -= 0.45 * s * s * cap(t);
        if (c > 0) b -= 0.85 * under * ss(1.75, 0.5, y) * ss(0, 0.5, c);
        y += BASE;
      } else { y = BASE + 0.5 * s; b = (c > 0 ? wn : -ws) * Math.pow(Math.abs(c), 0.7) * (1 + 0.3 * s) - (c > 0 ? 0.85 * under : 0); }
      P[o] = a; P[o + 1] = y; P[o + 2] = b;
    }
  }
  const n = P.length / 3;
  // flats: the stone is split along a few planes. One big tilted bed runs down the north side; the water has taken that.
  for (const [nx, ny, nz, depth] of [[0.1, 0.66, 0.75, 1.35], [-0.08, 0.99, 0.05, 0.3], [0.0, 0.22, -0.97, 0.55], [-0.92, 0.3, 0.12, 0.75], [-0.6, 0.38, -0.7, 0.95], [-0.62, 0.3, 0.72, 0.8], [0.74, 0.62, 0.1, 0.6], [0.5, 0.5, 0.7, 0.55], [0.45, 0.42, -0.78, 0.6], [-0.25, 0.62, -0.74, 0.7], [0.9, 0.2, -0.35, 0.35]]) {
    const l = Math.hypot(nx, ny, nz), x = nx / l, y = ny / l, z = nz / l; let m = -1e9;
    for (let i = 0; i < n; i++) m = Math.max(m, P[i * 3] * x + P[i * 3 + 1] * y + P[i * 3 + 2] * z);
    for (let i = 0; i < n; i++) { const d = P[i * 3] * x + P[i * 3 + 1] * y + P[i * 3 + 2] * z - (m - depth); if (d > 0) { P[i * 3] -= x * d; P[i * 3 + 1] -= y * d; P[i * 3 + 2] -= z * d; } }
  }
  // wear: broad swellings, bedding ledges, then the places water has cut
  for (let i = 0; i < n; i++) {
    const a = P[i * 3], y = P[i * 3 + 1], b = P[i * 3 + 2];
    let rx = 0, ry = y - 2.0 - Y0, rz = b; const rl = Math.hypot(ry, rz) || 1; ry /= rl; rz /= rl;
    const big = (fbm(a * 0.42 + y * 0.3 + 4, b * 0.5 - y * 0.25, 3, 71) - 0.5) * 0.3, st = y * 2.1 + a * 0.38 + big * 0.6, fr = st - Math.floor(st);
    const d = big * (y > BASE ? 1 : 0.2) - 0.045 * (1 - ss(0, 0.12, fr) * (1 - ss(0.9, 1, fr))) * ss(0.8 + Y0, 1.4 + Y0, y);
    P[i * 3 + 1] += ry * d; P[i * 3 + 2] += rz * d; P[i * 3] += rx;
    const j = i % NP, up = Math.sin(j / NP * Math.PI * 2);
    if (up > 0.25) {
      const ds = Math.hypot(a - SPRING.a, b - SPRING.b), db = Math.hypot(a - BASIN.a, b - BASIN.b);
      let cut = 0.2 * (1 - ss(0.25, 0.62, ds)) + 0.24 * (1 - ss(BASIN.r * 0.55, BASIN.r * 1.25, db));
      cut = Math.max(cut, 0.075 * (1 - ss(0.07, 0.3, polyD(a, b, CHANNEL))));
      for (const o of OUTS) cut = Math.max(cut, 0.06 * (1 - ss(0.05, 0.2, polyD(a, b, o))) * ss(BASIN.r * 0.8, BASIN.r * 1.3, db));
      P[i * 3 + 1] -= cut * ss(0.25, 0.6, up);
    }
  }
  // a fine map of how high the stone is over each spot of plan (0.1 m), made by sampling its upward faces
  const GW = 116, GH = 84, A0 = -5.8, B0 = -4.2, CS = 0.1, top = new Float32Array(GW * GH).fill(-99);
  const pos = [], loc = [], idx = [];
  for (let i = 0; i < n; i++) { const w = toWorld(P[i * 3], P[i * 3 + 2]); pos.push(w[0], P[i * 3 + 1], w[1]); loc.push(P[i * 3], P[i * 3 + 2]); }
  for (let i = 0; i < NT; i++) for (let j = 0; j < NP; j++) { const a = i * NP + j, b = i * NP + (j + 1) % NP, c = a + NP, d = b + NP; idx.push(a, c, b, b, c, d); }
  // end caps
  for (const [i0, flip] of [[0, 1], [NT, 0]]) { let ca = 0, cy = 0, cb = 0; for (let j = 0; j < NP; j++) { ca += P[(i0 * NP + j) * 3]; cy += P[(i0 * NP + j) * 3 + 1]; cb += P[(i0 * NP + j) * 3 + 2]; } const w = toWorld(ca / NP, cb / NP), ci = pos.length / 3; pos.push(w[0], cy / NP, w[1]); loc.push(ca / NP, cb / NP); for (let j = 0; j < NP; j++) { const a = i0 * NP + j, b = i0 * NP + (j + 1) % NP; if (flip) idx.push(ci, a, b); else idx.push(ci, b, a); } }
  for (let k = 0; k < idx.length; k += 3) {
    const i0 = idx[k], i1 = idx[k + 1], i2 = idx[k + 2]; if (i0 >= n || i1 >= n || i2 >= n) continue;
    for (let u = 0; u <= 1.001; u += 0.2) for (let v = 0; v <= 1.001 - u; v += 0.2) {
      const w = 1 - u - v, a = P[i0 * 3] * u + P[i1 * 3] * v + P[i2 * 3] * w, y = P[i0 * 3 + 1] * u + P[i1 * 3 + 1] * v + P[i2 * 3 + 1] * w, b = P[i0 * 3 + 2] * u + P[i1 * 3 + 2] * v + P[i2 * 3 + 2] * w;
      const gi = Math.round((a - A0) / CS), gj = Math.round((b - B0) / CS); if (gi >= 0 && gi < GW && gj >= 0 && gj < GH && y > top[gj * GW + gi]) top[gj * GW + gi] = y;
    }
  }
  const topL = (a, b) => { const gi = clamp(Math.round((a - A0) / CS), 0, GW - 1), gj = clamp(Math.round((b - B0) / CS), 0, GH - 1); return top[gj * GW + gi]; };
  const topAt = (x, z) => { const l = toLocal(x, z); return topL(l[0], l[1]); };
  // what stops you: wherever the stone stands more than knee-high over the ground, and a foot's width around that
  const solid = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const w = toWorld(A0 + i * CS, B0 + j * CS); if (top[j * GW + i] > groundH(w[0], w[1]) + 0.55) solid[j * GW + i] = 1; }
  const solidAt = (x, z, pad = 0.32) => {
    const l = toLocal(x, z), k = Math.ceil(pad / CS), gi = Math.round((l[0] - A0) / CS), gj = Math.round((l[1] - B0) / CS);
    if (gi < -k || gj < -k || gi >= GW + k || gj >= GH + k) return false;
    for (let dj = -k; dj <= k; dj++) for (let di = -k; di <= k; di++) { if (di * di + dj * dj > k * k) continue; const ii = gi + di, jj = gj + dj; if (ii >= 0 && jj >= 0 && ii < GW && jj < GH && solid[jj * GW + ii]) return true; }
    return false;
  };

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(loc, 2)); g.setIndex(idx); g.computeVertexNormals();
  const flat = pl => pl.map(p => new THREE.Vector2(p[0], p[1]));
  const Us = U_({ uCh: { value: flat(CHANNEL) }, uOut: { value: flat([...OUTS[0], ...OUTS[1], ...OUTS[2]]) }, uRootA: { value: -1.15 }, uPool: { value: new THREE.Vector3(...toWorld(5.0, -0.1), 0) }, uKnock: { value: new THREE.Vector4(0, 0, 0, -9) } });
  Us.uPool.value.z = groundH(Us.uPool.value.x, Us.uPool.value.y);
  const m = new THREE.ShaderMaterial({
    uniforms: Us,
    vertexShader: `attribute vec2 aL; varying vec3 vW, vN; varying vec2 vL; void main(){ vW = position; vN = normal; vL = aL; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: GL + `varying vec3 vW, vN; varying vec2 vL;
    uniform vec2 uCh[6], uOut[9]; uniform float uRootA; uniform vec3 uPool; uniform vec4 uKnock;
    void main(){
      vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
      float big = texture2D(uNoise, vW.xz * .11 + vW.y * .07).r, mid = texture2D(uNoise, vW.xy * .43 + vW.z * .31).g, fine = texture2D(uNoise, vW.xz * 1.9 + vW.y * 1.3).b;
      // water: the channel down the back, wider above the root than below it; then three ways down the low end
      float dc = 1e3, sc = 0., acc = 0.;
      for (int i = 0; i < 5; i++) { vec2 a = uCh[i], b = uCh[i + 1], d = b - a; float t = clamp(dot(vL - a, d) / dot(d, d), 0., 1.), dd = length(vL - a - d * t); if (dd < dc) { dc = dd; sc = acc + t * length(d); } acc += length(d); }
      float above = 1. - smoothstep(uRootA - .15, uRootA + .15, vL.x);
      float wch = mix(.17, .34, above) * (.75 + .25 * uFlow);
      float steep = clamp(n.y, .3, 1.);
      float wetc = smoothstep(wch + .05, wch - .03, dc * steep + (fine - .5) * .04);
      float d0 = 1e3, so = 0.;
      for (int k = 0; k < 3; k++) for (int i = 0; i < 2; i++) { vec2 a = uOut[k * 3 + i], b = uOut[k * 3 + i + 1], d = b - a; float t = clamp(dot(vL - a, d) / dot(d, d), 0., 1.), dd = length(vL - a - d * t); if (dd < d0) { d0 = dd; so = float(i) + t; } }
      float wo = mix(.06, .15, uFlow) * (1. + so * .3);
      float weto = smoothstep(wo + .04, wo - .02, d0 * steep + (fine - .5) * .03);
      float facing = smoothstep(-.25, .15, n.y);
      float wet = max(wetc, weto) * facing;
      float flowS = wetc > weto ? sc : so * 1.2 + 7.;
      float halo = max(smoothstep(wch * 2.4 + .3, wch, dc + (mid - .5) * .5), smoothstep(wo * 2.6 + .25, wo, d0 + (mid - .5) * .4)) * facing;
      float gh = groundH(vW.xz), up = vW.y - gh;
      float damp = max(halo * .7, smoothstep(.6, .05, up + (mid - .5) * .5) * .6);
      // dry: pale, bedded
      vec3 dry = mix(vec3(.55, .53, .49), vec3(.74, .71, .64), big * .7 + fine * .3);
      dry = mix(dry, vec3(.52, .50, .44), smoothstep(.55, .8, mid) * .4);
      float st = vW.y * 1.5 + vL.x * .30 + (big - .5) * 2.2 + (mid - .5) * .8, fr = fract(st);
      float bed = smoothstep(.0, .06, fr) * (1. - smoothstep(.9, 1., fr));
      dry *= .76 + .24 * bed; dry *= .82 + .30 * smoothstep(.2, .9, n.y);
      dry *= .80 + .4 * texture2D(uNoise, vW.xz * .045 + vW.y * .06).g;
      float crack = texture2D(uNoise, vW.xz * .09 + vW.y * vec2(.05, .11)).a * texture2D(uNoise, vW.zy * .21 + vW.x * .13).a;
      dry *= 1. - .45 * smoothstep(.012, .0, crack);
      dry *= 1. + .05 * sin(st * 9. + mid * 6.);
      vec3 wetC = vec3(.030, .036, .038);
      vec3 alb = mix(dry, dry * vec3(.42, .46, .50), damp);
      alb = mix(alb, wetC, wet);
      // bump from the bedding and the grain
      float hb = bed * .5 + fine * .5 + mid * .6;
      vec3 dpx = dFdx(vW), dpy = dFdy(vW); float bx = dFdx(hb), by = dFdy(hb); vec3 r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
      n = normalize(abs(det) * n - .035 * (1. - wet * .8) * sign(det) * (bx * r1 + by * r2));
      float ao = smoothstep(-.1, .9, up) * .5 + .5;
      float lit = termLit(vW);
      float nl = max(dot(n, uSun), 0.);
      vec3 amb = skyAmb(n) * ao;
      vec3 c = alb * (amb + uSunC * nl * lit * .72);
      // wet stone gives the sky back; moving water on it glitters along the way it runs
      float fres = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.);
      vec3 rd = reflect(-v, n);
      float run = texture2D(uNoise, vec2(vW.y * .7 + vW.x * .45 + vW.z * .3, flowS * .3 - uTime * .3)).g;
      vec3 refl = skyCol(rd); refl = mix(refl, vec3(dot(refl, vec3(.3, .5, .2))), .6) * (.8 + .3 * run);
      float sp = pow(max(dot(rd, uSun), 0.), 90.) * lit;
      c = mix(c, refl, clamp(wet * (.035 + fres * 1.3) + damp * fres * .25, 0., 1.));
      c += uSunC * sp * (wet * 3. + damp * .3);
      c += vec3(.9, 1., 1.05) * wet * smoothstep(.5, .85, run) * .16 * (.4 + uFlow);
      // light thrown up from shallow water onto the shaded faces near it
      float nearW = max(smoothstep(1.5, .2, distance(vW.xz, uPool.xy)) * smoothstep(1.7, .1, vW.y - uPool.z), smoothstep(.95, .1, distance(vL, vec2(${BASIN.a.toFixed(2)}, ${BASIN.b.toFixed(2)}))));
      c += vec3(1., .93, .75) * caustic(vW.xy * 1.6 + vW.z * 1.1) * nearW * uGlow * (1. - nl * lit * .7) * .55;
      // a knock: nothing shows, almost
      c *= 1. + .25 * exp(-(uTime - uKnock.w) * 9.) * smoothstep(.7, 0., distance(vW, uKnock.xyz));
      gl_FragColor = vec4(fogged(c, vW), 1.);
      ` + (QUERY.get('dbg') === 'w' ? 'gl_FragColor = vec4(wetc, weto, halo, 1.);' : '') + END + `}`,
  });
  const mesh = new THREE.Mesh(g, m); scene.add(mesh);
  const surf = (a, b, lift = 0) => { const w = toWorld(a, b); return V3(w[0], topL(a, b) + lift, w[1]); };
  return { mesh, U: Us, topAt, topL, solidAt, surf };
}

// ------------------------------------------------------------ flakes: every small flat thing here (blossom, young leaf, dead leaf, loose petal) is one of these
export function makeFlakes(scene, N, dynamic) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  const aP = new Float32Array(N * 3), aQ = new Float32Array(N * 4);       // position; yaw, tilt, size, kind + shade
  const bp = new THREE.InstancedBufferAttribute(aP, 3), bq = new THREE.InstancedBufferAttribute(aQ, 4);
  if (dynamic) { bp.setUsage(THREE.DynamicDrawUsage); bq.setUsage(THREE.DynamicDrawUsage); }
  g.setAttribute('aP', bp); g.setAttribute('aQ', bq); g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({
    uniforms: U_({}), side: THREE.DoubleSide,
    vertexShader: GL + `attribute vec3 aP; attribute vec4 aQ; varying vec2 vUv; varying vec3 vW, vN; varying float vK;
      void main(){ float cy = cos(aQ.x), sy = sin(aQ.x), ct = cos(aQ.y), st = sin(aQ.y);
        vec3 p = position * aQ.z; p = vec3(p.x, -p.z * st, p.z * ct); p = vec3(p.x * cy - p.z * sy, p.y, p.x * sy + p.z * cy);
        vN = vec3(-st * sy, ct, st * cy); vUv = position.xz; vK = aQ.w; vW = aP + p; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: GL + `varying vec2 vUv; varying vec3 vW, vN; varying float vK;
    void main(){
      float kind = floor(vK), sh = fract(vK), r = length(vUv), th = atan(vUv.y, vUv.x);
      vec3 alb; float edge;
      if (kind < .5) { edge = .62 + .36 * abs(cos(th * 2.5)); alb = mix(vec3(.93, .82, .84), vec3(.99, .97, .95), smoothstep(.1, .5, r)) * (.86 + .2 * sh); if (r < .13) alb = vec3(.80, .55, .32); }
      else if (kind < 1.5) { edge = 1.; r = length(vUv * vec2(2.3, 1.)); alb = mix(vec3(.42, .20, .09), vec3(.56, .32, .12), sh); }
      else if (kind < 2.5) { edge = .92 + .08 * cos(th * 7.); r = length(vUv * vec2(1.75, 1.)); alb = mix(vec3(.20, .13, .07), vec3(.40, .27, .11), sh) * (.75 + .5 * step(.02, abs(vUv.x))); }
      else { edge = 1.; r = length(vUv * vec2(1.35, 1.)); alb = vec3(.97, .90, .91) * (.88 + .14 * sh); }
      if (r > edge) discard;
      vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n;
      float lit = termLit(vW) * (kind > 1.5 ? texture2D(uShade, vW.xz / 96. + .5).r : 1.);
      float through = max(dot(-n, uSun), 0.) * (kind < 1.5 || kind > 2.5 ? .9 : .15);
      vec3 c = alb * (mix(uAmbB, uAmbT, .75) + uSunC * (max(dot(n, uSun), 0.) + through + .12) * lit);
      gl_FragColor = vec4(fogged(c, vW), 1.);` + END + `}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  return {
    mesh, aP, aQ, N,
    put(i, x, y, z, yaw, tilt, size, kind) { aP[i * 3] = x; aP[i * 3 + 1] = y; aP[i * 3 + 2] = z; aQ[i * 4] = yaw; aQ[i * 4 + 1] = tilt; aQ[i * 4 + 2] = size; aQ[i * 4 + 3] = kind; },
    commit(n) { if (n != null) g.instanceCount = n; bp.needsUpdate = true; bq.needsUpdate = true; },
    count: n => { g.instanceCount = n; },
  };
}

// ------------------------------------------------------------ the cherry: out of a crack at the high end, leaning, not much blossom yet
export function buildTree(scene, stone) {
  const r = rng(1995), pos = [], nor = [], idx = [], tips = [], buds = [];
  const base = stone.surf(TREE.a, TREE.b, -0.25);
  const tube = (pts, r0, r1) => {
    const o = pos.length / 3, K = 6, t = V3(0, 0, 0), u = V3(0, 0, 0), w = V3(0, 0, 0);
    for (let i = 0; i < pts.length; i++) {
      t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize(); u.set(0.3, 0.1, 0.95).cross(t).normalize(); w.crossVectors(t, u);
      const rad = lerp(r0, r1, i / (pts.length - 1));
      for (let k = 0; k < K; k++) { const a = k / K * 6.2832, c = Math.cos(a), s = Math.sin(a), nx = u.x * c + w.x * s, ny = u.y * c + w.y * s, nz = u.z * c + w.z * s; pos.push(pts[i].x + nx * rad, pts[i].y + ny * rad, pts[i].z + nz * rad); nor.push(nx, ny, nz); }
    }
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < K; k++) { const a = o + i * K + k, b = o + i * K + (k + 1) % K; idx.push(a, b, a + K, b, b + K, a + K); }
  };
  const grow = (p, d, len, rad, depth) => {
    const pts = [p.clone()], q = p.clone(), dir = d.clone().normalize(), n = Math.max(3, Math.round(len / 0.2));
    for (let i = 0; i < n; i++) {
      dir.x += (r() - 0.5) * 0.2; dir.z += (r() - 0.5) * 0.2; dir.y += (depth <= 1 ? 0.03 : -0.01) + (r() - 0.5) * 0.12; dir.normalize();
      q.addScaledVector(dir, len / n); pts.push(q.clone());
      if (depth >= 2 && i > 0) { buds.push(q.clone()); if (r() < 0.6) buds.push(q.clone().add(V3((r() - 0.5) * 0.3, (r() - 0.5) * 0.2, (r() - 0.5) * 0.3))); }
      if (depth >= 1 && depth < 3 && i >= 1 && r() < (depth === 1 ? 0.62 : 0.42)) {
        const sd = V3(r() - 0.5, r() * 0.5 - 0.05, r() - 0.5).normalize().add(dir.clone().multiplyScalar(0.7));
        grow(q, sd, len * (0.42 + r() * 0.25), rad * lerp(0.75, 0.3, i / n), depth + 1);
      }
    }
    tube(pts, rad, rad * (depth === 0 ? 0.72 : 0.25)); tips.push(q.clone()); if (depth >= 1) buds.push(q.clone());
    return q;
  };
  const lean = V3(U[0] * 0.45 + V[0] * 0.5, 0.86, U[1] * 0.45 + V[1] * 0.5);
  const fork = grow(base, lean, 1.2, 0.12, 0);
  for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + 0.4, sp = 0.75 + r() * 0.3; grow(fork, V3(Math.cos(a) * sp + lean.x * 0.5, 0.8 + r() * 0.3, Math.sin(a) * sp + lean.z * 0.5), 1.6 + r() * 0.7, 0.075, 1); }
  // the root: out of the same crack, flat along the stone, across the water's way
  { const pts = []; for (let i = 0; i <= 26; i++) { /* root */ const t = i / 26 * (ROOT.length - 1), k = Math.min(ROOT.length - 2, Math.floor(t)), f = t - k, a = lerp(ROOT[k][0], ROOT[k + 1][0], f), b = lerp(ROOT[k][1], ROOT[k + 1][1], f) + Math.sin(i * 0.9) * 0.05; pts.push(stone.surf(a, b, 0.045)); } tube(pts, 0.1, 0.03); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: U_({}),
    vertexShader: `varying vec3 vW, vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: GL + `varying vec3 vW, vN;
    void main(){ vec3 n = normalize(vN);
      float band = texture2D(uNoise, vec2(vW.x * .6 + vW.z * .5, vW.y * 7.)).g;
      vec3 alb = mix(vec3(.20, .145, .125), vec3(.36, .27, .23), band) * (.8 + .5 * step(.72, texture2D(uNoise, vec2(vW.x * 2., vW.y * 16.)).b));
      float lit = termLit(vW);
      vec3 c = alb * (skyAmb(n) + uSunC * (max(dot(n, uSun), 0.) + .08) * lit);
      vec3 v = normalize(cameraPosition - vW);
      c += vec3(1., .7, .4) * pow(1. - abs(dot(n, v)), 3.) * max(dot(-v, uSun), 0.) * lit * .8;
      gl_FragColor = vec4(fogged(c, vW), 1.);` + END + `}`,
  });
  m.side = THREE.DoubleSide; scene.add(new THREE.Mesh(g, m));
  // blossom in loose bunches, and the bronze young leaves that come out with it
  const NF = LOW ? 1900 : 3000, fl = makeFlakes(scene, NF, false), blobs = []; let k = 0;
  for (const b of buds) {
    if (k >= NF - 12) break; if (r() < 0.12) continue;
    const nb = 5 + Math.floor(r() * 7); blobs.push([b.x, b.y, b.z, 0.42]);
    for (let i = 0; i < nb && k < NF; i++) { const leaf = r() < 0.2; fl.put(k++, b.x + (r() - 0.5) * 0.42, b.y + (r() - 0.5) * 0.34, b.z + (r() - 0.5) * 0.42, r() * 6.28, (r() - 0.5) * 2.6, leaf ? 0.075 : 0.062 + r() * 0.03, (leaf ? 1 : 0) + r() * 0.99); }
  }
  fl.commit(k);
  const top = tips.reduce((a, b) => (b.y > a.y ? b : a), tips[0]);
  return { tips, blobs, flakes: fl, top, base };
}

// ------------------------------------------------------------ last year's leaves and this year's petals, choking the basin
export function buildBasinLeaves(scene, stone) {
  const N = 54, fl = makeFlakes(scene, N, true), r = rng(88), c = stone.surf(BASIN.a, BASIN.b), items = [];
  for (let i = 0; i < N; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * BASIN.r * 1.05, l = [BASIN.a + Math.cos(a) * d, BASIN.b + Math.sin(a) * d], w = toWorld(l[0], l[1]);
    const y = Math.max(stone.topL(l[0], l[1]), c.y + 0.1) + 0.02 + (1 - d / BASIN.r) * 0.09 * r() + i * 0.0012;
    items.push([w[0], y, w[1], r() * 6.28, (r() - 0.5) * 0.7, i % 5 === 0 ? 0.019 : 0.055 + r() * 0.035, i % 5 === 0 ? 3 + r() * 0.9 : 2 + r() * 0.99, r() * 6.28]);
  }
  const fly = [];
  const draw = n => { for (let i = 0; i < n; i++) fl.put(i, ...items[i]); let k = n; for (const f of fly) fl.put(k++, f[0], f[1], f[2], f[3], f[4], f[5], f[6]); fl.commit(k); };
  let left = N; draw(N);
  return {
    pos: c, left: () => left,
    set(third) { left = Math.round(N * clamp(1 - third / 3, 0, 1) * (third >= 3 ? 0 : 1)); fly.length = 0; draw(left); },
    scoop(third, dirx, dirz) {       // a handful goes over the side
      const keep = third >= 3 ? 0 : Math.round(N * (1 - third / 3));
      for (let i = keep; i < left; i++) { const it = items[i]; fly.push([it[0], it[1], it[2], it[3], it[4], it[5], it[6], dirx * (1.2 + r() * 1.6) + (r() - 0.5), 1.4 + r() * 1.3, dirz * (1.2 + r() * 1.6) + (r() - 0.5), 0]); }
      left = keep; draw(left);
    },
    update(dt) {
      if (!fly.length) return;
      for (let i = fly.length - 1; i >= 0; i--) { const f = fly[i]; f[8] -= 6.5 * dt; f[0] += f[7] * dt; f[1] += f[8] * dt; f[2] += f[9] * dt; f[3] += dt * 4; f[4] += dt * 3; f[10] += dt; if (f[1] < groundH(f[0], f[2]) + 0.02) { f[1] = groundH(f[0], f[2]) + 0.02; f[7] = f[9] = 0; f[8] = 0; f[4] = 0.1; if (f[10] > 30) fly.splice(i, 1); } }
      draw(left);
    },
  };
}

// ------------------------------------------------------------ the lump of wet earth beside the gully, with four finger marks in it
export function buildLump(scene) {
  const g = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 0.21, y = p.getY(i) * 0.13, z = p.getZ(i) * 0.17;
    const n = (vnoise(x * 14 + 3, z * 14, 5) - 0.5) * 0.045 + (vnoise(x * 37, z * 37, 6) - 0.5) * 0.015; y += n * (y > 0.01 ? 1 : 0); x *= 1 + n * 2; z *= 1 - n * 2;
    for (let k = 0; k < 4; k++) { const fx = (k - 1.5) * 0.05 + z * 0.12; y -= 0.022 * Math.exp(-Math.pow((x - fx) / 0.011, 2)) * ss(-0.11, -0.02, z) * (1 - ss(0.06, 0.13, z)) * (y > 0.02 ? 1 : 0); }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({
    uniforms: U_({ uTell: { value: 0 } }),
    vertexShader: `varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GL + `varying vec3 vW, vN; uniform float uTell;
    void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
      vec3 alb = mix(vec3(.15, .10, .062), vec3(.24, .165, .10), texture2D(uNoise, vW.xz * 1.7).g);
      float lit = termLit(vW) * texture2D(uShade, vW.xz / 96. + .5).r;
      vec3 c = alb * (mix(uAmbB, uAmbT, n.y * .5 + .5) + uSunC * max(dot(n, uSun), 0.) * lit);
      float fr = pow(1. - max(dot(n, v), 0.), 3.);
      c = mix(c, skyCol(reflect(-v, n)), fr * (.10 + .14 * uTell));
      gl_FragColor = vec4(fogged(c, vW), 1.);` + END + `}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.position.set(LUMP.x, groundH(LUMP.x, LUMP.z) - 0.02, LUMP.z); mesh.rotation.y = 0.6; scene.add(mesh);
  return { mesh, U: m.uniforms, set(k) { mesh.scale.set(1 + k * 0.12, Math.max(0.12, 1 - k * 0.8), 1 + k * 0.12); mesh.position.y = groundH(LUMP.x, LUMP.z) - 0.02; } };
}
