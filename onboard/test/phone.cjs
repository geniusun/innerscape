// the opening as an iPhone 15 Pro gets it: 393x659 at 3 device pixels, the renderer string says Apple GPU, no q / tier override
// node onboard/test/phone.cjs out.png ["t=95&pt=9"] [frames]     PORT=8796 for another copy of the page
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const [out, qs = 't=95&pt=9', fr = 10] = process.argv.slice(2);
  const t0 = Date.now();
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: 393, height: 659 }, deviceScaleFactor: 3 });
  await ctx.addInitScript(() => {
    for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
      const gp = C.prototype.getParameter;
      C.prototype.getParameter = function (k) { return k === 37446 ? 'Apple GPU' : k === 37445 ? 'Apple Inc.' : gp.call(this, k); };
    }
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 6 });
    Object.defineProperty(screen, 'width', { get: () => 393 }); Object.defineProperty(screen, 'height', { get: () => 852 });
  });
  const p = await ctx.newPage();
  p.on('console', m => console.log('C', m.text().slice(0, 600))); p.on('pageerror', e => console.log('E', e.message));
  await p.goto(`http://127.0.0.1:${process.env.PORT || 8791}/onboard/index.html?fresh=1&stay=1&fps=2&perf=1&${qs}`);
  await p.waitForFunction(`window.__frames>=${+fr}`, null, { timeout: 540000 });
  console.log('perf', JSON.stringify(await p.evaluate(() => { const q = window.__perf; return { tier: q.tier, start: q.start, dpr: devicePixelRatio, canvas: q.cw + 'x' + q.ch, volume: q.nw + 'x' + q.nh, steps: q.steps, points: q.pts, cls: q.cls }; })));
  await p.screenshot({ path: out, timeout: 300000 });
  console.log('ok', out, Date.now() - t0, 'ms');
  await b.close();
})();
