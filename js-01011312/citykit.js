// 城市地图的公用零件：带亮灯窗户的外墙、沿街排布、护栏、河面、灯牌、雨和花瓣、隧道
import { rng, clamp, lerp, smooth, mod, noise2, TAU } from './util.js';
import { Geo, ink, overlay, textures, U, col, mat } from './art.js';
import { polyDist } from './world.js';
const T3 = window.THREE; export const INK = 0x241b1c, WHITE = 0xffffff, STEEL = 0x8d8a92;

// ————— 外墙贴图：8×8 个窗格一张，另配一张亮灯遮罩 —————
export const CELL = { glass: [3.4, 3.5], flat: [3.0, 3.0], stone: [3.0, 4.2], wood: [2.6, 3.1], brick: [2.9, 3.7] };
export function faceTex(style, lit) {
  const S = 512, C = 64, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, a = mk(), b = mk(), g = a.getContext('2d'), e = b.getContext('2d'), r = rng(900 + style.length * 31 + style.charCodeAt(0)), box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, L = '#1b1416'; e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  const warm = ['#ffd98a', '#ffc25e', '#ffe9b8', '#ffb04a', '#bfe6f2'], cool = ['#ffe6a0', '#9fdcff', '#d8f2ff', '#ffcf74', '#c9b8ff'], pick = l => l[Math.floor(r() * l.length)], dark = style === 'glass' ? ['#50648c', '#5c7299', '#465a80', '#6a80a6'] : ['#46546e', '#3d4860', '#56647e'];
  box(0, 0, S, S, style === 'wood' ? '#d8c4ac' : '#efe9df');
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '110,84,84'},${0.05 + r() * 0.08})`; g.beginPath(); g.ellipse(r() * S, r() * S, 14 + r() * 50, 8 + r() * 30, r() * 3, 0, TAU); g.fill(); }
  if (style === 'brick') { g.strokeStyle = 'rgba(70,30,26,.5)'; g.lineWidth = 1.6; for (let y = 0; y < S; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); for (let x = (y / 8 % 2) * 9; x < S; x += 18) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); } } }
  if (style === 'stone') { g.strokeStyle = 'rgba(60,44,44,.42)'; g.lineWidth = 2; for (let y = 0; y < S; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); } }
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const x = i * C, y = j * C, on = r() < lit; let W = [x + 5, y + 8, 54, 46]; if (style === 'flat') W = [x + 12, y + 14, 40, 32]; if (style === 'stone' || style === 'brick') W = [x + 17, y + 10, 30, 44]; if (style === 'wood') W = [x + 6, y + 14, 52, 38];
    const [wx, wy, ww, wh] = W; if (style === 'brick' || style === 'stone') { box(wx - 6, wy - 6, ww + 12, wh + 12, L); box(wx - 4, wy - 4, ww + 8, wh + 8, '#fffaf0'); } box(wx - 2.5, wy - 2.5, ww + 5, wh + 5, L); const c = on ? pick(style === 'glass' ? cool : warm) : pick(dark); box(wx, wy, ww, wh, c);
    if (on) { e.fillStyle = `rgb(${200 + r() * 55 | 0},0,0)`; e.fillRect(wx, wy, ww, wh); g.fillStyle = 'rgba(120,60,20,.28)'; if (r() < 0.6) g.fillRect(wx, wy + wh * 0.62, ww * (0.3 + r() * 0.7), wh * 0.38); if (r() < 0.35 && style !== 'glass') { g.fillStyle = 'rgba(40,24,30,.75)'; const px = wx + ww * (0.3 + r() * 0.4); g.beginPath(); g.arc(px, wy + wh * 0.52, 5, 0, TAU); g.fill(); g.fillRect(px - 7, wy + wh * 0.62, 14, wh * 0.38); } }
    else { g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(wx + ww * 0.1, wy + wh); g.lineTo(wx + ww * 0.5, wy); g.lineTo(wx + ww * 0.75, wy); g.lineTo(wx + ww * 0.35, wy + wh); g.fill(); }
    g.fillStyle = L; if (style === 'glass') { g.fillRect(x + 31, wy, 2.4, wh); } if (style === 'flat') { g.fillRect(wx + ww / 2 - 1.4, wy, 2.8, wh); box(wx - 5, wy + wh + 3, ww + 10, 5, L); box(wx - 4, wy + wh + 3, ww + 8, 3, '#fffaf0'); if (r() < 0.3) { box(x + 48, y + 48, 14, 11, L); box(x + 50, y + 50, 10, 7, '#d8d4cc'); } }
    if (style === 'stone' || style === 'brick') { g.fillStyle = '#fffaf0'; g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); g.fillRect(wx, wy + wh / 2 - 1.5, ww, 3); box(wx - 8, wy + wh + 6, ww + 16, 5, L); box(wx - 7, wy + wh + 6, ww + 14, 3, '#fffaf0'); }
    if (style === 'wood') { g.fillStyle = '#4a2e20'; for (let q = 0; q <= 7; q++) g.fillRect(wx + q * ww / 7 - 1.7, wy, 3.4, wh); g.fillRect(wx, wy + wh * 0.4, ww, 3); box(x, y + 57, C, 7, '#3a2418'); box(x, y, 6, C, '#4a2e20'); box(x, y + 4, C, 4, 'rgba(40,24,18,.6)'); }
    if (style === 'glass') { box(x, y + 58, C, 2.6, L); box(x, y, 2.4, C, 'rgba(27,20,22,.8)'); } if (style === 'flat' && r() < 0.35) { g.strokeStyle = 'rgba(27,20,22,.7)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + r() * 60, y + 2); g.lineTo(x + r() * 60, y + 13); g.stroke(); }
  }
  const T = c => { const t = new T3.CanvasTexture(c); t.colorSpace = T3.NoColorSpace; t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = 4; return t; }; return [T(a), T(b)];
}

export function kit(w, seed = 77) {
  const T = w.T, N = T.N, def = T.def, R = rng(seed), used = [], night = !!def.night, K = { T, N, R, def, w, used, night, ticks: [] }; w.own = w.own || [];
  K.pick = l => l[Math.floor(R() * l.length)]; K.f = q => Math.round(q * N) % N;
  K.free = (x, z, r) => { for (const q of used) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < (q[2] + r) ** 2) return false; return true; };
  K.take = (x, z, r) => used.push([x, z, r]);
  K.river = (x, z) => def.rivers && def.rivers.length ? Math.min(...def.rivers.map(q => polyDist(q.p, x, z) - q.w)) : 1e9;
  K.edge = (i, s, d = 0, y = 0) => w.pt(i, s * ((s > 0 ? T.wr : T.wl)[mod(Math.floor(i), N)] + d), y);
  K.out = (i, s) => T.a[mod(Math.floor(i), N)] + (s > 0 ? Math.PI / 2 : -Math.PI / 2); // 面向赛道的朝向
  K.bag = (m, F) => { const g = w.bag(m, F.elements[12], F.elements[14]); g.at(F); return g; };
  K.F = (x, y, z, ry = 0, s = 1) => mat(x, y, z, 0, ry, 0, s);
  // 带窗的方楼：四面墙 + 屋顶，窗格按整数排
  K.face = (style, F, W, H, D, c, o = {}) => {
    const k = 'f_' + style; if (!w.mats[k]) { const [m, e] = faceTex(style, o.lit ?? def.lit ?? (night ? 0.5 : 0.14)); w.own.push(m, e); w.mats[k] = ink({ map: m, map2: e, em: night ? 0.95 : 0.55, crease: 0.7, hatch: 0.6, id: 0.36 }); }
    const [cw, ch] = CELL[style], g = K.bag(k, F), nx = Math.max(1, Math.round(W / cw)), nz = Math.max(1, Math.round(D / cw)), ny = Math.max(1, Math.round(H / ch)), y0 = o.y || 0, y1 = y0 + H, u0 = Math.floor(R() * 8) / 8, v0 = Math.floor(R() * 8) / 8, tx = (o.tx ?? 1) / 2, tz = (o.tz ?? 1) / 2, h = W / 2, d = D / 2, X = W * tx, Z = D * tz;
    const q = (a, b, e, f, n, sh) => g.quad(a, b, e, f, c, [u0 + sh, v0, u0 + sh + n / 8, v0, u0 + sh + n / 8, v0 + ny / 8, u0 + sh, v0 + ny / 8]);
    q([-h, y0, d], [h, y0, d], [X, y1, Z], [-X, y1, Z], nx, 0); q([h, y0, d], [h, y0, -d], [X, y1, -Z], [X, y1, Z], nz, 0.25); q([h, y0, -d], [-h, y0, -d], [-X, y1, -Z], [X, y1, -Z], nx, 0.5); q([-h, y0, -d], [-h, y0, d], [-X, y1, Z], [-X, y1, -Z], nz, 0.75); g.at(null);
    if (o.roof !== 0) { const m = K.bag('metal', F); m.box(X * 2 + (o.eave ?? 0.6), 0.7, Z * 2 + (o.eave ?? 0.6), 0, y1 + 0.2, 0, o.rc ?? c, { uv: 0.09 }); if (!o.y) m.box(W + 0.5, 3.4, D + 0.5, 0, -1.6, 0, o.bc ?? 0x7a7480, { uv: 0.1 }); m.at(null); }
  };
  // 底商：亮橱窗 + 雨篷
  K.shop = (F, W, D, aw, o = {}) => { const g = K.bag('glow', F), m = K.bag('metal', F), z = D / 2; g.quad([-W / 2 + 0.6, 0.3, z + 0.09], [W / 2 - 0.6, 0.3, z + 0.09], [W / 2 - 0.6, 2.8, z + 0.09], [-W / 2 + 0.6, 2.8, z + 0.09], o.c ?? K.pick([0xe0983c, 0xd07a2c, 0xe2bc78, 0x6fb4c8])); for (let q = -1; q <= 1; q++) m.box(0.16, 2.5, 0.12, q * W * 0.24, 1.55, z + 0.12, INK); m.box(W * 0.95, 0.5, 1.5, 0, 3.15, z + 0.75, aw, { rx: 0.18 }); m.at(null); g.at(null); };
  // 竖灯牌（垂直于墙面）
  K.blade = (F, x, y, z, H, idx, W = H / 4) => { const n = K.bag('neon', F), a = [x, y, z], b = [x, y, z + W], c = [x, y + H, z + W], d = [x, y + H, z], uv = [idx / 8, 0.5, idx / 8 + 0.125, 0.5, idx / 8 + 0.125, 1, idx / 8, 1]; n.quad(a, b, c, d, WHITE, uv); n.quad(b, a, d, c, WHITE, uv); n.at(null); };
  K.plate = (F, x, y, z, W, H, idx) => { const n = K.bag('neon', F); n.quad([x - W / 2, y, z], [x + W / 2, y, z], [x + W / 2, y + H, z], [x - W / 2, y + H, z], WHITE, [idx / 8, 0.5, idx / 8 + 0.125, 0.5, idx / 8 + 0.125, 1, idx / 8, 1]); n.at(null); };
  K.bill = (F, x, y, z, W, i, H = W / 2) => { const g = K.bag('sign', F), u = (i % 2) * 0.5, v = 0.75 - (i >> 1) * 0.25; g.quad([x - W / 2, y, z], [x + W / 2, y, z], [x + W / 2, y + H, z], [x - W / 2, y + H, z], WHITE, [u, v, u + 0.5, v, u + 0.5, v + 0.25, u, v + 0.25]); g.at(null); const m = K.bag('metal', F); m.box(W + 0.5, H + 0.5, 0.3, x, y + H / 2, z - 0.22, INK); m.at(null); };
  // 沿街排布：每次给出一块地，由 fn 决定盖什么
  K.row = (a, b, sides, o, fn) => {
    const span = mod(b - a, N) || N; for (const s of sides) { let st = 0, n = 0; while (st < span) {
      const wd = lerp(o.w[0], o.w[1], R()), dp = lerp(o.d[0], o.d[1], R()), i = mod(Math.floor(a + st + wd / 2 / T.step), N); const adv = (wd + (o.gap ?? 1)) / T.step, q = a + st + wd / 2 / T.step; st += adv; if (T.bridge[i] && !o.bridge) continue; if (o.block && (i * T.step) % o.block < 9) continue;
      const d = (s > 0 ? T.wr : T.wl)[i] + (o.set ?? 4.5) + dp / 2 + R() * (o.jit ?? 0), p = T.at(q, s * d, {}), r = Math.min(wd, dp) * 0.5 + 0.4; if (K.river(p.x, p.z) < (o.bank ?? 12) + dp / 2 || !K.free(p.x, p.z, r) || !w.clear(p.x, p.z, r + (o.pad ?? 1))) continue; const sa = Math.sin(T.a[i]), ca = Math.cos(T.a[i]); if ([[1, 1], [1, 0], [1, -1], [-1, 1], [-1, 0], [-1, -1]].some(([e, g]) => !w.clear(p.x + sa * wd / 2 * e - ca * dp / 2 * g, p.z + ca * wd / 2 * e + sa * dp / 2 * g, 0.5))) continue; K.take(p.x, p.z, r); fn({ i, s, x: p.x, z: p.z, y: w.height(p.x, p.z) - 0.2, ry: K.out(i, s), W: wd, D: dp, n: n++ });
    } }
  };
  // 护栏：style(i, s) 返回样式名
  K.rails = style => {
    for (let i = 0; i < N; i += 3) {
      if (T.gap[i] || T.gap[(i + 3) % N]) continue; for (const s of [-1, 1]) {
        if ((T.nw[i] | T.nw[(i + 3) % N]) & (s < 0 ? 1 : 2)) continue; const st = w.isFork ? w.railStyle : style(i, s); if (!st) continue; const j = (i + 3) % N, WW = s > 0 ? T.wr : T.wl, w0 = WW[i], w1 = WW[j], sh = w.bag('sheet', T.x[i], T.z[i]), m = w.bag('metal', T.x[i], T.z[i]), P = (ii, w2, y) => w.pt(ii, s * w2, y), flat = (g, d0, y0, d1, y1, c, uv) => { const A = P(i, w0 + d0, y0), B = P(i + 3, w1 + d0, y0), C = P(i + 3, w1 + d1, y1), D = P(i, w0 + d1, y1); s < 0 ? g.quad(A, B, C, D, c, uv) : g.quad(B, A, D, C, c, uv); };
        const uv = h => [i * 0.33, 0.1, i * 0.33 + 1, 0.1, i * 0.33 + 1, 0.1 + h, i * 0.33, 0.1 + h], q = (i / 3) | 0;
        if (st === 'beam' || st === 'beamN') { for (const [y0, y1, d] of [[0.42, 0.62, -0.06], [0.62, 0.82, 0.06]]) { flat(m, 0.06 + d * 0, y0, d, y1, q % 2 ? 0xe4e8f0 : 0xd2d8e4); } flat(sh, 0.1, 0.36, 0.1, 0.88, 0xaab2c2); const p = P(i, w0 + 0.22, -0.4); m.box(0.16, 1.4, 0.16, p[0], p[1] + 0.65, p[2], 0x9aa2b4, { ry: T.a[i] }); if (q % 2 === 0) { const e = P(i, w0 - 0.1, 0.96); w.bag('glow', e[0], e[2]).box(0.14, 0.2, 0.2, e[0], e[1], e[2], st === 'beamN' ? (s > 0 ? 0xff9a2a : 0xfff0c0) : 0xff9a2a, { ry: T.a[i] }); } }
        else if (st === 'wall' || st === 'led' || st === 'stone' || st === 'quay') { const c = st === 'stone' ? (q % 2 ? 0xb8b2a4 : 0xa49e92) : st === 'quay' ? (q % 2 ? 0xcfc8ba : 0xc2baac) : q % 2 ? 0xc8c6d4 : 0xb6b4c6, h = st === 'stone' ? 1.0 : 1.15; flat(m, -0.16, -0.1, 0, h, c, [q * 0.5, 0, q * 0.5 + 0.5, 0, q * 0.5 + 0.5, 0.2, q * 0.5, 0.2]); flat(m, 0, h, 0.42, h, 0xe8e6ee); flat(sh, 0.44, h, 0.44, -1.6, c); if (st === 'led') { const a = P(i, w0 - 0.02, h - 0.22), b = P(i + 3, w1 - 0.02, h - 0.22); w.bag('glow', a[0], a[2]).rod(a, b, 0.075, def.led ? def.led[(q >> 3) % def.led.length] : 0x2fd8ff, 4); } }
        else if (st === 'bamboo') { flat(sh, 0, -0.1, 0, 1.35, q % 2 ? 0xd8c27a : 0xcab468, [i * 0.4, 0, i * 0.4 + 1.2, 0, i * 0.4 + 1.2, 0.8, i * 0.4, 0.8]); const a = P(i, w0 - 0.08, 1.2), b = P(i + 3, w1 - 0.08, 1.2), a2 = P(i, w0 - 0.08, 0.4), b2 = P(i + 3, w1 - 0.08, 0.4); m.rod(a, b, 0.07, 0x8a6a34, 4); m.rod(a2, b2, 0.07, 0x8a6a34, 4); }
        else if (st === 'red' || st === 'plank') { const c = st === 'red' ? 0xd8402a : 0x8a5c3a, c2 = st === 'red' ? 0x2a2022 : 0x5e3c28, a = P(i, w0, 0), b = P(i + 3, w1, 0), Y = (p, y) => [p[0], p[1] + y, p[2]]; m.rod(Y(a, 1.15), Y(b, 1.15), 0.12, c, 5); m.rod(Y(a, 0.62), Y(b, 0.62), 0.08, c, 4); m.box(0.26, 1.7, 0.26, a[0], a[1] + 0.5, a[2], c, { ry: T.a[i] }); m.box(0.36, 0.22, 0.36, a[0], a[1] + 1.42, a[2], c2, { ry: T.a[i], tx: 0.6, tz: 0.6 }); flat(m, 0, -0.1, 0, 0.24, c2); }
        else if (st === 'hedge') { const g = w.bag('leaf', T.x[i], T.z[i]), a = P(i + 1.5, (w0 + w1) / 2 + 0.7, 0.35); g.box(1.5, 1.9, 6.3, a[0], a[1], a[2], [0x4f9a48, 0x62ad50, 0x458c4e][q % 3], { ry: T.a[mod(i + 1, N)], tx: 0.8, tz: 0.98 }); }
      }
    }
    if (!w.isFork) for (const W of w.fw) { const F = W.T.fork; W.railStyle = def.forkRail || style(Math.floor(mod(F.s0 - 6, N)), 1) || 'wall'; kit(W).rails(); }
  };
  K.wall0 = (i, s) => (T.bridge[i] ? 'led' : 'wall');
  // 路灯 + 地面光圈
  const PQ = new Geo(); K.PQ = PQ;
  K.pool = (i, d, L, W, c) => { const a = (ii, dd) => { const p = w.pt(ii, dd, 0.06); return p; }, h = Math.max(1, Math.round(L / 2 / T.step)); for (let j = -h; j < h; j += 2) if (T.ramp[mod(i + j, N)] || T.gap[mod(i + j, N)]) return; for (let j = -h; j < h; j += 2) { const e = Math.min(j + 2, h); PQ.quad(a(i + j, d - W), a(i + j, d + W), a(i + e, d + W), a(i + e, d - W), c, [0, (j + h) / (2 * h), 1, (j + h) / (2 * h), 1, (e + h) / (2 * h), 0, (e + h) / (2 * h)]); } };
  K.pools = () => { if (PQ.empty) return; const lp = new T3.Mesh(PQ.build(), overlay('void main(){ float r = length(vUv - 0.5) * 2.0; float a = r < 0.4 ? 0.5 : r < 0.7 ? 0.32 : r < 1.0 ? 0.15 : 0.0; if (a <= 0.0) discard; gl_FragColor = vec4(vC, a); }', {}, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexColors: true, side: T3.DoubleSide })); lp.renderOrder = 1; w.root.add(lp); };
  K.lamps = (step, o = {}) => { for (let i = 6, q = 0; i < N; i += step, q++) { if (T.tunnel[i] || T.gap[i] || o.skip && o.skip(i)) continue; const s = q % 2 ? 1 : -1; if (T.nw[i] & (s < 0 ? 1 : 2)) continue; const p = K.edge(i, s, 0.7), h = K.edge(i, s, -2.6), m = w.bag('metal', p[0], p[2]), g = w.bag('glow', p[0], p[2]), pc = o.post ?? 0x46506e, c = o.c ?? 0xffd08a, H = o.h ?? 7.4; m.rod([p[0], p[1] - 1, p[2]], [p[0], p[1] + H, p[2]], 0.13, pc, 6); if (o.kind === 'globe') { for (const [dx, dy] of [[-0.6, -0.5], [0.6, -0.5], [0, 0.4]]) g.ball(0.36, p[0] + Math.sin(T.a[i]) * dx, p[1] + H + dy, p[2] + Math.cos(T.a[i]) * dx, c, { d: 1 }); m.rod([p[0] - Math.sin(T.a[i]) * 0.6, p[1] + H - 0.9, p[2] - Math.cos(T.a[i]) * 0.6], [p[0] + Math.sin(T.a[i]) * 0.6, p[1] + H - 0.9, p[2] + Math.cos(T.a[i]) * 0.6], 0.06, pc, 4); } else { m.rod([p[0], p[1] + H, p[2]], [h[0], h[1] + H + 0.5, h[2]], 0.09, pc, 5); g.box(1.5, 0.22, 0.6, h[0], h[1] + H + 0.3, h[2], c, { ry: T.a[i] }); } if (night) K.pool(i, s * ((s > 0 ? T.wr : T.wl)[i] - 4.6), 15, 4.6, col(o.pc ?? 0xffbe66)); } };
  // 河面
  K.water = (o = {}) => { const y = o.y ?? -5.1, cc = [o.a ?? 0x203a66, o.b ?? 0x4a6fa8, o.c ?? 0xffc46a].map(col), V = c => `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`;
    for (const rv of def.rivers) { const g = new Geo(), P = rv.p, pts = []; for (let i = 0; i < P.length - 1; i++) for (let q = 0; q < 6; q++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], t = q / 6, h = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); pts.push([h(0), h(1)]); } pts.push(P[P.length - 1]); const f = k => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * (rv.w + 9), z = (b[0] - a[0]) / l * (rv.w + 9); return [[pts[k][0] - x, y, pts[k][1] - z], [pts[k][0] + x, y, pts[k][1] + z]]; }; for (let i = 0; i < pts.length - 1; i++) { const A = f(i), B = f(i + 1); g.quad(A[0], B[0], B[1], A[1], WHITE, [0, i, 0, i + 1, 1, i + 1, 1, i]); } w.root.add(new T3.Mesh(g.build(), waterMat(V(cc[0]), V(cc[1]), V(cc[2]), night))); }
  };
  // 桥上拉索：两侧同一根塔
  K.done = () => { K.pools(); const old = w.tick, L = K.ticks; w.tick = t => { if (old) old(t); for (const f of L) f(t); }; };
  // 可以剔除的大片实例（树、竹子）
  K.forest = (geo, list, mt) => { const C = {}, d = new T3.Object3D(); for (const p of list) { const k = Math.floor(p[0] / 170) + '|' + Math.floor(p[2] / 170); (C[k] = C[k] || []).push(p); } for (const k in C) { const L = C[k], m = new T3.InstancedMesh(geo, mt, L.length); L.forEach((p, i) => { d.position.set(p[0], p[1], p[2]); d.rotation.set(p[5] || 0, p[3], p[6] || 0); d.scale.set(p[4], p[4] * (p[7] || 1), p[4]); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (p[8] != null) m.setColorAt(i, col(p[8])); }); m.computeBoundingSphere(); m.matrixAutoUpdate = false; w.root.add(m); (w.woods = w.woods || []).push(m); } };
  K.spots = (n, near, far, r, test, tries = 6) => { const L = []; for (let q = 0; q < n; q++) for (let e = 0; e < tries; e++) { const i = Math.floor(R() * N), s = R() < 0.5 ? -1 : 1, d = (s > 0 ? T.wr : T.wl)[i] + near + R() * (far - near), p = T.at(i, s * d, {}); if (K.river(p.x, p.z) < 7 || !K.free(p.x, p.z, r) || !w.clear(p.x, p.z, r) || test && !test(p.x, p.z, i, s)) continue; K.take(p.x, p.z, r * 0.8); L.push({ x: p.x, z: p.z, y: w.height(p.x, p.z), i, s, a: K.out(i, s) }); break; } return L; };
  // 瓦顶：两坡，翘檐
  K.tile = (F, W, D, y, h, c, o = {}) => { const m = K.bag('metal', F); m.box(W, h, D, 0, y + h / 2, 0, c, { tx: o.tx ?? 0.94, tz: o.tz ?? 0.1, uv: 0.12 }); m.box(W + 0.3, 0.22, D + 0.3, 0, y, 0, o.e ?? 0x3a2a28); if (o.ridge !== 0) m.box(W * (o.tx ?? 0.94) + 0.5, 0.42, 0.6, 0, y + h + 0.1, 0, o.rc ?? 0x5a5060); m.at(null); };
  // 四角翘起的塔檐
  K.eaves = (m, W, y, h, c, up = 0.9, D = W) => { const a = W / 2, b = D / 2, t = 0.42, e = [[-a, b], [a, b], [a, -b], [-a, -b]], n = e.map(q => [q[0] * t, y + h, q[1] * t]); for (let q = 0; q < 4; q++) { const A = e[q], B = e[(q + 1) % 4], M = [(A[0] + B[0]) / 2, y, (A[1] + B[1]) / 2], NA = n[q], NB = n[(q + 1) % 4], NM = [(NA[0] + NB[0]) / 2, y + h, (NA[2] + NB[2]) / 2]; m.quad([A[0] * 1.06, y + up, A[1] * 1.06], M, NM, NA, c); m.quad(M, [B[0] * 1.06, y + up, B[1] * 1.06], NB, NM, c); const under = 0x4a3230; m.quad(M, [A[0] * 1.06, y + up, A[1] * 1.06], [A[0] * 0.5, y + 0.1, A[1] * 0.5], [M[0] * 0.5, y + 0.1, M[2] * 0.5], under); m.quad([B[0] * 1.06, y + up, B[1] * 1.06], M, [M[0] * 0.5, y + 0.1, M[2] * 0.5], [B[0] * 0.5, y + 0.1, B[1] * 0.5], under); } };
  K.lantern = (x, y, z, c = 0xff5a3a, s = 1) => { w.bag('glow', x, z).ball(0.42 * s, x, y, z, c, { sy: 1.2, d: 1 }); const m = w.bag('metal', x, z); m.cyl(0.2 * s, 0.2 * s, 0.12 * s, x, y + 0.5 * s, z, INK, { seg: 6 }); m.cyl(0.2 * s, 0.2 * s, 0.12 * s, x, y - 0.5 * s, z, INK, { seg: 6 }); };
  return K;
}
const waterMat = (A, B, C, night) => overlay(`float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec2 p = vW.xz; float k = n(p*0.05+uT*0.05)*0.6+n(p*0.17-uT*0.08)*0.4; vec3 c = mix(${A}, ${B}, floor(k*4.0)/3.6); float w = sin((p.y+n(p*0.2+uT*0.15)*7.0)*1.3+uT*0.9); c = mix(c, ${B}*1.35, step(0.88,w)*step(0.4,k));
    ${night ? `vec2 v = normalize(vW.xz-cameraPosition.xz); float ang = atan(v.x,v.y)*34.0; float s = n(vec2(ang,floor(length(vW-cameraPosition)/70.0)*7.0)); float br = step(0.5,fract(length(vW.xz-cameraPosition.xz)*0.55+n(p*0.4+uT)*1.4)); vec3 q = s>0.78?vec3(1.0,0.36,0.62):s>0.70?${C}:s<0.2?vec3(0.30,0.85,1.0):vec3(0.0); float a = (s>0.70||s<0.2)?0.55*br:0.0; c = mix(c,q,a);` : `c = mix(c, vec3(1.0), step(0.965, n(p*0.5+uT*0.4))*0.7);`}
    float d = length(vW-cameraPosition); c = mix(c, uFog, smoothstep(uFogR.x,uFogR.y,d)); gl_FragColor = vec4(c, 1.0); }`, {}, { depthWrite: true, side: T3.DoubleSide });
export { waterMat };

// ————— 雨、花瓣：跟着镜头走的一箱粒子 —————
const FALL = { rain: { n: 1500, w: [-5, -40, 3], sz: [0.018, 0.016], k: 0.024, sway: 0, c: [0.80, 0.88, 1.0, 0.5], a: 0 }, petal: { n: 900, w: [-3.4, -2.6, 2.2], sz: [0.09, 0.09], k: 0.004, sway: 1.8, c: [1.0, 0.72, 0.80, 1.0], a: 1 } };
export class Falling {
  constructor(kind) {
    const O = this.O = FALL[kind], n = O.n, g = new T3.InstancedBufferGeometry(), q = new T3.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const A = new Float32Array(n * 4), R = rng(78); for (let i = 0; i < n * 4; i++) A[i] = R(); g.setAttribute('iA', new T3.InstancedBufferAttribute(A, 4)); g.instanceCount = n; this.g = g;
    this.u = { c: { value: new T3.Vector3() }, vel: { value: new T3.Vector3() }, t: { value: 0 }, off: { value: new T3.Vector3() }, wd: { value: new T3.Vector3(...O.w) }, sz: { value: new T3.Vector2(...O.sz) }, kk: { value: O.k }, sway: { value: O.sway }, tint: { value: new T3.Vector4(...O.c) } }; this.pv = new T3.Vector3(); this.f = new T3.Vector3(); this.vs = new T3.Vector3(); this.first = true;
    const m = new T3.ShaderMaterial({ uniforms: this.u, side: T3.DoubleSide, transparent: true, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.SrcAlphaFactor, blendDst: T3.OneMinusSrcAlphaFactor, blendSrcAlpha: T3.ZeroFactor, blendDstAlpha: T3.OneFactor, vertexShader: `attribute vec4 iA; uniform vec3 c, vel, off, wd; uniform vec2 sz; uniform float t, kk, sway; varying vec2 u; varying float al, sd;
      void main(){ vec3 B = vec3(56.0, 30.0, 56.0); float s = 0.75 + iA.w*0.6; vec3 p = iA.xyz*B + off*s + vec3(sin(t*1.7+iA.w*40.0), 0.3*sin(t*2.3+iA.y*30.0), cos(t*1.3+iA.x*40.0))*sway; vec3 o = c - B*vec3(0.5, 0.36, 0.5); p = mod(p - o, B) + o; vec3 w = wd*s;
        vec4 a = viewMatrix*vec4(p,1.0), b = viewMatrix*vec4(p - (w - vel)*kk,1.0); a.z = min(a.z,-0.35); b.z = min(b.z,-0.35); vec2 pa = a.xy/-a.z, pb = b.xy/-b.z, d = pb - pa; float l = length(d); vec2 e = l>1e-5 ? d/l : vec2(0.0,1.0); float r = (sz.x + sz.y*iA.w); float rs = r/-a.z; l = min(l, 0.3); vec2 n = vec2(-e.y,e.x); vec2 q = pa + e*(position.y*(l + 2.0*rs) + l*0.5) + n*position.x*2.0*rs*(sway>0.0 ? 0.55+0.45*sin(t*5.0+iA.w*60.0) : 1.0);
        u = uv; sd = iA.x; al = smoothstep(0.5,2.2,-a.z)*(1.0-smoothstep(20.0,29.0,-a.z)); gl_Position = projectionMatrix*vec4(q*-a.z, a.z, 1.0); }`, fragmentShader: 'uniform vec4 tint; varying vec2 u; varying float al, sd; void main(){ vec2 p = (u-0.5)*2.0; float r = length(p); if(r>1.0) discard; gl_FragColor = vec4(mix(tint.rgb, vec3(1.0,0.93,0.95), step(0.6,sd)*0.8), al*tint.a*(r<0.75?1.0:0.6)); }' });
    this.mesh = new T3.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  update(cam, dt, t) { const W = this.O.w; if (dt > 0) { this.vs.copy(cam.position).sub(this.pv).divideScalar(dt); if (this.first || this.vs.length() > 110) this.vs.set(0, 0, 0); this.first = false; this.u.vel.value.lerp(this.vs, 0.35); const o = this.u.off.value; o.x += W[0] * dt; o.y += W[1] * dt; o.z += W[2] * dt; } this.pv.copy(cam.position); cam.getWorldDirection(this.f); this.u.c.value.copy(cam.position).addScaledVector(this.f, 19); this.u.t.value = t % 1000; }
}

// ————— 封顶的隧道：拱壁 + 会流动的灯环 —————
export function tube(K, a, b, o = {}) {
  const { w, T, N } = K, n = mod(b - a, N), seg = 10, H = o.h ?? 7.6, C1 = col(o.c1 ?? 0x7a82c0), C2 = col(o.c2 ?? 0x6a70ac), ring = o.ring ?? [0x2fd8ff, 0xff4fa0, 0xffc24a, 0x8a6bff], P = (i, e, out) => { const W = Math.max(T.wl[mod(i, N)], T.wr[mod(i, N)]) + 0.5 + out, t = e / seg * Math.PI; return w.pt(i, -Math.cos(t) * W, Math.max(-0.4, Math.pow(Math.sin(t), 0.62) * (H + out))); };
  for (let q = 0; q < n; q++) { const i = a + q, g = w.bag('metal', T.x[mod(i, N)], T.z[mod(i, N)]); for (let e = 0; e < seg; e++) { g.quad(P(i + 1, e, 0), P(i, e, 0), P(i, e + 1, 0), P(i + 1, e + 1, 0), (e + (q >> 2)) % 2 ? C1 : C2, [q * 0.25, e * 0.2, q * 0.25 + 0.25, e * 0.2, q * 0.25 + 0.25, e * 0.2 + 0.2, q * 0.25, e * 0.2 + 0.2]); if (q % 3 === 0) g.quad(P(i, e, 0.8), P(Math.min(i + 3, a + n), e, 0.8), P(Math.min(i + 3, a + n), e + 1, 0.8), P(i, e + 1, 0.8), o.top ?? 0x6a7090); }
    if (q % 4 === 2) { const c = ring[(q / 4 | 0) % ring.length], gl = w.bag('glow', T.x[mod(i, N)], T.z[mod(i, N)]); let pv = null; for (let e = 0; e <= seg; e++) { const p = P(i, e, -0.12); if (pv) gl.rod(pv, p, 0.19, c, 4); pv = p; } K.pool(mod(i, N), 0, 9, 8, col(c)); }
    if (q % 2 === 0) for (const s of [0, seg]) { const p = P(i, s, -0.2), p2 = P(i + 2, s, -0.2); w.bag('glow', p[0], p[2]).rod([p[0], p[1] + 1.2, p[2]], [p2[0], p2[1] + 1.2, p2[2]], 0.07, 0xf4f0ff, 4); } }
  // 洞口门脸
  for (const [i, f] of [[a, -1], [a + n, 1]]) { const m = w.bag('metal', T.x[mod(i, N)], T.z[mod(i, N)]), g = w.bag('glow', T.x[mod(i, N)], T.z[mod(i, N)]); for (let e = 0; e < seg; e++) { const p0 = P(i, e, 0), p1 = P(i, e + 1, 0), q0 = P(i, e, 3.4), q1 = P(i, e + 1, 3.4); f < 0 ? m.quad(p0, q0, q1, p1, 0xb8b4c8) : m.quad(q0, p0, p1, q1, 0xb8b4c8); f < 0 ? m.quad(q0, p0, p1, q1, 0x6a6880) : m.quad(p0, q0, q1, p1, 0x6a6880); g.rod(P(i, e, 0.25), P(i, e + 1, 0.25), 0.2, ring[0], 4); } }
}
export { rng, clamp, lerp, smooth, mod, noise2, TAU, Geo, ink, overlay, textures, U, col, mat, T3, polyDist };
