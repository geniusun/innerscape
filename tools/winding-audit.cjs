// every mesh in the walk scene: NaN positions, and triangles whose winding disagrees with their shading normal (they would be culled / seen from inside)
// node tools/winding-audit.cjs [phone]
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const phone = process.argv[2] === 'phone';
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext(phone ? { ...devices['iPhone 15 Pro'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
  const p = await c.newPage(); p.on('console', m => { if (m.type() === 'error') console.log('C', m.text().slice(0, 200)); });
  await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/world/index.html?go=1&norender=1&freeze=3&q=0.5`, { waitUntil: 'commit' });
  await p.waitForFunction('window.READY', null, { timeout: 300000 });
  const r = await p.evaluate(() => { const out = []; let idx = 0;
    __walk.scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index, n = I ? I.count : P.count; let nan = 0, flip = 0, tris = 0; const ex = [];
      for (let i = 0; i < P.array.length; i++) if (P.array[i] !== P.array[i]) nan++;
      if (N) for (let t = 0; t < n; t += 3) { const v = [0, 1, 2].map(k => I ? I.getX(t + k) : t + k), a = v.map(i => [P.getX(i), P.getY(i), P.getZ(i)]);
        const ux = a[1][0] - a[0][0], uy = a[1][1] - a[0][1], uz = a[1][2] - a[0][2], vx = a[2][0] - a[0][0], vy = a[2][1] - a[0][1], vz = a[2][2] - a[0][2];
        const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx, gl = Math.hypot(gx, gy, gz); if (gl < 1e-12) continue; tris++;
        let d = 0; for (const i of v) d += (gx * N.getX(i) + gy * N.getY(i) + gz * N.getZ(i)) / gl; if (d < -.6) { flip++; if (ex.length < 6) ex.push(a[0].map(x => +x.toFixed(2)).join(',')); } }
      out.push({ i: idx++, type: o.isInstancedMesh ? 'instanced x' + o.count : 'mesh', side: ['Front', 'Back', 'Double'][o.material.side], verts: P.count, tris, nan, flip, ex: ex.join(' | ') }); });
    return out; });
  const agg = {}; for (const m of r) { if (m.nan || (m.flip && m.side === 'Front')) console.log(JSON.stringify(m)); const k = m.type.split(' ')[0] + '/' + m.side; agg[k] = agg[k] || { meshes: 0, tris: 0, flip: 0, nan: 0 }; agg[k].meshes++; agg[k].tris += m.tris; agg[k].flip += m.flip; agg[k].nan += m.nan; }
  console.log(phone ? 'phone' : 'desktop', JSON.stringify(agg, null, 0)); await b.close();
})();
