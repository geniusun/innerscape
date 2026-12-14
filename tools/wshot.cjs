// one frame of the walk view: node tools/wshot.cjs <out.png> "<query>" [W H] [touch]
const { chromium } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const [out, query, W = 860, H = 540, touch] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1, hasTouch: !!touch, isMobile: !!touch }); let errs = 0;
  p.on('console', m => { if (m.type() === 'error') { errs++; console.log('C', m.text().slice(0, 300)); } });
  p.on('pageerror', e => { errs++; console.log('E', e.message.slice(0, 300)); });
  const t = Date.now();
  await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/world/index.html?go=1&hud=0&q=1&freeze=3&${query}`, { waitUntil: 'commit', timeout: 120000 });
  await p.waitForFunction('window.READY', null, { timeout: 580000 });
  const info = await p.evaluate(() => { const P = __walk.P; return [P.x, P.z, P.y, __walk.standH(P.x, P.z)].map(v => +v.toFixed(2)); });
  const d = await p.evaluate(() => document.getElementById('gl').toDataURL('image/png')); require('fs').writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); console.log(out, 'ok', Date.now() - t, 'ms', 'P', info, 'errors', errs); await b.close();
})();
