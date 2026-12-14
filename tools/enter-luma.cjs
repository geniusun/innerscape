// entering, frame by frame: open the home page, hold, tap, ride the camera down to the foot of the cut, stand.
// The page runs with ?step=1 (no clock: this script advances time by a fixed step and every frame is really rendered), small canvas.
// node tools/enter-luma.cjs <out.txt> [w=90] [h=160] [fps=30] [frameDir]
// Per frame: mean luminance of the canvas (0-255), mean |pixel - previous frame|, and flash = |L[i-1] - 2 L[i] + L[i+1]| / 2 of the mean (a ramp scores 0, a blink scores high).
const { chromium } = require('/tmp/pw/node_modules/playwright');
const fs = require('fs');
(async () => {
  const [out, w = 90, h = 160, fps = 30, dir] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await c.newPage(); let errs = 0;
  p.on('console', m => { if (m.type() === 'error') { errs++; console.log('C', m.text().slice(0, 300)); } else if (/^(warm|first|quality)/.test(m.text())) console.log(m.text()); });
  p.on('pageerror', e => { errs++; console.log('E', e.message.slice(0, 300)); });
  const T0 = Date.now();
  await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/${process.env.DIR || 'world'}/index.html?step=1&q=1${process.env.QS || ''}`, { waitUntil: 'commit', timeout: 120000 });
  await p.waitForFunction('window.READY', null, { timeout: 600000 }); console.log('ready after', Date.now() - T0, 'ms');
  await p.evaluate(() => { const gl = document.getElementById('gl'); const cv = document.createElement('canvas'); cv.width = gl.width; cv.height = gl.height; window.__cv = cv; window.__cx = cv.getContext('2d', { willReadFrequently: true }); window.__prev = null;
    window.__frame = (dt, png) => { window.__step(dt); const cx = window.__cx, W = cv.width, H = cv.height; cx.drawImage(gl, 0, 0); const d = cx.getImageData(0, 0, W, H).data, L = new Float32Array(W * H); let s = 0, df = 0, mx = 0;
      for (let i = 0; i < L.length; i++) { const v = .2126 * d[i * 4] + .7152 * d[i * 4 + 1] + .0722 * d[i * 4 + 2]; L[i] = v; s += v; if (window.__prev) { const e = Math.abs(v - window.__prev[i]); df += e; if (e > mx) mx = e; } }
      window.__prev = L; const q = window.__q(); return { luma: s / L.length, diff: df / L.length, mode: q.mode, xf: q.xfA == null ? -1 : q.xfA, png: png ? cv.toDataURL('image/png') : null }; }; });
  const dt = 1 / +fps, rows = []; let tapped = -1;
  const HOLD = +(process.env.HOLD || Math.round(.6 * fps)), FLYN = Math.round(+(process.env.FLYS || 5.5) * Math.max(fps, 10)) + 2, STAND = +(process.env.STAND || Math.round(1 * fps)), N = HOLD + FLYN + STAND;
  for (let i = 0; i < N; i++) {
    if (i === HOLD) { await p.evaluate(() => window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: 45, clientY: 80 }))); tapped = i; }
    const r = await p.evaluate(([dt, png]) => window.__frame(dt, png), [dt, !!dir && i % Math.round(fps / 3) === 0]);
    if (r.png) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${dir}/f${String(i).padStart(3, '0')}.png`, Buffer.from(r.png.split(',')[1], 'base64')); }
    rows.push({ i, t: (i - HOLD) * Math.min(dt, .1), ...r }); if (i % 10 === 0) console.log('frame', i, r.mode, r.luma.toFixed(2), r.diff.toFixed(2), Date.now() - T0);
  }
  const ui = await p.evaluate(() => ({ cls: document.body.className, veil: !!document.getElementById('veil'), imgs: document.images.length }));
  let txt = `# entering: ${w}x${h} canvas, fixed step 1/${fps} s, every frame rendered (SwiftShader). tap at frame ${tapped} (t=0). ${new Date().toISOString()}\n# frame\tt(s)\tmode\tdissolve\tmean_luma(0-255)\tmean_abs_diff_prev\tflash(2nd diff of mean)\n`;
  let maxD = 0, maxDi = 0, maxF = 0, maxFi = 0, maxStep = 0, maxStepI = 0;
  rows.forEach((r, i) => { const fl = i > 0 && i < rows.length - 1 ? Math.abs(rows[i - 1].luma - 2 * r.luma + rows[i + 1].luma) / 2 : 0; r.fl = fl;
    if (i > 0) { if (r.diff > maxD) { maxD = r.diff; maxDi = i; } const st = Math.abs(r.luma - rows[i - 1].luma); if (st > maxStep) { maxStep = st; maxStepI = i; } } if (fl > maxF) { maxF = fl; maxFi = i; }
    txt += `${r.i}\t${r.t.toFixed(3)}\t${r.mode}\t${r.xf.toFixed(3)}\t${r.luma.toFixed(3)}\t${r.diff.toFixed(3)}\t${fl.toFixed(3)}\n`; });
  const lum = rows.map(r => r.luma), sum = `# summary: frames ${rows.length}; mean luma min ${Math.min(...lum).toFixed(2)} max ${Math.max(...lum).toFixed(2)}; largest frame-to-frame change of mean luma ${maxStep.toFixed(3)} at frame ${maxStepI}; largest mean abs pixel diff ${maxD.toFixed(3)} at frame ${maxDi}; largest flash ${maxF.toFixed(3)} at frame ${maxFi}; console errors ${errs}; end body class "${ui.cls}"; veil element ${ui.veil}; images ${ui.imgs}\n`;
  // the curves, drawn in text: luma (#) and diff (*) per frame
  let plot = '# curve: each row a frame; "#" mean luma (0-255 across 64 cols), "*" mean abs diff (0-16 across 64 cols)\n';
  rows.forEach(r => { const a = Array(65).fill(' '); a[Math.min(64, Math.round(r.luma / 255 * 64))] = '#'; a[Math.min(64, Math.round(r.diff / 16 * 64))] = '*'; plot += `# ${String(r.i).padStart(3)} ${r.mode.padEnd(4)} |${a.join('')}|\n`; });
  fs.writeFileSync(out, txt + sum + plot); console.log(sum);
  await b.close();
})();
