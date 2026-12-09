// Sprite dialogue. PLACEHOLDER: preset lines + keyword matching, no model calls.
// Swap point: setResponder(async ({ npc, text, viewer, state }) => string | { text, action })
// viewer: 'owner' | 'friend'   state: progress flags of the walk

const pick = a => a[Math.floor(Math.random() * a.length)];

export const NPC_SCRIPT = {
  leng: {
    chips: ['那块石头为什么不落地？', '你们为什么绕着它转？', '地上的光斑是什么？'],
    hello: ['看了半天了。想问就问，我不一定答完。'],
    rules: [
      [/落地|不落|悬|掉下|浮/, ['落地？它试都没试过。底下那张毛皮铺了那么久，它一次也没往下看——这句当我没说。']],
      [/绕|转着|围/, ['谁绕着它了，顺路而已。顺便从它身上带点亮的走，它自己又用不上。']],
      [/光斑|光|亮|彩/, ['石头身上的反光。被我们一片一片带下来，丢在霜上。你脚边那块，上午还在它左肩。']],
      [/三片|矮|箭|怎么走|去哪|往哪|提示|怎么办/, ['南边那三片矮的，转一转。转对了，霜上会多出个东西。别问我是什么，我只管反光。']],
      [/毛|毯|皮/, ['那张破毯子？我不往上落，扎脚。去问那团毛。']],
      [/绿|极光|天上|头顶/, ['头顶那道绿的，挂很久了，从来照不到石头。也许差一面镜子，也许差——算了，我飘了。']],
      [/孤|一个人|朋友|伴/, ['它硬，没人靠得上去。我们这些片儿倒是天天围着。这算不算有伴，你自己看。']],
      [/七|敲|音|顺序/, ['七片高的？我敲不了，我自己就是玻璃。顺序在毯子上，不在我这儿。']],
      [/你是谁|名字|叫什么|你好|嗨|hi|hello/i, ['棱。一片玻璃。比另外那几千片聪明一点，就一点。']],
      [/石头|黑|曜/, ['你走近看它的断口，一圈一圈像贝壳。硬的东西碎起来都这样。看完再来问。']],
    ],
    fallback: ['这个问题问得一般，换一个。', '我说到一半的话，一般不接着说。', '嗯？风太大，后半句被吹走了。', '你先去看看石头的断口。看完再来。'],
    friend: [[/落地|不落|悬/, ['他那块石头？从来没落过地。你要是见过他硬撑的样子，就不会这么问。']]],
  },
  zhan: {
    chips: ['这张毛皮是谁铺的？', '针脚是什么？', '该怎么摸？'],
    hello: ['……来了。'],
    rules: [
      [/谁铺|谁的|哪来|谁缝|谁补/, ['……两个人。一个高，一个矮。铺完没走。']],
      [/顺序|七|敲|音|结|颜色/, ['线上有七个结。先缝的先响。颜色我记得，不替你记。……再给你看一遍。'], 'replay'],
      [/针|缝|补|线/, ['破一处，补一处。补的人手很稳。你自己找，在秃的地方底下。']],
      [/摸|顺|逆|毛|抚|怎么/, ['顺着毛。逆着，只会扬一脸玻璃渣。']],
      [/石头|悬|上面|黑/, ['它悬着。我在下面。一直是这样。']],
      [/累|重|托|撑/, ['不累。它不重。只是不肯下来。']],
      [/秃|旧|磨/, ['踩的。坐的。有人在这儿坐过很多个下午。']],
      [/你是谁|名字|叫什么|你好/, ['一团旧毡。问别的。']],
    ],
    fallback: ['……', '这个不用问我。', '嗯。', '问到点子上，我就答。'],
    friend: [[/谁铺|谁的|谁缝/, ['……他家里的两个人。一个高，一个矮。他自己不常提。']]],
  },
  duo: {
    chips: ['你在想什么？', '我该往哪走？', '你为什么老绕着我？'],
    hello: ['你来啦！我刚才想到一个主意，不对，是两个。'],
    rules: [
      [/想什么|在想|主意/, ['我在想把那块石头染成白的。不对，我在想去山那边。不对——你鞋带是不是松了？']],
      [/往哪|去哪|怎么走|方向|提示/, ['往东！那边有块石头长得像鱼。或者去敲玻璃，叮叮的。或者哪儿也不去，躺毛皮上。三个都选吧。']],
      [/绕|跟着|转/, ['我没绕。是你老站在我中间。']],
      [/石头|黑|悬/, ['我上去过一次。上面很滑，什么都放不住。我放了个主意上去，滑下来了。']],
      [/玻璃|敲|七|音/, ['那七片高的我敲过，顺序全错，它们不理我。你试试，从红的开始？不对，别听我的。']],
      [/毛|毯|皮|老毡/, ['毛皮上坐着舒服。我在上面散开过一回，被老毡盯了一下午。']],
      [/你是谁|名字|叫什么|你好/, ['朵。一朵的朵。也可能明天改名。']],
      [/绿|极光|天/, ['那道绿的我够过。够不着。后来我想，要不让它自己下来？']],
    ],
    fallback: ['要不我们数一数玻璃？一、二……算了，太多了。', '我刚想到一个特别好的主意。忘了。', '你说什么？我刚才在看你的影子，很长。', '换个地方聊？这儿的风把我吹扁了。'],
    friend: [],
  },
};

// --- responder (placeholder)
let responder = async ({ npc, text, viewer }) => {
  const s = NPC_SCRIPT[npc];
  if (viewer === 'friend') for (const [re, lines] of s.friend) if (re.test(text)) return { text: pick(lines) };
  for (const [re, lines, action] of s.rules) if (re.test(text)) return { text: pick(lines), action };
  return { text: pick(s.fallback) };
};
export function setResponder(fn) { responder = fn; }

// --- panel
const $ = id => document.getElementById(id);
let current = null, onAction = () => { }, getState = () => ({}), onClose = () => { };
export const isOpen = () => !!current;
export function configure(o) { onAction = o.onAction || onAction; getState = o.getState || getState; onClose = o.onClose || onClose; }

function addLine(who, text, instant) {
  const log = $('chat-log'), el = document.createElement('p');
  el.className = who === 'me' ? 'me' : 'npc';
  log.appendChild(el);
  while (log.children.length > 8) log.removeChild(log.firstChild);
  if (who === 'me' || instant) { el.textContent = text; log.scrollTop = log.scrollHeight; return; }
  let i = 0; const step = () => { if (!el.isConnected) return; i += 1; el.textContent = text.slice(0, i); log.scrollTop = log.scrollHeight; if (i < text.length) setTimeout(step, 26); };
  step();
}
async function ask(text) {
  text = text.trim(); if (!text || !current) return;
  addLine('me', text);
  const npc = current.id;
  const res = await responder({ npc, text, viewer: new URLSearchParams(location.search).has('friend') ? 'friend' : 'owner', state: getState() });
  const out = typeof res === 'string' ? { text: res } : res;
  setTimeout(() => { if (current && current.id === npc) { addLine('npc', out.text); if (out.action) onAction(out.action, npc); } }, 320);
}
export function open(npc, instant = false) {
  current = npc;
  $('chat-name').textContent = npc.name; $('chat-desc').textContent = npc.desc;
  $('chat-log').innerHTML = '';
  const chips = $('chat-chips'); chips.innerHTML = '';
  NPC_SCRIPT[npc.id].chips.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.onclick = () => ask(c); chips.appendChild(b); });
  $('chat').classList.add('on');
  addLine('npc', instant ? NPC_SCRIPT[npc.id].hello[0] : pick(NPC_SCRIPT[npc.id].hello), instant);
}
export function close() { if (!current) return; current = null; $('chat').classList.remove('on'); $('chat-input').blur(); onClose(); }
export function init() {
  $('chat-close').onclick = close;
  $('chat-form').onsubmit = e => { e.preventDefault(); const i = $('chat-input'); ask(i.value); i.value = ''; };
  ['keydown', 'keyup'].forEach(ev => $('chat-input').addEventListener(ev, e => e.stopPropagation()));
}
