// 美术基础：手绘贴图、墨线材质、后期描边。全部颜色直接按 sRGB 处理。
import { rng, clamp, lerp, noise2, TAU } from './util.js';
const T3 = window.THREE;
T3.ColorManagement.enabled = false;
export const col = h => new T3.Color(h);
export const FONT = '"ZCOOL QingKe HuangYou","PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';

// ————— 画笔：两头尖、中间粗的墨线 —————
class Pen {
  constructor(size, seed, tile = true) { this.S = size; this.c = document.createElement('canvas'); this.c.width = this.c.height = size; this.g = this.c.getContext('2d'); this.r = rng(seed); this.tile = tile; }
  fill(c) { this.g.fillStyle = c; this.g.fillRect(0, 0, this.S, this.S); }
  wrap(x, y, rad, fn) { const S = this.S, g = this.g; for (const ox of this.tile ? [-S, 0, S] : [0]) for (const oy of this.tile ? [-S, 0, S] : [0]) { if (x + ox + rad < 0 || x + ox - rad > S || y + oy + rad < 0 || y + oy - rad > S) continue; g.save(); g.translate(ox, oy); fn(g); g.restore(); } }
  stroke(p, w, c = '#17110f') {
    let mx = 0, my = 0, R = 0; for (const q of p) { mx += q[0]; my += q[1]; } mx /= p.length; my /= p.length; for (const q of p) R = Math.max(R, Math.hypot(q[0] - mx, q[1] - my));
    const L = [], Q = []; for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / (p.length - 1), ww = w * 0.5 * (0.15 + Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08))); const nx = -(b[1] - a[1]) / l * ww, ny = (b[0] - a[0]) / l * ww; L.push([p[i][0] + nx, p[i][1] + ny]); Q.push([p[i][0] - nx, p[i][1] - ny]); }
    const P = L.concat(Q.reverse());
    this.wrap(mx, my, R + w, g => { g.fillStyle = c; g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); });
  }
  crack(x, y, len, w, a, c, wob = 0.9) { const r = this.r, p = [[x, y]]; const n = Math.max(3, len / 12 | 0); for (let i = 0; i < n; i++) { a += (r() - 0.5) * wob; x += Math.cos(a) * len / n; y += Math.sin(a) * len / n; p.push([x, y]); if (w > 2.4 && r() < 0.22) this.crack(x, y, len * 0.35, w * 0.55, a + (r() < 0.5 ? 1 : -1) * (0.6 + r() * 0.5), c, wob); } this.stroke(p, w, c); }
  hatch(x, y, n, len, a, gap, w, c = '#17110f') { const r = this.r; for (let i = 0; i < n; i++) { const o = (i - n / 2) * gap, l = len * (0.55 + r() * 0.6), cx = x + Math.cos(a + 1.57) * o, cy = y + Math.sin(a + 1.57) * o; this.stroke([[cx - Math.cos(a) * l / 2, cy - Math.sin(a) * l / 2], [cx + (r() - 0.5) * 2, cy + (r() - 0.5) * 2], [cx + Math.cos(a) * l / 2, cy + Math.sin(a) * l / 2]], w * (0.6 + r() * 0.7), c); } }
  blob(x, y, R, c, k = 0.35) { const r = this.r, n = 11, p = []; for (let i = 0; i < n; i++) { const q = R * (1 - k + r() * k * 2), a = i / n * TAU; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } this.wrap(x, y, R * 1.5, g => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.closePath(); g.fill(); }); return p; }
  tex(rep = true) { const t = new T3.CanvasTexture(this.c); t.colorSpace = T3.NoColorSpace; if (rep) t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T3.LinearMipmapLinearFilter; return t; }
}
const grey = v => { v = Math.round(clamp(v, 0, 255)); return `rgb(${v},${v},${v})`; };

function texRoad() {
  const P = new Pen(512, 11), r = P.r, g = P.g, S = 512; P.fill(grey(196));
  for (let i = 0; i < 46; i++) P.blob(r() * S, r() * S, 18 + r() * 60, `rgba(${r() < 0.5 ? '120,108,110' : '232,222,212'},${0.12 + r() * 0.16})`);
  for (let i = 0; i < 260; i++) P.blob(r() * S, r() * S, 1 + r() * 2.2, `rgba(30,22,20,${0.25 + r() * 0.4})`);
  // 轮胎带
  for (const x of [130, 200, 312, 382]) for (let i = 0; i < 26; i++) P.stroke([[x + (r() - 0.5) * 22, r() * S], [0, 0]].map((q, k, a) => (k ? [a[0][0] + (r() - 0.5) * 5, a[0][1] + 40 + r() * 80] : q)).concat([]), 5 + r() * 7, 'rgba(40,30,34,.16)');
  // 边线与中线：掉漆的手刷漆
  const paint = (x, w, y0, y1, c) => { g.fillStyle = c; g.fillRect(x - w / 2, y0, w, y1 - y0); for (let i = 0; i < (y1 - y0) / 7; i++) P.blob(x + (r() - 0.5) * w * 1.1, y0 + r() * (y1 - y0), 1.5 + r() * 4, grey(180 + r() * 20)); };
  paint(17, 13, 0, S, '#fbf4e2'); paint(S - 17, 13, 0, S, '#fbf4e2'); paint(256, 11, 20, 150, '#ffe9ae'); paint(256, 11, 276, 406, '#ffe9ae');
  for (const x of [9, 25, S - 25, S - 9]) for (let y = 0; y < S; y += 64) P.stroke([[x, y], [x + (r() - 0.5) * 3, y + 34], [x, y + 70]], 2.6);
  const K = 'rgba(38,26,28,.82)'; for (let i = 0; i < 11; i++) P.crack(30 + r() * 450, r() * S, 40 + r() * 90, 1.9 + r() * 1.7, r() * TAU, K);
  for (let i = 0; i < 30; i++) P.crack(30 + r() * 450, r() * S, 14 + r() * 30, 1.2 + r() * 1, r() * TAU, K);
  for (let i = 0; i < 12; i++) P.hatch(40 + r() * 430, r() * S, 4 + r() * 5 | 0, 9 + r() * 13, 0.7 + (r() - 0.5) * 0.3, 4.5, 1.5, K);
  return P.tex();
}
function texRoadSnow() { // 压实雪面：四道车辙露出沥青，边上堆着松雪
  const P = new Pen(512, 13), r = P.r, g = P.g, S = 512; P.fill(grey(228)); const K = 'rgba(38,34,56,.8)';
  for (let i = 0; i < 44; i++) P.blob(r() * S, r() * S, 18 + r() * 54, `rgba(${r() < 0.5 ? '255,255,255' : '168,184,220'},${0.16 + r() * 0.2})`);
  for (const x of [120, 206, 306, 392]) { for (let y = 0; y < S; y += 16) P.blob(x + Math.sin(y / S * TAU) * 7 + (r() - 0.5) * 7, y, 17 + r() * 7, 'rgba(104,106,132,.62)', 0.28); for (let i = 0; i < 12; i++) P.stroke([[x + (r() - 0.5) * 30, r() * S]].flatMap(q => [q, [q[0] + 2, q[1] + 24 + r() * 26], [q[0], q[1] + 60 + r() * 50]]), 2 + r() * 2.4, K); for (const o of [-22, 22]) for (let y = 0; y < S; y += 64) P.stroke([[x + o + Math.sin(y / S * TAU) * 7, y], [x + o + (r() - 0.5) * 6 + Math.sin((y + 34) / S * TAU) * 7, y + 34], [x + o + Math.sin((y + 66) / S * TAU) * 7, y + 68]], 2.6 + r() * 1.6, 'rgba(38,34,56,.62)'); }
  for (let i = 0; i < 40; i++) { const x = r() < 0.5 ? r() * 66 : S - r() * 66, y = r() * S, R = 6 + r() * 14; P.blob(x + 2, y + 3, R + 2.6, 'rgba(48,46,76,.75)', 0.2); P.blob(x, y, R, '#fff', 0.2); }
  for (let i = 0; i < 16; i++) P.hatch(r() * S, r() * S, 4 + r() * 5 | 0, 10 + r() * 16, 0.7, 5, 1.6, K); for (let i = 0; i < 30; i++) P.blob(r() * S, r() * S, 1 + r() * 2.4, 'rgba(48,46,76,.5)');
  return P.tex();
}
const SIGNS_A = [
  ['旭川駅', '本日 大雪 列車遅延中', '#24345e', '#fff6df'], ['旭橋', '石狩川を渡れ', '#2f5e46', '#fff3d6'], ['旭川醤油拉麺', '湯気で前が見えない', '#e2323f', '#fff3d6'], ['氷点下41度', '明治三十五年 日本最寒記録', '#19a0c8', '#fff6df'],
  ['除雪車出動中', '抜いたら負け', '#ffc21a', '#1c1412'], ['成吉思汗', '吹雪でも外で焼く', '#b5402c', '#fff3d6'], ['企鵝散歩中', '道をゆずって下さい', '#f3e3bf', '#1c1412'], ['温泉 熱燗', '遭難前にお立寄り', '#5b3ea6', '#ffe14d'],
];
const NEON = [['居酒屋', '#e2323f', '#fff3d6'], ['焼鳥', '#ffc21a', '#1c1412'], ['拉麺', '#ff6a1f', '#fff6df'], ['炉端焼', '#17110f', '#ffb340'], ['麻雀', '#12a99b', '#fff6df'], ['酒場', '#8a2be2', '#fff0a8'], ['銭湯', '#1f7fd8', '#ffffff'], ['蟹', '#f3e3bf', '#e2323f']];
function texNeon(list = NEON) {
  const P = new Pen(1024, 83, false), g = P.g, r = P.r; list.forEach(([t, bg, fg], i) => { const x = i * 128; g.fillStyle = bg; g.fillRect(x, 0, 128, 512); g.strokeStyle = fg; g.lineWidth = 7; g.strokeRect(x + 13, 13, 102, 486); g.strokeStyle = '#17110f'; g.lineWidth = 12; g.strokeRect(x + 4, 4, 120, 504); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const n = t.length, z = n === 1 ? 104 : n === 2 ? 98 : 92; g.font = `400 ${z}px ${FONT}`; [...t].forEach((c, j) => { const y = 256 + (j - (n - 1) / 2) * (n > 2 ? 138 : 170); g.lineWidth = 14; g.strokeStyle = '#17110f'; g.strokeText(c, x + 67, y + 4); g.fillStyle = fg; g.fillText(c, x + 64, y); }); for (let q = 0; q < 3; q++) P.hatch(x + 20 + r() * 88, r() * 512, 5, 22, 0.8, 6, 2); }); return P.tex(false);
}
function texGround() {
  const P = new Pen(512, 23), r = P.r, S = 512; P.fill(grey(222));
  for (let i = 0; i < 40; i++) P.blob(r() * S, r() * S, 20 + r() * 60, `rgba(${r() < 0.5 ? '255,255,255' : '150,130,130'},${0.10 + r() * 0.14})`);
  for (let i = 0; i < 34; i++) { let x = r() * S, y = r() * S, a = (r() - 0.5) * 0.5; const p = [[x, y]]; for (let j = 0; j < 6; j++) { a += (r() - 0.5) * 0.7; x += Math.cos(a) * 16; y += Math.sin(a) * 16; p.push([x, y]); } P.stroke(p, 2.4 + r() * 2.4, 'rgba(40,24,22,.75)'); }
  for (let i = 0; i < 26; i++) { const x = r() * S, y = r() * S, R = 4 + r() * 8; P.blob(x + 1.5, y + 2, R + 2.4, '#1d1412', 0.18); P.blob(x, y, R, grey(200 + r() * 40), 0.2); P.hatch(x + R * 0.2, y + R * 0.3, 3, R, 0.8, 3, 1.3); }
  for (let i = 0; i < 150; i++) P.blob(r() * S, r() * S, 0.8 + r() * 1.6, 'rgba(40,26,22,.6)');
  return P.tex();
}
function texRock() {
  const P = new Pen(512, 37), r = P.r, S = 512, g = P.g; P.fill(grey(205));
  let y = 0; while (y < S) { const h = 18 + r() * 46; g.fillStyle = grey(170 + r() * 75); g.fillRect(0, y, S, h + 1); y += h; }
  for (let i = 0; i < 26; i++) P.blob(r() * S, r() * S, 16 + r() * 40, `rgba(${r() < 0.5 ? '255,250,240' : '110,90,96'},.16)`);
  for (let i = 0; i < 30; i++) { let x = r() * S; const yy = r() * S, p = []; let q = yy; const L = 90 + r() * 240; for (let j = 0; j <= 9; j++) { q += (r() - 0.5) * 9; p.push([x + j * L / 9, q]); } P.stroke(p, 3 + r() * 4.5); if (r() < 0.75) P.stroke(p.map(a => [a[0] + 2, a[1] + 5 + r() * 2]), 2, 'rgba(255,248,232,.75)'); }
  for (let i = 0; i < 22; i++) P.crack(r() * S, r() * S, 40 + r() * 90, 3 + r() * 3, 1.57 + (r() - 0.5) * 0.8, undefined, 0.8);
  for (let i = 0; i < 26; i++) P.hatch(r() * S, r() * S, 5 + r() * 8 | 0, 16 + r() * 26, 1.2 + (r() - 0.5) * 0.4, 6, 2);
  return P.tex();
}
function texMetal() {
  const P = new Pen(512, 41), r = P.r, S = 512, g = P.g; P.fill(grey(228));
  for (let i = 0; i < 26; i++) P.blob(r() * S, r() * S, 14 + r() * 44, `rgba(${r() < 0.6 ? '150,110,90' : '255,255,255'},${0.10 + r() * 0.18})`);
  for (let i = 0; i < 80; i++) { const x = r() * S, y = r() * S, a = -0.7 + (r() - 0.5) * 0.5, l = 8 + r() * 46; P.stroke([[x, y], [x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2 + r() * 2], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 1.2 + r() * 1.8, r() < 0.5 ? 'rgba(255,255,255,.85)' : 'rgba(40,28,26,.6)'); }
  for (const v of [0, 256]) { for (let k = 0; k < S; k += 128) { P.stroke([[k, v + 3], [k + 66, v + 3 + (r() - 0.5) * 3], [k + 134, v + 3]], 5); P.stroke([[v + 3, k], [v + 3 + (r() - 0.5) * 3, k + 66], [v + 3, k + 134]], 5); P.stroke([[k, v + 9], [k + 66, v + 9], [k + 134, v + 9]], 2.4, 'rgba(255,255,255,.7)'); } }
  for (const a of [0, 256]) for (const b of [0, 256]) for (const c of [26, 128, 230]) for (const [x, y] of [[a + c, b + 24], [a + 24, b + c]]) { P.blob(x + 1, y + 2, 6.5, '#1d1512', 0.05); P.blob(x, y, 4.4, '#efe8dc', 0.05); }
  for (let i = 0; i < 16; i++) { const x = r() * S, y = r() * S; P.hatch(x, y, 5 + r() * 6 | 0, 16 + r() * 26, 0.8, 6, 1.9); }
  for (let i = 0; i < 9; i++) { const x = r() * S, y = r() * S; for (let j = 0; j < 4; j++) P.stroke([[x + j * 6, y], [x + j * 6 + 1, y + 16 + r() * 30], [x + j * 6, y + 40 + r() * 50]], 3 + r() * 3, 'rgba(120,64,38,.5)'); }
  return P.tex();
}
function texSheet() {
  const P = new Pen(512, 53), r = P.r, S = 512, g = P.g; P.fill(grey(225));
  for (let x = 0; x < S; x += 32) { g.fillStyle = 'rgba(70,50,50,.24)'; g.fillRect(x + 18, 0, 11, S); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 4, 0, 5, S); for (let y = 0; y < S; y += 128) P.stroke([[x + 29, y], [x + 29 + (r() - 0.5) * 3, y + 64], [x + 29, y + 136]], 3.4 + r() * 2); }
  for (let i = 0; i < 26; i++) { const x = r() * S, y = r() < 0.6 ? S - 120 + r() * 60 : r() * S; P.stroke([[x, y], [x + 2, y + 40], [x, y + 60 + r() * 60]], 7 + r() * 9, 'rgba(140,72,40,.38)'); }
  P.stroke([[-20, 10], [128, 7], [256, 12], [400, 8], [532, 10]], 11); P.stroke([[-20, 500], [128, 504], [256, 498], [400, 503], [532, 500]], 13);
  for (let x = 14; x < S; x += 64) for (const y of [30, 256, 478]) { P.blob(x + 1, y + 2, 6.5, '#1d1512', 0.05); P.blob(x, y, 4, '#f5eee0', 0.05); }
  for (let i = 0; i < 12; i++) P.hatch(r() * S, r() * S, 7, 22 + r() * 22, 0.8, 7, 2.2); for (let i = 0; i < 7; i++) P.crack(r() * S, r() * S, 40 + r() * 60, 3.5, r() * TAU);
  return P.tex();
}
const SIGNS = [
  ['二手轮胎', '只炸过一次', '#ffc21a', '#1c1412'], ['胖姐机油', '喝了上头·请勿饮用', '#e2323f', '#fff3d6'], ['前方急弯', '遗嘱请提前备好', '#12a99b', '#fff3d6'], ['诚聘拆车工', '先从你这台拆起', '#f3e3bf', '#1c1412'],
  ['无事故 0 天', '刚擦掉重写的', '#ff6a1f', '#1c1412'], ['老板跑路价', '氮气买一罐炸一罐', '#5b3ea6', '#ffe14d'], ['加油站', '没有油 有枪', '#2b2f38', '#19e0c8'], ['终点快到了', '骗你的 还有两圈', '#d9f04a', '#1c1412'],
];
function texSigns(list = SIGNS) {
  const P = new Pen(1024, 67, false), g = P.g, r = P.r;
  list.forEach(([a, b, bg, fg], i) => {
    const x = (i % 2) * 512, y = (i >> 1) * 256; g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip(); g.fillStyle = bg; g.fillRect(x, y, 512, 256);
    for (let q = 0; q < 14; q++) P.blob(x + r() * 512, y + r() * 256, 20 + r() * 50, `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},.07)`);
    g.fillStyle = fg; g.globalAlpha = 0.14; for (let u = 0; u < 512; u += 16) for (let v = 0; v < 256; v += 16) { const R = 7 * (u / 512); g.beginPath(); g.arc(x + u, y + v + (u / 16 % 2) * 8, R, 0, TAU); g.fill(); } g.globalAlpha = 1;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(x + 256, y + 104); g.rotate((r() - 0.5) * 0.06); g.font = `400 ${a.length > 5 ? 78 : a.length > 4 ? 92 : 112}px ${FONT}`; g.lineJoin = 'round';
    g.lineWidth = 16; g.strokeStyle = fg === '#1c1412' ? '#fff6df' : '#17110f'; g.strokeText(a, 5, 6); g.fillStyle = fg; g.fillText(a, 0, 0);
    g.font = `400 40px ${FONT}`; g.lineWidth = 8; g.strokeText(b, 0, 92); g.fillText(b, 0, 92); g.restore();
    g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip(); for (let q = 0; q < 6; q++) P.crack(x + r() * 512, y + r() * 256, 40 + r() * 90, 3.5, r() * TAU); for (let q = 0; q < 5; q++) P.hatch(x + r() * 512, y + (r() < 0.5 ? 20 : 236), 9, 34, 0.8, 7, 2.4);
    g.strokeStyle = '#17110f'; g.lineWidth = 16; g.strokeRect(x + 4, y + 4, 504, 248); g.restore();
  });
  return P.tex(false);
}
// 粒子图集 4×4：0 烟团 1 尘 2 火星 3 火焰 4 星爆 5 碎片 6 胶滴 7 闪电 8 环 9 雪/灰
function texFx() {
  const P = new Pen(1024, 71, false), g = P.g, r = P.r, cell = i => [128 + (i % 4) * 256, 128 + (i >> 2) * 256];
  const puff = (i, R, lo) => { const [x, y] = cell(i), c = []; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; c.push([x + Math.cos(a) * R * 0.52, y + Math.sin(a) * R * 0.52, R * (0.46 + r() * 0.14)]); } g.fillStyle = '#17110f'; for (const q of c) { g.beginPath(); g.arc(q[0], q[1], q[2] + 7, 0, TAU); g.fill(); } g.fillStyle = lo; for (const q of c) { g.beginPath(); g.arc(q[0], q[1], q[2], 0, TAU); g.fill(); } g.beginPath(); g.arc(x, y, R * 0.6, 0, TAU); g.fill(); g.fillStyle = '#fff'; for (const q of c) { g.beginPath(); g.arc(q[0] - 9, q[1] - 13, q[2] * 0.74, 0, TAU); g.fill(); } g.beginPath(); g.arc(x - 8, y - 12, R * 0.5, 0, TAU); g.fill(); for (let k = 0; k < 3; k++) { const q = c[k * 2]; g.strokeStyle = '#17110f'; g.lineWidth = 5; g.beginPath(); g.arc(q[0], q[1], q[2] * 0.8, 0.3, 1.5); g.stroke(); } };
  puff(0, 86, '#b9b2b2'); puff(1, 74, '#c9bba8');
  const star = (i, n, R, q, fill, core) => { const [x, y] = cell(i); for (const [m, c] of [[1.13, '#17110f'], [1, fill], [0.55, core]]) { g.fillStyle = c; g.beginPath(); for (let k = 0; k < n * 2; k++) { const a = k / (n * 2) * TAU, d = (k % 2 ? q : 1) * R * m; g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.fill(); } };
  star(2, 4, 100, 0.2, '#fff', '#fff'); star(4, 11, 104, 0.6, '#fff', '#fff6b0');
  { const [x, y] = cell(3); for (const [m, c] of [[1.12, '#17110f'], [1, '#e8e8e8'], [0.62, '#ffffff']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - 112 * m); g.bezierCurveTo(x + 40 * m, y - 40, x + 82 * m, y - 6, x + 66 * m, y + 46 * m); g.bezierCurveTo(x + 50 * m, y + 96 * m, x - 50 * m, y + 96 * m, x - 66 * m, y + 46 * m); g.bezierCurveTo(x - 80 * m, y, x - 26 * m, y - 24, x, y - 112 * m); g.fill(); } }
  { const [x, y] = cell(5); g.save(); g.translate(x, y); g.rotate(0.4); g.fillStyle = '#17110f'; g.fillRect(-62, -44, 124, 88); g.fillStyle = '#fff'; g.fillRect(-50, -32, 100, 64); g.restore(); P.hatch(x, y, 5, 50, 0.8, 11, 5); }
  { const [x, y] = cell(6); g.fillStyle = '#17110f'; g.beginPath(); g.arc(x, y, 82, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 70, 0, TAU); g.fill(); g.fillStyle = '#cfcfcf'; g.beginPath(); g.arc(x + 12, y + 14, 52, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 6, y - 6, 52, 0, TAU); g.fill(); }
  { const [x, y] = cell(7); for (const [w, c] of [[34, '#17110f'], [18, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(x + 30, y - 100); g.lineTo(x - 26, y - 8); g.lineTo(x + 22, y - 8); g.lineTo(x - 30, y + 100); g.stroke(); } }
  { const [x, y] = cell(8); g.strokeStyle = '#17110f'; g.lineWidth = 34; g.beginPath(); g.arc(x, y, 88, 0, TAU); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 18; g.stroke(); }
  { const [x, y] = cell(9); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 60, 0, TAU); g.fill(); }
  { const [x, y] = cell(10); g.fillStyle = '#17110f'; g.fillRect(x - 70, y - 42, 140, 84); g.fillStyle = '#fff'; g.fillRect(x - 60, y - 32, 120, 64); } // 彩纸
  { const [x, y] = cell(11); for (const [m, c] of [[1.18, '#17110f'], [1, '#fff']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - 20 * m, y - 92 * m); g.lineTo(x + 58 * m, y + 20 * m); g.lineTo(x + 6 * m, y + 88 * m); g.lineTo(x - 58 * m, y + 34 * m); g.closePath(); g.fill(); } } // 冰碴
  { const [x, y] = cell(12); g.fillStyle = '#17110f'; g.fillRect(x - 96, y - 54, 192, 108); g.fillStyle = '#fff'; g.fillRect(x - 86, y - 44, 172, 88); g.strokeStyle = '#17110f'; g.lineWidth = 9; g.strokeRect(x - 70, y - 30, 140, 60); g.beginPath(); g.arc(x, y, 20, 0, TAU); g.stroke(); } // 钞票
  return P.tex(false);
}
function texCrate() {
  const P = new Pen(256, 79, false), g = P.g; P.fill('#ffffff'); g.fillStyle = '#cfc6b8'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; g.fillRect(26, 26, 204, 204);
  g.strokeStyle = '#17110f'; g.lineWidth = 12; g.strokeRect(6, 6, 244, 244); g.lineWidth = 7; g.strokeRect(28, 28, 200, 200);
  g.font = `400 190px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 22; g.lineJoin = 'round'; g.strokeText('？', 128, 138); g.fillStyle = '#ffc21a'; g.fillText('？', 128, 138);
  for (const [x, y] of [[17, 17], [239, 17], [17, 239], [239, 239]]) P.blob(x, y, 6, '#17110f', 0.05); P.hatch(200, 200, 7, 40, 0.8, 8, 3); P.hatch(56, 60, 5, 26, 0.8, 8, 3); return P.tex(false);
}

// 漫画拟声字：4×2 图集
export const WORDS = ['轰！', '砰！', '哐！', '嗖！', '咔嚓！', '啪叽！', '换！', '炸！'];
export function texWords() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), r = rng(311), S = [['#ff5a1f', '#ffe14d'], ['#e2323f', '#fff3d6'], ['#ffc21a', '#ffffff'], ['#1fb5ff', '#ffffff'], ['#dff4ff', '#1f7fd8'], ['#c6e03a', '#ffffff'], ['#b05cff', '#ffffff'], ['#e2323f', '#ffc21a']]; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  WORDS.forEach((t, i) => { const x = 128 + (i % 4) * 256, y = 128 + (i >> 2) * 256, n = 13, p = []; for (let k = 0; k < n * 2; k++) { const a = k / (n * 2) * TAU, d = (k % 2 ? 78 : 112 + r() * 14); p.push([Math.cos(a) * d, Math.sin(a) * d * 0.86]); } g.save(); g.translate(x, y); g.rotate(-0.1); const path = m => { g.beginPath(); p.forEach((q, k) => g[k ? 'lineTo' : 'moveTo'](q[0] * m, q[1] * m)); g.closePath(); }; g.fillStyle = '#17110f'; path(1); g.fill(); g.fillStyle = S[i][0]; path(0.9); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; path(0.66); g.fill(); g.font = `400 ${t.length > 2 ? 74 : 96}px ${FONT}`; g.lineWidth = 22; g.strokeStyle = '#17110f'; g.strokeText(t, 4, 6); g.fillStyle = S[i][1]; g.fillText(t, 0, 0); g.restore(); });
  const t = new T3.CanvasTexture(c); t.colorSpace = T3.NoColorSpace; t.anisotropy = 4; return t;
}

let TX = null;
let SX = null;
export const cityTextures = d => ({ signs: texSigns(d.signs), neon: texNeon(d.neon) });
export const signText = d => (d.snow ? [SIGNS_A, NEON] : [d.signs || [], d.neon || []]).flat(2).filter(t => t[0] !== '#').join('') + (d.banner || '废铁狂飙');
export const freshSigns = d => (d.snow ? { signs: texSigns(SIGNS_A), neon: texNeon() } : d.signs ? cityTextures(d) : null);
export const snowTextures = () => SX || (SX = { road: texRoadSnow(), signs: texSigns(SIGNS_A), neon: texNeon() });
export const textures = () => TX || (TX = { road: texRoad(), ground: texGround(), rock: texRock(), metal: texMetal(), sheet: texSheet(), signs: texSigns(), fx: texFx(), crate: texCrate() });

// ————— 墨线材质 —————
export const U = { // 全局共享 uniform
  uSun: { value: new T3.Vector3(0.4, 0.7, 0.4).normalize() }, uLit: { value: col(0xffffff) }, uShade: { value: col(0x776688) }, uFog: { value: col(0xffcc99) }, uFogR: { value: new T3.Vector2(100, 600) }, uT: { value: 0 }, uNight: { value: 0 }, uSkyT: { value: col(0x88aacc) }, uSkyL: { value: col(0xffddaa) },
};
const VS = `
varying vec3 vN, vW, vC; varying vec2 vUv;
void main(){
  vec4 p = vec4(position, 1.0); vec3 n = normal; vC = vec3(1.0);
  #ifdef USE_COLOR
  vC = color;
  #endif
  #ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
  #endif
  p = modelMatrix * p; vN = mat3(modelMatrix) * n; vW = p.xyz; vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const FS = `
uniform sampler2D map, map2; uniform vec3 uSun, uLit, uShade, uFog, uTint; uniform vec2 uFogR; uniform float uT, uId, uCrease, uGlow, uScale, uHatch, uNight, uFlash, uEm;
varying vec3 vN, vW, vC; varying vec2 vUv;
float line(float v, float w){ float f = abs(fract(v) - 0.5); float a = fwidth(v) * 0.9 + 0.001; return 1.0 - smoothstep(w - a, w + a, f); }
void main(){
  vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  vec3 tx = vec3(1.0);
  #ifdef TRI
    vec3 q = vW * uScale, w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
    vec3 side = texture2D(map, q.zy).rgb * w.x + texture2D(map, q.xy).rgb * w.z;
    tx = side + texture2D(map2, q.xz).rgb * w.y;
  #else
    #ifdef TEX
    tx = texture2D(map, vUv).rgb;
    #endif
  #endif
  vec3 base = vC * uTint * tx * 1.16; float gw = uGlow;
  #ifdef EMIS
  float em = texture2D(map2, vUv).r; base = mix(base, tx * 1.16, em); gw = max(gw, em * uEm);
  #endif
  float dist = length(vW - cameraPosition);
  float l = dot(n, uSun), nz = (tx.g - 0.8) * 0.22;
  float lit = smoothstep(0.0, 0.05, l - 0.08 + nz), hi = smoothstep(0.0, 0.05, l - 0.72 + nz);
  float flatl = 0.93 + 0.14 * n.y;
  vec3 c = base * mix(uShade, uLit, lit) * (1.0 + 0.16 * hi) * flatl;
  // 阴影里的排线：世界坐标，随距离换档，线宽在屏幕上保持稳定
  float lod = max(0.0, log2(dist / 9.0)), fl = floor(lod), fr = lod - fl;
  float hc = (vW.x + vW.z * 0.62 + vW.y * 1.15) * 2.6;
  float h = mix(line(hc / exp2(fl), 0.13), line(hc / exp2(fl + 1.0), 0.13), fr);
  c *= 1.0 - h * (1.0 - lit) * uHatch * 0.42 * (1.0 - smoothstep(60.0, 170.0, dist));
  vec3 v = normalize(cameraPosition - vW);
  float rim = smoothstep(0.62, 0.68, 1.0 - max(0.0, dot(n, v))) * lit;
  c += base * rim * 0.22 * uCrease;
  c = mix(c, base * 1.25, gw); c = mix(c, vec3(1.0, 0.95, 0.8), uFlash);
  float f = smoothstep(uFogR.x, uFogR.y, dist); f = mix(f, floor(f * 6.0 + 0.5) / 6.0, 0.55);
  c = mix(c, uFog, f * (1.0 - gw * 0.55));
  gl_FragColor = vec4(c, clamp(uId + dot(n, vec3(0.13, 0.21, 0.17)) * uCrease, 0.02, 0.98));
}`;
let idSeq = 0;
export function ink({ map, map2, tri, tint = 0xffffff, crease = 1, glow = 0, scale = 0.06, hatch = 1, colors = true, side = T3.FrontSide, id, em } = {}) {
  const tx = textures(), defines = {}; if (tri) defines.TRI = 1; else if (map) defines.TEX = 1; if (em) defines.EMIS = 1;
  idSeq = (idSeq + 0.37) % 1;
  return new T3.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, defines, vertexColors: colors, side,
    uniforms: { ...U, map: { value: map || tx.metal }, map2: { value: map2 || map || tx.ground }, uTint: { value: col(tint) }, uId: { value: id ?? 0.3 + idSeq * 0.4 }, uCrease: { value: crease }, uGlow: { value: glow }, uScale: { value: scale }, uHatch: { value: hatch }, uFlash: { value: 0 }, uEm: { value: em || 0 } },
  });
}
// 透明叠加（保留 alpha 里的描边 id）
export function overlay(fs, uniforms = {}, opt = {}) {
  return new T3.ShaderMaterial({ vertexShader: VS, fragmentShader: `uniform vec3 uFog; uniform vec2 uFogR; uniform float uT; varying vec3 vN, vW, vC; varying vec2 vUv;\n` + fs, uniforms: { ...U, ...uniforms }, transparent: true, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.SrcAlphaFactor, blendDst: T3.OneMinusSrcAlphaFactor, blendSrcAlpha: T3.ZeroFactor, blendDstAlpha: T3.OneFactor, vertexColors: false, ...opt });
}

// ————— 天空 —————
export function makeSky(pal, night, plain, moon) {
  const m = new T3.ShaderMaterial({
    side: T3.BackSide, depthWrite: false, depthTest: false,
    uniforms: { ...U, a: { value: col(pal.skyTop) }, b: { value: col(pal.skyMid) }, c: { value: col(pal.skyLow) }, cl: { value: col(pal.cloud) }, cs: { value: col(pal.cloudShade) }, plain: { value: plain ? 1 : 0 }, moon: { value: moon ? 1 : 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 a,b,c,cl,cs,uSun; uniform float uT,uNight,plain,moon; varying vec3 d;
    float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fb(vec2 p){ return n(p)*0.5+n(p*2.1+3.1)*0.27+n(p*4.3+7.7)*0.15+n(p*8.9)*0.08; }
    void main(){ vec3 v=normalize(d); float y=v.y;
      float g = floor(clamp(y*1.7+0.06,0.0,1.0)*9.0+n(v.xz*9.0)*0.8)/9.0;
      vec3 k = g<0.34 ? mix(c,b,g/0.34) : mix(b,a,(g-0.34)/0.66);
      // 大月亮：带环的残破行星
      vec3 md = normalize(vec3(-0.55,0.30,0.78)); vec3 mx = normalize(cross(md,vec3(0,1,0))), my = cross(mx,md); vec2 mp = vec2(dot(v,mx),dot(v,my))/max(0.05,dot(v,md))/0.21;
      if(plain<0.5 && dot(v,md)>0.0){ float r=length(mp); vec2 rp = vec2(mp.x*0.94+mp.y*0.34, (mp.y*0.94-mp.x*0.34)*3.6); float rr=length(rp);
        bool ringF = rr>1.42 && rr<2.02; bool front = (mp.y*0.94-mp.x*0.34)<0.0;
        if(r<1.0){ float sh = step(0.12, dot(vec3(mp,sqrt(max(0.0,1.0-r*r))), normalize(vec3(0.5,0.45,0.5))) + (n(mp*7.0)-0.5)*0.25); vec3 mc = mix(mix(a,b,0.45), mix(b,vec3(1.0),0.45), sh); float cr = n(mp*4.6+2.0); mc *= cr>0.68?0.84:1.0; mc = mix(mc, vec3(0.09,0.07,0.08), smoothstep(0.013,0.004,abs(cr-0.68))*0.8); mc = mix(mc, vec3(0.09,0.07,0.08), smoothstep(0.965,0.985,r)); k = mc; }
        if(ringF && (front || r>1.0)){ float e = min(abs(rr-1.42),min(abs(rr-2.02),abs(rr-1.72))); k = mix(mix(b,vec3(1.0),0.3), vec3(0.09,0.07,0.08), smoothstep(0.05,0.03,e)); } }
      if(moon>0.5){ vec3 qd = normalize(vec3(0.42,0.34,0.84)); float r = acos(clamp(dot(v,qd),-1.0,1.0))/0.085; if(r<1.0){ float cr = n(v.xy*46.0+2.0); k = mix(vec3(1.0,0.97,0.84), vec3(0.86,0.84,0.78), step(0.6,cr)); k = mix(k, vec3(0.09,0.07,0.10), smoothstep(0.93,0.97,r)); } else k += vec3(0.16,0.17,0.2)*(r<1.5?0.8:r<2.3?0.45:r<3.4?0.2:0.0); }
      if((plain<0.5||moon>0.5) && uNight>0.5){ vec2 sp = v.xz/(abs(y)+0.35)*26.0; float s=h(floor(sp)); vec2 f=fract(sp)-0.5; if(s>0.93 && y>0.05) k=mix(k,vec3(1.0,0.95,0.85),step(length(f),0.07+0.12*fract(s*77.0))); }
      vec2 p = v.xz/(max(y,0.0)+0.22)*1.15 + vec2(uT*0.006,0.0); float f = fb(p*vec2(1.0,1.6)); float m = smoothstep(0.02,0.16,y)*(1.0-smoothstep(0.75,0.95,y));
      float t = mix(0.75,0.52,m); if(f>t && y>0.004){ float s2 = fb(p*vec2(1.0,1.6)+vec2(0.10,0.13)); vec3 cc = s2>t+0.02 ? cs : cl; float hl = step(0.5,fract((p.x+p.y*0.6)*24.0)); cc = s2>t+0.02 ? mix(cc, cc*0.82, hl*0.7) : cc; k = mix(cc, vec3(0.10,0.07,0.08), smoothstep(0.014,0.007,f-t)*0.9); k = mix(k, c, (1.0-m)*0.5); }
      gl_FragColor=vec4(k,0.5); }`,
  });
  const s = new T3.Mesh(new T3.IcosahedronGeometry(10, 3), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

// ————— 后期：由深度和 id 提取墨线，再叠速度线、网点、暗角 —————
export class Post {
  constructor(renderer) {
    this.r = renderer; this.w = this.h = 0;
    this.u = { tC: { value: null }, tD: { value: null }, res: { value: new T3.Vector2() }, nf: { value: new T3.Vector2(0.3, 1500) }, spd: { value: 0 }, t: { value: 0 }, fog: U.uFog, hurt: { value: 0 }, dust: { value: 0 }, emp: { value: 0 }, dark: { value: 0 }, ctr: { value: new T3.Vector2(0.5, 0.52) }, wipe: { value: 0 }, imp: { value: 0 }, flash: { value: new T3.Vector4(1, 0.8, 0.5, 0) } };
    this.mat = new T3.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D tC, tD; uniform vec2 res, nf, ctr; uniform float spd, t, hurt, dust, emp, dark, wipe, imp; uniform vec4 flash; uniform vec3 fog; varying vec2 v;
      float iz(vec2 u){ return (1.0 - texture2D(tD,u).x * (nf.y - nf.x) / nf.y) / nf.x; }
      float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec2 px = 1.0/res; vec2 u = v;
        if(emp>0.0){ float b = floor(v.y*46.0); u.x += (h(vec2(b,floor(t*22.0)))-0.5)*0.03*emp*step(0.72,h(vec2(b*1.7,floor(t*14.0)))); }
        vec2 wob = (vec2(n(u*res/26.0), n(u*res/26.0+31.0))-0.5)*1.5*px*res.y/780.0;
        vec2 q = u + wob; float c0 = iz(q); float wd = res.y/620.0 * mix(0.75,1.35,smoothstep(0.004,0.08,c0)); vec2 o = px*wd;
        float l=iz(q-vec2(o.x,0)), r=iz(q+vec2(o.x,0)), a=iz(q+vec2(0,o.y)), b=iz(q-vec2(0,o.y));
        float e = (abs(l+r-2.0*c0)+abs(a+b-2.0*c0))/max(c0,0.0007);
        vec4 m = texture2D(tC,u); float i0 = texture2D(tC,q).a;
        vec4 i4 = vec4(texture2D(tC,q-vec2(o.x,0)).a,texture2D(tC,q+vec2(o.x,0)).a,texture2D(tC,q+vec2(0,o.y)).a,texture2D(tC,q-vec2(0,o.y)).a);
        float ie = dot(abs(i4-i0),vec4(1.0));
        float far = smoothstep(0.0035,0.011,c0);
        float ed = max(smoothstep(0.05,0.13,e), smoothstep(0.09,0.17,ie)*far);
        // 轻量抗锯齿
        vec3 c = m.rgb*0.5 + (texture2D(tC,u+px*vec2(0.6,0.25)).rgb+texture2D(tC,u-px*vec2(0.6,0.25)).rgb+texture2D(tC,u+px*vec2(-0.25,0.6)).rgb+texture2D(tC,u-px*vec2(-0.25,0.6)).rgb)*0.125;
        if(spd>0.3){ vec2 cd = (v-ctr)*dot(v-ctr,v-ctr)*0.024*spd; c.r = mix(c.r, texture2D(tC,u-cd).r, 0.85); c.b = mix(c.b, texture2D(tC,u+cd).b, 0.85); }
        c = mix(c, vec3(0.085,0.06,0.06), ed*mix(0.35,0.97,far));
        // 饱和度与对比
        float g = dot(c,vec3(0.3,0.59,0.11)); c = mix(vec3(g),c,1.16); c = (c-0.5)*1.07+0.5;
        vec2 d = v-ctr; d.x *= res.x/res.y; float rad = length(d);
        if(spd>0.01){ float an = atan(d.y,d.x)*26.0; float k = floor(an), fr = fract(an)-0.5; float s = h(vec2(k,floor(t*17.0))); float st = 0.86 - spd*0.42 + s*0.42; float ln = step(st,rad)*step(abs(fr),(rad-st)*0.62)*step(0.42,s); c = mix(c, s>0.72?vec3(0.085,0.06,0.06):vec3(1.0,0.97,0.88), ln*min(1.0,spd*1.3)); }
        // 漫画网点压暗四角
        float vg = smoothstep(0.86,1.5,rad*(1.0+dark)) ; vec2 gp = mat2(0.707,-0.707,0.707,0.707)*(v*res)/(res.y/95.0); float dt = length(fract(gp)-0.5); c = mix(c, c*0.7, step(dt, vg*0.6));
        if(dust>0.0){ float f1 = n(v*vec2(5.0,3.0)+vec2(t*1.6,t*0.3))*0.6+n(v*vec2(13.0,8.0)+vec2(t*3.0,-t))*0.4; float dm = step(1.0-dust*0.78, f1+0.16*(1.0-rad)); float de = smoothstep(0.03,0.0,abs(f1+0.16*(1.0-rad)-(1.0-dust*0.78))); c = mix(c, vec3(0.86,0.62,0.36)*(0.8+0.3*f1), dm*0.94); c = mix(c, vec3(0.1,0.07,0.06), de*0.8); }
        c = mix(c, vec3(0.9,0.16,0.12), hurt*smoothstep(0.35,1.1,rad)*0.75);
        c = mix(c, flash.rgb, flash.a*(0.35+0.65*smoothstep(1.1,0.2,rad)));
        if(imp>0.0){ float lu = dot(c,vec3(0.3,0.59,0.11)); float an2 = atan(d.y,d.x)*21.0, s3 = h(vec2(floor(an2),floor(t*30.0))); float bk = step(0.40+0.12*sin(rad*9.0), lu); bk = mix(bk, 0.0, step(0.34+s3*0.4,rad)*step(abs(fract(an2)-0.5),0.34)*step(0.35,s3)); c = mix(c, mix(vec3(0.09,0.06,0.07), vec3(1.0,0.93,0.74), bk), imp); }
        c += (h(v*res*0.5+t)-0.5)*0.035;
        gl_FragColor = vec4(c,1.0); }`,
    });
    this.scene = new T3.Scene(); this.cam = new T3.Camera(); const q = new T3.Mesh(new T3.PlaneGeometry(2, 2), this.mat); q.frustumCulled = false; this.scene.add(q);
  }
  size(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); }
    this.rt = new T3.WebGLRenderTarget(w, h, { minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, depthBuffer: true });
    this.rt.depthTexture = new T3.DepthTexture(w, h, T3.UnsignedIntType); this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = T3.NearestFilter;
    this.u.tC.value = this.rt.texture; this.u.tD.value = this.rt.depthTexture; this.u.res.value.set(w, h);
  }
  render(scene, cam, t) { this.u.t.value = t % 97; this.u.nf.value.set(cam.near, cam.far); this.r.setRenderTarget(this.rt); this.r.render(scene, cam); this.r.setRenderTarget(null); this.r.render(this.scene, this.cam); }
}

// ————— 合并几何体的小工具 —————
const M = new T3.Matrix4(), Qt = new T3.Quaternion(), Eu = new T3.Euler(), V = new T3.Vector3(), Nm = new T3.Matrix3(), Sc = new T3.Vector3(), Pv = new T3.Vector3();
export const mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T3.Matrix4().compose(new T3.Vector3(x, y, z), new T3.Quaternion().setFromEuler(new T3.Euler(rx, ry, rz, 'YXZ')), new T3.Vector3(sx, sy, sz));
const gc = {};
const geo = (k, f) => gc[k] || (gc[k] = f());
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.ix = []; this.base = null; }
  at(m) { this.base = m; return this; }
  vert(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c.r, c.g, c.b); return this.p.length / 3 - 1; }
  add(g, m, c, us = 1, vs = 1, topShade = 1) {
    const mm = this.base ? M.copy(this.base).multiply(m) : M.copy(m); Nm.getNormalMatrix(mm); const flip = mm.determinant() < 0, P = g.attributes.position, N = g.attributes.normal, W = g.attributes.uv, o = this.p.length / 3; if (typeof c === 'number') c = col(c);
    for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(mm); this.p.push(V.x, V.y, V.z); V.fromBufferAttribute(N, i).applyMatrix3(Nm).normalize(); this.n.push(V.x, V.y, V.z); this.u.push(W ? W.getX(i) * us : 0, W ? W.getY(i) * vs : 0); this.c.push(c.r, c.g, c.b); }
    const I = g.index; const n = I ? I.count : P.count; for (let i = 0; i < n; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; flip ? this.ix.push(o + a, o + d, o + b) : this.ix.push(o + a, o + b, o + d); }
    return this;
  }
  // 盒子：可收窄顶面（tx, tz 为顶面缩放），uv 按尺寸铺
  box(w, h, d, x, y, z, c, o = {}) {
    const { rx = 0, ry = 0, rz = 0, tx = 1, tz = 1, sx = 0, sz = 0, uv = 0.16 } = o; const g = new T3.BoxGeometry(w, h, d).toNonIndexed(), P = g.attributes.position, W = g.attributes.uv;
    for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) { P.setX(i, P.getX(i) * tx + sx); P.setZ(i, P.getZ(i) * tz + sz); }
    g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)); const k = ax > ay && ax > az ? [P.getZ(i), P.getY(i)] : ay > az ? [P.getX(i), P.getZ(i)] : [P.getX(i), P.getY(i)]; W.setXY(i, k[0] * uv + x * 0.03 + 0.1, k[1] * uv + z * 0.05 + 0.1); }
    this.add(g, mat(x, y, z, rx, ry, rz), c); g.dispose(); return this;
  }
  cyl(r1, r2, h, x, y, z, c, o = {}) { const { rx = 0, ry = 0, rz = 0, seg = 10, open = false } = o; this.add(geo(`c${r1.toFixed(3)},${r2.toFixed(3)},${h.toFixed(2)},${seg},${open}`, () => new T3.CylinderGeometry(r1, r2, h, seg, 1, open)), mat(x, y, z, rx, ry, rz), c, Math.max(0.3, r2 * 1.2), h * 0.18); return this; }
  ball(r, x, y, z, c, o = {}) { const { sx = 1, sy = 1, sz = 1, d = 1, rx = 0, ry = 0, rz = 0 } = o; this.add(geo('b' + d, () => new T3.IcosahedronGeometry(1, d)), mat(x, y, z, rx, ry, rz, r * sx, r * sy, r * sz), c, 0.6, 0.6); return this; }
  tor(R, r, x, y, z, c, o = {}) { const { rx = 0, ry = 0, rz = 0, seg = 14, arc = TAU } = o; this.add(geo(`t${R.toFixed(2)},${r.toFixed(2)},${seg},${arc.toFixed(2)}`, () => new T3.TorusGeometry(R, r, 6, seg, arc)), mat(x, y, z, rx, ry, rz), c, 2, 0.5); return this; }
  // 从 a 到 b 的管子
  rod(a, b, r, c, seg = 6, r2 = r) { const A = new T3.Vector3(...a), B = new T3.Vector3(...b), L = A.distanceTo(B); Qt.setFromUnitVectors(new T3.Vector3(0, 1, 0), B.clone().sub(A).normalize()); const m = new T3.Matrix4().compose(A.add(B).multiplyScalar(0.5), Qt, Sc.set(r, L, r)); this.add(geo(`r${seg},${(r2 / r).toFixed(2)}`, () => new T3.CylinderGeometry(r2 / r, 1, 1, seg)), m, c, 0.4, Math.max(0.3, L * 0.15)); return this; }
  quad(a, b, c2, d, c, uv = [0, 0, 1, 0, 1, 1, 0, 1]) { if (this.base) { const f = q => { V.set(q[0], q[1], q[2]).applyMatrix4(this.base); return [V.x, V.y, V.z]; }; a = f(a); b = f(b); c2 = f(c2); d = f(d); } const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (typeof c === 'number') c = col(c); const o = this.p.length / 3; [a, b, c2, d].forEach((q, i) => this.vert(q[0], q[1], q[2], nx, ny, nz, uv[i * 2], uv[i * 2 + 1], c)); this.ix.push(o, o + 1, o + 2, o, o + 2, o + 3); return this; }
  build() { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T3.Float32BufferAttribute(this.c, 3)); g.setIndex(this.p.length / 3 > 65535 ? new T3.Uint32BufferAttribute(this.ix, 1) : new T3.Uint16BufferAttribute(this.ix, 1)); g.computeBoundingSphere(); return g; }
  get empty() { return !this.p.length; }
}
