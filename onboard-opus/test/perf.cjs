// the ladder on a machine that cannot keep up, pausing in the background, losing the GL context.  node onboard-opus/test/perf.cjs > onboard-opus/test/perf-test.txt
const { chromium, devices } = require('/tmp/pw/node_modules/playwright'); const BASE = process.env.BASE || 'http://127.0.0.1:8791/onboard-opus/';
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ok   ' : '  FAIL ') + m); }, sleep = t => new Promise(r => setTimeout(r, t));
(async () => {
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (spoof, qs = '') => { const ctx = await br.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: 393, height: 659 } }), p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text()));
    if (spoof) await p.addInitScript(n => { const g = WebGL2RenderingContext.prototype.getParameter; WebGL2RenderingContext.prototype.getParameter = function (k) { return k === 37446 ? n : g.call(this, k); }; }, spoof); await p.goto(BASE + '?fresh=1&stay=1&perf=1' + qs); return p; };
  const ob = p => p.evaluate(() => ({ tier: __ob.tier, slow: __ob.slow, fr: window.__frames, avg: Math.round(__ob.avg), N: __ob.N, w: document.getElementById('c').width }));
  for (const [name, spoof] of [['software renderer as it is', null], ['same machine claiming to be an iPhone 15 Pro (Apple GPU)', 'Apple GPU'], ['claiming to be a mid Android (Adreno 619)', 'Adreno (TM) 619']]) {
    console.log('\n== ' + name); const p = await open(spoof); await p.waitForFunction('window.__frames>0', null, { timeout: 60000 }); const a = await ob(p); console.log('  start', JSON.stringify(a));
    if (spoof === 'Apple GPU') ok(a.w === 1179 && a.N === 320000, 'starts on the top rung, 1179 pixels wide, 320k points');
    for (let i = 0; i < 4; i++) { await sleep(3500); const t = Date.now(), s = await ob(p); console.log(`  ${(i + 1) * 3.5}s`, JSON.stringify(s), 'answers in', Date.now() - t, 'ms'); }
    const e = await ob(p); ok(e.tier < 3 || e.avg < 22, `slides down when it cannot keep up: tier ${a.tier} -> ${e.tier}${e.slow ? ', then 2 frames a second' : ''}`); ok(await p.locator('#hud').innerText().then(t => /fps/.test(t) && /tier/.test(t)), '?perf=1 shows ' + (await p.locator('#hud').innerText()).replace(/\n/g, ' | '));
    const t = Date.now(); await p.locator('#bot button').tap({ timeout: 60000 }); await p.waitForSelector('body[data-scene=birth] #ui:not(.out)', { timeout: 60000 }); ok(Date.now() - t < 6000, 'a tap still works: ' + (Date.now() - t) + ' ms to the next screen'); ok(!p.errs.length, 'no errors ' + p.errs.join('|')); await p.context().close();
  }
  console.log('\n== background, context loss'); const p = await open(null, '&n=20000&tier=0'); await p.waitForFunction('window.__frames>3');
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => window.__hid, configurable: true }); window.__hid = true; document.dispatchEvent(new Event('visibilitychange')); }); const f0 = (await ob(p)).fr; await sleep(1500); const f1 = (await ob(p)).fr; ok(f0 === f1, `no frames while hidden (${f0} -> ${f1})`);
  await p.evaluate(() => { window.__hid = false; document.dispatchEvent(new Event('visibilitychange')); }); await sleep(1500); const f2 = (await ob(p)).fr; ok(f2 > f1, `drawing again when it comes back (${f2})`);
  await p.evaluate(() => { const g = document.getElementById('c').getContext('webgl2'); window.__x = g.getExtension('WEBGL_lose_context'); window.__x.loseContext(); }); await sleep(500); await p.evaluate(() => window.__x.restoreContext()); await sleep(2500); const a = (await ob(p)).fr; await sleep(1000); const b = (await ob(p)).fr; ok(b > a, `context lost and restored, drawing again (${a} -> ${b})`); ok(!p.errs.filter(e => !/context/i.test(e)).length, 'no errors ' + p.errs.join('|'));
  console.log(`\n${pass} / ${pass + fail} passed`); await br.close(); process.exit(fail ? 1 : 0);
})();
