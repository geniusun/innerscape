// node tools/snap.cjs <page.html?query-base> <outdir> shot1 shot2 ...   env: W,H,PORT,EXTRA
const {chromium}=require('/tmp/pw/node_modules/playwright');const fs=require('fs');
(async()=>{const [page,out,...shots]=process.argv.slice(2);const W=+process.env.W||1280,H=+process.env.H||720;fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let errs=0;
for(const s of shots){const t=Date.now();const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1,hasTouch:!!process.env.TOUCH,isMobile:!!process.env.TOUCH});
p.on('console',m=>{if(process.env.LOG&&m.type()==='log')console.log('L',m.text().slice(0,200));if((m.type()==='error'||m.type()==='warning')&&!m.text().includes('PCFSoftShadowMap')){errs++;console.log('C['+s+']',m.text().slice(0,300));}});let bad;const dead=new Promise((_,rej)=>bad=rej);p.on('pageerror',e=>{bad(new Error('pageerror '+e.message));errs++;console.log('E['+s+']',e.message.slice(0,300));});
const sep=page.includes('?')?'&':'?';
await p.goto(`http://127.0.0.1:${process.env.PORT||8766}/${page}${sep}shot=${s}&w=${W}&h=${H}${process.env.EXTRA||''}`);
try{await Promise.race([dead,p.waitForFunction('window.SHOT',null,{timeout:+process.env.TIMEOUT||240000})]);if(process.env.DOM){await p.waitForTimeout(300);await p.screenshot({path:`${out}/${s}.png`});console.log(s,'dom ok');await p.close();continue;}const d=await p.evaluate('window.SHOT');
const ext=d.startsWith('data:image/png')?'png':'jpg';fs.writeFileSync(`${out}/${s}.${ext}`,Buffer.from(d.split(',')[1],'base64'));console.log(s,'ok',Date.now()-t,'ms');}catch(e){console.log(s,'FAIL',e.message.slice(0,200));errs++;}
await p.close();}
console.log('errors',errs);await b.close();})();
