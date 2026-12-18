// one frame of a given step: node onboard/test/look.cjs out.png "st=3&b=1995-3-10-6&a=forest,clear,say,root" [W] [H] [frames]
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const [out, qs = 'st=-1', W = 393, H = 659, fr = 14] = process.argv.slice(2);
  const t0 = Date.now();
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: +W, height: +H } });
  const p = await ctx.newPage();
  p.on('console', m => console.log('C', m.text().slice(0, 600))); p.on('pageerror', e => console.log('E', e.message));
  await p.goto(`http://127.0.0.1:${process.env.PORT || 8791}/onboard/index.html?fresh=1&stay=1&q=1.5&fps=4&${qs}`);
  await p.waitForFunction(`window.__frames>=${+fr}`, null, { timeout: 240000 });   // let the volume settle over a few frames
  await p.screenshot({ path: out, timeout: 120000 });
  console.log('ok', out, Date.now() - t0, 'ms');
  await b.close();
})();
