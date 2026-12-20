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
// buffer: few steps per ray, jittered, blended over time, noise read from a baked 3D texture. FRAG scales it up and puts
// the seam, the world behind it and the ground on top. The work per frame is set by a ladder that follows real frame times.
const NEB = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform vec2 uRes;
uniform sampler3D uVol;
uniform sampler2D uHist;
uniform float uT,uSpin,uGT,uGB,uSep,uGround,uHy,uGlow,uSeam,uRip,uBlend,uSteps,uFrame,uAsp,uFlash,uLin;
uniform vec3 uCam,cLight,cZen;
out vec4 oC;
const float F=1.7,ZC=3.2;
const vec3 C=vec3(0.,0.,ZC);
// uVol is baked once at start (64 cubed, tiles): r = four layers of noise, g = the first two of them, b = two mid layers, a = one slow layer
// how far the gas is pushed off the seam plane here (up, down) and whether the tear has reached this far sideways
vec3 gapW(vec3 pos){
  if(uGT<=0.&&uGB<=0.)return vec3(0.);
  float z=max(pos.z,.3);
  float xs=pos.x/z*F,xn=abs(xs)/uAsp;
  float f=1.+2.2*clamp(1.-z/ZC,0.,1.);
  float rag=.08+1.9*textureLod(uVol,vec3(pos.x*.25,.37,pos.z*.283),0.).b;rag=mix(rag,.7+.3*rag,smoothstep(.05,.3,uGT));
  float a=uRip*uAsp;
  float lat=1.-smoothstep(a*.7,a*1.7+.06,abs(xs));
  float tap=mix(pow(max(1.-xn*xn*.95,0.),1.6),1.-.55*xn*xn,smoothstep(.02,.16,uGT));
  return vec3(max(vec2(uGT,uGB),0.)*f*rag*tap*lat*z/F,lat);
}
vec3 frame(vec3 q){return vec3(dot(q,vec3(.9,-.436,0.)),dot(q,vec3(.301,.622,-.723)),dot(q,vec3(.315,.651,.691)));}
float gArm;
float shape(vec3 d){
  float r=length(d.xz),h=d.y;
  float th=atan(d.z,d.x)+uSpin,lr=log(r*1.8+.1);
  float ph=3.*th-5.1*lr+1.3*sin(th-1.4*lr+.6);
  float arm=.5+.5*cos(ph);arm=arm*arm*arm*(.55+.45*cos(th-2.1*lr+2.));
  float env=exp(-h*h/(.03+.05*r*r))*exp(-r*.5)*(1.+.3*cos(th-1.));
  gArm=env*pow(.5+.5*cos(ph+1.1),3.);
  return env*(.04+1.6*arm)*3.2+.1*exp(-dot(d,d)*.05)+1.6*exp(-dot(d,d)*2.6);
}
vec3 ncoord(vec3 d){float c=cos(uSpin),s=sin(uSpin);return vec3(c*d.x-s*d.z,d.y*1.5,s*d.x+c*d.z);}
float dens(vec3 pos,vec3 gw,out float dust,out float lip){
  float lat=gw.z,ys=pos.y>0.?pos.y-gw.x:-pos.y-gw.y;
  lip=max(ys,0.);dust=0.;
  if(ys<0.)return 0.;
  float gk=min(1.,(pos.y>0.?uGT:uGB)*60.);gk=max(gk,0.)*lat;
  float edge=mix(1.,smoothstep(0.,.03,ys)*(1.+mix(2.2,.8,uSep)*exp(-ys*6.)),gk);
  vec3 d=frame(vec3(pos.x,sign(pos.y)*ys,pos.z)-C);
  float b0=shape(d);
  if(b0<.012)return 0.;
  float ga=gArm;
  vec3 dn=ncoord(d);
  vec4 lo=textureLod(uVol,dn*.2167+vec3(.57,.21,.13),0.);
  float b=b0*(.28+1.25*smoothstep(.3,.62,lo.a));dn+=.5*(lo.g-.5)*vec3(1.,-.7,.8);
  float n=textureLod(uVol,dn*.9+vec3(0.,uT*.005,0.),0.).r;
  float ridge=1.-abs(2.*lo.b-1.);
  // the core always keeps some gas round it and no dust lane right across it, whatever the noise does there
  float core=exp(-dot(d,d)*2.2);
  dust=(b*.5+ga*2.+.045)*smoothstep(.6,.92,ridge)*2.4*mix(1.,smoothstep(0.,.03,ys),gk)*(1.-uSep)*(1.-.85*core);
  return min(max(b,b0*core*.8),1.6)*max(smoothstep(.47,.6,n),.55*core)*4.5*edge;
}
float densLo(vec3 pos,vec3 gw){
  float ys=pos.y>0.?pos.y-gw.x:-pos.y-gw.y;
  if(ys<=0.)return 0.;
  vec3 d=frame(vec3(pos.x,sign(pos.y)*ys,pos.z)-C);
  return min(shape(d),1.6)*smoothstep(.45,.62,textureLod(uVol,ncoord(d)*.9+vec3(0.,uT*.005,0.),0.).g)*4.5;
}
void main(){
  vec2 fc=gl_FragCoord.xy;
  // interleaved gradient noise, moved along a golden-ratio sequence each frame: the grain averages out over a few frames
  float bn=fract(fract(52.9829189*fract(dot(fc,vec2(.06711056,.00583715))))+uFrame*.61803399);
  vec2 jit=vec2(fract(uFrame*.7548),fract(uFrame*.5698))-.5;
  vec2 uv=(fc+jit)/uRes;vec2 p=(uv-.5)*2.;p.x*=uAsp;
  float y=p.y-uHy;
  vec3 ro=uCam,rd=normalize(vec3(p.x,y,F));
  // the far end of the tear: the world stands there
  float tc=(ZC-ro.z)/rd.z;vec3 pc=ro+rd*tc;vec3 gc=gapW(pc);
  float gg=pc.y>0.?gc.x:gc.y;
  float s=(1.-smoothstep(gg*mix(1.,.8,smoothstep(.05,.2,gg))-.002,gg*mix(1.,1.3,smoothstep(.05,.2,gg))+.035,abs(pc.y)))*step(.0002,gg);
  // steps are short where the ray passes the core, where nearly all the light is, and lengthen away from it
  // (an exact change of variable, so the sum stays right at any step count)
  float n=uSteps,T0=.3,T1=8.6,tm=dot(C-ro,rd),wa=.2+.35*length(ro+rd*tm-C),wb=.3;
  float s0=-log(1.+wb*(tm-T0)/wa)/wb,ds=(log(1.+wb*(T1-tm)/wa)/wb-s0)/n,dt,t;
  vec3 col=vec3(0.);float T=1.,Tc=-1.;
  vec3 alb=mix(vec3(1.,.78,.5),mix(vec3(.72,.8,.84),cZen*1.6,.35),uSep);
  vec3 amb=mix(vec3(.05,.032,.02),cZen*.4+.04,uSep);
  for(int i=0;i<32;i++){
    if(float(i)>=n||T<.012)break;
    float sw=s0+(float(i)+bn)*ds,ew=exp(wb*abs(sw));
    t=tm+sign(sw)*wa/wb*(ew-1.);dt=wa*ew*ds;
    vec3 pos=ro+rd*t;
    if(Tc<0.&&t>=tc)Tc=T;
    float keep=t>=tc?1.-s:1.;
    vec3 gw=gapW(pos);
    float du,lip;float g=dens(pos,gw,du,lip);
    g*=smoothstep(.5,2.4,t);du*=smoothstep(.4,1.8,t);
    if((g+du)*keep>.003){
      vec3 tC=C-pos;float rc=length(tC);vec3 ld=tC/rc;
      float sh=exp(-densLo(pos+ld*.28,gw)*1.05-du*1.2);
      vec3 Lc=vec3(1.,.85,.6)*uGlow*5.4/(pow(rc,2.)+.1)*exp(-rc*vec3(.3,.48,.8));
      float ph=1.+1.6*pow(max(dot(rd,ld),0.),6.);
      float dz=pos.z-ZC;
      vec3 Ls=cLight*uSeam*gw.z*exp(-lip*2.4)*(.35+1.5/(1.+dz*dz*.6))*(1.+2.*uFlash)*mix(exp(-dz*dz*.55),1.,smoothstep(.0,.1,max(uGT,uGB)));
      vec3 S=g*alb*(Lc*sh*ph+Ls)+g*mix(amb,mix(vec3(.02,.05,.062),amb,uSep),smoothstep(1.,3.2,rc));
      float sig=g*1.1+du*7.;
      float a=exp(-sig*dt);
      col+=T*S*(1.-a)/max(sig,.001)*keep;
      T*=mix(1.,a,keep);
    }
  }
  if(Tc<0.)Tc=T;
  vec3 oc=C-ro;float d2=dot(oc,oc)-pow(dot(oc,rd),2.);
  col+=vec3(1.,.82,.55)*uGlow*.03/(d2+.012)*Tc;
  // the buffer holds light itself (half floats) so that frames average as light; only without float targets is it packed into 8 bits
  vec4 o=uLin>.5?vec4(min(col,vec3(6.)),Tc*s):vec4(sqrt(1.-exp(-col*1.5))+(bn-.5)/255.,Tc*s);
  oC=mix(texture(uHist,fc/uRes),o,uBlend);
}`;
const FRAG = `
precision highp float;
uniform vec2 uRes,uNRes;
uniform sampler2D uNeb,uPt;
uniform float uPtOn,uBl,uBk;
uniform float uT,uGT,uGB,uSep,uGround,uSunDef,uRiver,uHy,uPulse,uEnd,uHaze,uCloud,uWet,uSeam,uFlash,uRip,uLin;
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
// the volume buffer is small; it is scaled up with a cubic B-spline (four bilinear reads), which leaves no blocks or diamonds
vec4 neb(vec2 uv){
  vec2 st=uv*uNRes-.5,i=floor(st),f=st-i,f2=f*f,f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3;
  vec2 g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/uNRes,b=(i+1.5+w3/g1)/uNRes;
  return g0.y*(g0.x*texture2D(uNeb,a)+g1.x*texture2D(uNeb,vec2(b.x,a.y)))+g1.y*(g0.x*texture2D(uNeb,vec2(a.x,b.y))+g1.x*texture2D(uNeb,b));
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;
  vec2 p=(uv-.5)*2.;p.x*=asp;
  float y=p.y-uHy;
  float open=clamp(uGT/.6,0.,1.);
  // the volume, scaled up
  vec4 N=neb(uv);
  vec3 nb=N.rgb;if(uLin<.5){nb*=nb;nb=-log(1.-min(nb,vec3(.996)))/1.5;}
  float vis=N.a;
  float lum=dot(nb,vec3(.3,.5,.2));
  // a few grains of light caught in the dust
  vec2 sc=gl_FragCoord.xy*(330./uRes.y)/6.;vec2 gi=floor(sc);float h=hash(gi);
  float dd=length(fract(sc)-(.25+.5*vec2(hash(gi+3.1),hash(gi+7.7))))*6.;
  if(h>.965&&uSep<.999){
    float st=exp(-dd*dd*2.6)*(.55+.45*sin(uT*(.6+h*2.)+h*60.))*pow(hash(gi+1.7),3.);
    nb+=vec3(1.,.9,.72)*st*smoothstep(.012,.1,lum)*(1.-smoothstep(.3,.9,lum))*(1.-uSep)*(1.-vis)*2.2;
  }
  float a=uRip*asp;
  float lat=1.-smoothstep(a*.7,a*1.7+.06,abs(p.x));
  float up=smoothstep(-.04,.04,y);
  vec2 sd=vec2(p.x-uSun.x,y-uSun.y);float sl=length(sd);
  if(uSunDef*uSeam>.002){
    float rays=pow(noise(vec2(atan(sd.y,sd.x)*5.,uT*.04+2.)),3.)*exp(-sl*1.3)*uSunDef*uSeam;
    nb+=cLight*rays*.3*mix(1.,up,uGround)*(1.-vis);
  }
  // what shows through
  vec3 world;float glit=0.;vec3 refl=vec3(0.);
  if(y>=0.){world=vis>.002?scene(p.x,y):vec3(0.);}
  else if(vis<=.002&&uGround<=.001){world=vec3(0.);}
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
  float early=1.-smoothstep(0.,.12,uGT),gxw=exp(-p.x*p.x*3./(asp*asp));
  vec3 col=nb+(world*mix(1.,.2+.8*gxw,early)+cLight*early*(.25+1.6*gxw))*vis;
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
  // the points of light, and their bloom from the smaller copies of the same picture
  if(uPtOn>.002){
    vec3 pt=texture2D(uPt,uv).rgb;
    vec3 bl=texture2D(uPt,uv,1.5+uBl).rgb*.4+texture2D(uPt,uv,3.+uBl).rgb*.35+texture2D(uPt,uv,4.5+uBl).rgb*.3+texture2D(uPt,uv,6.+uBl).rgb*.3;
    col+=(pt+bl*.5*uBk)*uPtOn;
  }
  float gx=exp(-p.x*p.x*1.6/(asp*asp));
  if(uSeam*(1.-open)>.002)col+=cLight*(exp(-abs(y)*mix(16.,40.,open))*.4+exp(-abs(y)*4.5)*.2*gx)*uSeam*(1.-open)*lat;
  if(uFlash>.002)col+=cLight*uFlash*(exp(-abs(y)*9.)*1.1+exp(-(y*y*5.+p.x*p.x*2.2))*.4)*lat;
  float pw=abs(y)-uPulse*1.5;
  if(uPulse<.999)col+=cLight*exp(-pw*pw*40.)*(1.-uPulse)*.28;
  if(uEnd>.002)col+=cLight*exp(-abs(y)*3.2)*.16*uEnd;
  col*=1.-.42*smoothstep(.56,1.,uv.y)*uSeam*(1.-.4*uEnd);
  col*=1.-.38*pow(length(uv-.5)*1.25,2.5);
  col=1.-exp(-col*1.5);
  col+=(hash(gl_FragCoord.xy+fract(uT))-.5)/128.;
  gl_FragColor=vec4(col,1.);
}`;


// The opening: a few hundred thousand points of light in the same space as the volume (same camera, same disc, same arms).
// Nothing is simulated: where a point is follows from four random numbers and the time, so any count costs one draw call.
// Disc and arm points drift inward along the arms, a bulge turns round the core, streamers ride tilted orbits and a wide
// halo gives depth; points off the focal distance swell into soft discs. A second call draws some of them again as lines
// through where they were over the last seconds, six points along the real path: the light trails.
const PVS = `#version 300 es
precision highp float;
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;   // where this point stands in the mountain: x, height, depth, how bright that spot of the picture is
uniform float uFlow,uSpin,uAsp,uHy,uPx,uK,uMin,uGather,uSeam,uGT,uGB,uPulse,uLine,uBright,uFlash,uT,uFade,uForm;
uniform vec3 uCam;
uniform vec4 uPoke[6];
uniform vec2 uPokeV[6];
uniform vec2 uOff;
out vec4 vC;out float vH;
const float F=1.7,ZC=3.2;
float hh(float x){return fract(sin(x*91.345+a.w*37.71)*43758.5453);}
vec3 unframe(vec3 d){return d.x*vec3(.9,-.436,0.)+d.y*vec3(.301,.622,-.723)+d.z*vec3(.315,.651,.691);}
float gZo,gSh,gUf;
vec3 place(float lag,out float kind,out float rr,out float fade){
  float k=a.w;vec3 d;fade=1.;
  if(k<.56){
    float x=fract(a.x-(uFlow-lag*13.)*.006*(.6+.8*hh(1.)));
    // five arms, none like another: where it starts round the core, how tightly it winds, where it begins and ends, how wide
    float s=a.y,arm,u,wd;vec4 A;
    if(s<.27){arm=0.;u=s/.27;A=vec4(0.,1.75,.2,3.1);wd=1.;}
    else if(s<.49){arm=1.;u=(s-.27)/.22;A=vec4(2.1,1.3,.3,2.3);wd=.7;}
    else if(s<.71){arm=2.;u=(s-.49)/.22;A=vec4(4.3,2.25,.58,2.7);wd=1.3;}
    else if(s<.87){arm=3.;u=(s-.71)/.16;A=vec4(4.4,1.5,.8,3.2);wd=.55;}
    else{arm=4.;u=(s-.87)/.13;A=vec4(1.2,2.7,1.05,2.6);wd=.85;}
    float r=A.z+(A.w-A.z)*pow(x,1.3);
    float g=(u+hh(2.)+hh(3.))/1.5-1.;g*=abs(g)+.3;
    // an arm is broken along its length: knots, and stretches where it thins out and its stars scatter
    float cl=smoothstep(-.55,.35,sin(r*4.7+arm*2.1)+.7*sin(r*11.3+arm*5.)+.4*sin(r*1.9+arm*3.3));
    float wid=(k<.17?.2:k<.4?.6:1.6)*wd*mix(2.1,1.,cl);
    float ang=A.y*log(r*1.8+.1)-uSpin+A.x+.22*sin(r*2.3+arm*1.7)+g*wid*(.55+.5/(.4+r));
    // some of each arm peels off part way out as a spur with a different winding
    float rb=mix(A.z,A.w,.32+.3*fract(arm*.37+.2));
    if(hh(11.)<.34&&r>rb)ang-=(arm==1.||arm==3.?-1.1:.95)*log(r/rb)*(1.+.5*g);
    r*=1.+.2*cos(ang+uSpin-1.);
    float y=(hh(4.)+hh(5.)-1.)*(.035+.075*r);
    d=vec3(r*cos(ang),y,r*sin(ang));
    d+=.035*sin(vec3(a.z*40.,a.x*31.,a.y*23.)+(uT-lag*13.)*vec3(.31,.27,.36));
    kind=k<.4?0.:.5;fade=smoothstep(0.,.05,x)*smoothstep(1.,.86,x)*(k<.4?.35+.9*cl:1.);
  }else if(k<.66){
    // clusters between the arms: a few dozen knots of stars, each its own size, turning with the disc
    float ci=floor(a.y*28.),h1=fract(sin(ci*12.9898+1.)*43758.5),h2=fract(sin(ci*78.233+2.)*24634.6),h3=fract(sin(ci*39.34+3.)*9631.7);
    float rc=.45+2.5*h1,th=h2*6.28318-uSpin*(.8+.4*h3);
    float cz=a.z*2.-1.,sz=sqrt(1.-cz*cz),t2=fract(a.y*28.)*6.28318;
    float sr=(.035+.2*h3*h3)*pow(a.x,.85);
    d=vec3(rc*cos(th),(h3-.5)*.14*rc,rc*sin(th))+sr*vec3(sz*cos(t2),cz*.7,sz*sin(t2));
    d+=.02*sin(vec3(a.z*40.,a.x*31.,a.y*23.)+(uT-lag*13.)*vec3(.31,.27,.36));
    kind=.5;fade=.25+.6*h2;
  }else if(k<.8){
    // the core is not a ball: a short lopsided bar with three unequal knots beside it
    float r=.03+.5*pow(a.x,1.9);
    float th=a.y*6.28318+(uFlow-lag*.8)*.22/(.12+r),cz=a.z*2.-1.,sz=sqrt(1.-cz*cz);
    d=r*vec3(sz*cos(th),cz*.5,sz*sin(th));
    float b0=.9-uSpin;vec3 e=vec3(cos(b0),0.,sin(b0)),f=vec3(-e.z,0.,e.x);
    float kn=hh(13.);
    if(hh(12.)<.36){
      vec3 c=kn<.45?.25*e+.13*f:kn<.8?-.36*e-.08*f:-.05*e+.3*f;c.y=(kn-.5)*.08;
      d=c+d*(kn<.45?.42:kn<.8?.6:.3);
    }else d+=e*(max(dot(d,e),0.)*1.1+.05)+f*max(dot(d,f),0.)*.35;
    kind=1.;
  }
  // dark lanes wind through disc and core on their own spiral, cutting across the arms
  if(k<.8){
    float rd=length(d.xz),sl=atan(d.z,d.x)+uSpin-2.05*log(rd*1.8+.1);
    float dl=abs(sin(sl*1.5+1.1*sin(sl+1.)+.8*sin(rd*2.9)));
    fade*=mix(.07,1.,smoothstep(.02,.17,dl));
  }
  if(k<.8){}
  else if(k<.87){
    float r=.45+3.1*a.x;
    float w=.5/pow(r,1.5),th=a.y*50.+uFlow*w-lag*min(.5,w*4.5);
    float inc=(a.z-.5)*(a.z-.5)*sign(a.z-.5)*1.8,nd=hh(6.)*6.28318;
    vec3 o=r*vec3(cos(th),0.,sin(th));
    o=vec3(o.x,-o.z*sin(inc),o.z*cos(inc));
    d=vec3(o.x*cos(nd)-o.z*sin(nd),o.y,o.x*sin(nd)+o.z*cos(nd));kind=2.;
  }else{
    float r=.9+4.4*pow(a.x,.75);
    float cz=a.z*2.-1.,sz=sqrt(1.-cz*cz),th=a.y*6.28318-(uFlow-lag*4.)*.02;
    d=r*vec3(sz*cos(th),cz*.8,sz*sin(th));kind=3.;
  }
  // the same cloud again and again at other sizes, one inside the other (seven shells, .8 to 3 times): the camera sits
  // among the outer ones. The shells drift away from the eye, the wide ones fastest, and come round to the front again.
  float sh=hh(20.),S=1.,w=.06;
  if(k>=.87){S=1.;w=.8;}
  else if(sh<.4){}
  else if(sh<.49){S=.8;w=.12;}
  else if(sh<.61){S=1.3;w=.3;}
  else if(sh<.72){S=1.6;w=.45;}
  else if(sh<.82){S=1.9;w=.6;}
  else if(sh<.92){S=2.5;w=.8;}
  else{S=3.;w=1.;}
  float u=fract(hh(21.)+(uT-lag*13.)*.012*(.4+.6*w));
  gZo=(u-.42)*7.5*w;gSh=S;
  gUf=smoothstep(0.,.1,u)*smoothstep(1.,.84,u);fade*=gUf;
  d*=S;
  rr=length(d);
  return d;
}
void main(){
  float kind,rr,fade,tw=b.w;vec3 tb=b.xyz;
  float lag=uLine>.5?float(gl_VertexID)*.2:0.;
  vec3 d=place(lag,kind,rr,fade);
  // after the button: everything draws in toward the core
  d*=mix(1.,kind>2.5?.86:.62,uGather*(1.-.5*uSeam));
  vec3 pos=vec3(0.,0.,ZC)+unframe(d);
  pos.z+=gZo*(1.-uSeam);
  // her mountain: every point but the far halo has a place in it. The picture is repeated at the seven sizes about the foot
  // of the road (so the road stays one straight line through all of them), the wide copies nearer the eye. A point leaves
  // when its turn comes, is thrown wide and falls into place.
  float fe=0.;
  if(uForm>.0005&&kind<2.5){
    float f=clamp((uForm-lag*.05)*1.6-hh(22.)*.6,0.,1.);fe=f*f*f*(f*(f*6.-15.)+10.);
    float Sf=1.+(gSh-1.)*.42;
    vec3 tg=vec3(tb.x*1.25*Sf,tb.y*1.45*Sf-.78,ZC+tb.z*.22*(1.-.7*tw)-(gSh-1.)*.75+gZo*.3);
    vec3 nn=normalize(vec3(hh(23.),hh(24.),hh(25.))-.5);
    pos=mix(pos,tg,fe)+nn*sin(3.14159*fe)*(.35+.9*hh(26.));
  }
  // the tear: the points are pressed flat against the two lips and thrown out sideways along them
  if(uSeam>.001){
    float g=(pos.y>0.?max(uGT,0.):max(uGB,0.))*(1.+2.2*clamp(1.-pos.z/ZC,0.,1.))*max(pos.z,.3)/F;
    pos.y=sign(pos.y)*(abs(pos.y)*(1.-.82*uSeam)+g*1.15+.004*uSeam);
    pos.x*=1.+1.5*uSeam;
  }
  vec3 q=pos-uCam;
  if(q.z<.12){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;vC=vec4(0.);vH=0.;return;}
  vec2 s=vec2(q.x,q.y)/q.z*F;s.y+=uHy;
  // the finger: points near it are pushed off, swung round it and dragged along with it; near points move most
  vec2 s0=s;float pd=clamp(2.8/q.z,.6,1.6);
  for(int i=0;i<6;i++){
    vec4 k=uPoke[i];if(k.z<.003)continue;
    vec2 v=s-k.xy;float dd=dot(v,v),f=k.z*exp(-dd*24.)*pd;
    if(kind>.75&&kind<1.5)f*=.3;
    float an=f*1.15,ca=cos(an),sa=sin(an);
    v=vec2(ca*v.x-sa*v.y,sa*v.x+ca*v.y);
    s=k.xy+v+v/sqrt(dd+.004)*.075*f+uPokeV[i]*.045*f;
  }
  vec2 o=s-s0;
  gl_Position=vec4(s.x/uAsp+uOff.x,s.y+uOff.y,0.,1.);
  float h=hh(7.),big=pow(hh(8.),14.);
  float zf=ZC-uCam.z;
  float raw=uPx*((.62+2.6*big)*3./q.z+abs(1./q.z-1./zf)*(kind>2.5?10.:3.5));
  // raw and sz are real canvas pixels. rawR and szR are what the same point measured on the canvas the look was made on
  // (1.5 to a CSS pixel): its light is worked out there and then spread over the pixels it really covers, so a sharper
  // canvas shows the same picture with finer points, not a dimmer or a brighter one
  float rawR=raw/uK,szR=clamp(rawR,1.,uPx/uK*26.);
  float sz=clamp(raw,uMin,uPx*26.);
  gl_PointSize=sz;
  // colour: amber out in the disc, pale gold nearer the core, white for the brightest, a few cold blue ones
  float hc=hh(9.);
  vec3 col=mix(vec3(1.,.5,.2),vec3(1.,.76,.44),smoothstep(2.6,.5,rr));
  col=mix(col,vec3(1.,.95,.86),pow(hc,3.)*.9);
  float blue=step(kind<.25?.9:kind>2.5?.72:.96,hh(10.));
  col=mix(col,vec3(.5,.74,1.),blue);
  float bw=tw;
  float b=.05+3.2*pow(h,6.)+5.*big;
  float b0=b;
  if(kind<.25)b*=a.w<.17?.34:.42;else if(kind<.75)b*=.42;else if(kind<1.5){b*=.2;col=mix(vec3(1.,.8,.5),vec3(1.,.96,.88),hc);}
  else if(kind<2.5)b*=1.5;else b*=.55*min(1.,3.5/(q.z*q.z)+.25);
  b*=fade;
  // in the mountain: the road and the house are pale and bright, the slopes amber and thin; the copies round it are fainter
  if(fe>0.){
    float on=gSh==1.?1.:mix(.55,.12,smoothstep(.5,.7,bw));   // the copies carry the slopes and the tree line, hardly the road and the house
    b=mix(b,b0*gUf*on*(.14+1.*bw*bw),fe);
    col=mix(col,mix(mix(vec3(1.,.55,.24),vec3(1.,.8,.5),smoothstep(.15,.6,bw)),vec3(1.,.95,.84),smoothstep(.7,.95,bw)),fe*(1.-blue));
  }
  // the pulse: a ring of light running out from the core through everything
  float pr=rr-uPulse;
  b*=1.+(kind>.25&&kind<.75?5.:kind<.25?2.2:4.)*exp(-pr*pr*30.)*max(0.,1.-uPulse*.24)*(1.-fe);
  b*=1.+4.*min(length(o),.5)+3.*uFlash;
  float e=b*uBright*uFade*min(rawR,1.)*min(rawR,1.)/pow(szR,1.25);
  vH=szR>6.?1.:0.;
  float shR=szR>1.5?mix(.39,.61,vH):1.,sh=sz>1.5?mix(.39,.61,vH):1.;
  if(uLine<.5)e*=szR*szR*shR*uK*uK/(sz*sz*sh);else e*=uMin;   // uMin, for a line: the canvas scale over the number of times the line is drawn side by side
  if(uLine>.5)e*=(1.-lag)*(1.-uSeam)*(kind>2.5?0.:kind>1.5?.55*smoothstep(1.3,2.6,q.z):kind>.75?0.:.4);
  vC=vec4(col*e,sz);
}`;
const PFS = `#version 300 es
precision highp float;
uniform float uLine;
in vec4 vC;in float vH;out vec4 oC;
void main(){
  float f=1.;
  if(uLine<.5&&vC.a>1.5){vec2 c=gl_PointCoord-.5;float r2=dot(c,c)*4.;f=smoothstep(1.,vH>.5?.55:.0,r2);}
  oC=vec4(vC.rgb*f,1.);
}`;

// current values ease toward targets; the look of every step is just a set of targets
const P = {
  gT: -.05, gB: -.05, swirl: 1, sep: 0, ground: 0, sunDef: 0, river: 0, hy: .1, end: 0, haze: .3, cloud: .15, wet: .35, glow: 1, seam: 0, gather: 0, pt: 1,
  terr: [0, 0, 0, 0], rivS: [1.1, 0, .35, 0], sun: [0, .02, .05], cLight: [1, .84, .6], cHor: [.95, .78, .55], cZen: [.2, .4, .5], cGround: [.1, .13, .1],
};
const T = JSON.parse(JSON.stringify(P));
let pulse = 1, flash = 0, time = +(Q.get('t') || 0), spin = time * .04, sunFrac = 0, rip = 0, ripOn = false;
const set = o => { for (const k in o) T[k] = Array.isArray(o[k]) ? o[k].slice() : o[k]; };
const snap = () => { for (const k in T) P[k] = Array.isArray(T[k]) ? T[k].slice() : T[k]; pulse = 1; flash = 0; rip = ripOn ? 1 : 0; fresh = true; };

const cv = document.getElementById('c');
let gl = null, U = {}, UB = {}, UP = {}, prP = null, vaoQ = null, vaoP = null, vaoL = null, pt = null, pw = 0, ph = 0, prC = null, prN = null, progOK = false, par = null, lin = false, fbo = [], carry = null, vtex = null, nw = 0, nh = 0, cur = 0, fresh = true, fcount = 0, W = 0, H = 0;
// The ladder. c: canvas pixels per CSS pixel (never above the screen's own), mp: canvas megapixel cap,
// n: volume buffer per CSS pixel, np: volume pixel cap, s: steps per ray. The page starts on the rung its device is guessed to hold (startTier) and comes down if it does not.
// The canvas (and with it the points, drawn at real pixel size) goes to the screen's own pixels on the upper rungs; only the
// volume stays in a small buffer: it is soft anyway.
const TIERS = [{ c: 1, mp: .6, n: .25, np: 30e3, s: 16 }, { c: 1.5, mp: 1.3, n: .3, np: 50e3, s: 20 }, { c: 2, mp: 2.6, n: .36, np: 80e3, s: 24 }, { c: 3, mp: 5.5, n: .45, np: 120e3, s: 24 }];
const NPT = [100e3, 160e3, 240e3, 360e3];   // points of light on each rung
const UNP = ['uFlow', 'uSpin', 'uAsp', 'uHy', 'uPx', 'uK', 'uMin', 'uGather', 'uSeam', 'uGT', 'uGB', 'uPulse', 'uLine', 'uBright', 'uFlash', 'uT', 'uFade', 'uForm', 'uCam', 'uPoke', 'uPokeV', 'uOff'];
const LOCK = Q.has('tier') || Q.has('q');
let tier = Q.has('tier') ? Math.max(0, Math.min(TIERS.length - 1, +Q.get('tier'))) : 0, ceil = TIERS.length - 1, classed = LOCK, devClass = LOCK ? 'locked' : '', devGPU = '';
// Where to start, from what the device says about itself (a rough guess; the frame-time watch corrects it within a second or two).
function startTier() {
  let r = '';
  try { const e = gl.getExtension('WEBGL_debug_renderer_info'); r = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch (e) {}
  devGPU = r;
  const ua = navigator.userAgent, dpr = devicePixelRatio || 1, cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 0;
  const sw = Math.min(screen.width, screen.height), touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (Q.has('soft') || /swiftshader|llvmpipe|software|basic render/i.test(r)) return ['software', 0];
  if (ios) {
    if (/iPad|Macintosh/.test(ua)) return ['ipad', cores >= 6 ? 3 : 2];
    // 3x screens 390 points wide or more are iPhone 12 and later (A14 and up; the 15 Pro is 393)
    return dpr >= 3 && sw >= 390 ? ['iphone-12+', 3] : ['iphone-older', 2];
  }
  if (touch && /Android/i.test(ua)) {
    if (/adreno \(tm\) (7[3-9]|8)\d|immortalis|mali-g7[1-9]\d|mali-g[6-9]1[05]|xclipse (9|[1-9]\d)/i.test(r)) return ['android-high', 3];
    return cores >= 8 && (!mem || mem >= 6) ? ['android-mid', 2] : ['android-low', 1];
  }
  if (/apple m\d|apple gpu|nvidia|geforce|rtx|radeon (rx|pro)|\barc\b/i.test(r)) return ['desktop-gpu', 3];
  return cores >= 4 ? ['desktop', 2] : ['desktop-low', 1];
}
const UN = ['uRes', 'uNRes', 'uNeb', 'uPt', 'uPtOn', 'uBl', 'uBk', 'uT', 'uGT', 'uGB', 'uSep', 'uGround', 'uSunDef', 'uRiver', 'uHy', 'uPulse', 'uEnd', 'uHaze', 'uCloud', 'uWet', 'uSeam', 'uFlash', 'uRip', 'uLin', 'uTerr', 'uRivS', 'uSun', 'cLight', 'cHor', 'cZen', 'cGround'];
const UNB = ['uRes', 'uVol', 'uHist', 'uT', 'uSpin', 'uGT', 'uGB', 'uSep', 'uGround', 'uHy', 'uGlow', 'uSeam', 'uRip', 'uBlend', 'uSteps', 'uFrame', 'uAsp', 'uFlash', 'uLin', 'uCam', 'cLight', 'cZen'];

// The noise volume, 64 cubed, tiling, made once in slices of a few milliseconds so the page never waits on it.
// r: four layers (4, 8 ridged, 16, 32 cells), g: the first two, b: two mid layers (6 and 17 cells), a: one slow layer (3 cells).
const VN = 64;
let vol = null, volDone = false;
function bakeVolume(done) {
  const N = VN, out = new Uint8Array(N * N * N * 4);
  let seed = 20261218; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const L = [4, 8, 16, 32, 6, 17, 3].map(c => {
    const g = new Float32Array(c * c * c); for (let i = 0; i < g.length; i++) g[i] = rnd();
    const i0 = new Int32Array(N), i1 = new Int32Array(N), w = new Float32Array(N);
    for (let x = 0; x < N; x++) { const p = (x + .5) / N * c, i = Math.floor(p), f = p - i; i0[x] = i % c; i1[x] = (i + 1) % c; w[x] = f * f * (3 - 2 * f); }
    return { c, g, i0, i1, w };
  });
  const v = new Float32Array(7);
  let z = 0;
  const slice = () => {
    const t0 = performance.now();
    for (; z < N && performance.now() - t0 < 5; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      for (let k = 0; k < 7; k++) {
        const l = L[k], c = l.c, g = l.g, x0 = l.i0[x], x1 = l.i1[x], wx = l.w[x], wy = l.w[y], wz = l.w[z];
        const a0 = (l.i0[z] * c + l.i0[y]) * c, a1 = (l.i0[z] * c + l.i1[y]) * c, b0 = (l.i1[z] * c + l.i0[y]) * c, b1 = (l.i1[z] * c + l.i1[y]) * c;
        const p0 = g[a0 + x0] + (g[a0 + x1] - g[a0 + x0]) * wx, p1 = g[a1 + x0] + (g[a1 + x1] - g[a1 + x0]) * wx;
        const q0 = g[b0 + x0] + (g[b0 + x1] - g[b0 + x0]) * wx, q1 = g[b1 + x0] + (g[b1 + x1] - g[b1 + x0]) * wx;
        const p = p0 + (p1 - p0) * wy, q = q0 + (q1 - q0) * wy;
        v[k] = p + (q - p) * wz;
      }
      const lo = .4 * v[0] + .27 * (1 - Math.abs(2 * v[1] - 1)), i = ((z * N + y) * N + x) * 4;
      out[i] = 255 * (lo + .19 * v[2] + .14 * v[3]); out[i + 1] = 255 * (lo + .165); out[i + 2] = 255 * (.67 * v[4] + .33 * v[5]); out[i + 3] = 255 * v[6];
    }
    if (z < N) setTimeout(slice, 0); else { vol = out; done(); }
  };
  slice();
}
function loadVolume() {
  if (!gl || !vol) return;
  vtex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, vtex);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA, VN, VN, VN, 0, gl.RGBA, gl.UNSIGNED_BYTE, vol);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  volDone = true;
}
// Her world as a picture to stand the points in: the mountain of ../world with its tree line, the one straight road
// from the foot to the top and the house there, drawn here in white on black; a point is dealt a spot of it by how
// bright the spot is. x -1..1, height 0..1 (0 is the foot of the road), depth -1..1, and the brightness of the spot.
let shape = null;
const SW = 320, SH = 224;
function mountain(n) {
  const c = document.createElement('canvas'); c.width = SW; c.height = SH;
  const x = c.getContext('2d', { willReadFrequently: true }), out = new Int16Array(n * 4);
  if (!x) return out;
  let sd = 4177; const R = () => (sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296;
  const X = v => (v + 1) / 2 * SW, Y = v => SH - 4 - v * (SH - 8);
  const TOP = .76;
  const prof = v => Math.max(.05, Math.max(TOP * Math.exp(-Math.pow(Math.abs(v) / .5, 1.7)), .42 * Math.exp(-Math.pow((v + .74) / .3, 2)), .31 * Math.exp(-Math.pow((v - .8) / .34, 2))) + .012 * Math.sin(v * 23) + .008 * Math.sin(v * 51 + 1));
  const poly = (pts, fill) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1]))); x.closePath(); x.fillStyle = fill; x.fill(); };
  const fir = (cx, cy, h, a) => poly([[cx - h * .2, cy], [cx, cy + h], [cx + h * .2, cy]], `rgba(255,255,255,${a})`);
  x.fillStyle = '#000'; x.fillRect(0, 0, SW, SH);
  // the mass of it: thin at the foot (mist), fuller toward the top
  const body = [[-1, 0]]; for (let v = -1; v <= 1.001; v += .01) body.push([v, prof(v)]); body.push([1, 0]);
  const g = x.createLinearGradient(0, Y(TOP), 0, Y(0)); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,.1)');
  poly(body, g);
  // firs on the slopes, rows of them, and a tree line along the ridge
  for (let i = 0; i < 620; i++) { const v = R() * 2 - 1, y = R() * (prof(v) - .03); fir(v, y, .03 + .035 * R(), .14 + .2 * R() * (.3 + y)); }
  x.beginPath(); for (let v = -1; v <= 1.001; v += .01) x.lineTo(X(v), Y(prof(v))); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1.6; x.stroke();
  for (let v = -1; v <= 1; v += .014 + .012 * R()) fir(v, prof(v) - .008, .028 + .04 * R(), .62);
  // the cut through the trees, and the road in it: straight
  poly([[-.15, 0], [-.035, TOP], [.035, TOP], [.15, 0]], 'rgba(0,0,0,.88)');
  poly([[-.03, 0], [-.006, TOP + .01], [.006, TOP + .01], [.03, 0]], 'rgba(255,255,255,.8)');
  // the house at the top of it: steep roof, the door on the line of the road
  poly([[-.06, TOP], [-.06, TOP + .06], [.06, TOP + .06], [.06, TOP]], 'rgba(255,255,255,.6)');
  poly([[-.095, TOP + .055], [0, TOP + .2], [.095, TOP + .055]], 'rgba(255,255,255,.72)');
  poly([[-.06, TOP + .075], [0, TOP + .165], [.06, TOP + .075]], 'rgba(0,0,0,.6)');
  poly([[-.012, TOP], [-.012, TOP + .045], [.012, TOP + .045], [.012, TOP]], '#000');
  const d = x.getImageData(0, 0, SW, SH).data, cdf = new Float32Array(SW * SH);
  let sum = 0; for (let i = 0; i < cdf.length; i++) { const v = d[i * 4] / 255; sum += v < .02 ? 0 : v; cdf[i] = sum; }
  if (!sum) return out;
  for (let i = 0; i < n; i++) {
    const r = R() * sum; let lo = 0, hi = cdf.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < r) lo = m + 1; else hi = m; }
    const px = lo % SW + R(), py = (lo / SW | 0) + R(), w = d[lo * 4] / 255;
    out[i * 4] = Math.max(-32767, Math.min(32767, (px / SW * 2 - 1) * 32767)); out[i * 4 + 1] = Math.max(0, Math.min(32767, (SH - 4 - py) / (SH - 8) * 32767));
    out[i * 4 + 2] = (R() * 2 - 1) * 32767; out[i * 4 + 3] = w * 32767;
  }
  return out;
}
function initGL() {
  progOK = false; volDone = false; pt = null; pw = ph = 0; fbo = []; carry = null; nw = nh = 0; sync = null;
  gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return;   // no WebGL2: the page stays on its plain dark ground, the words and the flow still work
  if (!classed) { classed = true; const c = startTier(); devClass = c[0]; tier = perf.start = c[1]; }
  par = gl.getExtension('KHR_parallel_shader_compile');
  lin = !Q.has('nofloat') && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const prog = (vsrc, fsrc, names, u) => {
    const pr = gl.createProgram(), v = sh(gl.VERTEX_SHADER, vsrc), f = sh(gl.FRAGMENT_SHADER, fsrc);
    gl.attachShader(pr, v); gl.attachShader(pr, f);
    gl.bindAttribLocation(pr, 0, 'a'); gl.bindAttribLocation(pr, 1, 'b'); gl.linkProgram(pr);
    return { pr, v, f, names, u };
  };
  prN = prog('#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}', NEB, UNB, UB);
  prC = prog('attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}', FRAG, UN, U);
  prP = prog(PVS, PFS, UNP, UP);
  vaoQ = gl.createVertexArray(); gl.bindVertexArray(vaoQ);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // four random numbers a point; the same numbers every time, so the picture is the same every time
  const n = NPT[NPT.length - 1], seeds = new Uint16Array(n * 4);
  let sd = 9781; for (let i = 0; i < seeds.length; i++) { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; seeds[i] = sd >>> 16; }
  const pb = gl.createBuffer(), sb = gl.createBuffer();
  shape = shape || mountain(n);
  for (const inst of [0, 1]) {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, pb);
    if (!inst) gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, sb);
    if (!inst) gl.bufferData(gl.ARRAY_BUFFER, shape, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.SHORT, true, 0, 0);
    if (inst) { gl.vertexAttribDivisor(0, 1); gl.vertexAttribDivisor(1, 1); vaoL = v; } else vaoP = v;
  }
  gl.bindVertexArray(vaoQ);
  loadVolume();
}
// shaders compile off the main thread where the browser can; nothing is drawn until they are ready
function progReady() {
  if (progOK) return true;
  for (const p of [prN, prC, prP]) if (par && !gl.getProgramParameter(p.pr, par.COMPLETION_STATUS_KHR)) return false;
  for (const p of [prN, prC, prP]) {
    if (!gl.getProgramParameter(p.pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p.pr), gl.getShaderInfoLog(p.f), gl.getShaderInfoLog(p.v)); gl = null; return false; }
    for (const n of p.names) p.u[n] = gl.getUniformLocation(p.pr, n);
  }
  return progOK = true;
}
function sizeNeb() {
  const s = Q.has('nq') ? +Q.get('nq') : TIERS[tier].n, k = Math.min(1, Math.sqrt(TIERS[tier].np / (W * H * s * s)));
  const w = Math.max(2, Math.round(W * s * k)), h = Math.max(2, Math.round(H * s * k));
  if (!gl || (w === nw && h === nh && fbo.length)) return;
  // the last picture is kept as the history for the first frame at the new size, so a change of rung does not flicker
  const keep = !carry && fbo.length ? fbo[cur] : null;
  for (const f of fbo) { if (f !== keep) gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); }
  if (keep) carry = keep;
  const mk = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (lin) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  };
  nw = w; nh = h; cur = 0; fbo = [mk(), mk()];
  if (lin && !fbo[0].ok) {   // the float target was promised but does not work here: 8 bits, and start the picture over
    lin = false; for (const f of fbo) { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); }
    if (carry) { gl.deleteTexture(carry.t); carry = null; }
    fbo = [mk(), mk()];
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!carry) fresh = true;
}
// the points are drawn into their own picture, the size of the canvas; its smaller copies (mipmaps) are the bloom
function sizePt() {
  if (!gl) return;
  const w = cv.width, h = cv.height;
  if (pt && w === pw && h === ph) return;
  if (pt) { gl.deleteTexture(pt.t); gl.deleteFramebuffer(pt.f); }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  if (lin) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  pt = { t, f }; pw = w; ph = h;
}
function size() {
  W = innerWidth; H = innerHeight;
  const land = W > H, R = TIERS[tier];
  const s = Q.has('q') ? +Q.get('q') : Math.min(devicePixelRatio || 1, R.c, Math.sqrt(R.mp * 1e6 / (W * H)));
  const cw = Math.max(2, Math.round(W * s)), ch = Math.max(2, Math.round(H * s));
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  refS = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.7e6 / (W * H)));   // the canvas scale the look of the points was made on
  sizeNeb(); sizePt();
  baseHy = land ? 0 : .1;
  T.hy = baseHy + hyOff; T.sun[0] = sunFrac * W / H;
  if (!started) { P.hy = T.hy; P.sun[0] = T.sun[0]; }
}
let baseHy = .1, hyOff = 0, started = false, needSize = false, refS = 1.5;
const askSize = () => { needSize = true; };
addEventListener('resize', askSize);
addEventListener('orientationchange', () => { askSize(); setTimeout(askSize, 380); });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; });
cv.addEventListener('webglcontextrestored', () => { initGL(); size(); });

// The finger (or the mouse) in the points: slot 0 follows it, the others are left behind along its path and die away,
// so what it stirred keeps turning for a moment after it has passed.
const pokes = Array.from({ length: 6 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, s: 0 }));
const pkA = new Float32Array(24), pkB = new Float32Array(12);
let pkI = 1, pkLast = null, pkT = 0, wake = null, tiltX = 0, tiltY = 0;
function poke(cx, cy, str) {
  const x = (cx / W - .5) * 2 * W / H, y = -(cy / H - .5) * 2, now = performance.now(), h = pokes[0];
  let vx = 0, vy = 0;
  if (pkLast && now - pkT < 200) { const dt = Math.max(8, now - pkT) / 1000; vx = (x - pkLast[0]) / dt; vy = (y - pkLast[1]) / dt; const m = Math.hypot(vx, vy); if (m > 3) { vx *= 3 / m; vy *= 3 / m; } }
  else wake = null;
  h.x = x; h.y = y; h.vx += (vx - h.vx) * .5; h.vy += (vy - h.vy) * .5; h.s = Math.max(h.s, str);
  if (!wake || Math.hypot(x - wake[0], y - wake[1]) > .2) {
    if (wake) { const p = pokes[pkI]; pkI = pkI % 5 + 1; p.x = x; p.y = y; p.vx = h.vx; p.vy = h.vy; p.s = h.s * .6; }
    wake = [x, y];
  }
  pkLast = [x, y]; pkT = now;
}
// The eye moves with the finger: a drag slides the camera (what is near slides far more than what is deep), and it
// drifts back once the finger lifts. A mouse leans the view by where it is.
const pan = [0, 0], panT = Q.has('par') ? Q.get('par').split(',').map(Number) : [0, 0];
let parHeld = false, parS = null;
const cl1 = v => Math.max(-1, Math.min(1, v));
addEventListener('touchstart', e => { const t = e.touches[0]; pkLast = null; poke(t.clientX, t.clientY, .7); parS = [t.clientX, t.clientY, panT[0], panT[1]]; parHeld = true; }, { passive: true });
addEventListener('touchmove', e => { const t = e.touches[0]; poke(t.clientX, t.clientY, 1); if (parS) { const m = Math.min(W, H) / 2.2; panT[0] = cl1(parS[2] + (t.clientX - parS[0]) / m); panT[1] = cl1(parS[3] + (t.clientY - parS[1]) / m); } }, { passive: true });
for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => { if (!e.touches.length) { parHeld = false; parS = null; } }, { passive: true });
addEventListener('mousemove', e => { poke(e.clientX, e.clientY, e.buttons ? 1 : .6); if (!Q.has('par')) { panT[0] = cl1((e.clientX / W - .5) * 2); panT[1] = cl1((e.clientY / H - .5) * 2); parHeld = true; } }, { passive: true });
// The tilt of the phone does the same, but only once she has switched it on (iOS asks her leave at that moment).
let gyro = false, tilt0 = null;
const onTilt = e => {
  if (e.gamma == null || !gyro) return;
  const land = Math.abs(+(screen.orientation && screen.orientation.angle || window.orientation || 0)) === 90;
  const gx = land ? e.beta : e.gamma, gy = land ? e.gamma : e.beta;
  if (!tilt0) tilt0 = [gx, gy];   // how she holds it when she switches it on is level
  tiltX = cl1((gx - tilt0[0]) / 24); tiltY = cl1((gy - tilt0[1]) / 24);
};
const tiltBtn = document.createElement('div');
if (window.DeviceOrientationEvent && (matchMedia('(pointer:coarse)').matches || Q.has('tiltui'))) {
  tiltBtn.id = 'tilt'; tiltBtn.setAttribute('role', 'button'); tiltBtn.textContent = '随手机倾斜 · 关';
  tiltBtn.style.cssText = 'position:fixed;right:calc(env(safe-area-inset-right) + 6px);top:calc(env(safe-area-inset-top) + 4px);z-index:5;padding:10px 10px;font-size:11px;letter-spacing:.1em;color:#f1e8d6;opacity:.42;transition:opacity .6s;cursor:pointer';
  document.body.appendChild(tiltBtn);
  tiltBtn.addEventListener('click', async () => {
    if (gyro) { gyro = false; tiltX = tiltY = 0; }
    else {
      let ok = true;
      try { if (typeof DeviceOrientationEvent.requestPermission === 'function') ok = (await DeviceOrientationEvent.requestPermission()) === 'granted'; } catch (e) { ok = false; }
      if (ok) { gyro = true; tilt0 = null; addEventListener('deviceorientation', onTilt, { passive: true }); }
    }
    tiltBtn.textContent = '随手机倾斜 · ' + (gyro ? '开' : '关'); tiltBtn.style.opacity = gyro ? .7 : .42;
  });
}
// the kick: the camera is thrown forward and comes back, once, and everything lights up as it lands
let kickT = Q.has('kick') ? +Q.get('kick') : -1, form = +(Q.get('form') || 0), formOn = false;
const kickZ = t => t < 0 ? 0 : t < .24 ? 1.5 * Math.pow(t / .24, 5) : 1.5 * Math.exp(-(t - .24) * 4.2) * Math.cos((t - .24) * 5.2);
const kickL = t => t < 0 ? 0 : t < .24 ? Math.pow(t / .24, 3) : Math.exp(-(t - .24) * 2.6);
let ptCut = false, tX = 0, tY = 0, flow = +(Q.get('t') || 0) , ptN = 0;

// ?perf=1: frame time and the current rung, for looking at a real device
const PERF = Q.has('perf');
let hud = null;
if (PERF) {
  hud = document.createElement('pre');
  hud.style.cssText = 'position:fixed;left:calc(env(safe-area-inset-left) + 6px);top:calc(env(safe-area-inset-top) + 6px);z-index:9;margin:0;padding:5px 7px;font:11px/1.35 ui-monospace,Menlo,monospace;letter-spacing:0;color:#dfe;background:rgba(0,0,0,.6);pointer-events:none;white-space:pre';
  document.body.appendChild(hud);
}
const perf = window.__perf = { tier, start: tier, fps: 0, ms: 0, max: 0, js: 0, cw: 0, ch: 0, nw: 0, nh: 0, steps: 0, work: 0, busy: 0, log: [] };

const PULSE = Q.has('pt') ? +Q.get('pt') : -1, PB = Q.has('pb') ? +Q.get('pb') : 1, PK = Q.has('pk');
const MINF = Q.has('fps') ? 1000 / +Q.get('fps') : 0;   // tests under software GL: leave the browser room between frames
let last = 0, acc = 0, moving = 0, lastDraw = 0, sync = null;
// frame-time watch: one window is about a second of drawn frames
let wN = 0, wSum = 0, wMax = 0, wJs = 0, wT = 0, settle = 0, good = 0, bad = 0, probe = 0, stalls = 0, rest = 0, restEnd = 0, restHold = 2500, settleEnd = 0;
const setTier = (t, why) => { if (t === tier) return; perf.log.push([Math.round(performance.now()), tier, t, why]); tier = t; needSize = true; settle = 30; settleEnd = performance.now() + 700; good = bad = 0; wN = wSum = wMax = wJs = 0; };
function showHud() {
  if (!hud) return;
  const d = devicePixelRatio || 1;
  hud.textContent = `${perf.fps.toFixed(0)} fps  ${perf.ms.toFixed(1)} ms  max ${perf.max.toFixed(0)}  js ${perf.js.toFixed(2)}\nrung ${tier}/${TIERS.length - 1}${LOCK ? ' locked' : ''}  top ${ceil}  start ${perf.start}${rest ? '  resting' : ''}\ndpr ${+d.toFixed(2)}  canvas ${cv.width}x${cv.height} (${(cv.width / W).toFixed(2)}x)\nvolume ${nw}x${nh} x ${perf.steps} steps\npoints ${perf.pts || 0}\n${devClass}: ${devGPU.slice(0, 44)}\n${(perf.work / 1e6).toFixed(2)} M step-px/frame  gpu busy ${perf.busy}`;
}
function watch(now, gap, js) {
  // frames just after a start, a resize or a change of rung do not count: thirty of them, or 0.7 s on a machine that takes longer over them
  if (settle > 0 && now < settleEnd) { settle--; wT = now; return; }
  settle = 0;
  // one frame far too long: go straight to the bottom; the second time, never climb back to where it happened
  if (!LOCK && !MINF && gap > 220 && tier > 0) { if (++stalls > 1) ceil = Math.max(0, tier - 1); setTier(0, 'stall'); return; }
  wN++; wSum += gap; wJs += js; if (gap > wMax) wMax = gap;
  if (now - wT < 1000 || wN < 2) return;
  const avg = wSum / wN;
  perf.fps = 1000 / avg; perf.ms = avg; perf.max = wMax; perf.js = wJs / wN; perf.tier = tier;
  showHud();
  wN = wSum = wMax = wJs = 0; wT = now;
  if (LOCK || MINF) return;
  // under 45 fps for two windows (or far under for one): step down. At 60 for one window (a second): try one step up;
  // if the step up does not hold, come back and stay.
  if (rest && now > restEnd) { rest = 0; bad = 0; good = 0; perf.log.push([Math.round(now), 0, 0, 'rest over']); return; }
  if (avg > 22.5) { bad++; good = 0; } else if (avg < 18.6) { good++; bad = 0; } else { good = 0; bad = 0; }
  if (probe > 0 && --probe >= 0 && avg > 20.5 && tier > 0) { ceil = tier - 1; probe = 0; setTier(tier - 1, 'probe failed'); return; }
  if ((bad >= 2 || avg > 40) && tier > 0) { ceil = Math.max(0, tier - 1); setTier(tier - 1, 'slow'); }
  // too slow even on the lowest rung: draw less often, so the machine has most of its time free for the page itself
  // (for a while, then full rate is tried again; each time it has to come back, it stays longer)
  else if (bad >= 2 && tier === 0 && avg > 45 && !rest) { rest = Math.min(125, avg * 2); restHold = Math.min(60000, restHold * 2); restEnd = now + restHold; ptCut = true; perf.log.push([Math.round(now), 0, 0, 'rest ' + Math.round(rest)]); }
  else if (good >= 1 && tier < ceil) { probe = 3; setTier(tier + 1, 'room'); }
}
function frame(now) {
  raf = requestAnimationFrame(frame);
  const raw = Math.min(100, now - last || 16);
  acc += raw; last = now;
  if (acc < MINF || acc < 12 || acc < rest) return;
  // never hand the GPU a frame while it is still busy with the last one: a slow GPU then just shows fewer frames,
  // it cannot pile up a queue that freezes the page
  if (sync && gl && !gl.isContextLost()) {
    if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) { perf.busy++; return; }
    gl.deleteSync(sync); sync = null;
  }   // never more than 60 a second, whatever the screen does
  const j0 = performance.now();
  const dt = Math.min(.1, acc / 1000); acc = 0;
  time += dt; spin += dt * (.014 + .026 * P.pt) * P.swirl; flow += dt * (1 + 7 * P.gather * (1 - P.seam));
  tX += (tiltX - tX) * Math.min(1, dt * 3); tY += (tiltY - tY) * Math.min(1, dt * 3);
  if (!parHeld && !Q.has('par')) { const e = Math.exp(-dt * .55); panT[0] *= e; panT[1] *= e; }
  pan[0] += (panT[0] - pan[0]) * Math.min(1, dt * 5); pan[1] += (panT[1] - pan[1]) * Math.min(1, dt * 5);
  pokes[0].s *= Math.exp(-dt * 2.2); for (let i = 1; i < 6; i++) pokes[i].s *= Math.exp(-dt * .8);
  if (PK) { pokes[0].s = 1; pokes[1].s = Math.max(pokes[1].s, .8); }
  const k = 1 - Math.exp(-dt * (FAST ? 12 : .95));
  moving = 0;
  for (const n in T) {
    if (Array.isArray(T[n])) for (let i = 0; i < T[n].length; i++) { const d = T[n][i] - P[n][i]; P[n][i] += d * k; moving = Math.max(moving, Math.abs(d)); }
    else { const d = T[n] - P[n]; P[n] += d * k; moving = Math.max(moving, Math.abs(d)); }
  }
  if (pulse < 1) { pulse = Math.min(1, pulse + dt * .42); moving = 1; }
  if (flash > .002) { flash *= Math.exp(-dt * 1.4); moving = 1; }
  if (ripOn && rip < 1) { rip = Math.min(1, rip + dt * (FAST ? 9 : .75)); moving = 1; }
  if (formOn && form < 1) { form = Math.min(1, form + dt / (FAST ? .3 : 3.6)); moving = 1; }
  if (kickT >= 0 && !Q.has('kick')) { kickT += dt * (FAST ? 8 : 1); moving = 1; if (kickT > 3) kickT = -1; }
  if (needSize) { needSize = false; size(); }
  if (!gl || NOR || !volDone || !fbo.length || gl.isContextLost() || !progReady()) return;
  // every eleven seconds a ring of light leaves the core; the core itself swells as it goes
  const kL = kickL(kickT), lean = 1 - P.seam, px = cl1(pan[0] + tX), py = cl1(pan[1] + tY);
  const pT = PULSE >= 0 ? PULSE : time % 11, ptOn = pt && P.pt > .004 ? P.pt : 0;
  const ripE = 1 - Math.pow(1 - rip, 3), glow = P.glow * (.9 + .1 * Math.sin(time * .55)) * (1 + .55 * ptOn * Math.exp(-pT * 1.3)) * (1 + 1.1 * P.swirl * (1 - P.gather)) * (1 + 2.4 * kL);
  // the camera starts far out and comes in, then drifts inside the cloud, very slowly; once the seam is there it holds level with it
  const off = P.swirl * (1 - P.gather);   // the core sits off the middle of the screen until the points are called in
  const cam = [.34 * off + .3 * Math.sin(time * .045) * (.35 + .65 * P.swirl) - .6 * px * lean, .2 * off + .14 * Math.sin(time * .033 + 1) * P.swirl + .42 * py * lean, .3 * Math.sin(time * .021 + 2) - (1 + 2.8 * Math.exp(-time / 6.5)) * P.swirl * (1 - P.gather) + kickZ(kickT)];
  const steps = Q.has('ns') ? +Q.get('ns') : TIERS[tier].s;
  // pass 1: the volume, a few steps per ray, jittered, blended into what was there
  const dst = fbo[1 - cur], src = carry || fbo[cur], u = UB;
  gl.useProgram(prN.pr); gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, nw, nh);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, vtex); gl.uniform1i(u.uVol, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(u.uHist, 1);
  gl.uniform2f(u.uRes, nw, nh); gl.uniform1f(u.uAsp, W / H);
  gl.uniform1f(u.uT, time); gl.uniform1f(u.uSpin, spin); gl.uniform1f(u.uFlash, flash); gl.uniform1f(u.uRip, ripE);
  const bump = P.ground < .01 && ripOn ? .045 * 4 * flash * (1 - flash) : 0, gT = P.gT + bump, gB = P.gB + bump * .8;
  gl.uniform1f(u.uGT, gT); gl.uniform1f(u.uGB, gB); gl.uniform1f(u.uSep, P.sep); gl.uniform1f(u.uGround, P.ground);
  gl.uniform1f(u.uHy, P.hy); gl.uniform1f(u.uGlow, glow); gl.uniform1f(u.uSeam, P.seam);
  // the history holds about a quarter of a second while the picture is still (the grain of few steps averages out), a twelfth while it changes
  gl.uniform1f(u.uBlend, fresh ? 1 : 1 - Math.exp(-dt / (moving > .002 ? .08 : .25)));
  gl.uniform1f(u.uLin, lin ? 1 : 0); gl.uniform1f(u.uSteps, steps); gl.uniform1f(u.uFrame, fcount++ % 64);
  gl.uniform3f(u.uCam, cam[0], cam[1], cam[2]);
  gl.uniform3f(u.cLight, P.cLight[0], P.cLight[1], P.cLight[2]); gl.uniform3f(u.cZen, P.cZen[0], P.cZen[1], P.cZen[2]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  cur = 1 - cur; fresh = false;
  if (carry) { gl.deleteTexture(carry.t); carry = null; }
  // the points of light, added on top of one another into their own picture
  if (ptOn) {
    const q = UP, n = NPT[tier] * (ptCut ? .5 : 1);   // a machine too slow even for the lowest rung gets half the points
    gl.useProgram(prP.pr); gl.bindFramebuffer(gl.FRAMEBUFFER, pt.f); gl.viewport(0, 0, pw, ph);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(q.uFlow, flow); gl.uniform1f(q.uT, time); gl.uniform1f(q.uSpin, spin); gl.uniform1f(q.uAsp, W / H); gl.uniform1f(q.uHy, P.hy);
    const kR = ph / (H * refS); gl.uniform1f(q.uPx, ph / 330); gl.uniform1f(q.uK, kR); gl.uniform1f(q.uMin, kR > 1.3 ? 2 : 1); gl.uniform1f(q.uGather, P.gather); gl.uniform1f(q.uSeam, P.seam * ripE); gl.uniform1f(q.uGT, gT); gl.uniform1f(q.uGB, gB);
    gl.uniform1f(q.uPulse, pT * 1.15); gl.uniform1f(q.uFlash, flash); gl.uniform1f(q.uFade, ptOn);
    gl.uniform1f(q.uBright, PB * Math.pow(NPT[0] / n, .6) * (1 + 1.8 * kL)); gl.uniform1f(q.uForm, form);
    gl.uniform3f(q.uCam, cam[0], cam[1], cam[2]);
    for (let i = 0; i < 6; i++) { const p = pokes[i]; pkA[i * 4] = p.x; pkA[i * 4 + 1] = p.y; pkA[i * 4 + 2] = p.s; pkB[i * 2] = p.vx; pkB[i * 2 + 1] = p.vy; }
    gl.uniform4fv(q.uPoke, pkA); gl.uniform2fv(q.uPokeV, pkB);
    gl.uniform2f(q.uOff, 0, 0);
    gl.bindVertexArray(vaoP); gl.uniform1f(q.uLine, 0); gl.drawArrays(gl.POINTS, 0, n);
    // a line is one pixel wide whatever the canvas; on a sharp canvas it is drawn two or three times side by side,
    // so a trail keeps the width and the light it had
    const lp = Math.max(1, Math.min(3, Math.round(kR)));
    gl.bindVertexArray(vaoL); gl.uniform1f(q.uLine, 1); gl.uniform1f(q.uMin, kR / lp);
    for (let i = 0; i < lp; i++) { const o = (i - (lp - 1) / 2) * 2; gl.uniform2f(q.uOff, o / pw, o / ph); gl.drawArraysInstanced(gl.LINE_STRIP, 0, 6, Math.round(n * .14)); }
    gl.bindVertexArray(vaoQ); gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D, pt.t); gl.generateMipmap(gl.TEXTURE_2D);
    ptN = n;
  }
  // pass 2: scale it up, add the world behind the seam
  gl.useProgram(prC.pr); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dst.t); gl.uniform1i(U.uNeb, 0);
  if (ptOn) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pt.t); gl.activeTexture(gl.TEXTURE0); }
  gl.uniform1i(U.uPt, 1); gl.uniform1f(U.uPtOn, ptOn); gl.uniform1f(U.uBl, Math.max(0, Math.log2(cv.height / (H * refS))));
  gl.uniform1f(U.uBk, (ptOn ? Math.pow(NPT[0] / ptN, .4) : 1) * (1 + 2.5 * kL));   // more points give finer grain, not more haze
  gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform2f(U.uNRes, nw, nh); gl.uniform1f(U.uLin, lin ? 1 : 0);
  gl.uniform1f(U.uT, time); gl.uniform1f(U.uPulse, pulse); gl.uniform1f(U.uFlash, flash); gl.uniform1f(U.uRip, ripE);
  gl.uniform1f(U.uGT, gT); gl.uniform1f(U.uGB, gB); gl.uniform1f(U.uSep, P.sep); gl.uniform1f(U.uGround, P.ground);
  gl.uniform1f(U.uSunDef, P.sunDef); gl.uniform1f(U.uRiver, P.river); gl.uniform1f(U.uHy, P.hy); gl.uniform1f(U.uEnd, P.end);
  gl.uniform1f(U.uHaze, P.haze); gl.uniform1f(U.uCloud, P.cloud); gl.uniform1f(U.uWet, P.wet); gl.uniform1f(U.uSeam, P.seam);
  gl.uniform4f(U.uTerr, P.terr[0], P.terr[1], P.terr[2], P.terr[3]); gl.uniform4f(U.uRivS, P.rivS[0], P.rivS[1], P.rivS[2], P.rivS[3]);
  gl.uniform3f(U.uSun, P.sun[0], P.sun[1], P.sun[2]);
  gl.uniform3f(U.cLight, P.cLight[0], P.cLight[1], P.cLight[2]); gl.uniform3f(U.cHor, P.cHor[0], P.cHor[1], P.cHor[2]);
  gl.uniform3f(U.cZen, P.cZen[0], P.cZen[1], P.cZen[2]); gl.uniform3f(U.cGround, P.cGround[0], P.cGround[1], P.cGround[2]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  window.__frames = fcount;
  perf.cw = cv.width; perf.ch = cv.height; perf.nw = nw; perf.nh = nh; perf.steps = steps; perf.work = nw * nh * steps; perf.tier = tier; perf.lin = lin; perf.pts = ptOn ? ptN : 0; perf.dpr = devicePixelRatio || 1; perf.cls = devClass; perf.gpu = devGPU;
  if (hud && fcount < 3) showHud();
  if (lastDraw) watch(now, now - lastDraw, performance.now() - j0); else { settle = 20; settleEnd = now + 700; wT = now; }
  lastDraw = now;
}
let raf = 0;
// nothing is drawn while the page is in the background; coming back starts on a fresh count
const pause = () => { cancelAnimationFrame(raf); raf = 0; };
const resume = () => { if (raf || document.hidden) return; last = 0; acc = 0; lastDraw = 0; raf = requestAnimationFrame(frame); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else resume(); });
addEventListener('pagehide', pause); addEventListener('pageshow', resume);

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
  d => { const L = LIGHT[d.part]; sunFrac = L.sun[0]; set({ swirl: 0, seam: 1, glow: .2, sep: .12, gather: 1, pt: .4, gT: .03, gB: .024, cLight: mul(L.l, SEAS_L[d.season]), cHor: mul(L.h, SEAS_L[d.season]), cZen: L.z, cGround: GROUND[d.season], sun: [sunFrac * W / H, L.sun[1], L.sun[2]] }); P.gT = Math.max(P.gT, 0); P.gB = Math.max(P.gB, 0); ripOn = true; flash = 1; },
  (d, a) => set({ gT: .17, gB: .10, ground: 1, sep: 1, glow: 0, pt: 0, terr: TERR[a.land] }),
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
  set({ gather: 1 });   // the points draw in toward the core and turn faster while she picks her day
  await show('birth', ['<p class="q">你是哪一天来的？</p>', '<p class="s">这一件，是早就定下的。</p>'], birthForm());
  wireBirth();
  await pick();
  const v = id => bot.querySelector(id).value;
  const birth = { y: +v('#by'), m: +v('#bm'), d: +v('#bd'), slot: v('#bh') === '' ? null : +v('#bh'), place: v('#bp') || null };
  const day = readDay(birth.y, birth.m, birth.d, birth.slot), a = {};
  const hr = birth.slot == null ? null : A.HOURS[birth.slot], night = day.part === 3;
  started = true;
  // the day is said: one kick, and out of the chaos the points fall into the outline of her world; the light breaks at its foot
  ui.classList.add('out'); tiltBtn.style.opacity = 0; tiltBtn.style.pointerEvents = 'none';
  kickT = 0; formOn = true; set({ glow: .45 });
  await wait(5200);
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
  started = true; if (!Q.has('form')) form = 1;
  for (let i = 0; i <= n; i++) go(i, d, a);
  snap(); if (Q.has('flash')) flash = +Q.get('flash'); if (Q.has('rip')) rip = +Q.get('rip'); if (Q.has('g')) { T.gT = P.gT *= +Q.get('g'); T.gB = P.gB *= +Q.get('g'); } if (Q.has('pulse')) pulse = +Q.get('pulse');
}
function debugOpen() {
  if (Q.has('gather')) T.gather = P.gather = +Q.get('gather');
  if (form > 0) T.glow = P.glow = .45;
  if (PK) { const c = Q.get('pk').split(',').map(Number); poke(c[0] * W, c[1] * H, 1); poke(c[2] * W, c[3] * H, 1); poke(c[4] * W, c[5] * H, 1); pokes[0].vx = pokes[1].vx; pokes[0].vy = pokes[1].vy; }
}

initGL(); size();
bakeVolume(loadVolume);
window.__ob = { P, T, pokes, par: pan, parT: panT, get form() { return form; }, get kick() { return kickT; }, get gyro() { return gyro; } };
resume();
if (Q.has('nopt')) T.pt = P.pt = 0;   // ?nopt=1: the opening without its points, to compare frame times
if (Q.has('st')) { if (+Q.get('st') >= 0) debug(+Q.get('st')); else debugOpen(); document.body.dataset.scene = 'debug'; }
else { debugOpen(); run(); }
