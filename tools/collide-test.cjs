// can the walker get into anything? node tools/collide-test.cjs      (desktop: real key events; phone: real touches on the joystick)
// The page runs with ?norender (the software renderer here needs ~100 s a frame); the walk itself is the shipped code, stepped by __walk.sim(dt).
// Checked after EVERY simulated frame, with code that is separate from the game's own resolver:
//   - the eye is outside every collider by more than the near plane's reach, and inside the visible boundary
//   - the eye is 1.35..2.1 m above the real surface (soil, path stones, each stair tread, flags, deck)
// and after every leg that ended against something: he can walk away within 1 s.
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
const inPage = () => {
  const w = window.__walk, T = w.HOUSE.T;
  const surf = (x, z) => {                      // the built surface, tread by tread
    const lz = z - w.SZ, ax = Math.abs(x);
    if (ax < 16 && lz > -14 && lz < 9.6) {
      if (ax < 2.4 && lz >= 6) return w.HPAD + T - Math.min(12, Math.max(1, Math.ceil((lz - 6) / .3))) * .2;
      return w.HPAD + T + (ax < 9.4 && lz < 5.7 && lz > 1 ? .25 : 0) + (ax < 2 && lz < 1.75 ? .17 : 0);
    }
    return w.groundH(x, z) + (ax < 1.5 ? .1 : 0);
  };
  const H = new Map(), HC = 6, hput = (x0, x1, z0, z1, c) => { for (let i = Math.floor((x0 - 1.5) / HC); i <= Math.floor((x1 + 1.5) / HC); i++) for (let j = Math.floor((z0 - 1.5) / HC); j <= Math.floor((z1 + 1.5) / HC); j++) { const k = i + ',' + j; if (!H.has(k)) H.set(k, [[], []]); H.get(k)[c.length === 4 ? 0 : 1].push(c); } };
  w.COL.forEach(c => hput(c[0] - c[2], c[0] + c[2], c[1] - c[2], c[1] + c[2], c)); w.BOX.forEach(c => hput(c[0], c[1], c[2], c[3], c));
  const clear = (x, z) => {                     // distance from the eye to the nearest solid surface within 1.5 m (negative = inside)
    let m = Math.min(w.XB - Math.abs(x), z - w.ZB0, w.ZB1 - z) + w.PR, k = 'bound';
    const hc = H.get(Math.floor(x / HC) + ',' + Math.floor(z / HC)) || [[], []];
    for (const c of hc[0]) { const d = Math.hypot(x - c[0], z - c[1]) - c[2]; if (d < m) { m = d; k = c[3]; } }
    for (const c of hc[1]) { const qx = Math.max(c[0], Math.min(c[1], x)), qz = Math.max(c[2], Math.min(c[3], z)); let d = Math.hypot(x - qx, z - qz); if (d === 0) d = -Math.min(x - c[0], c[1] - x, z - c[2], c[3] - z); if (d < m) { m = d; k = c[4]; } }
    return [m, k];
  };
  const reach = () => { const c = w.camera, t = Math.tan(c.fov * Math.PI / 360) * c.near; return Math.hypot(c.near, t, t * c.aspect); };
  const S = window.__S = { swept: 0, frames: 0, bad: [], minClear: 9, minClearK: '', hMin: 9, hMax: 0, reach: 0 };
  const check = tag => {
    const c = w.camera.position, [m, k] = clear(c.x, c.z), h = c.y - surf(c.x, c.z), r = reach(); S.frames++; S.reach = Math.max(S.reach, r);
    if (m < S.minClear) { S.minClear = m; S.minClearK = k; } S.hMin = Math.min(S.hMin, h); S.hMax = Math.max(S.hMax, h);
    if (!(m > r + .02)) S.bad.length < 40 && S.bad.push([tag, 'clip ' + k, +m.toFixed(3), +c.x.toFixed(2), +c.z.toFixed(2)]);
    if (!(h > 1.35 && h < 2.1)) S.bad.length < 40 && S.bad.push([tag, 'height', +h.toFixed(3), +c.x.toFixed(2), +c.z.toFixed(2)]);
    if (c.x !== w.P.x || c.z !== w.P.z || !isFinite(c.y)) S.bad.push([tag, 'eye off the body']);
  };
  const put = (x, z, yaw) => { const P = w.P; P.x = x; P.z = z; P.yaw = yaw; P.y = w.standH(x, z) + w.EYE; };
  // between two frames: every 4 cm of the straight line from where he was to where he is must be outside everything (no tunnelling)
  const sweep = (ax, az, bx, bz, tag) => { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / .04); for (let i = 1; i < n; i++) { const m = clear(ax + (bx - ax) * i / n, az + (bz - az) * i / n); S.swept++; if (m[0] < .1) { S.bad.length < 40 && S.bad.push([tag, 'tunnel ' + m[1], +m[0].toFixed(3), +bx.toFixed(2), +bz.toFixed(2)]); return false; } } return true; };
  const run = (n, dt, tag) => { const P = w.P, x0 = P.x, z0 = P.z; let len = 0, px = x0, pz = z0; for (let i = 0; i < n; i++) { w.sim(dt); check(tag); sweep(px, pz, P.x, P.z, tag); len += Math.hypot(P.x - px, P.z - pz); px = P.x; pz = P.z; } return { d: Math.hypot(P.x - x0, P.z - z0), len }; };
  // can he get away from here? (keys/joystick must be released by the caller; this drives the body directly through the same move())
  const escape = () => {
    const P = w.P, sx = P.x, sz = P.z, sy = P.y, sw = P.yaw, sp = P.ph; let best = 0;
    for (let k = 0; k < 16 && best < 1.5; k++) { P.x = sx; P.z = sz; const a = k * Math.PI / 8; for (let i = 0; i < 30; i++) { w.move(Math.sin(a) * 5.2 / 30, Math.cos(a) * 5.2 / 30); } best = Math.max(best, Math.hypot(P.x - sx, P.z - sz)); const m = clear(P.x, P.z)[0]; if (m < w.PR - .01) S.bad.push(['escape', 'clip', m]); }
    P.x = sx; P.z = sz; P.y = sy; P.yaw = sw; P.ph = sp; return best;
  };
  // the things to walk into: every kind, several of each, plus the four edges of the world and the stair
  const targets = () => {
    const out = [], by = {}, P0 = [0, 62];
    for (const c of w.COL) (by[c[3]] = by[c[3]] || []).push({ k: c[3], x: c[0], z: c[1], r: c[2] });
    for (const c of w.BOX) (by[c[4]] = by[c[4]] || []).push({ k: c[4], x: (c[0] + c[1]) / 2, z: (c[2] + c[3]) / 2, r: Math.min(c[1] - c[0], c[3] - c[2]) / 2, box: c });
    const pick = (L, n) => { const s = Math.max(1, Math.floor(L.length / n)); return L.filter((_, i) => i % s === 0).slice(0, n); };
    const inb = t => Math.abs(t.x) < w.XB - 1 && t.z < w.ZB1 - 1 && t.z > w.ZB0 + 1;
    const trees = (by.tree || []).filter(inb);
    out.push(...pick(trees.filter(t => Math.abs(t.x) < 15), 8).map(t => (t.k = 'tree(near build)', t)), ...pick(trees.filter(t => Math.abs(t.x) >= 15), 6).map(t => (t.k = 'tree(far build)', t)));
    out.push(...pick((by.stump || []).filter(inb), 8), ...pick((by.stack || []).filter(inb), 5), ...(by.block || []), ...(by.post || []), ...(by.bench || []), ...(by.firewood || []), ...(by.door || []));
    for (const b of (by.wall || []).concat(by.parapet || [])) { const c = b.box;     // long things: aim at several points along each face
      const L = [[c[0], (c[2] + c[3]) / 2], [c[1], (c[2] + c[3]) / 2], [(c[0] + c[1]) / 2, c[2]], [(c[0] + c[1]) / 2, c[3]], [c[0], c[2]], [c[1], c[2]], [c[0], c[3]], [c[1], c[3]], [c[0] * .7 + c[1] * .3, c[3]], [c[0] * .3 + c[1] * .7, c[3]]];
      for (const q of L) out.push({ k: b.k, x: q[0], z: q[1], r: 0 }); }
    for (const q of [[w.XB + .4, 20], [-w.XB - .4, -120], [8, w.ZB1 + .4], [-6, w.ZB0 - .4], [w.XB, w.ZB1], [-w.XB, w.ZB0]]) out.push({ k: 'bound', x: q[0], z: q[1], r: 0 });
    for (const q of [[2.4, w.SZ + 7.5], [-2.4, w.SZ + 8.4], [0, w.SZ + 6.0], [2.4, w.SZ + 9.7], [-2.4, w.SZ + 9.7]]) out.push({ k: 'stair', x: q[0], z: q[1], r: 0 });
    return out;
  };
  window.__T = { put, run, escape, targets, clear, check, sweep };
};
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const port = process.env.PORT || 8766; let fail = 0;
  for (const phone of [false, true]) {
    const name = phone ? 'PHONE 390x844 (joystick touches)' : 'DESKTOP 1280x720 (keys)';
    const c = await b.newContext(phone ? { ...devices['iPhone 15 Pro'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
    const p = await c.newPage(); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); p.on('pageerror', e => errs.push('PAGEERR ' + e.message.slice(0, 300)));
    await p.goto(`http://127.0.0.1:${port}/world/index.html?go=1&norender=1&freeze=3&q=0.5`, { waitUntil: 'commit', timeout: 120000 });
    await p.waitForFunction('window.READY', null, { timeout: 300000 }); await p.waitForTimeout(300);
    await p.evaluate(inPage);
    const cam = await p.evaluate(() => ({ near: __walk.camera.near, fov: __walk.camera.fov, aspect: +__walk.camera.aspect.toFixed(3), PR: __walk.PR, circles: __walk.COL.length, boxes: __walk.BOX.length }));
    console.log(`\n== ${name}`, JSON.stringify(cam));
    // --- input: real events only
    let cdp, jc, held = [];
    if (phone) { cdp = await c.newCDPSession(p); jc = await p.evaluate(() => { const r = document.getElementById('joy').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width * .36, getComputedStyle(document.getElementById('joy')).display]; }); console.log(' joystick', jc[3]); await p.evaluate(() => { document.body.classList.add('walk'); }); }
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    // press(fwd, right, fast): desktop holds W/S/A/D (+Shift); phone pushes the stick (fast = to the rim, else 60 %)
    const press = async (f, r, fast) => {
      if (phone) { const m = Math.hypot(f, r) || 1, k = jc[2] * (fast ? 1.3 : .6); await touch('touchStart', jc[0], jc[1]); await touch('touchMove', jc[0] + r / m * k, jc[1] - f / m * k); held = ['t']; }
      else { held = []; if (f > 0) held.push('KeyW'); if (f < 0) held.push('KeyS'); if (r > 0) held.push('KeyD'); if (r < 0) held.push('KeyA'); if (fast) held.push('ShiftLeft'); for (const k of held) await p.keyboard.down(k); }
    };
    const release = async () => { if (phone) { if (held.length) await touch('touchEnd'); } else for (const k of held) await p.keyboard.up(k); held = []; };
    // sanity: the input really moves him
    await p.evaluate(() => __T.put(0, 62, 0)); await press(1, 0, false); const s0 = await p.evaluate(() => __T.run(30, 1 / 30, 'sanity')); await release();
    const s1 = await p.evaluate(() => __T.run(10, 1 / 30, 'sanity'));
    console.log(' input: 1 s forward moved', s0.d.toFixed(2), 'm; released moved', s1.d.toFixed(2)); if (s0.d < 1.5 || s1.d > .01) { fail++; console.log(' INPUT FAILED'); }
    // --- every kind of obstacle: straight at it, at a slant, along its edge; walk and fast; 60 / 20 / 10 fps
    const T = await p.evaluate(() => __T.targets()); const kinds = {}; let runs = 0, stuck = 0, through = 0;
    const modes = [['straight', 0, 1, 0], ['slant', .6, 1, 0], ['slant', -.6, 1, 0], ['edge', 0, 1, 1], ['edge', 0, 1, -1]];
    for (const [mi, [mname, dyaw, f, r]] of modes.entries()) for (const fast of [false, true]) {
      await press(f, r, fast);
      const res = await p.evaluate(([T, dyaw, mname, fast, edge]) => {
        const w = __walk, out = [];
        for (const t of T) for (let k = 0; k < 8; k++) for (const dt of [1 / 60, 1 / 20, 1 / 10]) {
          const a = k * Math.PI / 4 + .2, D = t.r + w.PR + 2.2, sx = t.x + Math.sin(a) * D, sz = t.z + Math.cos(a) * D; if (!w.isFree(sx, sz)) continue;
          let yaw = Math.atan2(sx - t.x, sz - t.z) + dyaw; if (edge) yaw += Math.asin(Math.min(1, (t.r + w.PR) / D)) * .9;     // forward is -z at yaw 0
          __T.put(sx, sz, yaw); const tag = t.k + '/' + mname + (fast ? '/fast' : '') + '/' + Math.round(1 / dt) + 'fps';
          const m = __T.run(Math.round(1.6 / dt), dt, tag);
          out.push([t.k, m.d, m.len, 0, m.len < .5 ? __T.escape() : 9]);
        }
        return out;
      }, [T, dyaw, mname, fast, r]);
      await release();
      for (const [k, d, len, thru, esc] of res) { runs++; const o = kinds[k] = kinds[k] || { runs: 0, slid: 0, stopped: 0 }; o.runs++; if (len > 3) o.slid++; if (len < .5) o.stopped++; if (thru) through++; if (esc < 1.5) stuck++; }
    }
    console.log(' obstacle runs', runs, ' could not walk away within 1 s', stuck); if (stuck) fail++;
    for (const k of Object.keys(kinds)) console.log('  ', k.padEnd(18), 'runs', String(kinds[k].runs).padStart(4), ' kept moving >3 m', String(kinds[k].slid).padStart(4), ' stopped dead', kinds[k].stopped);
    // --- one giant step straight at things (a 3 m move in a single call: a frame hitch far worse than 10 fps)
    const big = await p.evaluate(T => { const w = __walk; let n = 0, thru = 0; for (const t of T) { if (!(t.r > 0)) continue; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .1, D = t.r + w.PR + 1, sx = t.x + Math.sin(a) * D, sz = t.z + Math.cos(a) * D; if (!w.isFree(sx, sz)) continue; __T.put(sx, sz, 0); w.move(-Math.sin(a) * 3, -Math.cos(a) * 3); w.sim(0); __T.check(t.k + '/giant'); n++; if (!__T.sweep(sx, sz, w.P.x, w.P.z, t.k + '/giant')) thru++; } } return [n, thru]; }, T);
    console.log(' giant 3 m steps', big[0], ' went through', big[1]); if (big[1]) fail++;
    // --- drunk walks: 70 legs each, from the path, from the terrace, from the roadhead
    for (const [nm, x, z] of [['path', 0, 62], ['terrace', 0, -300 + 4], ['roadhead', 1, 100]]) {
      let seed = Math.abs(phone ? 99 + z : 7 + z) + 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      await p.evaluate(([x, z]) => { __T.put(x, z, 0); __walk.unstick(); }, [x, z]);
      let still = 0, stuckLegs = 0, total = 0; const seen = new Set();
      for (let i = 0; i < 70; i++) {
        let f = Math.floor(rnd() * 3) - 1, r = Math.floor(rnd() * 3) - 1; if (!f && !r) f = 1; const fast = rnd() < .5, dur = .5 + rnd() * 1.5, dt = [1 / 60, 1 / 30, 1 / 12][Math.floor(rnd() * 3)], dy = (rnd() - .5) * 2.5;
        await press(f, r, fast);
        const m = await p.evaluate(([dy, dur, dt, nm]) => { __walk.P.yaw += dy; const m = __T.run(Math.round(dur / dt), dt, 'drunk/' + nm); m.x = __walk.P.x; m.z = __walk.P.z; m.k = __T.clear(m.x, m.z)[1]; return m; }, [dy, dur, dt, nm]);
        await release(); total += m.len; seen.add(m.k);
        if (m.len < .3) { still++; const e = await p.evaluate(() => __T.escape()); if (e < 1.5) stuckLegs++; }
      }
      const end = await p.evaluate(() => [__walk.P.x, __walk.P.z].map(v => +v.toFixed(1)));
      console.log(` drunk walk from ${nm}: 70 legs, walked ${total.toFixed(0)} m, ended at ${end}, legs that stood still ${still}, of those stuck >1 s ${stuckLegs}, brushed: ${[...seen].join(' ')}`); if (stuckLegs) fail++;
    }
    const S = await p.evaluate(() => __S);
    console.log(` frames checked ${S.frames}, in-between points checked ${S.swept}; closest the eye came to a surface ${S.minClear.toFixed(3)} m (${S.minClearK}), near plane reaches ${S.reach.toFixed(3)} m; eye above the surface ${S.hMin.toFixed(2)}..${S.hMax.toFixed(2)} m`);
    console.log(' violations', S.bad.length, JSON.stringify(S.bad.slice(0, 12))); console.log(' page errors', errs.length, errs.slice(0, 4));
    if (S.bad.length || errs.length) fail++;
    await c.close();
  }
  console.log(fail ? '\nCOLLIDE TEST FAILED' : '\nCOLLIDE TEST OK'); await b.close(); process.exit(fail ? 1 : 0);
})();
