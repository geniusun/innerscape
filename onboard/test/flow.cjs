// whole flow on an emulated iPhone, real taps. node onboard/test/flow.cjs > onboard/shots/flow-test.txt
// env: BASE (default local), SHOT=prefix (render and save shots/<prefix>NN.png for the first set-up only), ONLY=name
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8791/onboard/';
const SHOT = process.env.SHOT, ONLY = process.env.ONLY;
const BAN = ['等待', '回响', '微光', '灯火', '守候', '彼岸', '温柔', '治愈', '八卦', '太极', '天干', '地支', '星座', '塔罗', '五行', '命盘', '八字', '节气', '运势'];
const SETS = [
  { name: 'portrait-nod', w: 393, h: 659, b: [1995, 3, 10, 6, '湖南'], no: [], nick: '小满', pick: 0 },
  { name: 'portrait-correct-skip', w: 393, h: 659, b: [2000, 2, 29, null, null], no: ['q2', 'q3'], nick: null, pick: 1 },
  { name: 'landscape-correct', w: 734, h: 343, b: [1988, 11, 7, 0, '海外'], no: ['q2', 'q3'], nick: '<b>阿树</b>', pick: 2 },
  { name: 'small-portrait-auto', w: 320, h: 500, b: [2004, 8, 31, 11, null], no: ['q3'], nick: '', pick: 3, auto: true },
];
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ok   ' : '  FAIL ') + m); };
(async () => {
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const S of SETS) {
    if (ONLY && S.name !== ONLY) continue;
    const shot = SHOT && S === SETS.find(s => !ONLY || s.name === ONLY);
    console.log('\n== ' + S.name + ` ${S.w}x${S.h}` + (shot ? ' (rendered, shots)' : ' (logic only)'));
    const ctx = await br.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: S.w, height: S.h } });
    const p = await ctx.newPage(); const errs = []; let text = '', n = 0;
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + (shot ? '?fresh=1&q=1.2&said=7000&fps=5&stay=1' : '?fresh=1&norender=1&fast=1'));
    const snap = async (tag, ms = 4200) => { if (!shot) return; await p.waitForTimeout(ms); n++; await p.screenshot({ timeout: 120000, path: path.join(__dirname, '../shots', `${SHOT}${String(n).padStart(2, '0')}-${tag}.png`) }); };
    const scene = async s => {
      await p.waitForSelector(`body[data-scene="${s}"] #ui:not(.out)`, { timeout: shot ? 90000 : 30000 });
      await p.waitForTimeout(shot ? 300 : 60);
      const r = await p.evaluate(() => {
        const out = { text: document.getElementById('ui').innerText, bad: [] }, W = innerWidth, H = innerHeight;
        for (const e of document.querySelectorAll('#ui button,#ui select,#ui input')) { const b = e.getBoundingClientRect(); if (b.height < 44 || b.width < 44) out.bad.push('small ' + e.outerHTML.slice(0, 50) + ' ' + b.width + 'x' + b.height); if (b.left < 0 || b.right > W + .5 || b.top < 0 || b.bottom > H + .5) out.bad.push('off-screen ' + e.outerHTML.slice(0, 50)); }
        for (const e of document.querySelectorAll('#top>*')) { const b = e.getBoundingClientRect(); if (b.left < 0 || b.right > W + .5 || b.top < 0 || b.bottom > H + .5) out.bad.push('text off-screen ' + e.textContent.slice(0, 20)); if (parseFloat(getComputedStyle(e).fontSize) < 15) out.bad.push('font<15 ' + e.textContent.slice(0, 20)); }
        for (const e of document.querySelectorAll('#ui select,#ui input')) if (parseFloat(getComputedStyle(e).fontSize) < 16) out.bad.push('input font<16');
        const t = document.getElementById('top').getBoundingClientRect(), b = document.getElementById('bot').getBoundingClientRect();
        if (b.height && t.bottom > b.top + 1) out.bad.push(`text overlaps controls (${Math.round(t.bottom)} > ${Math.round(b.top)})`);
        return out;
      });
      text += '\n' + r.text;
      ok(r.bad.length === 0, `${s}: layout` + (r.bad.length ? ' — ' + r.bad.join('; ') : '') + '   «' + r.text.replace(/\s+/g, ' ').slice(0, 70) + '»');
    };
    const tap = async (sel, i = 0) => { const l = p.locator(sel); await l.nth(Math.min(i, await l.count() - 1)).tap(); };
    try {
      await scene('open'); await snap('open', 5000);
      await tap('#bot button');
      await scene('birth');
      ok(await p.locator('#ok').isDisabled(), 'birth: cannot go on before a day is chosen');
      await p.selectOption('#by', String(S.b[0])); await p.selectOption('#bm', String(S.b[1])); await p.selectOption('#bd', String(S.b[2]));
      if (S.b[3] != null) await p.selectOption('#bh', String(S.b[3])); if (S.b[4]) await p.selectOption('#bp', S.b[4]);
      await snap('birth', 1500);
      await tap('#ok');
      if (shot) { await p.waitForTimeout(1200); n++; await p.screenshot({ timeout: 120000, path: path.join(__dirname, '../shots', `${SHOT}${String(n).padStart(2, '0')}-split.png`) }); }
      await scene('seam'); await snap('seam', 3000);
      await tap('#bot button');
      for (const q of ['q1', 'q2', 'q3', 'q4', 'q5']) {
        await scene(q); if (q === 'q1' || q === 'q3') await snap(q, 2500);
        if (S.no.includes(q)) { await tap('#bot button', 1); await scene(q + 'b'); if (q === 'q3') await snap('q3-other', 1500); const c = await p.locator('#bot button').count(); ok(c >= 3, `${q}: "不太像" offers ${c} other readings`); await tap('#bot button', S.pick); }
        else await tap('#bot button', q === 'q2' || q === 'q3' ? 0 : S.pick);
        await scene('said'); if (shot) await snap(q + '-said', 4500);
      }
      await scene('nick');
      if (S.nick) { await p.locator('#nick').fill(S.nick); await snap('nick', 1200); await tap('#bot button', 0); } else { await snap('nick', 1200); await tap('#bot button', 1); }
      if (shot) { await p.waitForTimeout(1500); n++; await p.screenshot({ timeout: 120000, path: path.join(__dirname, '../shots', `${SHOT}${String(n).padStart(2, '0')}-opening.png`) }); }
      await scene('end'); await snap('end', 4500);
      const st = JSON.parse(await p.evaluate(() => localStorage.getItem('innerscape.onboard')));
      ok(st && st.birth.y === S.b[0] && st.birth.m === S.b[1] && st.birth.d === S.b[2] && st.birth.slot === S.b[3] && st.birth.place === S.b[4], 'saved birth ' + JSON.stringify(st && st.birth));
      ok(st && ['land', 'sky', 'nature', 'outlet', 'way'].every(k => typeof st.answers[k] === 'string'), 'saved answers ' + JSON.stringify(st && st.answers));
      ok(st && st.nick === (S.nick ? S.nick.slice(0, 12) : null), 'saved nick ' + JSON.stringify(st && st.nick));
      ok(st && st.day.words && st.day.season >= 0, 'saved day ' + JSON.stringify(st && st.day));
      if (S.nick) ok(await p.locator('#top b').count() === 0 && (await p.locator('#top h1').innerText()).includes(S.nick), 'nickname shown as plain text');
      else ok((await p.locator('#top h1').innerText()).startsWith('她的'), 'no nickname: 「她的」');
      if (shot) { console.log('  --     leaving is checked in the logic-only set-ups (the next page is too heavy for software GL)'); throw { message: 'SKIP' }; }
      if (!S.auto) await tap('#bot button');
      await p.waitForURL(u => !/onboard/.test(u.pathname), { timeout: 20000, waitUntil: 'commit' });
      ok(true, (S.auto ? 'goes on by itself to ' : 'button leads to ') + new URL(p.url()).pathname);
    } catch (e) { if (e.message !== 'SKIP') ok(false, 'flow stopped: ' + e.message.split('\n')[0]); }
    const hit = BAN.filter(w => text.includes(w));
    ok(hit.length === 0, 'no banned words or terms on screen' + (hit.length ? ' — ' + hit : ''));
    ok(!/[☀-⛿☰-☷䷀-䷿]/.test(text), 'no symbols');
    ok(errs.length === 0, 'no page errors' + (errs.length ? ' — ' + errs.join(' | ').slice(0, 300) : ''));
    await ctx.close();
  }
  console.log(`\n${pass} / ${pass + fail} passed`);
  await br.close(); process.exit(fail ? 1 : 0);
})();
