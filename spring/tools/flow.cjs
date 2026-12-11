// node flow.cjs — owner: interview → poster → walk in → stranger walk test → finds → climax → share; then a friend on her link. No rendering (logic only).
const { chromium } = require('/tmp/pw/node_modules/playwright');
const B = 'http://127.0.0.1:8795/spring/index.html';
const log = (...a) => console.log(...a);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [], fails = [];
  const open = async (q, hash = '') => { const c = await b.newContext({ viewport: { width: 393, height: 659 }, hasTouch: true, isMobile: true }); const p = await c.newPage(); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 200)); }); p.on('pageerror', e => errs.push('PERR ' + e.message.slice(0, 200))); await p.goto(B + '?' + q + hash); const cdp = await c.newCDPSession(p); return { p, cdp, c }; };
  const mode = p => p.evaluate('window.__w && __w.S.mode'), waitMode = (p, m, t = 90000) => p.waitForFunction(`window.__w && __w.S.mode === '${m}'`, null, { timeout: t });
  const touch = (cdp, type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const drag = async (cdp, x0, y0, x1, y1, ms, hold = 0) => { await touch(cdp, 'touchStart', x0, y0); const n = Math.max(4, Math.round(ms / 40)); for (let i = 1; i <= n; i++) { await touch(cdp, 'touchMove', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); await new Promise(r => setTimeout(r, 40)); } if (hold) await new Promise(r => setTimeout(r, hold)); await touch(cdp, 'touchEnd', x1, y1); };
  const pos = p => p.evaluate('[__w.player.x, __w.player.z]');
  const face = (p, x, z, tx, tz, pitch) => p.evaluate(`(()=>{const P=__w.player;P.x=${x};P.z=${z};P.yaw=Math.atan2(-(${tx}-(${x})),-(${tz}-(${z})));P.pitch=${pitch};P.vx=P.vz=0})()`);
  const check = (ok, what) => { if (!ok) fails.push(what); log(ok ? '  ok ' : '  FAIL', what); };

  // ---- owner, first time
  let { p, cdp } = await open('asowner&fresh&norender&touch&speed=6');
  for (let i = 0; i < 5; i++) { await p.waitForSelector('#iv.on'); await p.waitForTimeout(250); await p.locator('#iv-o button').nth(i === 4 ? 0 : 0).tap(); await p.waitForFunction(() => !document.getElementById('iv').classList.contains('on')); }
  await p.waitForSelector('#iv.on #iv-name'); await p.fill('#iv-name', '小满'); await p.locator('#iv-h .go').tap();
  await waitMode(p, 'poster'); check(true, 'interview → reveal → poster');
  check((await p.textContent('#po-line')).includes('先绿了'), 'poster line');
  await p.locator('#po-go').tap(); await waitMode(p, 'play'); check(true, 'glide → play');
  await p.evaluate('__w.UI && 0'); await p.waitForTimeout(400);
  // stranger walk: 8 directions from the door, real touches on the stick, 2.5 s each at speed 1
  await p.evaluate('history.replaceState(0,0,location.href)'); const J = [90, 560];
  const s0 = await pos(p); let bad = 0;
  for (let d = 0; d < 8; d++) { await p.evaluate(`__w.player.x=${s0[0]};__w.player.z=${s0[1]};__w.player.vx=__w.player.vz=0`); const a = d * Math.PI / 4; await drag(cdp, J[0], J[1], J[0] + Math.cos(a) * 46, J[1] + Math.sin(a) * 46, 200, 500); const q = await pos(p); const m = Math.hypot(q[0] - s0[0], q[1] - s0[1]); if (m < 2) { bad++; log('   dir', d, 'moved', m.toFixed(2)); } }
  check(bad <= 1, `8 directions from her door (blocked: ${bad}; the cabin is behind her)`);
  // random wander, 70 legs
  let stuck = 0, run = 0, maxRun = 0; await p.evaluate(`__w.player.x=${s0[0]};__w.player.z=${s0[1]}`);
  for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, q0 = await pos(p); await drag(cdp, J[0], J[1], J[0] + Math.cos(a) * 46, J[1] + Math.sin(a) * 46, 120, 260); if (i % 5 === 0) await drag(cdp, 300, 300, 300 + (Math.random() - 0.5) * 200, 300, 120); const q1 = await pos(p); if (Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) < 0.25) { stuck++; run++; maxRun = Math.max(maxRun, run); if (run >= 3) log('   stopped x3 at', q1.map(v => v.toFixed(1)).join(','), await p.evaluate('__w.blocked(__w.player.x, __w.player.z)')); } else run = 0; }
  check(maxRun < 4, `wander 70 legs: stopped ${stuck}, longest run ${maxRun}`);
  // walk into every kind of thing and back out again
  for (const [name, x, z, yaw] of [['wall', -6, 30, Math.PI], ['thicket', 0, 55, Math.PI], ['crag', 8, -30, Math.PI / 2 * 1], ['cabin', -11, 12, 0.8]]) { await p.evaluate(`__w.player.x=${x};__w.player.z=${z};__w.player.yaw=${yaw};__w.player.vx=__w.player.vz=0`); await drag(cdp, J[0], J[1], J[0], J[1] - 46, 150, 500); const q0 = await pos(p); await drag(cdp, J[0], J[1], J[0], J[1] + 46, 150, 300); const q1 = await pos(p); check(Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) > 1, `back out from ${name}`); }
  // finds, by going there
  const H = await p.evaluate('({b:[__w.W.home.birdAt[0],__w.W.home.birdAt[2]]})');
  for (const [id, x, z] of [['blossom', 2.2, -1.2], ['cairn', -37, -38], ['wall', ...(await p.evaluate('[__w.W.home.handAt[0]+0.9,__w.W.home.handAt[2]+0.3]'))]]) { await p.evaluate(`__w.player.x=${x};__w.player.z=${z}`); await p.waitForFunction(`__w.ST.found.${id}`, null, { timeout: 8000 }).catch(() => {}); check(await p.evaluate(`!!__w.ST.found.${id}`), 'found ' + id); }
  // touch the water (look down at the pool from the rim, tap the middle of the screen)
  await face(p, -2.9, 2.2, 0, 0, -0.55); await p.waitForTimeout(300); await p.touchscreen.tap(196, 330); await p.waitForTimeout(300);
  check(await p.evaluate('!!__w.ST.found.gold'), 'touch water → gold');
  // move the stone: stand by it, drag across it
  const sl = await p.evaluate('(()=>{const s=__w.W.home.slab.position;return [s.x,s.z]})()');
  await face(p, sl[0] + 1.3, sl[1] + 1.3, sl[0], sl[1], -0.66); await p.waitForTimeout(400);
  await drag(cdp, 196, 330, 330, 340, 500); await p.waitForTimeout(300);
  check(['climax', 'hold'].includes(await mode(p)), 'drag stone → climax (mode ' + await mode(p) + ')');
  await waitMode(p, 'hold', 40000); await p.waitForTimeout(900); await p.touchscreen.tap(200, 300); await waitMode(p, 'play', 40000); check(await p.evaluate('__w.S.flow > 0.5 && __w.ST.released'), 'water released, back to walking');
  await p.locator('#share').tap(); await p.waitForSelector('#card.on'); check((await p.locator('#cd-tabs button').count()) >= 2, 'share card has tabs'); await p.locator('#cd-x').tap();
  // hide a note for friends in the hollow
  { const h = await p.evaluate('__w.W.home.hollow'); await face(p, h[0] + 0.3, h[2] + 2.2, h[0], h[2], -0.3); } await p.waitForTimeout(300); await p.touchscreen.tap(196, 330); await p.waitForSelector('#panel.on', { timeout: 5000 }).catch(() => {});
  const pan = await p.evaluate('document.getElementById("panel").classList.contains("on")'); check(pan, 'hollow opens the form'); if (pan) { await p.fill('#p-a', '我其实怕冷'); await p.locator('#p-ok').tap(); }
  const link = await p.evaluate('__w.friendLink()'); check(!/1995|03-10|0310/.test(decodeURIComponent(link)), 'friend link carries no birthday'); await p.context().close();

  // ---- a friend, on her link
  ({ p, cdp } = await open('fresh&norender&touch&speed=6', '#' + link.split('#')[1]));
  await waitMode(p, 'poster'); check(!(await p.textContent('#po-pre')).includes('惊蛰'), 'friend poster has no birth line'); check((await p.textContent('#po-go')) === '进去找', 'friend main button: 进去找');
  await p.locator('#po-go').tap(); await waitMode(p, 'play'); const f0 = await pos(p);
  await drag(cdp, J[0], J[1], J[0], J[1] - 46, 150, 700); const f1 = await pos(p); check(f1[1] > 33, 'gate stops the friend (z ' + f1[1].toFixed(1) + ')');
  await face(p, -6, 36.6, -6, 34, -0.3); await p.waitForTimeout(300); await p.touchscreen.tap(196, 330); await p.waitForTimeout(1500);
  await drag(cdp, J[0], J[1], J[0], J[1] - 46, 150, 700); const f2 = await pos(p); check(f2[1] < 33, 'after a knock the gate lets them in (z ' + f2[1].toFixed(1) + ')');
  check(await p.evaluate('__w.S.flow > 0.9'), 'friend sees the mountain already woken');
  { const h = await p.evaluate('__w.W.home.hollow'); await face(p, h[0] + 0.3, h[2] + 2.2, h[0], h[2], -0.3); } await p.waitForTimeout(300); await p.touchscreen.tap(196, 330); await p.waitForSelector('#panel.on', { timeout: 5000 }).catch(() => {});
  check((await p.textContent('#p-text')).includes('怕冷'), 'friend finds her note'); await p.fill('#p-a', '我也是'); await p.locator('#p-ok').tap(); await p.waitForTimeout(600);
  const ret = await p.evaluate('document.getElementById("p-text").textContent'); check(ret.includes('#r='), 'friend gets a link to carry back');
  await p.context().close();
  log(fails.length ? 'FAILED ' + fails.length : 'ALL OK', '| console errors:', errs.length); errs.slice(0, 4).forEach(e => log('  ', e));
  await b.close();
})().catch(e => { console.log('CRASH', String(e).slice(0, 300)); process.exit(1); });
