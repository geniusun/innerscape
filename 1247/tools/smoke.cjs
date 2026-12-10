// loads the page the way a phone does, with rendering on, goes in, walks, strikes the bell: any console error fails.  node tools/smoke.cjs [url]
const {chromium,devices}=require('/tmp/pw/node_modules/playwright');
(async()=>{const url=process.argv[2]||`http://127.0.0.1:${process.env.PORT||8771}/1247/index.html?fresh&day`;
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const c=await b.newContext({...devices['iPhone 15 Pro'],viewport:{width:393,height:659},deviceScaleFactor:2});const p=await c.newPage();const errs=[];
p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+': '+m.text().slice(0,300));else if(m.text().startsWith('ready')||m.text().startsWith('tree'))console.log(' page:',m.text());});p.on('pageerror',e=>errs.push('PAGEERR '+e.message.slice(0,300)));
p.on('requestfailed',r=>errs.push('REQFAIL '+r.url().slice(-60)));p.on('response',r=>{if(r.status()>=400)errs.push(r.status()+' '+r.url().slice(-60));});
await p.goto(url,{timeout:120000});await p.waitForFunction('window.__ready',null,{timeout:240000});
console.log(' title:',await p.title(),'· owner:',await p.evaluate(()=>__w.OWNER),'· tier',await p.evaluate(()=>__w.Q.tier));
await p.tap('#enter');await p.waitForTimeout(6000);
await p.evaluate(()=>{const t=__w.TARGETS[0];__w.player.x=t.pos.x+1.5;__w.player.z=t.pos.z+1.5;t.act();});await p.waitForTimeout(5000);
const st=await p.evaluate(()=>({found:Object.keys(__w.ST.found),calls:__w.info.render.calls,tris:__w.info.render.triangles,line:document.getElementById('line').textContent,tier:__w.Q.tier,t:+__w.S.t.toFixed(1)}));
console.log(' state:',JSON.stringify(st));console.log('ERRORS',errs.length,errs.slice(0,6));console.log(errs.length||!st.found.includes('bell')?'SMOKE FAILED':'SMOKE OK');await b.close();})();
