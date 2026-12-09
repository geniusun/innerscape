// Sprite dialogue. PLACEHOLDER: preset lines + keyword matching, no model calls.
// Swap point: setResponder(async ({ npc, text, viewer, state }) => string | { text, action })
// viewer: 'owner' | 'friend'   state: { gates: 0..3, arc: bool, summit: bool, climax: bool }
// The sprites hint and ask back. They never explain what anything stands for.

const pick = a => a[Math.floor(Math.random() * a.length)];

export const NPC_SCRIPT = {
  xie: {
    chips: ['那块石头是什么？', '你们为什么都立着？', '我该往哪走？'],
    hello: ['哎，你也是被它吸过来的？我也是。我们一盘都是。'],
    rules: [
      [/往哪|去哪|怎么走|路|提示|怎么办|下一步/, s => s.climax ? ['路通了，从盘沿一直到山顶。你走你的，我躺着转一会儿。']
        : s.gates < 3 ? ['盘中间有一道缝，直通山脚。缝上堵了三团乱的。你的手指头它们认——在地上拖一拖。']
          : !s.arc ? ['过了三道门就是山脚。那儿砂最厚，压着一道亮的。你来回拨一拨。']
            : ['剩下的在上面。从山脚那道坡上去。我上不去，越往上越站不住。']],
      [/手指|拖|梳|磁铁|追/, ['你手一过来，我就想跟你走。真的。石头那边我也想跟。我两边都想跟，你别告诉它。']],
      [/拱|门|乱|堵/, ['梳顺了能钻过去。别松手太久，我们记性差，一会儿又乱了。']],
      [/盘底|亮|弧|字|擦|拨/, ['山脚底下我有好多亲戚压在那儿。把它们拨开，底下有一道特别亮的。上面刻了字，我不识字。']],
      [/山顶|顶上|上面|爬/, ['上面我去不了。越往上越站不住，到顶上一粒都留不下。它自己那儿，什么都不沾。']],
      [/立|站|刺|为什么/, ['不是我们想立。靠它近一点，就自己站起来了。离远了我就是一摊。你看盘边那些，乱得很。']],
      [/盘叔|锤印|铜/, ['盘叔好。盘叔托着我们所有人。我刚才还说他坏话来着——不是，我说的是好话。']],
      [/规|圆规|环/, ['那个两条腿的？还没来呢。它每次都最后一个到，到了就量。']],
      [/想要|喜欢|想什么/, ['我想去盘边看看。也想贴石头近一点。还想跟你走。三样我都要，行吗？']],
      [/你是谁|名字|叫什么|你好|嗨|hi|hello/i, ['屑。一小撮。你叫我什么我都答应。']],
      [/石头|磁|山|它/, ['我没见过它动。可它一在那儿，我就站不成别的样子。你说怪不怪？——你今天气色真好。']],
    ],
    fallback: ['你说得对。慢着，刚才那个人说的也对。', '嗯嗯！——你说的是什么来着？我光顾着看你手指头了。', '这个我得凑近想想。凑近了我就立起来了，立起来就不想了。', '你再说一遍？你说话真好听。'],
    friend: [[/石头|磁|它/, ['他那块石头？我们一盘都跟着它排。他自己好像不知道。']]],
  },
  pan: {
    chips: ['你一直在这儿吗？', '盘底那道亮的是什么？', '这只盘是谁打的？'],
    hello: ['嗯。来了。慢慢说。'],
    rules: [
      [/一直|多久|在这/, ['盘在，我就在。石头是后来放上来的。然后呢？']],
      [/字|刻|写/, ['字不是我刻的。端盘的人刻的。念出来就没意思了，你自己去看。']],
      [/亮|弧|盘底|磨|擦/, ['有人端这只盘，手总放在同一个地方。端久了，那儿就亮了。你去把砂拨开看。']],
      [/谁打|锤|打的|做的/, ['一锤一锤敲出来的。我是最后一锤，敲重了，鼓了个包。就留着了。']],
      [/累|辛苦|托|撑/, ['盘就是拿来盛东西的。盛着，不叫累。']],
      [/石头|磁|山|重/, ['它不轻。压在正中间。盘没有歪过。然后呢？']],
      [/铁砂|屑|刺|乱/, ['它们闹。闹归闹，没有一粒掉出过盘沿。']],
      [/环|规|后来/, ['还有一样东西没到。铜的，圆的。到了你就知道了。']],
      [/山顶|顶/, ['我没上去过。听说上面很干净。你上去了，回来讲给我听。']],
      [/怎么走|往哪|去哪|提示|怎么办/, ['顺着中间那道缝往里走。堵住了，就用手梳一梳。不急。']],
      [/你是谁|名字|叫什么|你好/, ['盘沿上的一个包。他们叫我盘叔。']],
    ],
    fallback: ['嗯。然后呢？', '你接着说。', '这个我不评。你往下讲。', '嗯。'],
    friend: [[/亮|弧|盘底|字/, ['那是端着他的人留下的。他自己很少低头看。']]],
  },
  gui: {
    chips: ['你在量什么？', '差多少？', '你为什么现在才来？'],
    hello: ['三步。从盘沿到这儿，三步零一点。你站的地方偏了半个脚尖，不碍事。'],
    rules: [
      [/才来|晚|为什么现在|迟/, ['环没落下来，我没有东西可量。乱的时候量不了，量了也是白量。']],
      [/差多少|差|准|对不对|错/, ['那片刺林，转之前偏了五十四度。现在偏零。我不说好坏，我只报数。']],
      [/量什么|在量|量/, ['量纹路的间距。一圈和下一圈，差不到一根头发。可以。']],
      [/环|铜环|圈/, ['环的内径比石头最宽的地方大两指。有人量过才做的。不是碰巧。']],
      [/路|直|通/, ['这条路从盘沿到山顶，是直的。我走了两遍。直的。']],
      [/规矩|认死理|死板/, ['我只有两只脚，一只站住，另一只才能迈。这不叫死板，这叫走路。']],
      [/屑|铁砂|刺/, ['它们以前各站各的。现在一圈是一圈。数得清了。']],
      [/盘叔|盘/, ['盘底不平，有锤印。我量过，最深的一处一粒砂那么深。不影响。']],
      [/石头|磁|山/, ['它没变。高、宽，和之前一样。变的是它周围。']],
      [/你是谁|名字|叫什么|你好/, ['规。圆规的规。两只脚，一个轴。']],
    ],
    fallback: ['这个量不了。换一个能量出数的问题。', '我记下了。没有数，先不答。', '差多少，我量完告诉你。', '一步一步来。我一只脚还没落地。'],
    friend: [[/才来|晚|迟/, ['他的规矩到得晚。到了以后，他那一盘东西才第一次排齐。']]],
  },
};

// --- responder (placeholder)
let responder = async ({ npc, text, viewer, state }) => {
  const s = NPC_SCRIPT[npc];
  const out = (lines, action) => ({ text: pick(typeof lines === 'function' ? lines(state || {}) : lines), action });
  if (viewer === 'friend') for (const [re, lines] of s.friend) if (re.test(text)) return out(lines);
  for (const [re, lines, action] of s.rules) if (re.test(text)) return out(lines, action);
  return { text: pick(s.fallback) };
};
export function setResponder(fn) { responder = fn; }

// --- panel
const $ = id => document.getElementById(id);
let current = null, onAction = () => { }, getState = () => ({}), onClose = () => { }, onSpeak = () => { };
export const isOpen = () => !!current;
export function configure(o) { onAction = o.onAction || onAction; getState = o.getState || getState; onClose = o.onClose || onClose; onSpeak = o.onSpeak || onSpeak; }

function addLine(who, text, instant) {
  const log = $('chat-log'), el = document.createElement('p');
  el.className = who === 'me' ? 'me' : 'npc';
  log.appendChild(el);
  while (log.children.length > 8) log.removeChild(log.firstChild);
  if (who === 'me' || instant) { el.textContent = text; log.scrollTop = log.scrollHeight; return; }
  if (current) onSpeak(current, text.length * 0.026 + 0.4);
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
