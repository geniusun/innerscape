// the whole way through, three times: a friend (and the link he sends back), the owner (who opens it), and a stranger who opens the same link.
// Moves the player by hand, but everything done to the world is a real touch.   node tools/loop-test.cjs
const {chromium,devices}=require('/tmp/pw/node_modules/playwright');const fs=require('fs');
(async()=>{const key=fs.readFileSync('/home/ubuntu/clawd/tmp/innerscape/owner-key-stone.txt','utf8').trim();
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});let errs=[],fail=0;const port=process.env.PORT||8773;
const base=`http://127.0.0.1:${port}/stone/index.html`;const ok=(c,msg)=>{console.log((c?'  ok  ':'  FAIL ')+msg);if(!c)fail++;};
const open=async(c,url)=>{const p=await c.newPage();p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200));});p.on('pageerror',e=>errs.push('PAGEERR '+e.message.slice(0,300)));
 await p.goto(url);await p.waitForFunction('window.__ready',null,{timeout:120000});return p;};
const play=async(c,p,who)=>{
 const cdp=await c.newCDPSession(p);const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 const tapAt=async(x,y)=>{await touch('touchStart',x,y);await touch('touchEnd');await p.waitForTimeout(250);};
 const found=()=>p.evaluate(()=>Object.keys(__w.ST.found).join(','));
 const stand=(x,z,tx,ty,tz)=>p.evaluate(([x,z,tx,ty,tz])=>{const P=__w.player;P.x=x;P.z=z;P.auto=null;const ey=__w.groundH(x,z)+1.62;P.y=ey;P.yaw=Math.atan2(x-tx,z-tz);P.pitch=Math.atan2(ty-ey,Math.hypot(tx-x,tz-z));},[x,z,tx,ty,tz]);
 const scr=(x,y,z)=>p.evaluate(([x,y,z])=>__w.screenOf(x,y,z),[x,y,z]);
 await p.tap('#enter');await p.waitForTimeout(400);
 // lead the long run to the writing: finger down on its front, dragged to the patch
 const tip=await p.evaluate(()=>{const r=__w.RUN[0],o=__w.at(r.pts,r.reach,[0,0,0,0]),q=__w.PATCH[0];return [o[0],o[1],__w.groundH(o[0],o[1]),q.x,q.z,__w.groundH(q.x,q.z)];});
 await stand(tip[0]-3.2*(tip[3]-tip[0])/5,tip[1]-3.2*(tip[4]-tip[1])/5,(tip[0]+tip[3])/2,tip[2],(tip[1]+tip[4])/2);await p.waitForTimeout(300);
 const s0=await scr(tip[0],tip[2],tip[1]),s1=await scr(tip[3],tip[5],tip[4]);
 await touch('touchStart',s0[0],s0[1]);for(let i=1;i<=14;i++){await touch('touchMove',s0[0]+(s1[0]-s0[0])*i/14,s0[1]+(s1[1]-s0[1])*i/14);await p.waitForTimeout(40);}await touch('touchEnd');
 await p.waitForTimeout(4500);
 const fur=await p.evaluate(()=>__w.ST.fur[0].length);ok(fur>=4,`[${who}] dragging from the front of the run draws a furrow (${fur} points)`);
 let f=await found();ok(f.includes('lead')&&f.includes('word'),`[${who}] water led to the writing: ${f}`);
 // a drag anywhere else is still a turn of the head
 const y0=await p.evaluate(()=>__w.player.yaw);await touch('touchStart',320,200);for(let i=1;i<=6;i++)await touch('touchMove',320-i*14,200);await touch('touchEnd');await p.waitForTimeout(250);
 ok(Math.abs(await p.evaluate(()=>__w.player.yaw)-y0)>0.15,`[${who}] dragging elsewhere turns the head`);
 // the lump by the gully: five presses
 const L=await p.evaluate(()=>[__w.LUMP_POS.x,__w.LUMP_POS.y,__w.LUMP_POS.z]);await stand(L[0]-1.3,L[2]-1.1,L[0],L[1],L[2]);await p.waitForTimeout(300);
 for(let i=0;i<5;i++){const s=await scr(L[0],L[1],L[2]);await tapAt(s[0],s[1]);await p.waitForTimeout(250);}
 f=await found();ok(f.includes('fill'),`[${who}] five presses shut the gully: fill=${await p.evaluate(()=>__w.ST.fill)}`);
 // knock on the stone
 const st=await p.evaluate(()=>{const s=__w.world.stone.surf(0.5,1.2);return [s.x,s.y,s.z];});await stand(L[0]-0.5,L[2]-0.8,st[0],st[1]-0.4,st[2]);await p.waitForTimeout(300);
 await tapAt(196,300);await p.waitForTimeout(2500);f=await found();ok(f.includes('knock'),`[${who}] a tap on the stone knocks`);
 // the basin: three handfuls of leaves, then a petal pushed out
 const B=await p.evaluate(()=>[__w.BASIN_STAND.x,__w.BASIN_STAND.z,__w.BASIN_POS.x,__w.BASIN_POS.y,__w.BASIN_POS.z]);await stand(B[0],B[1],B[2],B[3],B[4]);await p.waitForTimeout(300);
 for(let i=0;i<3;i++){const s=await scr(B[2],B[3],B[4]);await tapAt(s[0],s[1]);await p.waitForTimeout(300);}
 f=await found();ok(f.includes('clear'),`[${who}] three taps clear the basin`);
 const reach0=await p.evaluate(()=>__w.RUN.map(r=>r.target.toFixed(1)).join('/'));
 await p.waitForFunction('__w.FLOAT.some(q=>q.stage===0)',null,{timeout:30000});
 {const s=await scr(B[2],B[3],B[4]);await tapAt(s[0],s[1]);}
 await p.waitForFunction('__w.ST.petal>=0',null,{timeout:90000});f=await found();ok(f.includes('petal'),`[${who}] the petal rides a run to its end (run ${await p.evaluate(()=>__w.ST.petal)}; reaches ${reach0})`);
 await p.waitForFunction('__w.ST.sun===true',null,{timeout:120000});ok(true,`[${who}] the sun comes over the hill`);
 ok(await p.evaluate(()=>getComputedStyle(document.getElementById('sheet')).display!=='none'),`[${who}] the sheet can now be opened`);
 await p.evaluate(()=>document.getElementById('sheet').click());await p.waitForTimeout(400);
 return f;};
// ---------- friend
let c=await b.newContext({...devices['iPhone 15 Pro'],viewport:{width:393,height:659},deviceScaleFactor:2});
let p=await open(c,base+'?norender&speed=4#s='+Buffer.from(JSON.stringify({o:'阿石',w:['第一句给你','',''],h:0,e:6,f:[[],[],[]],a:[-1,-1,-1]})).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''));
ok(await p.evaluate(()=>document.getElementById('whose').textContent)==='阿石的园子','[friend] cover says whose garden it is: '+await p.evaluate(()=>document.getElementById('whose').textContent));
ok(!(await p.evaluate(()=>document.body.innerText)).match(/1995|三月|3月10/),'[friend] no date anywhere on the page');
await play(c,p,'friend');
let rv=await p.evaluate(()=>document.getElementById('rv').innerText);
ok(rv.includes('只有一块')&&rv.includes('这是阿石的园子')&&!rv.includes('你拿什么'),'[friend] sheet stops at the seven facts, names the owner, has no second layer');
ok(await p.evaluate(()=>!document.querySelector('#rv button.k')),'[friend] the facts cannot be opened');
await p.evaluate(()=>document.querySelector('#rv .big').click());await p.waitForTimeout(300);
await p.fill('#p-a','阿青');await p.fill('#p-b','你这块石头真沉');await p.evaluate(()=>document.getElementById('p-ok').click());await p.waitForTimeout(700);
const ret=await p.evaluate(()=>(document.getElementById('p-text').textContent.match(/https?:\S+/)||[''])[0]);
ok(ret.includes('#r=')&&ret.length<2200,`[friend] return link made (${ret.length} chars)`);
await c.close();
// ---------- owner
c=await b.newContext({...devices['iPhone 15 Pro'],viewport:{width:393,height:659},deviceScaleFactor:2});
p=await open(c,base+'?norender&speed=4&k='+key);
ok(await p.evaluate(()=>__w.OWNER),'[owner] the key makes this phone the owner');
ok(!(await p.evaluate(()=>location.href)).includes(key),'[owner] the key is gone from the address bar');
ok(await p.evaluate(()=>document.getElementById('whose').textContent)==='你的园子','[owner] cover says 你的园子');
await play(c,p,'owner');
rv=await p.evaluate(()=>document.getElementById('rv').innerText);
ok(await p.evaluate(()=>document.querySelectorAll('#rv button.k').length===7)&&rv.includes('你想带谁来看'),'[owner] seven facts, each opens; ends on the owner\'s question');
await p.evaluate(()=>{document.querySelector('#rv .x').click();document.getElementById('share').click();});await p.waitForTimeout(300);
await p.fill('#p-a','阿石');await p.fill('#p-b','水先过树');await p.evaluate(()=>document.getElementById('p-ok').click());await p.waitForTimeout(800);
const fl=await p.evaluate(()=>__w.friendLink());const payload=Buffer.from(fl.split('#s=')[1].replace(/-/g,'+').replace(/_/g,'/'),'base64').toString();
ok(!fl.includes(key)&&!/1995|k=/.test(payload)&&payload.includes('阿石'),`[owner] friend link carries the name, no key, no date (${fl.length} chars)`);
await p.close();
p=await open(c,base+'?norender&speed=4'+ret.slice(ret.indexOf('#')));
const fr=await p.evaluate(()=>JSON.stringify(__w.FRIENDS.map(f=>[f.n,f.m,f.f.length,f.p])));
ok(fr.includes('阿青')&&fr.includes('你这块石头真沉'),'[owner] opening the return link keeps the friend\'s traces: '+fr.slice(0,90));
ok(await p.evaluate(()=>__w.PATCH[0].t==='你这块石头真沉'&&__w.PATCH[0].by==='阿青'),'[owner] the friend\'s line is now one of the three in the moss');
ok(await p.evaluate(()=>__w.OWNER&&__w.ST.sun),'[owner] still the owner without the key, and the garden is as it was left');
await c.close();
// ---------- a stranger with the return link
c=await b.newContext({...devices['iPhone 15 Pro'],viewport:{width:393,height:659},deviceScaleFactor:2});
p=await open(c,base+'?norender'+ret.slice(ret.indexOf('#')));
ok(await p.evaluate(()=>!__w.OWNER&&__w.FRIENDS.length===0),'[stranger] the return link shows a stranger nothing of the friend');
await c.close();
console.log('ERRORS',errs.length,errs.slice(0,4).join(' | ').slice(0,600));console.log(fail||errs.length?'LOOP TEST FAILED':'LOOP TEST OK');await b.close();})();
