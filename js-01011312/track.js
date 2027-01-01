// 赛道数据与几何查询。约定：朝向角 a 的前方 = (sin a, cos a)，右方 = (-cos a, sin a)，横向偏移 d 向右为正。
import { clamp, lerp, smooth, wrapA, mod, rng } from './util.js';
import { MORE, loop } from './maps2.js';

const STEP = 2;

// 控制点 [x, z, y, 半宽]
export const TRACKS = [
  {
    id: 'canyon', name: '断脊峡谷', 
    sub: '飞跃裂谷 · 悬崖小道', diff: 1,
    gap: { at: [250, -180], len: 24 }, tunnel: { from: [146, 130], to: [180, 219] },
    forks: [{ from: [250, 196], to: [252, 44], side: 1, w: 3.8, path: [[250, 184], [256, 160], [256, 122], [256, 84], [250, 60]], open: 1, gap: { t: 0.5, len: 12, h: 1.8 }, pads: [0.3], ai: 0.45 }],
    cuts: [{ from: [112, 112], to: [146, 112] }, { from: [104, -216], to: [104, -196] }], open: [{ from: [244, 40], to: [216, 2], side: 1 }],
    posts: [{ p: [0, 30], d: 0, k: 'rock', r: 1.7 }, { p: [330, -120], d: 2.4, k: 'rock', r: 1.5 }, { p: [330, -90], d: -2.6, k: 'rock', r: 1.5 }],
    ramps: [], pads: 5, laps: 3, grip: 1, icy: [],
    pts: loop([
      [0, -70, 0, 8.4], [0, 40, 0, 8], [0, 112, 1.6, 6.8, 19], [48, 112, 3, 6.6, 17], [48, 172, 5.4, 6.6, 17], [112, 172, 8, 6.6, 17], [112, 92, 10, 6.4, 16], [146, 92, 11, 6.4, 16], [146, 214, 16, 6.8, 22], [222, 226, 18, 6.8, 22], [250, 168, 16, 6.6, 20], [212, 118, 13.4, 6.4, 18], [250, 66, 11, 6.4, 18], [212, 14, 8.6, 6.6, 20],
      [250, -50, 6.6, 6.8, 22], [326, -60, 6, 7, 26], [330, -176, 4, 7.4, 30], [262, -180, 3.4, 7.6], [170, -180, 2.6, 7, 18], [170, -236, 1.4, 6.6, 17], [104, -236, 0.8, 6.6, 17], [104, -180, 0.4, 6.6, 17], [50, -180, 0, 6.8, 18], [50, -240, 0, 6.8, 18], [0, -240, 0, 7.4, 22]
    ]),
    props: 'canyon',
    pal: {
      skyTop: 0x2f8f9e, skyMid: 0xf2c879, skyLow: 0xf79a4b, cloud: 0xfff0cf, cloudShade: 0xd9824f, fog: 0xf2b476, fogR: [120, 620],
      lit: 0xfff3d2, shade: 0x8f6076, road: 0xa08c82, sand: 0xe8a758, rock: 0xd4743c, rock2: 0xb5532f, wall: 0xc9a27c, accent: 0xff5a1f,
      sun: [-0.5, 0.66, -0.46],
    },
  },
  {
    id: 'scrapcity', name: '霓虹废车场', 
    sub: '货柜迷宫 · 断桥飞车', diff: 3,
    bridge: { from: [40, 84], to: [-10, -118] }, gaps: [{ at: [40, 34], len: 18, h: 2.4 }], open: [{ from: [40, 74], to: [40, -40], side: 0 }],
    forks: [{ from: [192, 0], to: [192, 88], side: 1, w: 3.6, c: [[0, 0], [0.3, 19], [0.7, 19], [1, 0]], pads: [0.35, 0.6], ai: 0.45 }],
    cuts: [{ from: [158, -10], to: [192, -10] }, { from: [-10, -108], to: [-34, -132] }],
    posts: [{ p: [192, 26], d: -2.4, k: 'crate', r: 1.6 }, { p: [192, 48], d: 2.4, k: 'crate', r: 1.6 }, { p: [192, 70], d: -2.4, k: 'crate', r: 1.6 }, { p: [-172, -80], d: 2.6, k: 'car', r: 1.6 }, { p: [-172, -46], d: -2.6, k: 'car', r: 1.6 }],
    ramps: [], pads: 5, laps: 3, grip: 1, icy: [],
    pts: loop([
      [-70, 0, 0, 8], [30, 0, 0, 7.6], [104, 0, 0, 6.6, 18], [104, 54, 0, 6.4, 16], [158, 54, 0, 6.2, 16], [158, -34, 0, 6.2, 15], [192, -34, 0, 6.2, 15], [192, 112, 1, 6.6, 17], [138, 112, 2, 6.4, 16], [138, 170, 3.4, 6.4, 16], [84, 170, 5, 6.4, 15], [84, 118, 6.6, 6.2, 15], [40, 118, 8, 6.2, 16], [40, 20, 11.4, 6.4],
      [40, -72, 11, 6.4, 17], [-10, -72, 9.6, 6.2, 15], [-10, -132, 7.4, 6.2, 16], [-72, -132, 5, 6.2, 15], [-72, -78, 3, 6.2, 15], [-124, -78, 1.4, 6.2, 15], [-124, -132, 0.4, 6.2, 15], [-172, -132, 0, 6.4, 17], [-172, 0, 0, 7.2, 21]
    ]),
    props: 'city', night: true,
    pal: {
      skyTop: 0x160f38, skyMid: 0x5a2a78, skyLow: 0xe0527c, cloud: 0x8c4a9c, cloudShade: 0x2f1a55, fog: 0x4c2a70, fogR: [90, 480],
      lit: 0xf4e2ff, shade: 0x5d4d9c, road: 0x5e5f8c, sand: 0xb06f86, rock: 0x7a4c86, rock2: 0x4d3870, wall: 0x9a7fa6, accent: 0x19e0c8,
      sun: [-0.52, 0.62, -0.42],
    },
  },
  {
    id: 'frost', name: '冻原油田', 
    sub: '冰湖甩尾 · 浮冰断桥', diff: 2,
    gaps: [{ at: [-300, -128], len: 18, h: 2.2 }], open: [{ from: [-298, -100], to: [-300, -160], side: 0 }],
    forks: [{ side: -1, w: 3.8, path: [[-284, 162], [-292, 130], [-294, 96], [-292, 62], [-283, 28]], gap: { t: 0.5, len: 12, h: 1.8 }, pads: [0.25], ai: 0.4 }],
    cuts: [{ from: [-214, -156], to: [-160, -156] }],
    posts: [{ p: [0, 26], d: 0, k: 'ice', r: 1.7 }, { p: [-176, 150], d: 2.6, k: 'ice', r: 1.5 }, { p: [-176, 176], d: -2.6, k: 'ice', r: 1.5 }],
    ramps: [{ at: [-120, -204], h: 1.8 }], pads: 5, laps: 3, grip: 0.92, icy: [{ from: [-176, 226], to: [-228, 92] }, { from: [-250, 0], to: [-296, -90] }, { from: [-86, -180], to: [-34, -160] }],
    pts: loop([
      [0, -70, 0, 8.4], [0, 30, 0, 8], [0, 104, 1, 7, 24], [-56, 104, 2, 6.8, 20], [-56, 176, 4, 6.8, 21], [-132, 176, 7, 6.8, 19], [-132, 112, 9, 6.6, 18], [-176, 112, 10.4, 6.6, 18], [-176, 226, 14, 7.2, 30], [-268, 226, 15, 7.2, 30], [-290, 150, 13, 7, 26], [-228, 92, 10, 6.8, 22], [-290, 36, 7.4, 6.8, 22], [-228, -20, 5.4, 6.8, 22],
      [-296, -76, 4, 7, 24], [-300, -190, 2.4, 7.2, 30], [-214, -196, 2, 6.8, 20], [-214, -132, 2, 6.6, 18], [-160, -132, 2, 6.6, 18], [-160, -204, 1.6, 6.8, 20], [-86, -204, 1, 6.8, 20], [-88, -140, 0.4, 6.8, 19], [-38, -140, 0, 6.8, 18], [-38, -208, 0, 6.8, 18], [0, -208, 0, 7.2, 18]
    ]),
    props: 'frost',
    pal: {
      skyTop: 0x3a78a8, skyMid: 0xa9d6dc, skyLow: 0xffe3c2, cloud: 0xffffff, cloudShade: 0x7fa8c4, fog: 0xc4dfe2, fogR: [110, 560],
      lit: 0xfffaf0, shade: 0x6f86bd, road: 0x8b93a3, sand: 0xeaf3f4, rock: 0x7f97ac, rock2: 0x5c7391, wall: 0xb8a48c, accent: 0xff3d5a,
      sun: [0.48, 0.6, -0.5],
    },
  },
  {
    // 旭川市中心，走线按真实街道缩放：站前 → 买物公园 → 常磐转盘 → 旭桥 → 本町 → 新桥 → 四条通 → 三六街 → 站前
    id: 'asahikawa', name: '旭川大雪', 
    sub: '雪夜小巷 · 冰桥甩尾', diff: 3,
    bridge: [{ from: [-66.4, 594.9], to: [-21.1, 694.6], arch: 1 }, { from: [148, 654], to: [182.7, 562.5] }],
    rivers: [{ w: 19, p: [[468.1, 702.1], [413.0, 689.3], [337.5, 651.6], [277.1, 621.4], [201.6, 594.9], [156.3, 583.6], [95.9, 598.7], [35.5, 621.4], [-32.5, 632.7], [-100.4, 659.1], [-175.9, 674.2], [-266.5, 704.4], [-342.0, 757.3], [-377.5, 845.6]] }, { w: 9, p: [[-60.4, 619.1], [-105.7, 587.4], [-153.3, 561.0], [-266.5, 530.8], [-379.8, 493.0], [-483.2, 430.4]] }],
    forks: [{ from: [-52, 148], to: [-112, 312], side: -1, w: 3.8, c: [[0, 0], [0.26, 21], [0.74, 21], [1, 0]], pads: [0.32, 0.66], box: 0.5, ai: 0.5 }],
    cuts: [{ from: [172, 462], to: [214, 455] }],
    posts: [{ p: [-60, 170], d: 2.6, k: 'snow', r: 1.7 }, { p: [-74, 210], d: -2.6, k: 'snow', r: 1.7 }, { p: [-90, 252], d: 2.6, k: 'snow', r: 1.7 }, { p: [18, 120], d: -2.6, k: 'snow', r: 1.6 }, { p: [32, 78], d: 2.6, k: 'snow', r: 1.6 }, { p: [-64, 600], d: 2.6, k: 'snow', r: 1.5 }, { p: [-38, 656], d: -2.6, k: 'snow', r: 1.5 }],
    ramps: [{ at: [124, 257], h: 1.8 }], pads: 5, laps: 2, grip: 0.7, icy: [{ from: [-72, 582], to: [-14, 711] }, { from: [146, 660], to: [186, 552] }],
    pts: loop([
      [-34, 98, 0, 7.6], [-62, 176, 0, 7.4], [-90, 252, 0, 7], [-122, 340, 0, 6.8, 22], [-174, 330, 0, 6.6, 18], [-190, 390, 0, 6.6, 20], [-132, 404, 0, 6.6, 18], [-98, 436, 0, 6.8, 24], [-106, 500, 0.2, 6.8], [-82, 560, 2.4, 6.8], [-53, 625, 4.6, 6.8], [-14, 711, 2.6, 6.8], [8, 758, 1.4, 6.6, 18], [58, 742, 1.2, 6.4, 17], [78, 800, 1.2, 6.4, 18], [128, 776, 1.4, 6.6, 20],
      [108, 716, 2.2, 6.4, 18], [146, 660, 4.2, 6.8, 26], [176, 578, 3.6, 6.8], [198, 524, 1.2, 6.6, 18], [150, 498, 0.4, 6.4, 17], [172, 440, 0, 6.4, 18], [232, 462, 0, 6.4, 17], [262, 376, 0, 6.6, 22], [214, 352, 0, 6.4, 17], [236, 298, 0, 6.4, 18], [160, 268, 0, 6.8], [96, 248, 0, 6.6, 18], [76, 298, 0, 6.4, 17], [12, 274, 0, 6.4, 18], [38, 206, 0, 6.6, 20], [0, 178, 0, 6.6, 20], [30, 84, 0, 7], [54, 16, 0, 7, 24], [30, -40, 0, 7, 24], [-6, 14, 0, 7.4, 26]
    ]),
    rotary: [-150, 479],
    props: 'asahikawa', night: true, snow: true, flat: true, plainSky: true, banner: '旭 川 大 雪',
    pal: {
      skyTop: 0x1a2348, skyMid: 0x3f4f82, skyLow: 0x7f7ea6, cloud: 0x5a6a9c, cloudShade: 0x34437a, fog: 0x6e78a4, fogR: [34, 285],
      lit: 0xb9c4ea, shade: 0x5a69ae, road: 0xc2ccea, sand: 0xe2eaff, rock: 0x98a2c2, rock2: 0x7682aa, wall: 0xdfe8f8, accent: 0xff3b30,
      sun: [0.32, 0.78, -0.44],
    },
  },
  {
    // 火山岛：西岸沙滩直道 → 绕火山上坡 → 熔岩洞 → 断崖下到潟湖 → 丛林 → 熔岩河口
    id: 'volcano', name: '火山岛', 
    sub: '火山盘山 · 飞越岩浆', diff: 3,
    tunnel: { from: [254, 157], to: [330, 147] }, bridge: { from: [510, 204], to: [470, 155] },
    gaps: [{ at: [161, 14], len: 20, h: 2.4 }], open: [{ from: [366, 160], to: [370, 212], side: -1 }],
    forks: [{ from: [437, 124], to: [396, 8], side: 1, w: 3.7, path: [[437, 122], [427, 84], [424, 48], [414, 27], [398, 15], [374, 9]], open: 1, gap: { t: 0.48, len: 12, h: 1.8 }, pads: [0.22], ai: 0.45 }],
    cuts: [{ from: [340, 236], to: [350, 262] }],
    posts: [{ p: [0, 24], d: 0, k: 'rock', r: 1.7 }, { p: [280, 154], d: 2.4, k: 'rock', r: 1.4 }, { p: [304, 151], d: -2.4, k: 'rock', r: 1.4 }],
    ramps: [], pads: 5, laps: 2, grip: 1, icy: [],
    pts: loop([
      [0, -60, 0, 8.2], [0, 30, 0, 7.8], [0, 98, 0, 6.8, 18], [-46, 98, 0, 6.6, 17], [-46, 166, 0.6, 6.6, 18], [0, 180, 1.4, 6.6, 18], [-34, 238, 3, 6.6, 20], [-8, 326, 6, 6.8, 26], [62, 338, 8, 6.6, 20], [86, 392, 10, 6.6, 19], [140, 376, 12.4, 6.6, 19], [142, 324, 14.6, 6.6, 18], [204, 312, 17, 6.6, 20], [196, 246, 19.4, 6.6, 20], [240, 212, 20.4, 6.6, 20], [236, 160, 20.4, 6.6, 20],
      [310, 150, 18, 6.8], [362, 144, 16, 6.8, 20], [372, 204, 13.6, 6.4, 17], [328, 224, 11, 6.4, 17], [338, 274, 8.4, 6.4, 17], [396, 262, 6, 6.4, 17], [412, 330, 3.6, 6.6, 22], [484, 318, 2.4, 6.8, 24], [476, 248, 2, 6.6, 18], [522, 222, 2, 6.6, 20], [500, 150, 2, 6.8, 24], [444, 160, 2, 6.4, 17], [430, 100, 2, 6.4, 18], [470, 58, 2, 6.6, 20], [436, 0, 2.4, 6.8, 22], [372, 14, 3.4, 6.4, 18], [348, -40, 4, 6.4, 18],
      [296, -28, 4.6, 6.4, 17], [286, 26, 5, 6.6, 18], [222, 26, 5, 7], [160, 14, 4.6, 7], [106, 6, 3.6, 6.8, 20], [118, -58, 2.4, 6.4, 18], [66, -76, 1.6, 6.4, 18], [76, -134, 0.8, 6.6, 18], [0, -146, 0, 7.4, 24]
    ]),
    crater: [92, 208], lava: [[92, 208], [104, 150], [140, 96], [150, 48], [163, 10], [172, -40], [186, -110], [190, -230]],
    props: 'volcano',
    pal: {
      skyTop: 0x1c9cc4, skyMid: 0x9fe2da, skyLow: 0xffe6b0, cloud: 0xffffff, cloudShade: 0x86c4cc, fog: 0xc2e8dc, fogR: [130, 640],
      lit: 0xfff7de, shade: 0x5c7cab, road: 0x9c98a4, sand: 0xf6e0a4, rock: 0x5a4c54, rock2: 0x3b323c, wall: 0xc08a52, accent: 0xff5a1f,
      sun: [-0.52, 0.62, -0.46],
    },
  },
  ...MORE,
];

function catmull(p0, p1, p2, p3, t, k) {
  // 向心 Catmull-Rom（alpha = 0.5），避免尖角和自交
  const d = (a, b) => Math.sqrt(Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)) || 1e-3;
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), u = lerp(t1, t2, t);
  const L = (a, b, ta, tb) => (a * (tb - u) + b * (u - ta)) / (tb - ta);
  const A1 = L(p0[k], p1[k], t0, t1), A2 = L(p1[k], p2[k], t1, t2), A3 = L(p2[k], p3[k], t2, t3);
  const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
  return L(B1, B2, t1, t2);
}

export const WIDE = { w: 2.2, f: 0.9, soft: 26 }; // 弯里加宽多少米
export class Track {
  constructor(def) {
    this.def = def; this.id = def.id;
    const P = def.pts, n = P.length, raw = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < 40; j++) {
      const a = P[mod(i - 1, n)], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n], t = j / 40;
      raw.push([0, 1, 2, 3].map(k => catmull(a, b, c, d, t, k)));
    }
    let len = 0; const acc = [0];
    for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); acc.push(len); }
    const N = this.N = Math.round(len / STEP); this.step = len / N; this.len = len;
    const F = () => new Float32Array(N), B = () => new Uint8Array(N);
    Object.assign(this, { x: F(), z: F(), y: F(), a: F(), k: F(), hw: F(), wl: F(), wr: F(), bank: F(), ramp: F(), rl: F().fill(-99), rr: F().fill(99), gap: B(), ice: B(), bridge: B(), tunnel: B(), op: B(), fi: B() });
    let r = 0;
    for (let i = 0; i < N; i++) {
      const s = i * this.step; while (acc[r + 1] < s) r++;
      const t = (s - acc[r]) / (acc[r + 1] - acc[r]), a = raw[r], b = raw[(r + 1) % raw.length];
      this.x[i] = lerp(a[0], b[0], t); this.z[i] = lerp(a[1], b[1], t); this.y[i] = lerp(a[2], b[2], t); this.hw[i] = lerp(a[3], b[3], t);
    }
    this.blur(this.x, 3); this.blur(this.z, 3); this.blur(this.y, 8);
    for (let i = 0; i < N; i++) { const p = mod(i - 1, N), q = (i + 1) % N; this.a[i] = Math.atan2(this.x[q] - this.x[p], this.z[q] - this.z[p]); }
    for (let i = 0; i < N; i++) this.k[i] = wrapA(this.a[(i + 1) % N] - this.a[mod(i - 1, N)]) / (2 * this.step);
    this.blur(this.k, 3);
    const near = p => this.nearest(p[0], p[1]), L = q => [].concat(q || []), span = (o, f) => { const a = near(o.from), b = near(o.to); for (let i = a; ; i = (i + 1) % N) { f(i); if (i === b) break; } };
    for (const o of L(def.bridge)) span(o, i => (this.bridge[i] = 1)); for (const o of L(def.tunnel)) span(o, i => (this.tunnel[i] = 1)); for (const o of def.icy) span(o, i => (this.ice[i] = 1));
    this.widen(def.wide ?? WIDE);
    const out = def.sh ?? 2.2; // 外侧路肩
    for (let i = 0; i < N; i++) {
      let k = this.k[i], R = 1 / Math.max(1e-4, Math.abs(k)); for (let j = -12; j <= 12; j++) { const q = this.k[mod(i + j, N)]; if (Math.abs(q) > 0.02 && 1 / Math.abs(q) < R) { R = 1 / Math.abs(q); k = q; } }
      const inner = clamp((R - this.hw[i] - 3) * 0.3, 1.4, 4) * smooth(0.006, 0.014, Math.abs(k)) + out * (1 - smooth(0.006, 0.014, Math.abs(k))), right = k < 0; // 右弯，内侧在右
      this.wr[i] = this.hw[i] + (right ? inner : out); this.wl[i] = this.hw[i] + (right ? out : inner);
      this.bank[i] = clamp(this.k[i] * 4.5, -0.13, 0.13); // 内侧低
    }
    this.blur(this.wr, 6); this.blur(this.wl, 6); this.blur(this.bank, 8);
    // 草地近道：把弯内侧的护栏往里推，露出一片可以硬切的草地
    for (const c of L(def.cuts)) this.cut(near(c.from), near(c.to));
    // 没有护栏的边：1 左 2 右
    for (const o of L(def.open)) span(o, i => { if (o.side <= 0) { this.op[i] |= 1; this.wl[i] = this.hw[i] + 0.9; } if (o.side >= 0) { this.op[i] |= 2; this.wr[i] = this.hw[i] + 0.9; } });
    this.rampList = [];
    const addRamp = (end, h, l, side) => {
      const c = Math.round(l / this.step), a0 = side ? (side > 0 ? 0.3 : -99) : -99, a1 = side ? (side > 0 ? 99 : -0.3) : 99;
      for (let j = 0; j <= c; j++) { const i = mod(end - c + j, N), t = j / c; this.ramp[i] = Math.max(this.ramp[i], h * t * t * (1.6 - 0.6 * t)); this.rl[i] = a0; this.rr[i] = a1; }
      this.rampList.push({ from: mod(end - c, N), to: end, h });
    };
    this.gapC = -1; this.gaps = []; this.deep = 5;
    const gap = (g, rift) => { const c = near(g.at), h = Math.round(g.len / 2 / this.step); this.gaps.push({ c, h, rift }); for (let j = -h; j <= h; j++) this.gap[mod(c + j, N)] = 1; addRamp(mod(c - h - 1, N), g.h ?? 2.6, rift ? 17 : 14); if (rift) { this.gapC = c; this.gapH = h; } };
    if (def.gap) gap(def.gap, 1); for (const g of L(def.gaps)) gap(g, 0);
    for (const o of def.ramps) addRamp(near(o.at), o.h, o.l || 14, o.side || 0);
    this.F = []; L(def.forks).forEach((f, j) => this.F.push(this.fork(f, j)));
    this.posts = L(def.posts).map(p => { const f = p.f ?? -1, s = f >= 0 ? this.F[f].s0 + p.t * this.F[f].len : near(p.p), d = p.d || 0, o = this.at(s, d, {}, f); return { s: mod(s, N), d, f, x: o.x, y: o.y, z: o.z, a: o.a, r: p.r || 1.1, k: p.k, n: p.n || 0 }; }).sort((a, b) => a.s - b.s);
    this.seams(); this.racing(); this.placeItems(); this.bounds();
  }
  cut(i0, i1) { // 从入口内侧到出口内侧拉一条弦
    const N = this.N, n = mod(i1 - i0, N); let sum = 0; for (let q = 0; q <= n; q++) sum += this.k[(i0 + q) % N]; const s = sum > 0 ? -1 : 1, e = i => { const o = this.at(i, s * (this.hw[i] - 2), {}); return [o.x, o.z]; }, A = e(i0), Bb = e(i1), X = new Float32Array(N);
    for (let q = 0; q <= n; q++) { const i = (i0 + q) % N, nx = -Math.cos(this.a[i]) * s, nz = Math.sin(this.a[i]) * s, dx = Bb[0] - A[0], dz = Bb[1] - A[1], det = nx * dz - nz * dx, t = ((A[0] - this.x[i]) * dz - (A[1] - this.z[i]) * dx) / (det || 1e-6), w = (s > 0 ? this.wr : this.wl)[i]; X[i] = Math.max(0, Math.min(t > 0 ? t : 0, 0.8 / Math.max(1e-3, Math.abs(this.k[i]))) + 3.4 - w) * smooth(0, 4, q) * smooth(0, 4, n - q); }
    this.blur(X, 2); for (let i = 0; i < N; i++) if (X[i] > 0.05) { (s > 0 ? this.wr : this.wl)[i] += X[i]; this.bank[i] = clamp(this.bank[i], -0.05, 0.05); } this.blur(this.bank, 5); (this.cutL = this.cutL || []).push({ i0, i1, n, s });
  }
  // 岔路：自己有一条中心线。开头和结尾压在主路上，中间离开；离开的那段按比例换算成主路里程
  fork(f, idx) {
    const N = this.N, near = p => this.nearest(p[0], p[1]), prof = (l, t) => { let j = 0; while (j < l.length - 2 && t > l[j + 1][0]) j++; const a = l[j], b = l[j + 1], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], u * u * (3 - 2 * u)); };
    let P = f.path; if (!P) { const i0 = near(f.from), n = mod(near(f.to) - i0, N); P = []; for (let j = 0; j <= 12; j++) { const i = (i0 + Math.round(j / 12 * n)) % N, d = f.side * prof(f.c, j / 12); P.push([this.x[i] - Math.cos(this.a[i]) * d, this.z[i] + Math.sin(this.a[i]) * d]); } }
    P = P.map((p, j) => { if (j && j < P.length - 1) return p; const i = near(p); return [this.x[i], this.z[i]]; });
    const D = [], ext = (a, b) => [a[0] * 2 - b[0], a[1] * 2 - b[1]], Q = [ext(P[0], P[1]), ...P, ext(P[P.length - 1], P[P.length - 2])]; for (let j = 1; j < Q.length - 2; j++) for (let e = 0; e < 24; e++) D.push([0, 1].map(k => catmull(Q[j - 1], Q[j], Q[j + 1], Q[j + 2], e / 24, k))); D.push(P[P.length - 1]);
    let L = 0; const acc = [0]; for (let j = 1; j < D.length; j++) acc.push(L += Math.hypot(D[j][0] - D[j - 1][0], D[j][1] - D[j - 1][1]));
    const n = Math.round(L / STEP), A = () => new Float32Array(n + 1), F = { idx, n, st: L / n, w: (f.w || 4.2) + WIDE.f, sh: f.sh ?? 1.2, def: f, open: !!f.open, deck: !!(f.deck || f.open || f.gap), x: A(), z: A(), y: A(), a: A(), k: A(), ramp: A(), gap: new Uint8Array(n + 1) };
    for (let q = 0, r = 0; q <= n; q++) { const t = q * F.st; while (r < acc.length - 2 && acc[r + 1] < t) r++; const u = clamp((t - acc[r]) / Math.max(1e-6, acc[r + 1] - acc[r]), 0, 1); F.x[q] = lerp(D[r][0], D[r + 1][0], u); F.z[q] = lerp(D[r][1], D[r + 1][1], u); }
    const bl = (a, m) => { for (let e = 0; e < m; e++) { const t = a.slice(); for (let q = 1; q < n; q++) a[q] = t[q - 1] * 0.25 + t[q] * 0.5 + t[q + 1] * 0.25; } }; bl(F.x, f.soft ?? WIDE.soft); bl(F.z, f.soft ?? WIDE.soft); // 岔路的弯磨圆一点，不然口子太急拐不进去
    for (let q = 0; q <= n; q++) { const a = Math.max(0, q - 1), b = Math.min(n, q + 1); F.a[q] = Math.atan2(F.x[b] - F.x[a], F.z[b] - F.z[a]); } for (let q = 0; q <= n; q++) { const a = Math.max(0, q - 1), b = Math.min(n, q + 1); F.k[q] = wrapA(F.a[b] - F.a[a]) / ((b - a) * F.st); } bl(F.k, 3);
    // 哪一段真正离开了主路
    const loc = (q, h) => { const o = {}; this.locate(F.x[q], F.z[q], h, o, -2); return o; }, ins = o => o.d > o.lo + 0.6 && o.d < o.hi - 0.6; let u0 = 0, h = near(P[0]), a = null; for (let q = 0; q < n; q++) { const o = loc(q, h); if (!ins(o)) break; h = o.s; a = o; u0 = q; F.y[q] = o.y; }
    let u1 = n, b = null; h = near(P[P.length - 1]); for (let q = n; q > 0; q--) { const o = loc(q, h); if (!ins(o)) break; h = o.s; b = o; u1 = q; F.y[q] = o.y; }
    if (!a || !b) throw new Error('岔路两头没压在主路上 ' + this.id);
    F.u0 = u0; F.u1 = u1; F.s0 = a.s; F.len = mod(b.s - a.s, N); F.cut = F.len * this.step - (u1 - u0) * F.st; // 还和主路挨着的那几米跟着主路的高度走，分开之后再平滑过渡
    const lim = F.w + F.sh + 0.3, touch = o => Math.max(o.d - o.hi, o.lo - o.d) < lim; let qa = u0, qb = u1; h = a.s; for (let q = u0; q < u1; q++) { const o = loc(q, h); if (!touch(o)) break; h = o.s; qa = q; F.y[q] = o.y0; } h = b.s; for (let q = u1; q > qa + 2; q--) { const o = loc(q, h); if (!touch(o)) break; h = o.s; qb = q; F.y[q] = o.y0; }
    F.qa = qa; F.qb = qb; for (let q = qa; q <= qb; q++) { const t = (q - qa) / (qb - qa); F.y[q] = lerp(F.y[qa], F.y[qb], smooth(0, 1, t)) + (f.y ? prof(f.y, t) : 0); } bl(F.y, 6);
    const hop = (t, H, l = 6) => { const e = Math.round(lerp(u0, u1, t)); for (let j = 0; j <= l; j++) { const v = j / l; F.ramp[e - l + j] = H * v * v * (1.6 - 0.6 * v); } return e; };
    for (const g of [].concat(f.gap || [])) { const m = Math.max(1, Math.round(g.len / F.st)), e = Math.round(lerp(u0, u1, g.t) - m / 2); for (let j = 0; j < m; j++) F.gap[e + j] = 1; hop((e - 1 - u0) / (u1 - u0), g.h ?? 2.2); } for (const g of [].concat(f.ramp || [])) hop(g.t, g.h);
    for (let q = -8; q <= F.len + 8; q++) this.fi[mod(Math.floor(F.s0 + q), N)] = idx + 1; return F;
  }
  // 弯道加宽：弯越急越宽，出弯那头多留一截；旁边挨着另一条路时只加到还剩空隙为止
  widen(W) {
    const N = this.N, st = this.step, add = new Float32Array(N), B = Math.round(6 / st), E = Math.round(18 / st); if (!W.w) return;
    for (let i = 0; i < N; i++) { const q = smooth(0.016, 0.05, Math.abs(this.k[i])); if (q <= 0) continue; for (let j = -B; j <= E; j++) { const t = j < 0 ? 1 + j / (B + 1) : 1 - Math.max(0, j - 2) / (E - 1), c = mod(i + j, N); add[c] = Math.max(add[c], q * t * W.w); } }
    for (let i = 0; i < N; i++) { if (add[i] <= 0) continue; let m = 1e9; for (let j = 16; j < N - 16; j++) { const c = (i + j) % N, dy = Math.abs(this.y[c] - this.y[i]), br = this.bridge[c] || this.bridge[i]; if (dy > 6 && br) continue; const d = Math.hypot(this.x[c] - this.x[i], this.z[c] - this.z[i]); if (d > 60) continue; m = Math.min(m, dy > 4 && !br ? (d - this.hw[i] - this.hw[c] - 14.5) / 2 : d / 2 - 3.4 - this.hw[i]); } add[i] = clamp(m, 0, add[i]); } // 上下叠着的盘山路中间还有路基，留够地方
    this.blur(add, 5); for (let i = 0; i < N; i++) this.hw[i] += add[i];
  }
  // 哪些路边没有护栏：没护栏的悬崖边，以及岔路口。1 左 2 右
  seams() {
    const N = this.N, nw = this.nw = new Uint8Array(N), o = {}, p = {}; this.cl = new Uint8Array(N); // cl：这一侧是直壁，不铺斜坡
    for (let i = 0; i < N; i++) nw[i] = this.op[i];
    for (const F of this.F) { F.nw = new Uint8Array(F.n + 1); F.hs = new Int32Array(F.n + 1).fill(-1); const lim = F.w + F.sh;
      for (const [q0, q1, st] of [[0, F.qa + 8, 1], [F.n, F.qb - 8, -1]]) { let h = this.nearest(F.x[q0], F.z[q0]); for (let q = q0; q !== q1; q += st) { this.locate(F.x[q], F.z[q], h, o, -2); h = o.s; F.hs[q] = Math.round(h) % N; for (const s of [-1, 1]) { const x = F.x[q] - Math.cos(F.a[q]) * s * lim, z = F.z[q] + Math.sin(F.a[q]) * s * lim; this.locate(x, z, h, p, -2); if (p.d > p.lo + 0.15 && p.d < p.hi - 0.15) F.nw[q] |= s < 0 ? 1 : 2; } } }
      F.qs = 0; while (F.nw[F.qs] === 3) F.qs++; F.qe = F.n; while (F.nw[F.qe] === 3) F.qe--; F.qs = Math.max(0, F.qs - 1); F.qe = Math.min(F.n, F.qe + 1); if (F.open) F.nw.fill(3);
      { const q = (F.qa + F.qb) >> 1, i = this.nearest(F.x[q], F.z[q]); F.side = -(F.x[q] - this.x[i]) * Math.cos(this.a[i]) + (F.z[q] - this.z[i]) * Math.sin(this.a[i]) > 0 ? 1 : -1; if (F.deck) for (let j = 2; j < F.len - 2; j++) this.cl[mod(Math.floor(F.s0 + j), N)] |= F.side > 0 ? 2 : 1; }
      for (let j = -14; j < F.len + 14; j++) { const i = mod(Math.floor(F.s0 + j), N); for (const s of [-1, 1]) { this.at(i, s * (s > 0 ? this.wr : this.wl)[i], p); let m = 1e9, b = 0; for (let q = 0; q <= F.n; q++) { const d = (F.x[q] - p.x) ** 2 + (F.z[q] - p.z) ** 2; if (d < m) { m = d; b = q; } } if (m < (lim - 0.15) ** 2 && b > F.u0 - 4 && b < F.u1 + 4 && Math.abs(F.y[b] - p.y) < 4) nw[i] |= s < 0 ? 1 : 2; } }
    }
  }
  on(s, f) { if (!(f >= 0)) return null; const F = this.F[f], N = this.N, d = mod(s - F.s0 + 7, N) - 7; return d <= F.len + 7 ? F : null; } // 两头各多算几格：岔路的开头和结尾本来就压在主路上
  pack(d, f) { return Math.round(d * 10) + ((f ?? -1) + 1) * 10000; }
  unpack(v) { const g = Math.round(v / 10000); return [(v - g * 10000) / 10, g - 1]; }
  fu(F, s) { const N = this.N; let d = mod(s - F.s0 + N / 2, N) - N / 2; if (d < -N / 4) d += N; return F.u0 + d / F.len * (F.u1 - F.u0); }
  hwAt(s, f) { const F = this.on(s, f); return F ? F.w : this.hw[Math.floor(mod(s, this.N))]; }
  // 行车线：在路宽里把弯尽量拉直；给电脑车用
  racing() {
    const N = this.N, d = this.ln = new Float32Array(N), K = this.lk = new Float32Array(N), nx = new Float32Array(N), nz = new Float32Array(N), X = new Float32Array(N), Z = new Float32Array(N); for (let i = 0; i < N; i++) { nx[i] = -Math.cos(this.a[i]); nz[i] = Math.sin(this.a[i]); X[i] = this.x[i]; Z[i] = this.z[i]; }
    for (const [g, n] of [[14, 60], [7, 60], [4, 60], [2, 40]]) for (let it = 0; it < n; it++) for (let i = 0; i < N; i++) { const a = i - g < 0 ? i - g + N : i - g, b = i + g >= N ? i + g - N : i + g, L = this.hw[i] - 1.5; let t = ((X[a] + X[b]) / 2 - this.x[i]) * nx[i] + ((Z[a] + Z[b]) / 2 - this.z[i]) * nz[i]; t = t > L ? L : t < -L ? -L : t; d[i] += (t - d[i]) * 0.6; X[i] = this.x[i] + nx[i] * d[i]; Z[i] = this.z[i] + nz[i] * d[i]; }
    for (let i = 0; i < N; i++) { const a = mod(i - 3, N), b = (i + 3) % N, p = Math.atan2(X[i] - X[a], Z[i] - Z[a]), q = Math.atan2(X[b] - X[i], Z[b] - Z[i]); K[i] = wrapA(q - p) / ((Math.hypot(X[i] - X[a], Z[i] - Z[a]) + Math.hypot(X[b] - X[i], Z[b] - Z[i])) / 2); }
  }
  gapNear(s) { let b = null, m = 40; for (const g of this.gaps) { const d = Math.abs(wrapN(g.c - s, this.N)); if (d < m) { m = d; b = g; } } return b; }
  blur(arr, times) { const N = arr.length; let t = new Float32Array(N); for (let q = 0; q < times; q++) { for (let i = 0; i < N; i++) t[i] = arr[mod(i - 1, N)] * 0.25 + arr[i] * 0.5 + arr[(i + 1) % N] * 0.25; arr.set(t); } }
  bounds() { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; const f = (x, z) => { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }; for (let i = 0; i < this.N; i++) f(this.x[i], this.z[i]); for (const F of this.F) for (let q = 0; q <= F.n; q++) f(F.x[q], F.z[q]); this.box = { x0: a, x1: b, z0: c, z1: d }; }
  nearest(x, z) { let b = 0, m = 1e18; for (let i = 0; i < this.N; i++) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < m) { m = d; b = i; } } return b; }
  // 以 hint 为起点局部搜索，立交上下层不会串
  locate(x, z, hint, out, f0 = -1) {
    const N = this.N; let b = 0, m = 1e18; const h = Math.round(hint);
    for (let j = -9; j <= 9; j++) { const i = mod(h + j, N), d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < m) { m = d; b = i; } }
    const a = this.a[b], dx = x - this.x[b], dz = z - this.z[b];
    const f = clamp((dx * Math.sin(a) + dz * Math.cos(a)) / this.step, -1, 1);
    const s = mod(b + f, N), i = Math.floor(s) % N, q = (i + 1) % N, t = s - Math.floor(s);
    const cx = lerp(this.x[i], this.x[q], t), cz = lerp(this.z[i], this.z[q], t), aa = this.a[i] + wrapA(this.a[q] - this.a[i]) * t;
    out.s = s; out.i = i; out.t = t; out.a = aa;
    const d = out.d = -(x - cx) * Math.cos(aa) + (z - cz) * Math.sin(aa);
    out.k = lerp(this.k[i], this.k[q], t); const hw = out.hw = lerp(this.hw[i], this.hw[q], t);
    out.lo = -lerp(this.wl[i], this.wl[q], t); out.hi = lerp(this.wr[i], this.wr[q], t); out.loT = -(this.wl[q] - this.wl[i]) / this.step; out.hiT = (this.wr[q] - this.wr[i]) / this.step; out.op = this.op[i]; out.f = -1;
    out.gap = this.gap[i]; out.ice = this.ice[i]; out.road = Math.abs(d) < hw + 1.1; out.onRamp = false;
    let y = lerp(this.y[i], this.y[q], t) + clamp(d, out.lo, out.hi) * lerp(this.bank[i], this.bank[q], t); const R = this.ramp; out.u = 0;
    if (Math.abs(d) < hw - 0.2 && d > this.rl[i] && d < this.rr[i] && R[i] + R[q] > 0) { y += R[q] < R[i] ? R[i] + (R[i] - R[mod(i - 1, N)]) * t : lerp(R[i], R[q], t); out.onRamp = R[i] > 0.05; }
    const cand = f0 >= 0 ? f0 : f0 === -1 && this.fi[i] ? this.fi[i] - 1 : -1;
    if (cand >= 0) { // 主路和岔路两条走廊取并集：在谁里面就算谁的，都不在就算近的那条
      const F = this.F[cand]; let bu = 0, bm = 1e18; for (let j = 0; j <= F.n; j++) { const e = (F.x[j] - x) ** 2 + (F.z[j] - z) ** 2; if (e < bm) { bm = e; bu = j; } } const ba = F.a[bu], ex = x - F.x[bu], ez = z - F.z[bu], u = clamp(bu + (ex * Math.sin(ba) + ez * Math.cos(ba)) / F.st, 0, F.n), u2 = Math.min(F.n - 1, Math.floor(u)), v = u - u2, A = F.a[u2] + wrapA(F.a[u2 + 1] - F.a[u2]) * v, bd = -(x - lerp(F.x[u2], F.x[u2 + 1], v)) * Math.cos(A) + (z - lerp(F.z[u2], F.z[u2 + 1], v)) * Math.sin(A), lim = F.w + F.sh;
      const pm = Math.max(d - out.hi, out.lo - d) + 1, pb = Math.abs(bd) - lim + 1, mid = u > F.u0 - 1 && u < F.u1 + 1; if (mid && (f0 >= 0 ? !(pm <= 0 && (pb > 0 || u > F.u1 - 1 || u < F.u0 + 1)) && !(pm > 0 && pm < pb) : pm > 0 && pb < pm)) {
        out.s = mod(F.s0 + clamp((u - F.u0) / (F.u1 - F.u0), 0, 1) * F.len, N); out.i = Math.floor(out.s) % N; out.t = out.s - Math.floor(out.s); out.a = A; out.d = bd; out.k = lerp(F.k[u2], F.k[u2 + 1], v); out.hw = F.w; out.lo = -lim; out.hi = lim; out.loT = out.hiT = 0; out.op = F.open ? 3 : 0; out.f = cand; out.u = u; out.ice = 0; out.gap = F.gap[u2]; out.road = Math.abs(bd) < F.w + 0.9; out.onRamp = false;
        y = lerp(F.y[u2], F.y[u2 + 1], v); const r = F.ramp; if (Math.abs(bd) < F.w - 0.1 && r[u2] + r[u2 + 1] > 0) { y += r[u2 + 1] < r[u2] ? r[u2] + (r[u2] - r[Math.max(0, u2 - 1)]) * v : lerp(r[u2], r[u2 + 1], v); out.onRamp = r[u2] > 0.05; }
      }
    }
    if ((out.op & 1 && out.d < out.lo) || (out.op & 2 && out.d > out.hi)) out.gap = 2;
    out.y0 = y; out.y = out.gap ? -1e3 : y;
    return out;
  }
  // 采样中心线上某位置（s 可为小数），d 为右向偏移
  at(s, d, out, f = -1) {
    const N = this.N; s = mod(s, N); const F = this.on(s, f); if (F) { const u = clamp(this.fu(F, s), 0, F.n - 0.001), j = Math.floor(u), v = u - j, A = F.a[j] + wrapA(F.a[j + 1] - F.a[j]) * v; out.a = A; out.x = lerp(F.x[j], F.x[j + 1], v) - Math.cos(A) * d; out.z = lerp(F.z[j], F.z[j + 1], v) + Math.sin(A) * d; out.y = lerp(F.y[j], F.y[j + 1], v); out.i = Math.floor(s) % N; out.f = f; return out; }
    const i = Math.floor(s) % N, q = (i + 1) % N, t = s - Math.floor(s), a = this.a[i] + wrapA(this.a[q] - this.a[i]) * t;
    out.a = a; out.x = lerp(this.x[i], this.x[q], t) - Math.cos(a) * d; out.z = lerp(this.z[i], this.z[q], t) + Math.sin(a) * d;
    out.y = lerp(this.y[i], this.y[q], t) + clamp(d, -this.wl[i], this.wr[i]) * lerp(this.bank[i], this.bank[q], t); out.i = i; out.f = -1;
    return out;
  }
  curv(s, a, b) { let m = 0, c = 0; for (let i = a; i <= b; i += 2) { m += this.k[mod(Math.round(s) + i, this.N)]; c++; } return m / c; }
  placeItems() {
    const N = this.N, R = rng(this.id.length * 977 + N), clear = i => { for (let j = -12; j <= 12; j++) { const q = mod(i + j, N); if (this.gap[q] || this.ramp[q] > 0) return false; } return !this.posts.some(p => p.f < 0 && Math.abs(wrapN(p.s - i, N)) < 9); };
    this.boxes = []; this.bolts = []; this.pads = [];
    const rows = this.def.rows || 6, o = {}, put = (l, s, d) => { this.at(s, d, o); l.push({ s, d, f: -1, x: o.x, y: o.y, z: o.z, a: o.a }); };
    for (let r = 0; r < rows; r++) { let i = Math.round(N * (0.1 + r / rows * 0.95)) % N, g = 0; while (!clear(i) && g++ < N) i = (i + 1) % N; for (const e of this.hw[i] > 6.8 ? [-0.68, -0.23, 0.23, 0.68] : [-0.62, 0, 0.62]) put(this.boxes, i, e * this.hw[i]); }
    const taken = i => this.boxes.some(b => Math.abs(wrapN(b.s - i, N)) < 8);
    for (const p of this.def.pad || []) { const s = this.nearest(p[0], p[1]); put(this.pads, s, p[2] || 0); }
    let tries = 0;
    while (this.pads.length < this.def.pads && tries++ < 500) {
      const i = Math.floor(R() * N);
      if (i < 25 || i > N - 12 || !clear(i) || taken(i) || Math.abs(this.k[i]) > 0.012 || this.pads.some(p => Math.abs(wrapN(p.s - i, N)) < 50)) continue;
      put(this.pads, i, (R() - 0.5) * this.hw[i] * 1.1);
    }
    for (let c = 0; c < 9; c++) {
      let i = Math.round(N * (0.05 + c / 9)) % N, g = 0; while ((!clear(i) || taken(i)) && g++ < N) i = (i + 1) % N;
      const side = Math.abs(this.k[i]) > 0.015 ? (this.k[i] > 0 ? -1 : 1) : R() < 0.5 ? -1 : 1, base = Math.abs(this.k[i]) > 0.015 ? 0.3 : R() * 0.5; // 弯里的螺母摆在内线上
      for (let j = 0; j < 5; j++) put(this.bolts, (i + j * 3) % N, side * (base + j * 0.09) * this.hw[i]);
    }
    // 岔路里的奖励
    for (const F of this.F) { const f = F.def, at = (l, t, e) => { const s = F.s0 + t * F.len, u = Math.round(this.fu(F, s)); this.at(s, e, o, F.idx); l.push({ s: mod(s, N), d: e, f: F.idx, x: o.x, y: o.y + F.ramp[u], z: o.z, a: o.a }); }; for (const t of f.pads || []) at(this.pads, t, 0); if (f.box) for (const e of [-1.7, 1.7]) at(this.boxes, f.box, e); for (const t of f.bolts || []) for (let j = 0; j < 4; j++) at(this.bolts, t + j * 4.5 / (F.u1 - F.u0) / F.st, 0); }
  }
}
export const wrapN = (d, N) => { d = mod(d, N); return d > N / 2 ? d - N : d; };

const cache = {};
export const getTrack = i => cache[i] || (cache[i] = new Track(TRACKS[i]));
