// full loop, logic only (?norender): owner interview -> walk test -> discoveries -> climax -> friend link -> mark -> return link
const {chromium}=require('/tmp/pw/node_modules/playwright');const fs=require('fs');
const KEY=fs.readFileSync('/home/ubuntu/clawd/tmp/innerscape/owner-key-room.txt','utf8').trim(),B=process.env.BASE||'http://127.0.0.1:8791/room/index.html';
const errs=[];let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL',m);}else if(process.env.V)console.log('ok',m);};
async function page(ctx,url){const p=await ctx.newPage();p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200))});p.on('pageerror',e=>errs.push('PE '+e.message.slice(0,200)));await p.goto(url);await p.waitForFunction('window.READY',null,{timeout:120000});return p;}
const vis=(p,id)=>p.evaluate(i=>!document.getElementById(i).classList.contains('hid'),id);
async function drag(p,x0,y0,dx,dy,ms){const c=await p.context().newCDPSession(p);const tp=(x,y)=>[{x,y,id:1}];await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:tp(x0,y0)});for(let i=1;i<=6;i++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:tp(x0+dx*i/6,y0+dy*i/6)});await p.waitForTimeout(ms);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();}
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const mob={viewport:{width:393,height:659},hasTouch:true,isMobile:true,deviceScaleFactor:2};
// --- owner, first time: the interview
const octx=await b.newContext(mob);let p=await page(octx,B+'?norender&t=1&k='+KEY);
ok(!(await p.evaluate('location.search')).includes('k='),'key stripped from url');
await p.waitForFunction(()=>!document.getElementById('iv').classList.contains('hid'),null,{timeout:15000});
const chips=()=>p.locator('#ivo .chip');
await chips().nth(0).tap();await p.waitForTimeout(1800);ok(await p.evaluate('T.st.a')===0,'a applied');
await chips().nth(2).tap();await p.waitForTimeout(1800);ok(await p.evaluate('T.st.b')===2,'b applied');
await chips().last().tap();await p.fill('#in1','把一场硬仗谈了下来');await p.locator('#inok').tap();await p.waitForTimeout(1900);ok((await p.evaluate('T.st.c[0]'))==='把一场硬仗谈了下来','c custom');
await p.fill('#in1','阿澈');await p.fill('#in2','邵东');await p.locator('#inok').tap();await p.waitForTimeout(2000);ok(await p.evaluate('T.st.n')==='阿澈','name');
ok((await p.textContent('#ivg')).includes('反应快'),'guess d shown');await chips().nth(0).tap();await p.waitForTimeout(1800);
ok((await p.textContent('#ivg')).includes('下午四点'),'guess e shown');await chips().nth(4).tap();await p.waitForTimeout(4500);
ok(await vis(p,'poster'),'poster after interview');ok(await vis(p,'top'),'share visible on poster');ok((await p.textContent('#cap')).length>5,'caption');
ok(await p.evaluate('T.st.e')===4&&await p.evaluate('T.st.done')===1,'e applied + saved');
await p.locator('#enter').tap();await p.waitForTimeout(400);ok(await p.evaluate('T.mode')==='walk','walking');
// --- stranger walk test: real touches on the joystick, 8 directions x 3s from the door
const pos=()=>p.evaluate('[T.P.x,T.P.z]');let minD=99;
for(let k=0;k<8;k++){await p.evaluate('T.go(0,9.9,0,0.1)');const a=k*Math.PI/4,s=await pos();await drag(p,110,520,Math.sin(a)*56,-Math.cos(a)*56,3000);const e=await pos();const d=Math.hypot(e[0]-s[0],e[1]-s[1]);minD=Math.min(minD,d);ok(d>2,'dir '+k+' moved '+d.toFixed(2));}
// straight ahead into the table: must slide or stop, then back out
await p.evaluate('T.go(0,6,0,0)');await drag(p,110,520,0,-56,4000);let q=await pos();await drag(p,110,520,0,56,2000);let q2=await pos();ok(q2[1]-q[1]>2,'backs out from table '+(q2[1]-q[1]).toFixed(2));
// random walk, never stuck twice in a row
let stuck=0,maxStuck=0;await p.evaluate('T.go(0,8,0,0)');for(let i=0;i<40;i++){const a=Math.random()*6.283,s=await pos();await drag(p,110,520,Math.sin(a)*56,-Math.cos(a)*56,700);const e=await pos();if(Math.hypot(e[0]-s[0],e[1]-s[1])<0.25){stuck++;maxStuck=Math.max(maxStuck,stuck);}else stuck=0;}ok(maxStuck<3,'random walk max consecutive stuck '+maxStuck);
// look drag on right half turns the head
const y0=await p.evaluate('T.P.ty');await drag(p,300,300,-80,0,200);ok(Math.abs(await p.evaluate('T.P.ty')-y0)>0.2,'look drag turns');
// --- discoveries by tapping glints (auto-walk when far)
for(const id of ['thing','wins','tree','table','seat']){await p.evaluate(i=>{const s=T.spots.find(s=>s.id===i);T.go(s.pos.x+(i==='wins'?-2:1.6),s.pos.z+1.2,0,0);},id);await p.waitForTimeout(200);await p.evaluate(i=>T.tapSpot(T.spots.find(s=>s.id===i)),id);await p.waitForTimeout(150);ok(await p.evaluate(i=>T.st.found[i]>=1,id),'found '+id+': '+(await p.textContent('#sayt')).slice(0,14));}
ok((await p.textContent('#act')).includes('坐下'),'owner can sit');await p.locator('#act').tap();await p.waitForTimeout(300);ok(await p.evaluate('T.mode')==='sit','sitting');await drag(p,110,520,0,-56,400);ok(await p.evaluate('T.mode')==='walk','stands up on stick');
// far tap -> auto walk
await p.evaluate('T.go(0,9,0,0)');await p.evaluate("T.tapSpot(T.spots.find(s=>s.id==='book'))");await p.waitForTimeout(4000);const pb=await pos();ok(pb[1]<6,'auto-walk toward far glint z='+pb[1].toFixed(1));
// --- climax
await p.evaluate("T.go(1,-8.6,0.3,0.4)");await p.waitForTimeout(250);await p.evaluate("T.tapSpot(T.spots.find(s=>s.id==='disc'))");await p.waitForTimeout(300);ok(await p.evaluate('T.mode')==='climax','climax started');
await p.waitForFunction("T.mode==='poster2'",null,{timeout:20000});ok(await vis(p,'poster'),'climax poster');await p.locator('#enter').tap();await p.waitForTimeout(300);ok(await p.evaluate('T.mode')==='walk','free after climax');
const link=await p.evaluate('T.shareUrl()');ok(link.includes('?w=')&&!link.includes('1995')&&!link.includes('k=')&&!decodeURIComponent(escape(Buffer.from(link.split('w=')[1].replace(/-/g,'+').replace(/_/g,'/'),'base64').toString('latin1'))).match(/邵东|0310|310/),'friend link carries no birthday / home / key');
// --- friend
const fctx=await b.newContext(mob);const f=await page(fctx,link.replace(/^.*\?/,B+'?norender&t=1&'));await f.waitForFunction(()=>!document.getElementById('poster').classList.contains('hid'),null,{timeout:15000});
ok(await f.evaluate('T.st.owner')===false&&await f.evaluate('T.st.n')==='阿澈'&&await f.evaluate('T.st.a')===0,'friend sees her room');ok(!(await vis(f,'iv')),'friend gets no interview');ok(await f.evaluate("getComputedStyle(document.getElementById('mine')).display")!=='none','friend can make own');
await f.locator('#enter').tap();await f.evaluate("T.go(1.6,-2.2,0,0)");await f.evaluate("T.tapSpot(T.spots.find(s=>s.id==='seat'))");await f.waitForTimeout(100);await f.evaluate("T.go(1.6,-8.6,0,0)");await f.waitForTimeout(250);await f.evaluate("T.tapSpot(T.spots.find(s=>s.id==='seat'))");await f.waitForTimeout(150);ok((await f.textContent('#sayt')).includes('她'),'friend text says 她: '+(await f.textContent('#sayt')).slice(0,16));ok(await f.evaluate("document.getElementById('act').style.display")==='none','friend cannot sit');
await f.evaluate("T.go(1.6,-2.2,0,0)");await f.waitForTimeout(250);await f.evaluate("T.tapSpot(T.spots.find(s=>s.id==='table'))");await f.waitForTimeout(150);await f.locator('#act').tap();await f.fill('#mn','小周');await f.fill('#ml','这桌子下次算我一个');await f.locator('#mok').tap();await f.waitForTimeout(200);
const ret=await f.evaluate('window.__ret');ok(ret&&ret.includes('m='),'return link made');
// --- owner opens the return link (same device storage, no key in url)
await p.close();p=await page(octx,ret.replace(/^.*\?/,B+'?norender&t=1&'));ok(await p.evaluate('T.st.owner')===true,'owner remembered');ok(await p.evaluate('T.st.f.length')===1&&await p.evaluate('T.st.f[0].n')==='小周','mark merged');ok(await p.evaluate('T.R.cups.children.length')===1,'cup on table');ok(!(await vis(p,'iv')),'no interview on return');
await p.close();p=await page(octx,ret.replace(/^.*\?/,B+'?norender&t=1&'));ok(await p.evaluate('T.st.f.length')===1,'mark not duplicated');
// --- bare link = friend view of defaults; new room
const g=await page(await b.newContext(mob),B+'?norender&t=1');ok(await g.evaluate('T.st.owner')===false,'bare link is a friend');
const n=await page(await b.newContext(mob),B+'?norender&t=1&new=1');ok(await n.evaluate('T.st.owner')===true&&await n.evaluate('T.st.i')!=='h','new own room');
console.log(fail?('FAILED '+fail):'ALL OK','minDir',minD.toFixed(2),'errors',errs.length,errs.slice(0,3).join(' | '));await b.close();})().catch(e=>{console.log('CRASH',e.message.slice(0,400));process.exit(1)});
