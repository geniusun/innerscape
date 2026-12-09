// 铁砂桌 · three sprites, each made of the world's own stuff.
//   屑  a pinch of filings: a hedgehog when it talks, a puddle when its mind wanders
//   盘叔 one raised hammer mark on the dish wall
//   规  a small pair of brass dividers; arrives with the ring, walks by stepping off distances
import { THREE, G, LOW, DISH_R, WALK_R, rng, dishY, clamp, ss } from './core.js';
import { blocked } from './filings.js';

const brass = (rough = 0.2) => new THREE.MeshStandardMaterial({ color: new THREE.Color(0.86, 0.60, 0.24), metalness: 1, roughness: rough });

function buildXie(scene) {
  const N = LOW ? 70 : 130, r = rng(5);
  const cone = new THREE.ConeGeometry(1, 1, 4, 3, true); cone.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.09, 0.082, 0.076), metalness: 1, roughness: 0.42, flatShading: true });
  const mesh = new THREE.InstancedMesh(cone, mat, N); mesh.castShadow = true; mesh.frustumCulled = false;
  const heap = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), new THREE.MeshStandardMaterial({ color: new THREE.Color(0.05, 0.046, 0.043), metalness: 0.9, roughness: 0.7, flatShading: true }));
  heap.castShadow = true;
  const grp = new THREE.Group(); grp.add(mesh, heap); scene.add(grp);
  const needles = [];
  for (let i = 0; i < N; i++) {
    // directions over the upper hemisphere, golden-angle
    const y = 0.02 + 0.98 * (i + 0.5) / N, a = i * 2.39996 + r() * 0.4, s = Math.sqrt(1 - y * y);
    needles.push({ d: new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s), len: 0.55 + r() * 0.75, w: 0.035 + r() * 0.03, ph: r() * 6.28, sp: 0.6 + r() * 1.3 });
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), p = new THREE.Vector3(), sc = new THREE.Vector3(), flat = new THREE.Vector3();
  const trail = [];
  const npc = {
    id: 'xie', name: '屑', desc: '一 小 撮 铁 砂', pos: new THREE.Vector3(19.5, 0.6, 98), r: 1.3, range: 9, solid: 0, voice: 'xie',
    spike: 0.25, target: 0.25, talkT: 0, vel: new THREE.Vector3(), mind: 0,
    speak(dur) { this.talkT = Math.max(this.talkT, dur); },
    update(dt, t, pl, st) {
      // follow whoever walks by, a few steps behind; never onto the stone
      trail.push([pl.x, pl.z]); if (trail.length > 90) trail.shift();
      const dx = pl.x - this.pos.x, dz = pl.z - this.pos.z, dist = Math.hypot(dx, dz);
      let moving = 0;
      if (dist > 5.5 && pl.y < 3.2 && !st.chat && st.mode !== 'cover') {
        const tr = trail[Math.max(0, trail.length - 50)], tx = tr[0] - this.pos.x, tz = tr[1] - this.pos.z, tl = Math.hypot(tx, tz) || 1;
        const sp = Math.min(7.5, 1.5 + (dist - 5.5) * 0.9);
        const nx = this.pos.x + tx / tl * sp * dt, nz = this.pos.z + tz / tl * sp * dt;
        if (Math.hypot(nx, nz) < WALK_R - 1 && Math.hypot(nx, nz) > 30) { this.pos.x = nx; this.pos.z = nz; moving = clamp(sp / 5, 0, 1); flat.set(tx / tl, 0, tz / tl); }
      }
      this.talkT = Math.max(0, this.talkT - dt);
      // attention: stands up as a hedgehog when spoken to or looked at closely; otherwise its mind wanders and it spreads
      this.mind += dt * (0.13 + 0.05 * Math.sin(t * 0.37));
      const wander = 0.5 + 0.5 * Math.sin(this.mind * 2.1);
      this.target = this.talkT > 0 || st.chat === this ? 1 : dist < 6 ? 0.55 + 0.25 * wander : 0.12 + 0.3 * wander * wander;
      if (moving > 0.2) this.target = 0.2;
      this.spike += (this.target - this.spike) * Math.min(1, dt * (this.target > this.spike ? 7 : 1.6));
      const s = this.spike, talk = this.talkT > 0 ? 1 : 0;
      grp.position.set(this.pos.x, 0, this.pos.z);
      heap.scale.set(0.95 - s * 0.35 + moving * 0.3, 0.16 + s * 0.26, 0.95 - s * 0.35 + moving * 0.3); heap.position.y = 0.05;
      for (let i = 0; i < N; i++) {
        const n = needles[i];
        // puddle: needles lie outwards along the floor; hedgehog: they stand along their own direction
        d.set(n.d.x, 0.06, n.d.z).normalize().lerp(n.d, ss(0, 1, s * 1.15 - (1 - n.d.y) * 0.15)).normalize();
        const quiver = Math.sin(t * (talk ? 19 : 3.1) * n.sp + n.ph) * (talk ? 0.07 : 0.02);
        d.x += quiver; d.z += quiver * 0.7; if (moving > 0) d.addScaledVector(flat, -moving * 0.6); d.normalize();
        const len = n.len * (0.45 + 0.75 * s) * (1 + talk * 0.12 * Math.sin(t * 11 + n.ph));
        const baseR = (0.55 - s * 0.2) * (1 - n.d.y * 0.75) + 0.05;
        p.set(n.d.x, 0, n.d.z).normalize().multiplyScalar(baseR * (1.5 - s * 0.6)); p.y = 0.05 + n.d.y * (0.1 + s * 0.22);
        Q.setFromUnitVectors(UP, d); sc.set(n.w, len, n.w);
        M.compose(p, Q, sc); mesh.setMatrixAt(i, M);
      }
      mesh.instanceMatrix.needsUpdate = true;
      this.pos.y = 0.5 + s * 0.4;
    },
  };
  return npc;
}

function buildPan(scene, hammerTex) {
  const ang = 0.19, y = 2.1, t = Math.sqrt(1 - Math.pow(1 - y / 30, 2)), rad = DISH_R + 30 * t;
  const pos = new THREE.Vector3(Math.sin(ang) * rad, y, Math.cos(ang) * rad);
  const nrm = new THREE.Vector3(-Math.sin(ang) * t, 1 - y / 30, -Math.cos(ang) * t).normalize();     // towards the centre of the wall's curve
  const geo = new THREE.SphereGeometry(1, 40, 24);
  const mat = brass(0.14);
  mat.onBeforeCompile = sh => {
    sh.uniforms.uNoise = G.uNoise;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; uniform sampler2D uNoise;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float top = smoothstep(0.2, 0.9, vOP.z); vec4 n = texture2D(uNoise, vOP.xy*0.35 + 0.2); float fine = texture2D(uNoise, vOP.xy*1.7).b;
        // rubbed bright on the crown, brown in the crease where it meets the wall
        vec3 col = mix(vec3(0.24,0.15,0.065), vec3(0.93,0.69,0.30), top*(0.75 + 0.25*n.r));
        diffuseColor.rgb = col; roughnessFactor = mix(0.55, 0.10 + fine*0.10, top); }`);
  };
  const m = new THREE.Mesh(geo, mat); m.position.copy(pos).addScaledVector(nrm, -0.9); m.scale.set(3.6, 3.0, 1.55);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm); m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
  const base = m.scale.clone();
  return {
    id: 'pan', name: '盘叔', desc: '盘 沿 上 的 一 处 锤 印', pos: pos.clone().addScaledVector(nrm, 0.6), r: 3.4, range: 26, solid: 0, voice: 'pan', talkT: 0,
    speak(dur) { this.talkT = Math.max(this.talkT, dur); },
    update(dt, t) {
      this.talkT = Math.max(0, this.talkT - dt);
      const k = this.talkT > 0 ? 1 : 0, hum = Math.sin(t * 61) * 0.006 * k;        // he rings a little when he speaks
      m.scale.set(base.x * (1 + hum), base.y * (1 + hum), base.z * (1 + hum * 4 + 0.012 * Math.sin(t * 0.7)));
    },
  };
}

function buildGui(scene) {
  const H = 8.2, SPREAD = 0.52, S = 2 * H * Math.tan(SPREAD / 2);
  const frame = new THREE.Group(); scene.add(frame);            // the road it walks belongs to the stone, so it turns with it
  const grp = new THREE.Group(); grp.visible = false; frame.add(grp);
  const b1 = brass(0.24), b2 = brass(0.36), steel = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.55, 0.56, 0.58), metalness: 1, roughness: 0.22 });
  const legLen = H / Math.cos(SPREAD / 2);
  function leg(sign) {
    const g = new THREE.Group();
    const flatBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, legLen * 0.62, 0.22), b1); flatBar.position.y = -legLen * 0.31;
    const taper = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.085, legLen * 0.28, 8), b2); taper.position.y = -legLen * 0.62 - legLen * 0.14; taper.scale.z = 0.8;
    const point = new THREE.Mesh(new THREE.ConeGeometry(0.085, legLen * 0.10, 8), steel); point.rotation.x = Math.PI; point.position.y = -legLen * 0.95;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12), b2); collar.position.y = -legLen * 0.62;
    g.add(flatBar, taper, point, collar);
    g.rotation.z = sign * SPREAD / 2; g.position.z = sign * 0.13;
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    return g;
  }
  const body = new THREE.Group(); body.position.set(S / 2, H, 0);        // hinge above the midpoint of the two feet
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.62, 28), b1); hinge.rotation.x = Math.PI / 2; hinge.castShadow = true;
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.78, 12), steel); screw.rotation.x = Math.PI / 2;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.0, 10), b2); stem.position.y = 1.0;
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.9, 20), b2); knob.position.y = 1.85; knob.castShadow = true;
  body.add(hinge, screw, stem, knob, leg(-1), leg(1));
  // legs open along x: rotate their spread into the x–y plane
  body.children[4].rotation.set(0, 0, -SPREAD / 2); body.children[5].rotation.set(0, 0, SPREAD / 2);
  body.children[4].position.set(0, 0, -0.14); body.children[5].position.set(0, 0, 0.14);
  grp.add(body);
  const npc = {
    id: 'gui', name: '规', desc: '一 枚 黄 铜 小 圆 规', pos: new THREE.Vector3(), r: 2.2, range: 15, solid: 1.4, voice: 'gui', talkT: 0,
    px: 0.6, pz: 113, th: Math.PI / 2, phase: 0, pause: 0.6, side: 1, dir: -1, onStep: null,
    get visible() { return grp.visible; },
    show() { grp.visible = true; },
    speak(dur) { this.talkT = Math.max(this.talkT, dur); },
    update(dt, t, pl, st) {
      if (!grp.visible) return;
      this.talkT = Math.max(0, this.talkT - dt);
      frame.rotation.y = G.uRot.value;
      const near = Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z) < 9 || st.chat === this;
      if (this.pause > 0) { if (!near || this.phase > 0) this.pause -= dt; }
      else {
        // one step: the planted point stays where it is, the other swings half a turn round it
        this.phase = Math.min(1, this.phase + dt / 1.25);
        if (this.phase >= 1) {
          const e = this.th + this.side * Math.PI;
          this.px += Math.cos(e) * S; this.pz += Math.sin(e) * S; this.th = e + Math.PI; this.side = -this.side; this.phase = 0; this.pause = 0.55;
          if (this.onStep) this.onStep(this);
          // at either end, turn round: plant the trailing point instead of swinging it
          if ((this.dir < 0 && this.pz < 47) || (this.dir > 0 && this.pz > 116)) { this.px += Math.cos(this.th) * S; this.pz += Math.sin(this.th) * S; this.th += Math.PI; this.dir = -this.dir; }
        }
      }
      const k = ss(0, 1, this.phase), a = this.th + this.side * Math.PI * k;
      grp.position.set(this.px, 0.02, this.pz);
      grp.rotation.set(0, -a, 0);
      // lift the swinging point a little: tip about the planted one
      const lift = Math.sin(Math.PI * k) * 0.07;
      grp.rotateZ(lift);
      const hx = this.px + Math.cos(a) * S / 2, hz = this.pz + Math.sin(a) * S / 2;
      const ca = Math.cos(G.uRot.value), sa = Math.sin(G.uRot.value);
      this.pos.set(hx * ca + hz * sa, H * 0.62, -hx * sa + hz * ca);
      if (this.talkT > 0) knob.rotation.y += dt * 7;
    },
  };
  return npc;
}

export function buildNPCs(scene) {
  return [buildXie(scene), buildPan(scene), buildGui(scene)];
}
