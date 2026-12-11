// everything that is not the mountain: the questions in the fog, the poster's words, the line at the bottom, the small form, the picture to send
import { QUERY } from './core.js';
import { Q } from './store.js';

const $ = id => document.getElementById(id);
export const SPEED = +QUERY.get('speed') || 1;
export const wait = ms => new Promise(r => setTimeout(r, ms / SPEED));
const fog = $('fog'), iv = $('iv'), sayEl = $('say');
const TINT = ['196,186,158', '150,176,186', '206,146,112', '112,132,184'];

export const fogOn = () => { fog.classList.remove('gone', 'off'); void fog.offsetWidth; fog.classList.add('on'); };
export const fogOff = (fast) => { if (fast) fog.style.transitionDuration = '1.6s'; fog.classList.add('off'); setTimeout(() => fog.classList.add('gone'), (fast ? 1700 : 5200) / SPEED); };
export const fogCue = (i, idx) => { if (i === 1) fog.classList.add('steamy'); if (i === 3) fog.classList.add('lit'); if (i === 4) document.documentElement.style.setProperty('--tint', TINT[idx] || TINT[0]); };
export async function fogSay(text, ms = 2600) { sayEl.textContent = text; sayEl.classList.add('on'); await wait(ms); sayEl.classList.remove('on'); await wait(900); }
export const pct = v => { const e = $('pct'); if (v == null || v >= 1) { e.classList.remove('on'); return; } e.textContent = '山在雾里 · ' + Math.round(v * 100); e.classList.add('on'); };

// six questions. The first choice of each is the guess made from her birthday; one tap answers.
export function interview(onPick) {
  return new Promise(done => {
    const ans = [0, 0, 0, 0, 0]; let i = 0, name = '', busy = false;
    const show = () => {
      const q = Q[i]; $('iv-n').textContent = `${i + 1} / ${Q.length}`; $('iv-q').textContent = q.q; $('iv-h').textContent = i === 0 ? '第一项是按你的生日猜的' : ''; $('iv-skip').textContent = '跳过';
      const o = $('iv-o'); o.textContent = '';
      if (q.input) { const inp = document.createElement('input'); inp.id = 'iv-name'; inp.maxLength = 8; inp.placeholder = '小名、外号都行'; inp.setAttribute('enterkeyhint', 'done'); inp.autocomplete = 'off'; o.appendChild(inp); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); next(inp.value); } }); const go = document.createElement('button'); go.className = 'go'; go.textContent = '好'; go.onclick = () => next(inp.value); $('iv-h').textContent = ''; $('iv-h').appendChild(go); }
      else q.o.forEach((t, k) => { const b = document.createElement('button'); b.textContent = t; if (k === 0) b.className = 'def'; b.onclick = () => { if (busy) return; b.classList.add('pick'); next(k); }; o.appendChild(b); });
      iv.classList.add('on');
    };
    const next = async (v) => {
      if (busy) return; busy = true;
      if (Q[i].input) { name = String(v || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 8); if (document.activeElement) document.activeElement.blur(); } else ans[i] = v;
      onPick(i, Q[i].input ? name : v);
      await wait(380); iv.classList.remove('on'); await wait(1150);
      if (++i >= Q.length) { done({ ans, name }); return; }
      busy = false; show();
    };
    $('iv-skip').onclick = () => next(Q[i].input ? '' : 0);
    show();
  });
}

// the poster's words
const po = $('poster');
export function poster(o) {
  $('po-pre').textContent = o.pre || ''; $('po-line').textContent = o.line; $('po-sub').textContent = o.sub; $('po-go').textContent = o.go || '走进去';
  $('po-go').onclick = o.onGo; $('po-share').onclick = o.onShare; $('po-name').textContent = o.nameLabel || ''; $('po-name').style.visibility = o.nameLabel ? 'visible' : 'hidden'; $('po-name').onclick = o.onName || null;
  po.classList.add('on');
}
export const posterOff = () => po.classList.remove('on');

// one line at a time at the bottom of the picture
const lineEl = $('line'), lineQ = []; let lineT = 0, lineUp = false;
function setLine(text) { lineEl.textContent = text.slice(0, -4); const tail = document.createElement('span'); tail.style.whiteSpace = 'nowrap'; tail.textContent = text.slice(-4); lineEl.appendChild(tail); }
export function say(text, dur = 5.2) { if (!text) return; lineQ.push([text, dur]); if (lineQ.length > 3) lineQ.splice(0, lineQ.length - 3); }
export function lineStep(dt) {
  lineT -= dt;
  if (lineUp && lineT <= 0) { lineEl.classList.remove('on'); lineUp = false; lineT = 0.9; }
  else if (!lineUp && lineT <= 0 && lineQ.length) { const [t, d] = lineQ.shift(); setLine(t); lineEl.classList.add('on'); lineUp = true; lineT = d; }
}

// a small form: leave a few words, or be handed a link
let panelOk = null; export let panelOpen = false;
export function openPanel(o) {
  $('p-title').textContent = o.title || ''; $('p-text').textContent = o.text || ''; $('p-text').style.display = o.text ? '' : 'none';
  const ch = $('p-chips'); ch.textContent = ''; let pick = 0;
  (o.chips || []).forEach((c, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c[0]; if (!k) b.className = 'pick'; b.onclick = () => { pick = k; [...ch.children].forEach((x, j) => x.classList.toggle('pick', j === k)); $('p-a').placeholder = c[1]; }; ch.appendChild(b); });
  const a = $('p-a'); a.style.display = o.input ? '' : 'none'; a.value = o.value || ''; a.placeholder = o.input || ''; a.maxLength = o.max || 40;
  $('p-ok').textContent = o.ok || '好'; $('p-no').textContent = o.no || '算了';
  panelOk = () => o.onOk && o.onOk(a.value, pick); panelOpen = true; document.body.classList.add('form'); $('panel').classList.add('on');
}
export function closePanel() { panelOpen = false; panelOk = null; document.body.classList.remove('form'); $('panel').classList.remove('on'); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
$('panel').addEventListener('submit', e => { e.preventDefault(); const f = panelOk; closePanel(); if (f) f(); });
$('p-no').onclick = closePanel;
export function copy(text) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).catch(() => {}); return; } } catch (e) { /* fall through */ }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (e) { /* nothing to be done */ } t.remove();
}
export function showLink(title, link, note) { copy(link); openPanel({ title, text: note + '\n' + link, ok: '再复制一次', no: '好了', onOk: () => { copy(link); if (navigator.share) navigator.share({ url: link }).catch(() => {}); } }); }

// the picture to send: the frame, her line under it
const SERIF = '"Songti SC","Noto Serif CJK SC","Source Han Serif SC","STSong","SimSun",serif';
function spaced(g, text, x, y, sp) { const cs = [...text]; let w = 0; for (const c of cs) w += g.measureText(c).width + sp; w -= sp; let cx = x - w / 2; g.textAlign = 'left'; for (const c of cs) { g.fillText(c, cx, y); cx += g.measureText(c).width + sp; } }
function wrap(g, text, max, sp) { const out = []; let cur = '', w = 0; for (const c of [...text]) { const cw = g.measureText(c).width + sp; if (w + cw > max && cur) { out.push(cur); cur = ''; w = 0; } cur += c; w += cw; } if (cur) out.push(cur); if (out.length > 1 && [...out[out.length - 1]].length < 3) { const a = [...out[out.length - 2]], b = a.splice(-2).join(''); out[out.length - 2] = a.join(''); out[out.length - 1] = b + out[out.length - 1]; } return out; }
export function compose(src, o) {
  const W = 1080, H = Math.round(W * src.height / src.width), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.drawImage(src, 0, 0, W, H);
  const gr = g.createLinearGradient(0, H * 0.5, 0, H); gr.addColorStop(0, 'rgba(6,8,9,0)'); gr.addColorStop(1, 'rgba(6,8,9,0.62)'); g.fillStyle = gr; g.fillRect(0, H * 0.5, W, H * 0.5);
  g.fillStyle = '#f1efe8'; g.textBaseline = 'alphabetic'; g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 22;
  const big = Math.round(W * (H > W ? 0.064 : 0.04)); g.font = `400 ${big}px ${SERIF}`;
  const lines = wrap(g, o.line, W * 0.8, big * 0.2); let y = H - (H > W ? H * 0.085 : H * 0.11) - (lines.length - 1) * big * 1.7;
  for (const l of lines) { spaced(g, l, W / 2, y, big * 0.2); y += big * 1.7; }
  g.globalAlpha = 0.74; g.font = `400 ${Math.round(big * 0.4)}px ${SERIF}`; spaced(g, o.sub, W / 2, y - big * 0.72, big * 0.16);
  g.globalAlpha = 0.5; g.font = `400 ${Math.round(big * 0.3)}px "Helvetica Neue",Arial,sans-serif`; spaced(g, 'INNERSCAPE', W / 2, H > W ? H * 0.045 : H * 0.07, big * 0.2);
  return c.toDataURL('image/jpeg', 0.92);
}
const card = $('card'); let cardUrl = '', cardLink = '';
export function openCard(o) {
  const tabs = $('cd-tabs'); tabs.textContent = '';
  const pick = async (t, b) => { [...tabs.children].forEach(x => x.classList.toggle('pick', x === b)); $('cd-tip').textContent = ''; cardUrl = await o.image(t.id); $('cd-img').src = cardUrl; cardLink = o.link; $('cd-tip').textContent = t.tip || ''; };
  o.tabs.forEach((t, k) => { const b = document.createElement('button'); b.textContent = t.label; b.onclick = () => pick(t, b); tabs.appendChild(b); if (k === o.tabs.length - 1) pick(t, b); });
  tabs.style.display = o.tabs.length > 1 ? '' : 'none'; $('cd-link').style.display = o.link ? '' : 'none';
  card.classList.add('on'); document.body.classList.add('form');
  $('cd-x').onclick = () => { card.classList.remove('on'); document.body.classList.remove('form'); if (o.onClose) o.onClose(); };
}
$('cd-save').onclick = async () => {
  try { const blob = await (await fetch(cardUrl)).blob(), file = new File([blob], 'innerscape.jpg', { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { /* cancelled or unsupported */ }
  if (matchMedia('(pointer:coarse)').matches) { $('cd-tip').textContent = '长按图片，存到相册'; return; }
  const a = document.createElement('a'); a.href = cardUrl; a.download = 'innerscape.jpg'; a.click();
};
$('cd-link').onclick = () => { copy(cardLink); $('cd-tip').textContent = '链接复制好了，里面不带生日'; };
