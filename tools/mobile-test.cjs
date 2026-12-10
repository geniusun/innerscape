// phone comfort checks, rendering ON: node tools/mobile-test.cjs   (iPhone 15 Pro emulation, real touch events, both ways up)
const {chromium,devices}=require('/tmp/pw/node_modules/playwright');
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let errs=[],fail=0;const port=process.env.PORT||8766;const bad=(m)=>{fail++;console.log('  FAIL',m);};
for(const [name,W,H] of [['portrait',393,659],['landscape',734,343]]){
 const c=await b.newContext({...devices['iPhone 15 Pro'],viewport:{width:W,height:H},deviceScaleFactor:2});const p=await c.newPage();
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200));});p.on('pageerror',e=>errs.push('PAGEERR '+e.message.slice(0,300)));
 const t0=Date.now();await p.goto(`http://127.0.0.1:${port}/index.html?norender`,{waitUntil:'commit'});
 // progress is shown while loading
 const seen=new Set();const poll=setInterval(async()=>{try{seen.add(await p.evaluate(()=>document.getElementById('enter').textContent));}catch(e){}},60);
 await p.waitForFunction('window.__innerscape && !document.getElementById("enter").disabled',null,{timeout:180000});clearInterval(poll);
 console.log(name,'load steps seen',[...seen].join(' | '));if(![...seen].some(s=>/\d+%/.test(s)))bad('no progress shown');
 const cdp=await c.newCDPSession(p);const touch=(type,x,y,id=1)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id}]});
 await p.tap('#enter');await p.waitForTimeout(1500);
 const css=await p.evaluate(()=>{const g=(e,k)=>getComputedStyle(e)[k];const c=document.getElementById('c');return {ta:g(c,'touchAction'),bodyTa:g(document.body,'touchAction'),os:g(document.documentElement,'overscrollBehaviorY'),us:g(document.body,'userSelect')||g(document.body,'webkitUserSelect'),scroll:[document.documentElement.scrollHeight,innerHeight],audio:1};});
 console.log(name,'css',JSON.stringify(css));if(css.ta!=='none'||css.os!=='none'||css.us!=='none'||css.scroll[0]>css.scroll[1])bad('gesture css');
 // tap targets and type sizes of everything a thumb can press / an eye must read
 await p.evaluate(()=>{window.__openChat(__innerscape.npcs[0]);});await p.waitForTimeout(700);
 const small=await p.evaluate(()=>{const out=[];for(const e of document.querySelectorAll('#mute,#talk,#chat-close,#chat-chips button,#chat-form button,#chat-input,#enter')){const r=e.getBoundingClientRect();if(r.width&&(r.height<40||r.width<44))out.push(e.id||e.textContent.slice(0,6),Math.round(r.width)+'x'+Math.round(r.height));}
  for(const e of document.querySelectorAll('#hint,#chat-log p.npc,#chat-chips button,#chat-input,#talk')){if(parseFloat(getComputedStyle(e).fontSize)<15)out.push('font '+(e.id||e.className),getComputedStyle(e).fontSize);}
  const ch=document.getElementById('chat').getBoundingClientRect();if(ch.top<0||ch.bottom>innerHeight+15)out.push('chat off screen',Math.round(ch.top)+'..'+Math.round(ch.bottom));return out;});
 console.log(name,'too small / off screen:',JSON.stringify(small));if(small.length)bad('targets');
 // keyboard up (fake the visual viewport shrinking, as iOS does): the chat must sit above it and stay on screen
 const kb=await p.evaluate(async()=>{const i=document.getElementById('chat-input');i.focus();const vv=window.visualViewport;const h=Math.round(innerHeight*0.55);
  Object.defineProperty(vv,'height',{get:()=>h,configurable:true});Object.defineProperty(vv,'offsetTop',{get:()=>0,configurable:true});vv.dispatchEvent(new Event('resize'));await new Promise(r=>setTimeout(r,500));
  const ch=document.getElementById('chat').getBoundingClientRect(),ir=i.getBoundingClientRect();const o={vis:h,chatTop:Math.round(ch.top),chatBottom:Math.round(ch.bottom),inputBottom:Math.round(ir.bottom),kbClass:document.body.classList.contains('kb')};
  delete vv.height;delete vv.offsetTop;i.blur();vv.dispatchEvent(new Event('resize'));await new Promise(r=>setTimeout(r,200));o.after=document.body.classList.contains('kb');return o;});
 console.log(name,'keyboard',JSON.stringify(kb));if(!kb.kbClass||kb.inputBottom>kb.vis+1||kb.chatTop<0||kb.after)bad('keyboard');
 await p.evaluate(()=>document.getElementById('chat-close').click());await p.waitForTimeout(300);
 // joystick: comes to the thumb, has a dead centre, and a second finger still turns the head while walking
 const J=await p.evaluate(()=>{const r=document.getElementById('joy').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width,r.left,innerHeight-r.bottom];});
 console.log(name,'joystick size',Math.round(J[2]),'left',Math.round(J[3]),'above bottom',Math.round(J[4]));if(J[2]<120||J[2]>140)bad('joystick size');
 const tx=J[0]+50,ty=J[1]-55;await touch('touchStart',tx,ty);await p.waitForTimeout(120);
 const moved=await p.evaluate(()=>{const r=document.getElementById('joy').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,__innerscape.joy.x,__innerscape.joy.y];});
 if(Math.hypot(moved[0]-tx,moved[1]-ty)>3||moved[2]||moved[3])bad('stick did not come to the thumb '+moved);
 await touch('touchMove',tx+5,ty-4);await p.waitForTimeout(80);const dz=await p.evaluate(()=>[__innerscape.joy.x,__innerscape.joy.y]);if(dz[0]||dz[1])bad('no dead zone '+dz);
 await touch('touchMove',tx,ty-48);await p.waitForTimeout(80);const full=await p.evaluate(()=>[__innerscape.joy.x,__innerscape.joy.y]);if(Math.abs(full[1]+1)>0.02)bad('full push '+full);
 console.log(name,'stick follows thumb, dead zone',JSON.stringify(dz),'full',JSON.stringify(full.map(v=>+v.toFixed(2))));
 const y0=await p.evaluate(()=>__innerscape.player.yaw);const pos0=await p.evaluate(()=>[__innerscape.player.x,__innerscape.player.z]);
 // second finger, low on the right (where a right thumb rests): must turn the head, not comb
 const rx=W*0.78,ry=H*0.8;
 await touch('touchEnd');await p.waitForTimeout(100);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tx,y:ty,id:1},{x:rx,y:ry,id:2}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:tx,y:ty-48,id:1},{x:rx,y:ry,id:2}]});
 for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:tx,y:ty-48,id:1},{x:rx-i*12,y:ry,id:2}]});
 await p.waitForTimeout(1500);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(300);
 const y1=await p.evaluate(()=>__innerscape.player.yaw);const pos1=await p.evaluate(()=>[__innerscape.player.x,__innerscape.player.z]);
 console.log(name,'walk + low right-thumb drag: turned',(y1-y0).toFixed(2),'rad, walked',Math.hypot(pos1[0]-pos0[0],pos1[1]-pos0[1]).toFixed(1));
 if(Math.abs(y1-y0)<0.2)bad('low drag did not turn');if(Math.hypot(pos1[0]-pos0[0],pos1[1]-pos0[1])<0.5)bad('did not walk');
 // the talk button (it sits under the right thumb): a tap on it opens the chat
 await p.evaluate(()=>{const P=__innerscape.player,n=__innerscape.npcs[0];P.x=n.pos.x+1;P.z=n.pos.z+5;P.yaw=Math.atan2(1,5);P.pitch=-0.1;});await p.waitForTimeout(600);
 const tk=await p.evaluate(()=>{const e=document.getElementById('talk'),r=e.getBoundingClientRect();return [e.classList.contains('on'),r.left+r.width/2,r.top+r.height/2,Math.round(r.height)];});
 if(tk[0]){await touch('touchStart',tk[1],tk[2]);await p.waitForTimeout(60);await touch('touchEnd');await p.waitForTimeout(500);}
 const open2=await p.evaluate(()=>document.getElementById('chat').classList.contains('on'));console.log(name,'talk button shown',tk[0],'height',tk[3],'tap opens chat',open2);if(!tk[0]||!open2||tk[3]<44)bad('talk button');
 await p.evaluate(()=>document.getElementById('chat-close').click());await p.waitForTimeout(300);
 // HUD clear of the stick
 const ov=await p.evaluate(()=>{const R=id=>document.getElementById(id).getBoundingClientRect();const j=R('joy');const out=[];document.getElementById('hint').classList.add('on');for(const id of ['hint','mark','mute']){const r=R(id);if(r.width&&!(r.right<j.left||r.left>j.right||r.bottom<j.top||r.top>j.bottom))out.push(id);}return out;});
 console.log(name,'HUD overlapping stick:',JSON.stringify(ov));if(ov.length)bad('overlap');
 await c.close();}
// quality ladder, rendering ON: software GL is far too slow for the top rung, so it must step down by itself, and then stop changing
{const c=await b.newContext({...devices['iPhone 15 Pro'],viewport:{width:393,height:659},deviceScaleFactor:2});const p=await c.newPage();
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200));if(m.text().startsWith('ready in'))console.log('render on:',m.text(),'(software GL)');});p.on('pageerror',e=>errs.push('PAGEERR '+e.message.slice(0,300)));
 await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'commit'});await p.waitForFunction('window.__innerscape && !document.getElementById("enter").disabled',null,{timeout:180000});
 const q=()=>p.evaluate(()=>[__innerscape.Q.tier,document.getElementById('c').width]);const q0=await q();let q1=q0;
 for(let i=0;i<20&&q1[0]<4;i++){await p.waitForTimeout(3000);q1=await q();}
 console.log('ladder: rung/canvas width at start',JSON.stringify(q0),'-> after stepping',JSON.stringify(q1));if(q1[0]<3)bad('ladder did not step down');
 await c.close();}
console.log('ERRORS',errs.length,errs.slice(0,5));console.log(fail||errs.length?'MOBILE TEST FAILED':'MOBILE TEST OK');await b.close();})();
