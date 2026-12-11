// usage: node snap.cjs "<query>" W H "<js returning dataURL | 'png'>" out.png [touch]
const {chromium}=require('/tmp/pw/node_modules/playwright');const fs=require('fs');
(async()=>{const [q,w,h,...rest]=process.argv.slice(2);const touch=process.env.TOUCH;
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:+w,height:+h},deviceScaleFactor:+(process.env.DPR||2),hasTouch:!!touch,isMobile:!!touch});
const p=await ctx.newPage();let n=0;
p.on('console',m=>{if(m.type()==='error'&&n++<6)console.log('CERR',m.text().slice(0,400))});
p.on('pageerror',e=>{if(n++<6)console.log('PERR',e.message.slice(0,400))});
await p.goto('http://127.0.0.1:8791/room/index.html?'+q);
await p.waitForFunction('window.READY',null,{timeout:240000});
const all=[];for(let i=0;i<rest.length;i+=2){const d=await p.evaluate(rest[i]);if(typeof d==='string'&&d.startsWith('data:'))all.push(d);const out=rest[i+1]||'';
if(process.env.UI&&typeof d==='string'&&d.startsWith('data:')){await p.evaluate(u=>{window.__freeze=1;let i=document.getElementById('__bg');if(!i){i=document.createElement('img');i.id='__bg';i.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:1';document.body.insertBefore(i,document.body.children[1]);}i.src=u;},d);await p.waitForTimeout(700);const buf=await p.screenshot();const o=out.includes('/')?out:'/home/ubuntu/clawd/tmp/innerscape/'+out;fs.writeFileSync(o,buf);all.push('data:image/png;base64,'+buf.toString('base64'));console.log('ui',out);await p.evaluate(()=>{window.__freeze=0;});}
else if(typeof d==='string'&&d.startsWith('data:')){fs.writeFileSync(out.includes('/')?out:'/home/ubuntu/clawd/tmp/innerscape/'+out,Buffer.from(d.split(',')[1],'base64'));console.log('ok',out);}
else console.log('RES',JSON.stringify(d).slice(0,600));}
if(process.env.SHEET&&all.length){const d=await p.evaluate(async([urls,H])=>{const ims=await Promise.all(urls.map(u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=u;})));const ws=ims.map(i=>Math.round(i.width*H/i.height));const c=document.createElement('canvas');c.width=ws.reduce((a,b)=>a+b+6,-6);c.height=H;const g=c.getContext('2d');let x=0;ims.forEach((im,k)=>{g.drawImage(im,x,0,ws[k],H);x+=ws[k]+6;});return c.toDataURL('image/jpeg',0.88);},[all,+(process.env.SH||1000)]);fs.writeFileSync('/home/ubuntu/clawd/tmp/innerscape/'+process.env.SHEET,Buffer.from(d.split(',')[1],'base64'));console.log('sheet');}
await b.close();})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
