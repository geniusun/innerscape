// two pictures. The world: the air (a full-screen triangle), the solids, the points. The ball: wound threads, a light at the
// heart of it, and, when the eye is outside, the whole world seen inside it. The world is then drawn off screen first.
import { EGG_R } from './world.js';
const COMMON = `
uniform vec3 uCam; uniform vec2 uF; uniform float uShift,uShiftX,uT,uSea,uAir,uOpen,uFog,uAsp,uSunK;
uniform float uGl; uniform vec3 cZen,cHor,cSun; uniform vec4 uSun;   // uSun: dir x (x/d), dir y (y/d), radius, on
vec4 proj(vec3 p){ vec3 q=p-uCam; float w=-q.z; return vec4(q.x*uF.x+uShiftX*w, q.y*uF.y+uShift*w, (w*1.0012-1.0006)*1., w); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y); }
float wave(vec2 p){ float t=uT; return (sin(p.x*.11+p.y*.32+t*.9)*.55+sin(p.x*-.23+p.y*.21+t*.7)*.32+sin(p.x*.5+p.y*.83+t*1.6)*.14)*(.35+.65*smoothstep(8.,60.,-p.y)); }
`;
const AIR = `
// green never falls under both red and blue: whatever the season and the hour mix to, it cannot turn violet
vec3 clean(vec3 c){ c.g=max(c.g,min(c.r,c.b)*.98); return c; }
// colour of the air in a direction (dx = x/d, dy = y/d above the horizon)
vec3 air(vec2 d){
  float up=max(d.y,0.); vec2 s=d-uSun.xy; float r=length(s);
  vec3 c=cHor*(.88*exp(-up*7.6)+.12*exp(-up*2.2))+cZen*(1.-exp(-up*3.4));
  return clean(c+cSun*(.50*exp(-max(r-uSun.z,0.)*16.)+.30*exp(-r*5.)+.17*exp(-r*r*3.2)*exp(-up*2.))*uSun.w*uSunK+cSun*(1.-uSun.w)*uGl*(.62*exp(-d.x*d.x*3.5)*exp(-up*8.)+.30*exp(-r*r*2.6)));
}
// what lies in front of far things: the same air, without the glare of the disc
vec3 veil(vec2 d){ float up=max(d.y,0.); vec2 s=d-uSun.xy; float r=length(s);
  return clean(cHor*(.88*exp(-up*7.6)+.12*exp(-up*2.2))+cZen*(1.-exp(-up*3.4))+cSun*(.09*exp(-r*6.)+.035*exp(-r*r*3.2))*uSun.w+cSun*(1.-uSun.w)*uGl*.22*exp(-d.x*d.x*3.5)*exp(-up*8.)); }`;
const VS_BG = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p; gl_Position=vec4(p,.9999,1.); }`;
const FS_BG = `#version 300 es
precision highp float; in vec2 v; out vec4 o; ${COMMON} ${AIR}
uniform float uLine,uFlash,uSweep,uBeam; uniform vec3 uCl; uniform float uNight;
float fb(vec2 p){ return vn2(p)*.5+vn2(p*2.03+7.1)*.26+vn2(p*4.1+3.7)*.145+vn2(p*8.3+1.3)*.095; }
// cloud: heaps with flat feet, lit from where the light stands
float den(vec2 d){ vec2 p=vec2(d.x*4.6+uT*.004,d.y*8.5); float f=fb(p+vec2(3.7,1.9)); float e=smoothstep(.0,.05,d.y)*smoothstep(uCl.z+.22,uCl.z,d.y); return smoothstep(uCl.y,uCl.y+.22,f*mix(.72,1.,e))*e; }
 uniform vec2 uRes; uniform vec3 cLine;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(hash(vec2(i,3.)),hash(vec2(i+1.,3.)),f); }
void main(){
  vec2 d=vec2((v.x-uShiftX)/uF.x,(v.y-uShift)/uF.y);
  vec3 c=vec3(0.);
  float m=exp(-pow(abs(d.y)/max(uOpen,.001),2.2));
  c+=air(d)*uAir*m;
  vec2 s=d-uSun.xy; float r=length(s), px=1.5/(uRes.y*uF.y)*2.;
  // light let down in broad shafts, for the one who sees far
  if(uBeam>0.){ float a=atan(s.x,-s.y); float b=vn(a*7.+4.+.05*uT)*.6+vn(a*17.-.07*uT)*.4; b=smoothstep(.38,.85,b);
    c+=cSun*b*uBeam*uSun.w*.34*exp(-r*2.6)*smoothstep(1.7,.6,abs(a))*smoothstep(.0,.05,r)*uAir; }
  if(uCl.x>0.&&d.y>0.&&d.y<uCl.z+.24){ float q=den(d); if(q>.002){ vec2 to=normalize(vec2(uSun.x-d.x,uSun.y+.16-d.y)+1e-4)*.030; float q2=den(d+to), li=clamp(.55+(q-q2)*.9,0.,1.); vec3 lh=vec3(dot(cHor,vec3(.3,.5,.2))); vec3 cc=mix(mix(cHor,lh,.4)*.62+cZen*.34,lh*.22+mix(cSun,vec3(1.,1.01,1.),.7*smoothstep(.55,.75,cSun.b))*(.70+.30*exp(-r*4.))*mix(.8,1.,uSun.w)*mix(1.,.45,uNight),li); cc=mix(cc,cHor*.9,exp(-d.y*16.)); c=mix(c,clean(cc)*uAir*m,q*uCl.x*.92); } }
  float dk=smoothstep(uSun.z+px,uSun.z-px,r)*uSun.w;
  float l=abs(d.y); c+=cLine*uLine*(exp(-l*38.)*.42+exp(-l*9.)*.2)*exp(-d.x*d.x*3.);
  c+=cLine*uFlash*exp(-l*5.)*.35;
  c=c/(1.+max(max(c.r,max(c.g,c.b))-.82,0.)*.8); c=mix(c,mix(vec3(1.,.985,.95),cSun,.16*smoothstep(0.,uSun.z,r)),dk);
  c+=(hash(gl_FragCoord.xy)-.5)/200.*step(.0005,c.r+c.g+c.b);
  o=vec4(c,1.);
}`;
const VS_PT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 cA; layout(location=3) in vec4 cB; layout(location=4) in vec4 aS;
${COMMON} ${AIR}
uniform float uLit,uM,uPx,uBright,uGrow,uSweep,uSwirl,uEdge,uSeaA,uSeaB,uWindA,uWindB; uniform vec3 uDrift; uniform float uMinS,uDustH;
out vec4 vC;
mat2 R(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
vec3 live(vec3 b,float g,float rnd,float r2,float sea,float wind){
  if(g==0.||g==3.) b.y+=wave(b.xz)*sea*(1.-smoothstep(.2,5.,b.y));
  if(aS.w>0.){ float w=abs(aS.w*2.-1.2); b.xy+=vec2(9.*sin(uT*.045)+1.*sin(uT*.21),1.2*sin(uT*.13)); b.y+=w*sin(uT*4.6+b.x*.03)*.55; return b; }
  if((g==0.||g==6.)&&wind>0.){ float hh=clamp(b.y-.3,0.,4.); b.x+=wind*hh*(.16+.16*sin(uT*1.1+b.x*.09-b.z*.13)+.03*sin(uT*3.+rnd*6.)); }
  if(g==5.){ vec3 bx=vec3(44.,uDustH,50.); b=mod(b+uDrift*uT*(.6+.8*r2)+vec3(sin(uT*.5+rnd*20.)*1.4,0.,0.),bx)-vec3(22.,1.,58.); }
  return b; }
void main(){
  float g=floor(aS.z*255.+.5); float rnd=aS.x, r2=aS.y;
  float del=rnd*.38+.32*smoothstep(260.,8.,-aB.z);
  float e=clamp(uM*1.7-del,0.,1.); e=e*e*e*(e*(e*6.-15.)+10.);
  vec3 a=aA.xyz; float al=mix(cA.a,cB.a,e)*2.; float extra=1.;
  a=live(a,g,rnd,r2,uSeaA,uWindA);
  vec3 b=live(aB.xyz,g,rnd,r2,uSeaB,uWindB);
  vec3 p=mix(a,b,e);
  float fl=sin(3.14159*e);
  p.xy+=uSwirl*fl*vec2(sin(rnd*40.+p.y*.3),cos(r2*40.+p.x*.2))*(.4+.02*abs(p.z));
  p.y+=uSwirl*fl*(g==0.?-.6:g==1.?2.5:1.);
  vec4 c=proj(p); float d=c.w;
  float s=mix(aA.w,aB.w,e)*uPx*uF.y/d;
  vec3 col=mix(cA.rgb,cB.rgb,e);
  float hz=(1.-exp(-d*uFog))*uAir*e; vec2 dir=vec2((p.x-uCam.x)/d,max((p.y-uCam.y)/d,0.));
  float fo=(g<.5||g==2.||g==3.||g==6.)?1.:.0;
  col=mix(col,veil(dir)*1.25,hz*fo*.8);
  float dy=abs(p.y-uCam.y)/d; float m=exp(-pow(dy/max(uOpen,.001),2.2));
  float ed=mix(1.,mix(uEdge,1.,m),e*(g==3.?.4:1.));                       // the ends of the world stay in the dark until the last answer
  float sw=uSweep>=0.?exp(-pow((log(max(d,1.))-mix(6.2,1.6,uSweep))*2.6,2.)):0.;
  float A=al*extra*uBright*ed*(1.+2.*fl*.35)*(1.+sw*2.5);
  if(g<.5||g==2.||g==6.){ A*=1.+uLit*(g==6.?.4:1.); col=clean(col); col=mix(col,min(col*1.35+cSun*.10,vec3(1.)),uLit*.6); }
  col+=cSun*sw*.35*fo;
  // glitter on water: turns on and off, more of it under the light
  if(g==3.){ float k=fract(rnd*7.+log(max(d,1.))*1.5+uT*(.16+.14*r2)); A*=.35+1.5*smoothstep(.0,.25,k)*smoothstep(1.,.45,k); }
  if(g==0.&&uSea>.0){ float tw=pow(.5+.5*sin(uT*(1.2+2.6*r2)+rnd*60.),3.); float un=exp(-pow((dir.x-uSun.x)*9.,2.))*uSun.w; A*=.55+tw*(.7+2.6*un); col=mix(col,cSun,un*.7); }
  if(s<uMinS){ A*=s*s/(uMinS*uMinS); s=uMinS; }
  float mx=9.*uMinS; if(s>mx){ A*=mx/s; s=mx; }
  if(A<.004||d<1.) { gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vC=vec4(0.); return; }
  gl_Position=c; gl_PointSize=s*1.9; vC=vec4(col,A);
}`;
const FS_PT = `#version 300 es
precision mediump float; in vec4 vC; out vec4 o; uniform float uCover;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float a=(1.-r); a*=a*vC.a; o=vec4(vC.rgb*a,min(a,1.)*uCover); }`;
const VS_EG = `#version 300 es
precision highp float; layout(location=0) in vec4 aA; layout(location=2) in vec4 cA; layout(location=4) in vec4 aS;
uniform vec2 uF,uC,uPar; uniform float uD,uL,uRho,uT,uBirth,uPx,uBright,uMinS,uShow; uniform vec3 cTint;
out vec4 vC;
mat2 R(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
void main(){
  float rnd=aS.x; vec3 a=aA.xyz; float al=cA.a*2., extra=1.;
  float rr=length(a), lat=asin(clamp(a.y/rr,-1.,1.)), sh=rr/${EGG_R.toFixed(2)};
  a.xz=R(uT*(.055+.03*sin(lat*11.+sh*9.))*(sh<.78?-1.35:1.))*a.xz;
  a*=1.+.012*sin(uT*.6+lat*4.);
  if(uBirth<8.){ // a point; it runs out into one turn of thread at the waist; the rest is wound on, up and down
    float lon=fract(atan(a.z,a.x)/6.28318+.25+.45*fract(sin(floor(lat*14.+sh*31.)*12.9898)*43758.5));
    float t0=1.5+2.6*pow(abs(lat)/1.571,.85)+lon*.9+rnd*.25+(sh<.78?.5:0.)+(sh>1.1?1.2:0.);
    float b=clamp((uBirth-t0)/1.05,0.,1.); float q=1.-pow(1.-b,4.);
    a.xz=R((1.-q)*.8)*a.xz*mix(.03,1.,q); a.y*=mix(.55,1.,q);
    extra=smoothstep(0.,.12,b)*(1.+2.2*exp(-pow((uBirth-t0-.45)*2.4,2.)));
  }
  a.xz=R(uPar.x)*a.xz; a.yz=R(-.34+uPar.y)*a.yz; a.xy=R(.24)*a.xy;
  float f=a.z/max(length(a),.0001), rim=1.-abs(f), in1=smoothstep(rr*1.25,rr*.95,uD);   // in1: the eye is inside this shell
  extra*=mix(mix(.22,.62,smoothstep(-.35,.5,f))+pow(rim,4.)*(uD<rr*6.&&sh<.5?2.4:.75),.34,in1);
  if(sh<.25) extra*=smoothstep(rr*11.,rr*3.2,uD);                              // the innermost ones show only once the eye is near them
  float d=uD-a.z; vec2 t=a.xy/max(d,.0001); float q=length(t)/max(uRho,.0001);
  if(uL>0.){ extra*=smoothstep(uL*.97,uL*1.02,rr);                             // where the world is, there is no thread
    if(a.z<0.) extra*=smoothstep(.985,1.02,q); else extra*=mix(.07+.93*smoothstep(.62,1.,q),1.,smoothstep(.9,.0,uL/uD*2.4)); }
  extra*=smoothstep(.02,.16,d/max(uD,.0001))*smoothstep(0.,.35,d/rr);
  float s=aA.w*uPx*uF.y/max(d,.0001), A=al*extra*uBright*uShow;
  if(s<uMinS){ A*=s*s/(uMinS*uMinS); s=uMinS; }
  float mx=5.*uMinS; if(s>mx){ A*=pow(mx/s,.6); s=mx; }
  if(A<.004||d<.0005||a.z>uD*.98){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vC=vec4(0.); return; }
  gl_Position=vec4((t+uC)*uF,0.,1.); gl_PointSize=s*1.9; vC=vec4(mix(cA.rgb,cA.rgb*.55+cTint*.6*max(cA.r,.3),step(.0001,uL)*.35),A);
}`;
const FS_LN = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform vec2 uF,uC,uE,uRes; uniform float uD,uRho,uTv,uWarp,uIn,uGlow,uLd; uniform vec3 uSeed,cLine,cHor,cSun; uniform sampler2D tW; uniform vec2 uUV;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 s=v/uF, k=s-uC; float z=uD/30., e=length(k)*pow(z,z<1.?.55:1.); vec3 c=vec3(0.);
  // the light at the heart of it
  c+=cLine*(uSeed.x*exp(-e*e*uSeed.y)+uGlow*(.9*exp(-e*70.)+min(1.,.25+z)*(.45*exp(-e*26.)+.13*exp(-e*8.5))));
  c+=vec3(1.,.96,.88)*max(uSeed.x*exp(-e*e*uSeed.y*2.5),uGlow*exp(-e*e*30000.));
  c=c/(1.+max(max(c.r,max(c.g,c.b))-.82,0.)*.8);
  if(uIn>0.){
    vec2 q=k/uRho; float r=length(q), px=2./(uRes.y*uF.y)/uRho;
    if(r<1.){
      float g=mix(1.,.78+.22*r*r*r*r,uWarp); vec2 t=q*g*uTv;                 // a full round glass: the middle near, the edge running away
      vec3 w=texture(tW,(clamp(t/uE,-.998,.998)*.5+.5)*uUV).rgb;
      w=mix(w,w*w*(3.-2.*w),.35*uWarp); float th=sqrt(max(0.,1.-r*r));
      w*=mix(1.,.30+.70*smoothstep(.0,.62,th),uWarp);                             // the ball is thicker at its edge
      w+=uWarp*(cLine*.42*pow(r,16.)+cHor*.16*pow(r,5.)*smoothstep(-.2,.9,q.y));
      c=mix(c,w+c*uLd,uIn*smoothstep(1.,1.-max(2.*px,.035*uWarp),r)); }
    else c+=uWarp*uIn*mix(cHor,cLine,.5)*(.13*exp(-(r-1.)*9.)+.10*exp(-(r-1.)*42.)); }
  c+=(hash(gl_FragCoord.xy)-.5)/200.*step(.0005,c.r+c.g+c.b);
  o=vec4(c,1.);
}`;
const VS_SO = `#version 300 es
precision highp float; layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aK;   // aP: x, y before, y now, z. aN: normal xyz, tone. aK: kind, aux
${COMMON} uniform float uM; out vec3 vP; out vec4 vN; out vec2 vK; out float vY;
void main(){ float del=.19+.32*smoothstep(260.,8.,-aP.w); float e=clamp(uM*1.7-del,0.,1.); e=e*e*(3.-2.*e);
  vec3 p=vec3(aP.x,mix(aP.y,aP.z,e),aP.w); vY=p.y; if(aK.x<.5) p.y+=wave(p.xz)*uSea*(1.-aN.w); vP=p; vN=aN; vK=aK; gl_Position=proj(p); }`;
const FS_SO = `#version 300 es
precision highp float; in vec3 vP; in vec4 vN; in vec2 vK; in float vY; out vec4 o; ${COMMON} ${AIR}
uniform vec3 cGround,cSnow,cRock,cBloom,cTurf; uniform float uSolid,uPatch,uNight,uMist;
void main(){ vec3 q=vP-uCam; float d=-q.z; vec2 dir=vec2(q.x/d,q.y/d); vec3 n=normalize(vN.xyz); float on=uGl;
  vec3 a=veil(vec2(dir.x,max(dir.y,0.))); vec3 c; float k=vK.x, far=1.-exp(-d*uFog);
  // the light stands ahead and to one side: what faces it is warm and bright, what turns away keeps the colour of the sky
  vec3 L=normalize(vec3((uSun.x>=0.?1.:-1.)*.75,0.58+uSun.y,-.16)); float li=dot(n,L), hot=mix(1.,.55,uNight);
  vec3 sky=cZen*.55+cHor*.30;
  // shade of clouds going over
  float pa=vn2(vP.xz*vec2(.020,.013)+vec2(uT*.012,0.))*.65+vn2(vP.xz*vec2(.055,.034)+vec2(uT*.02,3.))*.35; float sunny=mix(1.,smoothstep(.40,.60,pa),uPatch*.8);
  if(k<.5){
    float w=uSea>.5?1.-smoothstep(-.10,.06+.0012*d,vY):1.-vN.w, sh=vK.y; float t1=vn2(vP.xz*vec2(1.7,.9)), t2=vn2(vP.xz*vec2(.28,.16)+9.), nearT=exp(-d*.030);
    float steep=smoothstep(.80,.52,n.y); vec3 g=cTurf*(.75+.55*t2)*(1.+(t1-.5)*.8*nearT);
    float st=vn2(vec2(vP.y*.85+vn2(vP.xz*.12)*3.,vP.x*.05)), cr=vn2(vec2(vP.x*.55,vP.y*.13+vP.z*.4)); g=mix(g,cRock*(.72+.34*st+.55*(cr-.5)),steep);
    float key=mix(max(li,0.),.16+.50*max(li,0.),steep)*(1.-.80*sh)*sunny*on*hot;
    c=g*sky*1.5+g*(.30+.25*n.y)*(1.-.35*sh)+g*(cSun*vec3(1.25,1.12,.80))*key*3.1;
    float sn=smoothstep(.42,.75,n.y+(t2-.5)*.25)*smoothstep(8.,34.,vP.y+t2*10.); c=mix(c,cSnow*(sky*.6+vec3(dot(cHor,vec3(.33)))*.34+cSun*(max(li,0.)*.95+.05)*hot*max(on,.35)),sn*step(.01,cSnow.r));
    if(cSnow.b>cSnow.r*1.2||cSnow.r>.35&&cGround.b>cGround.g){ float s2=smoothstep(.55,.85,n.y)*(.30+.55*t2); c=mix(c,cSnow*(sky*.8+cHor*.12+cSun*max(li,0.)*.55*(1.-.7*sh)*sunny*on*hot),s2*.75*step(vP.y,34.)); }
    if(w>.01){ // water: the sky lying on it, broken by ripples, and the light running down it
      float ld=log(d), sx=q.x/(1.+d*.055); float r1=vn2(vec2(sx*1.5+vP.z*.07+uT*.2,ld*38.+sx*.9+uT*.8))-.5, r2=vn2(vec2(sx*.62-uT*.13+2.,ld*15.-sx*.5+uT*.35))-.5, rip=(r1*.6+r2)*mix(.10,.035,exp(-d*.02));
      vec2 rd=vec2(dir.x+rip*.6,abs(dir.y)*.85+.012+rip*.8); vec3 rf=veil(vec2(rd.x,max(rd.y,0.))); float fr=mix(.62,.96,exp(-abs(dir.y)*7.));
      vec3 deep=cGround*.55+cZen*.22; vec3 wc=mix(deep,rf*.92,fr); float col=exp(-pow((dir.x-uSun.x+rip*.5)*(uSea>.5?7.5:9.),2.)); wc+=cSun*col*on*(.10+.55*smoothstep(.08,.30,r1+r2*.6+.12))*(uSea>.5?.75:.5)*exp(-abs(dir.y)*2.); wc*=1.+(r2*.5+r1*.3)*(uSea>.5?1.:.4);
      wc*=mix(1.,mix(.72,1.08,sunny),uSea); c=mix(c,wc,smoothstep(.1,.75,w)); far*=mix(1.,.6,w); }
    if(uMist>.001){ // before anything has been said there is only cloud underfoot, all the way out
      vec2 mp=vP.xz*vec2(.050,.034)+vec2(uT*.02,0.); float b0=vn2(mp)*.5+vn2(mp*2.3+4.)*.28+vn2(mp*5.1+9.)*.15+vn2(mp*11.)*.07, b1=vn2(mp+vec2(.22*sign(uSun.x),-.30))*.5+vn2((mp+vec2(.12,-.16))*2.3+4.)*.28+.11; vec3 lh=vec3(dot(cHor,vec3(.3,.5,.2)));
      float lt=clamp(.40+(b0-b1)*4.2+vY*.10,0.,1.); vec3 mc=mix(mix(cHor,lh,.5)*.40+cZen*mix(.58,.45,uNight)+.03,lh*.42+mix(cSun,vec3(1.,1.02,1.03),.2+.75*smoothstep(.55,.75,cSun.b))*.58*mix(1.,.42,uNight),lt*lt*(3.-2.*lt)); mc+=cSun*.30*exp(-pow((dir.x-uSun.x)*4.,2.))*exp(-abs(dir.y)*5.)*lt*mix(1.,.6,uNight);
      c=mix(c,mc,uMist); far=mix(far,far*.8,uMist); }
    c=mix(c,a,far);
  } else if(k<1.5){ // firs: dark at the foot, the light catching their edge
    float ed=max(n.x*sign(uSun.x-dir.x),0.), nt=vn2(vP.xy*vec2(3.2,5.)+vK.y*40.), nf=vn2(vP.xy*vec2(5.5,11.)+vK.y*17.); if(d<110.&&nt*.45+nf*.55>.46+max(n.z,0.)*1.15) discard; nt=nt*.55+nf*.45; vec3 g=mix(cGround*vec3(.55,.62,.75),cGround*vec3(1.35,1.15,.7),vK.y*.7);
    c=g*(.30+.95*vN.w)*(.30+1.4*nt)+g*sky*1.1+g*cSun*(ed*2.6+.5*max(li,0.))*(.35+.9*vN.w)*on*hot*mix(.6,1.,sunny)*(.5+nt);
    if(cSnow.r>.3&&cGround.b>cGround.g) c=mix(c,cSnow*(.25+.5*sky+.5*cSun*ed*on*hot),smoothstep(.50,.72,nt+.22*n.y)*.55);
    c=mix(c,a,far);
  } else if(k<2.5){ float t=vn2(vP.xy*2.3+vP.z)*.6+vn2(vP.xy*7.+3.)*.4; vec3 g=cRock*(.6+.8*t); c=g*sky*1.6+g*.35*(.6+.6*n.y)+g*cSun*max(li,0.)*2.4*on*hot; c=mix(c,cTurf*(.7+.8*max(li,0.)*on),smoothstep(.45,.9,n.y+t*.5-.25)*.55); if(uSea>.5) c*=mix(.45,1.,smoothstep(.0,.7,vP.y)); c=mix(c,a,far);
  } else if(k<3.5){ vec3 g=mix(cRock*vec3(.62,.50,.40),cGround*.5,.35)*(.6+.8*vn2(vec2(vP.x*5.,vP.y*1.2))); c=g*(.45+sky)+g*cSun*max(n.x*sign(uSun.x-dir.x+.0001),0.)*2.6*on*hot; c=mix(c,a,far);
  } else if(k<4.5){ // far ridges: more air than earth
    vec3 g=cGround*(.8+.8*max(li,0.)*on)+cRock*.12; g=mix(g,cZen*.42+cHor*.10,uMist); float s=(1.-vK.y); float low=exp(-max(dir.y,0.)*26.); c=mix(a,g+cZen*.22,(.18+.42*s)*(1.-.45*low)); c+=cSun*max(li,0.)*.05*on;
  } else if(k>5.5){ if(n.z<.42&&vn2(vP.xy*4.2+vP.z)*.6+vn2(vP.xy*9.)*.4>.34+n.z*1.1) discard; float nt=vn2(vP.xy*vec2(2.6,3.))*.6+vn2(vP.xy*8.+vP.z)*.4; float ne=exp(-length(dir-uSun.xy)*3.5); c=cBloom*mix(vec3(dot(cHor,vec3(.33))),cHor,.45)*(.88+.44*vN.w)*(.80+.30*nt)*mix(1.,.55,uNight)+cBloom*cSun*(max(li,0.)*.34+.30*ne)*on*hot*(.6+.7*nt); c=mix(c,a,far*.7);
  } else { if(n.z<.42&&vn2(vP.xy*3.4+vP.z)*.6+vn2(vP.xy*8.)*.4>.34+n.z*1.1) discard; float nt=vn2(vP.xy*vec2(4.,4.6)+vP.z)*.6+vn2(vP.xy*9.)*.4; vec3 g=cGround*mix(vec3(.75,.85,.75),vec3(1.2,1.05,.7),vK.y); if(cSnow.r>.3&&cGround.b>cGround.g) g=mix(g,cSnow*.35,.6); c=g*(.4+.7*vN.w)*(.6+.8*nt)+g*sky+g*cSun*max(li,0.)*1.9*on*hot*(.4+nt); c=mix(c,a,far); }
  float m=exp(-pow(abs(dir.y)/max(uOpen,.001),2.2));
  c=clean(c); c=c/(1.+max(max(c.r,max(c.g,c.b))-.85,0.)*.7);
  o=vec4(c*uAir*m*uSolid,1.); }`;

export function makeGL(cv, onErr) {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__keep });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const prog = (v, f) => { const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, v), b = sh(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const w = gl.getActiveUniform(p, i); u[w.name] = [gl.getUniformLocation(p, w.name), w.type]; } return { p, u }; };
  let bg, pt, so, eg, ln; try { eg = prog(VS_EG, FS_PT); ln = prog(VS_BG, FS_LN); bg = prog(VS_BG, FS_BG); pt = prog(VS_PT, FS_PT); so = prog(VS_SO, FS_SO); } catch (e) { onErr && onErr(e); return null; }
  const set = (pr, U) => { gl.useProgram(pr.p); for (const k in pr.u) { const v = U[k]; if (v === undefined) continue; const [l, t] = pr.u[k]; if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.SAMPLER_2D) gl.uniform1i(l, 0); else if (t === gl.FLOAT_VEC2) gl.uniform2f(l, v[0], v[1]); else if (t === gl.FLOAT_VEC3) gl.uniform3f(l, v[0], v[1], v[2]); else gl.uniform4f(l, v[0], v[1], v[2], v[3]); } };
  const buf = (d, tgt = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(tgt, b); gl.bufferData(tgt, d, gl.DYNAMIC_DRAW); return b; };
  const vb = gl.createVertexArray(); gl.bindVertexArray(vb); buf(new Float32Array([-1, -1, 3, -1, -1, 3])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  let N = 0, B = null, vp = [null, null], flip = 0, sN = 0, sV = null, sB = null, eN = 0, eV = null, F = null;
  return {
    gl,
    cloud(n, P, C, S) {
      N = n; B = { p: [buf(P), buf(P)], c: [buf(C), buf(C)], s: buf(S) };
      for (let k = 0; k < 2; k++) {
        const v = vp[k] = gl.createVertexArray(); gl.bindVertexArray(v);
        const at = (loc, b, t, norm) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, t, norm, 0, 0); };
        at(0, B.p[k], gl.FLOAT, false); at(1, B.p[1 - k], gl.FLOAT, false); at(2, B.c[k], gl.UNSIGNED_BYTE, true); at(3, B.c[1 - k], gl.UNSIGNED_BYTE, true); at(4, B.s, gl.UNSIGNED_BYTE, true);
      }
      gl.bindVertexArray(null);
    },
    // the state the points are going to; what they were going to before becomes where they come from
    next(P, C, first) { if (!first) flip = 1 - flip; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, B.p[1 - flip]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, P); gl.bindBuffer(gl.ARRAY_BUFFER, B.c[1 - flip]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, C); },
    solid(V, I) { gl.bindVertexArray(null); if (sB) { gl.deleteBuffer(sB[0]); gl.deleteBuffer(sB[1]); gl.deleteVertexArray(sV); } sN = I ? I.length : 0; sB = null; if (!sN) return; sV = gl.createVertexArray(); gl.bindVertexArray(sV); const a = buf(V), b = buf(I, gl.ELEMENT_ARRAY_BUFFER); sB = [a, b]; gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 40, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 40, 16); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 40, 32); gl.bindVertexArray(null); },
    ball(n, P, C, S) { eN = n; eV = gl.createVertexArray(); gl.bindVertexArray(eV); const at = (loc, d, t, norm) => { const b = buf(d); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, t, norm, 0, 0); }; at(0, P, gl.FLOAT, false); at(2, C, gl.UNSIGNED_BYTE, true); at(4, S, gl.UNSIGNED_BYTE, true); gl.bindVertexArray(null); },
    world(U, n) {
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (sN && U.uSolid > .001) { set(so, U); gl.bindVertexArray(sV); gl.drawElements(gl.TRIANGLES, sN, gl.UNSIGNED_INT, 0); }
      gl.depthMask(false); set(bg, U); gl.bindVertexArray(vb); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); set(pt, U); gl.bindVertexArray(vp[flip]); gl.drawArrays(gl.POINTS, 0, Math.min(n, N)); gl.bindVertexArray(null);
    },
    // the off-screen picture: no bigger than the screen, smoothed the same way
    target(w, h, aa) {
      if (F && F.w === w && F.h === h && F.aa === aa) return F; if (F) { gl.deleteFramebuffer(F.a); gl.deleteFramebuffer(F.b); gl.deleteTexture(F.t); gl.deleteRenderbuffer(F.c); gl.deleteRenderbuffer(F.z); }
      F = { w, h, aa, a: gl.createFramebuffer(), b: gl.createFramebuffer(), t: gl.createTexture(), c: gl.createRenderbuffer(), z: gl.createRenderbuffer() };
      gl.bindTexture(gl.TEXTURE_2D, F.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, q);
      gl.bindRenderbuffer(gl.RENDERBUFFER, F.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, aa, gl.RGBA8, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, F.z); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, aa, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, F.a); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, F.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, F.z);
      gl.bindFramebuffer(gl.FRAMEBUFFER, F.b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, F.t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return F;
    },
    // U: the world. B: the ball (null: the eye is in the world). X: the world as the ball needs it, with its size in pixels
    draw(U, n, w, h, B, m, X) {
      gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!B) { gl.viewport(0, 0, w, h); this.world(U, n); return; }
      if (X) { const f = this.target(X.fw, X.fh, X.aa); gl.bindFramebuffer(gl.FRAMEBUFFER, f.a); gl.viewport(0, 0, X.w, X.h); this.world(X.U, n);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f.a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f.b); gl.blitFramebuffer(0, 0, f.w, f.h, 0, 0, f.w, f.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.t); }
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      set(ln, B); gl.bindVertexArray(vb); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); set(eg, B); gl.bindVertexArray(eV); gl.drawArrays(gl.POINTS, 0, Math.min(m, eN)); gl.bindVertexArray(null);
    },
  };
}
