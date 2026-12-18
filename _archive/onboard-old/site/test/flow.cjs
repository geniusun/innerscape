// the whole onboard walk on emulated phones, real touch events, nothing teleported: node onboard/test/flow.cjs > onboard/shots/flow-test.txt
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
const PORT = process.env.PORT || 8791, ONLY = process.env.ONLY || '', BASE = process.env.BASE || 'http://127.0.0.1:' + PORT + '/onboard/';   // BASE=https://geniusun.github.io/innerscape/onboard/ runs it on the published page
const WX = ' MicroMessenger/8.0.50(0x18003237) NetType/WIFI Language/zh_CN';
const BAD = ['等待', '回响', '微光', '灯火', '守候', '彼岸', '温柔', '治愈', '八字', '五行', '天干', '地支', '日主', '命盘', '命理', '星座', '属相', '生肖', '子时', '午时', '金', '运势', '木命', '水命', '火命', '土命'];
const A = { y: 1995, m: 3, d: 10, h: 6, place: '湖南', nick: '小满', nod: true }, B = { y: 2001, m: 11, d: 23, h: 11, place: null, nick: null, nod: false };
const RUNS = [
  ['iphone15pro-portrait', 'iPhone 15 Pro', 393, 659, '', A, 'norender=1'], ['iphone15pro-landscape', 'iPhone 15 Pro', 734, 343, '', B, 'norender=1'],
  ['pixel7-portrait', 'Pixel 7', 412, 839, '', B, 'norender=1'], ['wechat-ios-portrait-rendering', 'iPhone 15 Pro', 393, 746, WX, A, 'slow=300&q=0.5'],
].filter(r => !ONLY || r[0].includes(ONLY));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let fails = 0, total = 0; const said = {};
  for (const [name, dev, W, H, uaAdd, who, qs] of RUNS) {
    const d = devices[dev], c = await b.newContext({ ...d, viewport: { width: W, height: H }, screen: { width: W, height: H }, deviceScaleFactor: 2, userAgent: d.userAgent + uaAdd });
    const p = await c.newPage(), errs = []; said[name] = [];
    p.on('pageerror', e => errs.push('PAGEERR ' + e.message.slice(0, 200))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
    const ok = (what, cond, info) => { total++; if (!cond) fails++; console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${what}${info !== undefined ? '  [' + info + ']' : ''}`); };
    console.log(`\n== ${name}  ${W}x${H}  ${uaAdd ? 'WeChat UA' : dev}  ${who.y}-${who.m}-${who.d} ${who.nod ? 'nods' : 'corrects'}  (${qs})`);
    const t0 = Date.now(); await p.goto(`${BASE}index.html?${qs}`, { waitUntil: 'commit' }); await p.waitForFunction('window.READY', null, { timeout: 60000 });
    console.log(`  ready in ${Date.now() - t0} ms`);
    const cdp = await c.newCDPSession(p);
    const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1 })) });
    const tap = async (x, y) => { await T('touchStart', [[x, y]]); await p.waitForTimeout(50); await T('touchEnd', []); await p.waitForTimeout(140); };
    const rect = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, fs: parseFloat(cs.fontSize), vis: cs.visibility !== 'hidden' && cs.display !== 'none' && r.width > 0 }; }, sel);
    const tapEl = async sel => { const r = await rect(sel); await tap((r.l + r.r) / 2, (r.t + r.b) / 2); };
    const inside = r => r && r.l >= -0.5 && r.t >= -0.5 && r.r <= W + .5 && r.b <= H + .5;
    const stage = () => p.evaluate('__ob.st.stage');
    const waitStage = s => p.waitForFunction(s => __ob.st.stage === s && getComputedStyle(document.getElementById('s-' + s)).opacity > .95, s, { timeout: 30000 });
    // ---- first screen
    const css = await p.evaluate(() => { const g = (e, k) => getComputedStyle(e)[k], h = document.documentElement, bd = document.body, cv = document.getElementById('gl');
      return { ta: g(cv, 'touchAction'), hta: g(h, 'touchAction'), os: g(h, 'overscrollBehaviorY'), us: g(bd, 'userSelect') || g(bd, 'webkitUserSelect'), pos: g(bd, 'position'), vp: document.querySelector('meta[name=viewport]').content,
        scroll: [h.scrollHeight, innerHeight, h.scrollWidth, innerWidth], imgs: document.images.length, ext: performance.getEntriesByType('resource').filter(r => !r.name.startsWith(location.origin)).length,
        bytes: performance.getEntriesByType('resource').reduce((s, r) => s + (r.transferSize || 0), 0), n: performance.getEntriesByType('resource').length }; });
    ok('gesture css: canvas/html touch-action none, overscroll none, no select, body fixed', css.ta === 'none' && css.hta === 'none' && css.os === 'none' && css.us === 'none' && css.pos === 'fixed');
    ok('viewport: no zoom, viewport-fit=cover; nothing to scroll', /user-scalable=no/.test(css.vp) && /viewport-fit=cover/.test(css.vp) && css.scroll[0] <= css.scroll[1] && css.scroll[2] <= css.scroll[3], css.scroll.join(' '));
    ok('pure code: no images, nothing fetched from another origin', css.imgs === 0 && css.ext === 0, `${css.n} files, ${css.bytes} bytes over the wire`);
    await waitStage('open'); let r = await rect('#b-open'), t = await rect('#s-open .big');
    ok('opening: one sentence and one button, inside the screen, apart, button >= 44px, type >= 15px', inside(r) && inside(t) && t.b < r.t && r.h >= 44 && r.fs >= 15 && t.fs >= 15, `text ${Math.round(t.t)}-${Math.round(t.b)} button ${Math.round(r.t)}-${Math.round(r.b)}`);
    // a drag on the picture must not scroll or zoom the page
    await T('touchStart', [[W / 2, H * .4]]); for (let i = 1; i <= 6; i++) await T('touchMove', [[W / 2, H * .4 - i * 30]]); await T('touchEnd', []);
    ok('dragging the picture moves nothing', await p.evaluate('scrollY===0&&document.documentElement.scrollTop===0') && await stage() === 'open');
    const gOpen = await p.evaluate('__ob.gl.P.tgt.gap'); await tapEl('#b-open'); await waitStage('date');
    // ---- wheels: a real swipe turns one, taps on the rows walk it to the day
    const val = k => p.evaluate(k => __ob.wheels[k].value(), k), still = k => p.evaluate(k => new Promise(res => { const el = __ob.wheels[k].el; let last = el.scrollTop, n = 0; const f = () => { if (el.scrollTop === last) { if (++n > 6) return res(); } else { n = 0; last = el.scrollTop; } setTimeout(f, 40); }; f(); }), k);
    const wr = await rect('#w-y'), cx = (wr.l + wr.r) / 2, cy = (wr.t + wr.b) / 2, y0 = await val('y');
    await T('touchStart', [[cx, cy]]); for (let i = 1; i <= 8; i++) { await T('touchMove', [[cx, cy - i * 11]]); await p.waitForTimeout(16); } await T('touchEnd', []); await still('y');
    const y1 = await val('y'), snap = await p.evaluate(() => { const w = __ob.wheels.y; return Math.abs(w.el.scrollTop - w.idx * w.el.querySelector('.it').offsetHeight); });
    ok('year wheel: a swipe turns it, it comes to rest on a row, the page itself stays put', y1 > y0 && snap < 1.5 && await p.evaluate('scrollY===0'), `${y0} -> ${y1}, off-row ${snap.toFixed(1)}px`);
    const rowH = await p.evaluate(() => __ob.wheels.y.el.querySelector('.it').offsetHeight), rows = Math.round(wr.h / rowH);
    ok('rows are 42px or more, selected figures >= 15px', rowH >= 42 && (await rect('#w-y .it.sel')).fs >= 15, `${rowH}px x ${rows} rows`);
    const walk = async (k, sel, want) => { for (let i = 0; i < 80; i++) { const idx = await p.evaluate(k => __ob.wheels[k].idx, k), wi = await p.evaluate(([k, v]) => __ob.wheels[k].items.findIndex(o => o[1] === v), [k, want]); if (idx === wi) return true;
      const q = await rect(sel), step = Math.max(-((rows - 1) / 2), Math.min((rows - 1) / 2, wi - idx)); await tap((q.l + q.r) / 2, (q.t + q.b) / 2 + step * rowH); await still(k); } return false; };
    ok('taps on the rows reach the year, month and day', await walk('y', '#w-y', who.y) && await walk('m', '#w-m', 2) && (await p.evaluate('__ob.wheels.d.items.length')) === (who.y % 4 ? 28 : 29) && await walk('m', '#w-m', who.m) && await walk('d', '#w-d', who.d), `${await val('y')}-${await val('m')}-${await val('d')}; February showed ${who.y % 4 ? 28 : 29} days`);
    const g0 = await p.evaluate('({g:__ob.gl.P.tgt.gap,hard:__ob.gl.G.hard})'); r = await rect('#b-date'); ok('the day button inside the screen, clear of the wheels', inside(r) && r.t >= wr.b && r.h >= 44);
    await tapEl('#b-date'); await waitStage('hour');
    const g1 = await p.evaluate('({g:__ob.gl.P.tgt.gap,hard:__ob.gl.G.hard,rec:document.getElementById("rec").textContent,on:document.getElementById("rec").classList.contains("on")})');
    ok('opening the wheels lets the stone down slowly; the moment the day is given it falls a long way and stops hard, and the day is cut at the top in plain words', gOpen === 1.25 && g0.g === 1 && !g0.hard && g1.g <= .8 && g1.hard && g1.on && g1.rec.length > 3, `gap ${gOpen} -> ${g0.g} -> ${g1.g}  ${g1.rec}`);
    ok('hour wheel opens on 不知道', await val('h') === null);
    if (who.h != null) await walk('h', '#w-h', who.h); await tapEl('#b-hour'); await waitStage('place'); const L1 = await p.evaluate('__ob.gl.P.tgt.sunX');
    ok('hour taken; the light comes from the side that hour gives it, the stone is lower again', await p.evaluate('__ob.st.birth.h') === who.h && (who.h == null || who.h === 6 ? L1 === 0 : L1 !== 0) && await p.evaluate('__ob.gl.P.tgt.gap') < g1.g, 'light at ' + L1);
    ok('place wheel opens on 不说', await val('p') === null); if (who.place) await walk('p', '#w-p', who.place);
    r = await rect('#rec'); ok('the written line fits the screen', r.l >= 0 && r.r <= W, `${Math.round(r.l)}..${Math.round(r.r)} of ${W}`);
    await tapEl('#b-place'); await waitStage('moment'); t = await rect('#m-lines'); ok('the moment: day / hour / place in plain words, inside the screen', inside(t), await p.evaluate('document.getElementById("m-lines").innerText.replace(/\\n/g," / ")'));
    await waitStage('q');
    // ---- six questions
    let prev = await p.evaluate('__ob.gl.P.tgt.gap'), grew = 0;
    for (let i = 0; i < 6; i++) {
      await p.waitForFunction(i => __ob.st.qi === i && !document.getElementById('s-q').classList.contains('swap') && getComputedStyle(document.getElementById('q-top')).opacity > .95, i, { timeout: 20000 });
      const say = await p.evaluate('document.getElementById("q-say").textContent+" "+document.getElementById("q-quote").textContent'); said[name].push(say);
      const top = await rect('#q-top'), bot = await rect('#q-bot'), sy = await rect('#q-say');
      let fine = inside(top) && inside(bot) && top.b <= bot.t && sy.fs >= 15, note = `text to ${Math.round(top.b)}, buttons from ${Math.round(bot.t)}`;
      if (i < 5) { const y = await rect('#b-yes'), n = await rect('#b-no'); fine = fine && y.h >= 44 && n.h >= 44 && y.fs >= 15 && inside(y) && inside(n);
        if (who.nod) await tapEl('#b-yes'); else { await tapEl('#b-no'); await p.waitForTimeout(250); const a = await rect('#alts'), tp = await rect('#q-top'), hs = await p.evaluate(() => [...document.querySelectorAll('#alts button')].map(b => b.getBoundingClientRect().height));
          fine = fine && inside(a) && tp.b <= a.t && Math.min(...hs) >= 44; note += `; ${hs.length} other sayings from ${Math.round(a.t)} to ${Math.round(a.b)}`; said[name].push('   → ' + await p.evaluate('document.getElementById("q-say").textContent+" "+[...document.querySelectorAll("#alts button")].map(b=>b.textContent).join(" / ")'));
          await tapEl(`#alts button:nth-child(${1 + i % hs.length})`); } }
      else { const inp = await rect('#nick'); fine = fine && inp.fs >= 16 && inp.h >= 44 && inside(inp) && (await rect('#b-skip')).h >= 44;
        if (who.nick) { await tapEl('#nick'); await p.keyboard.type(who.nick); await tapEl('#b-nick'); } else await tapEl('#b-skip'); }
      ok(`question ${i + 1}: fits, text clear of the buttons, 44px targets`, fine, note);
      const now = await p.evaluate('__ob.gl.P.tgt.gap'); if (now < prev) grew++; prev = now;
    }
    ok('each answer let the stone further down', grew === 6, grew + ' / 6, gap now ' + prev);
    const all = said[name].join(' '), hit = BAD.filter(w => all.includes(w)); ok('no forbidden word, no fortune-telling term on screen', hit.length === 0, hit.join(' '));
    // ---- the end
    await p.waitForFunction('__ob.gl.S.landing>0', null, { timeout: 20000 }); ok('after the last answer the stone goes the whole way down', await p.evaluate('__ob.gl.P.tgt.gap') === 0);
    await waitStage('end'); t = await rect('#e-lines'); const endTxt = await p.evaluate('document.getElementById("e-lines").innerText.replace(/\\n/g," ")'); said[name].push('END  ' + endTxt);
    ok('the closing lines fit, the written line has gone', inside(t) && !(await p.evaluate('document.getElementById("rec").classList.contains("on")')), endTxt);
    const store = await p.evaluate('JSON.parse(localStorage.getItem("innerscape.onboard"))'), a = store.answers;
    ok('localStorage innerscape.onboard holds the day and the six answers', store.done && store.birth.y === who.y && store.birth.m === who.m && store.birth.d === who.d && store.birth.h === who.h && store.birth.place === who.place && a.sound && a.outlet && a.keep && a.praise && a.sky && a.nick === who.nick && a.soundHow === (who.nod ? 'nod' : 'corrected'), JSON.stringify(store).slice(0, 400));
    await waitStage('make'); const cl = await p.evaluate('__ob.gl.S.dawnDur'); ok('light has begun to rise from the line it landed on', cl > 0, await p.evaluate('document.getElementById("mk").textContent'));
    if (!qs.includes('norender')) { ok('the picture was really drawn all the way (WebGL frames, no context loss)', await p.evaluate('__ob.gl.S.frames>20&&!__ob.gl.S.lost'), await p.evaluate('__ob.gl.S.frames') + ' frames');
      ok('every fall ended in a stop that was drawn (day, hour, place, six answers, the landing), and it did land', await p.evaluate('__ob.gl.S.drops>=9&&__ob.gl.S.landed'), await p.evaluate('__ob.gl.S.drops') + ' stops'); }
    await p.waitForURL(u => !u.pathname.includes('/onboard/'), { timeout: 20000, waitUntil: 'commit' }); ok('then it goes to ../ (the world)', /\/$|\/index\.html$/.test(new URL(p.url()).pathname), new URL(p.url()).pathname);
    ok('no page errors', errs.filter(e => !/world|three|404/.test(e)).length === 0, errs.slice(0, 3).join(' | ')); console.log(`  whole walk ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    console.log('  --- what was on screen'); for (const s of said[name]) console.log('  | ' + s);
    await c.close();
  }
  const k = Object.keys(said); if (k.length > 1) { total++; const same = said[k[0]][0] === said[k[1]][0]; if (same) fails++; console.log(`\n  ${same ? 'FAIL' : 'ok  '} two birthdays get different words`); }
  console.log(`\n${total - fails} / ${total} passed`); await b.close(); process.exit(fails ? 1 : 0);
})();
