// webglcontextlost / restored, logic only (the frames are not drawn): node tools/context-loss-test.cjs > world/shots/context-loss-test.txt
const {chromium,devices}=require('/tmp/pw/node_modules/playwright');
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const c=await b.newContext({...devices['iPhone 15 Pro'],viewport:{width:200,height:340},deviceScaleFactor:1});const p=await c.newPage();
p.on('console',m=>{const x=m.text();if(/lost|restore|error|failed/i.test(x))console.log('C',x.slice(0,200));});p.on('pageerror',e=>console.log('PAGEERR',e.message.slice(0,300)));
let navs=0;p.on('framenavigated',f=>{if(f===p.mainFrame())navs++;});
await p.goto('http://127.0.0.1:8791/world/index.html?go=1&norender=1&fresh=1&q=0.3',{waitUntil:'commit'});await p.waitForFunction('window.READY',null,{timeout:200000});
const q0=await p.evaluate(()=>__q());
await p.evaluate(()=>{const gl=document.getElementById('gl').getContext('webgl2');window.__ext=gl.getExtension('WEBGL_lose_context');__ext.loseContext();});
await p.waitForTimeout(800);const q1=await p.evaluate(()=>({q:__q(),gl:document.getElementById('gl').getContext('webgl2').isContextLost()}));await p.waitForTimeout(300);const q1b=await p.evaluate(()=>__q().fcount);
const t=Date.now();await p.evaluate(()=>__ext.restoreContext());
await p.waitForFunction('!__q().lost',null,{timeout:200000});const ms=Date.now()-t;const f=(await p.evaluate(()=>__q())).fcount;await p.waitForTimeout(500);
const q2=await p.evaluate(()=>({q:__q(),gl:document.getElementById('gl').getContext('webgl2').isContextLost(),err:document.getElementById('gl').getContext('webgl2').getError()}));
console.log(JSON.stringify({before:{lost:q0.lost,f:q0.fcount},during:{lost:q1.q.lost,glLost:q1.gl,framesWhileLost:q1b-q1.q.fcount},restoreMs:ms,after:{lost:q2.q.lost,glLost:q2.gl,glError:q2.err,framesAfter:q2.q.fcount-f,shadowTexel:q2.q.sh},navigations:navs}));
await b.close();})();
