// the unformed, in depth: a fog volume ray-marched in 3D at low resolution (jittered, accumulated over time, upsampled),
// a light hidden behind it that scatters through, a camera that drifts inside. as the answers come in the volume gathers
// round a point, a first line of light appears in space, ground and ridges condense out of the fog, the fog sinks, the sky
// takes a colour; at the end it all closes into the line, the line into a point, and the camera goes through it.
// plain WebGL1, two passes, one 256x256 noise texture made here in code.
const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const F = '1.3';
// ---------- pass 1: the volume (low resolution)
const FSV = `
precision highp float;
uniform sampler2D uN,uH;
uniform vec2 uR;uniform float uT,uHy,uCond,uSeam,uRidge,uSettle,uLight,uK1,uK2,uPulse,uSpin,uSea,uExp,uSeed,uSteps,uBlend,uFr,uDL,uLh,uSeamI;
uniform vec4 uSh;uniform vec3 uA,uB,uC,uCam,uLp,uG,uFl,uCl,uLd;
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 uv=i.xy+vec2(37.,17.)*i.z+f.xy;vec2 rg=texture2D(uN,(uv+.5)/256.).yx;return mix(rg.x,rg.y,f.z);}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture2D(uN,(i+f+.5)/256.).x;}
float shape(vec3 p){
  vec3 e=p-uG;float r2=dot(e,e);
  float m=mix(1.,.1+2.3*exp(-r2*.085),uCond*.92);
  m*=mix(1.,.04+1.5*exp(-max(p.y-.1,0.)*1.5)*smoothstep(1.5,6.,p.z),uSettle);
  m*=1.-.9*smoothstep(0.,.5,uRidge)*(1.-smoothstep(5.,8.5,p.z));
  float sq=(p.y-uCl.y)*uK1*uK1*7.;m*=exp(-sq*sq);
  return m;
}
vec3 wq(vec3 p){
  vec2 e=p.xy-uG.xy;float a=(uCond*1.2+uSpin)*exp(-length(p-uG)*.42);float c=cos(a),s=sin(a);
  p.xy=uG.xy+vec2(c*e.x-s*e.y,s*e.x+c*e.y);
  return p*.52+uFl;
}
float dHi(vec3 p){
  vec3 q=wq(p);float w=n3(q*.45+7.3);q+=(w-.5)*1.7;
  float f=(.5*n3(q)+.25*n3(q*2.03+3.1)+.125*n3(q*4.1+1.7)+.0625*n3(q*8.3+5.))/.9375;
  return smoothstep(.46,.68,f+(w-.5)*.62)*shape(p);
}
float dLo(vec3 p){
  vec3 q=wq(p);float w=n3(q*.45+7.3);q+=(w-.5)*1.7;
  float f=(.5*n3(q)+.25*n3(q*2.03+3.1))/.75;
  return smoothstep(.46,.68,f+(w-.5)*.62)*shape(p);
}
float gro(float z){return smoothstep(0.,.5,uRidge)*mix(1.,smoothstep(.3,1.,uRidge),smoothstep(11.,15.,z));}
float terr(vec2 x){
  float z=x.y,far=smoothstep(5.6,8.6,z)*(1.-.4*smoothstep(9.5,12.5,z))+.75*smoothstep(13.,18.,z);
  float f=uSh.x*.2;vec2 u=x*f+uSeed;
  float h=n2(u)*.6+n2(u*2.3+3.7)*.28+n2(u*5.1+1.3)*.12;h=h*h*1.9;
  if(uSh.z>.01)h+=uSh.z*n2(x*5.3+uSeed)*.085;
  if(uSh.w>.01){vec2 c=floor(vec2(x.x*f*5.,z*.9)+uSeed);vec4 r=texture2D(uN,(c+.5)/256.);
    float b=r.x*step(.3,r.z)*.8+.12;h=mix(h,b*(.55+.45*n2(u*.7)),uSh.w);}
  float g=gro(z);
  return g*(far*(.2*(1.-uSea)+uSh.y*9.5*h)+n2(x*1.7+uSeed)*.07*(1.-uSea)+uSea*smoothstep(9.,16.,z)*h*.9)-(1.-g)*1.4;
}
float hg(float c,float g){float g2=g*g;return (1.-g2)/pow(1.+g2-2.*g*c,1.5)*.25;}
void main(){
  vec2 frag=gl_FragCoord.xy;float mn=min(uR.x,uR.y);vec2 p=(frag-.5*uR)/mn;float t0=uT;
  vec3 ro=uCam,rd=normalize(vec3(p.x,p.y-uHy,${F}));
  float jit=fract(52.9829189*fract(dot(frag,vec2(.06711056,.00583715)))+uFr*.61803399);
  p+=(vec2(fract(uFr*.7548777),fract(uFr*.5698403))-.5)/mn;rd=normalize(vec3(p.x,p.y-uHy,${F}));
  // ground and ridges
  float tH=1e3,op=smoothstep(0.,.35,uRidge)*(1.-uK1);vec3 tc=vec3(0.);
  if(op>.003){
    float t=.25+.1*jit,top=.4+uSh.y*19.;
    for(int i=0;i<56;i++){vec3 q=ro+rd*t;float h=q.y-terr(q.xz);
      if(h<.003*t){tH=t;break;}
      if(t>30.||(rd.y>0.&&q.y>top))break;
      t+=max(h*.5,.016*t)+.004;}
    if(tH<1e2){
      vec3 q=ro+rd*tH;float e=.015+.012*tH,h0=terr(q.xz);
      vec3 n=normalize(vec3(h0-terr(q.xz+vec2(e,0.)),e,h0-terr(q.xz+vec2(0.,e))));
      vec3 tl=uLp-q;float dl=length(tl);tl/=dl;
      float dif=max(dot(n,tl),0.)/(1.+pow(dl/(uDL*.6),2.));
      float gt=n2(q.xz*3.1+uSeed)*.6+n2(q.xz*12.3)*.4;
      float steep=1.-n.y;
      tc=mix(uA*.55,uB*.5,.2+.32*gt)*(.45+.55*n.y)+uC*uLight*dif*(.25+.5*gt)*.9;
      tc+=uC*uLight*pow(max(dot(rd,tl),0.),6.)*steep*.12/(1.+dl*.08);
      float fl=uSea*smoothstep(.06,.0,h0)*smoothstep(.9,1.,gro(q.z));
      vec2 wv=vec2(n2(q.xz*vec2(7.,2.2)+vec2(0.,t0*.25)),n2(q.xz*vec2(5.,1.7)-vec2(t0*.2,3.)))-.5;
      vec3 rf=reflect(rd,normalize(vec3(wv.x*.16,1.,wv.y*.5)));vec3 sl=normalize(uLp-ro);
      float sp=pow(max(dot(rf,sl),0.),90.)*1.3+pow(max(dot(rf,sl),0.),9.)*.14;
      tc=mix(tc,uA*.4+uB*.1*max(rf.y,0.)+uC*uLight*sp,fl);
    }
  }
  // the fog
  float tmax=min(tH,24.),t=.22,T=1.,Ts=1.,Tl=1.,dLc=length(uLp-ro),dCl=length(uCl-ro);vec3 col=vec3(0.);
  float sk=26./uSteps;
  for(int i=0;i<34;i++){
    if(float(i)>=uSteps||t>tmax||T<.015)break;
    float dt=(t*.15+.07)*sk,tt=t+dt*jit;
    if(tt<tmax){
      vec3 q=ro+rd*tt;vec3 tl=uLp-q;float dl=length(tl);tl/=dl;float d=dHi(q)+.012*(1.-uK1)*(1.-.55*op);
      d+=.03*exp(-dl*dl/(uDL*uDL*.12))*(1.-uK1)*(1.-.6*uSettle);
      // light from the line
      vec3 w=q-uCl;float s=clamp(dot(w,uLd),-2.*uLh,2.*uLh);vec3 lv=w-uLd*s;
      float ll=uSeamI*exp(-s*s/(uLh*uLh))/(1.+dot(lv,lv)*(26.-18.*uK1));
      vec3 S=mix(uA*.55,uB*.42,.35+.4*smoothstep(-1.,2.,q.y))*(.35+.65*exp(-d*1.6))+uC*ll*.9;
      S+=(uB*.62+uC*uLight*.16)*op*smoothstep(6.5,11.,q.z)*exp(-max(q.y-.8,0.)*.45);
      if(d>.03||dl<uDL*.55){
        float sh=dLo(q+tl*min(.3,dl*.3))*.4+dLo(q+tl*min(1.,dl*.6))*.9+dLo(q+tl*min(2.6,dl*.9))*1.5;
        float sd=exp(-sh*1.7);
        float cs=dot(rd,tl),ph=mix(hg(cs,.74),hg(cs,-.25),.28)*4.;
        float at=1./(1.+pow(dl/(uDL*.34),2.));
        if(op>.003){vec3 qm=q+tl*dl*.3;float ts=smoothstep(-.05,.3,qm.y-terr(qm.xz));qm=q+tl*dl*.6;ts*=smoothstep(-.05,.3,qm.y-terr(qm.xz));at*=mix(1.,.06+.94*ts,op);}
        float ring=1.+1.6*exp(-pow((dl-uPulse*uDL*.9)*2.4,2.))*(1.-uPulse)*step(.0005,uPulse);
        S+=uC*uLight*at*sd*(ph*.95+.1)*ring*(.55+.45*smoothstep(0.,.5,d)+.6*sd*sd*(1.-smoothstep(.1,.7,d)));
      }
      float a=1.-exp(-d*1.7*dt);col+=T*a*S;T*=1.-a;
    }
    t+=dt;
    if(t<dLc)Ts=T;if(t<dCl)Tl=T;
  }
  if(tH<1e2)Tl*=1.-op;
  // what is behind
  vec3 sl=normalize(uLp-ro);float cs=dot(rd,sl),an=acos(clamp(cs,-1.,1.));
  float el=(p.y-uHy);
  vec3 sky=mix(uB*.72,uA*.85,smoothstep(0.,.95,el))+uC*uLight*exp(-an*2.9)*.42;
  vec3 bg=mix(uA*.16,sky,max(uSettle,.6*smoothstep(0.,.5,uRidge)))*(1.-uK1);
  float behind=step(tH,dLc);
  col+=Ts*(1.-behind*op)*uC*uLight*(exp(-an*an*1100.)*1.5+exp(-an*an*90.)*.3)*(1.-uK1);
  bg=mix(bg,tc,op*step(tH,1e2));
  col+=T*bg;
  col*=uExp;
  col=1.-exp(-col*1.35);
  vec4 o=vec4(sqrt(max(col,0.)),Tl);
  vec4 hst=texture2D(uH,frag/uR);
  o=mix(hst,o,uBlend);
  o+=(fract(sin(dot(frag,vec2(12.9898,78.233))+uFr*1.7)*43758.5453)-.5)/255.;
  gl_FragColor=o;
}`;
// ---------- pass 2: upsample, the line and the point in focus / out of focus, dust, grade, grain
const FSC = `
precision highp float;
uniform sampler2D uV;
uniform vec2 uR,uL2;uniform float uT,uHy,uK1,uK2,uLh,uSeamI,uLight,uPass,uVeil;
uniform vec3 uC,uCam,uCl,uLd;
uniform vec3 uRn[3],uRu[3],uSt[11];uniform vec4 uRp[3];uniform float uStA,uAl,uRO;
// the instrument: three graduated rings round the point where the line will be, drawn as thin lines in space.
// each ring: the nearest point of the circle to the eye ray (near and far branch), then ticks on the ring's plane
vec3 inst(vec3 rd,float m,float M){
  vec3 oc=uCam-uCl;float tcn=-dot(oc,rd);vec3 pc=oc+rd*tcn,acc=vec3(0.);
  if(dot(pc,pc)>9.4||tcn<.6)return acc;
  float fz=length(oc);vec3 brass=mix(vec3(.8,.6,.34),uC,.3);
  for(int i=0;i<3;i++){
    vec4 prm=uRp[i];
    if(prm.w>.004){
      float R=prm.x,N=i==0?24.:(i==1?12.:72.),seg=6.2831853/N;
      vec3 n=uRn[i],u=uRu[i],v=cross(n,u),c1=vec3(0.);
      for(int s=0;s<2;s++){
        float tt=tcn+(s==0?-R:R);vec3 c=u;
        for(int j=0;j<4;j++){vec3 q=oc+rd*tt;q-=n*dot(q,n);c=q*(R/max(length(q),1e-3));tt=dot(c-oc,rd);}
        float sc=${F}*m/max(tt,.3),px=length(oc+rd*tt-c)*sc;
        float coc=abs(1./max(tt,.4)-1./fz)*m*.07,wd=1.+coc*coc;
        float ln=exp(-px*px*.8/wd)/sqrt(wd);
        float sw=s==0?1.:smoothstep(.05,.35,length(c-c1)/R);c1=c;
        float cu=dot(c,u),cv=dot(c,v),lit=0.;
        if(i==1&&prm.z>-.5){float th=atan(cv,cu)-prm.y;lit=step(abs(floor(mod(th,6.2831853)/seg)-prm.z),.5);}
        float ap=cv*sc;
        acc+=sw*prm.w*(brass*ln*.5+uC*lit*(ln*1.2+exp(-px*px*.02)*.14)+uC*uAl*exp(-(px*px+ap*ap)*.035/wd)*.8);
      }
      float dn=dot(rd,n),fa=smoothstep(.1,.3,abs(dn));
      if(fa>0.){float th2=-dot(oc,n)/dn;if(th2>.5){
        vec3 h=oc+rd*th2;float rho=length(h),sc=${F}*m/th2;
        float ang=atan(dot(h,v),dot(h,u))-prm.y,kk=floor(ang/seg+.5),da=abs(ang-kk*seg)*rho*sc;
        float isl=i==0?step(abs(mod(kk,N)-prm.z),.5):0.;
        float len=(i==2?.035+.04*step(mod(kk,6.),.5):.085)*(1.+isl*1.4);
        float band=smoothstep(R-len-.006,R-len+.006,rho)*smoothstep(R+.006,R-.006,rho);
        acc+=prm.w*fa*band*(brass*.45+uC*isl*2.)*exp(-da*da*.8);
        acc+=prm.w*fa*uC*isl*exp(-(da*da+pow((rho-R)*sc,2.))*.02)*.5;
        if(i==1&&prm.z>-.5)acc+=prm.w*fa*uC*.2*step(abs(floor(mod(ang,6.2831853)/seg)-prm.z),.5)*smoothstep(R-.13,R-.12,rho)*smoothstep(R+.006,R-.006,rho);
      }}
    }
  }
  return acc*(.035+.965*M);
}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
  vec2 frag=gl_FragCoord.xy;float m=min(uR.x,uR.y);vec2 p=(frag-.5*uR)/m;
  vec4 v=texture2D(uV,frag/uR);vec3 col=v.rgb*v.rgb;float Tl=v.a;
  vec3 rd=normalize(vec3(p.x,p.y-uHy,${F}));
  // the line: a segment in space, sharp where it is in focus, wide where it is not
  vec3 w=uCam-uCl;float b=dot(rd,uLd),d=dot(rd,w),e=dot(uLd,w);
  float tc=clamp((e-b*d)/max(1.-b*b,1e-4),-2.2*uLh,2.2*uLh);
  vec3 P=uCl+uLd*tc-uCam;float sc=dot(P,rd),dist=length(P-rd*sc);
  float py=dist/max(sc,.05)*${F}*m;
  float coc=abs(1./max(sc,.4)-1./max(length(w),.4))*m*.085,wd=1.+coc*coc;
  float core=exp(-py*py*.6/wd)/sqrt(wd)*.85+exp(-py/m*30./(1.+coc*.15))*.15;
  vec3 add=uC*uSeamI*exp(-tc*tc/(uLh*uLh))*core*step(.05,sc)*(.3+.7*mix(Tl,1.,uRO));
  // the point, and going through it
  vec3 pc=uCl-uCam;float sp=dot(pc,rd);float pp2=dot(pc,pc)-sp*sp;
  float gl=pow(.0035/(pp2+.0035),1.4)+.25*pow(.05/(pp2+.05),1.2);
  add+=uC*uK2*gl*smoothstep(-.02,.1,sp)*uPass*1.5;
  add+=inst(rd,m,Tl);
  // a few fixed points joined in order by faint lines; they come to rest on the line one by one
  if(uStA>.003){float sa=0.;vec3 a0=uSt[0];
    for(int i=0;i<11;i++){vec3 a=uSt[i];vec2 dq=p-a.xy;float r2=dot(dq,dq)*m*m;
      sa+=a.z*(exp(-r2*.5)+.1*exp(-r2*.03));
      if(i>0){vec2 ab=a.xy-a0.xy;float hh=clamp(dot(p-a0.xy,ab)/max(dot(ab,ab),1e-6),0.,1.);float dd=length(p-a0.xy-ab*hh)*m;sa+=.085*exp(-dd*dd*1.1)*min(a.z,a0.z);}
      a0=a;}
    add+=uC*sa*uStA*(.25+.75*Tl);}
  // dust: a few motes at two depths, soft when near
  float mo=0.;
  for(int i=0;i<2;i++){float fi=float(i),sc2=mix(7.,13.,fi),dp=mix(1.6,4.,fi);
    vec2 gp=(p+uCam.xy*${F}/dp*vec2(-1.,-1.)+vec2(0.,uCam.z*.02))*sc2+vec2(uT*.02*(1.+fi),uT*.013)+fi*17.;vec2 id=floor(gp),gf=fract(gp)-.5;float rn=h2(id+fi*7.3);
    vec2 o=(vec2(h2(id+1.7),h2(id+9.1))-.5)*.5;float rr=length(gf-o),rad=mix(3.4,1.3,fi)/m*sc2;
    mo+=step(.72,rn)*smoothstep(rad,rad*.55,rr)*(.5+.5*sin(uT*.5+rn*40.))*mix(.35,.8,fi);}
  float dl=length(p-uL2);
  add+=uC*mo*(.012+.5*exp(-dl*2.4)*uLight)*.5*(1.-uK1);
  col=1.-(1.-col)*(1.-min(add,1.));
  // grade: a little contrast, cool in the dark, warm on top
  float lum=dot(col,vec3(.3,.59,.11));
  col=mix(col,col*col*(3.-2.*col),.3);
  col*=mix(vec3(.93,1.,1.06),vec3(1.04,1.,.95),smoothstep(0.,.6,lum));
  vec2 vv=(frag/uR-.5)*1.3;col*=1.-.7*dot(vv,vv);
  col*=uVeil;
  col+=(fract(sin(dot(frag,vec2(12.9898,78.233))+fract(uT)*6.2831)*43758.5453)-.5)*.034;
  gl_FragColor=vec4(max(col,0.),1.);
}`;
const SC = ['uCond', 'uSeam', 'uTilt', 'uRidge', 'uSettle', 'uLight', 'uSea', 'uExp', 'uInst', 'uGa'];
const FN = +F, CAMH = .38, DLINE = 6;
export function createGL(canvas, opt = {}) {
  const P = { cur: {}, tgt: {} };
  const def = { uCond: 0, uSeam: 0, uTilt: 0, uRidge: 0, uSettle: 0, uLight: .95, uSea: 0, uExp: 1, uInst: .6, uGa: 0 };
  for (const k of SC) P.cur[k] = P.tgt[k] = def[k];
  const V = { uL: [[.04, -.16], [.04, -.16]], uA: [[.044, .058, .068], [.044, .058, .068]], uB: [[.27, .3, .31], [.27, .3, .31]], uC: [[1, .9, .76], [1, .9, .76]], uSh: [[2, .14, 0, 0], [2, .14, 0, 0]] };
  const TAU = { uL: 1.9, uA: 2.2, uB: 2.2, uC: 2.2, uSh: .8 };
  const S = { gl: null, w: 0, h: 0, vw: 0, vh: 0, pr: 1, t0: performance.now(), last: 0, spin: 0, flow: .6, flowT: .6, pulse0: -1e9, collapse0: 0, collapseDur: 0, seed: 3.7, hy: -.1, drift: 1, frames: 0, lost: false, lock: false, ok: false, fresh: true, steps: 24, vs: .5, fl: [0, 0, 0], tex: [], fb: [], cur: 0 };
  // the ladder: volume buffer size (per css pixel) and march steps; only ever down
  const LAD = [[.6, 26], [.5, 22], [.42, 18], [.36, 15], [.3, 12]]; const coarse = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches); let li = coarse ? 1 : 0, acc = 0, accN = 0, accT = 0, bad = 0, stepsDown = 0;
  const fixed = opt.q > 0; let PV = null, PC = null;
  function prog(gl, fs, names) {
    const sh = (ty, src) => { const o = gl.createShader(ty); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, hp && hp.precision > 0 ? fs : fs.replace('highp', 'mediump')));
    gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); return null; }
    const U = {}; for (const n of names) U[n] = gl.getUniformLocation(pr, n); return { pr, U };
  }
  function init() {
    const gl = S.gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
    if (!gl) return false;
    PV = prog(gl, FSV, ['uN', 'uH', 'uR', 'uT', 'uHy', 'uK1', 'uK2', 'uPulse', 'uSpin', 'uSeed', 'uSteps', 'uBlend', 'uFr', 'uDL', 'uLh', 'uSeamI', 'uSh', 'uA', 'uB', 'uC', 'uCam', 'uLp', 'uG', 'uFl', 'uCl', 'uLd', 'uCond', 'uSeam', 'uRidge', 'uSettle', 'uLight', 'uSea', 'uExp']);
    PC = prog(gl, FSC, ['uV', 'uR', 'uL2', 'uT', 'uHy', 'uK1', 'uK2', 'uLh', 'uSeamI', 'uLight', 'uPass', 'uVeil', 'uC', 'uCam', 'uCl', 'uLd', 'uRn', 'uRu', 'uRp', 'uSt', 'uStA', 'uAl', 'uRO']);
    if (!PV || !PC) return false;
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // noise: R random, G = R shifted by (37,17) so one bilinear fetch gives a 3D value-noise sample; B a second random
    const N = 256, d = new Uint8Array(N * N * 4); let s = 1234567;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s >>> 24; };
    for (let i = 0; i < N * N; i++) { d[i * 4] = rnd(); d[i * 4 + 2] = rnd(); d[i * 4 + 3] = 255; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[(y * N + x) * 4 + 1] = d[(((y - 17) & 255) * N + ((x - 37) & 255)) * 4];
    S.noise = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, S.noise);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    S.tex = [gl.createTexture(), gl.createTexture()]; S.fb = [gl.createFramebuffer(), gl.createFramebuffer()];
    S.w = S.vw = 0; S.fresh = true; return S.ok = true;
  }
  function size() {
    const gl = S.gl, cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 3);
    S.pr = fixed ? opt.q : Math.min(1.5, dpr); const w = Math.max(2, Math.round(cw * S.pr)), h = Math.max(2, Math.round(ch * S.pr));
    S.hy = cw > ch ? -.07 : -.1;
    if (w !== S.w || h !== S.h) { canvas.width = S.w = w; canvas.height = S.h = h; }
    S.vs = fixed ? .5 : LAD[li][0]; S.steps = fixed ? 24 : LAD[li][1];
    const vw = Math.max(2, Math.round(cw * S.vs)), vh = Math.max(2, Math.round(ch * S.vs));
    if (gl && (vw !== S.vw || vh !== S.vh)) {
      S.vw = vw; S.vh = vh; S.fresh = true;
      for (let i = 0; i < 2; i++) {
        gl.bindTexture(gl.TEXTURE_2D, S.tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, vw, vh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb[i]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, S.tex[i], 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
  }
  const cam = [0, CAMH, 0], Lp = [0, 0, 0], G = [0, 0, 0], Cl = [0, CAMH, DLINE], Ld = [1, 0, 0];
  // the instrument: date ring (24 marks), hour ring (12 cells), a fine ring that never stops
  const I = { dated: 0, lam: 0, term: -1, hour: -1, al: 0, sg: [1, 1, 1], ph: [0, 2, 4], dr: 0, st: 0, stars: null };
  const RR = [1.95, 1.36, 2.62], PHI = [.22, -.5, 1.02], OM = [.05, -.068, .041], RN = new Float32Array(9), RU = new Float32Array(9), RP = new Float32Array(12), ST = new Float32Array(33), NS = 11;
  const arc = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), hs = (i, j) => { const x = Math.sin(S.seed * 12.9898 + i * 78.233 + j * 37.719) * 43758.5453; return x - Math.floor(x); };
  const sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  function frame(now) {
    const gl = S.gl; if (!S.ok || S.lost) return;
    let dt = Math.min(.25, (now - S.last) / 1000); if (!S.last) dt = .016; const raw = now - S.last; S.last = now;
    size();
    for (const k of SC) P.cur[k] += (P.tgt[k] - P.cur[k]) * (1 - Math.exp(-dt / 1.5));
    for (const k in V) { const c = V[k][0], g = V[k][1], a = 1 - Math.exp(-dt / TAU[k]); for (let i = 0; i < c.length; i++) c[i] += (g[i] - c[i]) * a; }
    S.spin *= Math.exp(-dt / 1.3); S.flow += (S.flowT - S.flow) * (1 - Math.exp(-dt / 2.5));
    const t = (now - S.t0) / 1000 + 40, c = P.cur;
    S.drift += ((P.tgt.uCond > 0 ? 0 : 1) - S.drift) * (1 - Math.exp(-dt / 1.5));
    const lx = V.uL[0][0] + S.drift * Math.sin(t * .09 + 1) * .1, ly = V.uL[0][1] + S.drift * Math.cos(t * .07) * .07;
    let k = S.hold ? S.hold : S.collapseDur ? Math.min(1, (now - S.collapse0) / S.collapseDur) : 0; k = k * k * (3 - 2 * k);
    const k1 = sst(0, .55, k), k2 = sst(.52, .76, k), k3 = sst(.7, .97, k);
    // the camera: a slow sway and a breath forward and back; at the very end it goes in
    const calm = 1 - .45 * c.uSettle;
    cam[0] = (Math.sin(t * .11) * .17 + Math.sin(t * .047 + 1) * .1) * calm * (1 - k2);
    cam[1] = CAMH + (Math.sin(t * .083 + 2) * .06 + Math.sin(t * .031) * .03) * calm * (1 - k2);
    cam[2] = (Math.sin(t * .065 + .5) * .5 + Math.sin(t * .023) * .25) * calm * (1 - k3) + k3 * k3 * (DLINE + .6);
    // the fog flows across and towards us
    const wind = dt * (1 - .5 * c.uSettle);
    S.fl[0] += Math.cos(S.flow) * wind * .022; S.fl[1] += (Math.sin(S.flow) * .008 + .004) * wind; S.fl[2] -= wind * .04;
    // the light: behind the fog while there is no place yet, far off (a sun) once the sky has cleared
    const DL = 9 + 3.5 * Math.min(1, c.uRidge * 2) + 18 * c.uSettle;
    Lp[0] = lx * DL / FN; Lp[1] = CAMH + (ly - S.hy) * DL / FN; Lp[2] = DL;
    G[0] = Lp[0] * .68; G[1] = CAMH + (Lp[1] - CAMH) * .68; G[2] = DL * .68;
    // the line: tilted it also runs away into depth; level, it is the horizon
    const tw = c.uTilt * 2.1, ct = Math.cos(c.uTilt), sn = Math.sin(c.uTilt), cw = Math.cos(tw);
    Ld[0] = ct * cw; Ld[1] = sn * cw; Ld[2] = Math.sin(tw);
    const Lh = (.14 + 3.9 * c.uSeam + (7.5 - 3.9 * c.uSeam) * k1) * (1 - k2) + .02, seamI = c.uSeam * .8 * (1 - k1) + k1 * 1.25;
    const blend = S.fresh ? 1 : Math.max(.09, Math.min(.5, dt * (coarse && !fixed ? 1.3 : .65) + k3 * .5));
    // pass 1 (on phones every other frame; the line, the dust and the grain still move every frame)
    const skip = coarse && !fixed && !S.fresh && (S.frames & 1) && raw < 45 && k3 <= 0;
    const src = S.cur, dst = skip ? src : 1 - src; let U = PV.U;
    if (!skip) {
    gl.useProgram(PV.pr); gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb[dst]); gl.viewport(0, 0, S.vw, S.vh);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, S.noise); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, S.tex[src]);
    gl.uniform1i(U.uN, 0); gl.uniform1i(U.uH, 1); gl.uniform2f(U.uR, S.vw, S.vh); gl.uniform1f(U.uT, t); gl.uniform1f(U.uHy, S.hy);
    for (const n of ['uCond', 'uSeam', 'uRidge', 'uSettle', 'uSea', 'uExp']) gl.uniform1f(U[n], c[n]);
    gl.uniform1f(U.uLight, c.uLight * (1 - k1));
    gl.uniform4fv(U.uSh, V.uSh[0]); gl.uniform3fv(U.uA, V.uA[0]); gl.uniform3fv(U.uB, V.uB[0]); gl.uniform3fv(U.uC, V.uC[0]);
    gl.uniform3fv(U.uCam, cam); gl.uniform3fv(U.uLp, Lp); gl.uniform3fv(U.uG, G); gl.uniform3fv(U.uFl, S.fl); gl.uniform3fv(U.uCl, Cl); gl.uniform3fv(U.uLd, Ld);
    gl.uniform1f(U.uSpin, S.spin); gl.uniform1f(U.uSeed, S.seed); gl.uniform1f(U.uK1, k1); gl.uniform1f(U.uK2, k2);
    gl.uniform1f(U.uPulse, Math.min(1, Math.max(0, (now - S.pulse0) / 2400)));
    gl.uniform1f(U.uSteps, S.steps); gl.uniform1f(U.uBlend, blend); gl.uniform1f(U.uFr, S.frames % 64); gl.uniform1f(U.uDL, DL); gl.uniform1f(U.uLh, Lh); gl.uniform1f(U.uSeamI, seamI);
    gl.drawArrays(gl.TRIANGLES, 0, 3); }
    // the rings: free, each tumbles slowly on its own; given the day they swing round to share the line as their axis and stop
    const ea = 1 - Math.exp(-dt / .26); I.al += (I.dated - I.al) * ea;
    { const al = I.al, lz = Ld[2]; let bx = -lz * Ld[0], by = -lz * Ld[1], bz = 1 - lz * lz; const bl = Math.hypot(bx, by, bz); bx /= bl; by /= bl; bz /= bl;
      const wx = Ld[1] * bz - Ld[2] * by, wy = Ld[2] * bx - Ld[0] * bz, wz = Ld[0] * by - Ld[1] * bx, shr = 1 - .97 * k1;
      if (I.dated) I.dr = arc(I.dr) * Math.exp(-dt / .3); else I.dr += dt * .03;
      I.ph[0] += arc(-I.lam + I.dr - I.ph[0]) * ea;
      I.ph[2] -= dt * .012;
      for (let i = 0; i < 3; i++) {
        const a = 1.3 + i * 2.1 + t * OM[i]; let fx = Math.sin(a), fy = .5 * Math.sin(a * .7 + i * 2), fz = Math.cos(a);
        const cp = Math.cos(PHI[i]), sp = Math.sin(PHI[i]), ax = cp * bx + sp * wx, ay = cp * by + sp * wy, az = cp * bz + sp * wz;
        if (al < .02) I.sg[i] = fx * ax + fy * ay + fz * az < 0 ? -1 : 1;
        const g = al * I.sg[i]; let nx = fx * (1 - al) + ax * g, ny = fy * (1 - al) + ay * g, nz = fz * (1 - al) + az * g; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        const d = Ld[0] * nx + Ld[1] * ny + Ld[2] * nz; let ux = Ld[0] - nx * d, uy = Ld[1] - ny * d, uz = Ld[2] - nz * d; const ul = Math.hypot(ux, uy, uz) || 1;
        // the hour's cell comes to the top of its ring
        if (i === 1) { if (I.hour >= 0) I.ph[1] += arc((nz * ux - nx * uz > 0 ? 1 : -1) * Math.PI / 2 - (I.hour + .5) * Math.PI / 6 - I.ph[1]) * ea; else I.ph[1] += dt * .05; }
        RN[i * 3] = nx; RN[i * 3 + 1] = ny; RN[i * 3 + 2] = nz; RU[i * 3] = ux / ul; RU[i * 3 + 1] = uy / ul; RU[i * 3 + 2] = uz / ul;
        RP[i * 4] = RR[i] * shr; RP[i * 4 + 1] = I.ph[i]; RP[i * 4 + 2] = i === 0 ? (I.dated ? I.term : -1) : i === 1 ? I.hour : -1; RP[i * 4 + 3] = c.uInst * (1 - k2) * (i === 2 ? .7 : 1);
      }
      // the points: where they are for this day, and where on the line each comes to rest
      I.st += ((I.dated ? 1 : 0) - I.st) * (1 - Math.exp(-dt / 1.2));
      if (!I.stars) I.stars = new Float32Array(NS * 3);
      const es = S.fresh ? 1 : 1 - Math.exp(-dt / .7);
      for (let i = 0; i < NS; i++) {
        const th = (i + hs(i, 1) * .7) / NS * 5.2 + S.seed, r = 1.5 + 2.3 * hs(i, 2), od = (i * 4) % NS / NS * .66, w = sst(od, od + .34, c.uGa), sl = ((i + .5) / NS - .5) * 4.2 * (1 - k2);
        const tx = Cl[0] + Math.cos(th) * r * .62, ty = Cl[1] + .9 + Math.sin(th) * r * .95, tz = Cl[2] + (hs(i, 3) - .35) * 4;
        const q = I.stars; q[i * 3] += (tx - q[i * 3]) * es; q[i * 3 + 1] += (ty - q[i * 3 + 1]) * es; q[i * 3 + 2] += (tz - q[i * 3 + 2]) * es;
        const x = q[i * 3] + (Cl[0] + Ld[0] * sl - q[i * 3]) * w, y = q[i * 3 + 1] + (Cl[1] + Ld[1] * sl - q[i * 3 + 1]) * w, z = q[i * 3 + 2] + (Cl[2] + Ld[2] * sl - q[i * 3 + 2]) * w, dz = Math.max(.3, z - cam[2]);
        ST[i * 3] = (x - cam[0]) / dz * FN; ST[i * 3 + 1] = (y - cam[1]) / dz * FN + S.hy; ST[i * 3 + 2] = (.3 + .5 * hs(i, 4)) * (1 - w) + .85 * w;
      } }
    // pass 2
    U = PC.U; gl.useProgram(PC.pr); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, S.w, S.h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, S.tex[dst]);
    gl.uniform1i(U.uV, 0); gl.uniform2f(U.uR, S.w, S.h); gl.uniform2f(U.uL2, lx, ly); gl.uniform1f(U.uT, t); gl.uniform1f(U.uHy, S.hy);
    gl.uniform1f(U.uK1, k1); gl.uniform1f(U.uK2, k2); gl.uniform1f(U.uLh, Lh); gl.uniform1f(U.uSeamI, seamI); gl.uniform1f(U.uLight, c.uLight);
    const dz = DLINE - cam[2]; gl.uniform1f(U.uPass, Math.max(0, Math.min(1, dz * 3))); gl.uniform1f(U.uVeil, dz > 0 ? 1 : Math.max(0, 1 + dz * 4));
    gl.uniform3fv(U.uC, V.uC[0]); gl.uniform3fv(U.uCam, cam); gl.uniform3fv(U.uCl, Cl); gl.uniform3fv(U.uLd, Ld);
    gl.uniform3fv(U.uRn, RN); gl.uniform3fv(U.uRu, RU); gl.uniform4fv(U.uRp, RP); gl.uniform3fv(U.uSt, ST);
    gl.uniform1f(U.uStA, I.st * (1 - k2) * (1 - .35 * c.uSettle)); gl.uniform1f(U.uAl, I.al * I.al * (1 - k1) * Math.min(1, c.uInst * 1.4)); gl.uniform1f(U.uRO, sst(0, .35, c.uRidge) * (1 - k1));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    S.cur = dst; S.fresh = false; S.frames++;
    // a phone held at a steady 30 (low power) stops one step down
    if (!fixed && S.frames > 20 && raw < 1000) { acc += raw; accN++; accT += raw; bad = raw > 90 ? bad + 1 : 0;
      if (bad >= 4 && !S.lock) { li = Math.min(LAD.length - 1, li + 2); bad = 0; acc = accN = accT = 0; stepsDown += 2; }
      else if (accT > 1500) { const avg = acc / accN; if (avg > 22 && !S.lock && li < LAD.length - 1) { if (avg > 31 && avg < 36 && stepsDown >= 1) S.lock = true; else { li++; stepsDown++; } } acc = accN = accT = 0; } }
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); S.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { S.lost = false; init(); });
  init(); size();
  return {
    ok: () => S.ok, frame, S, P, V, I,
    set(o) { for (const k in o) { if (k in V) V[k][1] = o[k].slice(); else if (k === 'seed') S.seed = o[k]; else if (k === 'flow') S.flowT = o[k]; else if (k in I) I[k] = o[k]; else P.tgt[k] = o[k]; } },
    spin(x) { S.spin = Math.max(-1.2, Math.min(1.2, S.spin + x)); },
    pulse() { S.pulse0 = performance.now(); },
    collapse(ms) { S.collapse0 = performance.now(); S.collapseDur = ms; S.hold = 0; },
    hold(x) { S.hold = x; },
    snap() { for (const k of SC) P.cur[k] = P.tgt[k]; for (const k in V) V[k][0] = V[k][1].slice(); S.drift = P.tgt.uCond > 0 ? 0 : 1; I.al = I.dated; I.st = I.dated; },
  };
}
