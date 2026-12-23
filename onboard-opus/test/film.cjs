// watch it move: records the real flow, small, then cuts it into stills.  node onboard-opus/test/film.cjs outdir "forest,clear,grow,write,root" [q] [n]
const { chromium, devices } = require('/tmp/pw/node_modules/playwright'); const fs = require('fs');
(async () => {
  const [dir, as = 'forest,clear,grow,write,root', q = .5, n = 60000] = process.argv.slice(2), a = as.split(','); fs.mkdirSync(dir, { recursive: true });
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), ctx = await br.newContext({ viewport: { width: 393, height: 659 }, hasTouch: true, isMobile: true, recordVideo: { dir, size: { width: 393, height: 659 } } }), p = await ctx.newPage(); p.setDefaultTimeout(90000);
  const t0 = Date.now(), log = []; const mark = m => { log.push([((Date.now() - t0) / 1000).toFixed(2), m]); }; p.on('pageerror', e => mark('E ' + e.message));
  await p.goto(`http://127.0.0.1:8791/onboard-opus/index.html?fresh=1&stay=1&tier=0&q=${q}&n=${n}`); mark('load');
  const scene = async k => { await p.waitForSelector(`body[data-scene="${k}"] #ui:not(.out)`); mark(k); await p.waitForTimeout(900); }, tap = s => p.locator(s).first().tap();
  await scene('open'); await tap('#bot button'); await scene('birth'); await p.selectOption('#bm', '3'); await p.selectOption('#bd', '10'); await p.selectOption('#bh', '6'); await p.waitForTimeout(600); mark('go'); await tap('#ok'); await scene('seam'); await tap('#bot button');
  for (const [k, v] of [['q1', a[0]], ['q2', 'yes'], ['q3', 'yes'], ['q4', a[3]], ['q5', a[4]]]) { await scene(k); mark('tap ' + v); await tap(`#bot button[data-v=${v}]`); await scene('said'); }
  await scene('nick'); await p.locator('#nick').fill('小满'); mark('out'); await tap('#bot button'); await scene('end'); await p.waitForTimeout(1500); mark('leave'); await tap('#bot button'); await p.waitForTimeout(1700); mark('end');
  await p.close(); const f = await p.video().path(); fs.renameSync(f, dir + '/film.webm'); fs.writeFileSync(dir + '/marks.txt', log.map(l => l.join(' ')).join('\n')); await br.close(); console.log(log.map(l => l.join(' ')).join('\n'));
})();
