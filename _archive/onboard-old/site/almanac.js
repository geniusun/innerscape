// the day read from the sky: solar terms by the sun's apparent longitude (no table), time of day in plain words.
// nothing here is shown as a term of art; `k` (0..4) is only a private key for picking sentences.
const R = Math.PI / 180;
export const TERMS = ['春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰'];
export const jdn = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; };
function sunLon(jd) {
  const T = (jd - 2451545) / 36525, L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T, M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * R;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  return L0 + C - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * T) * R);
}
// the day (Beijing date, as a day number) on which the sun reaches k*15 degrees in the year that starts at the March equinox of `y`
function termDay(y, k) {
  let jd = 2451623.81 + 365.242374 * (y - 2000) + k * 15.2184;
  for (let i = 0; i < 6; i++) { let d = (sunLon(jd) - k * 15) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; jd -= d / 0.98565; }
  return Math.floor(jd + 0.5 + 8 / 24);
}
export function termOf(y, m, d) {
  const day = jdn(y, m, d); let prev = null, next = null;
  for (let yy = y - 1; yy <= y + 1; yy++) for (let k = 0; k < 24; k++) { const t = termDay(yy, k); if (t <= day && (!prev || t > prev.day)) prev = { k, day: t }; if (t > day && (!next || t < next.day)) next = { k, day: t }; }
  return { k: prev.k, name: TERMS[prev.k], since: day - prev.day, nextName: TERMS[next.k], until: next.day - day };
}
const CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七'];
export function dayWords(t) {
  if (t.since === 0) return t.name + '当天';
  if (t.until === 1) return t.nextName + '前一天';
  return t.name + '后第' + CN[t.since + 1] + '天';
}
export const season = k => k >= 21 || k <= 2 ? 0 : k <= 8 ? 1 : k <= 14 ? 2 : 3;      // 0 spring 1 summer 2 autumn 3 winter
export const SEASON = ['春天', '夏天', '秋天', '冬天'];
// twelve two-hour stretches of the day, slot 0 = 23:00-01:00
export const HOURS = [
  ['半夜', '23 – 1 点', '一天和下一天正在交接'], ['凌晨', '1 – 3 点', '所有人都睡着'], ['天亮前', '3 – 5 点', '天最黑、也最接近亮'],
  ['清晨', '5 – 7 点', '太阳刚出来'], ['早上', '7 – 9 点', '雾刚散'], ['上午', '9 – 11 点', '光一点一点硬起来'],
  ['正午', '11 – 13 点', '影子最短'], ['午后', '13 – 15 点', '太阳刚开始偏'], ['下午', '15 – 17 点', '光快要变成金色'],
  ['傍晚', '17 – 19 点', '太阳正在落山'], ['入夜', '19 – 21 点', '天刚黑下来'], ['深夜', '21 – 23 点', '四下都静了'],
];
export const part = h => h == null ? 4 : h >= 2 && h <= 4 ? 0 : h >= 5 && h <= 7 ? 1 : h >= 8 && h <= 10 ? 2 : 3;   // 0 dawn 1 midday 2 dusk 3 night 4 unknown
export const isDay = h => h != null && h >= 3 && h <= 9;
export const key = (y, m, d) => Math.floor(((jdn(y, m, d) + 9) % 10) / 2);
export const daysIn = (y, m) => new Date(y, m, 0).getDate();
export const PLACES = ['北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江', '上海', '江苏', '浙江', '安徽', '福建', '江西', '山东', '河南', '湖北', '湖南', '广东', '广西', '海南', '重庆', '四川', '贵州', '云南', '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆', '香港', '澳门', '台湾', '海外'];
