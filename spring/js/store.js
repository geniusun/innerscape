// who is looking (her, with her key; or a friend), what this phone remembers, what a link carries, and every word that goes on screen
import { QUERY, SHOT, clamp } from './core.js';

const cyrb = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
const OWNER_KEY_HASH = '1ejnixluumm';
export const FRESH = QUERY.has('fresh') || !!SHOT;
const LS_KEY = 'innerscape-spring';
export const ST = Object.assign({ owner: false, done: false, ans: [0, 0, 0, 0, 0], name: '', showName: false, found: {}, deep: {}, released: false, slab: 0, touches: [], cairn: 0, hand: false, hidden: {}, got: [], trails: [], visits: 0, last: 0, rare: false, noon: false, mine: null, opened: {}, walked: 0 },
  (() => { if (FRESH) return {}; try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch (e) { return {}; } })());
export const save = () => { if (FRESH) return; try { localStorage.setItem(LS_KEY, JSON.stringify(ST)); } catch (e) { /* private mode */ } };
if (QUERY.get('k') && cyrb(QUERY.get('k')) === OWNER_KEY_HASH) { ST.owner = true; save(); }
export const OWNER = (ST.owner || QUERY.has('asowner')) && !QUERY.has('friend');
if (OWNER) document.body.classList.add('owner');
const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = s => { try { return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; } };
const hp = new URLSearchParams(location.hash.slice(1));
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
const SHARED = hp.get('s') ? dec(hp.get('s')) : null, RET = hp.get('r') ? dec(hp.get('r')) : null;
const num = (v, a, b) => clamp(Math.round(+v) || 0, a, b);
const pts = a => (Array.isArray(a) ? a : []).slice(0, 40).map(p => [clamp(+p[0] || 0, -70, 70), clamp(+p[1] || 0, -70, 70)]);

// what came back to her on a link from a friend: a few words, a thing left, the line they walked
export let arrived = null;
if (OWNER && RET && RET.id && !ST.got.some(g => g.id === RET.id)) { arrived = { id: str(RET.id, 12), n: str(RET.n, 10) || '有人', m: str(RET.m, 40), slot: str(RET.slot, 8), tr: pts(RET.tr), t: Date.now() }; ST.got.push(arrived); if (ST.got.length > 30) ST.got.shift(); save(); }

// the world's recipe: her own answers, or what her link carried (never a birthday)
const src = OWNER ? null : (SHARED || {});
export const R = OWNER
  ? { ans: ST.ans, name: ST.name, released: ST.released, hidden: ST.hidden, cairn: ST.cairn, touches: ST.touches, trails: ST.got.map(g => g.tr).filter(t => t && t.length), hand: ST.hand, cups: ST.got.length }
  : { ans: [0, 1, 2, 3, 4].map(i => num(src.a && src.a[i], 0, i === 3 ? 4 : 3)), name: str(src.n, 8), released: !!src.r, hidden: { hollow: str(src.h && src.h.hollow, 60), bottle: str(src.h && src.h.bottle, 60) }, cairn: num(src.c, 0, 12), touches: pts(src.t), trails: (Array.isArray(src.tr) ? src.tr : []).slice(0, 8).map(pts).concat(ST.mine && ST.mine.tr ? [ST.mine.tr] : []), hand: !!src.hd, cups: 0 };
for (const q of ['sound', 'place', 'path', 'line', 'hour']) if (QUERY.has(q)) R.ans[['sound', 'place', 'path', 'line', 'hour'].indexOf(q)] = +QUERY.get(q) || 0;
if (QUERY.get('name')) R.name = str(QUERY.get('name'), 8);
export const SOUNDS = ['wind', 'creek', 'rain', 'thunder'], PLACES = ['deep', 'rock', 'cliff', 'door'], PATHS = ['steps', 'dirt', 'terrace', 'trail'], HOURS = ['morning', 'rain', 'dusk', 'moon'];
const BASE = location.origin + location.pathname;
export const friendLink = () => BASE + '#s=' + enc({ a: ST.ans, n: ST.showName ? ST.name : '', r: ST.released ? 1 : 0, h: ST.hidden, c: ST.cairn, t: ST.touches.slice(-12).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]), tr: ST.got.slice(-6).map(g => (g.tr || []).filter((_, i) => i % 2 === 0)), hd: ST.hand ? 1 : 0 });
export const returnLink = (o) => BASE + '#r=' + enc(o);
export const WHO = OWNER ? '你' : (R.name || '她');
export const HER = R.name || '她';

export const Q = [
  { q: '你生在惊蛰后的第五天，正午。这天出生的人，生来带着一片刚醒的山。推开门，你最想先听见的是？', o: ['风过树林', '山里的溪', '雨打在叶子上', '很远的一声雷'] },
  { q: '你的山里有一处水，是热的。你想它在哪儿？', o: ['林子最深处，没人知道', '一块大石头底下', '崖边，泡着能看见远山', '就在家门口'] },
  { q: '有件事，没人催，你也一直在做。它更像……', o: ['一级一级往上爬', '一遍一遍打磨', '每天浇一点水', '一个人跑很远'] },
  { q: '这座山里常有这样的事。哪一件，最像是你的山上会有的？', o: ['山还没醒，那一块先绿了', '雪还没化完，路上已经有脚印了', '最冷的那几天，鸟都落在一处', '整座山只挑了一处，后来才知道底下是热的', '雾走到门口，就散了'] },
  { q: '这块地方，你最想在什么时候待着？', o: ['雾没散、太阳刚照进林子的上午', '雨刚停', '傍晚最后一点太阳', '有月亮的夜里'] },
  { q: '朋友们平时怎么叫你？', input: true },
];
export const POSTER = [
  n => `山还没醒，${n}那儿先绿了。`, n => `雪还没化完，${n}那条路上已经有脚印了。`, n => `山里最冷的那几天，鸟都落在${n}那儿。`, n => `整座山${n}只挑了这一处，后来才知道底下是热的。`, n => `雾走到${n}门口，就散了。`,
];
export const posterLine = () => POSTER[R.ans[3] || 0](OWNER && !ST.showName ? '她' : HER);
export const posterSub = () => OWNER ? `${ST.showName && ST.name ? ST.name : '她'}的山 · 惊蛰后第五天 · 正午` : `${HER}的山`;
export const OPENING = OWNER ? ['惊蛰后第五天正午出生的人，生来就有——', '一眼暖泉。'] : [`${HER}的山里，有一眼暖泉。`, ''];
export const LINES = {
  gold: '满山的石头，只有这一块底下——', blossom: '别的树还在看天气，它已经——', path: '没人修过这条路，是——', birds: '最冷的那几天，它们都——',
  cairn: '从这儿看得见——', meet: '水流到这儿已经不烫了，可是——', old: '那年雷落在这儿，第二年——', wall: '有人先来过，把地——',
  rare: '山里的暖泉不多。正好长在一块天底下的，更少。',
  noon: '每天十二点四十七分，光正好落在潭心那块石头上。',
  gold2: '水比上回清。石头上有一道亮纹，天生的——', cairn2: '你往上面又放了一块。', wall2: '旧手印旁边，多了一个新的。', blossom2: '花落的地方，结了青的小果——',
  seat: '这个位置只坐得下一个人。', gateN: `门上刻着${HER}的名字。关着。`, slabNo: '石头纹丝不动。',
  flow: OWNER ? '你把水放下山，一路都醒了。' : `${HER}把水放下山，一路都醒了。`,
  arrive: `到${HER}的山了。`, knock: '敲一下门。', empty: '这里能放下一样东西。', left: '放好了。朋友得自己进来找。',
  newWorld: '每个人的山不一样。生成入口还没开，先在这儿留个记号吧。',
};
export const CORE = ['gold', 'blossom', 'path', 'birds', 'cairn', 'meet', 'old', 'wall'];
export const foundN = () => CORE.filter(k => ST.found[k]).length;
export const TEMPLATES = [['一句只想让你知道的话', '我其实……'], ['只有我们懂的梗', '还记得那次……'], ['一个问题，猜我的答案', '猜猜我最……'], ['一首歌，一个地方', '最近在听……']];
export const clean = (v, n) => str(v, n).trim();
