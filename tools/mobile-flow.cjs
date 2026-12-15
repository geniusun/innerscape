// phone flow, real touch events (CDP), logic only (?norender): node tools/mobile-flow.cjs > world/shots/mobile-flow.txt
// first screen -> one tap -> the way down -> stick -> door -> stair -> a find and its reading; upright and on its side; iPhone 15 Pro, Pixel 7, WeChat's browser
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
const PORT = process.env.PORT || 8791, ONLY = process.env.ONLY || '';
const WX = ' MicroMessenger/8.0.50(0x18003237) NetType/WIFI Language/zh_CN';
const RUNS = [
  ['iphone15pro-portrait', 'iPhone 15 Pro', 393, 659, ''], ['iphone15pro-landscape', 'iPhone 15 Pro', 734, 343, ''],
  ['pixel7-portrait', 'Pixel 7', 412, 839, ''], ['pixel7-landscape', 'Pixel 7', 863, 360, ''],
  ['wechat-ios-portrait', 'iPhone 15 Pro', 393, 746, WX],
].filter(r => !ONLY || r[0].includes(ONLY));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let fails = 0, total = 0;
  for (const [name, dev, W, H, uaAdd] of RUNS) {
    const d = devices[dev], c = await b.newContext({ ...d, viewport: { width: W, height: H }, screen: { width: W, height: H }, deviceScaleFactor: 2, userAgent: d.userAgent + uaAdd });
    const p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push('PAGEERR ' + e.message.slice(0, 200))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
    const ok = (what, cond, info) => { total++; if (!cond) fails++; console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${what}${info !== undefined ? '  [' + info + ']' : ''}`); };
    console.log(`\n== ${name}  ${W}x${H}  ${uaAdd ? 'WeChat UA' : dev}`);
    await p.goto(`http://127.0.0.1:${PORT}/world/index.html?norender=1&fresh=1`, { waitUntil: 'commit' });
    await p.waitForFunction('window.READY', null, { timeout: 300000 });
    const cdp = await c.newCDPSession(p);
    const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id: id || 1 })) });
    const tap = async (x, y) => { await T('touchStart', [[x, y, 7]]); await p.waitForTimeout(60); await T('touchEnd', []); await p.waitForTimeout(120); };
    const S = () => p.evaluate(() => { const w = __walk, P = w.P, R = id => { const r = document.getElementById(id).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
      return { mode: __ex.mode(), x: P.x, z: P.z, y: P.y, yaw: P.yaw, pitch: P.pitch, lv: P.lv, joy: [w.joy.x, w.joy.y], door: w.door(), cls: document.body.className, cap: document.getElementById('cap1').textContent, read: document.getElementById('read').textContent,
        tally: document.getElementById('tally').children.length, R: { joy: R('joy'), cap: R('cap'), tally: R('tally'), hint: R('hint'), share: R('share'), tip: (r => [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)])(document.querySelector('#tip span').getBoundingClientRect()) }, sy: window.scrollY + document.documentElement.scrollTop, vs: window.visualViewport ? window.visualViewport.scale : 1, iw: innerWidth, ih: innerHeight }; });
    const put = (x, z, yaw, pitch = 0, lv = 0) => p.evaluate(([x, z, yaw, pitch, lv]) => { const P = __walk.P; P.x = x; P.z = z; P.yaw = yaw; P.pitch = pitch; P.lv = lv; __walk.unstick(); P.y = __walk.standH(P.x, P.z) + __walk.EYE; }, [x, z, yaw, pitch, lv]);
    // ---- first screen
    let s = await S();
    const css = await p.evaluate(() => { const g = (e, k) => getComputedStyle(e)[k]; const cv = document.getElementById('gl'), h = document.documentElement, bd = document.body;
      const hit = (id, dx, dy) => { const r = document.getElementById(id).getBoundingClientRect(); const e = document.elementFromPoint((r.left + r.right) / 2 + dx, (r.top + r.bottom) / 2 + dy); return !!e && (e.id === id || !!e.closest('#' + id)); };
      return { ta: g(cv, 'touchAction'), hta: g(h, 'touchAction'), os: g(h, 'overscrollBehaviorY'), us: g(bd, 'userSelect') || g(bd, 'webkitUserSelect'), pos: g(bd, 'position'), tsa: g(h, 'webkitTextSizeAdjust') || g(h, 'textSizeAdjust'),
        shareHit: hit('share', 0, -21) && hit('share', 0, 21) && hit('share', -21, 0) && hit('share', 21, 0), shareFont: parseFloat(g(document.getElementById('share'), 'fontSize')), tipFont: parseFloat(g(document.getElementById('tip'), 'fontSize')),
        gfBlocking: [...document.querySelectorAll('link[rel=stylesheet]')].some(l => /googleapis/.test(l.href) && !l.id), imgs: document.images.length, vp: document.querySelector('meta[name=viewport]').content,
        scroll: [h.scrollHeight, innerHeight, h.scrollWidth, innerWidth] }; });
    ok('gesture css: canvas/html touch-action none, overscroll none, no select, body fixed, text-size-adjust 100%', css.ta === 'none' && css.hta === 'none' && css.os === 'none' && css.us === 'none' && css.pos === 'fixed' && css.tsa === '100%', JSON.stringify([css.ta, css.os, css.us, css.pos, css.tsa]));
    ok('viewport: no zoom, viewport-fit=cover; nothing to scroll', /user-scalable=no/.test(css.vp) && /viewport-fit=cover/.test(css.vp) && css.scroll[0] <= css.scroll[1] && css.scroll[2] <= css.scroll[3], css.scroll.join(','));
    ok('fonts stylesheet does not block the page', !css.gfBlocking);
    ok('first screen: home, stick shown, share + tip inside the screen and apart', s.mode === 'home' && s.R.joy[2] > s.R.joy[0] && s.R.share[0] >= 0 && s.R.share[2] <= W && s.R.share[3] <= H && s.R.tip[0] >= 0 && s.R.tip[2] <= W && (s.R.tip[2] <= s.R.share[0] || s.R.tip[1] >= s.R.share[3] || s.R.tip[3] <= s.R.share[1]), 'share ' + s.R.share + ' tip ' + s.R.tip);
    ok('share button: type >= 15px, 44pt hit area all round', css.shareFont >= 15 && css.shareHit, css.shareFont + 'px');
    // share with no system sheet (WeChat; headless has none either): the picture comes up to be long-pressed
    const sh = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 108; c.height = 192; c.getContext('2d').fillRect(0, 0, 108, 192); const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .8));
      await __shareOut(blob); await new Promise(r => setTimeout(r, 300)); const sv = document.getElementById('save'), im = document.getElementById('saveimg'), r = im.getBoundingClientRect();
      const cm = t => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); t.dispatchEvent(e); return e.defaultPrevented; };
      const o = { on: sv.classList.contains('on'), data: im.src.startsWith('data:image/jpeg'), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], imgMenu: !cm(im), canvasMenu: !cm(document.getElementById('gl')), callout: getComputedStyle(im).webkitTouchCallout, hasShare: !!navigator.share, mode: __ex.mode() };
      return o; });
    ok('share fallback: picture shown for long-press (data: jpeg), inside the screen, its long-press menu allowed, the canvas one blocked, world still on the first screen', sh.on && sh.data && sh.rect[0] >= 0 && sh.rect[1] >= 0 && sh.rect[2] <= W && sh.rect[3] <= H && sh.rect[3] - sh.rect[1] > 120 && sh.imgMenu && !sh.canvasMenu && sh.mode === 'home', JSON.stringify(sh));
    await tap(8, H - 8); s = await S(); const svOn = await p.evaluate(() => document.getElementById('save').classList.contains('on'));
    ok('tap beside the picture closes it without setting off', !svOn && s.mode === 'home');
    // ---- one tap: the way down
    await tap(W * .6, H * .4); s = await S(); ok('one tap leaves the first screen', s.mode === 'fly', s.mode);
    await p.waitForFunction('__ex.mode()==="walk"', null, { timeout: 30000 }); await p.waitForTimeout(300); s = await S();
    ok('lands at the foot of the cut, walking', s.mode === 'walk' && Math.abs(s.z - 62) < 2 && /\bwalk\b/.test(s.cls), 'z ' + s.z.toFixed(1));
    const J = s.R.joy, jc = [(J[0] + J[2]) / 2, (J[1] + J[3]) / 2];
    ok('stick: >= 128px, >= 30px from the left edge (back-swipe), clear of the bottom bar', J[2] - J[0] >= 128 && J[0] >= 30 && H - J[3] >= 26, `size ${J[2] - J[0]} left ${J[0]} above-bottom ${H - J[3]}`);
    const hintF = await p.evaluate(() => [parseFloat(getComputedStyle(document.getElementById('hint')).fontSize), (r => [r.left, r.right])(document.querySelector('#hint .tc').getBoundingClientRect())]);
    ok('hint: >= 15px and inside the screen', hintF[0] >= 15 && hintF[1][0] >= 0 && hintF[1][1] <= W, JSON.stringify(hintF));
    // ---- stick: dead centre, then forward
    await T('touchStart', [[jc[0], jc[1], 1]]); await T('touchMove', [[jc[0] + 3, jc[1] - 4, 1]]); await p.waitForTimeout(150); let a = await S();
    ok('stick dead centre: 5 px off centre does nothing', a.joy[0] === 0 && a.joy[1] === 0, a.joy.join(','));
    await T('touchMove', [[jc[0], jc[1] - 60, 1]]); await p.waitForTimeout(1500); let b1 = await S();
    ok('stick pushed up: walks up the line', b1.z < a.z - 3 && Math.abs(b1.joy[1] + 1) < .02, `walked ${(a.z - b1.z).toFixed(1)} m in 1.5 s`);
    // ---- second finger drags to look while the first keeps walking; low on the right, where a right thumb rests
    const rx = W * .78, ry = H * .8; await T('touchStart', [[jc[0], jc[1] - 60, 1], [rx, ry, 2]]);
    for (let i = 1; i <= 10; i++) { await T('touchMove', [[jc[0], jc[1] - 60, 1], [rx - i * 10, ry - i * 2, 2]]); await p.waitForTimeout(16); }
    await p.waitForTimeout(600); let b2 = await S();
    const perPx = Math.abs(b2.yaw - b1.yaw) / 100, want = W < H ? .0038 : .0034;
    ok('two fingers: walking goes on, the other finger turns the head (set by field of view: ' + want + ' rad/px)', b2.z < b1.z - 1 && Math.abs(perPx - want) < .0005 && Math.abs(b2.joy[1] + 1) < .02, `turned ${(b2.yaw - b1.yaw).toFixed(3)} rad over 100 px, walked ${(b1.z - b2.z).toFixed(1)} m`);
    await T('touchMove', [[jc[0], jc[1] - 60, 1]]); await p.waitForTimeout(100); a = await S();     // (CDP: a point left out of the list is lifted) ok('look finger lifted: stick still held', Math.abs(a.joy[1] + 1) < .02);
    await T('touchEnd', []); await p.waitForTimeout(400); a = await S(); const a2 = await (async () => { await p.waitForTimeout(300); return S(); })();
    ok('all fingers up: stick back to centre, she stops', a.joy[0] === 0 && a.joy[1] === 0 && Math.abs(a2.z - a.z) < .05);
    // ---- a thumb landing beside the stick: the stick comes to it
    const gx = Math.min(W * .5 - 70, jc[0] + 86), gy = jc[1] - 70; await T('touchStart', [[gx, gy, 1]]); await p.waitForTimeout(100); let g1 = await S(); const gc = [(g1.R.joy[0] + g1.R.joy[2]) / 2, (g1.R.joy[1] + g1.R.joy[3]) / 2];
    await T('touchMove', [[gx, gy - 60, 1]]); await p.waitForTimeout(700); let g2 = await S(); await T('touchEnd', []); await p.waitForTimeout(250); let g3 = await S();
    ok('thumb beside the stick: the stick comes under it, then walks; goes home after', Math.hypot(gc[0] - gx, gc[1] - gy) < 4 && g1.joy[0] === 0 && g1.joy[1] === 0 && g2.z < g1.z - 1 && g3.R.joy[0] === J[0] && g3.R.joy[1] === J[1], `stick centre ${gc.map(Math.round)} finger ${[gx, gy].map(Math.round)} walked ${(g1.z - g2.z).toFixed(1)}`);
    // ---- the page itself: double tap, pinch, pull down, swipe from the left edge - nothing scrolls or zooms
    await tap(W * .6, H * .3); await tap(W * .6, H * .3);
    await T('touchStart', [[W * .4, H * .4, 1], [W * .6, H * .5, 2]]); for (let i = 1; i <= 6; i++) await T('touchMove', [[W * .4 - i * 8, H * .4 - i * 8, 1], [W * .6 + i * 8, H * .5 + i * 8, 2]]); await T('touchEnd', []);
    await T('touchStart', [[W * .5, 40, 1]]); for (let i = 1; i <= 8; i++) await T('touchMove', [[W * .5, 40 + i * 30, 1]]); await T('touchEnd', []);
    await T('touchStart', [[2, H * .5, 1]]); for (let i = 1; i <= 8; i++) await T('touchMove', [[2 + i * 25, H * .5, 1]]); await T('touchEnd', []); await p.waitForTimeout(200); s = await S();
    ok('double tap, pinch, pull-down, edge swipe: page did not scroll or zoom, still walking, same page', s.sy === 0 && s.vs === 1 && s.mode === 'walk' && s.iw === W && s.ih === H && /index\.html/.test(p.url()), `scroll ${s.sy} scale ${s.vs}`);
    // ---- a find: the trough by the path. Walk the last metres to it with the stick; the line comes up; a tap unfolds the reading
    const F = await p.evaluate(() => Object.fromEntries(__ex.FINDS.map(f => [f.id, [f.x, f.z]])));
    await put(-.6, F.spring[1] + 9, 0.26, -.2); await p.waitForTimeout(200); s = await S(); const t0 = s.tally;
    await T('touchStart', [[jc[0], jc[1], 1]]); await T('touchMove', [[jc[0], jc[1] - 60, 1]]);
    await p.waitForFunction('document.body.classList.contains("door") && document.getElementById("cap").classList.contains("long")', null, { timeout: 15000 }).catch(() => { }); await T('touchEnd', []); await p.waitForTimeout(900); s = await S();
    const capInfo = () => p.evaluate(() => { const R = e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }, c1 = document.getElementById('cap1'), rd = document.getElementById('read');
      const rng = document.createRange(); rng.selectNodeContents(c1); const tr = rng.getBoundingClientRect(); const rr = document.createRange(); rr.selectNodeContents(rd); const r2 = rr.getBoundingClientRect();
      return { cap: [Math.round(tr.left), Math.round(tr.top), Math.round(tr.right), Math.round(tr.bottom)], read: [Math.round(r2.left), Math.round(r2.top), Math.round(r2.right), Math.round(r2.bottom)], joy: R(document.getElementById('joy')), f1: parseFloat(getComputedStyle(c1).fontSize), f2: parseFloat(getComputedStyle(rd).fontSize), open: document.getElementById('cap').classList.contains('open'), more: document.getElementById('cap').classList.contains('more') }; });
    let ci = await capInfo(); const clear = (r, j) => r[2] <= r[0] || r[2] <= j[0] || r[0] >= j[2] || r[3] <= j[1] || r[1] >= j[3], inside = r => r[2] <= r[0] || (r[0] >= 0 && r[2] <= W && r[1] >= 0 && r[3] <= H);
    ok('walked up to the trough with the stick: its line shows, one notch cut, the reading still folded', /水槽/.test(s.cap) && s.tally === t0 + 1 && !ci.open && ci.more, s.cap.slice(0, 12) + '… notches ' + s.tally);
    ok('the line: >= 15px, inside the screen, clear of the stick', ci.f1 >= 15 && inside(ci.cap) && clear(ci.cap, ci.joy), 'cap ' + ci.cap + ' stick ' + ci.joy);
    // the stick held (not pushed) under one thumb, a tap with the other hand: the reading unfolds
    await T('touchStart', [[jc[0], jc[1], 1]]); await p.waitForTimeout(80); await T('touchStart', [[jc[0], jc[1], 1], [W * .7, H * .35, 2]]); await p.waitForTimeout(70); await T('touchMove', [[jc[0], jc[1], 1]]); await p.waitForTimeout(80); const held = (await S()).R.joy[0] >= 0; await T('touchEnd', []); await p.waitForTimeout(1600);
    s = await S(); ci = await capInfo();
    ok('one thumb resting on the stick, a tap with the other: the reading unfolds', ci.open && s.read.length > 8, s.read.slice(0, 16) + '…');
    ok('the reading: >= 15px, inside the screen, clear of the stick', ci.f2 >= 15 && inside(ci.read) && clear(ci.read, ci.joy) && inside(ci.cap), 'read ' + ci.read + ' cap ' + ci.cap);
    // ---- the tree she kept, and the split boulder: straight up the middle of the stones with the stick, never stopped
    for (const [nm, z0, z1] of [['kept tree (the stones swing out round it)', F.tree[1] + 16, F.tree[1] - 14], ['split boulder (between the halves)', F.rock[1] + 14, F.rock[1] - 12]]) {
      await put(0, z0, 0, 0); await T('touchStart', [[jc[0], jc[1], 1]]); await T('touchMove', [[jc[0], jc[1] - 60, 1]]);
      let prev = z0, stuck = 0, maxdx = 0; const t1 = Date.now(); while (Date.now() - t1 < 14000) { await p.waitForTimeout(250); const q = await p.evaluate(() => [__walk.P.x, __walk.P.z]); if (prev - q[1] < .3) stuck++; prev = q[1]; maxdx = Math.max(maxdx, Math.abs(q[0])); if (q[1] < z1) break; }
      await T('touchEnd', []); await p.waitForTimeout(200);
      ok(`straight up the line past the ${nm}: never stopped, never pushed aside`, prev < z1 && stuck === 0 && maxdx < .05, `reached z ${prev.toFixed(1)}, stalls ${stuck}, sideways ${maxdx.toFixed(2)} m`);
    }
    const geo = await p.evaluate(() => { const w = __walk, t = w.COL.find(c => c[3] === 'tree' && Math.abs(c[1] + 44) < .01 && c[0] > 0 && c[0] < 3), rk = w.BOX.filter(b => b[4] === 'rock'); const gap = Math.min(...rk.filter(b => b[0] > 0).map(b => b[0])) - Math.max(...rk.filter(b => b[1] < 0).map(b => b[1]));
      const inRock = w.COL.filter(c => rk.some(b => c[0] > b[0] - c[2] && c[0] < b[1] + c[2] && c[1] > b[2] - c[2] && c[1] < b[3] + c[2])).length + w.BOX.filter(q => q[4] === 'stack' && rk.some(b => q[0] < b[1] && q[1] > b[0] && q[2] < b[3] && q[3] > b[2])).length;
      return { tree: t, gap, inRock, near: w.COL.filter(c => c !== t && Math.abs(c[1] + 44) < 7 && c[0] < 0 && c[0] > -3.4).length }; });
    ok('tree collider: trunk and root swell only (r 0.6 at x 1.7), nothing left standing in the swing of the stones; boulder: gap 3.8 m, no stump or stack inside the halves', geo.tree && geo.tree[2] <= .62 && geo.near === 0 && geo.gap >= 3.7 && geo.inRock === 0, JSON.stringify(geo));
    // ---- the house: stick up the last of the path to the door, tap, in
    const SZ = await p.evaluate(() => __walk.SZ);
    await put(0, SZ + 13, 0, .05); await T('touchStart', [[jc[0], jc[1], 1]]); await T('touchMove', [[jc[0], jc[1] - 60, 1]]);
    await p.waitForFunction('document.getElementById("cap1").textContent==="推门" && document.body.classList.contains("door")', null, { timeout: 15000 }).catch(() => { }); await T('touchEnd', []); await p.waitForTimeout(400); s = await S();
    ok('stick up the steps to the door: 推门 shows, door still shut', s.cap === '推门' && /\bdoor\b/.test(s.cls) && !s.door.go && s.z - SZ < 3.7 && s.z - SZ > 1, 'z-SZ ' + (s.z - SZ).toFixed(2));
    await tap(W * .62, H * .45); await p.waitForTimeout(2600); s = await S(); ok('one tap: the door opens', s.door.go && s.door.t >= 1, JSON.stringify(s.door));
    await T('touchStart', [[jc[0], jc[1], 1]]); await T('touchMove', [[jc[0], jc[1] - 60, 1]]); await p.waitForTimeout(1500); await T('touchEnd', []); await p.waitForTimeout(300); s = await S();
    ok('stick forward: through the doorway, inside', s.z - SZ < .3, 'z-SZ ' + (s.z - SZ).toFixed(2));
    // ---- the stair: from its foot, stick forward to the window at the top; stick back, down again
    const IN = await p.evaluate(() => ({ SZ0: __walk.IN.SZ0 }));
    await put(0, SZ + IN.SZ0 - .9, Math.PI, -.1); await p.waitForTimeout(200); const y0 = (await S()).y;
    await T('touchStart', [[jc[0], jc[1], 1]]); await T('touchMove', [[jc[0], jc[1] - 60, 1]]); await p.waitForTimeout(3600); await T('touchEnd', []); await p.waitForTimeout(500); s = await S();
    ok('up the stair with the stick to the gable window', s.lv === 1 && s.y - y0 > 5.5 && /窗/.test(s.cap), `rose ${(s.y - y0).toFixed(2)} m, "${s.cap.slice(0, 10)}"`);
    await T('touchStart', [[jc[0], jc[1], 1]]); await T('touchMove', [[jc[0], jc[1] + 60, 1]]); await p.waitForTimeout(3900); await T('touchEnd', []); await p.waitForTimeout(400); s = await S();
    ok('stick pulled back: down the stair to the floor again', s.lv === 0 && Math.abs(s.y - y0) < .3, `lv ${s.lv} y ${(s.y - y0).toFixed(2)}`);
    // ---- away and back: fingers let go, no error
    const vis = await p.evaluate(async () => { __walk.joy.x = .5; Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); const j = __walk.joy.x; delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); await new Promise(r => setTimeout(r, 300)); return { j, q: __q() }; });
    ok('to the background and back: the stick lets go, frames carry on, quality untouched', vis.j === 0 && !vis.q.lost, JSON.stringify({ qual: vis.q.qual, ema: +vis.q.ema.toFixed(3) }));
    ok('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
    await c.close();
  }
  console.log(`\n${fails ? 'MOBILE FLOW: ' + fails + ' FAILED' : 'MOBILE FLOW OK'}  ${total - fails} / ${total}`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
