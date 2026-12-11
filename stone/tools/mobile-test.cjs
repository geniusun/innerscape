// the parts of the phone checklist (LESSONS.md) a machine can check.  node tools/mobile-test.cjs
const {chromium,devices}=require('/tmp/pw/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});let fail=0,errs=[];const port=process.env.PORT||8773;
const ok=(c,m)=>{console.log((c?' ok  ':' FAIL ')+m);if(!c)fail++;};
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
ok(/viewport-fit=cover/.test(html)&&/user-scalable=no/.test(html),'5 viewport-fit=cover, no zoom');
ok(['top','right','bottom','left'].every(s=>html.includes(`safe-area-inset-${s}`)),'5 all four safe-area insets used');
ok(/100dvh/.test(html),'7 height in dvh');ok((html.match(/modulepreload/g)||[]).length>=6,'22 import chain preloaded');
ok(/max-height:440px/.test(html),'6 landscape (max-height:440px) laid out on its own');
for(const [name,vp] of [['portrait',{width:393,height:659}],['landscape',{width:734,height:343}]]){
 const c=await b.newContext({...devices['iPhone 15 Pro'],viewport:vp,deviceScaleFactor:2});const p=await c.newPage();
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,160));});p.on('pageerror',e=>errs.push('PAGEERR '+e.message.slice(0,200)));
 await p.goto(`http://127.0.0.1:${port}/stone/index.html?norender&fresh`);await p.waitForFunction('window.__ready',null,{timeout:120000});
 const css=await p.evaluate(()=>{const g=e=>getComputedStyle(e);const cv=document.getElementById('c');return {ta:g(cv).touchAction,ob:g(document.body).overscrollBehaviorY,us:g(document.body).userSelect||g(document.body).webkitUserSelect,pos:g(document.body).position,enter:document.getElementById('enter').getBoundingClientRect().height,inp:parseFloat(g(document.getElementById('p-a')).fontSize)};});
 ok(css.ta==='none'&&css.ob==='none'&&css.us==='none'&&css.pos==='fixed',`[${name}] 1 canvas touch-action none, no overscroll, no select, body fixed`);
 ok(css.enter>=44&&css.inp>=16,`[${name}] 13/8 enter button ${css.enter|0}px, input font ${css.inp}px`);
 const pd=await p.evaluate(()=>{const r=[];for(const t of ['gesturestart','dblclick']){const e=new Event(t,{cancelable:true,bubbles:true});document.dispatchEvent(e);r.push(e.defaultPrevented);}const e=new Event('touchmove',{cancelable:true,bubbles:true});document.body.dispatchEvent(e);r.push(e.defaultPrevented);return r;});
 ok(pd.every(Boolean),`[${name}] 2 pinch, double-tap, rubber-band prevented`);
 await p.tap('#enter');await p.waitForTimeout(500);
 const cdp=await c.newCDPSession(p);const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 const j=await p.evaluate(()=>{const r=document.getElementById('joy').getBoundingClientRect();return [r.width,r.left,r.left+r.width/2,r.top+r.height/2];});
 ok(j[0]===132&&j[1]>=30,`[${name}] 9/4 joystick ${j[0]}px, ${j[1]|0}px from the left edge`);
 const fx=j[2]+50,fy=j[3]-40;await touch('touchStart',fx,fy);await p.waitForTimeout(80);
 const j2=await p.evaluate(()=>{const r=document.getElementById('joy').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];});await touch('touchEnd');
 ok(Math.hypot(j2[0]-fx,j2[1]-fy)<8,`[${name}] 9 joystick comes to the finger`);
 const y0=await p.evaluate(()=>__w.player.yaw);const X=vp.width-70,Y=vp.height-70;await touch('touchStart',X,Y);for(let i=1;i<=5;i++)await touch('touchMove',X-i*20,Y);await touch('touchEnd');await p.waitForTimeout(300);
 const dy=Math.abs(await p.evaluate(()=>__w.player.yaw)-y0);ok(dy>0.25&&dy<0.5,`[${name}] 10/11 100px drag in the bottom-right corner turns ${dy.toFixed(2)} rad`);
 const tb=await p.evaluate(()=>[...document.querySelectorAll('#tools button')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.getBoundingClientRect()).every(r=>r.height>=44&&r.width>=44));ok(tb,`[${name}] 13 top buttons at least 44px`);
 const tiers=await p.evaluate(()=>{const o=[];for(let i=0;i<5;i++){__w.setTier(i);o.push(__w.renderer.domElement.width);}__w.setTier(0);return o;});
 ok(tiers[0]>tiers[2]&&tiers[2]>tiers[4],`[${name}] 14 ladder changes the drawing size: ${tiers.join(' > ')}`);
 await p.evaluate(()=>{__w.ST.sun=true;document.body.classList.add('sun');__w.openSheet();});await p.waitForTimeout(900);
 const sh=await p.evaluate(()=>{const r=document.getElementById('rv').getBoundingClientRect(),x=document.querySelector('#rv .x').getBoundingClientRect();return [r.top>=0,r.bottom<=innerHeight+1,x.bottom<=innerHeight+1||document.getElementById('rv').scrollHeight>r.height,getComputedStyle(document.getElementById('joy')).opacity];});
 ok(sh[0]&&sh[1]&&sh[2]&&sh[3]==='0',`[${name}] 6/13 sheet fits (or scrolls) and the joystick is put away`);
 await c.close();}
console.log('ERRORS',errs.length,errs.slice(0,3).join(' | ').slice(0,400));console.log(fail||errs.length?'MOBILE TEST FAILED':'MOBILE TEST OK');await b.close();})();
