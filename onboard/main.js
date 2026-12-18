// 混沌初开: one full-screen shader (chaos, the seam, what shows through it) and a short interview that opens it.
import * as A from './almanac.js';

const Q = new URLSearchParams(location.search);
const FAST = Q.has('fast'), NOR = Q.has('norender'), STAY = Q.has('stay');
const SP = FAST ? 0.08 : 1;
const wait = ms => new Promise(r => setTimeout(r, ms * SP));
if (FAST) document.body.classList.add('fast');
const KEY = 'innerscape.onboard';
if (Q.has('fresh')) try { localStorage.removeItem(KEY); } catch (e) {}

// ---------------------------------------------------------------- picture
// Two passes. NEB marches a real volume (glowing gas, dark dust, a core that lights it from inside) into a small
// buffer, jittered and blended over time; FRAG scales it up and puts the seam, the world behind it and the ground on top.
const NEB = `
precision highp float;
uniform vec2 uRes;
uniform sampler2D uNoise,uHist;
uniform float uT,uSpin,uGT,uGB,uSep,uGround,uHy,uGlow,uSeam,uRip,uBlend,uSteps,uFrame,uAsp,uFlash;
uniform vec3 uCam,cLight,cZen;
const float F=1.7,ZC=3.2;
const vec3 C=vec3(0.,0.,ZC);
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 uv=(i.xy+vec2(37.,17.)*i.z)+f.xy;vec2 rg=texture2D(uNoise,(uv+.5)/256.).yx;return mix(rg.x,rg.y,f.z);}
float fbm4(vec3 p){float s=.4*n3(p);p=p*2.13+vec3(1.7,9.2,3.1);s+=.27*(1.-abs(2.*n3(p)-1.));p=p*2.21+vec3(5.1,2.3,7.7);s+=.19*n3(p);p=p*2.32+vec3(3.3,6.1,1.9);s+=.14*n3(p);return s;}
float fbm2(vec3 p){float s=.4*n3(p);p=p*2.13+vec3(1.7,9.2,3.1);s+=.27*(1.-abs(2.*n3(p)-1.));return s+.165;}
// how far the gas is pushed off the seam plane here (up, down) and whether the tear has reached this far sideways
vec3 gapW(vec3 pos){
  if(uGT<=0.&&uGB<=0.)return vec3(0.);
  float z=max(pos.z,.3);
  float xs=pos.x/z*F,xn=abs(xs)/uAsp;
  float f=1.+2.2*clamp(1.-z/ZC,0.,1.);
  float rag=.08+1.05*n3(vec3(pos.x*1.5,1.7,pos.z*1.7))+.85*n3(vec3(pos.x*4.6,5.2,pos.z*3.1));rag=mix(rag,.7+.3*rag,smoothstep(.05,.3,uGT));
  float a=uRip*uAsp;
  float lat=1.-smoothstep(a*1.05,a*1.7+.03,abs(xs));
  float tap=mix(pow(max(1.-xn*xn*.95,0.),1.6),1.-.55*xn*xn,smoothstep(.02,.16,uGT));
  return vec3(max(vec2(uGT,uGB),0.)*f*rag*tap*lat*z/F,lat);
}
vec3 frame(vec3 q){return vec3(dot(q,vec3(.9,-.436,0.)),dot(q,vec3(.301,.622,-.723)),dot(q,vec3(.315,.651,.691)));}
float gArm;
float shape(vec3 d){
  float r=length(d.xz),h=d.y;
  float ph=2.*(atan(d.z,d.x)+uSpin)-3.4*log(r*1.8+.1);
  float arm=.5+.5*cos(ph);arm=arm*arm*arm;
  float env=exp(-h*h/(.03+.05*r*r))*exp(-r*.5);
  gArm=env*pow(.5+.5*cos(ph+1.1),3.);
  return env*(.04+1.6*arm)*3.2+.1*exp(-dot(d,d)*.05)+1.6*exp(-dot(d,d)*2.6);
}
vec3 ncoord(vec3 d){float c=cos(uSpin),s=sin(uSpin);return vec3(c*d.x-s*d.z,d.y*1.5,s*d.x+c*d.z);}
float push(vec3 pos,out float lip,out float lat){
  vec3 g=gapW(pos);lat=g.z;
  float ys=pos.y>0.?pos.y-g.x:-pos.y-g.y;
  lip=max(ys,0.);
  return ys;
}
float dens(vec3 pos,out float dust,out float lip,out float lat){
  float ys=push(pos,lip,lat);
  dust=0.;
  if(ys<0.)return 0.;
  float gk=min(1.,(pos.y>0.?uGT:uGB)*60.);gk=max(gk,0.)*lat;
  float edge=mix(1.,smoothstep(0.,.03,ys)*(1.+mix(2.2,.8,uSep)*exp(-ys*6.)),gk);
  vec3 d=frame(vec3(pos.x,sign(pos.y)*ys,pos.z)-C);
  vec3 dn=ncoord(d);
  float b0=shape(d);
  if(b0<.012)return 0.;
  float ga=gArm;
  float b=b0*(.28+1.25*smoothstep(.3,.62,n3(dn*.6+vec3(4.1,.7,2.2))));dn+=.5*(n3(dn*.9+3.)-.5)*vec3(1.,-.7,.8);
  float n=fbm4(dn*3.6+vec3(0.,uT*.02,0.));
  float n2=.67*n3(dn*1.3+vec3(7.3,2.1,4.4))+.33*n3(dn*3.7+vec3(1.3,8.1,2.4));
  float ridge=1.-abs(2.*n2-1.);
  dust=(b*.5+ga*2.+.06)*smoothstep(.6,.92,ridge)*2.4*mix(1.,smoothstep(0.,.03,ys),gk)*(1.-uSep);
  return min(b,1.6)*smoothstep(.47,.6,n)*4.5*edge;
}
float densLo(vec3 pos){
  float lip,lat;float ys=push(pos,lip,lat);
  if(ys<=0.)return 0.;
  vec3 d=frame(vec3(pos.x,sign(pos.y)*ys,pos.z)-C);
  return min(shape(d),1.6)*smoothstep(.45,.62,fbm2(ncoord(d)*3.6+vec3(0.,uT*.02,0.)))*4.5;
}
void main(){
  vec2 fc=gl_FragCoord.xy;
  float bn=fract(sin(dot(fc+uFrame*vec2(7.13,3.71),vec2(12.9898,78.233)))*43758.5453);
  vec2 jit=vec2(fract(uFrame*.7548),fract(uFrame*.5698))-.5;
  vec2 uv=(fc+jit)/uRes;vec2 p=(uv-.5)*2.;p.x*=uAsp;
  float y=p.y-uHy;
  vec3 ro=uCam,rd=normalize(vec3(p.x,y,F));
  // the far end of the tear: the world stands there
  float tc=(ZC-ro.z)/rd.z;vec3 pc=ro+rd*tc;vec3 gc=gapW(pc);
  float gg=pc.y>0.?gc.x:gc.y;
  float s=(1.-smoothstep(gg*mix(1.,.8,smoothstep(.05,.2,gg))-.002,gg*mix(1.,1.3,smoothstep(.05,.2,gg))+.035,abs(pc.y)))*step(.0002,gg);
  float n=uSteps,T0=.3,T1=8.6,dt=(T1-T0)/n,t=T0+dt*bn;
  vec3 col=vec3(0.);float T=1.,Tc=-1.;
  vec3 alb=mix(vec3(1.,.78,.5),mix(vec3(.72,.8,.84),cZen*1.6,.35),uSep);
  vec3 amb=mix(vec3(.05,.032,.02),cZen*.4+.04,uSep);
  for(int i=0;i<72;i++){
    if(float(i)>=n||T<.012)break;
    vec3 pos=ro+rd*t;
    if(Tc<0.&&t>=tc)Tc=T;
    float keep=t>=tc?1.-s:1.;
    float du,lip,lat;float g=dens(pos,du,lip,lat);
    float nf=smoothstep(.5,2.4,t);g*=nf;du*=nf;
    if((g+du)*keep>.003){
      vec3 tC=C-pos;float rc=length(tC);vec3 ld=tC/rc;
      float sh=exp(-densLo(pos+ld*.28)*1.05-du*1.2);
      vec3 Lc=vec3(1.,.85,.6)*uGlow*5.4/(pow(rc,2.)+.1)*exp(-rc*vec3(.3,.48,.8));
      float ph=1.+1.6*pow(max(dot(rd,ld),0.),6.);
      float dz=pos.z-ZC;
      vec3 Ls=cLight*uSeam*lat*exp(-lip*2.4)*(.35+1.5/(1.+dz*dz*.6))*(1.+2.*uFlash);
      vec3 S=g*alb*(Lc*sh*ph+Ls)+g*mix(amb,mix(vec3(.012,.03,.04),amb,uSep),smoothstep(1.,3.2,rc));
      float sig=g*1.1+du*7.;
      float a=exp(-sig*dt);
      col+=T*S*(1.-a)/max(sig,.001)*keep;
      T*=mix(1.,a,keep);
    }
    t+=dt;
  }
  if(Tc<0.)Tc=T;
  vec3 oc=C-ro;float d2=dot(oc,oc)-pow(dot(oc,rd),2.);
  col+=vec3(1.,.82,.55)*uGlow*.03/(d2+.012)*Tc;
  vec3 tm=sqrt(1.-exp(-col*1.5));
  vec4 o=vec4(tm+(bn-.5)/255.,Tc*s);
  gl_FragColor=mix(texture2D(uHist,fc/uRes),o,uBlend);
}`;
const FRAG = `
precision highp float;
uniform vec2 uRes,uNRes;
uniform sampler2D uNeb;
uniform float uT,uGT,uGB,uSep,uGround,uSunDef,uRiver,uHy,uPulse,uEnd,uHaze,uCloud,uWet,uSeam,uFlash,uRip;
uniform vec4 uTerr,uRivS;
uniform vec3 uSun,cLight,cHor,cZen,cGround;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float n1(float x){return noise(vec2(x,7.3));}
float rg(float x){return .5*(1.-abs(2.*n1(x*1.3)-1.))+.27*(1.-abs(2.*n1(x*3.1+5.)-1.))+.14*(1.-abs(2.*n1(x*7.3+1.)-1.))+.07*(1.-abs(2.*n1(x*17.)-1.))+.03*n1(x*41.);}
float terr(float x){
  float f=.04+.05*n1(x*2.3)+.012*n1(x*37.)+.006*n1(x*90.);
  float s=.02*smoothstep(.55,.8,n1(x*1.3+3.));
  float m=.03+.3*rg(x)*(.35+.65*n1(x*.55+2.));
  float pl=.006+.012*n1(x*2.6);
  return dot(uTerr,vec4(f,s,m,pl));
}
vec3 sky(vec2 xy){
  float h=clamp(xy.y,0.,2.);
  vec3 s=mix(cHor,cZen,1.-exp(-h*2.4));
  s=mix(s,cHor*1.04,uHaze*exp(-h*4.)*.85);
  float d=length(xy-uSun.xy);
  float disc=smoothstep(uSun.z,uSun.z*.7,d)*uSunDef;
  s+=cLight*(disc*1.4+.5*exp(-d*mix(3.2,6.,uSunDef))+.3*uSunDef*exp(-d*16.)+.22*exp(-d*1.5));
  float cl=fbm(vec2(xy.x*1.3+uT*.008,h*5.5)+11.);
  cl=smoothstep(.46,.72,cl)*uCloud*smoothstep(.04,.22,h);
  vec3 cc=mix(cHor,vec3(1.),.45)*(.72+.5*exp(-d*1.6));
  s=mix(s,cc,cl*.75);
  return s;
}
vec3 scene(float x,float h){
  vec3 s=sky(vec2(x,h));
  float px=2.5/uRes.y;
  float hA=terr(x*.9+1.7)*uGround, hB=terr(x*1.6+9.1)*.5*uGround;
  vec3 hz=mix(cHor,cZen,.25);
  float hD=(.05+.3*rg(x*.33+8.)*n1(x*.4+1.))*uGround;
  s=mix(s,mix(cZen,hz,.8),.5*smoothstep(px,-px,h-hD));
  float hC=terr(x*.45+4.3)*1.7*uGround;
  s=mix(s,mix(cGround,hz,.72+.2*uHaze),smoothstep(px,-px,h-hC)*step(.0005,hC));
  s=mix(s,mix(cGround*.9,hz,.48+.3*uHaze),smoothstep(px,-px,h-hA)*step(.0005,hA));
  s=mix(s,mix(cGround*.6,hz,.2+.35*uHaze),smoothstep(px,-px,h-hB)*step(.0005,hB));
  return s;
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;
  vec2 p=(uv-.5)*2.;p.x*=asp;
  float y=p.y-uHy;
  float open=clamp(uGT/.6,0.,1.);
  // the volume, scaled up
  vec2 tx=.6/uNRes;vec4 N=.25*(texture2D(uNeb,uv+tx)+texture2D(uNeb,uv-tx)+texture2D(uNeb,uv+vec2(tx.x,-tx.y))+texture2D(uNeb,uv+vec2(-tx.x,tx.y)));
  vec3 nb=N.rgb*N.rgb;nb=-log(1.-min(nb,vec3(.996)))/1.5;
  float vis=N.a;
  float lum=dot(nb,vec3(.3,.5,.2));
  // a few grains of light caught in the dust
  vec2 sc=gl_FragCoord.xy*(330./uRes.y)/6.;vec2 gi=floor(sc);float h=hash(gi);
  float dd=length(fract(sc)-(.25+.5*vec2(hash(gi+3.1),hash(gi+7.7))))*6.;
  float st=step(.965,h)*exp(-dd*dd*2.6)*(.55+.45*sin(uT*(.6+h*2.)+h*60.))*pow(hash(gi+1.7),3.);
  nb+=vec3(1.,.9,.72)*st*smoothstep(.012,.1,lum)*(1.-smoothstep(.3,.9,lum))*(1.-uSep)*(1.-vis)*2.2;
  float a=uRip*asp;
  float lat=1.-smoothstep(a*1.05,a*1.7+.03,abs(p.x));
  float up=smoothstep(-.04,.04,y);
  vec2 sd=vec2(p.x-uSun.x,y-uSun.y);float sl=length(sd);
  float rays=pow(noise(vec2(atan(sd.y,sd.x)*5.,uT*.04+2.)),3.)*exp(-sl*1.3)*uSunDef*uSeam;
  nb+=cLight*rays*.3*mix(1.,up,uGround)*(1.-vis);
  // what shows through
  vec3 world;float glit=0.;vec3 refl=vec3(0.);
  if(y>=0.){world=scene(p.x,y);}
  else{
    float ry=-y,z=1./(ry+.04);
    float rip=(noise(vec2(p.x*z*3.,z*8.+uT*.6))-.5)*.05*ry/(ry+.12);
    refl=scene(p.x+rip,ry*(1.+rip*3.));
    vec3 water=mix(refl*mix(.62,.9,uWet),cZen*.3,smoothstep(0.,.9,ry)*.5);
    float gw=.02+ry*.3;
    glit=exp(-pow((p.x-uSun.x)/gw,2.))*(.35+.65*noise(vec2(p.x*z*14.,z*30.-uT*1.5)))*exp(-ry*1.2);
    water+=cLight*glit*.7*mix(.4,1.,uSunDef);
    float tex=noise(vec2(p.x*z*2.,z*5.));
    vec3 land=cGround*(.85+.8*tex);
    land=mix(land,mix(cHor,cZen,.25)*.85,exp(-ry*11.)*(.45+.4*uHaze));
    land+=refl*.12*uWet+cLight*.14*exp(-pow((p.x-uSun.x)/(gw*2.),2.))*exp(-ry*2.);
    float shd=smoothstep(.38,.62,fbm(vec2(p.x*z*.55+uT*.02,z*1.1)+4.));
    land*=1.-.45*shd;water*=1.-.2*shd;
    world=mix(water,land,dot(uTerr,vec4(.9,0.,.75,.95))*uGround);
  }
  vec3 col=nb+world*vis*mix(.2+.8*exp(-p.x*p.x*3./(asp*asp)),1.,smoothstep(0.,.12,uGT));
  // once the heavy part has settled, the lower lip is ground
  if(y<0.&&uGround>.001){
    float cc=smoothstep(.26,.74,fbm(vec2(p.x*.7,y)*2.4+vec2(17.,9.)));
    float fore=(.5*n1(p.x*2.1+4.)+.3*n1(p.x*6.3)+.08*n1(p.x*23.)-.45)*.16;
    float mB=smoothstep(-.005,.005,-y-uGB-fore);
    float dist=max(-y-uGB,0.);
    vec3 earth=cGround*(.08+.42*cc)+cLight*exp(-dist*mix(10.,2.2,open))*uSeam*.3*exp(-dist*9.)*(.3+cc);
    col=mix(col,mix(world,earth,mB),uGround);
  }
  if(y<0.&&uRiver>.001){
    float ry=-y,z=1./(ry+.04);
    float cx=uSun.x*.6*exp(-ry*2.5)+(sin(z*uRivS.x+uRivS.y)+.35*sin(z*uRivS.x*2.3+1.))*uRivS.z*ry+uRivS.w*ry;
    float wd=(.0025+ry*.04*(1.+.4*sin(z*.9+uRivS.y)))*uRiver;
    float rm=smoothstep(wd,wd*.6,abs(p.x-cx));
    vec3 rc=mix(cLight*1.15,cZen*.55+cLight*.22,smoothstep(.05,.8,ry))*(.82+.3*noise(vec2(p.x*70.+uT*.3,ry*110.-uT*.8)));
    col+=cLight*.16*exp(-abs(p.x-cx)/(wd*2.5+.012))*uRiver*(1.-rm);
    col=mix(col,rc,rm);
  }
  float gx=exp(-p.x*p.x*1.6/(asp*asp));
  col+=cLight*(exp(-abs(y)*mix(16.,40.,open))*.4+exp(-abs(y)*4.5)*.2*gx)*uSeam*(1.-open)*lat;
  col+=cLight*uFlash*(exp(-abs(y)*5.)*1.1+exp(-abs(y)*1.6)*.35*gx)*lat;
  float pw=abs(y)-uPulse*1.5;
  col+=cLight*exp(-pw*pw*40.)*(1.-uPulse)*.28;
  col+=cLight*exp(-abs(y)*3.2)*.16*uEnd;
  col*=1.-.42*smoothstep(.56,1.,uv.y)*uSeam*(1.-.4*uEnd);
  col*=1.-.38*pow(length(uv-.5)*1.25,2.5);
  col=1.-exp(-col*1.5);
  col+=(hash(gl_FragCoord.xy+fract(uT))-.5)/128.;
  gl_FragColor=vec4(col,1.);
}`;

// current values ease toward targets; the look of every step is just a set of targets
const P = {
  gT: -.05, gB: -.05, swirl: 1, sep: 0, ground: 0, sunDef: 0, river: 0, hy: .1, end: 0, haze: .3, cloud: .15, wet: .35, glow: 1, seam: 0,
  terr: [0, 0, 0, 0], rivS: [1.1, 0, .35, 0], sun: [0, .02, .05], cLight: [1, .84, .6], cHor: [.95, .78, .55], cZen: [.2, .4, .5], cGround: [.1, .13, .1],
};
const T = JSON.parse(JSON.stringify(P));
let pulse = 1, flash = 0, spin = 0, time = 0, sunFrac = 0, rip = 0, ripOn = false;
const set = o => { for (const k in o) T[k] = Array.isArray(o[k]) ? o[k].slice() : o[k]; };
const snap = () => { for (const k in T) P[k] = Array.isArray(T[k]) ? T[k].slice() : T[k]; pulse = 1; flash = 0; rip = ripOn ? 1 : 0; fresh = true; };

const cv = document.getElementById('c');
let gl = null, U = {}, UB = {}, prC = null, prN = null, fbo = [], ntex = null, nw = 0, nh = 0, cur = 0, fresh = true, fcount = 0, tier = 0, W = 0, H = 0;
const TIERS = [1.5, 1.15, .85, .6];
const NSCALE = [.5, .42, .36, .3], NSTEPS = [42, 36, 30, 24];   // the volume buffer, in CSS pixels, and steps per ray
const UN = ['uRes', 'uNRes', 'uNeb', 'uT', 'uGT', 'uGB', 'uSep', 'uGround', 'uSunDef', 'uRiver', 'uHy', 'uPulse', 'uEnd', 'uHaze', 'uCloud', 'uWet', 'uSeam', 'uFlash', 'uRip', 'uTerr', 'uRivS', 'uSun', 'cLight', 'cHor', 'cZen', 'cGround'];
const UNB = ['uRes', 'uNoise', 'uHist', 'uT', 'uSpin', 'uGT', 'uGB', 'uSep', 'uGround', 'uHy', 'uGlow', 'uSeam', 'uRip', 'uBlend', 'uSteps', 'uFrame', 'uAsp', 'uFlash', 'uCam', 'cLight', 'cZen'];
function initGL() {
  gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const vs = sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}');
  const prog = (src, names, u) => {
    const pr = gl.createProgram();
    gl.attachShader(pr, vs); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, src));
    gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
    for (const n of names) u[n] = gl.getUniformLocation(pr, n);
    return pr;
  };
  prN = prog(NEB, UNB, UB); prC = prog(FRAG, UN, U);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // noise for the volume: one lookup gives two layers of a 3D lattice (green is red shifted by 37,17)
  const n = 256, g = new Uint8Array(n * n), d = new Uint8Array(n * n * 4);
  let s = 20261218; for (let i = 0; i < n * n; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; g[i] = s >>> 24; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i + 1] = g[y * n + x]; d[i] = g[((y + 17) % n) * n + (x + 37) % n]; d[i + 3] = 255; }
  ntex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ntex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  fbo = []; nw = nh = 0;
}
function sizeNeb() {
  const s = Q.has('nq') ? +Q.get('nq') : NSCALE[tier], k = Math.min(1, 460 / (Math.max(W, H) * s));
  const w = Math.max(2, Math.round(W * s * k)), h = Math.max(2, Math.round(H * s * k));
  if (!gl || (w === nw && h === nh && fbo.length)) return;
  for (const f of fbo) { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); }
  nw = w; nh = h; fbo = [0, 1].map(() => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f };
  });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); fresh = true;
}
function size() {
  W = innerWidth; H = innerHeight;
  const land = W > H;
  const s = Q.has('q') ? +Q.get('q') : Math.min(devicePixelRatio || 1, TIERS[tier]);
  cv.width = Math.max(2, Math.round(W * s)); cv.height = Math.max(2, Math.round(H * s));
  sizeNeb();
  baseHy = land ? 0 : .1;
  T.hy = baseHy + hyOff; T.sun[0] = sunFrac * W / H;
  if (!started) { P.hy = T.hy; P.sun[0] = T.sun[0]; }
}
let baseHy = .1, hyOff = 0, started = false, sizeQ = 0;
const askSize = () => { if (!sizeQ) sizeQ = requestAnimationFrame(() => { sizeQ = 0; size(); }); };
addEventListener('resize', askSize);
addEventListener('orientationchange', () => { askSize(); setTimeout(askSize, 380); });
cv.addEventListener('webglcontextlost', e => e.preventDefault());
cv.addEventListener('webglcontextrestored', () => { initGL(); size(); });

const MINF = Q.has('fps') ? 1000 / +Q.get('fps') : 0;   // tests under software GL: leave the browser room between frames
let last = 0, acc = 0, nfr = 0, tsum = 0, tchk = 0, noUp = false, moving = 0;
function frame(now) {
  raf = requestAnimationFrame(frame);
  const raw = Math.min(100, now - last || 16);
  // 30 fps while nothing is changing, full rate while the seam moves
  acc += raw; last = now;
  if (acc < MINF || (moving < .002 && acc < 30)) return;
  const dt = Math.min(.1, acc / 1000); acc = 0;
  time += dt; spin += dt * .014 * P.swirl;
  const k = 1 - Math.exp(-dt * (FAST ? 12 : .95));
  moving = 0;
  for (const n in T) {
    if (Array.isArray(T[n])) for (let i = 0; i < T[n].length; i++) { const d = T[n][i] - P[n][i]; P[n][i] += d * k; moving = Math.max(moving, Math.abs(d)); }
    else { const d = T[n] - P[n]; P[n] += d * k; moving = Math.max(moving, Math.abs(d)); }
  }
  if (pulse < 1) { pulse = Math.min(1, pulse + dt * .42); moving = 1; }
  if (flash > .002) { flash *= Math.exp(-dt * 1.4); moving = 1; }
  if (ripOn && rip < 1) { rip = Math.min(1, rip + dt * (FAST ? 9 : .75)); moving = 1; }
  if (!gl || NOR || !fbo.length) return;
  const ripE = 1 - Math.pow(1 - rip, 3), glow = P.glow * (.9 + .1 * Math.sin(time * .55));
  // pass 1: the volume, a few steps per ray, jittered, blended into what was there
  const dst = fbo[1 - cur], src = fbo[cur], u = UB;
  gl.useProgram(prN); gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, nw, nh);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ntex); gl.uniform1i(u.uNoise, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(u.uHist, 1);
  gl.uniform2f(u.uRes, nw, nh); gl.uniform1f(u.uAsp, W / H);
  gl.uniform1f(u.uT, time); gl.uniform1f(u.uSpin, spin); gl.uniform1f(u.uFlash, flash); gl.uniform1f(u.uRip, ripE);
  const bump = P.ground < .01 && ripOn ? .045 * 4 * flash * (1 - flash) : 0, gT = P.gT + bump, gB = P.gB + bump * .8;
  gl.uniform1f(u.uGT, gT); gl.uniform1f(u.uGB, gB); gl.uniform1f(u.uSep, P.sep); gl.uniform1f(u.uGround, P.ground);
  gl.uniform1f(u.uHy, P.hy); gl.uniform1f(u.uGlow, glow); gl.uniform1f(u.uSeam, P.seam);
  gl.uniform1f(u.uBlend, fresh ? 1 : moving > .002 ? .4 : .14);
  gl.uniform1f(u.uSteps, Q.has('ns') ? +Q.get('ns') : NSTEPS[tier]); gl.uniform1f(u.uFrame, fcount++ % 64);
  // the camera drifts inside the cloud, very slowly; once the seam is there it holds level with it
  gl.uniform3f(u.uCam, .3 * Math.sin(time * .045) * (.35 + .65 * P.swirl), .14 * Math.sin(time * .033 + 1) * P.swirl, .3 * Math.sin(time * .021 + 2));
  gl.uniform3f(u.cLight, P.cLight[0], P.cLight[1], P.cLight[2]); gl.uniform3f(u.cZen, P.cZen[0], P.cZen[1], P.cZen[2]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  cur = 1 - cur; fresh = false;
  // pass 2: scale it up, add the world behind the seam
  gl.useProgram(prC); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dst.t); gl.uniform1i(U.uNeb, 0);
  gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform2f(U.uNRes, nw, nh);
  gl.uniform1f(U.uT, time); gl.uniform1f(U.uPulse, pulse); gl.uniform1f(U.uFlash, flash); gl.uniform1f(U.uRip, ripE);
  gl.uniform1f(U.uGT, gT); gl.uniform1f(U.uGB, gB); gl.uniform1f(U.uSep, P.sep); gl.uniform1f(U.uGround, P.ground);
  gl.uniform1f(U.uSunDef, P.sunDef); gl.uniform1f(U.uRiver, P.river); gl.uniform1f(U.uHy, P.hy); gl.uniform1f(U.uEnd, P.end);
  gl.uniform1f(U.uHaze, P.haze); gl.uniform1f(U.uCloud, P.cloud); gl.uniform1f(U.uWet, P.wet); gl.uniform1f(U.uSeam, P.seam);
  gl.uniform4f(U.uTerr, P.terr[0], P.terr[1], P.terr[2], P.terr[3]); gl.uniform4f(U.uRivS, P.rivS[0], P.rivS[1], P.rivS[2], P.rivS[3]);
  gl.uniform3f(U.uSun, P.sun[0], P.sun[1], P.sun[2]);
  gl.uniform3f(U.cLight, P.cLight[0], P.cLight[1], P.cLight[2]); gl.uniform3f(U.cHor, P.cHor[0], P.cHor[1], P.cHor[2]);
  gl.uniform3f(U.cZen, P.cZen[0], P.cZen[1], P.cZen[2]); gl.uniform3f(U.cGround, P.cGround[0], P.cGround[1], P.cGround[2]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  window.__frames = fcount;
  // ladder: drop the render size when frames run long; a steady 33 ms is low-power mode, stop at the second step
  if (!Q.has('q')) {
    tsum += raw; nfr++;
    if (now - tchk > 1500) {
      const avg = tsum / nfr; tsum = 0; nfr = 0; tchk = now;
      const steady30 = avg > 30 && avg < 37;
      if (avg > 24 && tier < TIERS.length - 1 && !(steady30 && tier >= 1)) { tier++; noUp = true; size(); }
      else if (avg < 14 && tier > 0 && !noUp) { tier--; size(); }
    }
  }
}
let raf = 0;
document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden) { last = 0; tchk = performance.now(); tsum = 0; nfr = 0; raf = requestAnimationFrame(frame); } });

// ---------------------------------------------------------------- the look of each step
const LIGHT = [ // dawn, midday, dusk, night, hour not given
  { l: [1, .80, .52], h: [.98, .74, .46], z: [.22, .42, .52], sun: [-.42, .035, .052] },
  { l: [1, .91, .72], h: [.95, .9, .78], z: [.09, .29, .5], sun: [.14, .34, .04] },
  { l: [1, .62, .30], h: [.96, .54, .25], z: [.13, .29, .40], sun: [.42, .04, .056] },
  { l: [.80, .90, .93], h: [.26, .42, .47], z: [.025, .08, .13], sun: [.3, .3, .034] },
  { l: [1, .86, .62], h: [.95, .80, .58], z: [.19, .40, .52], sun: [0, .02, .05] },
];
const GROUND = [[.10, .17, .09], [.05, .14, .09], [.21, .13, .06], [.15, .17, .19]];
const SEAS_L = [[1, 1, .95], [1, .98, .9], [1, .93, .82], [.95, .98, 1]];
const mul = (a, b) => a.map((v, i) => v * b[i]);
const TERR = { forest: [1, 0, 0, 0], sea: [0, 1, 0, 0], mountain: [0, 0, 1, 0], plain: [0, 0, 0, 1] };
const SKY = { clear: { haze: .08, cloud: .12, wet: .35 }, rain: { haze: .3, cloud: .4, wet: 1 }, mist: { haze: 1, cloud: .12, wet: .5 }, cloud: { haze: .2, cloud: 1, wet: .35 } };
const RIV = { say: [.9, .5, .32, .1], write: [1.5, 2.1, .42, -.12], move: [.6, 1.2, .2, .22], make: [1.2, 3.6, .36, -.2], draw: [1.9, .2, .46, .05], sing: [1.0, 4.4, .5, .14] };
const WAY = { high: -.1, far: -.2, deep: .16, root: 0 };
const STEP = [
  d => { const L = LIGHT[d.part]; sunFrac = L.sun[0]; set({ swirl: 0, seam: 1, glow: .2, sep: .12, gT: .03, gB: .024, cLight: mul(L.l, SEAS_L[d.season]), cHor: mul(L.h, SEAS_L[d.season]), cZen: L.z, cGround: GROUND[d.season], sun: [sunFrac * W / H, L.sun[1], L.sun[2]] }); P.gT = Math.max(P.gT, 0); P.gB = Math.max(P.gB, 0); ripOn = true; flash = 1; },
  (d, a) => set({ gT: .17, gB: .10, ground: 1, sep: 1, glow: 0, terr: TERR[a.land] }),
  (d, a) => set({ gT: .32, gB: .16, ...SKY[a.sky] }),
  () => set({ gT: .44, gB: .21, sunDef: 1 }),
  (d, a) => set({ gT: .54, gB: .26, river: 1, rivS: RIV[a.outlet] }),
  (d, a) => { hyOff = WAY[a.way]; set({ gT: .64 + hyOff * .3, gB: .30 + hyOff * .4, hy: baseHy + hyOff }); },
  () => set({ gT: .92, gB: .5, end: 1 }),
];
const go = (i, d, a) => { STEP[i](d, a); if (i) pulse = 0; };

// ---------------------------------------------------------------- words
const esc = s => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const LEAD = ['生在春天的人，心里总有东西在往外长。', '生在夏天的人，心里装得下很大的地方。', '生在秋天的人，看得远，心里要一片开阔。', '生在冬天的人，心里留着一块很静的地方。'];
const LAND = [['forest', '一片林子', '重的沉下去，成了地。<br>地上长出一片林子。'], ['sea', '一片海', '重的沉下去，汇到一处，<br>成了一片海。'], ['mountain', '连绵的山', '重的沉下去，又隆起来，<br>成了连绵的山。'], ['plain', '望不到边的平野', '重的沉下去，铺开，<br>成了望不到边的平野。']];
const skyName = (id, night) => ({ clear: '晴得通透的', rain: '雨刚停、到处发亮的', mist: '起着薄雾的', cloud: '大朵的云慢慢走的' })[id] + (night ? '夜' : '天');
const SKYS = ['clear', 'rain', 'mist', 'cloud'];
const NATURE = [
  ['grow', '认准的事，不用人推，她自己就往上长。'],
  ['warm', '她一到，场子就亮了，想冷都冷不下来。'],
  ['steady', '有她在，大家就踏实。她答应的事，没有落空过。'],
  ['sharp', '她眼光准，下手利落，该断的时候从不拖。'],
  ['deep', '她话不多，看得深，再绕的路也走得到。'],
];
const OUTLET = [['say', '说出来'], ['write', '写下来'], ['move', '动起来'], ['make', '做出点什么'], ['draw', '画下来、拍下来'], ['sing', '唱出来、弹出来']];
const WAYS = [['high', '往高处去'], ['far', '往远处去'], ['deep', '往深处去'], ['root', '在一处扎下根']];

// ---------------------------------------------------------------- flow
const ui = document.getElementById('ui'), top = document.getElementById('top'), bot = document.getElementById('bot');
let pending = null;
const pick = () => new Promise(r => { pending = r; });
bot.addEventListener('click', e => {
  const b = e.target.closest('button[data-v]');
  if (!b || b.disabled || !pending || ui.classList.contains('out')) return;
  const r = pending; pending = null; r(b.dataset.v);
});
const lines = a => a.map((h, i) => h.replace(/^<(\w+)/, `<$1 style="--i:${i}"`)).join('');
async function show(scene, topH, botH) {
  ui.classList.add('out'); await wait(460);
  document.body.dataset.scene = scene; top.innerHTML = lines(topH); bot.innerHTML = botH;
  void ui.offsetWidth; ui.classList.remove('out');
}
const opts = (list, cls = 'o') => list.map(([v, t]) => `<button class="${cls}" data-v="${v}">${t}</button>`).join('');
async function said(html, ms = 3000) { if (Q.has('said')) ms = +Q.get('said'); await show('said', [`<p class="q">${html}</p>`], ''); await wait(ms); }

function birthForm() {
  const now = new Date().getFullYear();
  let ys = ''; for (let y = now; y >= 1930; y--) ys += `<option${y === 1998 ? ' selected' : ''}>${y}</option>`;
  let ms = '<option value="">月</option>'; for (let m = 1; m <= 12; m++) ms += `<option value="${m}">${m} 月</option>`;
  const hs = '<option value="">几点出生（可不填）</option>' + A.HOURS.map((h, i) => `<option value="${i}">${h[0]}　${h[1]}</option>`).join('');
  const ps = '<option value="">出生地（可不填）</option>' + A.PLACES.map(p => `<option>${p}</option>`).join('');
  return `<div class="form"><div class="row"><select id="by" aria-label="年">${ys}</select><select id="bm" aria-label="月">${ms}</select><select id="bd" aria-label="日"><option value="">日</option></select></div>
<div class="row opt"><select id="bh" aria-label="几点出生">${hs}</select><select id="bp" aria-label="出生地">${ps}</select></div>
<button class="go" id="ok" data-v="ok" disabled>就是这一天</button></div>`;
}
function wireBirth() {
  const by = bot.querySelector('#by'), bm = bot.querySelector('#bm'), bd = bot.querySelector('#bd'), ok = bot.querySelector('#ok');
  const days = () => {
    const n = bm.value ? A.daysIn(+by.value, +bm.value) : 31, cur = +bd.value;
    let h = '<option value="">日</option>'; for (let d = 1; d <= n; d++) h += `<option value="${d}"${d === cur ? ' selected' : ''}>${d} 日</option>`;
    bd.innerHTML = h; ok.disabled = !(bm.value && bd.value);
  };
  by.onchange = bm.onchange = days; bd.onchange = () => { ok.disabled = !(bm.value && bd.value); };
  days();
}
function readDay(y, m, d, slot) {
  const t = A.termOf(y, m, d);
  return { term: t.name, since: t.since, words: A.dayWords(t), season: A.season(t.k), part: A.part(slot), key: A.key(y, m, d) };
}

async function run() {
  await show('open', ['<h1>一切还没有定。</h1>', '<p>没有天，没有地，<br>也还没有你。</p>'], '<button class="go" data-v="go">从我出生那天说起</button>');
  await pick();
  await show('birth', ['<p class="q">你是哪一天来的？</p>', '<p class="s">这一件，是早就定下的。</p>'], birthForm());
  wireBirth();
  await pick();
  const v = id => bot.querySelector(id).value;
  const birth = { y: +v('#by'), m: +v('#bm'), d: +v('#bd'), slot: v('#bh') === '' ? null : +v('#bh'), place: v('#bp') || null };
  const day = readDay(birth.y, birth.m, birth.d, birth.slot), a = {};
  const hr = birth.slot == null ? null : A.HOURS[birth.slot], night = day.part === 3;
  started = true;
  ui.classList.add('out'); await wait(500);
  go(0, day, a);
  await wait(1500);
  await show('seam', [`<p class="date">${birth.y} 年 ${birth.m} 月 ${birth.d} 日</p>`, `<h2>${day.words}${hr ? '，' + hr[0] : ''}。</h2>`,
    `<p>${hr ? hr[2] + '的时候' : '就在这一天'}，你来了。<br>混沌从这里，裂开第一道光。</p>`], '<button class="go" data-v="go">看它开出什么</button>');
  await pick();

  // 1 the ground: what she longs to see
  await show('q1', [`<p>${LEAD[day.season]}</p>`, '<p class="q">光照进来，<br class="pb">你最想先看见的是——</p>'], opts(LAND));
  a.land = await pick(); go(1, day, a);
  await said(LAND.find(l => l[0] === a.land)[2]);

  // 2 the sky: a guess from the day, she nods or corrects
  const guess = SKYS[(day.key + day.season) % 4];
  const when = A.SEASON[day.season] + (hr ? hr[0] : '');
  await show('q2', ['<p>清的要升上去，成你的天。</p>', `<p class="quote">你像${when}，<br class="pb">${skyName(guess, night)}。</p>`], opts([['yes', '是，就是这样'], ['no', '更像别的']]));
  a.sky = guess;
  if (await pick() === 'no') {
    await show('q2b', [`<p class="q">那你更像${when}——</p>`], opts(SKYS.filter(s => s !== guess).map(s => [s, skyName(s, night)]), 'w'));
    a.sky = await pick();
  }
  go(2, day, a);
  await said(`清的升上去，成了天。<br>${skyName(a.sky, night)}，是你的。`);

  // 3 the light: her nature, read from the day
  const nat = NATURE[day.key];
  await show('q3', [`<p>${day.words}来的人，朋友常这样说她：</p>`, `<p class="quote">「${nat[1]}」</p>`], opts([['yes', '是我'], ['no', '不太像']]));
  a.nature = nat[0];
  if (await pick() === 'no') {
    await show('q3b', ['<p class="q">那哪一句更像你？</p>'], opts(NATURE.filter(n => n !== nat).map(n => [n[0], n[1]]), 'w'));
    a.nature = await pick();
  }
  go(3, day, a);
  await said(`光定下来了。<br>${night ? '月亮' : '太阳'}挂在哪儿，脾气随你。`);

  // 4 the river: where the drive goes
  await show('q4', ['<p>你身上有股闲不住的劲儿，<br class="pb">总得找个出口。</p>', '<p class="q">它最常从哪儿出去？</p>'], opts(OUTLET));
  a.outlet = await pick(); go(4, day, a);
  await said('那股劲有了去处：<br>一条河，从天边流到你脚下。');

  // 5 the direction: what she wants
  await show('q5', ['<p>天有了，地有了，只差方向。</p>', '<p class="q">往后，你更想——</p>'], opts(WAYS));
  a.way = await pick(); go(5, day, a);
  await said('方向定了。', 2200);

  // name
  await show('nick', ['<p>这片天地是你的了。</p>', '<p class="q">朋友们平时怎么叫你？</p>'],
    '<input type="text" id="nick" maxlength="12" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="昵称"><button class="o" data-v="ok">就叫这个</button><button class="o plain" data-v="skip">跳过</button>');
  const inp = bot.querySelector('#nick');
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); bot.querySelector('[data-v=ok]').click(); } });
  const how = await pick();
  const nick = how === 'ok' ? inp.value.trim().slice(0, 12) : '';
  inp.blur();
  const out = { v: 3, birth, day, answers: a, nick: nick || null, at: new Date().toISOString() };
  try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) {}

  ui.classList.add('out'); await wait(400);
  go(6, day, a);
  await wait(1800);
  await show('end', [`<h1>${nick ? esc(nick) + '的' : '她的'}天地，开了。</h1>`, `<p>${day.words}，<br class="pb">就定下的样子。</p>`], '<button class="go" data-v="go">走进去</button>');
  const leave = async () => { document.getElementById('veil').classList.add('on'); await wait(1100); location.href = '../'; };
  await Promise.race([pick(), wait(STAY ? 1e9 : 9000)]);
  leave();
}

// ---------------------------------------------------------------- phone manners
document.addEventListener('touchmove', e => { if (!e.target.closest('select,input')) e.preventDefault(); }, { passive: false });
for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
if (window.visualViewport) {
  const vv = visualViewport, fit = () => {
    const kb = innerHeight - vv.height - vv.offsetTop > 120;
    ui.style.height = kb ? vv.height + 'px' : ''; ui.style.top = kb ? vv.offsetTop + 'px' : ''; ui.style.bottom = kb ? 'auto' : '';
    ui.style.paddingTop = kb ? '14px' : ''; ui.style.paddingBottom = kb ? '12px' : '';
  };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
}

// look-dev: ?st=N shows step N at once, b=y-m-d-slot, a=land,sky,outlet,way
function debug(n) {
  const b = (Q.get('b') || '1995-3-10-6').split('-').map(Number), aa = (Q.get('a') || 'forest,clear,say,root').split(',');
  const d = readDay(b[0], b[1], b[2], isNaN(b[3]) ? null : b[3]), a = { land: aa[0], sky: aa[1], outlet: aa[2], way: aa[3] };
  started = true;
  for (let i = 0; i <= n; i++) go(i, d, a);
  snap(); if (Q.has('flash')) flash = +Q.get('flash'); if (Q.has('rip')) rip = +Q.get('rip'); if (Q.has('pulse')) pulse = +Q.get('pulse');
}

initGL(); size();
window.__ob = { P, T };
raf = requestAnimationFrame(frame);
if (Q.has('st')) { if (+Q.get('st') >= 0) debug(+Q.get('st')); document.body.dataset.scene = 'debug'; }
else run();
