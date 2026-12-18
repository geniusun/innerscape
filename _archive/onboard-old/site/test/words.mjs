// every birthday 1930-2026 x every hour: nothing throws, no forbidden word, no term of art; how many different openings there are. node onboard/test/words.mjs > onboard/shots/words-test.txt
import { read } from '../script.js'; import { daysIn } from '../almanac.js';
const BAD = ['等待', '回响', '微光', '灯火', '守候', '彼岸', '温柔', '治愈', '八字', '五行', '天干', '地支', '日主', '命盘', '命理', '星座', '属相', '生肖', '子时', '午时', 'undefined', 'null', 'NaN'];
let n = 0, bad = 0; const q1 = new Set(), q2 = new Set(), q3 = new Set(), q4 = new Set(), q5 = new Set(), whole = new Set(), days = new Set();
for (let y = 1930; y <= 2026; y++) for (let m = 1; m <= 12; m++) for (let d = 1; d <= daysIn(y, m); d++) for (const h of [null, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
  const r = read({ y, m, d, h, place: null }), txt = r.qs.map(q => [q.say, q.quote, q.ask, q.yes, q.no, ...(q.alts || []).map(a => a[1])].join(' ')).join(' ') + r.ending('小满').join(' ') + r.ending(null).join(' ') + r.moment.join(' ') + r.making;
  n++; const hit = BAD.filter(w => txt.includes(w)); if (hit.length) { bad++; if (bad < 5) console.log('BAD', y, m, d, h, hit.join(' ')); }
  if (r.qs.some(q => q.guess && q.alts.some(a => a[0] === q.guess[0]))) { bad++; console.log('guess repeated among the other sayings', y, m, d, h); }
  q1.add(r.qs[0].say); q2.add(r.qs[1].say); q3.add(r.qs[2].say); q4.add(r.qs[3].say + r.qs[3].quote + r.qs[3].alts.map(a => a[1]).join()); q5.add(r.qs[4].say); whole.add(r.qs.map(q => q.say + (q.quote || '')).join('|')); days.add(r.dayWords);
}
console.log(`${n} birth moments read, ${bad} with a problem`);
console.log(`different wordings: day ${days.size}; question 1 ${q1.size}; 2 ${q2.size}; 3 ${q3.size}; 4 (with its other sayings) ${q4.size}; 5 ${q5.size}; whole set of six ${whole.size}`);
process.exit(bad ? 1 : 0);
