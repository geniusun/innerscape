// can a stranger walk? node tools/walk-test.cjs   (phone: real touch events on the joystick; desktop: real keys)
const {chromium,devices}=require('/tmp/pw/node_modules/playwright');
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let errs=[],fail=0;const port=process.env.PORT||8766;
const open=async(touch,speed)=>{const c=await b.newContext(touch?{...devices['iPhone 15 Pro'],viewport:{width:390,height:844},deviceScaleFactor:2}:{viewport:{width:1280,height:720}});const p=await c.newPage();
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200));});p.on('pageerror',e=>errs.push('PAGEERR '+e.message.slice(0,300)));
 await p.goto(`http://127.0.0.1:${port}/index.html?norender&speed=${speed}`);
 await p.waitForFunction('window.__innerscape && !document.getElementById("enter").disabled',null,{timeout:120000});
 if(touch)await p.tap('#enter');else await p.click('#enter');await p.waitForTimeout(400);return p;};
const pos=p=>p.evaluate(()=>[__innerscape.player.x,__innerscape.player.z]);
const reset=p=>p.evaluate(()=>{const P=__innerscape.player;P.x=22;P.z=104;P.yaw=Math.atan2(22,104);});
const D=(a,c)=>Math.hypot(c[0]-a[0],c[1]-a[1]);
// ---- phone
{const p=await open(true,1);const cdp=await p.context().newCDPSession(p);
 const jc=await p.evaluate(()=>{const r=document.getElementById('joy').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,getComputedStyle(document.getElementById('joy')).display];});
 console.log('phone: joystick shown',jc[2]);
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 const push=async(a,ms)=>{await touch('touchStart',jc[0],jc[1]);for(let i=1;i<=4;i++)await touch('touchMove',jc[0]+Math.sin(a)*12*i,jc[1]-Math.cos(a)*12*i);await p.waitForTimeout(ms);await touch('touchEnd');};
 let good=0;
 for(let k=0;k<8;k++){await reset(p);const a=await pos(p);await push(k*Math.PI/4,3000);const c=await pos(p);const d=D(a,c);if(d>2)good++;console.log(' joystick dir',k*45,'deg  moved',d.toFixed(1));}
 console.log('phone: directions with >2 moved in 3s:',good,'/ 8');if(good<7)fail++;
 // look by dragging the right side, low on the screen (used to comb instead of turning)
 await reset(p);const y0=await p.evaluate(()=>__innerscape.player.yaw);await touch('touchStart',300,560);for(let i=1;i<=8;i++)await touch('touchMove',300-i*12,560);await touch('touchEnd');await p.waitForTimeout(300);
 const y1=await p.evaluate(()=>__innerscape.player.yaw);console.log('phone: drag turns head by',(y1-y0).toFixed(2),'rad');if(Math.abs(y1-y0)<0.2)fail++;
 // the swipe ring appears at the first thicket, and a real finger drag there combs it
 await p.evaluate(()=>{const P=__innerscape.player;P.x=3;P.z=100;P.yaw=Math.atan2(3,16);P.pitch=0;});await p.waitForTimeout(1200);
 const ring=await p.evaluate(()=>{const e=document.getElementById('swipe'),r=e.getBoundingClientRect();return [e.classList.contains('on'),Math.round(r.left+23),Math.round(r.top+23),document.getElementById('hint').textContent];});
 console.log('phone: swipe ring',ring);if(!ring[0])fail++;
 for(let n=0;n<10;n++){await touch('touchStart',ring[1],ring[2]);for(let i=1;i<=10;i++)await touch('touchMove',ring[1]+Math.sin(i*0.9)*70,ring[2]+(i%2)*6);await touch('touchEnd');}
 const g0=await p.evaluate(()=>__innerscape.G.uGate.value[0].w);console.log('phone: thicket 1 combed to',g0.toFixed(2));if(g0<0.5)fail++;
 await p.context().close();}
// ---- desktop keys, then a long drunk walk: is he ever stuck for good?
{const p=await open(false,4);let good=0;
 for(const [k,n] of [['KeyW','W'],['KeyS','S'],['KeyA','A'],['KeyD','D']]){await reset(p);const a=await pos(p);await p.keyboard.down(k);await p.waitForTimeout(750);await p.keyboard.up(k);const c=await pos(p);const d=D(a,c);if(d>2)good++;console.log(' key',n,'moved',d.toFixed(1),'(3s of world time)');}
 if(good<4)fail++;
 // walk straight at things: thicket, rock, rim. He must keep moving (sliding), and backing out must work.
 for(const [name,x,z,yaw] of [['into thicket 1',0,96,0],['into the rock',40,40,Math.atan2(40,40)],['into the rim',0,112,Math.PI],['round the back',-70,-60,Math.atan2(-70,-60)]]){
  await p.evaluate(([x,z,yaw])=>{const P=__innerscape.player;P.x=x;P.z=z;P.yaw=yaw;},[x,z,yaw]);
  await p.keyboard.down('KeyW');await p.waitForTimeout(2500);const a=await pos(p);await p.waitForTimeout(750);const c=await pos(p);await p.keyboard.up('KeyW');
  await p.keyboard.down('KeyS');await p.waitForTimeout(500);await p.keyboard.up('KeyS');const e=await pos(p);
  console.log(' '+name.padEnd(16),'at',c.map(v=>v.toFixed(0)).join(','),' still sliding',D(a,c).toFixed(1),' backs out',D(c,e).toFixed(1));if(D(c,e)<2)fail++;}
 await reset(p);let stuck=0,worst=0,run=0;const keys=['KeyW','KeyA','KeyS','KeyD'];let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 let far=0;
 for(let i=0;i<70;i++){const a=await pos(p);const k1=keys[Math.floor(rnd()*4)],k2=keys[Math.floor(rnd()*4)];
  await p.evaluate(r=>{__innerscape.player.yaw+=(r-0.5)*2.5;},rnd());
  await p.keyboard.down(k1);await p.keyboard.down(k2);await p.waitForTimeout(500);await p.keyboard.up(k1);await p.keyboard.up(k2);const c=await pos(p);
  const opp=(k1==='KeyW'&&k2==='KeyS')||(k1==='KeyS'&&k2==='KeyW')||(k1==='KeyA'&&k2==='KeyD')||(k1==='KeyD'&&k2==='KeyA');
  if(!opp){if(D(a,c)<1){stuck++;run++;worst=Math.max(worst,run);}else run=0;}far=Math.max(far,Math.hypot(c[0]-22,c[1]-104));}
 console.log('drunk walk: 70 legs, legs that barely moved',stuck,' longest run of them',worst,' got as far as',far.toFixed(0),'from the start');if(worst>2)fail++;
 await p.context().close();}
console.log('ERRORS',errs.length,errs.slice(0,5));console.log(fail||errs.length?'WALK TEST FAILED':'WALK TEST OK');await b.close();})();
