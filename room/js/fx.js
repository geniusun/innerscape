// Render pipeline: planar floor reflection -> HDR scene -> analytic volumetric shafts -> bloom -> DoF/AgX/grain composite
import * as THREE from 'three';

export const U = {
  uSunDir: { value: new THREE.Vector3(0.7, -0.64, -0.33) }, uSunCol: { value: new THREE.Color(1, 0.7, 0.4) },
  uOpen: { value: [1, 0, 0, 0, 0, 0, 0] }, uTime: { value: 0 }, uSnow: { value: 0 },
};
// is point p inside a sun shaft coming through one of the 7 slit windows of the left wall?
export const SHAFT = /* glsl */`
uniform vec3 uSunDir; uniform float uOpen[7];
float shaft(vec3 p){
  float ix=1./max(uSunDir.x,0.05);
  vec3 a=p-uSunDir*((p.x+4.5)*ix), b=p-uSunDir*((p.x+5.0)*ix);
  float fi=clamp(floor((a.z+9.9)/2.8+0.5),0.,6.), zc=-9.9+fi*2.8, op=uOpen[int(fi)], s=0.035;
  float z1=zc+0.35, z0=z1-0.7*op;
  float m=smoothstep(z0-s,z0+s,min(a.z,b.z))*(1.-smoothstep(z1-s,z1+s,max(a.z,b.z)));
  m*=smoothstep(1.2-s,1.2+s,min(a.y,b.y))*(1.-smoothstep(11.2-s,11.2+s,max(a.y,b.y)));
  return m*step(-4.5,p.x)*step(0.001,op);
}`;

const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const mkPass = (fs, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, defines: defines || {}, depthTest: false, depthWrite: false });

const VOL_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uInvProj,uCamWorld; uniform vec3 uCamPos,uSunCol,uFogCol; uniform float uTime,uVolK,uFog,uOth;
${SHAFT}
float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  float d=texture2D(tDepth,vUv).x; vec4 v=uInvProj*vec4(vUv*2.-1.,d*2.-1.,1.); v/=v.w; vec3 wp=(uCamWorld*v).xyz;
  vec3 rd=wp-uCamPos; float len=length(rd); rd/=len; len=min(len,42.);
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  float st=len/float(STEPS), acc=0.;
  for(int i=0;i<STEPS;i++){ vec3 p=uCamPos+rd*(float(i)+jit)*st; float s=shaft(p); s*=mix(1.,uOth,step(-8.6,p.z-(p.x+4.75)*uSunDir.z/max(uSunDir.x,0.05)));
    if(s>0.001){ float n=n3(p*0.4+vec3(uTime*0.03,-uTime*0.05,uTime*0.02)); n=0.5+1.0*n*n3(p*1.1-vec3(0.,uTime*0.08,0.)); acc+=s*n; } }
  float c=dot(uSunDir,-rd), g=0.55, ph=mix(1.,(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*0.5,0.65);
  float tr=exp(-len*uFog);
  gl_FragColor=vec4(uSunCol*acc*st*uVolK*ph+uFogCol*(1.-tr),tr);
}`;
const BLUR_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTx;
void main(){ vec4 c=texture2D(tSrc,vUv)*0.227+ (texture2D(tSrc,vUv+uTx*1.385)+texture2D(tSrc,vUv-uTx*1.385))*0.316+(texture2D(tSrc,vUv+uTx*3.231)+texture2D(tSrc,vUv-uTx*3.231))*0.0703; gl_FragColor=c; }`;
const PRE_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tScene,tVol; uniform float uThr;
void main(){ vec4 v=texture2D(tVol,vUv); vec3 c=texture2D(tScene,vUv).rgb*v.a+v.rgb; c=min(c,vec3(40.)); float l=max(c.r,max(c.g,c.b)); float w=max(0.,l-uThr)/max(l,1e-4); gl_FragColor=vec4(c*w+c*0.02,1.); }`;
const DOWN_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTx;
void main(){ vec3 c=texture2D(tSrc,vUv+uTx*vec2(-1,-1)).rgb+texture2D(tSrc,vUv+uTx*vec2(1,-1)).rgb+texture2D(tSrc,vUv+uTx*vec2(-1,1)).rgb+texture2D(tSrc,vUv+uTx*vec2(1,1)).rgb; gl_FragColor=vec4(c*0.25,1.); }`;
const UP_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tSrc,tAdd; uniform vec2 uTx;
void main(){ vec3 c=texture2D(tSrc,vUv+uTx*vec2(-1,-1)).rgb+texture2D(tSrc,vUv+uTx*vec2(1,-1)).rgb+texture2D(tSrc,vUv+uTx*vec2(-1,1)).rgb+texture2D(tSrc,vUv+uTx*vec2(1,1)).rgb; gl_FragColor=vec4(c*0.25+texture2D(tAdd,vUv).rgb,1.); }`;
const OUT_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tScene,tDepth,tVol,tBloom; uniform vec2 uRes,uVolTx; uniform float uTime,uExp,uBloom,uFocus,uAper,uNear,uFar,uFade,uGrain,uVig; uniform vec3 uTint;
float lz(float d){ float z=d*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
float coc(float z){ return clamp(abs(1./uFocus-1./z)*uAper,0.,1.); }
vec3 agx(vec3 v){ const mat3 m=mat3(0.842479062253094,0.0423282422610123,0.0423756549057051,0.0784335999999992,0.878468636469772,0.0784336,0.0792237451477643,0.0791661274605434,0.879142973793104);
  v=m*v; v=clamp(log2(max(v,1e-10)),-12.47393,4.026069); v=(v+12.47393)/16.5; vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+0.4298*x2+0.1191*v-0.00232;
  float l=dot(v,vec3(0.2126,0.7152,0.0722)); v=pow(max(v,0.),vec3(1.26)); v=l+1.3*(v-l);
  const mat3 mi=mat3(1.19687900512017,-0.0528968517574562,-0.0529716355144438,-0.0980208811401368,1.15190312990417,-0.0980434501171241,-0.0990297440797205,-0.0989611768448433,1.15107367264116);
  return clamp(mi*v,0.,1.); }
void main(){
  vec3 c=texture2D(tScene,vUv).rgb;
#ifdef DOF
  if(uAper>0.){ float z0=lz(texture2D(tDepth,vUv).x), c0=coc(z0), R=uRes.x*0.013, rot=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))*6.2832; vec3 acc=c; float wS=1.;
    for(int i=0;i<DOF;i++){ float fi=float(i)+0.5, r=sqrt(fi/float(DOF)), a=fi*2.39996+rot; vec2 uvt=vUv+vec2(cos(a),sin(a))*r*R/uRes;
      float zt=lz(texture2D(tDepth,uvt).x), ct=coc(zt), w=smoothstep(r-0.25,r,(zt>z0+0.05)?min(ct,c0):ct);
      acc+=texture2D(tScene,uvt).rgb*w; wS+=w; }
    c=acc/wS; }
#endif
  vec4 v=texture2D(tVol,vUv);
  c=c*v.a+v.rgb; c+=texture2D(tBloom,vUv).rgb*uBloom; c*=uExp;
  vec2 q=vUv-0.5; float vg=1.-uVig*smoothstep(0.25,0.95,length(q*vec2(1.,uRes.y/uRes.x>1.?1.15:0.9))*1.25); c*=vg;
  c=agx(c);
  float l=dot(c,vec3(0.2126,0.7152,0.0722)); c=mix(c,c*uTint,(1.-l)*(1.-l)); c=mix(c,c*vec3(1.04,1.0,0.94),l*l*0.6);
  float gr=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*vec2(61.,37.),vec2(12.9898,78.233)))*43758.5453)-0.5; c+=gr*uGrain*(0.35+0.65*(1.-l));
  gl_FragColor=vec4(c*uFade,1.);
}`;

export class FX {
  constructor(renderer, scene, camera) {
    this.r = renderer; this.scene = scene; this.cam = camera; this.q = { vol: 24, dof: 16, refl: 0.5, msaa: 4 };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mcam = new THREE.PerspectiveCamera(); this.reflMat = new THREE.Matrix4(); this.hide = []; this.floor = null; this.shadowDirty = true; this.sun = null;
    this.uni = { tScene: { value: null }, tDepth: { value: null }, tVol: { value: null }, tBloom: { value: null }, tSrc: { value: null }, tAdd: { value: null }, uTx: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2() }, uVolTx: { value: new THREE.Vector2() },
      uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() }, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uOpen: U.uOpen, uTime: U.uTime,
      uFogCol: { value: new THREE.Color(0.02, 0.03, 0.05) }, uVolK: { value: 0.15 }, uOth: { value: 0.07 }, uFog: { value: 0.012 }, uThr: { value: 1.1 }, uExp: { value: 1 }, uBloom: { value: 0.5 }, uFocus: { value: 12 }, uAper: { value: 0 }, uNear: { value: 0.1 }, uFar: { value: 80 }, uFade: { value: 1 }, uGrain: { value: 0.05 }, uVig: { value: 0.55 }, uTint: { value: new THREE.Color(0.9, 1.0, 1.1) } };
    this.floorU = { tRefl: { value: null }, uReflMat: { value: this.reflMat }, uReflK: { value: 1 }, uWater: { value: 0 }, uTime: U.uTime };
    this.mats = {}; this.build();
    this.cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }); this.cubeCam = new THREE.CubeCamera(0.2, 60, this.cube); this.cubeCam.position.set(0.6, 4.5, -1); this.pmrem = new THREE.PMREMGenerator(renderer); this.envRT = null;
  }
  build() {
    const u = this.uni; this.mats.vol = mkPass(VOL_FS, u, { STEPS: this.q.vol }); this.mats.pre = mkPass(PRE_FS, u); this.mats.blur = mkPass(BLUR_FS, u); this.mats.down = mkPass(DOWN_FS, u); this.mats.up = mkPass(UP_FS, u);
    this.mats.out = mkPass(OUT_FS, u, this.q.dof ? { DOF: this.q.dof } : {});
  }
  setQuality(q) { Object.assign(this.q, q); this.build(); if (this.w) this.setSize(this.w, this.h, this.pr); }
  setSize(w, h, pr) {
    this.w = w; this.h = h; this.pr = pr; const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)), HF = THREE.HalfFloatType;
    for (const k of ['rtScene', 'rtVol', 'rtVol2', 'rtRefl']) if (this[k]) { this[k].dispose(); } (this.bl || []).forEach(t => t.dispose());
    this.rtScene = new THREE.WebGLRenderTarget(W, H, { type: HF, samples: this.q.msaa, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.rtVol = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: HF, depthBuffer: false }); this.rtVol2 = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: HF, depthBuffer: false });
    const rs = this.q.refl || 0.25; this.rtRefl = new THREE.WebGLRenderTarget(Math.round(W * rs), Math.round(H * rs), { type: HF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.bl = []; let bw = W >> 1, bh = H >> 1; for (let i = 0; i < 6 && bw > 8 && bh > 8; i++) { this.bl.push(new THREE.WebGLRenderTarget(bw, bh, { type: HF, depthBuffer: false })); bw >>= 1; bh >>= 1; }
    this.bu = this.bl.slice(0, -1).map(t => new THREE.WebGLRenderTarget(t.width, t.height, { type: HF, depthBuffer: false }));
    this.uni.uRes.value.set(W, H); this.uni.uVolTx.value.set(2 / W, 2 / H); this.floorU.tRefl.value = this.rtRefl.texture;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.quad, this.ocam); }
  patchFloor(mat) {
    const fu = this.floorU; mat.envMapIntensity = 0;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, fu);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uReflMat; varying vec4 vReflUv; varying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp4=modelMatrix*vec4(transformed,1.); vWp=wp4.xyz; vReflUv=uReflMat*wp4;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRefl; uniform float uReflK,uWater,uTime; varying vec4 vReflUv; varying vec3 vWp;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.06,uWater*0.9);')
        .replace('#include <opaque_fragment>', `{
          vec2 dn=(texture2D(normalMap,vNormalMapUv).xy*2.-1.)*0.018*(1.-uWater*0.7);
          float t=uTime; dn+=uWater*0.006*vec2(sin(vWp.x*2.1+t*0.6)+sin(vWp.z*3.3-t*0.45)+sin((vWp.x+vWp.z)*5.1+t*0.9)*0.5, sin(vWp.z*2.7+t*0.5)+sin(vWp.x*1.7+t*0.38)+sin((vWp.x-vWp.z)*4.3-t*0.8)*0.5);
          float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),5.); float F=mix(0.09+uWater*0.03,1.,fr);
          vec3 rc=textureLod(tRefl,vReflUv.xy/vReflUv.w+dn,roughnessFactor*7.).rgb;
          float k=(1.-roughnessFactor); outgoingLight=outgoingLight*(1.-F*k*0.5)+rc*F*k*k*uReflK; }
        #include <opaque_fragment>`);
    };
    mat.needsUpdate = true;
  }
  captureEnv() {
    for (const o of this.hide) o.visible = false; const pf = this.floorU.uReflK.value; this.floorU.uReflK.value = 0;
    this.cubeCam.update(this.r, this.scene); const rt = this.pmrem.fromCubemap(this.cube.texture); if (this.envRT) this.envRT.dispose(); this.envRT = rt; this.scene.environment = rt.texture;
    for (const o of this.hide) o.visible = true; this.floorU.uReflK.value = pf;
  }
  render() {
    const r = this.r, cam = this.cam, u = this.uni; cam.updateMatrixWorld();
    if (this.sun && this.shadowDirty) { this.sun.shadow.needsUpdate = true; this.shadowDirty = false; }
    if (this.q.refl && this.floor) {
      const m = this.mcam, e = cam.matrixWorld.elements; m.fov = cam.fov; m.aspect = cam.aspect; m.near = cam.near; m.far = cam.far; m.updateProjectionMatrix();
      m.position.set(e[12], -e[13], e[14]); m.up.set(e[4], -e[5], e[6]); m.lookAt(e[12] - e[8], -(e[13] - e[9]), e[14] - e[10]); m.updateMatrixWorld();
      this.reflMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
      this.floor.visible = false; for (const o of this.hide) o.visible = false;
      r.setRenderTarget(this.rtRefl); r.render(this.scene, m);
      this.floor.visible = true; for (const o of this.hide) o.visible = true;
    }
    r.setRenderTarget(this.rtScene); r.render(this.scene, cam);
    u.tScene.value = this.rtScene.texture; u.tDepth.value = this.rtScene.depthTexture; u.uInvProj.value.copy(cam.projectionMatrixInverse); u.uCamWorld.value.copy(cam.matrixWorld); u.uCamPos.value.setFromMatrixPosition(cam.matrixWorld); u.uNear.value = cam.near; u.uFar.value = cam.far;
    this.pass(this.mats.vol, this.rtVol); u.tSrc.value = this.rtVol.texture; u.uTx.value.set(2 / this.rtVol.width * 0.5, 0); this.pass(this.mats.blur, this.rtVol2); u.tSrc.value = this.rtVol2.texture; u.uTx.value.set(0, 2 / this.rtVol.height * 0.5); this.pass(this.mats.blur, this.rtVol); u.tVol.value = this.rtVol.texture;
    this.pass(this.mats.pre, this.bl[0]);
    for (let i = 1; i < this.bl.length; i++) { u.tSrc.value = this.bl[i - 1].texture; u.uTx.value.set(0.5 / this.bl[i].width, 0.5 / this.bl[i].height); this.pass(this.mats.down, this.bl[i]); }
    let src = this.bl[this.bl.length - 1];
    for (let i = this.bu.length - 1; i >= 0; i--) { u.tSrc.value = src.texture; u.tAdd.value = this.bl[i].texture; u.uTx.value.set(0.5 / src.width, 0.5 / src.height); this.pass(this.mats.up, this.bu[i]); src = this.bu[i]; }
    u.tBloom.value = src.texture;
    this.pass(this.mats.out, null);
  }
}
