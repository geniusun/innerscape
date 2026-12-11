// still from the page's own canvas (software GL): node tools/snap.cjs out.jpg "shot=spawn&..." [w] [h]
const {chromium}=require('/tmp/pw/node_modules/playwright');const fs=require('fs');
(async()=>{const [out,qs,w,h]=process.argv.slice(2);const t=Date.now();
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:+w||1280,height:+h||720}});let errs=0;
p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){if(errs++<6)console.log('C',m.text().slice(0,400));}});p.on('pageerror',e=>{if(errs++<6)console.log('E',e.message.slice(0,400));});
await p.goto(`http://127.0.0.1:${process.env.PORT||8773}/stone/index.html?${qs}`);
try{await p.waitForFunction('window.SHOT',null,{timeout:180000});}catch(e){console.log('TIMEOUT');await b.close();process.exit(1);}
if(qs.includes('dom')){await p.screenshot({path:out,type:'jpeg',quality:90});}else{const d=await p.evaluate('window.SHOT');fs.writeFileSync(out,Buffer.from(d.split(',')[1],'base64'));}
console.log('ok',out,Date.now()-t,'ms','errs',errs);await b.close();})();
