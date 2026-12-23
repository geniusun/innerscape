// one pinned frame: node onboard-opus/test/look.cjs out.png "st=3&b=1995-3-10-6&a=forest,clear,grow,say,root" [W] [H] [ui=0]
const { chromium, devices } = require('/tmp/pw/node_modules/playwright'); const fs = require('fs');
(async () => {
  const [out, qs = '', W = 393, H = 659, ui = '0'] = process.argv.slice(2); const t0 = Date.now();
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const kill = setTimeout(() => { console.log('TIMEOUT', out); b.close().then(() => process.exit(1)); }, 150000);
  const ctx = await b.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: +W, height: +H } }); const p = await ctx.newPage();
  p.on('console', m => console.log('C', m.text().slice(0, 900))); p.on('pageerror', e => { console.log('E', e.message, (e.stack || '').split('\n')[1]); b.close().then(() => process.exit(1)); });
  await p.goto(`http://127.0.0.1:${process.env.PORT || 8791}/onboard-opus/index.html?pin=1&fresh=1&${qs.includes("q=") ? "" : "q=1.5&"}${qs}`);
  await p.waitForFunction('window.__shot', null, { timeout: 140000 });
  if (ui === '1') { await p.waitForTimeout(1500); await p.screenshot({ path: out, timeout: 120000 }); }
  else { const d = await p.evaluate(() => document.getElementById('c').toDataURL('image/png')); fs.writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); }
  console.log('ok', out, Date.now() - t0, 'ms'); clearTimeout(kill); await b.close();
})();
