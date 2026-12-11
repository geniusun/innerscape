// node snap.cjs "<query>" out.jpg [w] [h] [dom]   — canvas export under SwiftShader (dom: swap the canvas for the still, then screenshot the page with its UI)
const { chromium } = require('/tmp/pw/node_modules/playwright'); const fs = require('fs');
(async () => {
  const [q, out, w = 393, h = 852, dom] = process.argv.slice(2), t = Date.now();
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: dom ? 2 : 1 });
  const errs = []; p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 400)); }); p.on('pageerror', e => errs.push('PERR ' + e.message.slice(0, 400)));
  await p.goto('http://127.0.0.1:8795/spring/index.html?' + q);
  try { await p.waitForFunction('window.SHOT', null, { timeout: 240000 }); } catch (e) { errs.push('TIMEOUT'); }
  const d = await p.evaluate('window.SHOT');
  if (d && dom) { await p.waitForTimeout(600); await p.screenshot({ path: out }); }
  else if (d) fs.writeFileSync(out, Buffer.from(d.split(',')[1], 'base64'));
  console.log(d ? 'ok' : 'FAIL', Date.now() - t, 'ms', errs.length, 'errs'); errs.slice(0, 3).forEach(e => console.log(' ', e));
  await b.close();
})();
