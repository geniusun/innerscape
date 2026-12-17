// the words: every question starts from a guess read off the birthday; she nods or corrects it.
import { termOf, dayWords, season, SEASON, HOURS, part, isDay, key } from './almanac.js';

const TERM_LINE = ['白天和黑夜正好一样长', '天刚洗过，什么都看得很远', '雨一场接一场，地里的东西都在往上顶', '树荫刚刚合拢', '麦子灌了浆，还差一点才满', '地里最忙，没有一样东西闲着',
  '一年里白天最长', '热气刚从地面升起来', '一年里最烫的那几天', '第一阵凉风刚到', '热退了，天一下子高起来', '清早的草尖上开始挂水',
  '白天和黑夜又一次一样长', '露水凉得快要结霜', '第一场霜刚把叶子染透', '水面开始收紧', '天阴着，雪还没落下来', '山都白了，路很静',
  '一年里黑夜最长，往后每天亮一点', '冷到骨头里，河面冻实了', '一年里最冷的几天，再往后就是春天', '冰还没化，地底下已经先动了', '雪开始变成雨', '第一声雷刚把地底下的东西叫醒'];

export const SOUNDS = [['forest', '风过树林'], ['sea', '远处的浪'], ['stream', '山里的溪'], ['city', '醒着的城市'], ['plain', '开阔地上的风']];
const SOUND_OF = ['forest', 'city', 'plain', 'stream', 'sea'];               // by key
export const OUTLETS = [['say', '说出来'], ['write', '写下来'], ['move', '动起来'], ['make', '做出点什么'], ['picture', '拍下来、画下来'], ['sing', '唱出来、弹出来']];
const OUTLET_OF = [['picture', 'write'], ['sing', 'say'], ['make', 'write'], ['move', 'make'], ['say', 'picture']];   // by key, [born by day, born by night]
export const KEEPS = [['climb', '一级一级往上爬'], ['hone', '一遍一遍打磨'], ['water', '每天浇一点水'], ['run', '一个人跑很远']];
const KEEP_OF = ['water', 'climb', 'climb', 'hone', 'run'];
const DRIVE = [['春天来的人，身上有股闲不住的劲儿', '又赶上{h}，这股劲儿藏不住', '你是{h}来的，把它收着，可它总得有个出口', '总得给它找个出口'],
  ['夏天来的人，身上带着一团火', '又赶上{h}，它烧得很亮', '到了{h}它也不灭，总得有个地方放', '总得有个地方放它'],
  ['秋天来的人，身上有股要把事情做利落的劲儿', '又赶上{h}，它等不得', '你是{h}来的，它在暗处反而更清楚，总得落到一件事上', '总得落到一件事上'],
  ['冬天来的人，身上有股沉得住的劲儿', '你是{h}来的，它不声张，攒够了才出来', '你是{h}来的，它攒得更深，出来的时候很有分量', '攒得久，出来的时候很有分量']];
const KEEP_LINE = ['你是天亮时来的，习惯走在别人前面。', '你是白天最亮的时候来的，做事不藏着。', '你是太阳往下走的时候来的，做事有头有尾。', '你是夜里来的，没人看着的时候反而做得最多。', ''];
const PRAISE_KEY = [['grow', '跟你待久了，人会自己往上长。'], ['light', '你一到，场子就亮了。'], ['hold', '事情交到你手上，就不用再问了。'], ['call', '你拍了板的事，没人再改。'], ['see', '什么事你看一眼就明白了。']];
const PRAISE_SEASON = [['first', '你总是第一个动手的那个。'], ['now', '你想做的事，当天就开始了。'], ['pick', '你挑中的东西，后来大家都说好。'], ['steady', '越乱的时候，你越稳。']];
const PRAISE_PART = [['early', '你总比别人早一步看见。'], ['centre', '你站在哪儿，哪儿就是中间。'], ['finish', '你把事情收得很漂亮。'], ['alone', '没人看着的时候，你做得最好。'], ['word', '你说到的，都做到了。']];
export const SKIES = [['amber', '秋天傍晚的晴天'], ['afterrain', '雨后刚放晴的早晨'], ['mist', '起雾的清晨'], ['noon', '盛夏正午的大太阳'], ['snow', '落过雪的晴夜'], ['dusk', '晒了一整天的黄昏']];
const SKY_OF = [['afterrain', 'mist'], ['noon', 'dusk'], ['dusk', 'amber'], ['amber', 'snow'], ['mist', 'snow']];     // by key, [day, night]
const pick = (list, id) => list.find(o => o[0] === id);
const rest = (list, id) => list.filter(o => o[0] !== id);

export function read(b) {                                                     // b = { y, m, d, h (0..11 or null), place (string or null) }
  const t = termOf(b.y, b.m, b.d), s = season(t.k), p = part(b.h), day = isDay(b.h) || b.h == null, dn = day ? 0 : 1, k = key(b.y, b.m, b.d);
  const dw = dayWords(t), hw = b.h == null ? '' : HOURS[b.h][0], when = hw ? dw + '，' + hw : dw, whenOf = hw ? dw + '的' + hw : dw;
  const born = `你来的时候是${when}。${TERM_LINE[t.k]}${hw ? '，' + HOURS[b.h][2] : ''}。`;
  const g1 = pick(SOUNDS, SOUND_OF[k]), g2 = pick(OUTLETS, OUTLET_OF[k][dn]), g3 = pick(KEEPS, p === 3 && k === 1 ? 'run' : KEEP_OF[k]), g5 = pick(SKIES, SKY_OF[k][dn]);
  const g4 = PRAISE_KEY[k], alt4 = [PRAISE_SEASON[s], PRAISE_PART[p], PRAISE_KEY[(k + 1) % 5]];
  return {
    term: t, season: s, part: p, day, k, dayWords: dw, hourWords: hw, when, whenOf,
    moment: [dw, hw, b.place || ''].filter(Boolean),
    qs: [
      { id: 'sound', say: `${born}这样来的人，推开门，最先听见的多半是${g1[1]}。`, yes: '是这个声音', no: '不太像', ask: '那推开门，你最想先听见的是——', guess: g1, alts: rest(SOUNDS, g1[0]) },
      { id: 'outlet', say: `${DRIVE[s][0]}；${DRIVE[s][b.h == null ? 3 : day ? 1 : 2].replace('{h}', hw)}。它最常走的那条路，多半是${g2[1]}。`, yes: '是', no: '不太像', ask: '那它最想从哪儿出去——', guess: g2, alts: rest(OUTLETS, g2[0]) },
      { id: 'keep', say: `有件事，没人催，你也一直在做。${KEEP_LINE[p]}它多半像——${g3[1]}。`, yes: '像', no: '不太像', ask: '那它更像——', guess: g3, alts: rest(KEEPS, g3[0]) },
      { id: 'praise', say: `${t.name}前后来的人，朋友提起来常说：`, quote: g4[1], yes: '是我', no: '还有更准的', ask: '那朋友说的，更可能是——', guess: g4, alts: alt4, quoted: true },
      { id: 'sky', say: `如果把你换成一种天色，多半是${g5[1]}。${t.name}前后来的人里，这样的不多。`, yes: '是', no: '更像别的', ask: '那你更像——', guess: g5, alts: rest(SKIES, g5[0]) },
      { id: 'nick', say: '最后一件。朋友们平时怎么叫你？', name: true },
    ],
    ending: nick => [...(nick ? [nick + '，'] : []), '这个地方不是刚有的。', whenOf + '，', '它跟你一起来的。'],
    making: '正在把它带到你面前',
  };
}
export { SEASON };
