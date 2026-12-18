// GPU work per frame, before and after: node onboard/test/perf.cjs > onboard/shots/perf.txt
// Hooks the page from outside (no page code involved): every drawArrays is logged with its viewport, uSteps is read off
// uniform1f, and each drawn frame is timed to gl.finish() + readPixels. The GL here is software (SwiftShader, 2 cores),
// so the milliseconds only mean something as a ratio between the two versions.
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
const BEFORE = process.env.BEFORE || 'http://127.0.0.1:8793/onboard/', AFTER = process.env.AFTER || 'http://127.0.0.1:8791/onboard/';
const hook = () => {
  const R = window.__rec = { draws: [], steps: 0, ft: [], n: 0 };
  let gl = null, drew = 0;
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...a) {
    const g = gc.apply(this, a); if (!g || g.__h || !g.drawArrays) return g;
    g.__h = 1; gl = g;
    const names = new WeakMap(), gul = g.getUniformLocation.bind(g), u1 = g.uniform1f.bind(g), da = g.drawArrays.bind(g);
    g.getUniformLocation = (p, n) => { const l = gul(p, n); if (l) names.set(l, n); return l; };
    g.uniform1f = (l, v) => { if (l && names.get(l) === 'uSteps') R.steps = v; u1(l, v); };
    g.drawArrays = (...x) => { const v = g.getParameter(g.VIEWPORT); if (R.n < 3) R.draws.push([v[2], v[3]]); drew++; da(...x); };
    return g;
  };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => raf(t => {
    const d0 = drew, t0 = performance.now(); cb(t);
    if (drew > d0 && gl) { gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); R.ft.push(performance.now() - t0); R.n++; }
  });
};
const DEV = [
  { name: 'iPhone 15 Pro 393x659 dpr3', ctx: { ...devices['iPhone 15 Pro'], viewport: { width: 393, height: 659 } }, q: 1.5 },
  { name: 'laptop 1440x900 dpr1', ctx: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, q: 1 },
];
const ST = [['open', 'st=-1&t=20'], ['seam', 'st=0&t=20'], ['end', 'st=6&t=20&b=1995-10-20-9&a=mountain,cloud,write,far']];
// before: the page as it loaded (its top setting, which is where it started); after: the rung it starts on, and the top rung
const VER = [['before', BEFORE, d => `q=${d.q}`], ['after rung 0 (start)', AFTER, () => 'tier=0'], ['after rung 3 (top)', AFTER, () => 'tier=3']];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  if (process.env.RAW) {   // RAW="label=url;label=url": one phone-sized run each, to take a frame apart
    for (const it of process.env.RAW.split(';')) {
      const [label, url] = [it.slice(0, it.indexOf('=')), it.slice(it.indexOf('=') + 1)];
      const ctx = await b.newContext(DEV[0].ctx); await ctx.addInitScript(hook);
      const p = await ctx.newPage(); p.on('pageerror', e => console.log('E', e.message));
      await p.goto(url); await p.waitForFunction('window.__rec && window.__rec.n >= 6', null, { timeout: 280000 });
      const r = await p.evaluate('window.__rec'); const ft = r.ft.slice(2).sort((x, y) => x - y);
      console.log(label, JSON.stringify(r.draws.slice(0, 2)), r.steps, 'steps', ft[ft.length >> 1].toFixed(0), 'ms');
      await ctx.close();
    }
    return b.close();
  }
  for (const d of DEV) for (const [sn, sq] of ST) {
    if (process.env.ONLY && !d.name.includes(process.env.ONLY)) continue;
    let base = null;
    for (const [vn, url, vq] of VER) {
      const ctx = await b.newContext(d.ctx); await ctx.addInitScript(hook);
      const p = await ctx.newPage(); p.on('pageerror', e => console.log('E', e.message));
      await p.goto(`${url}?fresh=1&stay=1&fps=2&${sq}&${vq(d)}`);
      await p.waitForFunction('window.__rec && window.__rec.n >= 7', null, { timeout: 280000 });
      const r = await p.evaluate('window.__rec');
      const [vol, cvs] = r.draws; const ft = r.ft.slice(2).sort((x, y) => x - y), ms = ft[ft.length >> 1];
      const work = vol[0] * vol[1] * r.steps; if (!base) base = { work, ms };
      console.log([d.name, sn, vn, `volume ${vol[0]}x${vol[1]} x ${r.steps} steps = ${(work / 1e6).toFixed(2)} M step-px`, `canvas ${cvs[0]}x${cvs[1]}`,
        `frame ${ms.toFixed(0)} ms (software GL)`, `work 1/${(base.work / work).toFixed(1)}`, `time 1/${(base.ms / ms).toFixed(1)}`].join(' | '));
      await ctx.close();
    }
  }
  await b.close();
})();
