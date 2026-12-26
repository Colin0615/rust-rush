// 赛道数据与几何查询。约定：朝向角 a 的前方 = (sin a, cos a)，右方 = (-cos a, sin a)，横向偏移 d 向右为正。
import { clamp, lerp, smooth, wrapA, mod, rng } from './util.js';

const STEP = 2;

// 控制点 [x, z, y, 半宽]
export const TRACKS = [
  {
    id: 'canyon', name: '断脊峡谷', sub: '飞跃裂谷 · 矿洞穿行', diff: 1,
    pts: [
      [0, -60, 0, 10], [0, 40, 0, 10], [4, 130, 1, 9.5], [38, 202, 5, 9], [112, 224, 9, 9], [178, 190, 11, 9], [204, 120, 9, 9],
      [250, 78, 7, 9], [312, 92, 8, 9], [350, 150, 12, 9], [408, 184, 17, 9], [468, 152, 20, 9.5], [480, 80, 17, 9], [440, 22, 12, 9],
      [378, 2, 9, 9], [330, -44, 7, 9.5], [368, -98, 6, 9.5], [432, -128, 4, 9], [446, -196, 2, 9], [388, -240, 1, 9.5],
      [300, -244, 3, 10], [210, -236, 3, 10], [130, -250, 1, 9], [58, -232, 0, 9], [12, -160, 0, 9.5],
    ],
    gap: { at: [252, -240], len: 26 }, tunnel: { from: [350, 150], to: [462, 160] },
    ramps: [], pads: 7, laps: 3,
    grip: 1, icy: [],
    props: 'canyon',
    morph: [
      { kind: 'cut', stage: 1, from: [419, -119], to: [433, -214], say: '塌方！左边炸出一条近道' },
      { kind: 'rocks', stage: 1, from: [192, 157], to: [300, 88], n: 6, r: [1.5, 2.3], look: 'rock', say: '落石！' },
      { kind: 'twister', stage: 2, list: [[0.08, 1], [0.55, -1], [0.8, 1]], say: '沙暴来了！龙卷风会把车卷上天' },
    ],
    pal2: { fog: 0xdb9f5c, fogR: [30, 230], skyTop: 0xb0703a, skyMid: 0xd2935a, skyLow: 0xe2a868, cloud: 0xe8b67a, cloudShade: 0xa8693a, lit: 0xf4cf98, shade: 0x865a58 },
    pal: {
      skyTop: 0x2f8f9e, skyMid: 0xf2c879, skyLow: 0xf79a4b, cloud: 0xfff0cf, cloudShade: 0xd9824f, fog: 0xf2b476, fogR: [120, 620],
      lit: 0xfff3d2, shade: 0x8f6076, road: 0xa08c82, sand: 0xe8a758, rock: 0xd4743c, rock2: 0xb5532f, wall: 0xc9a27c, accent: 0xff5a1f,
      sun: [-0.5, 0.66, -0.46],
    },
  },
  {
    id: 'scrapcity', name: '霓虹废车场', sub: '八字立交 · 连续发卡', diff: 3,
    pts: [
      [-90, 0, 0, 9.5], [0, 0, 0, 10], [90, 0, 0, 10], [168, 8, 0, 9], [214, 58, 0, 9], [262, 98, 0, 9], [330, 88, 1, 9], [378, 132, 3, 9],
      [356, 196, 4, 9], [286, 212, 4, 9], [236, 172, 4, 9], [176, 166, 5, 9], [146, 218, 6, 9], [88, 236, 8, 9], [40, 196, 10, 9], [22, 130, 12, 9],
      [10, 60, 13, 9.5], [-6, -10, 13, 9.5], [-24, -80, 11, 9], [-70, -132, 7, 9], [-140, -138, 4, 9], [-176, -88, 2, 9], [-226, -62, 1, 9],
      [-282, -92, 0, 9], [-322, -46, 0, 9], [-296, 14, 0, 9], [-236, 34, 0, 9], [-164, 10, 0, 9],
    ],
    bridge: { from: [30, 160], to: [-50, -112] },
    ramps: [{ at: [330, 88], h: 2.2 }], pads: 8, laps: 3,
    grip: 1, icy: [], props: 'city', night: true,
    morph: [
      { kind: 'cut', stage: 1, from: [-319, -56], to: [-229, 33], say: '货柜墙倒了！左边能抄近道' },
      { kind: 'ramp', stage: 1, at: [8, 45], h: 2.5, look: 'scrap', say: '吊车丢下一堆废车，变成了跳台' },
      { kind: 'rocks', stage: 2, from: [236, 172], to: [150, 212], n: 4, r: [1.7, 2.0], look: 'wreck' },
      { kind: 'dark', stage: 2, say: '全城停电！只剩车灯了' },
    ],
    pal2: { fog: 0x10112a, fogR: [30, 300], skyTop: 0x04050d, skyMid: 0x0d1030, skyLow: 0x2b1d4a, cloud: 0x1d1a3a, cloudShade: 0x0c0b1e, lit: 0x4f598f, shade: 0x1d2048 },
    pal: {
      skyTop: 0x160f38, skyMid: 0x5a2a78, skyLow: 0xe0527c, cloud: 0x8c4a9c, cloudShade: 0x2f1a55, fog: 0x4c2a70, fogR: [90, 480],
      lit: 0xf4e2ff, shade: 0x5d4d9c, road: 0x5e5f8c, sand: 0xb06f86, rock: 0x7a4c86, rock2: 0x4d3870, wall: 0x9a7fa6, accent: 0x19e0c8,
      sun: [-0.52, 0.62, -0.42],
    },
  },
  {
    id: 'frost', name: '冻原油田', sub: '冰面打滑 · 高速大弯', diff: 2,
    pts: [
      [0, -80, 0, 10.5], [0, 20, 0, 10.5], [-8, 120, 2, 10], [-62, 188, 6, 9.5], [-140, 192, 10, 9.5], [-196, 246, 13, 9.5], [-268, 268, 15, 9.5],
      [-336, 226, 15, 10], [-340, 150, 12, 10], [-280, 106, 9, 9.5], [-214, 100, 7, 9.5], [-180, 44, 5, 9.5], [-222, -6, 4, 9.5], [-296, -18, 4, 9.5],
      [-352, -70, 3, 10], [-344, -150, 2, 10], [-284, -204, 2, 10], [-200, -210, 3, 10], [-124, -186, 3, 10], [-62, -226, 1, 9.5], [-10, -170, 0, 10],
    ],
    ramps: [{ at: [-160, -196], h: 2.4 }], pads: 7, laps: 3,
    grip: 1, icy: [{ from: [-62, 188], to: [-196, 246] }, { from: [-222, -6], to: [-344, -150] }],
    props: 'frost',
    morph: [
      { kind: 'jets', stage: 1, list: [[-268, 268, -1], [-300, 255, 1], [-352, -90, 1], [-318, -184, -1], [-60, -222, 1]], say: '输油管炸了！看准火舌的间隙' },
      { kind: 'cut', stage: 1, from: [-272, -13], to: [-354, -117], say: '护栏炸开了，冰湖上能抄近道' },
      { kind: 'gap', stage: 2, at: [-118, 190], len: 16, h: 2.0, look: 'ice', deep: 1.7, say: '冰面裂开了！冲上跳台飞过去' },
    ],
    pal2: { fog: 0x2c5f78, fogR: [80, 460], skyTop: 0x071330, skyMid: 0x123a63, skyLow: 0x2f7f86, cloud: 0x2a5f80, cloudShade: 0x123050, lit: 0xc4f2e6, shade: 0x38558f, night: 1, aurora: 1 },
    pal: {
      skyTop: 0x3a78a8, skyMid: 0xa9d6dc, skyLow: 0xffe3c2, cloud: 0xffffff, cloudShade: 0x7fa8c4, fog: 0xc4dfe2, fogR: [110, 560],
      lit: 0xfffaf0, shade: 0x6f86bd, road: 0x8b93a3, sand: 0xeaf3f4, rock: 0x7f97ac, rock2: 0x5c7391, wall: 0xb8a48c, accent: 0xff3d5a,
      sun: [0.48, 0.6, -0.5],
    },
  },
  {
    // 旭川市中心，走线按真实街道缩放：站前 → 买物公园 → 常磐转盘 → 旭桥 → 本町 → 新桥 → 四条通 → 三六街 → 站前
    id: 'asahikawa', name: '旭川大雪', sub: '真实街道 · 雪夜漂移', diff: 2,
    pts: [[-22.6, 68.0, 0, 10],[-43.8, 124.6, 0, 10],[-65.7, 182.7, 0, 10],[-89.8, 249.2, 0, 10],[-111.7, 311.1, 0, 9.5],[-126.8, 356.4, 0, 9.5],[-128.3, 388.8, 0, 9.5],[-108.7, 409.2, 0, 9.5],[-88.3, 428.8, 0, 9.5],[-83.8, 454.5, 0, 9.5],[-95.1, 483.2, 0, 9.5],[-99.7, 511.9, 0.4, 9.5],[-88.3, 546.6, 1.6, 9.5],[-71.7, 582.9, 3.8, 9.5],[-52.9, 625.1, 4.6, 9.5],[-33.2, 667.4, 4.2, 9.5],[-13.6, 711.2, 2.4, 9.5],[6.0, 753.5, 1.4, 9.5],[22.6, 788.2, 1.2, 9.5],[43.0, 813.9, 1.2, 9.5],[71.7, 804.8, 1.2, 9.5],[95.1, 767.1, 1.4, 9.5],[117.0, 720.3, 2.2, 9.5],[138.9, 675.0, 3.8, 9.5],[157.8, 626.6, 4.6, 9.5],[176.7, 578.3, 3.6, 9.5],[196.3, 530.0, 1.4, 9.5],[217.4, 475.6, 0.2, 9.5],[237.1, 425.8, 0, 9.5],[255.2, 379.0, 0, 9.5],[268.8, 344.3, 0, 9.5],[261.2, 314.1, 0, 9.5],[232.5, 299.0, 0, 9.5],[185.7, 284.6, 0, 10],[131.4, 263.5, 0, 10],[77.0, 242.4, 0, 10],[28.7, 224.2, 0, 9.5],[0.0, 209.9, 0, 9.5],[-7.5, 185.7, 0, 9.5],[7.5, 141.9, 0, 9.5],[30.2, 83.0, 0, 9.5],[48.3, 34.7, 0, 9.5],[57.4, 3.0, 0, 9.5],[49.8, -24.2, 0, 9.5],[27.2, -34.7, 0, 9.5],[7.5, -18.9, 0, 9.5],[-4.5, 16.6, 0, 9.5]],
    bridge: [{ from: [-66.4, 594.9], to: [-21.1, 694.6], arch: 1 }, { from: [146.5, 658.4], to: [182.7, 562.5] }],
    rivers: [{ w: 19, p: [[468.1, 702.1], [413.0, 689.3], [337.5, 651.6], [277.1, 621.4], [201.6, 594.9], [156.3, 583.6], [95.9, 598.7], [35.5, 621.4], [-32.5, 632.7], [-100.4, 659.1], [-175.9, 674.2], [-266.5, 704.4], [-342.0, 757.3], [-377.5, 845.6]] }, { w: 9, p: [[-60.4, 619.1], [-105.7, 587.4], [-153.3, 561.0], [-266.5, 530.8], [-379.8, 493.0], [-483.2, 430.4]] }], rotary: [-118.5, 443.2],
    ramps: [{ at: [102.7, 252.2], h: 2.2 }], pads: 7, laps: 3,
    grip: 0.62, icy: [{ from: [-78.5, 567.8], to: [-7.5, 723.3] }, { from: [255.2, 379.0], to: [185.7, 284.6] }],
    morph: [
      { kind: 'rocks', stage: 1, from: [0, 205], to: [27, 92], n: 5, r: [1.9, 2.6], look: 'snow', soft: 1, say: '屋顶的雪塌下来了！' },
      { kind: 'rocks', stage: 1, from: [-35, 100], to: [-95, 262], n: 6, r: [1.9, 2.6], look: 'snow', soft: 1 },
      { kind: 'cut', stage: 2, from: [244, 408], to: [254, 308], look: 'plow', say: '铲雪车开出一条新路，走左边！' },
      { kind: 'storm', stage: 2 },
    ],
    pal1: { fogR: [26, 215] }, pal2: { fog: 0x8b95b9, fogR: [16, 158], skyTop: 0x3c466e, skyMid: 0x6a7499, skyLow: 0x8b95b9, lit: 0xc2cbec, shade: 0x6672ac },
    props: 'asahikawa', night: true, snow: true, flat: true, plainSky: true, banner: '旭 川 大 雪',
    pal: {
      skyTop: 0x1a2348, skyMid: 0x3f4f82, skyLow: 0x7f7ea6, cloud: 0x5a6a9c, cloudShade: 0x34437a, fog: 0x6e78a4, fogR: [34, 285],
      lit: 0xb9c4ea, shade: 0x5a69ae, road: 0xc2ccea, sand: 0xe2eaff, rock: 0x98a2c2, rock2: 0x7682aa, wall: 0xdfe8f8, accent: 0xff3b30,
      sun: [0.32, 0.78, -0.44],
    },
  },
  {
    // 火山岛：西岸沙滩直道 → 绕火山上坡 → 熔岩洞 → 断崖下到潟湖 → 丛林 → 熔岩河口
    id: 'volcano', name: '火山岛', sub: '海滩飞驰 · 岩浆淹路', diff: 3,
    pts: [[0,-60,0,10.5],[0,40,0,10.5],[-8,130,0,10],[-30,205,1,9.5],[-18,280,3,9.5],[38,332,6,9.5],[112,336,10,9.5],[168,292,14,9.5],[190,222,18,9.5],[236,166,20,9.5],[300,150,18,9.5],[352,186,14,9.5],[372,250,10,9.5],[380,316,5,9.5],[432,352,3,9.5],[496,322,2,9.5],[508,250,2,9.5],[474,186,2,9.5],[452,116,2,9.5],[440,40,2,10],[392,-14,3,9.5],[322,-26,4,9.5],[262,8,5,9.5],[196,26,5,9.5],[132,-6,4,9.5],[104,-72,2,9.5],[66,-134,1,9.5],[18,-134,0,10]],
    tunnel: { from: [250, 158], to: [330, 166] }, bridge: { from: [508, 262], to: [470, 176] },
    ramps: [{ at: [368, 232], h: 2.4 }], pads: 8, laps: 3, crater: [92, 208], lava: [[92, 208], [104, 150], [140, 96], [150, 48], [163, 10], [172, -40], [186, -110], [190, -230]],
    grip: 1, icy: [], props: 'volcano',
    morph: [
      { kind: 'erupt', stage: 1, say: '火山喷发了！躲开地上的红圈' },
      { kind: 'cut', stage: 1, from: [409, 344], to: [509, 282], look: 'sand', say: '海水退了！左边露出一条沙洲' },
      { kind: 'gap', stage: 2, at: [163, 12], len: 19, h: 2.2, look: 'lava', deep: 1.5, say: '岩浆淹到路上了！从跳台飞过去' },
      { kind: 'rocks', stage: 2, from: [-26, 225], to: [10, 318], n: 4, r: [1.5, 2.1], look: 'magma', say: '' },
    ],
    pal: {
      skyTop: 0x1c9cc4, skyMid: 0x9fe2da, skyLow: 0xffe6b0, cloud: 0xffffff, cloudShade: 0x86c4cc, fog: 0xc2e8dc, fogR: [130, 640],
      lit: 0xfff7de, shade: 0x5c7cab, road: 0x9c98a4, sand: 0xf6e0a4, rock: 0x5a4c54, rock2: 0x3b323c, wall: 0xc08a52, accent: 0xff5a1f,
      sun: [-0.52, 0.62, -0.46],
    },
    pal1: { skyTop: 0x5a3a48, skyMid: 0xc0683c, skyLow: 0xffb060, cloud: 0x7a5a5c, cloudShade: 0x40303c, fog: 0xd08a5c, fogR: [90, 480], lit: 0xffdcae, shade: 0x6e5478 },
    pal2: { skyTop: 0x1a0a14, skyMid: 0x7a1c1a, skyLow: 0xff6a22, cloud: 0x4a2a30, cloudShade: 0x1c1018, fog: 0x8a3428, fogR: [60, 380], lit: 0xffb88a, shade: 0x5a3450, night: 1 },
  },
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
    const F = () => new Float32Array(N);
    Object.assign(this, { x: F(), z: F(), y: F(), a: F(), k: F(), hw: F(), wl: F(), wr: F(), bl: F(), br: F(), cd: F(), cs: new Int8Array(N), cutOf: new Uint8Array(N), mz: new Uint8Array(N), bank: F(), ramp: F(), gap: new Uint8Array(N), ice: new Uint8Array(N), bridge: new Uint8Array(N), tunnel: new Uint8Array(N), cl: new Uint8Array(N) });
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
    for (let i = 0; i < N; i++) {
      const k = this.k[i], R = 1 / Math.max(1e-4, Math.abs(k));
      const inner = clamp((R - this.hw[i] - 4) * 0.4, 2.5, 9) * smooth(0.006, 0.014, Math.abs(k)) + 3.2 * (1 - smooth(0.006, 0.014, Math.abs(k)));
      const right = k < 0; // 右弯，内侧在右
      this.wr[i] = this.hw[i] + (right ? inner : 3.2); this.wl[i] = this.hw[i] + (right ? 3.2 : inner);
      this.bank[i] = clamp(k * 5.5, -0.13, 0.13); // 内侧低
    }
    this.blur(this.wr, 6); this.blur(this.wl, 6); this.blur(this.bank, 8);
    const near = p => this.nearest(p[0], p[1]);
    this.bl.set(this.wl); this.br.set(this.wr); this.M = (def.morph || []).map(m => ({ ...m })); // bl/br：平时的护栏位置；wl/wr：近道打开后的最外沿
    this.M.forEach((m, mi) => { if (m.kind === 'cut') this.cut(m, mi, near(m.from), near(m.to)); });
    const mark = (arr, o) => { const a = near(o.from), b = near(o.to); for (let i = a; ; i = (i + 1) % N) { arr[i] = 1; if (i === b) break; } };
    for (const b of [].concat(def.bridge || [])) mark(this.bridge, b);
    if (def.tunnel) mark(this.tunnel, def.tunnel);
    for (const o of def.icy) mark(this.ice, o);
    this.rampList = [];
    const addRamp = (end, h, l) => {
      const c = Math.round(l / this.step);
      for (let j = 0; j <= c; j++) { const i = mod(end - c + j, N), t = j / c; this.ramp[i] = Math.max(this.ramp[i], h * t * t * (1.6 - 0.6 * t)); }
      this.rampList.push({ from: mod(end - c, N), to: end, h });
    };
    this.gapC = -1; this.gaps = []; this.cutK = this.M.map(() => 0); this.deep = 5;
    if (def.gap) {
      const c = near(def.gap.at), hlf = Math.round(def.gap.len / 2 / this.step);
      this.gapC = c; this.gapH = hlf; this.gaps.push({ c, h: hlf });
      for (let j = -hlf; j <= hlf; j++) this.gap[mod(c + j, N)] = 1;
      addRamp(mod(c - hlf - 1, N), 2.6, 17);
    }
    for (const o of def.ramps) addRamp(near(o.at), o.h, 14);
    // 之后才会出现的跳台、裂缝、障碍：先把位置算好
    this.soon = new Uint8Array(N); const soon = (a, b) => { for (let i = a; ; i = (i + 1) % N) { this.soon[i] = 1; if (i === b) break; } };
    this.M.forEach((m, mi) => {
      const prof = (end, h, l) => { const c = Math.round(l / this.step), P = []; for (let j = 0; j <= c; j++) { const t = j / c; P.push([mod(end - c + j, N), h * t * t * (1.6 - 0.6 * t)]); } return P; };
      if (m.kind === 'ramp') { m.i = near(m.at); m.P = prof(m.i, m.h, 14); }
      if (m.kind === 'gap') { const c = near(m.at), h = Math.round(m.len / 2 / this.step); m.c = c; m.hh = h; m.P = prof(mod(c - h - 1, N), m.h, 14); for (let j = -h; j <= h; j++) this.mz[mod(c + j, N)] = mi + 1; soon(mod(c - h - 9, N), mod(c + h + 6, N)); }
      if (m.P) soon(m.P[0][0], mod(m.P[m.P.length - 1][0] + 4, N));
      if (m.kind === 'rocks') { const a = near(m.from), b = near(m.to), n = mod(b - a, N), r = rng(mi * 131 + N); m.list = []; for (let q = 0; q < m.n; q++) { const i = mod(a + Math.round((q + 0.2 + r() * 0.6) / m.n * n), N), d = (q % 2 ? 1 : -1) * (0.12 + r() * 0.62) * this.hw[i], o = this.at(i, d, {}); m.list.push({ s: i, d, r: lerp(m.r[0], m.r[1], r()), x: o.x, y: o.y, z: o.z, dl: 0.4 + q * 0.28, ry: r() * 6 }); } if (m.n) soon(a, b); }
      if (m.kind === 'jets') m.list = m.list.map((q, j) => { const i = this.nearest(q[0], q[1]); soon(mod(i - 3, N), mod(i + 3, N)); return { s: i, side: q[2], ph: j * 1.37 }; });
      if (m.kind === 'twister') m.list = m.list.map(q => ({ f: q[0], v: q[1] }));
    });
    this.placeItems();
    this.bounds();
  }
  // 近道：从弯道入口内侧拉一条弦到出口内侧，护栏外多出来的部分平时封死
  cut(m, mi, i0, i1) {
    const N = this.N, n = mod(i1 - i0, N); let sum = 0; for (let q = 0; q <= n; q++) sum += this.k[(i0 + q) % N]; const s = sum > 0 ? -1 : 1, e = i => { const o = this.at(i, s * 4, {}); return [o.x, o.z]; }, A = e(i0), B = e(i1), X = new Float32Array(N), C = new Float32Array(N);
    m.i0 = i0; m.i1 = i1; m.side = s; m.n = n;
    for (let q = 0; q <= n; q++) {
      const i = (i0 + q) % N, nx = -Math.cos(this.a[i]) * s, nz = Math.sin(this.a[i]) * s, dx = B[0] - A[0], dz = B[1] - A[1], det = nx * dz - nz * dx, t = ((A[0] - this.x[i]) * dz - (A[1] - this.z[i]) * dx) / det, w = (s > 0 ? this.wr : this.wl)[i];
      C[i] = Math.max(0, Math.min(t, 0.8 / Math.max(1e-3, Math.abs(this.k[i])))); X[i] = Math.max(0, C[i] + 7 * Math.sin(Math.PI * clamp(q / n * 1.25 - 0.125, 0, 1)) ** 0.5 - w + 1.5) * smooth(0, 5, q) * smooth(0, 5, n - q); this.cs[i] = s;
    }
    this.blur(X, 2);
    for (let i = 0; i < N; i++) if (X[i] > 0.05) { this.cutOf[i] = mi + 1; this.cd[i] = C[i]; (s > 0 ? this.wr : this.wl)[i] += X[i]; this.bank[i] = clamp(this.bank[i], -0.045, 0.045); }
    this.blur(this.bank, 5);
  }
  // 每场比赛用自己的一份：跳台、裂缝、近道会随圈数改变，底图不动
  fork() { const f = Object.create(this); f.ramp = this.ramp.slice(); f.gap = this.gap.slice(); f.gaps = this.gaps.slice(); f.cutK = this.M.map(() => 0); f.baseRamp = this.ramp; return f; }
  setRamp(m, k) { for (const [i, h] of m.P) this.ramp[i] = Math.max(this.baseRamp[i], h * k); }
  openGap(m) { for (let j = -m.hh; j <= m.hh; j++) this.gap[mod(m.c + j, this.N)] = 1; this.gaps.push({ c: m.c, h: m.hh, deep: m.deep }); }
  gapNear(s) { let b = null, m = 40; for (const g of this.gaps) { const d = Math.abs(wrapN(g.c - s, this.N)); if (d < m) { m = d; b = g; } } return b; }
  open(i) { const c = this.cutOf[i]; return c && this.cutK[c - 1] > 0.5 ? this.cs[i] : 0; }
  blur(arr, times) { const N = arr.length; let t = new Float32Array(N); for (let q = 0; q < times; q++) { for (let i = 0; i < N; i++) t[i] = arr[mod(i - 1, N)] * 0.25 + arr[i] * 0.5 + arr[(i + 1) % N] * 0.25; arr.set(t); } }
  bounds() { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < this.N; i++) { a = Math.min(a, this.x[i]); b = Math.max(b, this.x[i]); c = Math.min(c, this.z[i]); d = Math.max(d, this.z[i]); } this.box = { x0: a, x1: b, z0: c, z1: d }; }
  nearest(x, z) { let b = 0, m = 1e18; for (let i = 0; i < this.N; i++) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < m) { m = d; b = i; } } return b; }
  // 以 hint 为起点局部搜索，立交上下层不会串
  locate(x, z, hint, out) {
    const N = this.N; let b = 0, m = 1e18; const h = Math.round(hint);
    for (let j = -9; j <= 9; j++) { const i = mod(h + j, N), d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < m) { m = d; b = i; } }
    const a = this.a[b], dx = x - this.x[b], dz = z - this.z[b];
    const f = clamp((dx * Math.sin(a) + dz * Math.cos(a)) / this.step, -1, 1);
    const s = mod(b + f, N), i = Math.floor(s) % N, q = (i + 1) % N, t = s - Math.floor(s);
    const cx = lerp(this.x[i], this.x[q], t), cz = lerp(this.z[i], this.z[q], t), aa = this.a[i] + wrapA(this.a[q] - this.a[i]) * t;
    out.s = s; out.i = i; out.t = t; out.a = aa;
    out.d = -(x - cx) * Math.cos(aa) + (z - cz) * Math.sin(aa);
    out.k = lerp(this.k[i], this.k[q], t); out.hw = lerp(this.hw[i], this.hw[q], t); out.wl = lerp(this.bl[i], this.bl[q], t); out.wr = lerp(this.br[i], this.br[q], t); out.pl = out.pr = out.hw; out.ws = 0;
    const op = this.open(i); if (op) { const W = op > 0 ? this.wr : this.wl, w = lerp(W[i], W[q], t); if (op > 0) out.wr = out.pr = w; else out.wl = out.pl = w; out.ws = op; out.wt = (W[q] - W[i]) / this.step; }
    out.gap = this.gap[i]; out.ice = this.ice[i];
    const d = clamp(out.d, -out.wl - 2, out.wr + 2), rw = Math.abs(out.d) < out.hw - 0.2 ? 1 : 0;
    out.y = out.gap ? -1e3 : lerp(this.y[i], this.y[q], t) + d * lerp(this.bank[i], this.bank[q], t) + (this.ramp[q] < this.ramp[i] ? this.ramp[i] + (this.ramp[i] - this.ramp[mod(i - 1, N)]) * t : lerp(this.ramp[i], this.ramp[q], t)) * rw;
    out.onRamp = this.ramp[i] > 0.05 && rw;
    return out;
  }
  // 采样中心线上某位置（s 可为小数），d 为右向偏移
  at(s, d, out) {
    const N = this.N; s = mod(s, N); const i = Math.floor(s) % N, q = (i + 1) % N, t = s - Math.floor(s);
    const a = this.a[i] + wrapA(this.a[q] - this.a[i]) * t;
    out.a = a; out.x = lerp(this.x[i], this.x[q], t) - Math.cos(a) * d; out.z = lerp(this.z[i], this.z[q], t) + Math.sin(a) * d;
    out.y = lerp(this.y[i], this.y[q], t) + d * lerp(this.bank[i], this.bank[q], t); out.i = i;
    return out;
  }
  curv(s, a, b) { let m = 0, c = 0; for (let i = a; i <= b; i += 2) { m += this.k[mod(Math.round(s) + i, this.N)]; c++; } return m / c; }
  placeItems() {
    const N = this.N, R = rng(this.id.length * 977 + N), clear = i => { for (let j = -14; j <= 14; j++) { const q = mod(i + j, N); if (this.gap[q] || this.ramp[q] > 0 || Math.abs(j) < 5 && this.soon[q]) return false; } return true; };
    this.boxes = []; this.bolts = []; this.pads = [];
    const rows = 6;
    for (let r = 0; r < rows; r++) { let i = Math.round(N * (0.1 + r / rows * 0.95)) % N; while (!clear(i)) i = (i + 1) % N; for (const o of [-0.66, -0.22, 0.22, 0.66]) this.boxes.push({ s: i, d: o * this.hw[i] }); }
    const taken = i => this.boxes.some(b => Math.abs(wrapN(b.s - i, N)) < 10);
    let tries = 0;
    while (this.pads.length < this.def.pads && tries++ < 400) {
      const i = Math.floor(R() * N);
      if (i < 25 || i > N - 12 || !clear(i) || taken(i) || Math.abs(this.k[i]) > 0.012 || this.pads.some(p => Math.abs(wrapN(p.s - i, N)) < 50)) continue;
      this.pads.push({ s: i, d: (R() - 0.5) * this.hw[i] * 1.1 });
    }
    for (let c = 0; c < 9; c++) {
      let i = Math.round(N * (0.05 + c / 9)) % N; while (!clear(i) || taken(i)) i = (i + 1) % N;
      const side = R() < 0.5 ? -1 : 1, base = R() * 0.5;
      for (let j = 0; j < 5; j++) this.bolts.push({ s: (i + j * 3) % N, d: side * (base + j * 0.09) * this.hw[i] });
    }
    const o = {};
    for (const l of [this.boxes, this.bolts, this.pads]) for (const b of l) { this.at(b.s, b.d, o); b.x = o.x; b.y = o.y; b.z = o.z; b.a = o.a; }
  }
}
export const wrapN = (d, N) => { d = mod(d, N); return d > N / 2 ? d - N : d; };

const cache = {};
export const getTrack = i => cache[i] || (cache[i] = new Track(TRACKS[i]));
