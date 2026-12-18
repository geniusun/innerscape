// a real finger drag (CDP touch events) across the opening: do the points get stirred, does the button still work after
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
  const mid = await p.evaluate(() => window.__ob.pokes.map(k => ({ x: +k.x.toFixed(2), y: +k.y.toFixed(2), s: +k.s.toFixed(2), v: +Math.hypot(k.vx, k.vy).toFixed(2) })));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  console.log(JSON.stringify(mid));
  ok(mid[0].s > .5, 'the finger itself stirs (strength ' + mid[0].s + ')');
  ok(mid[0].v > .2, 'the stir carries the finger\'s speed (' + mid[0].v + ')');
  ok(mid.slice(1).filter(k => k.s > .1).length >= 2, 'eddies are left along the path (' + mid.slice(1).filter(k => k.s > .1).length + ')');
  ok(await p.evaluate(() => document.body.dataset.scene) === 'open', 'a drag that starts on the words does not press anything');
  await p.waitForTimeout(4000);
  const after = await p.evaluate(() => Math.max(...window.__ob.pokes.map(k => k.s)));
  ok(after < .08, 'four seconds after the finger lifts the stir has died away (' + after.toFixed(3) + ')');
  await p.tap('#bot button.go'); await p.waitForFunction(() => document.body.dataset.scene === 'birth', null, { timeout: 5000 }).catch(() => {});
  ok(await p.evaluate(() => document.body.dataset.scene) === 'birth', 'the button still goes on to the birthday');
  ok(await p.evaluate(() => window.__ob.T.gather) === 1, 'and the points are told to draw in');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log(`\n${pass} / ${n} passed`);
  await b.close();
})();
