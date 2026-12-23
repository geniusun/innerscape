// contact sheet: node onboard-opus/test/sheet.cjs out.jpg <cols> <thumb-w> a.png b.png ...   (absolute or cwd-relative files)
const { chromium } = require('/tmp/pw/node_modules/playwright'); const fs = require('fs');
(async () => { const [out, cols, tw, ...files] = process.argv.slice(2); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: cols * (+tw + 6) + 6, height: 100 } });
  await p.setContent(`<body style="margin:0;padding:6px 0 0 6px;background:#3a3a3a;display:flex;flex-wrap:wrap;gap:6px">${files.map(f => `<img src="data:image/${/jpg$/.test(f) ? 'jpeg' : 'png'};base64,${fs.readFileSync(f).toString('base64')}" style="width:${tw}px;display:block">`).join('')}</body>`);
  await p.waitForFunction(() => [...document.images].every(i => i.complete)); await p.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 }); await b.close(); })();
