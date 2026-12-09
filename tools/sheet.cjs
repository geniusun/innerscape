// contact sheet: node tools/sheet.cjs out.png "title" imgA imgB ... [--row label] ; rows separated by --row
const {chromium}=require('/tmp/pw/node_modules/playwright');const fs=require('fs');const path=require('path');
(async()=>{const [out,...rest]=process.argv.slice(2);let rows=[],cur=null;
for(let i=0;i<rest.length;i++){if(rest[i]==='--row'){cur={label:rest[++i],imgs:[]};rows.push(cur);}else cur.imgs.push(rest[i]);}
const uri=f=>{const b=fs.readFileSync(f);const ext=path.extname(f).slice(1).replace('jpg','jpeg');return `data:image/${ext};base64,${b.toString('base64')}`;};
const H=+process.env.H||230;
const html=`<body style="margin:0;background:#111;color:#ddd;font:12px sans-serif">`+rows.map(r=>`<div style="padding:4px 6px">${r.label}</div><div style="display:flex;gap:4px;padding:0 4px">`+r.imgs.map(f=>`<div><img src="${uri(f)}" style="height:${H}px;display:block"><div style="max-width:300px;overflow:hidden;white-space:nowrap">${path.basename(f).slice(0,40)}</div></div>`).join('')+`</div>`).join('')+`</body>`;
const b=await chromium.launch();const p=await b.newPage({viewport:{width:+process.env.W||1500,height:600}});await p.setContent(html);await p.waitForTimeout(400);
await p.screenshot({path:out,fullPage:true,type:out.endsWith('.jpg')?'jpeg':'png',quality:out.endsWith('.jpg')?82:undefined});await b.close();console.log('sheet',out);})();
