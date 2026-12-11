// node tools/eval.cjs "query" "js expression"  -> prints the result (keep it short)
const {chromium}=require('/tmp/pw/node_modules/playwright');
(async()=>{const [qs,expr]=process.argv.slice(2);const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:400,height:300}});p.on('pageerror',e=>console.log('E',e.message.slice(0,300)));
await p.goto(`http://127.0.0.1:${process.env.PORT||8773}/stone/index.html?norender&fresh&${qs}`);await p.waitForFunction('window.__ready',null,{timeout:120000});
console.log(String(await p.evaluate(expr)).slice(0,3000));await b.close();})();
