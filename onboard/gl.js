// the unformed: one full-screen fragment shader. fog that folds over itself, a light behind it, dust.
// as the answers come in it gathers round a point, draws a first line, grows ground, takes a colour, and at the end closes into that line.
const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `
precision highp float;
uniform vec2 uR,uL;uniform float uT,uHy,uCond,uSeam,uTilt,uRidge,uSettle,uLight,uCollapse,uPulse,uSpin,uFlow,uSea,uExp,uSeed;
uniform vec4 uSh;uniform vec3 uA,uB,uC;
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float ridge(float x,float sd){
  float f=uSh.x,h=n1(x*f+sd)*.6+n1(x*f*2.3+sd*1.7)*.28+n1(x*f*5.1+sd*.3)*.12;
  h+=uSh.z*(n1(x*46.+sd)*.085+n1(x*93.+sd*2.)*.04);
  float c=floor(x*f*8.+sd),b=h1(c*1.31+sd)*step(.3,h1(c+sd*2.))*.8+.12;
  return mix(h,b*(.55+.45*n1(x*f*.7+sd)),uSh.w);
}
void main(){
  vec2 frag=gl_FragCoord.xy;float m=min(uR.x,uR.y);vec2 p=(frag-.5*uR)/m;float t=uT;
  float k=uCollapse,k1=smoothstep(0.,.7,k),k2=smoothstep(.66,1.,k);
  vec2 s=p-vec2(0.,uHy);float ct=cos(uTilt),sn=sin(uTilt);s=vec2(ct*s.x+sn*s.y,-sn*s.x+ct*s.y);
  float sq=1./max(1.-k1*.99,.01);
  vec2 w=vec2(s.x,s.y*sq);
  vec2 pc=vec2(p.x,uHy+(p.y-uHy)*mix(1.,sq,.5));
  vec2 L=uL-vec2(0.,uHy);vec2 d=w-L;float dl=length(d);
  // fog
  vec2 fp=pc*1.45,c0=uL*1.45,e=fp-c0;float sw=(uCond*1.1+uSpin)*exp(-length(pc-uL)*1.7);
  float cs=cos(sw),ss=sin(sw);fp=c0+vec2(cs*e.x-ss*e.y,ss*e.x+cs*e.y);
  vec2 fl=vec2(cos(uFlow),sin(uFlow))*t*.021;
  vec2 q=vec2(fbm(fp+fl),fbm(fp+vec2(5.2,1.3)-fl.yx));
  vec2 r=vec2(fbm(fp+2.8*q+vec2(1.7,9.2)+t*.013),fbm(fp+2.8*q+vec2(8.3,2.8)-t*.011));
  float f=fbm(fp+2.4*r+fl*.5);
  float dens=smoothstep(.2,.78,f),fil=smoothstep(.42,.68,r.x)*dens;
  float g=exp(-dl*dl*mix(1.1,4.2,uCond));
  dens*=mix(1.,.2+1.5*g,uCond*.85);
  vec3 col=mix(uA*.3,uA*1.5+uB*.22,dens);
  col=mix(col,uB*1.05,fil*.75*(.35+.65*mix(1.,g,uCond)));
  float edge=smoothstep(.0,.5,abs(q.x-r.y))*dens;
  float occ=smoothstep(.36,.6,r.y)*(1.-uCond*.5);
  col*=1.-.62*occ;
  col+=uC*uLight*(exp(-dl*mix(2.1,3.2,uCond))*(.24+1.3*dens*dens+.8*fil)*(1.-.5*occ)+exp(-dl*4.)*edge*.5+exp(-dl*dl*mix(20.,34.,uCond))*.6*(1.-.96*occ));
  // the place: sky, ground, three ridges
  vec3 sky=mix(uB*.6,uA*.75,smoothstep(0.,.95,w.y))+uC*uLight*(exp(-dl*2.7)*.5+exp(-dl*dl*650.)*.85)+uB*dens*.28;
  float refl=exp(-abs(d.x)*(5.+18.*abs(w.y)))*(.35+.65*vn(vec2(w.x*26.,w.y*190.-t*.5)))*exp(w.y*2.2);
  float gz=1./(max(-w.y,0.)+.07),gt=fbm(vec2(w.x*gz*.9+uSeed,gz*1.1));
  vec3 gnd=uA*(.22+.5*gt)+uB*(dens*.2*exp(w.y*1.6)+gt*gt*.16*exp(w.y*2.4))+uC*uLight*(exp(-abs(d.x)*(2.2+3.*abs(w.y)))*exp(w.y*4.5)*.2*(.4+gt)+uSea*refl*.5);
  vec3 wd=mix(gnd,sky,smoothstep(-.004,.004,w.y));
  float rm=0.,aa=1.6/m*sq;
  for(int i=0;i<3;i++){float fi=float(i),gr=smoothstep(fi*.22,fi*.22+.5,uRidge);
    float top=gr*(uSh.y*(1.-fi*.3)*ridge(w.x*(1.+fi*.35)+fi*3.1,uSeed+fi*11.)+.012-fi*.05);
    float mk=smoothstep(top+aa,top-aa,w.y)*gr;
    vec3 rc=mix(uA*.42,uB*.62,.56-fi*.25)+uC*uLight*exp(-dl*3.)*.26*(1.-fi*.42)+uB*dens*.13*(1.-fi*.3);
    rc=mix(rc,gnd,(1.-uSea*0.)*smoothstep(0.,-.5,w.y)*.6);
    wd=mix(wd,rc,mk);rm=max(rm,mk);}
  wd=mix(wd,uB*.55+uC*uLight*.08,dens*.4*exp(-abs(w.y)*6.)*(1.-k1));
  col=mix(col,wd,max(uSettle,rm*uRidge*.85));
  // the first line
  float lq=w.x/(.03+uSeam*.85),lx=exp(-lq*lq),py=s.y*m;
  col+=uC*uSeam*lx*(exp(-py*py*.64)*.8+exp(-abs(s.y)*34.)*.16)*(1.-k1);
  // dust
  float mo=0.;
  for(int i=0;i<2;i++){float fi=float(i),sc=mix(8.,15.,fi);vec2 gp=pc*sc+vec2(t*.028*(1.+fi),t*.017)+fi*17.;vec2 id=floor(gp),gf=fract(gp)-.5;float rn=h2(id+fi*7.3);
    vec2 o=(vec2(h2(id+1.7),h2(id+9.1))-.5)*.62;float rr=length(gf-o),rad=(1.5-fi*.5)/m*sc;
    mo+=step(.6,rn)*exp(-rr*rr/(rad*rad))*(.5+.5*sin(t*.55+rn*40.))*(1.-fi*.4);}
  col+=uC*mo*(.025+.9*exp(-dl*2.6)*uLight)*.55*(1.-k1);
  // an answer lands
  float rq=(dl-uPulse*1.5)*6.,ring=exp(-rq*rq)*(1.-uPulse)*step(.0005,uPulse);
  col+=(uC*.07+col*.7)*ring;
  // closing into the line
  col*=mix(1.,exp(-abs(s.y)*mix(4.,60.,k1)),k1);
  float xw=mix(1.6,0.,k2);
  col+=uC*k1*smoothstep(xw,xw-.12,abs(s.x)+.0001)*(exp(-py*py*.44)*1.3+exp(-abs(s.y)*mix(30.,90.,k1))*.35);
  col+=uC*k2*(1.-smoothstep(.9,1.,k))*exp(-dot(s,s)*mix(900.,120.,k2))*1.6;
  col*=uExp;
  vec2 vv=(frag/uR-.5)*1.3;col*=1.-.72*dot(vv,vv);
  col=1.-exp(-col*1.35);
  col+=(fract(sin(dot(frag,vec2(12.9898,78.233))+fract(t)*6.2831)*43758.5453)-.5)*.032;
  gl_FragColor=vec4(max(col,0.),1.);
}`;
const SC = ['uCond', 'uSeam', 'uTilt', 'uRidge', 'uSettle', 'uLight', 'uSea', 'uExp'];
export function createGL(canvas, opt = {}) {
  const P = { cur: {}, tgt: {} };
  const def = { uCond: 0, uSeam: 0, uTilt: 0, uRidge: 0, uSettle: 0, uLight: .95, uSea: 0, uExp: 1 };
  for (const k of SC) P.cur[k] = P.tgt[k] = def[k];
  const V = { uL: [[.04, -.16], [.04, -.16]], uA: [[.044, .058, .068], [.044, .058, .068]], uB: [[.27, .3, .31], [.27, .3, .31]], uC: [[1, .9, .76], [1, .9, .76]], uSh: [[2, .14, 0, 0], [2, .14, 0, 0]] };
  const TAU = { uL: 1.9, uA: 2.2, uB: 2.2, uC: 2.2, uSh: .8 };
  const S = { gl: null, prog: null, U: {}, w: 0, h: 0, pr: 1, t0: performance.now(), last: 0, spin: 0, flow: .6, flowT: .6, pulse0: -1e9, collapse0: 0, collapseDur: 0, seed: 3.7, hy: -.1, drift: 1, frames: 0, lost: false, lock: false, ok: false };
  const LAD = [1.5, 1.25, 1, .8, .62]; let li = 0, acc = 0, accN = 0, accT = 0, bad = 0, stepsDown = 0;
  const fixed = opt.q > 0;
  function init() {
    const gl = S.gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
    if (!gl) return false;
    const sh = (ty, src) => { const o = gl.createShader(ty); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    const pr = S.prog = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, hp && hp.precision > 0 ? FS : FS.replace('highp', 'mediump')));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); return false; }
    gl.useProgram(pr); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['uR', 'uL', 'uT', 'uHy', 'uCollapse', 'uPulse', 'uSpin', 'uFlow', 'uSeed', 'uSh', 'uA', 'uB', 'uC', ...SC]) S.U[n] = gl.getUniformLocation(pr, n);
    S.w = 0; return S.ok = true;
  }
  function size() {
    const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 3);
    S.pr = fixed ? opt.q : Math.min(LAD[li], dpr); const w = Math.max(2, Math.round(cw * S.pr)), h = Math.max(2, Math.round(ch * S.pr));
    S.hy = cw > ch ? -.07 : -.1;
    if (w !== S.w || h !== S.h) { canvas.width = S.w = w; canvas.height = S.h = h; if (S.gl) S.gl.viewport(0, 0, w, h); }
  }
  function frame(now) {
    const gl = S.gl; if (!S.ok || S.lost) return;
    let dt = Math.min(.25, (now - S.last) / 1000); if (!S.last) dt = .016; const raw = now - S.last; S.last = now;
    size();
    for (const k of SC) P.cur[k] += (P.tgt[k] - P.cur[k]) * (1 - Math.exp(-dt / 1.5));
    for (const k in V) { const c = V[k][0], g = V[k][1], a = 1 - Math.exp(-dt / TAU[k]); for (let i = 0; i < c.length; i++) c[i] += (g[i] - c[i]) * a; }
    S.spin *= Math.exp(-dt / 1.3); let df = S.flowT - S.flow; S.flow += df * (1 - Math.exp(-dt / 2.5));
    const t = (now - S.t0) / 1000, U = S.U;
    S.drift += ((P.tgt.uCond > 0 ? 0 : 1) - S.drift) * (1 - Math.exp(-dt / 1.5));
    const lx = V.uL[0][0] + S.drift * Math.sin(t * .09 + 1) * .12, ly = V.uL[0][1] + S.drift * Math.cos(t * .07) * .08;
    gl.uniform2f(U.uR, S.w, S.h); gl.uniform2f(U.uL, lx, ly); gl.uniform1f(U.uT, t + 40); gl.uniform1f(U.uHy, S.hy);
    for (const k of SC) gl.uniform1f(U[k], P.cur[k]);
    gl.uniform4fv(U.uSh, V.uSh[0]); gl.uniform3fv(U.uA, V.uA[0]); gl.uniform3fv(U.uB, V.uB[0]); gl.uniform3fv(U.uC, V.uC[0]);
    gl.uniform1f(U.uSpin, S.spin); gl.uniform1f(U.uFlow, S.flow); gl.uniform1f(U.uSeed, S.seed);
    gl.uniform1f(U.uPulse, Math.min(1, Math.max(0, (now - S.pulse0) / 2400)));
    const c = S.hold ? S.hold : S.collapseDur ? Math.min(1, (now - S.collapse0) / S.collapseDur) : 0; gl.uniform1f(U.uCollapse, c * c * (3 - 2 * c));
    gl.drawArrays(gl.TRIANGLES, 0, 3); S.frames++;
    // the ladder: only ever down; a phone held at a steady 30 (low power) stops one step down
    if (!fixed && S.frames > 20 && raw < 1000) { acc += raw; accN++; accT += raw; bad = raw > 90 ? bad + 1 : 0;
      if (bad >= 4 && !S.lock) { li = Math.min(LAD.length - 1, li + 2); bad = 0; acc = accN = accT = 0; stepsDown += 2; }
      else if (accT > 1500) { const avg = acc / accN; if (avg > 22 && !S.lock && li < LAD.length - 1) { if (avg > 31 && avg < 36 && stepsDown >= 1) S.lock = true; else { li++; stepsDown++; } } acc = accN = accT = 0; } }
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); S.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { S.lost = false; init(); });
  init(); size();
  return {
    ok: () => S.ok, frame, S, P, V,
    set(o) { for (const k in o) { if (k in V) V[k][1] = o[k].slice(); else if (k === 'seed') S.seed = o[k]; else if (k === 'flow') S.flowT = o[k]; else P.tgt[k] = o[k]; } },
    spin(x) { S.spin = Math.max(-1.2, Math.min(1.2, S.spin + x)); },
    pulse() { S.pulse0 = performance.now(); },
    collapse(ms) { S.collapse0 = performance.now(); S.collapseDur = ms; S.hold = 0; },
    hold(x) { S.hold = x; },
    snap() { for (const k of SC) P.cur[k] = P.tgt[k]; for (const k in V) V[k][0] = V[k][1].slice(); S.drift = P.tgt.uCond > 0 ? 0 : 1; },
  };
}
