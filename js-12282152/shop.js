// 钱包、买车、抽卡、改装的数据与规则。不碰画面，浏览器和 node 都能跑
import { clamp } from './util.js';
import { CARS, starMul } from './kart.js';
export { starMul };

export const RAR = [
  { n: '普通', c: '#9aa3a8', p: 50 }, { n: '精良', c: '#3fae5a', p: 28 }, { n: '稀有', c: '#2f8bff', p: 14 }, { n: '史诗', c: '#a24dff', p: 6 }, { n: '传说', c: '#ff9a1a', p: 2 },
];
export const DRAW = { one: 1000, ten: 9000, rare: 10, leg: 40, back: [200, 400, 800, 2000, 6000] }; // 单抽、十连、保底、重复返现
const pct = v => '+' + Math.round(v * 1000) / 10 + '%';
// 五个部位，每个部位五种稀有度各一件；稀有以上带特效
export const SLOTS = [
  { id: 'engine', n: '引擎', st: '极速', v: [0.005, 0.01, 0.015, 0.02, 0.025], it: ['铸铁四缸', '双凸轮直六', '高转竞技机', '狂怒 V8', '星核反应堆'], fx: [0, 0, ['rev', '满速跑 3 秒后再快一点'], ['rage', '落后越多，车越快'], ['lap', '每跑完一圈，白送一次氮气']] },
  { id: 'turbo', n: '涡轮', st: '加速', v: [0.03, 0.06, 0.09, 0.12, 0.15], it: ['原厂小涡轮', '双涡管', '弹射涡轮', '复仇涡轮', '雷暴涡轮'], fx: [0, 0, ['launch', '起步喷射更久'], ['revenge', '被打中后，恢复时立刻反冲'], ['storm', '喷氮气时放电，贴近的车会瘫痪']] },
  { id: 'tire', n: '轮胎', st: '操控', v: [0.01, 0.02, 0.03, 0.04, 0.05], it: ['旧货市场胎', '运动街胎', '热熔宽胎', '壁虎胎', '踏火轮'], fx: [0, 0, ['mini', '出弯小喷多喷三成'], ['grip', '踩油、踩钉刺都不打滑'], ['trail', '漂移留下火痕，后车压到就打滑']] },
  { id: 'nos', n: '氮气瓶', st: '攒气', v: [0.04, 0.08, 0.12, 0.16, 0.2], it: ['小钢瓶', '加压瓶', '双喷阀', '深海大瓶', '反物质罐'], fx: [0, 0, ['saver', '每用三罐，第四罐免费'], ['long', '每罐氮气多喷三成'], ['anti', '喷氮气时撞飞前车和路上的货车']] },
  { id: 'bump', n: '防撞杠', st: '吨位', v: [0.08, 0.16, 0.25, 0.35, 0.5], it: ['铁皮杠', '加厚钢杠', '弹簧杠', '狼牙杠', '力场发生器'], fx: [0, 0, ['wall', '蹭护栏几乎不掉速'], ['spike', '被你撞到的车会减速'], ['field', '每 25 秒自动生成一层护盾']] },
];
// 皮肤：一整套外观（漆面图案、轮毂色、底盘灯、氮气火焰、尾迹），任何车都能穿
// pat 图案编号；c1 底色（null 用自己选的颜色）；c2/c3 图案色；fin 0 亮面 1 哑光 2 珠光 3 镀铬；glow 底盘灯；fl 火焰；tr 尾迹
export const SKINS = [
  { n: '双条纹', r: 0, pat: 1, c1: null, c2: 0xf4f4f0 }, { n: '撞色腰线', r: 0, pat: 2, c1: null, c2: 0xffb81a }, { n: '方格旗', r: 0, pat: 3, c1: null, c2: 0xf4f4f0, c3: 0x17181d }, { n: '波点', r: 0, pat: 4, c1: 0xf2b8c6, c2: 0xffffff },
  { n: '沙漠迷彩', r: 1, pat: 5, c1: 0xcbb083, c2: 0x7a6a44, c3: 0x4a4a34, fin: 1 }, { n: '斑马', r: 1, pat: 6, c1: 0xf4f2ea, c2: 0x17181d }, { n: '猎豹', r: 1, pat: 7, c1: 0xe8a83c, c2: 0x2a1a10, c3: 0xb8702a }, { n: '大西瓜', r: 1, pat: 8, c1: 0x5fb84a, c2: 0x1f5a2c, rim: 0xe2404a, glow: 0xff5a6a },
  { n: '烈焰', r: 2, pat: 9, c1: 0x17181d, c2: 0xff5a1f, c3: 0xffd23a, rim: 0xff7a1a, glow: 0xff5a1f, tr: 'fire' }, { n: '青海波', r: 2, pat: 10, c1: 0x1f4f8f, c2: 0xf2efe2, rim: 0xe8c860, glow: 0x3fa8ff }, { n: '樱吹雪', r: 2, pat: 11, c1: 0xfbe4ea, c2: 0xe8447e, c3: 0xffe6a0, fin: 2, rim: 0xffffff, glow: 0xff9ac0, fl: [0xff7aa8, 0xffe0ea], tr: 'petal' }, { n: '冰裂', r: 2, pat: 12, c1: 0x8fd4f4, c2: 0xffffff, c3: 0x2f7fc8, fin: 2, rim: 0xe8f8ff, glow: 0x9fe8ff, fl: [0x3fc8ff, 0xffffff], tr: 'ice' },
  { n: '霓虹电路', r: 3, pat: 13, c1: 0x10121c, c2: 0x21e6ff, c3: 0xff2bd0, rim: 0x21e6ff, glow: 0xff2bd0, fl: [0xff2bd0, 0x9ff6ff], tr: 'neon' }, { n: '漫画分镜', r: 3, pat: 14, c1: 0xf6f2e6, c2: 0x17110f, c3: 0xe2323f, fin: 1, rim: 0xe2323f, glow: 0xffffff, tr: 'star' }, { n: '黄金土豪', r: 3, pat: 15, c1: 0xe0a83a, c2: 0xfff0b0, fin: 3, rim: 0xffd76a, glow: 0xffc83a, fl: [0xffb020, 0xfff6c0], tr: 'cash' },
  { n: '岩浆之心', r: 4, pat: 16, c1: 0x1d1416, c2: 0xff6a12, c3: 0xffe060, rim: 0xff5a10, glow: 0xff4a10, fl: [0xff3a10, 0xffe060], tr: 'fire' }, { n: '银河', r: 4, pat: 17, c1: 0x0c0a26, c2: 0x8a4dff, c3: 0x35d0ff, rim: 0xb9a4ff, glow: 0x7a4dff, fl: [0x8a4dff, 0xd8f0ff], tr: 'star' }, { n: '极光变色龙', r: 4, pat: 18, c1: 0x2fd0a0, c2: 0x7a3dff, c3: 0xff5ab0, fin: 2, rim: 0xe8fff6, glow: 0x3fffc0, fl: [0x3fffc0, 0xffc0f0], tr: 'neon' },
];
export const ORNS = [{ n: '小黄鸭', r: 0 }, { n: '交通锥', r: 0 }, { n: '冲浪板', r: 1 }, { n: '企鹅', r: 1 }, { n: '螃蟹', r: 2 }, { n: '鲨鱼鳍', r: 2 }, { n: '皇冠', r: 3 }, { n: '火箭筒', r: 3 }, { n: '飞碟', r: 4 }];

// ——— 装配：lo = [引擎, 涡轮, 轮胎, 氮气瓶, 防撞杠, 皮肤, 挂件, 车牌]；配件编码 稀有度*3+星级（1–15，0 没装）；皮肤和挂件 0 没有，其余为编号+1
export const NOLO = [0, 0, 0, 0, 0, 0, 0, ''];
export function cleanLo(l) { l = Array.isArray(l) ? l : NOLO; const o = []; for (let i = 0; i < 5; i++) o.push(clamp(l[i] | 0, 0, 15)); o.push(clamp(l[5] | 0, 0, SKINS.length), clamp(l[6] | 0, 0, ORNS.length), cleanPlate(l[7])); return o; }
export const cleanPlate = s => String(s || '').replace(/[<>&"'\s]/g, '').slice(0, 6);
export const partOf = c => (c ? { r: Math.floor((c - 1) / 3), s: ((c - 1) % 3) + 1 } : null);
export const partVal = (slot, r, s) => SLOTS[slot].v[r] * starMul(s);
export const partTxt = (slot, r, s) => SLOTS[slot].st + ' ' + pct(partVal(slot, r, s));
export function build(car, lo) { // 一台车装完配件后的实际参数
  const B = CARS[clamp(car | 0, 0, CARS.length - 1)], C = { ...B, fx: {} }; lo = cleanLo(lo); const v = [0, 0, 0, 0, 0];
  for (let i = 0; i < 5; i++) { const p = partOf(lo[i]); if (!p) continue; v[i] = partVal(i, p.r, p.s); const f = SLOTS[i].fx[p.r]; if (f) C.fx[f[0]] = p.s; }
  C.top *= 1 + v[0]; C.acc *= 1 + v[1]; C.turn *= 1 + v[2]; C.charge *= 1 + v[3]; C.mass += v[4]; return C;
}

// ——— 存档 ———
export function newSave(id) { return { id, cash: 3000, cars: [0, 1, 2, 3], parts: {}, sk: [], or: [], eq: {}, plate: '', pity: [0, 0, 0, 0], n: 0, car: 0, col: 0, nick: '', ts: 0 }; }
export function cleanSave(s, id) {
  const o = newSave(id); if (!s || typeof s !== 'object') return o; const ints = (l, n) => [...new Set((Array.isArray(l) ? l : []).map(x => x | 0).filter(x => x >= 0 && x < n))];
  o.cash = clamp(Math.round(+s.cash || 0), 0, 1e8); o.cars = ints([0, 1, 2, 3, ...(s.cars || [])], CARS.length); o.sk = ints(s.sk, SKINS.length); o.or = ints(s.or, ORNS.length); o.n = s.n | 0; o.ts = +s.ts || 0; o.plate = cleanPlate(s.plate); o.nick = String(s.nick || '').slice(0, 8); o.col = clamp(s.col | 0, 0, 5); o.car = o.cars.includes(s.car | 0) ? s.car | 0 : 0; o.pity = [0, 1, 2, 3].map(i => clamp((s.pity || [])[i] | 0, 0, 99));
  for (const k in s.parts || {}) if (/^[0-4][0-4]$/.test(k)) o.parts[k] = clamp(s.parts[k] | 0, 1, 3);
  for (const c in s.eq || {}) if (CARS[c]) { const e = s.eq[c] || {}, p = []; for (let i = 0; i < 5; i++) { const r = (e.p || [])[i]; p.push(r != null && o.parts['' + i + r] ? r | 0 : -1); } o.eq[c] = { p, sk: o.sk.includes(e.sk) ? e.sk : -1, or: o.or.includes(e.or) ? e.or : -1 }; } return o;
}
export const eqOf = (s, car) => s.eq[car] || (s.eq[car] = { p: [-1, -1, -1, -1, -1], sk: -1, or: -1 });
export function loOf(s, car) { const e = eqOf(s, car); return [...e.p.map((r, i) => (r < 0 ? 0 : r * 3 + (s.parts['' + i + r] || 1))), e.sk + 1, e.or + 1, s.plate || '']; }
export function fitBest(s, car) { const e = eqOf(s, car); for (let i = 0; i < 5; i++) for (let r = 4; r >= 0; r--) if (s.parts['' + i + r]) { e.p[i] = r; break; } }

// ——— 抽卡：box 0 配件箱，1 皮肤箱。十抽内必出稀有以上，四十抽内必出传说 ———
export function draw(s, box, rnd = Math.random) {
  const pi = box * 2; s.pity[pi]++; s.pity[pi + 1]++; let r = 0, q = rnd() * 100; while (r < 4 && (q -= RAR[r].p) >= 0) r++; if (s.pity[pi + 1] >= DRAW.leg) r = 4; else if (s.pity[pi] >= DRAW.rare && r < 2) { q = rnd() * 22; r = q < 14 ? 2 : q < 20 ? 3 : 4; }
  if (r >= 2) s.pity[pi] = 0; if (r === 4) s.pity[pi + 1] = 0; s.n++;
  if (box === 0) { const i = Math.floor(rnd() * 5), k = '' + i + r, had = s.parts[k] || 0, o = { k: 'part', i, r, n: SLOTS[i].it[r] }; if (!had) { s.parts[k] = 1; o.new = 1; o.s = 1; } else if (had < 3) { s.parts[k] = o.s = had + 1; o.up = 1; } else { o.s = 3; o.back = DRAW.back[r]; s.cash += o.back; } return o; }
  const l = [...SKINS.map((x, i) => ['skin', i, x]), ...ORNS.map((x, i) => ['orn', i, x])].filter(x => x[2].r === r), [k, i, x] = l[Math.floor(rnd() * l.length)], own = k === 'skin' ? s.sk : s.or, o = { k, i, r, n: x.n }; if (own.includes(i)) { o.back = DRAW.back[r]; s.cash += o.back; } else { own.push(i); o.new = 1; } return o;
}

// ——— 收入 ———
export const PAY = [2500, 2000, 1500, 1000], DUPAY = 1000, DUCUT = 0.15;
export const payRace = (rank, laps) => Math.round(PAY[clamp(rank - 1, 0, 3)] * clamp(laps / 3, 0.34, 2) / 50) * 50;
export const payDuel = loot => DUPAY + Math.round((loot || 0) * DUCUT / 10) * 10;
