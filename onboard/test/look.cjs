// one frame of a given step: node onboard/test/look.cjs out.png "st=3&b=1995-3-10-6&a=forest,clear,say,root" [W] [H] [waitMs]
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const [out, qs = 'st=-1', W = 393, H = 659, ms = 2500] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: +W, height: +H } });
  const p = await ctx.newPage();
  p.on('console', m => console.log('C', m.text().slice(0, 300))); p.on('pageerror', e => console.log('E', e.message));
  await p.goto(`http://127.0.0.1:8791/onboard/index.html?fresh=1&stay=1&q=1.5&${qs}`);
  await p.waitForTimeout(+ms);
  await p.screenshot({ path: out });
  console.log('ok', out);
  await b.close();
})();
