// the picture: a stone with no top hanging over still water, its edge toward you; light from before dawn comes through the gap underneath.
// one full-screen pass, everything analytic (ray against four planes, one water plane), no marching.
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform vec2 uRes,uShake,uSun;uniform float uT,uHz,uFov,uGap,uBurst,uLand,uDawn,uSeed,uGlow,uOpen,uHaze;uniform vec3 uC,uK;
const float EY=.10,D=3.,ZB=20.;uniform vec2 CS;
vec3 sd;float px,refl=0.;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
float slab(vec3 ro,vec3 rd,out int id){
  float t0=-1e9,t1=1e9,dn,t,o;id=0;
  vec3 n=vec3(CS.x,0.,-CS.y);dn=dot(n,rd);o=-CS.y*D-dot(n,ro);if(abs(dn)<1e-6){if(o<0.)return -1.;}else{t=o/dn;if(dn<0.){if(t>t0){t0=t;id=1;}}else t1=min(t1,t);}
  n=vec3(-CS.x,0.,-CS.y);dn=dot(n,rd);o=-CS.y*D-dot(n,ro);if(abs(dn)<1e-6){if(o<0.)return -1.;}else{t=o/dn;if(dn<0.){if(t>t0){t0=t;id=2;}}else t1=min(t1,t);}
  dn=rd.z;o=ZB-ro.z;if(abs(dn)<1e-6){if(o<0.)return -1.;}else{t=o/dn;if(dn<0.){if(t>t0){t0=t;id=3;}}else t1=min(t1,t);}
  dn=-rd.y;o=-uGap+ro.y;if(abs(dn)<1e-6){if(o<0.)return -1.;}else{t=o/dn;if(dn<0.){if(t>t0){t0=t;id=4;}}else t1=min(t1,t);}
  if(t0>t1||t0<0.)return -1.;return t0;
}
vec3 sky(vec3 rd){
  float el=rd.y/length(rd.xz),az=rd.x/max(rd.z,1e-3);
  float d=length(vec2(az-uSun.x,(el-uSun.y)*1.5));
  vec3 c=uK*(.008+.03*exp(-max(el,0.)*2.5));
  float nr=exp(-abs(az-uSun.x)*3.2);c+=uC*mix(vec3(1.,.62,.36),vec3(1.),nr)*uGlow*(1.2*exp(-max(el,0.)*55.)*(.2+.8*nr));
  c+=uC*uGlow*(26.*exp(-d*d*1900.)+3.*exp(-d*22.))+uC*vec3(1.,.55,.28)*uGlow*.26*exp(-d*4.5);
  return c;
}
vec3 haze(vec3 col,vec3 ro,vec3 rd,float t){
  float hm=max(ro.y+rd.y*t*.5,0.);
  float a=1.-exp(-t*uHaze*exp(-hm*1.9));
  float c=max(dot(rd,sd),0.);
  float c2=pow(c,60.);vec3 g=uC*mix(vec3(1.,.6,.34),vec3(1.),c2)*uGlow*(.012+.95*c2+.08*pow(c,9.))+uK*.012;
  g*=.22+.78*exp(-abs(rd.y)*46.);return mix(col,g,a);
}
vec3 shade(vec3 ro,vec3 rd,float t,int id){
  vec3 p=ro+rd*t,c=vec3(0.);
  if(id==4){                                             // the underside: hewn blocks the size of hills, the low light grazing along them
    vec2 q=p.xz;float foot=t*px/max(abs(rd.y),.02);
    vec2 g=vec2(dot(vec2(CS.x,-CS.y),q),dot(vec2(-CS.x,-CS.y),q))/.7;vec2 cell=floor(g),f=abs(fract(g)-.5);
    float jd=(.5-max(f.x,f.y))*.7,joint=(1.-smoothstep(0.,.01+foot,jd))*clamp(.05/foot,0.,1.);
    float tone=.62+.5*h2(cell+uSeed);
    float fa=clamp(.012/foot,0.,1.);
    float h=fbm(q*1.6+uSeed),hb=fbm((q+vec2(0.,.09))*1.6+uSeed),fine=mix(.5,vn(q*22.),fa);
    float lit=smoothstep(-.03,.06,hb-h)*fa;
    vec3 nb=normalize(vec3((h-.5)*.06*fa,-1.,(h-hb)*1.2*fa+(tone-.8)*.012));
    float sp=pow(max(dot(reflect(rd,nb),sd),0.),26.);
    c=uC*vec3(1.,.74,.5)*uGlow*(.011*tone*tone*(.8+.2*lit)*(.7+.6*fine)*smoothstep(2.,15.,p.z)+sp*.22*(.45+.55*tone))+uK*.003*tone;
    c*=1.-.7*joint;
    float ed=min(-dot(vec2(CS.x,-CS.y),q)-CS.y*D,-dot(vec2(-CS.x,-CS.y),q)-CS.y*D);c*=.35+.65*smoothstep(0.,.5,ed);
  }else if(id==1||id==2){                                // the two faces: courses, rain streaks, almost no light — only what leaks up round the bottom edge
    float a=id==1?dot(p.xz,vec2(CS.y,CS.x)):dot(p.xz,vec2(-CS.y,CS.x))+31.7;float y=p.y-uGap,foot=t*px;
    float streak=vn(vec2(a*13.,y*.5+uSeed))*vn(vec2(a*4.+3.,y*.3))+.35*vn(vec2(a*60.,y*2.))*vn(vec2(a*2.,y*1.3));
    float big=fbm(vec2(a*1.3,y*1.1)+uSeed*.3),fine=vn(vec2(a*60.,y*60.));
    float yc=y/.62,row=floor(yc),dj=min(fract(yc),1.-fract(yc))*.62;
    float ac=a/1.9+.5*mod(row,2.)+h2(vec2(row,7.))*.3,da=min(fract(ac),1.-fract(ac))*1.9;
    float line=(1.-smoothstep(.003,.006+foot*1.5,min(dj,da)))*clamp(.012/foot,0.,1.);
    float tone=.7+.5*h2(vec2(floor(ac),row)+uSeed);
    c=uK*(.0025+.010*big*tone+.007*streak+.003*fine)*(id==1?1.3:.75);
    c*=1.-.45*line;
    c+=uC*vec3(1.,.7,.45)*uGlow*(.012*exp(-y*3.2)*(.3+big+streak)+.05*exp(-y*60.));
  }
  return c;
}
vec3 above(vec3 ro,vec3 rd){int id;float t=slab(ro,rd,id);vec3 c;if(t>0.)c=shade(ro,rd,t,id);else{c=sky(rd);t=40.;}return haze(c,ro,rd,t);}
float ledge(float x){return -(.125+.11*smoothstep(0.,.45,abs(x+.04)))+(fbm(vec2(x*7.+uSeed,1.))-.5)*.06+(vn(vec2(x*70.,2.))-.5)*.006;}
void main(){
  vec2 fc=gl_FragCoord.xy+uShake;px=2.*uFov/uRes.y;
  vec2 u=(fc-vec2(.5*uRes.x,uHz*uRes.y))*px;
  sd=normalize(vec3(uSun.x,uSun.y,1.));
  vec3 ro=vec3(0.,EY,0.),rd=normalize(vec3(u,1.));
  int id;float ts=slab(ro,rd,id),tw=rd.y<-1e-4?-ro.y/rd.y:1e9,tm;vec3 col;
  if(ts>0.&&ts<tw){col=shade(ro,rd,ts,id);tm=ts;}
  else if(tw<1e8){
    vec3 p=ro+rd*tw;float foot=tw*px/max(-rd.y,.004),amp=clamp(1.-foot*42.,0.,1.),tt=uT*.22;
    vec2 w=p.xz*vec2(14.,3.2);float r1=vn(w+vec2(tt,tt*.6)),r2=vn(w*2.3-vec2(tt*.7,tt));
    vec3 rr=vec3(rd.x+(r2-.5)*.004*amp,-rd.y*(1.+(r1+r2-1.)*.16*amp)+.0004,rd.z);
    float fr=mix(.22,.96,pow(1.-clamp(-rd.y,0.,1.),7.));
    refl=1.;col=above(p,normalize(rr))*fr+uK*.003;refl=0.;tm=tw;
  }else{col=sky(rd);tm=40.;}
  col=haze(col,ro,rd,tm);
  float dust=0.;                                          // sand letting go of the underside, lit from behind
  for(int i=0;i<12;i++){
    float fi=float(i),s=.12+h2(vec2(fi,uSeed))*2.6,side=mod(fi,2.)<1.?1.:-1.;
    vec2 ps=vec2(0.,D)+s*vec2(side*CS.y,CS.x)+vec2(0.,.03+h2(vec2(fi,3.))*.6);ps.x+=sin(uT*.3+fi)*.004;
    vec2 dx=rd.xz;float t2=dot(ps-ro.xz,dx)/dot(dx,dx);if(t2<0.||t2>tm)continue;
    float dist=length(ro.xz+dx*t2-ps),y=ro.y+rd.y*t2,fall=uGap-y;if(fall<0.||y<0.)continue;
    float wd=.003+px*t2*.9,on=.3+.7*smoothstep(.3,.7,vn(vec2(fi*3.1,uT*.045+uSeed)));
    float grain=.5+.5*vn(vec2(fi*9.,y*24.+uT*2.4));
    dust+=(1.-smoothstep(0.,wd,dist))*grain*grain*exp(-fall*(3.2-1.6*min(uBurst,1.)))*(on+uBurst*2.2)*min(1.,fall*40.);
  }
  col+=uC*uGlow*dust*.13;
  float zb=D/max(1.-abs(u.x)*CS.x/CS.y,.04),yb=-EY/zb;      // where the faces meet the water
  if(uLand>0.)col+=uC*uLand*(2.6*exp(-abs(u.y-yb)/(px*1.1))+.9*max(uLand-.3,0.)*exp(-abs(u.y-yb)/.02));
  if(uDawn>0.){
    float e=abs(u.y-yb);
    vec3 dw=mix(uC*vec3(1.5,1.3,1.1),uK*vec3(.13,.25,.3)+uC*.02,1.-exp(-e*(u.y>yb?3.2:5.5)));
    dw+=uC*2.5*exp(-length(vec2(u.x-uSun.x,u.y-yb-uDawn*.04))*9.);
    if(u.y<yb)dw*=.55;
    col=mix(col,dw,smoothstep(0.,1.,uDawn*2.3-e*1.7));
  }
  float lo=uRes.x>uRes.y?.3:0.,le=ledge(u.x+lo);                                     // the near rock and the one standing on it
  if(u.y<le+px){float m=smoothstep(le+px,le-px,u.y);
    vec3 rc=uK*(.0025+.005*fbm(u*vec2(26.,60.)+3.))+uC*(uGlow+uDawn*2.)*.03*exp(-(le-u.y)*420.);col=mix(col,rc,m);}
  float fy=ledge(.012)-.0015;vec2 f=vec2(u.x-.012+lo,u.y-fy);
  float body=max(abs(f.x)-mix(.0054,.0036,clamp(f.y/.029,0.,1.)),max(-f.y,f.y-.029));
  float fig=min(body,length(f-vec2(0.,.0326))-.0033);
  col=mix(col,vec3(.0015),1.-smoothstep(-px*.4,px*.8,fig));
  col+=uC*pow(uDawn,7.)*3.;
  vec2 v=fc/uRes-.5;col*=1.-.5*dot(v,v);
  col*=uOpen;
  col=1.-exp(-col*1.7);col=pow(col,vec3(.4545));
  col+=(h2(fc+fract(uT)*61.)-.5)*.012;
  gl_FragColor=vec4(col,1.);
}`;

export function createGL(canvas, opt = {}) {
  const coarse = matchMedia('(pointer:coarse)').matches;
  let gl = null, prog = null, U = {};
  const LADDER = [2, 1.6, 1.3, 1, .8];
  const S = { frames: 0, lost: false, last: 0, t0: 0, shake: 0, shakeT: 0, burst: 0, flash: 0, landed: false, landing: 0, dawnT: 0, dawnDur: 0, dawn: 0, holdDawn: 0, step: 0, slowN: 0, acc: 0, accN: 0, drops: 0 };
  const P = { cur: { gap: 1.25, sunX: 0, glow: 1, C: [1, .86, .66], K: [.55, .68, .85] }, tgt: { gap: 1.25, sunX: 0, glow: 1, C: [1, .86, .66], K: [.55, .68, .85] } };
  const G = { on: false, from: 1.25, to: 1.25, t0: 0, dur: 1, hard: false, str: 1 };
  const api = { S, P, G, onImpact: null };
  function init() {
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
    if (!gl) return false;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return false; }
    gl.useProgram(prog); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const k of ['uRes', 'uShake', 'uSun', 'uT', 'uHz', 'uFov', 'uGap', 'uBurst', 'uLand', 'uDawn', 'uSeed', 'uGlow', 'uOpen', 'uHaze', 'uC', 'uK', 'CS']) U[k] = gl.getUniformLocation(prog, k);
    return true;
  }
  let good = false; try { good = init(); } catch (e) { good = false; }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); S.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { try { good = init(); S.lost = !good; cw = 0; } catch (e) { } });
  let cw = 0, ch = 0;
  const pr = () => opt.q ? opt.q : Math.min(devicePixelRatio || 1, LADDER[S.step]);
  function size() { const w = Math.round(canvas.clientWidth * pr()), h = Math.round(canvas.clientHeight * pr()); if (w !== cw || h !== ch) { canvas.width = cw = w; canvas.height = ch = h; gl.viewport(0, 0, w, h); } }
  api.ok = () => good;
  api.set = o => {
    const T = P.tgt;
    if (o.sunX !== undefined) T.sunX = o.sunX; if (o.glow !== undefined) T.glow = o.glow; if (o.C) T.C = o.C.slice(); if (o.K) T.K = o.K.slice(); if (o.seed !== undefined) S.seed = o.seed;
    if (o.gap !== undefined && o.gap !== T.gap && !S.landing) {
      const down = o.gap < T.gap, hard = down && !o.soft; T.gap = o.gap;
      G.on = true; G.from = P.cur.gap; G.to = o.gap; G.t0 = performance.now(); G.hard = hard; G.str = 1; G.dur = hard ? 750 + (G.from - G.to) * 3200 : down ? 5200 : 1600;
    }
  };
  api.snap = () => { const c = P.cur, t = P.tgt; c.gap = t.gap; c.sunX = t.sunX; c.glow = t.glow; c.C = t.C.slice(); c.K = t.K.slice(); G.on = false; };
  api.land = ms => { S.landing = ms; P.tgt.gap = 0; G.on = true; G.from = P.cur.gap; G.to = 0; G.t0 = performance.now(); G.hard = true; G.str = 2.4; G.dur = ms; };
  api.dawn = ms => { S.dawnT = performance.now(); S.dawnDur = ms; };
  api.hold = v => { S.holdDawn = v; };
  function impact(now) { S.shake = 7 * G.str; S.shakeT = now; S.burst = Math.min(2.2, S.burst + G.str); S.drops++; if (G.to <= 0) { S.landed = true; S.flash = 1.6; } if (api.onImpact) api.onImpact(G.str, G.to <= 0); }
  api.frame = now => {
    if (!good || S.lost) return;
    if (!S.t0) S.t0 = now; const dt = S.last ? Math.min(.25, (now - S.last) / 1000) : .016; S.last = now; S.frames++;
    if (!opt.q && coarse && S.frames > 30) { S.acc += dt; if (++S.accN >= 45) { const avg = S.acc / S.accN; S.acc = S.accN = 0; if (avg > .0245 && avg < .031) { /* 30 fps lock (low power): stay */ } else if (avg > .021 && S.step < LADDER.length - 1) S.step++; } }
    size();
    const c = P.cur, t = P.tgt, k = 1 - Math.exp(-dt * 1.5);
    c.sunX += (t.sunX - c.sunX) * k; c.glow += (t.glow - c.glow) * k; for (let i = 0; i < 3; i++) { c.C[i] += (t.C[i] - c.C[i]) * k; c.K[i] += (t.K[i] - c.K[i]) * k; }
    if (G.on) { const x = (now - G.t0) / G.dur;
      if (x >= 1) { c.gap = G.to; G.on = false; if (G.hard) impact(now); }
      else c.gap = G.from + (G.to - G.from) * (G.hard ? Math.pow(x, 2.3) : x * x * (3 - 2 * x)); }
    S.burst *= Math.exp(-dt / 2.2); if (S.landed) S.flash += (.3 - S.flash) * (1 - Math.exp(-dt * 1.3));
    if (S.dawnDur) { S.dawn = Math.min(1, (now - S.dawnT) / S.dawnDur); if (S.holdDawn) S.dawn = Math.min(S.dawn, S.holdDawn); }
    const sa = S.shake * Math.exp(-(now - S.shakeT) / 240), land = canvas.clientWidth > canvas.clientHeight, p = cw / canvas.clientWidth;
    gl.uniform2f(U.uRes, cw, ch); gl.uniform2f(U.uShake, sa * Math.sin((now - S.shakeT) * .041) * .35 * p, sa * Math.cos((now - S.shakeT) * .057) * p);
    gl.uniform2f(U.uSun, c.sunX * (land ? 2 : 1), .004 + c.gap * .012); gl.uniform1f(U.uT, (now - S.t0) / 1000 % 3600); gl.uniform1f(U.uHz, land ? .3 : .33); gl.uniform1f(U.uFov, land ? .36 : .554);
    gl.uniform2f(U.CS, land ? .669 : .819, land ? .743 : .574); gl.uniform1f(U.uGap, c.gap); gl.uniform1f(U.uBurst, S.burst); gl.uniform1f(U.uLand, S.landed ? S.flash * (1 - S.dawn) : 0); gl.uniform1f(U.uDawn, S.dawn); gl.uniform1f(U.uSeed, S.seed || 1);
    gl.uniform1f(U.uGlow, c.glow); gl.uniform1f(U.uOpen, opt.q ? 1 : Math.min(1, (now - S.t0) / 900)); gl.uniform1f(U.uHaze, .05 + S.burst * .012);
    gl.uniform3f(U.uC, c.C[0], c.C[1], c.C[2]); gl.uniform3f(U.uK, c.K[0], c.K[1], c.K[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return api;
}
