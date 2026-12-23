// the whole flow with real touches: node onboard-opus/test/flow.cjs > onboard-opus/test/flow-test.txt
// BASE=url  ONLY=name  GL=1 (draw while testing, software GL, slower)
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8791/onboard-opus/', GL = process.env.GL;
const BAN = ['等待', '回响', '微光', '灯火', '守候', '彼岸', '温柔', '治愈', '八卦', '太极', '天干', '地支', '星座', '塔罗', '五行', '命盘', '八字', '节气', '运势', '干支', '塔罗', '天地', '混沌', '开天辟地', '沉下去', '升上去', '归你', '天有了', '地有了', '分开了', '共鸣', '疗愈', '宿命', '命运', '注定'];
const SETS = [
  { name: 'portrait', w: 393, h: 659, b: [1995, 3, 10, 6, '湖南'], no: [], nick: '小满', pick: 0 },
  { name: 'portrait-correct-skip', w: 393, h: 659, b: [2000, 2, 29, null, null], no: ['q2', 'q3'], nick: null, pick: 1 },
  { name: 'landscape', w: 734, h: 343, b: [1988, 11, 7, 0, '海外'], no: ['q2', 'q3'], nick: '<b>阿树</b>', pick: 2 },
  { name: 'small-portrait-auto', w: 320, h: 500, b: [2004, 8, 31, 11, null], no: ['q3'], nick: '', pick: 3, auto: true },
  { name: 'reduced-motion', w: 393, h: 659, b: [1990, 7, 20, 9, null], no: [], nick: '山山', pick: 0, calm: true },
  { name: 'no-webgl', w: 393, h: 659, b: [1990, 1, 20, 3, null], no: [], nick: '一', pick: 2, nogl: true },
];
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ok   ' : '  FAIL ') + m); };
(async () => {
  for (const s of SETS) {
    if (process.env.ONLY && s.name !== process.env.ONLY) continue;
    const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']; if (s.nogl) args.push('--disable-gpu', '--disable-3d-apis');
    const br = await chromium.launch({ args: s.nogl ? args.slice(3) : args });
    const draw = GL || s.nogl; console.log(`\n== ${s.name} ${s.w}x${s.h}${draw ? (s.nogl ? ' (WebGL switched off in the browser)' : ' (drawing)') : ' (logic only)'}`);
    const ctx = await br.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: s.w, height: s.h }, reducedMotion: s.calm ? 'reduce' : 'no-preference' }), p = await ctx.newPage(), errs = []; let text = '';
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message));
    const T = draw && !s.nogl ? 120000 : 30000; p.setDefaultTimeout(T);
    await p.goto(BASE + '?fresh=1' + (draw ? (s.nogl ? '&fast=1' : '&n=15000&q=0.5&tier=0') : '&norender=1&fast=1') + (s.auto ? '' : '&stay=1'));
    const scene = async k => {
      await p.waitForSelector(`body[data-scene="${k}"] #ui:not(.out)`, { timeout: T }); await p.waitForTimeout(draw && !s.nogl ? 1500 : 80);
      const r = await p.evaluate(() => { const bad = [], W = innerWidth, H = innerHeight, q = s => [...document.querySelectorAll(s)];
        for (const e of q('#ui button,#ui select,#ui input')) { const b = e.getBoundingClientRect(); if (b.height < 43.5 || b.width < 44) bad.push('small ' + e.textContent.slice(0, 8)); if (b.left < 0 || b.right > W + .5 || b.top < 0 || b.bottom > H + .5) bad.push(`off-screen ${e.textContent.slice(0, 8)} ${b.top | 0}-${b.bottom | 0}/${H}`); if (e.scrollWidth > e.clientWidth + 1) bad.push('text cut ' + e.textContent.slice(0, 8)); }
        for (const e of q('#top>*')) { const b = e.getBoundingClientRect(); if (b.left < 0 || b.right > W + .5 || b.top < 0 || b.bottom > H + .5) bad.push('words off-screen ' + e.textContent.slice(0, 10)); if (parseFloat(getComputedStyle(e).fontSize) < 15) bad.push('font<15'); }
        for (const e of q('#ui select,#ui input')) if (parseFloat(getComputedStyle(e).fontSize) < 16) bad.push('input font<16');
        const t = document.getElementById('top').getBoundingClientRect(), b = document.getElementById('bot').getBoundingClientRect(); if (b.height && t.bottom > b.top + 1) bad.push(`words over buttons ${t.bottom | 0}>${b.top | 0}`);
        return { bad, text: document.getElementById('ui').innerText }; });
      if (draw && !s.nogl) { const l = await p.evaluate(() => window.__ob.lit()); ok(l > .02, `${k}: the picture is not black (${(l * 100).toFixed(1)}% lit)`); }
      text += '\n' + r.text; ok(!r.bad.length, `${k}: layout${r.bad.length ? ' — ' + r.bad.join('; ') : ''}  «${r.text.replace(/\s+/g, ' ').slice(0, 60)}»`);
    };
    const tap = async (sel, i = 0) => { const l = p.locator(sel); await l.nth(Math.min(i, await l.count() - 1)).tap(); };
    const exp = {};
    try {
      await scene('open'); await tap('#bot button'); await scene('birth');
      ok(await p.locator('#ok').isDisabled(), 'birth: closed until a day is chosen');
      await p.selectOption('#by', '' + s.b[0]); await p.selectOption('#bm', '' + s.b[1]); await p.selectOption('#bd', '' + s.b[2]); if (s.b[3] != null) await p.selectOption('#bh', '' + s.b[3]); if (s.b[4]) await p.selectOption('#bp', s.b[4]);
      await tap('#ok'); if (!draw || s.nogl) { await p.waitForSelector('body[data-scene=outside]', { timeout: T, state: 'attached' }); text += '\n' + await p.evaluate(() => document.getElementById('ui').innerText); } await scene('seam'); await tap('#bot button');
      for (const [q, key] of [['q1', 'land'], ['q2', 'sky'], ['q3', 'nature'], ['q4', 'outlet'], ['q5', 'way']]) {
        await scene(q);
        if (s.no.includes(q)) { await tap('#bot button', 1); await scene(q + 'b'); const l = p.locator('#bot button'), i = Math.min(s.pick, await l.count() - 1); exp[key] = await l.nth(i).getAttribute('data-v'); await l.nth(i).tap(); }
        else { const l = p.locator('#bot button'), i = q === 'q2' || q === 'q3' ? 0 : s.pick; exp[key] = await l.nth(i).getAttribute('data-v'); await l.nth(i).tap(); }
        await scene('said');
      }
      await scene('nick'); if (s.nick) { await p.locator('#nick').fill(s.nick); await tap('#bot button', 0); } else await tap('#bot button', 1);
      await scene('end');
      const o = JSON.parse(await p.evaluate(() => localStorage.getItem('innerscape.onboard')));
      ok(o && o.birth.y === s.b[0] && o.birth.m === s.b[1] && o.birth.d === s.b[2] && o.birth.slot === s.b[3] && o.birth.place === s.b[4], 'saved birth ' + JSON.stringify(o && o.birth));
      ok(o && Object.keys(exp).every(k => exp[k] === 'yes' ? typeof o.answers[k] === 'string' && o.answers[k] !== 'yes' : o.answers[k] === exp[k]) && Object.keys(o.answers).length === 5, `saved answers ${JSON.stringify(o && o.answers)} chosen ${JSON.stringify(exp)}`);
      ok(o && o.v === 3 && o.nick === (s.nick ? s.nick.slice(0, 12) : null) && o.at && ['term', 'since', 'words', 'season', 'part', 'key'].every(k => k in o.day), 'saved nick, day, version ' + JSON.stringify(o && [o.nick, o.day]));
      ok(await p.locator('#top b').count() === 0 && (await p.locator('#top h1').innerText()).startsWith(s.nick || '你'), 'name shown as plain text');
      if (draw && !s.nogl) ok(await p.evaluate(() => window.__ob.gl && window.__frames > 10), 'frames were drawn: ' + await p.evaluate(() => window.__frames));
      if (s.nogl) ok(await p.evaluate(() => !window.__ob.gl), 'there really is no WebGL here');
      if (!s.auto) await tap('#bot button');
      await p.waitForURL(u => !/onboard/.test(u.pathname), { timeout: 40000, waitUntil: 'commit' }); ok(true, (s.auto ? 'goes on by itself to ' : 'the button leads to ') + new URL(p.url()).pathname);
    } catch (e) { ok(false, 'flow stopped: ' + e.message.split('\n')[0]); }
    const hit = BAN.filter(w => text.includes(w)); ok(!hit.length && !/[☀-⛿☰-☷]/.test(text), 'no banned words or symbols' + (hit.length ? ' — ' + hit : '')); ok(!errs.length, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ').slice(0, 400) : ''));
    await br.close();
  }
  if (!process.env.ONLY) { // every line the page can ever show, not only the ones these six walks met
    let all = ''; for (const f of ['main.js', 'almanac.js', 'index.html', 'fallback.js']) all += (await (await fetch(BASE + f)).text()).replace(/^\s*\/\/.*$/gm, ''); const zh = all.match(/[\u4e00-\u9fa5]+/g) || [], hit = BAN.filter(w => all.includes(w)); console.log('\n== all the words in the source'); ok(zh.length > 100 && !hit.length, `${zh.length} pieces of Chinese, none banned${hit.length ? ' — ' + hit : ''}`); }
  console.log(`\n${pass} / ${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
