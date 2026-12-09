// three sprites of the world: 棱 (glass), 老毡 (felt), 朵 (cloud)
import { THREE, COMMON, COMMON_V, TAIL, sharedUniforms, SUN, LOW, rng, fbm } from './core.js';
import { shardGeo, glassMaterial } from './glass.js';

function softTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  if (kind === 'star') {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.06)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = 'lighter';
    for (const a of [0, Math.PI / 2]) { g.save(); g.translate(64, 64); g.rotate(a); const l = g.createLinearGradient(-64, 0, 64, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,0.9)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(-64, -1.2, 128, 2.4); g.restore(); }
  } else {
    const r = rng(3);
    for (let i = 0; i < 26; i++) {
      const x = 64 + (r() - 0.5) * 56, y = 64 + (r() - 0.5) * 50, rad = 14 + r() * 22;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 6.283); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const gh = (x, z) => 5.6 * Math.exp(-(x * x + (z - 92) * (z - 92)) / 338);
export function buildNPCs(scene, shadowMat) {
  const npcs = [];

  // ---------- 棱
  {
    const grp = new THREE.Group();
    const m = new THREE.Mesh(shardGeo(5, 77, 0.05), glassMaterial('plain'));
    m.scale.set(0.2, 0.3, 0.2); m.renderOrder = 24; grp.add(m);
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex('star'), blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffffff, transparent: true }));
    star.scale.setScalar(0.9); star.renderOrder = 26; grp.add(star);
    grp.position.set(3.5, 1.45 + gh(3.5, 84), 84);
    scene.add(grp);
    const sh = new THREE.Mesh(m.geometry, shadowMat); sh.frustumCulled = false; sh.renderOrder = -20; scene.add(sh);
    const tgt = new THREE.Vector3();
    npcs.push({
      id: 'leng', name: '棱', desc: '一片玻璃', pos: grp.position, r: 0.7, range: 5,
      update(dt, t, pl) {
        const a = t * 0.13 + 1.0, d = 3.6 + Math.sin(t * 0.31) * 1.2;
        tgt.set(pl.x + Math.cos(a) * d, 0, pl.z + Math.sin(a) * d); tgt.y = gh(tgt.x, tgt.z) + 1.45 + Math.sin(t * 1.7) * 0.12 + Math.sin(t * 0.4) * 0.2;
        const far = grp.position.distanceTo(tgt);
        grp.position.lerp(tgt, 1 - Math.exp(-dt * (far > 12 ? 1.6 : 0.55)));
        m.rotation.set(Math.sin(t * 0.7) * 0.5, t * 0.9, Math.sin(t * 0.53) * 0.4);
        const fl = Math.pow(Math.max(0, Math.sin(t * 2.3) * Math.sin(t * 0.83 + 1)), 6);
        star.material.opacity = 0.25 + fl * 0.95; star.scale.setScalar(0.5 + fl * 1.1);
        sh.position.copy(grp.position); sh.rotation.copy(m.rotation); sh.scale.copy(m.scale);
      },
    });
  }

  // ---------- 老毡
  {
    const NL = LOW ? 9 : 14;
    const base = new THREE.SphereGeometry(1, 56, 28);
    const p = base.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = fbm(v.x * 1.6 + 2, v.z * 1.6 + v.y, 3, 5);
      const s = 0.8 + n * 0.45;
      v.set(v.x * 0.95 * s, v.y * 0.62 * s * (1 + 0.25 * Math.max(0, v.x)), v.z * 0.78 * s);
      v.y += 0.40;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    base.computeVertexNormals();
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal); g.setAttribute('uv', base.attributes.uv);
    g.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: NL }, (_, i) => i / (NL - 1))), 1));
    g.instanceCount = NL;
    const U = sharedUniforms({ uBreath: { value: 0 } });
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: /* glsl */`
        attribute float aL; uniform float uBreath; varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vL; varying vec3 vT;
        void main(){
          vL = aL; vUv = uv;
          vec3 p = position * (1.0 + uBreath*0.025*vec3(0.6,1.0,0.6)) + normal*aL*0.17;
          p.y -= aL*aL*0.10*(1.0 - normal.y*0.5);
          vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal);
          vT = normalize(mat3(modelMatrix)*(vec3(0.0,-1.0,0.0) + normal*normal.y));
          gl_Position = projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader: COMMON + /* glsl */`
        varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vL; varying vec3 vT;
        void main(){
          vec2 cell = vec2(vUv.y*26.0, vUv.x*210.0);
          cell.x += hash21(vec2(floor(cell.y), 1.0))*5.0;
          vec2 id = floor(cell), fc = fract(cell)-0.5;
          float aa = clamp(max(fwidth(cell.x), fwidth(cell.y))*0.8, 0.0, 1.0);
          float rnd = mix(hash21(id), 0.6, aa);
          vec4 n = texture2D(uNoise, vUv*vec2(2.0,1.0));
          vec4 n2 = texture2D(uNoise, vUv*vec2(9.0,5.0));
          float bald = smoothstep(0.74, 0.86, n.g + (1.0-n.r)*0.12);
          float len = (1.0-bald)*(0.5+0.5*n2.b);
          vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
          vec3 col;
          if (vL < 0.001) {
            vec3 lea = mix(vec3(0.03,0.025,0.022), mix(vec3(0.22,0.17,0.13), vec3(0.34,0.28,0.22), n2.r), bald);
            col = lea*(SUNC*max(dot(N,SUN),0.0)*mix(0.15,1.0,bald) + ambient(N)*0.8);
          } else {
            float hN = vL/max(rnd*len, 0.001);
            if (hN > 1.0) discard;
            if (abs(fc.y) > (1.0-hN*hN)*0.5 + aa) discard;
            vec3 fur = mix(vec3(0.045,0.037,0.032), vec3(0.24,0.195,0.155), smoothstep(0.3, 0.8, n.r + (rnd-0.5)*0.5));
            fur = mix(fur, vec3(0.42,0.37,0.31), smoothstep(0.6,0.95,N.y)*0.35);
            fur = mix(fur, vec3(0.62,0.67,0.76), hN*hN*smoothstep(0.5,0.85,n2.g + N.y*0.3)*0.35);
            vec3 T = normalize(vT + N*0.5);
            float TL = dot(T,SUN), TH = dot(T, normalize(SUN+V));
            float ao = mix(0.25, 1.0, vL);
            float wrap = max(dot(N,SUN)*0.6+0.4, 0.0);
            col = fur*(SUNC*sqrt(max(1.0-TL*TL,0.0))*0.42*wrap*ao + ambient(N)*ao);
            col += SUNC*(fur*0.6+0.04)*pow(max(1.0-TH*TH,0.0), 30.0)*0.5*wrap*ao;
          }
          col += vec3(0.2)*redSpill(vW, N);
          col = applyFog(col, vW);
          gl_FragColor = vec4(col,1.0);
          ${TAIL}
        }`,
    }));
    mesh.position.set(12.5, -0.14, 15.0); mesh.rotation.y = 0.9; mesh.scale.setScalar(1.05);
    mesh.frustumCulled = false; scene.add(mesh);
    npcs.push({
      id: 'zhan', name: '老毡', desc: '一团旧毡', pos: new THREE.Vector3(12.5, 0.6, 15.0), r: 1.2, range: 5.5, solid: 1.0,
      update(dt, t) { U.uBreath.value = Math.sin(t * 0.9); },
    });
  }

  // ---------- 朵
  {
    const grp = new THREE.Group(); const tex = softTex('puff'); const puffs = [];
    const r = rng(12);
    for (let i = 0; i < 11; i++) {
      const off = new THREE.Vector3((r() - 0.5) * 0.75, (r() - 0.5) * 0.34 + (i < 4 ? 0.1 : -0.02), (r() - 0.5) * 0.6);
      const lit = Math.max(0, off.clone().normalize().dot(SUN)) * 0.7 + (off.y > 0 ? 0.25 : 0);
      const col = new THREE.Color(0.52, 0.60, 0.78).lerp(new THREE.Color(1.5, 1.32, 1.1), Math.min(1, lit));
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: col, transparent: true, depthWrite: false, opacity: 0.9 }));
      const sz = 0.45 + r() * 0.4; s.scale.set(sz * 1.2, sz, 1); s.position.copy(off); s.renderOrder = 27;
      grp.add(s); puffs.push({ s, off, ph: r() * 6.28, sz });
    }
    grp.position.set(-3, 2 + gh(-3, 85), 85); scene.add(grp);
    const tgt = new THREE.Vector3();
    npcs.push({
      id: 'duo', name: '朵', desc: '一小团云', pos: grp.position, r: 0.75, range: 6,
      update(dt, t, pl) {
        const a = t * 0.33, d = 3.0 + Math.sin(t * 0.21) * 0.9;
        tgt.set(pl.x + Math.cos(a) * d, 0, pl.z + Math.sin(a) * d); tgt.y = gh(tgt.x, tgt.z) + 1.9 + Math.sin(t * 0.6) * 0.35;
        grp.position.lerp(tgt, 1 - Math.exp(-dt * 0.9));
        for (const p of puffs) {
          p.s.position.set(p.off.x + Math.sin(t * 0.5 + p.ph) * 0.06, p.off.y + Math.cos(t * 0.4 + p.ph) * 0.04, p.off.z + Math.sin(t * 0.45 + p.ph * 2) * 0.06);
          const k = 1 + Math.sin(t * 0.7 + p.ph) * 0.08; p.s.scale.set(p.sz * 1.2 * k, p.sz * k, 1);
        }
      },
    });
  }
  return npcs;
}
