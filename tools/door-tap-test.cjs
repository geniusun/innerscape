const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const phone of [true, false]) {
    const c = await b.newContext(phone ? { ...devices['iPhone 15 Pro'], viewport: { width: 390, height: 844 } } : { viewport: { width: 1280, height: 720 } });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://127.0.0.1:8791/world/index.html?go=1&norender=1&x=0.5&z=-296.9&yaw=0.1', { waitUntil: 'commit' });
    await p.waitForFunction('window.READY', null, { timeout: 300000 }); await p.waitForTimeout(500);
    const st = () => p.evaluate(() => ({ door: __walk.door(), cap: document.getElementById('cap').textContent, shown: document.body.classList.contains('door'), lz: +(__walk.P.z - __walk.SZ).toFixed(2) }));
    const a = await st();
    if (phone) await p.touchscreen.tap(250, 400); else await p.keyboard.press('KeyE');
    await p.waitForTimeout(3200); const d = await st();
    console.log(phone ? 'PHONE tap' : 'DESKTOP key E', 'before', JSON.stringify(a), 'after', JSON.stringify(d), 'errors', errs.length, (!a.door.go && a.cap === '推门' && a.shown && d.door.go && d.door.t === 1 && !d.shown) ? 'OK' : 'FAIL');
    await c.close();
  }
  await b.close();
})();
