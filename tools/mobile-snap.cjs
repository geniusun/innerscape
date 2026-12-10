// phone stills with the HUD on top: node tools/mobile-snap.cjs <out.png> <shot> [W H] [extra query]
// iPhone 15 Pro emulation (touch, mobile UA); the canvas is exported, swapped for an <img>, then the page is photographed.
const {chromium,devices}=require('/tmp/pw/node_modules/playwright');
(async()=>{const [out,shot,W=390,H=844,extra='']=process.argv.slice(2);
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const c=await b.newContext({...devices['iPhone 15 Pro'],viewport:{width:+W,height:+H},deviceScaleFactor:2});const p=await c.newPage();let errs=0;
p.on('console',m=>{if(m.type()==='error'){errs++;console.log('C',m.text().slice(0,200));}});p.on('pageerror',e=>{errs++;console.log('E',e.message.slice(0,200));});
await p.goto(`http://127.0.0.1:${process.env.PORT||8766}/index.html?shot=${shot}&dom&touch&pr=2${extra}`,{waitUntil:'commit',timeout:120000});
await p.waitForFunction('window.SHOT',null,{timeout:240000});await p.waitForTimeout(400);
if(process.env.EVAL)await p.evaluate(process.env.EVAL);await p.waitForTimeout(300);
await p.screenshot({path:out});console.log(out,'errors',errs);await b.close();})();
