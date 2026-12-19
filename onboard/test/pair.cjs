// two screenshots side by side, whole and a 1:1 crop: node onboard/test/pair.cjs out.jpg a.png b.png labelA labelB [cropX cropY] (run from onboard/shots)
const { chromium } = require('/tmp/pw/node_modules/playwright');
(async () => {
  const [out, a, b, la, lb, cx = 330, cy = 640] = process.argv.slice(2);
  const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 1640, height: 1420 } });
  const cell = (f, l) => `<div><p>${l}</p><img src="/onboard/shots/${f}" style="width:393px;height:659px"><p>1:1 device pixels</p><div style="width:800px;height:640px;overflow:hidden;display:inline-block;vertical-align:top"><img src="/onboard/shots/${f}" style="margin:-${cy}px 0 0 -${cx}px"></div></div>`;
  await p.setContent(`<body style="margin:0;background:#111;color:#ccc;font:15px sans-serif"><base href="http://127.0.0.1:8791/"><div style="display:flex;gap:20px;padding:10px">${cell(a, la)}${cell(b, lb)}</div>`);
  await p.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth));
  await p.screenshot({ path: out, type: 'jpeg', quality: 90, fullPage: true });
  await br.close(); console.log('ok', out);
})();
