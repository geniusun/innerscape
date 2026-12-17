// screenshots along the real flow, iPhone 15 Pro upright: node onboard/test/shots.cjs [prefix] > onboard/shots/shots.txt
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
const PORT = process.env.PORT || 8791, OUT = __dirname + '/../shots/', PRE = process.argv[2] || 'o', ONLY = process.env.ONLY || '';
const W = +process.env.W || 393, H = +process.env.H || 659, B = (process.env.B || '1995-3-10-6-湖南').split('-'), NO = (process.env.NO || '').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: W, height: H }, screen: { width: W, height: H }, deviceScaleFactor: 2 });
  const p = await c.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 300)); });
  const t0 = Date.now(), shot = async n => { await p.screenshot({ path: OUT + PRE + n + '.png' }); console.log('shot', PRE + n, ((Date.now() - t0) / 1000).toFixed(1) + 's'); };
  await p.goto(`http://127.0.0.1:${PORT}/onboard/index.html?fresh=1&stay=1&clx=${process.env.CLX || 0}&slow=${process.env.SLOW || 220}&q=${process.env.Q || 1.25}`); await p.waitForFunction('window.READY', null, { timeout: 120000 });
  await p.waitForTimeout(2600); await shot('01-open'); if (ONLY === 'open') return b.close();
  await p.tap('#b-open'); await p.evaluate(([y, m, d, h, pl]) => { const w = __ob.wheels; w.y.go(+y - 1930); w.m.go(+m - 1); w.d.go(+d - 1); w.h.go(h === 'x' ? 0 : +h + 1); w.p.go(pl ? w.p.items.findIndex(i => i[1] === pl) : 0); }, B);
  await p.waitForTimeout(2600); await shot('02-date');
  await p.tap('#b-date'); await p.waitForTimeout(3200); await shot('03-hour');
  await p.tap('#b-hour'); await p.waitForTimeout(3200); await shot('04-place');
  await p.tap('#b-place'); await p.waitForTimeout(3600); await shot('05-moment');
  await p.waitForFunction('__ob.st.stage==="q"', null, { timeout: 60000 }); 
  const names = ['06-q1', '07-q2', '08-q3', '09-q4', '10-q5', '11-q6'];
  for (let i = 0; i < 6; i++) {
    await p.waitForFunction(i => __ob.st.qi === i && !document.getElementById('s-q').classList.contains('swap'), i, { timeout: 60000 }); await p.waitForTimeout(3000); await shot(names[i]);
    if (i === 5) { await p.evaluate(() => { document.getElementById('nick').value = '小满'; }); await p.tap('#b-nick'); break; }
    if (NO.includes(String(i + 1))) { await p.tap('#b-no'); await p.waitForTimeout(900); await shot(names[i] + '-alt'); await p.tap('#alts button:nth-child(2)'); } else await p.tap('#b-yes');
  }
  await p.waitForFunction('__ob.st.stage==="end"', null, { timeout: 60000 }); await p.waitForTimeout(4600); await shot('12-end');
  await p.waitForFunction('__ob.st.stage==="make"', null, { timeout: 60000 }); await p.waitForTimeout(6500); await shot('13-make');
  console.log('gone', await p.evaluate('!!window.__gone'), JSON.stringify(await p.evaluate('window.__done')));
  await b.close();
})();
