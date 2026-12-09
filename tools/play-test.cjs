// walks the whole thing headless with rendering off: node tools/play-test.cjs
const {chromium}=require('/tmp/pw/node_modules/playwright');
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:900,height:520}});let errs=[];
p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200));});p.on('pageerror',e=>errs.push('PAGEERR '+e.message.slice(0,300)));
await p.goto(`http://127.0.0.1:${process.env.PORT||8766}/index.html?norender&speed=${process.env.SPEED||3}${process.env.EXTRA||''}`);
await p.waitForFunction('window.__innerscape && !document.getElementById("enter").disabled',null,{timeout:120000});
const ev=f=>p.evaluate(f);const log=(k,v)=>console.log(k.padEnd(22),JSON.stringify(v));
await p.click('#enter');await p.waitForTimeout(600);
log('mode after enter',await ev(()=>__innerscape.S.mode));
// 1 walk forward with W
const z0=await ev(()=>__innerscape.player.z);await p.keyboard.down('KeyW');await p.waitForTimeout(1200);await p.keyboard.up('KeyW');
log('walked dz',await p.evaluate(z0=>+(__innerscape.player.z-z0).toFixed(2),z0));
// 2 belt blocks, corridor open until first gate
await ev(()=>{const P=__innerscape.player;P.x=0;P.z=98;P.yaw=0;P.pitch=-0.25;});
await p.keyboard.down('KeyW');await p.waitForTimeout(2500);await p.keyboard.up('KeyW');
log('stopped at gate z',await ev(()=>+__innerscape.player.z.toFixed(1)));
// 3 comb with real pointer drags over the lower half of the screen
for(let k=0;k<9;k++){await p.mouse.move(250,400);await p.mouse.down();for(let i=0;i<14;i++)await p.mouse.move(250+i*30,400-(i%2)*25,{steps:2});await p.mouse.up();}
log('gate0 after drags',await ev(()=>+__innerscape.G.uGate.value[0].w.toFixed(2)));
log('finger/comb painted',await ev(()=>{let n=0;const d=__innerscape.comb.data;for(let i=0;i<d.length;i+=4)if(d[i]!==128||d[i+1]!==128)n++;return n;}));
// finish gates through the same code path
await ev(()=>{const I=__innerscape;for(let g=0;g<3;g++){const gt=I.G.uGate.value[g];for(let i=0;i<60&&gt.w<1;i++)I.combAt({x:(i%5)-2,z:gt.y+(i%3)-1},1,0,3);}});
log('gatesDone',await ev(()=>__innerscape.S.gatesDone));
await p.keyboard.down('KeyW');await p.waitForTimeout(5200);await p.keyboard.up('KeyW');
log('through to z',await ev(()=>+__innerscape.player.z.toFixed(1)));
// 4 brush the arc
await ev(()=>{const I=__innerscape;for(let i=0;i<=30;i++){const a=(i/30*2-1)*0.36;for(const r of [41,43,44.5])I.combAt({x:Math.sin(a)*r,z:Math.cos(a)*r},1,0,2);}});
log('arcDone',await ev(()=>[__innerscape.S.arcDone,+__innerscape.S.arcFrac.toFixed(2)]));
// 5 climb the gully
await ev(()=>{const P=__innerscape.player;P.x=0;P.z=40;P.yaw=0;P.pitch=0;});
await p.keyboard.down('KeyW');await p.waitForFunction('__innerscape.S.onSummit && __innerscape.player.z<1.5',null,{timeout:30000}).catch(()=>{});await p.keyboard.up('KeyW');
log('climbed',await ev(()=>({x:+__innerscape.player.x.toFixed(1),z:+__innerscape.player.z.toFixed(1),y:+__innerscape.player.y.toFixed(1),top:__innerscape.S.onSummit})));
// 6 turn the stone with a drag on the lower half
await p.mouse.move(200,420);await p.mouse.down();for(let i=0;i<40;i++){await p.mouse.move(200+i*6,420);await p.waitForTimeout(15);}await p.mouse.up();
log('rot after drag',await ev(()=>+__innerscape.G.uRot.value.toFixed(3)));
await ev(()=>{__innerscape.G.uRot.value=-0.93;});await p.waitForTimeout(1500);
log('mode (climax?)',await ev(()=>__innerscape.S.mode));
await p.waitForFunction('document.getElementById("reveal").classList.contains("on")',null,{timeout:60000});
log('reveal shown at t',await ev(()=>+__innerscape.S.climaxT.toFixed(1)));
await p.waitForTimeout(2600);
const btns=await p.$$('#keys button');await btns[3].click();await p.click('#key-more');
log('key line',await ev(()=>document.getElementById('key-line').textContent.slice(0,18)+' | '+document.getElementById('key-deep').textContent.slice(0,16)));
await p.click('#back');await p.waitForTimeout(800);
log('after',await ev(()=>({mode:__innerscape.S.mode,gui:__innerscape.npcs[2].visible,ring:+__innerscape.world.ring.position.y.toFixed(2),lie:+__innerscape.G.uLieR.value.toFixed(0)})));
// 7 walk the road over the ring and up
await p.keyboard.down('KeyW');await p.waitForTimeout(9000);await p.keyboard.up('KeyW');
log('road walk',await ev(()=>({z:+__innerscape.player.z.toFixed(1),y:+__innerscape.player.y.toFixed(1)})));
// 8 chat with each sprite
for(const i of [0,1,2]){await p.evaluate(i=>{window.__openChat(__innerscape.npcs[i]);},i);await p.waitForTimeout(300);
 const chip=await p.$('#chat-chips button');if(chip){await chip.click();await p.waitForTimeout(2600);}
 await p.fill('#chat-input','你是谁');await p.keyboard.press('Enter');await p.waitForTimeout(2200);
 log('chat '+i,await ev(()=>[...document.querySelectorAll('#chat-log p.npc')].map(e=>e.textContent.slice(0,14))));await p.click('#chat-close');}
log('share text',await ev(async()=>{let t='';navigator.clipboard.writeText=async x=>{t=x};document.getElementById('share').click();await new Promise(r=>setTimeout(r,50));return t;}));
console.log('ERRORS',errs.length,errs.slice(0,5));await b.close();})();
