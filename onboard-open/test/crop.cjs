// native-size crop: node crop.cjs in.png out.png x y w h
const { chromium } = require('/tmp/pw/node_modules/playwright'); const fs = require('fs');
(async () => { const [i, o, x, y, w, h] = process.argv.slice(2); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h } }); await p.setContent(`<body style="margin:0;overflow:hidden"><img style="margin:-${y}px 0 0 -${x}px" src="data:image/png;base64,${fs.readFileSync(i).toString('base64')}">`); await p.waitForTimeout(300); await p.screenshot({ path: o }); await b.close(); })();
