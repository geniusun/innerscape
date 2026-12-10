// can a stranger walk? phone viewport, real touch events on the joystick. node tools/walk-test.cjs   (PORT=8771)
const {chromium,devices}=require('/tmp/pw/node_modules/playwright');
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let errs=[],fail=0;const port=process.env.PORT||8771;
const c=await b.newContext({...devices['iPhone 15 Pro'],viewport:{width:393,height:659},deviceScaleFactor:2});const p=await c.newPage();
p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200));});p.on('pageerror',e=>errs.push('PAGEERR '+e.message.slice(0,300)));
await p.goto(`http://127.0.0.1:${port}/1247/index.html?norender&fresh&day&speed=${process.env.SPEED||1}`);
await p.waitForFunction('window.__ready',null,{timeout:120000});await p.tap('#enter');await p.waitForTimeout(500);
const cdp=await c.newCDPSession(p);
const pos=()=>p.evaluate(()=>[__w.player.x,__w.player.z]);
const set=(x,z,yaw)=>p.evaluate(([x,z,yaw])=>{const P=__w.player;P.x=x;P.z=z;P.yaw=yaw;P.auto=null;},[x,z,yaw]);
const D=(a,c)=>Math.hypot(c[0]-a[0],c[1]-a[1]);
const jc=await p.evaluate(()=>{const r=document.getElementById('joy').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,getComputedStyle(document.getElementById('joy')).display];});
console.log('joystick shown:',jc[2],'at',jc[0]|0,jc[1]|0);if(jc[2]==='none')fail++;
const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
const push=async(a,ms)=>{await touch('touchStart',jc[0],jc[1]);for(let i=1;i<=4;i++)await touch('touchMove',jc[0]+Math.sin(a)*12*i,jc[1]-Math.cos(a)*12*i);await p.waitForTimeout(ms);await touch('touchEnd');await p.waitForTimeout(120);};
const SP=[0.5,37.3,Math.atan2(0.5,37.3)];
// 8 directions from where you arrive
let good=0;for(let k=0;k<8;k++){await set(...SP);const a=await pos();await push(k*Math.PI/4,3000);const e=await pos();const d=D(a,e);if(d>2)good++;console.log(' dir',String(k*45).padStart(3),'moved',d.toFixed(1));}
console.log('directions with >2 m in 3 s:',good,'/ 8');if(good<8)fail++;
// dragging the right side turns the head, anywhere on it (high and low)
for(const y of [200,560]){await set(...SP);const y0=await p.evaluate(()=>__w.player.yaw);await touch('touchStart',320,y);for(let i=1;i<=8;i++)await touch('touchMove',320-i*12,y);await touch('touchEnd');await p.waitForTimeout(300);
 const y1=await p.evaluate(()=>__w.player.yaw);console.log('drag at y='+y+' turns head by',(y1-y0).toFixed(2),'rad');if(Math.abs(y1-y0)<0.2)fail++;}
// walk straight at every solid thing, and into the bank: must keep moving (slide) or be let go, and backing out must work
for(const [name,x,z,tx,tz] of [['trunk',0,9.5,0,0],['trunk from south',0.5,-9,0,0],['well',0.5,12,0.5,6.4],['bench',-28,17,-33.9,19.6],['bell',9,9,3.9,4],['bank north',0,39,0,60],['bank east',-38,0,-60,0],['bank south-west',28,-28,60,-60]]){
 await set(x,z,Math.atan2(x-tx,z-tz));await push(0,3500);const a=await pos();await push(0,1200);const e=await pos();await push(Math.PI,900);const f=await pos();
 console.log(' into '+name.padEnd(16),'ends',e.map(v=>v.toFixed(1)).join(','),' still moving',D(a,e).toFixed(2),' backs out',D(e,f).toFixed(1));if(D(e,f)<1.5)fail++;}
// 70 random legs: is he ever stuck for good?
await set(...SP);let stuck=0,run=0,worst=0,far=0,seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
for(let i=0;i<70;i++){const a=await pos();await p.evaluate(r=>{__w.player.yaw+=(r-0.5)*2.6;},rnd());await push(rnd()*Math.PI*2,650);const e=await pos();
 if(D(a,e)<0.8){stuck++;run++;worst=Math.max(worst,run);}else run=0;far=Math.max(far,Math.hypot(e[0]-SP[0],e[1]-SP[1]));}
console.log('random walk: 70 legs, legs that barely moved',stuck,' longest run of them',worst,' got as far as',far.toFixed(0),'m from the start');if(worst>2)fail++;
// tap the ground far away: walks there by itself
await set(...SP);await p.evaluate(()=>{__w.player.pitch=-0.2;});await p.waitForTimeout(200);const a0=await pos();await touch('touchStart',300,420);await touch('touchEnd');await p.waitForTimeout(2500);const a1=await pos();
console.log('tap on the water walks',D(a0,a1).toFixed(1),'m');if(D(a0,a1)<2)fail++;
console.log('ERRORS',errs.length,errs.slice(0,5));console.log(fail||errs.length?'WALK TEST FAILED':'WALK TEST OK');await b.close();})();
