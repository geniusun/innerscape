// the real flow, one settled full-quality frame per screen: node onboard-opus/test/shots.cjs outdir/prefix "1995-3-10-6" "sea,clear,grow,say,root" "nick" [W H] [only=q1,end]
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const [pre, bs, as, nick = '小满', W = 393, H = 659, only = ''] = process.argv.slice(2), b = bs.split('-').map(Number), [land, sky, nature, outlet, way] = as.split(','), on = only ? only.split(',') : null; const t0 = Date.now();
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const kill = setTimeout(() => { console.log('TIMEOUT'); br.close().then(() => process.exit(1)); }, 560000);
  const ctx = await br.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: +W, height: +H } }), p = await ctx.newPage(); p.setDefaultTimeout(120000);
  p.on('console', m => console.log('C', m.text().slice(0, 300))); p.on('pageerror', e => { console.log('E', e.message); });
  await p.goto(`http://127.0.0.1:${process.env.PORT || 8791}/onboard-opus/index.html?still=1&fresh=1&stay=1${only && !only.includes(',') ? '&only=' + only : ''}${process.env.Q ? '&' + process.env.Q : ''}`);
  // a run for one screen only draws that one: ?only=
  const names = { open: 'c01-open', birth: 'c02-birth', outside: 'c02b-outside', seam: "c04-inside", q1: 'q1', said1: 'c05-land', said2: 'c06-weather', said3: 'c07-light', said4: 'c08-river', said5: 'c09-way', nick: 'c10-name', end: 'c12-end' }; let n = 0;
  const scene = async (k, tag = k) => { await p.waitForSelector(`body[data-scene="${k}"] #ui:not(.out)`); if (on && !on.includes(tag)) return; await p.waitForTimeout(150); const f = process.env.NAME ? `${pre}${process.env.NAME}.png` : `${pre}${names[tag] || tag}.png`; await p.screenshot({ path: f }); console.log(f, Date.now() - t0); };
  const val = async v => { const l = p.locator(`#bot button[data-v="${v}"]`); if (await l.count()) { await l.tap(); return true; } return false; };
  await scene('open'); await p.locator('#bot button').tap(); await scene('birth', 'x'); await p.selectOption('#by', '' + b[0]); await p.selectOption('#bm', '' + b[1]); await p.selectOption('#bd', '' + b[2]); if (!isNaN(b[3])) await p.selectOption('#bh', '' + b[3]); await scene('birth');
  await p.locator('#ok').tap(); await scene('outside'); await scene('seam'); await p.locator('#bot button').tap();
  await scene('q1'); await val(land); await scene('said', 'said1');
  const guess = async (q, v) => { await scene(q); await p.locator('#bot button[data-v=no]').tap(); await scene(q + 'b'); if (!await val(v)) { return false; } return true; };
  await scene('q2'); const g = await p.evaluate(() => window.__guess); if (g.sky === sky) await val('yes'); else { await val('no'); await scene('q2b'); await val(sky); } await scene('said', 'said2');
  await scene('q3'); if (g.nature === nature) await val('yes'); else { await val('no'); await scene('q3b'); await val(nature); } await scene('said', 'said3');
  await scene('q4'); await val(outlet); await scene('said', 'said4'); await scene('q5'); await val(way); await scene('said', 'said5');
  await scene('nick'); await p.locator('#nick').fill(nick); await val('ok'); await scene('end'); clearTimeout(kill); await br.close();
})();
