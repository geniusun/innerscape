const { chromium } = require('/tmp/pw/node_modules/playwright');
(async () => { const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const errs = [];
  for (const [who, q] of [['owner', '?k=' + process.argv[2] + '&fresh&skip&quick&speed=4&low'], ['friend', '?fresh&quick&speed=4&low']]) { const p = await b.newPage({ viewport: { width: 393, height: 659 } }); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 200)); }); p.on('pageerror', e => errs.push('PERR ' + e.message.slice(0, 200)));
    await p.goto('https://geniusun.github.io/innerscape/spring/' + q); await p.waitForFunction("window.__w && __w.S.mode === 'poster'", null, { timeout: 240000 });
    console.log(who, 'OWNER', await p.evaluate('__w.OWNER'), '|', await p.textContent('#po-line'), '|', await p.textContent('#po-go')); await p.close(); }
  console.log('errors', errs.length); errs.slice(0, 3).forEach(e => console.log('  ', e)); await b.close(); })();
