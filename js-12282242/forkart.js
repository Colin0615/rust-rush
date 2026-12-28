// 岔路、断口、悬崖边、路上的障碍：几何都在这里
import { clamp, lerp, smooth, mod } from './util.js';
import { Geo, ink, textures, col, mat } from './art.js';
const T3 = window.THREE, INK = 0x241b1c, YEL = 0xffc21a, RED = 0xe2323f, WHITE = 0xffffff;

// 把一条岔路伪装成一条赛道，路面和护栏的代码就能直接拿来画它
export function side(w, F) {
  const T = w.T, n = F.n + 1, B = () => new Uint8Array(n), A = v => new Float32Array(n).fill(v), gap = B(), bridge = B(), o = {}; for (let q = 0; q < n; q++) { gap[q] = F.gap[q] || q < F.qs || q >= F.qe ? 1 : 0; bridge[q] = F.deck && q > F.qa + 1 && q < F.qb - 1 ? 1 : 0; }
  const t = { N: n, def: { ...T.def, night: T.def.night }, id: T.id, x: F.x, y: F.y, z: F.z, a: F.a, k: F.k, hw: A(F.w), wl: A(F.w + F.sh), wr: A(F.w + F.sh), bank: A(0), ramp: F.ramp, rl: A(-99), rr: A(99), gap, bridge, tunnel: B(), ice: B(), op: new Uint8Array(n).fill(F.open ? 3 : 0), cl: B(), nw: F.nw, fi: B(), F: [], posts: [], gaps: [], gapC: -1, step: F.st, len: n * F.st, fork: F };
  const s = Object.create(w); s.T = t; s.height = (x, z) => w.height(x, z); s.clear = (x, z, r, g) => w.clear(x, z, r, g); s.isFork = true;
  // 和主路重叠的地方：压在柏油下面，盖在路肩上面
  s.pt = (i, d, dy = 0, ramp = false) => { i = Math.floor(mod(i, n)); const a = F.a[i], x = F.x[i] - Math.cos(a) * d, z = F.z[i] + Math.sin(a) * d; let y = F.y[i]; if (F.hs[i] >= 0) { T.locate(x, z, F.hs[i], o, -2); const hw = T.hw[o.i]; if (o.d > o.lo - 0.5 && o.d < o.hi + 0.5) y = o.y0 + (Math.abs(o.d) < hw - 0.3 ? -0.16 : 0.03); } return [x, y + dy + (ramp ? F.ramp[i] : 0), z]; };
  return s;
}

// 断口两头的截面、坑底的水或岩浆
export function gapEnds(w) {
  const T = w.T, N = T.N, pal = w.pal, id = T.def.props, face = (W, i, s) => { // 桥面断头：断面、翘起的钢筋
    const t = W.T, a = t.a[i], m = W.bag('metal', t.x[i], t.z[i]), L = W.pt(i, -t.wl[i] - 0.4, 0), R = W.pt(i, t.wr[i] + 0.4, 0), dn = (p, y) => [p[0], p[1] - y, p[2]], c = 0x6a4a44; m.quad(dn(L, 2.1), dn(R, 2.1), R, L, c); m.quad(dn(R, 2.1), dn(L, 2.1), L, R, c);
    for (let q = 0; q < 9; q++) { const d = lerp(-t.wl[i], t.wr[i], (q + 0.5) / 9), p = W.pt(i, d, -0.5 - (q % 3) * 0.4), l = 0.8 + (q * 37 % 5) * 0.32; m.rod(p, [p[0] + Math.sin(a) * s * l, p[1] - 0.25 * (q % 4), p[2] + Math.cos(a) * s * l], 0.09, 0x8c5a3a, 4); if (q % 2 === 0) { const e = W.pt(i, d, -0.45); m.box(1.3, 0.8, 1.1, e[0] + Math.sin(a) * s * 0.35, e[1], e[2] + Math.cos(a) * s * 0.35, [0x5a4a50, 0x6b5a5e, 0x4c4046][q % 3], { ry: a + q, rx: 0.2 }); } }
    for (const e of [-1, 1]) { const b = W.pt(i, e * ((e > 0 ? t.wr : t.wl)[i] - 0.2), 0); m.rod([b[0], b[1] - 1, b[2]], [b[0], b[1] + 2.6, b[2]], 0.2, YEL, 6); W.bag('glow', b[0], b[2]).ball(0.42, b[0], b[1] + 2.9, b[2], 0xff4a30, { d: 1 }); }
  };
  const holes = new Geo(), wc = id === 'volcano' ? 0xff6a1a : id === 'frost' ? 0x2f6f9f : T.def.night ? 0x26346c : 0x3f86a8;
  for (const g of T.gaps) for (const s of [-1, 1]) { const i = mod(g.c + s * (g.h + 1), N); face(w, i, -s); if (T.bridge[i] || g.rift) continue; const a = T.a[i], f = [Math.sin(a) * s, Math.cos(a) * s]; w.bag('rock', T.x[i], T.z[i]).box(T.wl[i] + T.wr[i] + 4, 16, 9, T.x[i] + f[0] * 4.6, T.y[i] - 8.4, T.z[i] + f[1] * 4.6, pal.rock, { ry: a, tx: 1, tz: 1 }); }
  for (const g of T.gaps) if (!g.rift && !T.bridge[g.c]) { const a = T.a[g.c], L = (g.h + 5) * T.step, W = 34, y = T.y[g.c] - 7.5, P = (d, f) => [T.x[g.c] - Math.cos(a) * d + Math.sin(a) * f, y, T.z[g.c] + Math.sin(a) * d + Math.cos(a) * f]; holes.quad(P(-W, -L), P(W, -L), P(W, L), P(-W, L), wc); holes.quad(P(W, -L), P(-W, -L), P(-W, L), P(W, L), wc); }
  if (!holes.empty) w.root.add(new T3.Mesh(holes.build(), ink({ glow: id === 'volcano' ? 1 : 0.35, hatch: 0, crease: 0, id: 0.57 })));
  for (const W of w.fw) { const t = W.T, F = t.fork; for (let q = 1; q < F.n; q++) { if (F.gap[q] && !F.gap[q - 1]) face(W, q - 1, 1); if (F.gap[q - 1] && !F.gap[q]) face(W, q, -1); } }
}

// 没有护栏的一侧：红白矮边石
export function edges(w) {
  for (const W of [w, ...w.fw]) { const T = W.T, N = T.N; for (let i = 0; i < N; i++) { if (!T.op[i] || T.gap[i] || T.gap[(i + 1) % N] || W.isFork && i + 1 >= N) continue; for (const s of [-1, 1]) { const b = s < 0 ? 1 : 2; if (!(T.op[i] & b)) continue; if (W.isFork && (i < T.fork.qa || i > T.fork.qb)) continue; const X = s > 0 ? T.wr : T.wl, j = (i + 1) % N, g = W.bag('kerb', T.x[i], T.z[i]), P = (ii, d, y) => W.pt(ii, s * (X[ii] + d), y), c = (i >> 1) % 2 ? RED : 0xfff6df, A = P(i, -0.45, 0.02), B = P(i, -0.1, 0.24), C = P(i, 0.45, 0.22), D = P(j, -0.45, 0.02), E = P(j, -0.1, 0.24), G = P(j, 0.45, 0.22); if (s > 0) { g.quad(A, B, E, D, c); g.quad(B, C, G, E, c); } else { g.quad(B, A, D, E, c); g.quad(C, B, E, G, c); } } } }
}

// 路上的实心障碍；底下都垫一圈黄黑警示，远处就看得见
export function posts(w) {
  const T = w.T, pal = w.pal, night = T.def.night, G = p => (p.f >= 0 ? w.fw[p.f] : w);
  for (const p of T.posts) {
    const m = w.bag('metal', p.x, p.z), k = w.bag('kerb', p.x, p.z), gl = w.bag('glow', p.x, p.z), F = mat(p.x, p.y, p.z, 0, p.a, 0), r = p.r;
    const n = 16; for (let q = 0; q < n; q++) { const a = q / n * 6.2832, b = (q + 1) / n * 6.2832, P = (t, l) => { const W = G(p), i = p.f >= 0 ? T.fu(T.F[p.f], p.s) : p.s, q = W.pt(Math.round(i + Math.cos(t) * l / W.T.step), p.d + Math.sin(t) * l, 0.07); return [p.x - Math.cos(p.a) * Math.sin(t) * l + Math.sin(p.a) * Math.cos(t) * l, q[1], p.z + Math.sin(p.a) * Math.sin(t) * l + Math.cos(p.a) * Math.cos(t) * l]; }; k.quad(P(a, r + 0.75), P(a, r + 0.05), P(b, r + 0.05), P(b, r + 0.75), q % 2 ? YEL : 0x2c2426); }
    m.at(F); gl.at(F); const K = p.k;
    if (K === 'rock') { m.at(null); const g = w.bag('rock', p.x, p.z); for (const [x, y, z, s, q] of [[0, 0.7, 0, 1, 0], [r * 0.45, 0.3, r * 0.3, 0.62, 1], [-r * 0.5, 0.25, -r * 0.2, 0.55, 0]]) g.box(r * 1.8 * s, r * 2.5 * s, r * 1.7 * s, p.x + x, p.y + y + 0.3, p.z + z, q ? pal.rock2 : pal.rock, { ry: x * 3 + p.a, tx: 0.55, tz: 0.5 }); }
    else if (K === 'crate') { const cc = [0xb0493a, 0x2f8f8a, 0xd19a2c]; for (let q = 0; q < 3; q++) { const s = r * [1.45, 1.25, 0.9][q]; m.box(s, s, s, (q % 2 ? 0.12 : -0.08) * r, [0.5, 1.4, 2.2][q] * r * 1.1, 0, cc[(q + (p.s | 0)) % 3], { ry: q * 0.35 }); } }
    else if (K === 'car') { const c = [0x5c8f8a, 0xc9552f][(p.s | 0) % 2]; m.box(2.1, 0.8, 3.6, 0, 0.55, 0, c, { ry: 1.1, rz: 0.06 }); m.box(1.7, 0.75, 1.9, 0, 1.25, 0, c, { ry: 1.1, tx: 0.75, tz: 0.65 }); m.box(2, 0.7, 3.4, 0.1, 1.95, 0.1, 0x8a7f86, { ry: 0.6, rz: -0.08 }); m.box(1.6, 0.65, 1.8, 0.1, 2.55, 0.1, 0x8a7f86, { ry: 0.6, tx: 0.75, tz: 0.65 }); }
    else if (K === 'ice' || K === 'snow') { if (K === 'snow' && w.mats.snow) { const g = w.bag('snow', p.x, p.z); g.ball(r * 1.05, p.x, p.y + r * 0.55, p.z, WHITE, { d: 2 }); g.ball(r * 0.72, p.x, p.y + r * 1.75, p.z, WHITE, { d: 2 }); g.ball(r * 0.5, p.x, p.y + r * 2.6, p.z, WHITE, { d: 2 }); for (const s of [-1, 1]) m.ball(0.1, s * 0.22, r * 2.7, -r * 0.46, INK, { d: 1 }); gl.rod([0, r * 2.58, -r * 0.45], [0, r * 2.5, -r * 0.45 - 0.7], 0.13, 0xff8a1f, 6, 0.02); m.cyl(0.55, 0.55, 0.75, 0, r * 3.1, 0, 0xe2323f, { seg: 10 }); m.cyl(0.85, 0.85, 0.12, 0, r * 2.86, 0, 0xe2323f, { seg: 12 }); m.tor(r * 0.56, 0.17, 0, r * 2.2, 0, 0x12a99b, { rx: 1.57 }); } else for (const [x, z, h, s, e] of [[0, 0, 3.4, 1, 0.1], [r * 0.5, 0.3, 2.3, 0.7, -0.2], [-r * 0.55, -0.2, 2, 0.66, 0.25], [0.1, r * 0.55, 1.7, 0.6, 0]]) gl.cyl(0.04, r * 0.72 * s, h, x, h / 2 - 0.1, z, s > 0.8 ? 0x9fd8f2 : 0xc9eefc, { seg: 6, rz: e }); }
    else if (K === 'bollard') { m.cyl(0.55, 0.75, 1.9, 0, 0.9, 0, 0x1f6b48, { seg: 10 }); m.ball(0.62, 0, 1.95, 0, 0x1f6b48, { d: 2 }); for (const y of [0.7, 1.3]) m.cyl(0.74, 0.74, 0.22, 0, y, 0, 0xf6ecd4, { seg: 10 }); for (const s of [-1, 1]) m.box(0.5, 0.9, 0.5, s * 0.85, 0.45, 0, 0xf6ecd4, { tx: 0.7, tz: 0.7 }); }
    else if (K === 'stall') { m.box(r * 1.5, 1.1, r * 1.4, 0, 0.55, 0, 0xd8402a); m.box(r * 1.56, 0.16, r * 1.46, 0, 1.12, 0, 0xf6ead0); for (const x of [-1, 1]) for (const z of [-1, 1]) m.rod([x * r * 0.68, 0.4, z * r * 0.62], [x * r * 0.68, 2.6, z * r * 0.62], 0.07, 0x8a5c3a, 5); for (let q = -2; q <= 2; q++) m.box(r * 0.36, 0.34, r * 1.9, q * r * 0.36, 2.75, 0, q % 2 ? 0xf6ead0 : 0xe2323f, { tz: 0.7 }); for (const z of [-1, 1]) gl.ball(0.3, z * r * 0.6, 2.25, z * r * 0.8, 0xffb04a, { d: 1, sy: 1.25 }); for (let q = -1; q <= 1; q++) gl.ball(0.17, q * 0.4, 1.3, 0, 0xe0983c, { d: 1 }); }
    else if (K === 'lantern') { m.box(1.3, 0.5, 1.3, 0, 0.25, 0, 0xa49e92); m.cyl(0.3, 0.42, 1.1, 0, 1, 0, 0xb8b2a4, { seg: 6 }); m.box(1.2, 0.2, 1.2, 0, 1.6, 0, 0xa49e92); gl.box(0.72, 0.62, 0.72, 0, 2, 0, 0xffc46a); m.cyl(0.12, 1.05, 0.62, 0, 2.6, 0, 0x8a857a, { seg: 6 }); m.ball(0.17, 0, 3, 0, 0x8a857a, { d: 1 }); }
    else { for (let q = 0; q < 4; q++) { const a = q * 1.57 + 0.4, x = q === 3 ? 0 : Math.cos(a) * r * 0.55, z = q === 3 ? 0 : Math.sin(a) * r * 0.55, h = q === 3 ? 2 : 1.35; m.box(0.8, 0.1, 0.8, x, 0.06, z, INK); m.cyl(0.07, 0.34, h, x, h / 2 + 0.08, z, 0xff5a1f, { seg: 9 }); m.cyl(0.17, 0.235, h * 0.2, x, h * 0.55 + 0.08, z, WHITE, { seg: 9 }); } gl.ball(0.24, 0, 2.25, 0, 0xffb02a, { d: 1 }); }
    m.at(null); gl.at(null); void night;
  }
}

// 岔路口：路面上的箭头、两条路中间的防撞桶和指示牌
export function signs(w) {
  const T = w.T; for (const W of w.fw) { const F = W.T.fork, side = F.side, C = 0x19e0c8;
    for (let q = 0; q < 4; q++) { const i = F.qa + 7 + q * 3; if (F.gap[i] || F.ramp[i] > 0) continue; const k = W.bag('kerb', F.x[i], F.z[i]), P = (ii, d) => W.pt(ii, d, 0.07); for (const s of [-1, 1]) { const A = P(i + 1, 0), B = P(i + 2, 0), D = P(i, s * 1.7), E = P(i - 1, s * 1.7); s > 0 ? k.quad(E, D, B, A, C) : k.quad(D, E, A, B, C); } }
    // 分岔的尖角：主路护栏重新出现的地方
    let g = -1; for (let j = 0; j < 40; j++) { const i = mod(Math.floor(F.s0) + j, T.N), b = side > 0 ? 2 : 1; if ((T.nw[mod(i - 1, T.N)] & b) && !(T.nw[i] & b)) { g = i; break; } } if (g < 0) continue;
    const p = w.pt(g, side * ((side > 0 ? T.wr : T.wl)[g] + 0.7)), m = w.bag('metal', p[0], p[2]), gl = w.bag('glow', p[0], p[2]), a = T.a[g]; for (let q = 0; q < 3; q++) { const x = p[0] - Math.sin(a) * (0.2 + q * 0.2) - Math.cos(a) * (q - 1) * 0.95, z = p[2] - Math.cos(a) * (0.2 + q * 0.2) + Math.sin(a) * (q - 1) * 0.95; m.cyl(0.46, 0.46, 1.3, x, p[1] + 0.6, z, q % 2 ? 0xf6ecd4 : RED, { seg: 10 }); }
    m.rod([p[0], p[1], p[2]], [p[0], p[1] + 4.4, p[2]], 0.13, 0x8d8a92, 6); const f = mat(p[0], p[1] + 4.2, p[2], 0, a + Math.PI, 0); m.at(f); m.box(3.3, 1.9, 0.16, 0, 0, 0, INK); m.at(null); gl.at(f); const s = side; for (const o of [-0.75, 0.1]) for (const u of [-1, 1]) { const x = o * s, L = [[x, 0, 0.12], [x + 0.55 * s, 0, 0.12], [x + 0.55 * s - 0.6 * s, 0.68 * u, 0.12], [x - 0.6 * s, 0.68 * u, 0.12]]; gl.quad(...(u * s > 0 ? L : [L[1], L[0], L[3], L[2]]), C); } gl.at(null);
  }
}
