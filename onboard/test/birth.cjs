// the birth of the opening on its real clock (logic only): when the words come, that a touch skips it, that ?fast and ?t start after it
// node onboard/test/birth.cjs > onboard/shots/birth-test.txt
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let pass = 0, n = 0; const ok = (c, m) => { n++; if (c) pass++; console.log(c ? '  ok  ' : '  FAIL', m); };
  const open = async qs => { const ctx = await b.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: 393, height: 659 } }); const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); const t0 = Date.now(); await p.goto(`http://127.0.0.1:${process.env.PORT || 8791}/onboard/index.html?fresh=1&stay=1&norender=1${qs}`); p.t0 = t0; return p; };
  const shown = p => p.evaluate(() => document.body.dataset.scene === 'open' && !document.getElementById('ui').classList.contains('out'));
  const op = (p, sel) => p.evaluate(s => +getComputedStyle(document.querySelector(s)).opacity, sel);
  let p = await open('');
  await p.waitForTimeout(3000);
  const mid = await p.evaluate(() => window.__ob.bT);
  ok(mid > 1.5 && mid < 3.6, 'three seconds in, the birth clock is running (' + mid.toFixed(2) + ' s)');
  ok(!(await shown(p)), 'and no words are on the empty picture');
  ok(await op(p, '#tilt') === 0, 'nor the tilt switch');
  await p.waitForFunction(() => document.body.dataset.scene === 'open' && !document.getElementById('ui').classList.contains('out'), null, { timeout: 15000 });
  const at = (Date.now() - p.t0) / 1000, bt = await p.evaluate(() => window.__ob.bT);
  ok(bt > 6.2 && bt < 7.2, 'the words come once the seven shells are there (birth clock ' + bt.toFixed(2) + ' s, ' + at.toFixed(1) + ' s after the page was asked for)');
  await p.waitForTimeout(250);
  const o1 = [await op(p, 'h1'), await op(p, '#top p'), await op(p, '#bot button')];
  ok(o1[0] > 0 && o1[1] < .05 && o1[2] < .05, 'the title first (opacity ' + o1.map(v => v.toFixed(2)) + ')');
  await p.waitForTimeout(1100);
  const o2 = [await op(p, 'h1'), await op(p, '#top p'), await op(p, '#bot button')];
  ok(o2[1] > .05 && o2[2] < .05, 'then the second line (' + o2.map(v => v.toFixed(2)) + ')');
  await p.waitForTimeout(2200);
  const o3 = [await op(p, 'h1'), await op(p, '#top p'), await op(p, '#bot button')];
  ok(o3[0] > .99 && o3[1] > .99 && o3[2] > .99, 'then the button (' + o3.map(v => v.toFixed(2)) + ')');
  ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
  await p.context().close();
  // a touch in the middle of it
  p = await open(''); await p.waitForTimeout(2200);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 400 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(700);
  ok(await shown(p), 'a touch during the birth brings the words at once');
  await p.waitForTimeout(600);
  ok(await p.evaluate(() => window.__ob.bT) >= 90, 'and the birth is over (the shells all there, drifting)');
  ok(await p.evaluate(() => document.body.dataset.scene) === 'open', 'the skipping touch pressed nothing');
  await p.waitForTimeout(1800); await p.tap('#bot button.go');
  await p.waitForFunction(() => document.body.dataset.scene === 'birth', null, { timeout: 5000 }).catch(() => {});
  ok(await p.evaluate(() => document.body.dataset.scene) === 'birth', 'the button then goes on to the birthday');
  ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
  await p.context().close();
  for (const q of ['&fast=1', '&t=40']) { p = await open(q); await p.waitForTimeout(900); ok(await shown(p) && await p.evaluate(() => window.__ob.bT) >= 90, q.slice(1) + ' starts after the birth'); await p.context().close(); }
  console.log(`${pass} / ${n}`);
  await b.close();
})();
