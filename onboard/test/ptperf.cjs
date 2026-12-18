// frame time of the opening with and without the points, per rung: node onboard/test/ptperf.cjs > onboard/shots/pt-perf.txt
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const q of ['tier=0&nopt=1', 'tier=0', 'tier=1', 'tier=3&nopt=1', 'tier=3']) {
    const ctx = await b.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: 393, height: 659 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(`http://127.0.0.1:${process.env.PORT || 8791}/onboard/index.html?fresh=1&stay=1&t=20&${q}`);
    await p.waitForTimeout(9000);
    const t0 = Date.now(); const r = await p.evaluate(() => { const f = window.__perf; return { ms: +f.ms.toFixed(1), max: +f.max.toFixed(0), js: +f.js.toFixed(2), canvas: f.cw + 'x' + f.ch, pts: f.pts, busy: f.busy, frames: window.__frames }; });
    console.log(q.padEnd(16), JSON.stringify(r), 'evaluate round trip', Date.now() - t0, 'ms', errs.length ? 'ERRORS ' + errs.join(' | ') : '');
    await ctx.close();
  }
  await b.close();
})();
