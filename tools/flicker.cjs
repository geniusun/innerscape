// flicker hunt: same phone viewport, N consecutive frames, standing still or moving a little each frame.
// node tools/flicker.cjs <outPrefix> "<query>" <N> <dx> <dz> <dyaw> <dpitch> [q]
// Writes <out>_a.png (first frame), <out>_b.png (frame with the worst flash), <out>_h.png (heat map of where brightness jumps back and forth).
// Metric per 12px block: the largest |b[i-1] - 2 b[i] + b[i+1]| / 2 of block mean luminance (0-255). Smooth motion scores low, a flash scores high.
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
const fs = require('fs');
(async () => {
  const [out, query, N = 10, dx = 0, dz = 0, dyaw = 0, dpitch = 0, q = '0.5'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await c.newPage(); let errs = 0;
  p.on('console', m => { if (m.type() === 'error') { errs++; console.log('C', m.text().slice(0, 300)); } else if (m.text().startsWith('flk')) console.log(m.text()); });
  const T0 = Date.now();
  p.on('pageerror', e => { errs++; console.log('E', e.message.slice(0, 300)); });
  await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/${process.env.DIR||"world"}/index.html?go=1&hud=0&q=${q}&${query}`, { waitUntil: 'commit', timeout: 120000 });
  await p.waitForFunction('window.READY', null, { timeout: 300000 }); console.log('ready after', Date.now() - T0, 'ms');
  const res = await p.evaluate(async ([N, dx, dz, dyaw, dpitch, ALL]) => {
    const P = window.__walk.P, gl = document.getElementById('gl'), W = gl.width, H = gl.height;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d', { willReadFrequently: true });
    const raf = () => new Promise(r => requestAnimationFrame(() => r()));
    const BS = 12, bw = Math.ceil(W / BS), bh = Math.ceil(H / BS), frames = [], urls = [];
    for (let i = 0; i < N; i++) {
      if (i) { const s = Math.sin(P.yaw), c = Math.cos(P.yaw); window.__walk.move(dx * c + dz * s, -dx * s + dz * c); P.ph += Math.hypot(dx, dz); P.yaw += dyaw; P.pitch += dpitch; }
      await raf(); if (!i) await raf();
      cx.drawImage(gl, 0, 0); const d = cx.getImageData(0, 0, W, H).data, B = new Float32Array(bw * bh), C = new Float32Array(bw * bh);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4, j = Math.floor(y / BS) * bw + Math.floor(x / BS); B[j] += .2126 * d[k] + .7152 * d[k + 1] + .0722 * d[k + 2]; C[j]++; }
      for (let j = 0; j < B.length; j++) B[j] /= C[j];
      frames.push(B); urls.push(cv.toDataURL('image/png')); console.log('flk frame', i, Math.round(performance.now()));
    }
    const S = new Float32Array(bw * bh), AT = new Int32Array(bw * bh); let worst = 0, worstI = 1; const perFrame = [];
    for (let i = 1; i < N - 1; i++) { let fs = 0; for (let j = 0; j < S.length; j++) { const v = Math.abs(frames[i - 1][j] - 2 * frames[i][j] + frames[i + 1][j]) / 2; if (v > S[j]) { S[j] = v; AT[j] = i; } fs = Math.max(fs, v); } perFrame.push(+fs.toFixed(1)); if (fs > worst) { worst = fs; worstI = i; } }
    // still camera: plain max difference from frame 0 as well
    let stillMax = 0; for (let i = 1; i < N; i++) for (let j = 0; j < S.length; j++) stillMax = Math.max(stillMax, Math.abs(frames[i][j] - frames[0][j]));
    const top = [...S.keys()].sort((a, b) => S[b] - S[a]).slice(0, 12).map(j => ({ bx: j % bw, by: Math.floor(j / bw), v: +S[j].toFixed(1), at: AT[j] }));
    const sorted = Float32Array.from(S).sort(); const n3 = S.filter(v => v > 3).length, n6 = S.filter(v => v > 6).length;
    // heat map over the first frame
    const im = new Image(); im.src = urls[worstI]; await im.decode(); cx.drawImage(im, 0, 0); cx.globalAlpha = .55; cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
    for (let j = 0; j < S.length; j++) { const v = Math.min(1, S[j] / 12); if (v < .12) continue; cx.globalAlpha = Math.min(1, .25 + v); cx.fillStyle = `hsl(${Math.round(60 - 60 * v)},100%,55%)`; cx.fillRect((j % bw) * BS, Math.floor(j / bw) * BS, BS, BS); }
    cx.globalAlpha = 1;
    return { W, H, bw, bh, worst: +worst.toFixed(1), worstI, perFrame, stillMax: +stillMax.toFixed(2), median: +sorted[sorted.length >> 1].toFixed(2), p99: +sorted[Math.floor(sorted.length * .99)].toFixed(1), n3, n6, top, heat: cv.toDataURL('image/png'), a: urls[0], b: urls[worstI], prev: urls[worstI - 1], all: ALL ? urls : null, P: [P.x, P.z, P.yaw, P.pitch] };
  }, [+N, +dx, +dz, +dyaw, +dpitch, !!process.env.ALL]);
  const save = (u, f) => fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
  save(res.a, out + '_a.png'); save(res.b, out + '_b.png'); save(res.prev, out + '_p.png'); save(res.heat, out + '_h.png');
  if (res.all) res.all.forEach((u, i) => save(u, `${out}_${String(i).padStart(2, '0')}.png`));
  delete res.a; delete res.b; delete res.prev; delete res.heat; delete res.all; res.errs = errs;
  console.log(JSON.stringify(res));
  await b.close();
})();
