// 铁砂桌 · post: depth of field (macro lens), a little bloom on real highlights, tone map. Nothing else.
import { THREE, LOW } from './core.js';

export function makePost(renderer, camera) {
  const ok = renderer.capabilities.isWebGL2 !== false && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  if (!ok) return null;
  const mk = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, o));
  const main = mk(4, 4, { depthBuffer: true, samples: LOW ? 2 : 4 });
  main.depthTexture = new THREE.DepthTexture(4, 4); main.depthTexture.type = THREE.UnsignedIntType;
  const dofRT = mk(4, 4), b = [mk(4, 4), mk(4, 4), mk(4, 4), mk(4, 4), mk(4, 4), mk(4, 4)];
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); tri.frustumCulled = false;
  const sc = new THREE.Scene(); sc.add(tri);
  const vs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const TAPS0 = LOW ? 22 : 56;
  const mkDof = TAPS => new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 3000 }, uFocus: { value: 30 }, uAp: { value: 1 }, uMax: { value: 16 } },
    vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t, tD; uniform vec2 px; uniform float uNear, uFar, uFocus, uAp, uMax;
      float zOf(vec2 uv){ float d = texture2D(tD, uv).r; return uNear*uFar / (uFar - d*(uFar-uNear)); }
      float cocOf(float z){ return clamp(abs(1.0/uFocus - 1.0/z) * uAp, 0.0, z < uFocus ? 0.72 : 1.0) * uMax; }
      void main(){
        float z0 = zOf(vUv), c0 = cocOf(z0);
        vec3 acc = texture2D(t, vUv).rgb; float wsum = 1.0;
        float rad = 0.9, ang = fract(sin(dot(vUv, vec2(12.9898,78.233)))*43758.5453)*6.2832;
        for (int i = 0; i < ${TAPS}; i++) {
          ang += 2.39996323; rad = sqrt((float(i)+0.5)/${TAPS}.0) * uMax;
          vec2 uv = vUv + vec2(cos(ang), sin(ang)) * rad * px;
          vec3 s = min(texture2D(t, uv).rgb, vec3(40.0));
          float zs = zOf(uv), cs = cocOf(zs);
          if (zs > z0) cs = min(cs, c0*2.0);                 // what is behind can't smear over what is in focus
          float w = smoothstep(rad - 0.8, rad + 0.8, cs);
          w *= 1.0 + 0.6*smoothstep(0.6, 1.0, rad/max(cs, 0.001))*step(rad, cs);   // a slightly brighter rim to each disc, as a real lens gives
          acc += s*w; wsum += w;
        }
        gl_FragColor = vec4(acc/wsum, 1.0);
      }`,
  });
  // the lens in a few weights: the full one, and lighter ones a warm phone can step down to (0 = no lens blur at all)
  const dofs = { [TAPS0]: mkDof(TAPS0) };
  let dof = dofs[TAPS0], taps = TAPS0;
  const bright = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      vec3 pick(vec2 o){ vec3 c = min(texture2D(t, vUv + o*px).rgb, vec3(30.0)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(1.6, 4.0, l); }
      void main(){ gl_FragColor = vec4((pick(vec2(-1.,-1.))+pick(vec2(1.,-1.))+pick(vec2(-1.,1.))+pick(vec2(1.,1.)))*0.25, 1.0); }`,
  });
  const blur = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
      void main(){ vec3 c = texture2D(t, vUv).rgb*0.227;
        c += (texture2D(t, vUv+d*1.385).rgb + texture2D(t, vUv-d*1.385).rgb)*0.316;
        c += (texture2D(t, vUv+d*3.231).rgb + texture2D(t, vUv-d*3.231).rgb)*0.0703;
        gl_FragColor = vec4(c,1.0); }`,
  });
  const comp = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, uFade: { value: 1 } },
    vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t, b1, b2, b3; uniform float uFade;
      void main(){
        vec3 c = texture2D(t, vUv).rgb;
        c += (texture2D(b1, vUv).rgb*0.5 + texture2D(b2, vUv).rgb*0.35 + texture2D(b3, vUv).rgb*0.25) * 0.20;
        gl_FragColor = vec4(max(c, 0.0) * uFade, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(vUv*vec2(1021.0,733.0), vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0;   // dither only, against banding in the dark wall
      }`,
  });
  let W = 4, H = 4;
  const pass = (mat, target) => { tri.material = mat; renderer.setRenderTarget(target); renderer.render(sc, cam); };
  return {
    main, comp,
    setQuality(n) { taps = n; if (n > 0) dof = dofs[n] || (dofs[n] = mkDof(n)); },
    setSize(w, h) {
      W = w; H = h; main.setSize(w, h); dofRT.setSize(w, h);
      let bw = w >> 1, bh = h >> 1;
      for (let i = 0; i < 3; i++) { b[i * 2].setSize(Math.max(2, bw), Math.max(2, bh)); b[i * 2 + 1].setSize(Math.max(2, bw), Math.max(2, bh)); bw >>= 1; bh >>= 1; }
    },
    // focus: distance in world units; aperture: bigger = shallower
    render(scene, camera, focus, aperture) {
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      let src = main;
      if (taps > 0) {
        const u = dof.uniforms; u.t.value = main.texture; u.tD.value = main.depthTexture; u.px.value.set(1 / W, 1 / H);
        // blur is a fraction of the frame height for the 42° lens; on the wide upright lens the same angle covers fewer pixels, so scale it (else a phone held upright is all mush)
        u.uNear.value = camera.near; u.uFar.value = camera.far; u.uFocus.value = focus; u.uAp.value = aperture; u.uMax.value = H * (LOW ? 0.016 : 0.021) * Math.min(1, 0.3839 / Math.tan(camera.fov * 0.008727));
        pass(dof, dofRT); src = dofRT;
      }
      bright.uniforms.t.value = src.texture; bright.uniforms.px.value.set(1 / W, 1 / H); pass(bright, b[0]);
      for (let i = 0; i < 3; i++) {
        const A = b[i * 2], B = b[i * 2 + 1];
        if (i > 0) { blur.uniforms.t.value = b[(i - 1) * 2].texture; blur.uniforms.d.value.set(0, 0); pass(blur, A); }
        blur.uniforms.t.value = A.texture; blur.uniforms.d.value.set(1 / A.width, 0); pass(blur, B);
        blur.uniforms.t.value = B.texture; blur.uniforms.d.value.set(0, 1 / A.height); pass(blur, A);
      }
      comp.uniforms.t.value = src.texture; comp.uniforms.b1.value = b[0].texture; comp.uniforms.b2.value = b[2].texture; comp.uniforms.b3.value = b[4].texture;
      pass(comp, null);
    },
  };
}
