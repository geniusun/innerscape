// the whole loop, with real taps (phone) and real keys (desktop), as a friend and as the owner (?k=):
// come upon three things -> each cuts a notch -> a tap unfolds the reading / a second visit unfolds it by itself -> quiet for a while: the nearest unfound thing is nudged
// -> the door -> the top of the stair says 推窗 -> tap: the flight down the line -> the card (她 / 你, the owner's one extra line, once) -> back to walking -> the tally reopens the card
// node tools/explore-test.cjs > world/shots/explore-test.txt     (page runs ?norender: logic only)
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let allOk = true;
  for (const phone of [true, false]) for (const owner of [false, true]) {
    const c = await b.newContext(phone ? { ...devices['iPhone 15 Pro'], viewport: { width: 390, height: 844 } } : { viewport: { width: 1280, height: 720 } });
    const p = await c.newPage(), errs = [], R = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://127.0.0.1:' + (process.env.PORT || 8791) + '/world/index.html?go=1&norender=1&hint=6' + (owner ? '&k=xm7' : ''), { waitUntil: 'commit' });
    await p.waitForFunction('window.READY', null, { timeout: 300000 }); await p.waitForTimeout(500);
    const st = () => p.evaluate(() => ({ mode: __ex.mode(), cap: document.getElementById('cap1').textContent, read: document.getElementById('read').textContent, shown: document.body.classList.contains('door'), open: document.getElementById('cap').classList.contains('open'), more: document.getElementById('cap').classList.contains('more'),
      tally: document.getElementById('tally').children.length, found: __ex.ST.order.map(f => f.id), ready: __ex.ST.ready, done: __ex.ST.done, nudge: __ex.ST.nudge && (__ex.ST.nudge.id || 'summit'), cam: __walk.camera.position.toArray().map(v => +v.toFixed(1)), cls: document.body.className, card: __ex.card(), door: __walk.door() }));
    const put = (x, z, yaw, lv) => p.evaluate(([x, z, yaw, lv]) => { const P = __walk.P; P.lv = lv || 0; P.x = x; P.z = z; P.yaw = yaw; P.pitch = 0; P.y = __walk.standH(x, z) + __walk.EYE; }, [x, z, yaw, lv]);
    const at = async id => { const f = await p.evaluate(id => { const f = __ex.FINDS.find(q => q.id === id); return [f.x, f.z]; }, id); await put(f[0] + .3, f[1] + 2.2, Math.atan2(.3, 2.2)); await p.evaluate(() => __walk.unstick()); await p.waitForTimeout(350); };
    const act = async () => { if (phone) await p.touchscreen.tap(250, 380); else await p.keyboard.press('KeyE'); await p.waitForTimeout(300); };
    const ok = (name, cond, info) => { R.push((cond ? 'ok   ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!cond) allOk = false; };
    const who = owner ? '你' : '她', other = owner ? '她' : '你';
    let s = await st(); ok('starts walking, nothing found, no notch', s.mode === 'walk' && s.tally === 0 && !s.ready);
    await at('spring'); s = await st(); ok('1st thing: its line shows, one notch, reading still folded', s.shown && s.cap.includes('水槽') && s.tally === 1 && !s.open && s.more && s.read === '', s.cap);
    await act(); s = await st(); ok('a tap / key unfolds the reading, in the right person', s.open && s.read.includes(who) && !s.read.includes(other) && s.tally === 1, s.read);
    await put(0, 10, 0); await p.waitForTimeout(7600); s = await st(); ok('quiet for 6 s: the nearest unfound thing is nudged (no text on screen)', s.nudge === 'tree' && !s.shown, 'nudged: ' + s.nudge);
    await at('rock'); s = await st(); ok('2nd thing: second notch', s.tally === 2 && s.cap.includes('劈开') && !s.open, s.cap);
    await put(0, -100, 0); await p.waitForTimeout(300); await at('rock'); s = await st(); ok('coming back a second time unfolds the reading by itself', s.open && s.read.includes(who), s.read);
    ok('not ready before the third', !s.ready);
    await at('bar'); s = await st(); ok('3rd thing: third notch, the window is now waiting', s.tally === 3 && s.ready && !s.done && s.cap.includes('横') === false && s.cap.includes('杆'), s.cap);
    await put(0.5, -296.9, 0.1); await p.waitForTimeout(300); s = await st(); ok('at the door: 推门', s.cap === '推门' && s.shown);
    await act(); await p.waitForTimeout(3000); s = await st(); ok('door opens on the tap / key', s.door.go && s.door.t === 1);
    await put(0, -298.95, Math.PI, 1); await p.waitForTimeout(350); s = await st(); ok('top of the stair: 推窗', s.cap === '推窗' && s.shown && s.mode === 'walk', s.cap);
    await act(); s = await st(); ok('tap / key: the flight starts, HUD away', s.mode === 'climax' && s.cls.includes('cine'));
    const zs = []; for (let i = 0; i < 6; i++) { await p.waitForTimeout(1500); zs.push((await st()).cam); }
    ok('the eye goes out of the window and down the whole line', zs.every((c, i) => c.every(isFinite) && (i === 0 || c[2] >= zs[i - 1][2])) && zs[5][2] > 0, zs.map(c => c[2]).join(' > '));
    await p.waitForTimeout(5200); s = await st(); const ci = s.card || {};
    ok('ends on the first frame, card up', s.mode === 'card' && s.cls.includes('card') && Math.abs(s.cam[2] - 95) < .2 && s.done, 'cam ' + s.cam.join(','));
    ok('card: keywords of what was found, right person, owner line only for the owner', ci.keys && ci.keys.length === 3 && ci.who === who && ci.ownLine === owner && ci.owner === owner, JSON.stringify(ci));
    const vis = await p.evaluate(() => { const r = document.getElementById('cardgo').getBoundingClientRect(), r2 = document.getElementById('cardshare').getBoundingClientRect(); return [r, r2].every(r => r.width > 20 && r.top > 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth) && getComputedStyle(document.getElementById('cardwrap')).pointerEvents === 'auto'; });
    ok('share and go-on buttons are on screen', vis);
    if (phone) await p.touchscreen.tap(...(await p.evaluate(() => { const r = document.getElementById('cardgo').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }))); else await p.click('#cardgo');
    await p.waitForTimeout(900); s = await st(); ok('接着走: back at the window, walking', s.mode === 'walk' && Math.abs(s.cam[2] + 298.95) < .3 && s.cls.includes('after') && !s.cls.includes('cine'), 'cam ' + s.cam.join(','));
    await p.waitForTimeout(400); s = await st(); ok('the window now just says its own line (no second 推窗)', s.cap.includes('山脚'), s.cap);
    await p.evaluate(() => document.getElementById('tally').click()); await p.waitForTimeout(500); s = await st();
    ok('the tally reopens the card; the owner line is not said twice', s.mode === 'card' && s.card.ownLine === false, JSON.stringify(s.card));
    ok('no page errors', errs.length === 0, errs.join(' | '));
    console.log(`\n== ${phone ? 'PHONE 390x844 (real taps)' : 'DESKTOP 1280x720 (real keys)'} · ${owner ? 'OWNER link ?k=' : 'FRIEND link'} ==\n` + R.join('\n'));
    await c.close();
  }
  console.log('\n' + (allOk ? 'EXPLORE TEST OK' : 'EXPLORE TEST FAILED')); await b.close();
})();
