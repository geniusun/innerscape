// a real finger drag (CDP touch events) across the opening: does the eye slide with it and drift back, does the button still work after
// node onboard/test/drag.cjs > onboard/shots/drag-test.txt
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: 393, height: 659 } });
  const p = await ctx.newPage(); const errs = []; let pass = 0, n = 0;
  const ok = (c, m) => { n++; if (c) pass++; console.log(c ? '  ok  ' : '  FAIL', m); };
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${process.env.PORT || 8791}/onboard/index.html?fresh=1&stay=1&norender=1`);
  await p.waitForSelector('#bot button.go'); await p.waitForTimeout(1500);
  const cdp = await ctx.newCDPSession(p);
  const pts = []; for (let i = 0; i <= 12; i++) pts.push([90 + i * 18, 200 + i * 16]);   // across the title and down through the middle
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0][0], y: pts[0][1] }] });
  for (const [x, y] of pts.slice(1)) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); await p.waitForTimeout(30); }
  const mid = await p.evaluate(() => ({ t: window.__ob.parT.slice(), p: window.__ob.par.slice() }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  console.log(JSON.stringify(mid));
  ok(mid.t[0] > .8 && mid.t[1] > .8, 'the drag slides the eye the way the finger went (target ' + mid.t.map(v => v.toFixed(2)) + ')');
  ok(Math.abs(mid.t[0]) <= 1 && Math.abs(mid.t[1]) <= 1, 'and no further than the limit');
  ok(mid.p[0] > .05 && mid.p[0] < mid.t[0], 'the camera eases after it, it does not jump (' + mid.p[0].toFixed(2) + ')');
  ok(await p.evaluate(() => document.body.dataset.scene) === 'open', 'a drag that starts on the words does not press anything');
  await p.waitForTimeout(6000);
  const after = await p.evaluate(() => Math.hypot(...window.__ob.par));
  ok(after < .12, 'six seconds after the finger lifts the view has drifted back (' + after.toFixed(3) + ')');
  ok(await p.evaluate(() => window.__ob.kick) < 0, 'nothing has kicked yet');
  await p.tap('#bot button.go'); await p.waitForFunction(() => document.body.dataset.scene === 'birth', null, { timeout: 5000 }).catch(() => {});
  ok(await p.evaluate(() => document.body.dataset.scene) === 'birth', 'the button still goes on to the birthday');
  ok(await p.evaluate(() => window.__ob.T.gather) === 1, 'and the shells are told to draw in');
  ok(await p.evaluate(() => window.__ob.kicks) === 1, 'with one kick');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log(`\n${pass} / ${n} passed`);
  await b.close();
})();
