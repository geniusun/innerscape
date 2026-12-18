// one frame of a given step without walking there: node onboard/test/state.cjs out.png n [sound] [sky] [waitMs] [W] [H]   (n = questions answered, -1 = opening; env HOLD=0.6 freezes the close at that point)
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
(async () => { const [out, n, sound = 'stream', sky = 'amber', wait = 3000, W = 393, H = 659, ui = 0] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: +W, height: +H }, screen: { width: +W, height: +H }, deviceScaleFactor: 2 });
  const p = await c.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 300)); });
  await p.goto(`http://127.0.0.1:8791/onboard/index.html?fresh=1&stay=1&slow=220&q=1.25`); await p.waitForFunction('window.READY', null, { timeout: 120000 });
  await p.evaluate(([n, sound, sky, ui, hold]) => { const o = __ob, st = o.st; Object.assign(st.birth, { y: 1995, m: 3, d: 10, h: 6, place: '湖南' }); st.stage = n >= 0 ? 'q' : 'open'; if (n >= 0) { st.dated = true; st.houred = st.placed = n > -0.5; st.reading = o.read(st.birth); st.n = n; st.answers.sound = sound; st.answers.sky = sky; }
    if (!ui) for (const e of document.querySelectorAll('.stage,#rec,section')) e.style.opacity = 0; o.apply(); o.gl.snap(); if (+hold) o.gl.hold(+hold); }, [+n, sound, sky, +ui, process.env.HOLD || 0]);
  await p.waitForTimeout(+wait); await p.screenshot({ path: out }); await b.close(); })();
