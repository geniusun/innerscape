// Words, questions, persistence, links. Nothing here names how the room was derived.
export const OWNER_HASH = '543694ccf1c12c7a26fff2311a32c401b74a6948eb065ffa2c5fe37606ac06b8';
export const HER = { i: 'h', a: 1, b: 3, c: [], n: '', d: 0, e: 2 };           // what the room guesses before she says anything
export const HER_DAY = 2195;                                           // month*100+day, lightly folded; never in a link

export const Q = {
  a: { q: '如果能随便选，最想待在哪样的地方？', opts: ['海边', '山里', '城市的高处', '一屋子书和画'] },
  b: { q: '走到哪都想带着的一样东西？', opts: ['耳机', '一本书', '相机', '本子和笔', '一只杯子'], other: '别的…' },
  c: { q: '最近最得意的一件事？', opts: ['做成了一件难事', '说服了一屋子人', '一个人去了很远的地方', '学会了一样新东西', '把一件小事做得很漂亮'], other: '自己写…' },
  n: { q: '签个名，刻在墙上。', ph: '名字', ph2: '从哪儿来（可不填，只有自己看得到）' },
  d: { q: '朋友最常夸你——', guess: '猜是这个：', opts: ['反应快', '说话准', '做决定利落', '审美好', '靠得住', '好笑'] },
  e: { q: '最像你的天气和时辰——', guess: '猜是这个：', opts: ['清晨六点，薄雾，灰蓝', '正午，大晴天，白', '秋天下午四点，晴，金', '傍晚，下着雨，砖红', '深夜，月亮很亮，墨绿'] },
};
export const CAPTION = ['题刚念完，答案已经有了。', '话不多。每一句都落在点上。', '别人还在比较，这边已经定了。', '随手一摆，就是别人学不来的样子。', '事情交到这双手里，不用再问第二遍。', '一句话，一屋子人笑到拍桌子。'];
export const PRAISE = ['反应快', '说话准', '利落', '好眼光', '靠得住', '好笑'];
export const HOURS = [6, 12, 16, 18.5, 23];
export const HOURNAME = ['清晨六点', '正午', '下午四点', '傍晚', '深夜'];

// discoveries: [layer1, layer2 (2nd day), layer3 (4th day, owner only)]. {你} -> 你 / 她
export const SPOTS = {
  seat: ['椅背比别的高出一截，上面有{你}的名字。', '坐在这儿，一屋子人说话都得朝着{你}。铜盘正好在{你}脑后。', '这把椅子别人坐不上去。只认你。'],
  thing: ['{你}走到哪带到哪的那一样，就放在灯底下。', '桌上别的都可以挪。这一样，{你}自己会来拿。', '点它，换个地方放。放哪儿，下次来还在哪儿。'],
  wins: ['墙上刻着{你}最近得意的一件事。刻痕还新。', '刻下去的就不擦了，一句一句往上排。', '这面墙够高，够你刻很多年。'],
  praise: ['光穿过窗，在地上打出几个字——朋友嘴里的{你}。', '太阳挪一寸，字跟着挪一寸。挪到哪儿都是这几个字。', '这几个字不是你自己说的，是他们说的。'],
  line: ['地上嵌着一条铜线，二十四格。今天亮的是「{term}」那一格。', '一年走完一遍，再回到同一格。', '走到你出生的那一格，七道窗会自己全开。'],
  tree: ['屋里种着一棵树。{你}来一天，它长一截。', '{你}不来，它就停着。不掉叶子，也不催。', '它记的是你来过几天，不是过了几天。'],
  table: ['十二把椅子。来过的人，会在桌上留一只自己的杯子。', '杯子不收。谁坐过哪儿，桌子记得。', '人越多，这张桌子越像你的。'],
  book: ['书架高处有一本抽出来一半，铜书脊，上面是{你}的名字。', '翻开，写到一半。后面的纸还很厚。', '最后一行停在你上次来的那天。'],
  door: ['回头看。门楣上刻着这间屋子头一回开门的日子。', '门槛那块石头，正中间被踩得最亮。', '石头是从老家带来的。这件事只有你知道。'],
  disc: ['一面比人高出两倍的铜盘。敲了一下，声音很闷——窗都关着。', '', ''],
};
export const SPOT_IDS = ['seat', 'thing', 'wins', 'praise', 'line', 'tree', 'table', 'book', 'door'];

const TERMS = [[1, 5, '小寒'], [1, 20, '大寒'], [2, 4, '立春'], [2, 19, '雨水'], [3, 5, '惊蛰'], [3, 20, '春分'], [4, 4, '清明'], [4, 20, '谷雨'], [5, 5, '立夏'], [5, 21, '小满'], [6, 5, '芒种'], [6, 21, '夏至'], [7, 7, '小暑'], [7, 22, '大暑'], [8, 7, '立秋'], [8, 23, '处暑'], [9, 7, '白露'], [9, 23, '秋分'], [10, 8, '寒露'], [10, 23, '霜降'], [11, 7, '立冬'], [11, 22, '小雪'], [12, 7, '大雪'], [12, 21, '冬至']];
export function calendar(d = new Date()) {
  const md = (d.getMonth() + 1) * 100 + d.getDate(); let idx = 23; for (let i = 0; i < 24; i++) if (md >= TERMS[i][0] * 100 + TERMS[i][1]) idx = i;
  const m = d.getMonth() + 1, season = m >= 3 && m <= 5 ? 0 : m >= 6 && m <= 8 ? 1 : m >= 9 && m <= 11 ? 2 : 3;
  return { md, term: TERMS[idx][2], termIdx: idx, termDay: md === TERMS[idx][0] * 100 + TERMS[idx][1], season, hour: d.getHours() + d.getMinutes() / 60, day: d.getFullYear() * 10000 + md, str: `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}` };
}

export const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const dec = s => { try { return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; } };
export async function sha(s) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return ''; } }
const KEY = id => 'innerscape.room.' + id;
export function load(id) { try { return JSON.parse(localStorage.getItem(KEY(id)) || 'null'); } catch (e) { return null; } }
export function save(st) { try { localStorage.setItem(KEY(st.i), JSON.stringify(st)); } catch (e) { } }
export const clean = (s, n) => String(s || '').replace(/[<>\n\r]/g, '').trim().slice(0, n);
// what a friend's link carries: answers and marks only. No birthday, no hometown, no key.
export function payload(st) { return { i: st.i, a: st.a, b: st.b, bl: st.bl, c: (st.c || []).slice(-7), n: st.n, d: st.d, e: st.e, f: (st.f || []).map(x => ({ n: x.n })), g: st.g || 1, l: st.l, t: st.t, o: st.note, fd: st.fd }; }
export function baseUrl() { return location.origin + location.pathname; }
