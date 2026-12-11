// is a newcomer led to something by the place alone? No teleport, no inner calls: only touches, and the only thing read back
// is which way the last breath of wind went (standing in for "he saw it").   node tools/guide-test.cjs [friend|owner]
const {chromium,devices}=require('/tmp/pw/node_modules/playwright');const fs=require('fs');
(async()=>{const who=process.argv[2]||'friend';const key=who==='owner'?fs.readFileSync('/home/ubuntu/clawd/tmp/innerscape/owner-key-stone.txt','utf8').trim():'';
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});let errs=[],fail=0;const port=process.env.PORT||8773;
const run=async(name,bot,limit=60)=>{const c=await b.newContext({...devices['iPhone 15 Pro'],viewport:{width:393,height:659},deviceScaleFactor:2});const p=await c.newPage();
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200));});p.on('pageerror',e=>errs.push('PAGEERR '+e.message.slice(0,300)));
 await p.goto(`http://127.0.0.1:${port}/stone/index.html?norender&fresh${key?'&k='+key:''}`);await p.waitForFunction('window.__ready',null,{timeout:120000});await p.tap('#enter');
 const cdp=await c.newCDPSession(p);const t0=Date.now();const el=()=>((Date.now()-t0)/1000);
 const jc=await p.evaluate(()=>{const r=document.getElementById('joy').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];});
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 const push=async(a,ms)=>{await touch('touchStart',jc[0],jc[1]);for(let i=1;i<=4;i++)await touch('touchMove',jc[0]+Math.sin(a)*12*i,jc[1]-Math.cos(a)*12*i);await p.waitForTimeout(ms);await touch('touchEnd');};
 const state=()=>p.evaluate(()=>({found:Object.keys(__w.ST.found),x:__w.player.x,z:__w.player.z,yaw:__w.player.yaw,n:__w.S.lastNudge||null}));
 const log=[];let first=null,seen=new Set();
 const note=async()=>{const s=await state();for(const f of s.found)if(!seen.has(f)){seen.add(f);log.push(`${el().toFixed(0)}s ${f}`);if(first===null)first=el();}return s;};
 await bot({p,push,state,note,el,touch});
 const s=await note();console.log(`[${who}] ${name}: first at ${first===null?'never':first.toFixed(0)+'s'} · ${log.join(', ')||'nothing'} · ends ${s.x.toFixed(0)},${s.z.toFixed(0)}`);
 if(first===null||first>limit)fail++;await c.close();};
// A: does what most people do: walks at the stone until it stops him, then pokes at what is in front of him
await run('walks to the stone and pokes it',async({push,note,p,touch})=>{await push(0,8500);await note();await touch('touchStart',196,300);await touch('touchEnd');await p.waitForTimeout(600);await touch('touchStart',196,230);await touch('touchEnd');for(let i=0;i<5;i++){await p.waitForTimeout(1000);await note();}});
// B: stands doing nothing until the wind moves; turns his head the way it went (a real drag), walks that way, pokes at the middle of the screen
await run('waits, then follows each breath of wind',async({push,note,p,el,touch,state})=>{let last=-1;
 while(el()<150){const s=await note();if(s.found.length>=2)break;
  if(s.n&&s.n.t!==last){last=s.n.t;await p.waitForTimeout(1200);
   const want=Math.atan2(-s.n.x,-s.n.z);
   for(let k=0;k<8;k++){const yw=(await state()).yaw;let dy=want-yw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));if(Math.abs(dy)<0.06)break;const px=Math.max(-130,Math.min(130,-dy/0.0038));      // a few short drags, as a thumb does it
    await touch('touchStart',250,250);for(let i=1;i<=8;i++)await touch('touchMove',250+px*i/8,250);await touch('touchEnd');await p.waitForTimeout(260);}
   await push(0,5200);await p.waitForTimeout(600);await touch('touchStart',196,330);await touch('touchEnd');await p.waitForTimeout(300);}
  await p.waitForTimeout(500);}},who==='owner'?90:60);      // the owner's wind is asked to hold off 45 s, so his first find comes later
// C: wanders at random, pausing now and then
await run('wanders at random',async({push,note,p,el})=>{let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 while(el()<70){await push(rnd()*6.283,1500+rnd()*2500);await p.waitForTimeout(rnd()<0.4?4000:800);await note();}},90);
console.log('ERRORS',errs.length,errs.slice(0,4).join(' | ').slice(0,500));console.log(fail||errs.length?'GUIDE TEST FAILED':'GUIDE TEST OK');await b.close();})();
