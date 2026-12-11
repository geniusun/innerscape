// rendered smoke: boot with real frames (SwiftShader), reach the poster, glide in, a few frames of play; report console errors
const { chromium } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const url = process.argv[2] || 'http://127.0.0.1:8795/spring/index.html?asowner&fresh&skip&quick&speed=4&low';
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 393, height: 659 } }); const errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 300)); else if (m.text().startsWith('ready')) console.log(m.text()); }); p.on('pageerror', e => errs.push('PERR ' + e.message.slice(0, 300)));
  await p.goto(url); await p.waitForFunction("window.__w && __w.S.mode === 'poster'", null, { timeout: 240000 });
  await p.click('#po-go'); await p.waitForFunction("__w.S.mode === 'play'", null, { timeout: 240000 }); await p.waitForTimeout(3000);
  console.log('mode', await p.evaluate('__w.S.mode'), 'tris', await p.evaluate('__w.info.render.triangles'), 'calls', await p.evaluate('__w.info.render.calls'), 'errors', errs.length); errs.slice(0, 5).forEach(e => console.log('  ', e));
  await b.close();
})();
