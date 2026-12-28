// 赛道场景：路面、护栏、地形、地标、场上物件
import { rng, clamp, lerp, smooth, mod, fbm, noise2, TAU } from './util.js';
import { side, gapEnds, edges, posts, signs } from './forkart.js';
import { Geo, ink, overlay, textures, snowTextures, cityTextures, signText, freshSigns, U, col, makeSky, mat, FONT } from './art.js';
import { sawGeo, bombGeo, oilGeo, spikeGeo, boltGeo, trafficGeo, plowGeo } from './models.js';
import { carMat } from './cars.js';
import { buildCity, snowbanks, Snowfall } from './asahikawa.js';
import { buildIsland } from './volcano.js';
import { shanghai, osaka } from './cities.js';
import { kyoto, chongqing, haruna, dublin } from './cities2.js';
import { Falling } from './citykit.js';
import { DuelView, spectators } from './duelview.js';
import { COLORS } from './kart.js';
const T3 = window.THREE;
const CITY = { shanghai, osaka, kyoto, chongqing, haruna, dublin };
const INK = 0x241b1c, STEEL = 0x8d8a92, BONE = 0xf1e4c8;

export function applyPalette(pal, night) {
  U.uSun.value.set(...pal.sun).normalize(); U.uLit.value.set(pal.lit); U.uShade.value.set(pal.shade); U.uFog.value.set(pal.fog); U.uFogR.value.set(...pal.fogR); U.uNight.value = night ? 1 : 0; U.uSkyT.value.set(pal.skyTop); U.uSkyL.value.set(pal.skyLow);
}

export function polyDist(p, x, z) { let m = 1e9; for (let i = 0; i < p.length - 1; i++) { const ax = p[i][0], az = p[i][1], bx = p[i + 1][0] - ax, bz = p[i + 1][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1); m = Math.min(m, Math.hypot(x - ax - bx * t, z - az - bz * t)); } return m; }

export class World {
  constructor(T) {
    const def = T.def, pal = def.pal, R = this.R = rng(4242 + T.N), tx = textures(); this.T = T; this.pal = pal; this.root = new T3.Group(); applyPalette(pal, def.night);
    const sx = def.snow ? snowTextures() : null, cx = def.signs ? cityTextures(def) : null; this.own = cx ? [cx.signs, cx.neon] : []; this.bags = {}; this.mats = {
      road: ink({ map: sx ? sx.road : tx.road, tint: pal.road, crease: 0, hatch: 0, id: 0.42 }), ground: ink({ map: tx.ground, tint: pal.sand, crease: 0, hatch: 0.6, id: 0.46 }), kerb: ink({ map: tx.metal, crease: 0.3, id: 0.6 }),
      sheet: ink({ map: tx.sheet, crease: 0.5, id: 0.7, side: T3.DoubleSide }), metal: ink({ map: tx.metal, crease: 1, id: 0.35 }), rock: ink({ map: tx.rock, map2: tx.ground, tri: true, scale: 0.075, crease: 0.55, id: 0.3 }),
      sign: ink({ map: cx ? cx.signs : sx ? sx.signs : tx.signs, crease: 0, hatch: 0.4, glow: def.night ? 0.8 : 0.1, id: 0.5, side: T3.DoubleSide }), glow: ink({ glow: def.night ? 1 : 0.55, hatch: 0, crease: 0.3, id: 0.55 }), leaf: ink({ map: tx.metal, crease: 0.8, id: 0.25 }), ...(cx ? { neon: ink({ map: cx.neon, crease: 0, hatch: 0, glow: def.night ? 0.95 : 0.35, id: 0.52 }) } : {}), ...(sx ? { neon: ink({ map: sx.neon, crease: 0, hatch: 0, glow: 0.95, id: 0.52 }), snow: ink({ map: tx.ground, tint: 0xf6f9ff, crease: 0.14, hatch: 0.55, id: 0.5 }) } : {}),
    };
    this.fw = T.F.map(F => side(this, F)); this.support();
    this.sky = makeSky(pal, def.night, def.plainSky || def.moon, def.moon); this.root.add(this.sky);
    for (const w of [this, ...this.fw]) { w.road(); w.barriers(); } gapEnds(this); edges(this); posts(this); signs(this); this.terrain(); this.gantry(); this.corners(); this.scenery(); if (!this.T.def.snow) spectators(this); this.dv = new DuelView(this); this.flush(); this.dynamics(); this.refont();
  }
  // 招牌用的字体是按字分片下载的：没到齐就先画上，到齐后重画一遍
  refont() {
    const F = document.fonts, d = this.T.def, f = `40px ${FONT}`, t = signText(d); if (!F || !F.load || F.check(f, t)) return;
    F.load(f, t).then(() => { if (this.dead) return; const n = freshSigns(d); if (n) for (const k of ['signs', 'neon']) { const o = this.mats[k === 'signs' ? 'sign' : 'neon'].uniforms.map.value; o.image = n[k].image; o.needsUpdate = true; } this.drawBan(); }).catch(() => {});
  }
  bag(m, x, z) { const k = `${m}|${Math.floor(x / 190)}|${Math.floor(z / 190)}`; return this.bags[k] || (this.bags[k] = new Geo()); }
  flush() { for (const k in this.bags) { if (this.bags[k].empty) continue; const m = new T3.Mesh(this.bags[k].build(), this.mats[k.split('|')[0]]); m.matrixAutoUpdate = false; this.root.add(m); } this.bags = null; }
  pt(i, d, dy = 0, ramp = false) { const T = this.T; i = Math.floor(mod(i, T.N)); const a = T.a[i]; return [T.x[i] - Math.cos(a) * d, T.y[i] + d * T.bank[i] + dy + (ramp ? T.ramp[i] : 0), T.z[i] + Math.sin(a) * d]; }

  // ——— 路面 / 路肩 / 路缘 ———
  road() {
    const T = this.T, N = T.N, pal = this.pal, V = Math.max(1, Math.round(T.len / 20)) / N, cols = [-1, -0.5, 0, 0.5, 1], white = col(0xffffff), ice = col(0xbfe6ff), sand = col(0xffffff), c = new T3.Color();
    for (let i = 0; i < N; i++) {
      if (T.gap[i] || T.gap[(i + 1) % N]) continue; const j = i + 1, up = T.ramp[i] > 0 || T.ramp[mod(j, N)] > 0, h0 = T.hw[i], h1 = T.hw[j % N];
      const rampEnd = T.ramp[i] > 0.3 && T.ramp[j % N] < T.ramp[i] - 0.5;
      const g = this.bag('road', T.x[i], T.z[i]), rc = T.ice[i] ? ice : white, tn = T.tunnel[i] ? 0.72 : 1; c.copy(rc).multiplyScalar(tn);
      if (up) { // 跳台：黄黑警示
        const y0 = T.ramp[i], y1 = rampEnd ? T.ramp[i] + (T.ramp[i] - T.ramp[mod(i - 1, N)]) : T.ramp[j % N], k = this.bag('kerb', T.x[i], T.z[i]);
        for (let q = 0; q < 8; q++) { const a = -1 + q / 4, b = a + 0.25; const f = (ii, d, y) => { const p = this.pt(ii, d); p[1] += y; return p; }; k.quad(f(i, a * h0, y0), f(i, b * h0, y0), f(j, b * h1, y1), f(j, a * h1, y1), (q + (i >> 1)) % 2 ? 0xffc21a : 0x3a3234, [q * 0.12, i * 0.12, q * 0.12 + 0.12, i * 0.12, q * 0.12 + 0.12, i * 0.12 + 0.12, q * 0.12, i * 0.12 + 0.12]); }
        for (const s of [-1, 1]) { const a = this.pt(i, s * h0), b = this.pt(j, s * h1), A = [a[0], a[1] + y0, a[2]], B = [b[0], b[1] + y1, b[2]]; s < 0 ? k.quad(b, a, A, B, 0x8c5a3a) : k.quad(a, b, B, A, 0x8c5a3a); }
        if (rampEnd || T.gap[(i + 2) % N] && T.ramp[j % N] > 0.5) { const a = this.pt(j, -h1), b = this.pt(j, h1), y = rampEnd ? y1 : T.ramp[j % N]; k.quad(a, b, [b[0], b[1] + y, b[2]], [a[0], a[1] + y, a[2]], 0x8c5a3a); k.quad(b, a, [a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], 0x8c5a3a); }
      }
      const o = g.p.length / 3; for (const [ii, hw, v] of [[i, h0, i * V], [j, h1, j * V]]) for (const q of cols) { const p = this.pt(ii, q * hw); g.vert(p[0], p[1], p[2], 0, 1, 0, q * 0.5 + 0.5, v, c); }
      for (let q = 0; q < 4; q++) g.ix.push(o + q, o + q + 1, o + 6 + q, o + q, o + 6 + q, o + 5 + q);
      // 路肩
      const gg = this.bag('ground', T.x[i], T.z[i]); const uv = p => [p[0] / 13, p[2] / 13];
      const strip = (A, B, C, D, cc) => { const oo = gg.p.length / 3; for (const p of [A, B, C, D]) { const w = uv(p); gg.vert(p[0], p[1], p[2], 0, 1, 0, w[0], w[1], cc); } gg.ix.push(oo, oo + 1, oo + 2, oo, oo + 2, oo + 3); };
      const sc = c.copy(sand).multiplyScalar(T.tunnel[i] ? 0.6 : 1).clone();
      for (const s of [-1, 1]) { // 岔路口那一段路肩直接铺成柏油，两条路连成一片
        const b = s < 0 ? 1 : 2, X = s < 0 ? T.wl : T.wr, A = this.pt(i, s * h0, -0.03), B = this.pt(i, s * (X[i] + 0.4), -0.06), C = this.pt(j, s * (X[j % N] + 0.4), -0.06), D = this.pt(j, s * h1, -0.03);
        if (T.nw[i] & b & ~T.op[i]) { if (this.isFork) continue; const oo = g.p.length / 3, L = s < 0 ? [B, A, D, C] : [A, B, C, D]; L.forEach((p, q) => g.vert(p[0], p[1] + (p === A || p === D ? 0.03 : 0.02), p[2], 0, 1, 0, 0.22 + (p === B || p === C ? 0.12 : 0), (q > 1 ? j : i) * V, c)); g.ix.push(oo, oo + 1, oo + 2, oo, oo + 2, oo + 3); continue; }
        s < 0 ? strip(B, A, D, C, sc) : strip(A, B, C, D, sc);
      }
      if (!T.bridge[i]) { const dk = sc.clone().multiplyScalar(0.93), rk = this.bag('rock', T.x[i], T.z[i]); for (const s of [-1, 1]) { const b = s < 0 ? 1 : 2, X = s < 0 ? T.wl : T.wr, P = (ii, d, y) => this.pt(ii, s * (X[ii % N] + d), y), wall = (A, B, y) => { const a = [A[0], y, A[2]], e = [B[0], y, B[2]]; s < 0 ? rk.quad(a, e, B, A, pal.rock) : rk.quad(e, a, A, B, pal.rock); }; if ((T.op[i] | T.cl[i]) & b) { if (T.nw[i] & b & ~T.op[i]) continue; wall(P(i, 0.4, -0.06), P(j, 0.4, -0.06), T.y[i] - 17); continue; } if (T.nw[i] & T.nw[j % N] & b) continue; const wd = this.isFork ? 5 : 9, A = P(i, 0.4, -0.06), B = P(i, wd, -3.4), C = P(j, wd, -3.4), D = P(j, 0.4, -0.06); s < 0 ? strip(B, A, D, C, dk) : strip(A, B, C, D, dk); if (i % 4 === 0) (this.lo || (this.lo = {}))[s] = this.height(B[0], B[2]); if (this.lo && this.lo[s] < B[1] - 0.6) wall(B, C, this.lo[s] - 5); } }
      else { // 桥梁：侧梁与底板
        const m = this.bag('metal', T.x[i], T.z[i]), L0 = this.pt(i, -T.wl[i] - 0.4, -0.05), L1 = this.pt(j, -T.wl[j % N] - 0.4, -0.05), R0 = this.pt(i, T.wr[i] + 0.4, -0.05), R1 = this.pt(j, T.wr[j % N] + 0.4, -0.05), dn = (p, y) => [p[0], p[1] - y, p[2]], bc = i % 8 < 4 ? 0xb06a42 : 0x9a5636, u = [i * 0.3, 0, i * 0.3 + 0.3, 0, i * 0.3 + 0.3, 0.4, i * 0.3, 0.4];
        m.quad(dn(L1, 2), dn(L0, 2), L0, L1, bc, u); m.quad(dn(R0, 2), dn(R1, 2), R1, R0, bc, u); m.quad(dn(R0, 2), dn(L0, 2), dn(L1, 2), dn(R1, 2), 0x5a4048, u);
        if (i % 16 === 0) { const base = this.height(T.x[i], T.z[i]); if (this.clear(T.x[i], T.z[i], 3, true)) for (const s of [-0.7, 0.7]) { const p = this.pt(i, s * h0, -2), q = this.pt(i, s * h0 * 1.25); m.rod([q[0], base - 1, q[2]], p, 0.8, 0x8a7a80, 8, 0.6); } }
      }
      // 路缘石
      if (Math.abs(T.k[i]) > 0.0125 && i % 2 === 0 && !T.ramp[i]) { const kb = this.bag('kerb', T.x[i], T.z[i]), cc = (i >> 2) % 2 ? pal.accent : BONE; for (const s of [-1, 1]) { if (T.nw[i] & ~T.op[i] & (s < 0 ? 1 : 2) || this.isFork && (i < T.fork.qa || i > T.fork.qb)) continue; const a = this.pt(i, s * (h0 - 0.35), 0.03), b = this.pt(i, s * (h0 + 0.75), 0.13), d = this.pt(i + 2, s * (h1 - 0.35), 0.03), e = this.pt(i + 2, s * (h1 + 0.75), 0.13); s > 0 ? kb.quad(a, b, e, d, cc) : kb.quad(b, a, d, e, cc); } }
    }
    // 断崖端面
    if (T.gapC >= 0 && !this.isFork) for (const s of [-1, 1]) { const i = mod(T.gapC + s * (T.gapH + 1), N), a = T.a[i], f = [Math.sin(a) * s, Math.cos(a) * s]; const g = this.bag('rock', T.x[i], T.z[i]); g.box(T.wl[i] + T.wr[i] + 5, 34, 11, T.x[i] + f[0] * 5.3, T.y[i] - 17.4, T.z[i] + f[1] * 5.3, pal.rock, { ry: a, tx: 1, tz: 1 }); }
  }
  barriers() {
    if (this.T.def.snow) return snowbanks(this); if (CITY[this.T.def.props]) return; const nw = this.T.nw;
    const T = this.T, N = T.N, R = this.R, pal = this.pal, isl = T.def.props === 'volcano', pc = isl ? [pal.wall, 0xd8a868, 0x9a6a3c, 0xe8c88a, pal.wall, 0x3fa8a0, pal.accent] : [pal.wall, pal.wall, 0xb0573a, 0x5c8f8a, 0xd9b26a, 0x8a7f86, pal.accent];
    for (let i = 0; i < N; i += 3) {
      if (T.gap[i] || T.gap[(i + 3) % N] || T.gap[mod(i - 1, N)] || T.tunnel[i]) continue;
      for (const s of [-1, 1]) {
        if ((nw[i] | nw[(i + 3) % N]) & (s < 0 ? 1 : 2)) continue; const WW = s > 0 ? T.wr : T.wl, w0 = WW[i], w1 = WW[(i + 3) % N], g = this.bag('sheet', T.x[i], T.z[i]), h = 0.95 + R() * 0.75, c = col(pc[Math.floor(R() * pc.length)]).multiplyScalar(0.92 + R() * 0.16), n = T.def.id === 'frost' && R() < 0.35;
        const a = this.pt(i, s * w0, -0.2), b = this.pt(i + 3.0, s * w1, -0.2), A = [a[0], a[1] + h + 0.2, a[2]], B = [b[0], b[1] + h + 0.2 + (R() - 0.5) * 0.2, b[2]], uo = R(), uv = [uo, 0.02, uo + 0.42, 0.02, uo + 0.42, 0.97, uo, 0.97]; s < 0 ? g.quad(a, b, B, A, c, uv) : g.quad(b, a, A, B, c, uv);
        if (T.def.night && (i / 3 | 0) % 4 === (s > 0 ? 0 : 2)) { const q0 = [a[0], A[1] + 0.05, a[2]], q1 = [b[0], B[1] + 0.05, b[2]]; this.bag('glow', T.x[i], T.z[i]).rod(q0, q1, 0.085, [0x19e0c8, 0xff3d8b][s > 0 ? 0 : 1], 5); }
        const m = this.bag('metal', T.x[i], T.z[i]), p = this.pt(i, s * (w0 + 0.18), -0.4); m.box(0.24, 1.9 + R() * 0.7, 0.24, p[0], p[1] + 0.95, p[2], R() < 0.5 ? 0x6a5a5c : 0x8c5a3a, { ry: T.a[i], rz: (R() - 0.5) * 0.12 });
        if (n) this.bag('leaf', T.x[i], T.z[i]).rod([A[0], A[1] + 0.06, A[2]], [B[0], B[1] + 0.06, B[2]], 0.24, 0xffffff, 5);
        if (Math.abs(T.k[i]) > 0.02 && (s > 0) === (T.k[i] > 0) && R() < 0.6) for (let q = 0; q < 2; q++) { const u = this.pt(i + q * 1.2, s * (w0 - 0.55)); for (let y = 0; y < 2; y++) m.tor(0.42, 0.2, u[0], u[1] + 0.18 + y * 0.36, u[2], y ? 0xe9dcc4 : 0x3b3338, { rx: Math.PI / 2, seg: 9 }); }
      }
    }
  }
  // ——— 地形 ———
  hills(x, z) {
    const id = this.T.def.props;
    if (id === 'asahikawa' || id === 'shanghai' || id === 'osaka') return fbm(x / 70, z / 70, 2) * 1.2 - 0.4;
    if (id === 'dublin') return x > 30 ? 2 - 13 * smooth(30, 72, x) : fbm(x / 80, z / 80, 3) * 9 - 2.2 + 26 * smooth(-420, -560, x) * fbm(x / 60, z / 60, 2);
    if (id === 'kyoto') { const m = smooth(150, 330, z); return fbm(x / 70, z / 70, 2) * 1.2 - 0.4 + m * (fbm(x / 85 + 2, z / 85, 3) * 40 - 8) + 46 * smooth(470, 600, z) * fbm(x / 60, z / 60, 2) + 40 * smooth(-300, -440, x) * fbm(x / 60, z / 60, 2) + 34 * smooth(390, 500, x) * fbm(x / 60, z / 60, 2); }
    if (id === 'chongqing') return (fbm(x / 80 + 5, z / 80, 3) * 52 - 10) * smooth(46, 130, Math.abs(x - 92)) - 0.6;
    if (id === 'haruna') return fbm(x / 85 + 1, z / 85, 4) * 74 - 20;
    if (id === 'volcano') { const c = this.T.def.crater, r = Math.hypot(x - c[0], z - c[1]) * (1 + (noise2(Math.atan2(x - c[0], z - c[1]) * 2.4 + 9, 1.3) - 0.5) * 0.25), cone = 118 * Math.pow(Math.max(0, 1 - r / 112), 1.5) - 26 * smooth(15, 5, r); return Math.max(-21 + fbm(x / 60, z / 60, 3) * 11, cone > 0.5 ? cone + noise2(x / 9, z / 9) * 2.5 - 5 : -40); }
    if (id === 'canyon') { const n = fbm(x / 105 + 3.3, z / 105 + 8.1, 4), m = smooth(0.36, 0.66, n) * 58, s = 11, q = m / s, f = q - Math.floor(q); return (Math.floor(q) + smooth(0.55, 0.95, f)) * s + noise2(x / 14, z / 14) * 2; }
    if (id === 'frost') { const n = fbm(x / 130 + 1.7, z / 130 + 4.4, 4), r = 1 - Math.abs(2 * n - 1) * 1.7; return Math.pow(Math.max(0, r), 2.2) * 62 + noise2(x / 18, z / 18) * 3; }
    return fbm(x / 60, z / 60, 3) * 12 - 4;
  }
  // 撑起地面的路段，以及要往下挖的地方（悬崖边、断口、架空的岔路底下）
  support() {
    const T = this.T, L = this.sup = [], C = this.dig = [], B = this.brs = []; for (let i = 0; i < T.N; i += 3) if (T.bridge[i]) B.push([T.x[i], T.z[i], T.y[i] - 2.8, Math.max(T.wl[i], T.wr[i])]); for (let i = 0; i < T.N; i += 3) if (!T.bridge[i]) L.push([T.x[i], T.z[i], T.y[i], Math.max(T.wl[i], T.wr[i])]);
    for (const F of T.F) for (let q = F.qs; q <= F.qe; q += 3) if (!F.deck) L.push([F.x[q], F.z[q], F.y[q], F.w + F.sh]); else if (q > F.qa && q < F.qb) C.push([F.x[q], F.z[q], F.y[q] - (F.open ? 13 : 8), F.w + 6, F.w + 16, 1]);
    for (let i = 0; i < T.N; i += 3) if (T.op[i] && !T.bridge[i]) for (const s of [-1, 1]) if (T.op[i] & (s < 0 ? 1 : 2)) for (const e of [11, 22]) { const p = this.pt(i, s * ((s > 0 ? T.wr : T.wl)[i] + e)); C.push([p[0], p[2], T.y[i] - 15, 8, 13, 0]); }
    for (const g of T.gaps) if (!g.rift && !T.bridge[g.c]) for (let d = -40; d <= 40; d += 8) { const p = this.pt(g.c, d); C.push([p[0], p[2], T.y[g.c] - 15, g.h * T.step - 1, g.h * T.step + 7, 0]); }
  }
  height(x, z) {
    const T = this.T; let m = 1e9, b = null, sw = 0, sy = 0; for (const p of this.sup) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < m) { m = d; b = p; } const w = 1 / (d * d + 400); sw += w; sy += w * p[2]; }
    const d = Math.sqrt(m), lat = d - b[3], y = lerp(b[2], sy / sw, smooth(0, 26, lat)); let h = lerp(y - (T.def.flat ? 0.9 : 2.2), y * 0.6 + this.hills(x, z), smooth(7, T.def.props === 'volcano' ? 40 : 62, lat));
    if (T.def.lava) h -= 4.5 * smooth(13, 6, polyDist(T.def.lava, x, z));
    if (T.def.rivers) for (const R of T.def.rivers) h -= 8.5 * smooth(R.w + 9, R.w - 3, polyDist(R.p, x, z));
    if (T.gapC >= 0) { const c = T.gapC, a = T.a[c], dx = x - T.x[c], dz = z - T.z[c], al = dx * Math.sin(a) + dz * Math.cos(a) + Math.sin((dx * Math.cos(a) - dz * Math.sin(a)) * 0.045) * 9 * smooth(16, 60, Math.abs(dx * Math.cos(a) - dz * Math.sin(a))), ac = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)), hw = T.gapH * T.step; h -= 36 * smooth(hw + 11, hw - 1, Math.abs(al)) * smooth(175, 110, ac); }
    for (const c of this.brs) { if (h <= c[2]) continue; const r = Math.hypot(c[0] - x, c[1] - z); if (r < c[3] + 11) h = lerp(h, c[2], smooth(c[3] + 11, c[3] + 4, r)); } // 桥面下的地不能拱到路上来
    for (const c of this.dig) { const e = Math.abs(c[0] - x); if (e > c[4]) continue; const r = Math.hypot(c[0] - x, c[1] - z); if (r < c[4] && c[2] < h) h = lerp(h, c[2], smooth(c[4], c[3], r) * (c[5] ? smooth(-1, 3, lat) : 1)); }
    return h;
  }
  clear(x, z, r, onlyGround) { const T = this.T; for (let i = 0; i < T.N; i += 3) { if (onlyGround && T.bridge[i]) continue; const d = Math.hypot(T.x[i] - x, T.z[i] - z); if (d < Math.max(T.wl[i], T.wr[i]) + r) return false; } for (const F of T.F) for (let q = 0; q <= F.n; q += 2) if (Math.hypot(F.x[q] - x, F.z[q] - z) < F.w + F.sh + r && !(onlyGround && F.deck && q > F.qa && q < F.qb)) return false; return true; }
  terrain() {
    const T = this.T, b = T.box, M = 230, S = 7.5, nx = Math.ceil((b.x1 - b.x0 + 2 * M) / S), nz = Math.ceil((b.z1 - b.z0 + 2 * M) / S), H = new Float32Array((nx + 1) * (nz + 1)), P = [], C = [], uvs = [], pal = this.pal;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = b.x0 - M + i * S, z = b.z0 - M + j * S; const h = H[j * (nx + 1) + i] = this.height(x, z); P.push(x, h, z); uvs.push(0, 0); }
    const at = (i, j) => H[clamp(j, 0, nz) * (nx + 1) + clamp(i, 0, nx)], sand = col(pal.sand), r1 = col(pal.rock), r2 = col(pal.rock2), c = new T3.Color(), N = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * S), dz = (at(i, j + 1) - at(i, j - 1)) / (2 * S), l = Math.hypot(dx, 1, dz); N.push(-dx / l, 1 / l, -dz / l); const st = smooth(0.35, 0.8, Math.hypot(dx, dz)), h = at(i, j); c.copy(r1).lerp(r2, smooth(0.35, 0.65, noise2(h / 7, 3.3))); c.lerpColors(sand, c, st); if (T.def.props === 'volcano') { const gx = P[(j * (nx + 1) + i) * 3], gz = P[(j * (nx + 1) + i) * 3 + 2], v = smooth(-0.6, 1.4, h) * smooth(34, 16, h) * smooth(0.34, 0.5, fbm(gx / 38 + 5, gz / 38, 2)) * (1 - st); c.lerp(this.gc || (this.gc = col(0x86b552)), v * 0.95); } if (T.def.props === 'dublin') { const gx = P[(j * (nx + 1) + i) * 3]; c.lerp(this.gc || (this.gc = col(0xf0dca0)), smooth(16, 26, gx) * smooth(1.6, -0.6, h)); } C.push(c.r, c.g, c.b); }
    // 分块，便于视锥剔除
    const B = 24; for (let bj = 0; bj < nz; bj += B) for (let bi = 0; bi < nx; bi += B) { const g = new T3.BufferGeometry(), p = [], n = [], cc = [], uu = [], ix = [], w = Math.min(B, nx - bi), h = Math.min(B, nz - bj); for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const k = ((bj + j) * (nx + 1) + bi + i) * 3; p.push(P[k], P[k + 1], P[k + 2]); n.push(N[k], N[k + 1], N[k + 2]); cc.push(C[k], C[k + 1], C[k + 2]); uu.push(0, 0); } for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b2 = a + 1, d = a + w + 1, e = d + 1; ix.push(a, d, b2, b2, d, e); } g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(cc, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uu, 2)); g.setIndex(ix); g.computeBoundingSphere(); const m = new T3.Mesh(g, this.terrMat || (this.terrMat = ink({ map: textures().rock, map2: textures().ground, tri: true, scale: 0.05, crease: 0.12, id: 0.44 }))); m.matrixAutoUpdate = false; this.root.add(m); }
    // 远山剪影
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, rad = Math.max(b.x1 - b.x0, b.z1 - b.z0) * 0.5 + 330, R = this.R; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + R() * 0.1, x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad, w = 60 + R() * 90, h = 50 + R() * 95; const g = this.bag('rock', x, z); if (CITY[T.def.props] && T.def.far !== 'hill') { if (T.def.far === 'none') continue; for (let q = 0; q < 3; q++) this.farTower(x + (R() - 0.5) * w * 1.4, z + (R() - 0.5) * w * 1.4, w * 0.3, h * (0.5 + R() * 0.9), R()); } else if (T.def.props === 'asahikawa') { const e = Math.cos(a) < 0.2 ? 1 : 0.4; g.cyl(w * 0.1, w * 1.1, h * 1.1 * e, x, h * 0.3 * e, z, 0xc4cee6, { seg: 7, ry: R() * 3 }); } else if (T.def.props === 'city') { for (let q = 0; q < 3; q++) g.box(w * 0.34, h * (0.6 + R() * 0.9), w * 0.34, x + (R() - 0.5) * w, h * 0.35, z + (R() - 0.5) * w, pal.rock2, { ry: R() }); } else if (T.def.props === 'volcano') { if (i % 3 === 0) g.cyl(w * 0.2, w * 0.9, h * 0.5, x * 1.25, 0, z * 1.25, pal.rock, { seg: 7, ry: R() * 3 }); } else if (T.def.far === 'hill') { g.cyl(w * 0.1, w * 1.5, h * 0.95, x, h * 0.3, z, i % 2 ? pal.rock : pal.rock2, { seg: 8, ry: R() * 3 }); g.cyl(w * 0.08, w * 1.1, h * 0.7, x + (R() - 0.5) * w * 1.8, h * 0.2, z + (R() - 0.5) * w * 1.8, i % 2 ? pal.rock2 : pal.rock, { seg: 7, ry: R() * 3 }); } else g.cyl(w * (T.def.props === 'frost' ? 0.06 : 0.55), w * 0.8, h, x, h * 0.35, z, i % 2 ? pal.rock : pal.rock2, { seg: 7, ry: R() * 3 }); }
  }
  // ——— 起点门 ———
  gantry() {
    const T = this.T, i = 2, a = T.a[i], pal = this.pal, m = this.bag('metal', T.x[i], T.z[i]), L = this.pt(i, -T.wl[i] - 1.2), Rr = this.pt(i, T.wr[i] + 1.2);
    for (const p of [L, Rr]) { for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) m.rod([p[0] + dx, p[1] - 1, p[2] + dz], [p[0] + dx * 0.7, p[1] + 9.4, p[2] + dz * 0.7], 0.16, 0xb0573a); for (let y = 0; y < 5; y++) { const s = y % 2 ? 1 : -1; m.rod([p[0] - 0.75 * s, p[1] + y * 1.9, p[2] - 0.75], [p[0] + 0.7 * s, p[1] + y * 1.9 + 1.9, p[2] - 0.7], 0.09, STEEL); m.rod([p[0] - 0.75, p[1] + y * 1.9, p[2] - 0.75 * s], [p[0] - 0.7, p[1] + y * 1.9 + 1.9, p[2] + 0.7 * s], 0.09, STEEL); } m.tor(0.8, 0.36, p[0], p[1] + 0.3, p[2], 0x3b3338, { rx: Math.PI / 2 }); }
    m.rod([L[0], L[1] + 9.4, L[2]], [Rr[0], Rr[1] + 9.4, Rr[2]], 0.28, 0xb0573a); m.rod([L[0], L[1] + 6.2, L[2]], [Rr[0], Rr[1] + 6.2, Rr[2]], 0.2, 0xb0573a);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const t = new T3.CanvasTexture(cv); (this.drawBan = () => { const g = cv.getContext('2d'); g.fillStyle = '#ffc21a'; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#1c1412'; for (let x = 0; x < 7; x++) for (let y = 0; y < 7; y++) if ((x + y) % 2) { g.fillRect(x * 23, y * 23, 23, 23); g.fillRect(1024 - 161 + x * 23, y * 23, 23, 23); }
    g.font = `400 132px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 20; g.strokeStyle = '#1c1412'; const bt = T.def.banner || '废 铁 狂 飙'; g.strokeText(bt, 518, 88); g.fillStyle = '#fff6df'; g.fillText(bt, 512, 82); g.lineWidth = 12; g.strokeRect(5, 5, 1014, 150); t.needsUpdate = true; })();
    t.anisotropy = 4; const ban = new Geo(), W = Math.hypot(Rr[0] - L[0], Rr[2] - L[2]); ban.quad([-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, 3, 0], [-W / 2, 3, 0], 0xffffff); const bm = new T3.Mesh(ban.build(), ink({ map: t, crease: 0, hatch: 0, glow: 0.35, side: T3.DoubleSide })); bm.position.set((L[0] + Rr[0]) / 2 - Math.sin(a) * 0.35, L[1] + 6.35, (L[2] + Rr[2]) / 2 - Math.cos(a) * 0.35); bm.rotation.y = a + Math.PI; this.root.add(bm);
    this.lamps = [0, 1, 2].map(q => { const e = new T3.Mesh(new T3.IcosahedronGeometry(0.62, 2), ink({ glow: 1, hatch: 0, colors: false, tint: 0x3a2a2c })); const d = (q - 1) * 2.2; e.position.set(bm.position.x - Math.cos(a) * d - Math.sin(a) * 0.5, L[1] + 5.4, bm.position.z + Math.sin(a) * d - Math.cos(a) * 0.5); this.root.add(e); return e; });
    // 终点线格子
    const k = this.bag('kerb', T.x[0], T.z[0]); for (let r = 0; r < 3; r++) for (let q = 0; q < 14; q++) { const w = T.hw[0] * 2 / 14, d0 = -T.hw[0] + q * w, f = (d, s) => { const p = this.pt(0, d, 0.035); const aa = T.a[0]; return [p[0] + Math.sin(aa) * s, p[1], p[2] + Math.cos(aa) * s]; }; k.quad(f(d0, r * 1.3), f(d0 + w, r * 1.3), f(d0 + w, r * 1.3 + 1.3), f(d0, r * 1.3 + 1.3), (q + r) % 2 ? 0x2a2022 : 0xfff6df, [0.3, 0.3, 0.45, 0.3, 0.45, 0.45, 0.3, 0.45]); }
  }
  setLamps(n) { this.lamps.forEach((l, i) => l.material.uniforms.uTint.value.set(n === 4 ? 0x5df06a : i < n ? 0xff2b3c : 0x3a2a2c)); }
  corners() { if (this.T.def.props === 'haruna') return;
    const T = this.T, pal = this.pal; let last = -99;
    for (let i = 0; i < T.N; i += 2) {
      if (Math.abs(T.k[i]) < 0.03 || i - last < 7 || T.tunnel[i] || T.gap[i]) continue; const s = T.k[i] > 0 ? 1 : -1; if (T.nw[i] & (s < 0 ? 1 : 2)) continue; last = i; const w = (s > 0 ? T.wr : T.wl)[i] + 0.7, p = this.pt(i, s * w), a = T.a[i], m = this.bag('metal', p[0], p[2]), g = this.bag('glow', p[0], p[2]);
      const ry = a + s * 1.0; m.box(2.6, 1.7, 0.14, p[0], p[1] + 2.25, p[2], INK, { ry }); m.rod([p[0], p[1] - 0.5, p[2]], [p[0], p[1] + 1.6, p[2]], 0.11, STEEL);
      const b = mat(p[0], p[1] + 2.25, p[2], 0, ry + Math.PI, 0); g.at(b); const dir = s; for (const o of [-0.55, 0.25]) { const x = o * -dir; for (const u of [-1, 1]) g.quad(...(u * dir > 0 ? [[x, 0, 0.1], [x + 0.42, 0, 0.1], [x + 0.42 - 0.6 * dir, 0.62 * u, 0.1], [x - 0.6 * dir, 0.62 * u, 0.1]] : [[x + 0.42, 0, 0.1], [x, 0, 0.1], [x - 0.6 * dir, 0.62 * u, 0.1], [x + 0.42 - 0.6 * dir, 0.62 * u, 0.1]]).map(q => q), pal.accent); } g.at(null);
    }
  }

  // ——— 布景 ———
  scenery() {
    const T = this.T, N = T.N, R = this.R, id = T.def.props, pal = this.pal, o = {};
    const spot = (near, far, r, tries = 12) => { for (let q = 0; q < tries; q++) { const i = Math.floor(R() * N), s = R() < 0.5 ? -1 : 1, d = (s > 0 ? T.wr : T.wl)[i] + near + R() * (far - near); T.at(i, s * d, o); if (!this.clear(o.x, o.z, r)) continue; const e = Math.max(2.5, r * 0.6), hs = [[0, 0], [e, e], [-e, e], [e, -e], [-e, -e]].map(q => this.height(o.x + q[0], o.z + q[1])), lo = Math.min(...hs); if (Math.max(...hs) - lo < 3 + r * 0.25) return { x: o.x, z: o.z, y: lo, a: o.a + (s > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.PI, i, s }; } return null; };
    const rock = (p, r) => { const g = this.bag('rock', p.x, p.z), n = 1 + Math.floor(R() * 3); for (let q = 0; q < n; q++) { const rr = r * (1 - q * 0.28); g.box(rr * 1.7, rr * (1.3 + R()), rr * 1.5, p.x + (R() - 0.5) * r * 1.4, p.y + rr * 0.35, p.z + (R() - 0.5) * r * 1.4, R() < 0.5 ? pal.rock : pal.rock2, { ry: R() * 3, rz: (R() - 0.5) * 0.35, tx: 0.5 + R() * 0.3, tz: 0.5 + R() * 0.3 }); } };
    const barrel = (p, c) => { const m = this.bag('metal', p.x, p.z); for (let q = 0; q < 3; q++) { const x = p.x + (R() - 0.5) * 3, z = p.z + (R() - 0.5) * 3; m.cyl(0.5, 0.5, 1.4, x, p.y + 0.7, z, c[Math.floor(R() * c.length)], { seg: 10, ry: R() * 3 }); m.cyl(0.54, 0.54, 0.1, x, p.y + 1.0, z, INK, { seg: 10 }); m.cyl(0.54, 0.54, 0.1, x, p.y + 0.45, z, INK, { seg: 10 }); } };
    const board = (p, i, w = 9) => { const m = this.bag('metal', p.x, p.z), g = this.bag('sign', p.x, p.z), h = w / 2, y = p.y + 5.5, u = (i % 2) * 0.5, v = 0.75 - (i >> 1) * 0.25; const f = mat(p.x, y, p.z, 0, p.a, (R() - 0.5) * 0.09); m.at(f); m.box(w + 0.5, h + 0.5, 0.3, 0, h / 2, -0.25, 0x7a4e38); m.at(null); for (const s of [-0.36, 0.36]) { const x = p.x + Math.cos(p.a) * s * w, z = p.z - Math.sin(p.a) * s * w; m.rod([x, p.y - 2, z], [x, y + 0.5, z], 0.24, 0x7a4e38); m.rod([x - Math.sin(p.a) * 3, p.y - 2, z - Math.cos(p.a) * 3], [x, y, z], 0.14, 0x7a4e38); } g.at(f); g.quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], 0xffffff, [u, v, u + 0.5, v, u + 0.5, v + 0.25, u, v + 0.25]); g.at(null); };
    // 面向来车的广告牌
    let bi = 0; for (let q = 0; q < 8; q++) { if (id === 'asahikawa') break; const i = Math.floor(N * (q + 0.35) / 8), s = T.k[i] > 0 ? 1 : -1, w = (s > 0 ? T.wr : T.wl)[i]; if (T.tunnel[i] || T.bridge[i]) continue; T.at(i, s * (w + 7.5), o); if (!this.clear(o.x, o.z, 5.5)) continue; board({ x: o.x, z: o.z, y: T.y[i] - 0.5, a: T.a[i] + Math.PI + s * -0.45 }, bi++ % 8); }
    const shack = p => { const m = this.bag('metal', p.x, p.z), s = this.bag('sheet', p.x, p.z); m.at(mat(p.x, p.y, p.z, 0, p.a + (R() - 0.5), 0)); const c = [0xa8683f, 0x5c8f8a, 0xc99a4e, 0x8a7f86][Math.floor(R() * 4)]; m.box(6, 4, 5, 0, 1.6, 0, c, { rz: 0.04 }); m.box(7, 0.35, 6, 0, 3.9, 0.2, 0x7a4e38, { rz: 0.1, rx: 0.06 }); m.box(1.4, 2.4, 0.2, -1.2, 1.2, 2.55, INK); m.box(1.6, 1.1, 0.2, 1.4, 2.1, 2.55, 0xffd86b); m.cyl(0.3, 0.3, 2.4, 2, 5, -1, STEEL); m.cyl(1.1, 1.1, 2.2, -4.4, 1.6, 0.4, 0x4f8f7a); m.box(3, 0.2, 2, 4.2, 2.9, 1.2, 0xc99a4e, { rz: -0.14 }); m.rod([5.4, 0, 2], [5.4, 2.8, 2], 0.1, 0x7a4e38); m.at(null); };

    if (CITY[id]) { CITY[id](this, { spot, board }); return; }
    if (id === 'asahikawa') { buildCity(this, { spot, board }); return; }
    if (id === 'volcano') { buildIsland(this, { spot, rock, barrel, shack }); return; }
    if (id === 'canyon') {
      const cactus = p => { const m = this.bag('leaf', p.x, p.z), h = 3 + R() * 3.5, C = R() < 0.5 ? 0x5fa35a : 0x7fae4e, r = 0.42 + R() * 0.15; m.cyl(r * 0.9, r, h, p.x, p.y + h / 2 - 0.4, p.z, C, { seg: 8 }); m.ball(r * 0.92, p.x, p.y + h - 0.4, p.z, C); const a = R() * 3; for (const s of [-1, 1]) { if (R() < 0.25) continue; const y = p.y + h * (0.35 + R() * 0.25), dx = Math.cos(a) * s, dz = Math.sin(a) * s, l = 1 + R() * 1.5; m.rod([p.x, y, p.z], [p.x + dx * 1.1, y + 0.1, p.z + dz * 1.1], r * 0.62, C, 7); m.rod([p.x + dx * 1.1, y - 0.1, p.z + dz * 1.1], [p.x + dx * 1.15, y + l, p.z + dz * 1.15], r * 0.62, C, 7, r * 0.5); } };
      const pump = p => { const m = this.bag('metal', p.x, p.z); m.at(mat(p.x, p.y, p.z, 0, p.a + 1, 0, 1.5)); m.box(5, 0.5, 2, 0, 0, 0, 0x6a5a5c); for (const s of [-1, 1]) m.rod([s * 1.2, 0, s * 0.6], [0, 4.6, 0], 0.18, 0xe2a52f); m.box(7, 0.55, 0.5, 0, 4.8, 0, 0xe2a52f, { rz: 0.22 }); m.box(1.1, 1.9, 0.8, 3.5, 5.3, 0, 0xc9462c, { rz: 0.22, tz: 0.6 }); m.rod([3.9, 0, 0], [3.9, 4.4, 0], 0.07, INK); m.cyl(1.1, 1.1, 0.5, -2.8, 1.6, 0, 0xc9462c, { rx: 1.57 }); m.rod([-2.8, 1.6, 0.3], [-3.3, 4.2, 0], 0.12, INK); m.at(null); };
      for (let q = 0; q < 90; q++) { const p = spot(3, 46, 2.5); if (p) cactus(p); } for (let q = 0; q < 120; q++) { const p = spot(4, 60, 3.5); if (p) rock(p, 1 + R() * 3.2); } for (let q = 0; q < 16; q++) { const p = spot(5, 20, 3); if (p) barrel(p, [0xe2323f, 0x4f8f7a, 0xc99a4e]); } for (let q = 0; q < 9; q++) { const p = spot(12, 34, 8); if (p) shack(p); } for (let q = 0; q < 8; q++) { const p = spot(16, 44, 9); if (p) pump(p); }
      this.tunnel(); this.ribs(Math.floor(N * 0.075), 6); this.ribs(Math.floor(N * 0.905), 5);
      for (let q = 0; q < 5; q++) { const p = spot(30, 80, 16); if (p) { const g = this.bag('rock', p.x, p.z), h = 34 + R() * 34; let y = p.y - 6, r = 15 + R() * 8; for (let e = 0; e < 5; e++) { const hh = h / 5; g.cyl(r * (0.93 - 0.04 * e), r, hh, p.x, y + hh / 2, p.z, e % 2 ? pal.rock : pal.rock2, { seg: 8, ry: e * 0.3 }); y += hh; r *= e === 3 ? 1.22 : 0.86; } } }
    } else if (id === 'city') {
      const cont = [0xb0493a, 0x2f8f8a, 0xd19a2c, 0x5a56a8, 0x8a7f86, 0xc9552f], neon = [0x19e0c8, 0xff3d8b, 0xffd23a, 0x9a6bff, 0xff6a1f];
      const stack = p => { const m = this.bag('sheet', p.x, p.z), n = 1 + Math.floor(R() * 4); for (let y = 0; y < n; y++) m.box(3.1, 3, 7.4, p.x + (R() - 0.5), p.y + 1.2 + y * 3, p.z + (R() - 0.5), cont[Math.floor(R() * 6)], { ry: p.a + (R() - 0.5) * 0.4, uv: 0.13 }); if (R() < 0.5) this.bag('glow', p.x, p.z).box(3.2, 0.16, 0.2, p.x, p.y + n * 3 - 0.2, p.z, neon[Math.floor(R() * 5)], { ry: p.a }); };
      const tower = p => { const m = this.bag('metal', p.x, p.z), g = this.bag('glow', p.x, p.z), h = 16 + R() * 34, w = 7 + R() * 7, c = [0x574a72, 0x43577a, 0x6a4468][Math.floor(R() * 3)]; m.at(mat(p.x, p.y, p.z, 0, p.a, 0)); g.at(mat(p.x, p.y, p.z, 0, p.a, 0)); m.box(w, h, w, 0, h / 2 - 3, 0, c, { tx: 0.9, tz: 0.9, uv: 0.1 }); m.box(w * 0.6, h * 0.24, w * 0.6, 0, h * 1.08 - 3, 0, c); for (let y = 2; y < h - 6; y += 3.2) for (let x = -1; x <= 1; x++) if (R() < 0.6) g.box(w * 0.18, 1.3, 0.2, x * w * 0.29, y, w * 0.49, R() < 0.7 ? 0xffd86b : 0x8ff0e0); const nc = neon[Math.floor(R() * 5)]; g.box(1.1, h * 0.5, 0.3, w * 0.53, h * 0.5, w * 0.4, nc); g.rod([0, h * 1.18 - 3, 0], [0, h * 1.18 + 4, 0], 0.12, 0xff2b3c, 5); m.at(null); g.at(null); };
      const pile = p => { const m = this.bag('metal', p.x, p.z); for (let q = 0; q < 6; q++) { const c = cont[Math.floor(R() * 6)], x = p.x + (R() - 0.5) * 5, z = p.z + (R() - 0.5) * 5, y = p.y + 0.5 + q * 0.75, ry = R() * 3, rz = (R() - 0.5) * 0.6; m.box(2, 0.8, 4, x, y, z, c, { ry, rz }); m.box(1.7, 0.7, 2, x, y + 0.7, z, c, { ry, rz, tx: 0.75, tz: 0.65 }); } };
      const lamp = (i, s) => { const p = this.pt(i, s * ((s > 0 ? T.wr : T.wl)[i] + 0.9)), q = this.pt(i, s * ((s > 0 ? T.wr : T.wl)[i] - 3)), m = this.bag('metal', p[0], p[2]), g = this.bag('glow', p[0], p[2]); m.rod([p[0], p[1] - 1, p[2]], [p[0], p[1] + 7.6, p[2]], 0.14, 0x574a72); m.rod([p[0], p[1] + 7.6, p[2]], [q[0], q[1] + 8, q[2]], 0.1, 0x574a72); g.box(1.3, 0.25, 0.7, q[0], q[1] + 7.8, q[2], neon[(i >> 4) % 5], { ry: T.a[i] }); };
      for (let i = 8; i < N; i += 22) if (!T.gap[i]) lamp(i, (i / 22 | 0) % 2 ? 1 : -1);
      for (let q = 0; q < 75; q++) { const p = spot(5, 34, 5); if (p) stack(p); } for (let q = 0; q < 46; q++) { const p = spot(16, 90, 9); if (p) tower(p); } for (let q = 0; q < 40; q++) { const p = spot(4, 30, 4.5); if (p) pile(p); } for (let q = 0; q < 20; q++) { const p = spot(3.5, 14, 2.5); if (p) barrel(p, [0xe2323f, 0x19a0a0, 0xd19a2c]); }
      for (let q = 0; q < 4; q++) { const p = spot(14, 30, 6); if (!p) continue; const m = this.bag('metal', p.x, p.z); m.at(mat(p.x, p.y, p.z, 0, p.a, 0)); m.box(3, 26, 3, 0, 12, 0, 0xe2a52f, { uv: 0.3 }); m.box(2.4, 2.4, 30, 0, 26, 9, 0xe2a52f, { uv: 0.3 }); m.box(4, 3, 5, 0, 26.5, -5, 0x574a72); m.rod([0, 25, 20], [0, 12, 20], 0.1, INK); m.tor(1, 0.3, 0, 12, 20, 0xe2323f); m.box(2, 0.8, 4, 0, 10.2, 20, 0xc9552f, { rz: 0.3, ry: 0.5 }); m.box(1.7, 0.7, 2, 0.1, 10.9, 20, 0xc9552f, { rz: 0.3, ry: 0.5 }); m.at(null); }
    } else {
      const pine = p => { const m = this.bag('leaf', p.x, p.z), h = 5 + R() * 6; m.cyl(0.25, 0.36, 2, p.x, p.y + 0.6, p.z, 0x6a4a3a, { seg: 6 }); for (let e = 0; e < 3; e++) { const r = (1 - e * 0.27) * h * 0.3, y = p.y + 1.4 + e * h * 0.24; m.cyl(0.05, r, h * 0.36, p.x, y + h * 0.18, p.z, e % 2 ? 0x3f7a78 : 0x356a6c, { seg: 7, ry: e }); m.cyl(0.04, r * 0.62, h * 0.2, p.x, y + h * 0.27, p.z, 0xffffff, { seg: 7, ry: e }); } };
      const flare = p => { const m = this.bag('metal', p.x, p.z), h = 20 + R() * 16; m.cyl(0.8, 1.5, h, p.x, p.y + h / 2 - 2, p.z, 0xb0573a, { seg: 9 }); for (let y = 4; y < h - 2; y += 5) m.tor(1.6, 0.14, p.x, p.y + y, p.z, STEEL, { rx: 1.57, seg: 10 }); m.cyl(1.2, 0.8, 1.6, p.x, p.y + h - 1.5, p.z, INK, { seg: 9 }); const g = this.bag('glow', p.x, p.z); g.cyl(0.05, 1.5, 6, p.x + 0.5, p.y + h + 2, p.z, 0xff8a1f, { seg: 7, rz: -0.18 }); g.cyl(0.05, 0.9, 4, p.x + 0.3, p.y + h + 1.2, p.z, 0xffe14d, { seg: 7, rz: -0.12 }); };
      const tank = p => { const m = this.bag('metal', p.x, p.z), r = 4 + R() * 3; m.cyl(r, r, 6, p.x, p.y + 2, p.z, [0xd8cfc0, 0xc9552f, 0x6f9aa8][Math.floor(R() * 3)], { seg: 14 }); m.cyl(r * 0.3, r * 1.02, 1.6, p.x, p.y + 5.8, p.z, 0xffffff, { seg: 14 }); m.tor(r + 0.1, 0.18, p.x, p.y + 3.4, p.z, INK, { rx: 1.57, seg: 16 }); m.rod([p.x + r, p.y + 1, p.z], [p.x + r + 6, p.y + 1, p.z + 2], 0.45, 0xe2a52f, 8); };
      for (let q = 0; q < 170; q++) { const p = spot(4, 80, 3); if (p) pine(p); } for (let q = 0; q < 70; q++) { const p = spot(4, 60, 3.5); if (p) rock(p, 1 + R() * 3); } for (let q = 0; q < 9; q++) { const p = spot(14, 50, 6); if (p) flare(p); } for (let q = 0; q < 12; q++) { const p = spot(10, 34, 9); if (p) tank(p); } for (let q = 0; q < 14; q++) { const p = spot(4, 16, 3); if (p) barrel(p, [0xe2323f, 0x4f8f7a, 0xc99a4e]); } for (let q = 0; q < 6; q++) { const p = spot(12, 30, 8); if (p) shack(p); }
      this.pipes(Math.floor(N * 0.3)); this.pipes(Math.floor(N * 0.83)); this.ribs(Math.floor(N * 0.115), 5);
    }
  }
  ribs(s0, n) { // 巨兽肋骨拱门
    const T = this.T; for (let q = 0; q < n; q++) { const i = mod(s0 + q * 6, T.N); if (T.gap[i] || T.ramp[i]) continue; const g = this.bag('leaf', T.x[i], T.z[i]), W = Math.max(T.wl[i], T.wr[i]) + 2.6, H = 11 + Math.sin(q / (n - 1) * Math.PI) * 4; for (const s of [-1, 1]) { let pv = this.pt(i, s * W, -2); for (let e = 1; e <= 6; e++) { const a = e / 6 * 1.42, p = this.pt(i, s * W * Math.cos(a), H * Math.sin(a)); g.rod(pv, p, 0.78 - e * 0.09, BONE, 7, 0.7 - e * 0.09); pv = p; } } }
    const g = this.bag('leaf', T.x[s0], T.z[s0]); for (let q = 0; q < n * 2 - 1; q++) { const i = mod(s0 + q * 3, T.N), H = 11.3 + Math.sin(q / (n * 2 - 2) * Math.PI) * 4, p = this.pt(i, 0, H); g.box(1.7, 1.3, 3.2, p[0], p[1], p[2], 0xe6d6b4, { ry: T.a[i], tx: 0.4 }); }
  }
  pipes(i) { const T = this.T, m = this.bag('metal', T.x[i], T.z[i]); for (const q of [0, 5]) { const L = this.pt(i + q, -T.wl[i] - 2, -2), Rr = this.pt(i + q, T.wr[i] + 2, -2), up = p => [p[0], p[1] + 11, p[2]]; m.rod(L, up(L), 0.6, 0xe2a52f, 9); m.rod(Rr, up(Rr), 0.6, 0xe2a52f, 9); m.rod(up(L), up(Rr), 0.62, 0xe2a52f, 9); for (const p of [up(L), up(Rr)]) m.ball(0.95, p[0], p[1], p[2], 0xc9552f); } }
  tunnel() { // 矿洞：木架 + 岩壁
    const T = this.T, N = T.N, pal = this.pal, seg = 9; let k = 0;
    for (let i = 0; i < N; i++) {
      if (!T.tunnel[i]) continue; const n = T.tunnel[(i + 1) % N]; k++; const prof = (ii, e, out) => { const W = Math.max(T.wl[mod(ii, N)], T.wr[mod(ii, N)]) + 0.9 + out, a = -0.12 + e / seg * (Math.PI + 0.24), w = 1 + (noise2(mod(ii, N) * 0.6, e * 2.1) - 0.5) * 0.1; return this.pt(ii, -Math.cos(a) * W * w, Math.max(-0.4, Math.sin(a) * (11.5 + out) * w)); };
      if (n) { const g = this.bag('rock', T.x[i], T.z[i]); for (let e = 0; e < seg; e++) { const c = col(e % 2 ? pal.rock : pal.rock2).multiplyScalar(0.62); g.quad(prof(i, e, 0), prof(i + 1, e, 0), prof(i + 1, e + 1, 0), prof(i, e + 1, 0), c); if (k % 2) g.quad(prof(i + 2, e, 7), prof(i, e, 7), prof(i, e + 1, 7), prof(i + 2, e + 1, 7), e % 2 ? pal.rock : pal.rock2); } }
      if (k % 7 === 1) { const m = this.bag('metal', T.x[i], T.z[i]), W = Math.max(T.wl[i], T.wr[i]) + 0.1, L = this.pt(i, -W, -0.3), Rr = this.pt(i, W, -0.3), up = p => [p[0], p[1] + 7.4, p[2]]; m.rod(L, up(L), 0.36, 0x9a6a3c, 5); m.rod(Rr, up(Rr), 0.36, 0x9a6a3c, 5); m.rod(up(L), up(Rr), 0.36, 0x9a6a3c, 5); const c = this.pt(i, 0, 6.9); this.bag('glow', c[0], c[2]).box(0.8, 0.5, 0.8, c[0], c[1], c[2], 0xffd86b); m.rod(c, [c[0], c[1] + 0.6, c[2]], 0.06, INK, 4); }
      if (!T.tunnel[mod(i - 1, N)] || !n) { const f = !n ? 1 : -1, g = this.bag('rock', T.x[i], T.z[i]); for (let e = 0; e < seg; e++) { const A = prof(i, e, 0), B = prof(i, e + 1, 0), C = prof(i, e + 1, 7), D = prof(i, e, 7); g.quad(D, C, B, A, pal.rock); g.quad(A, B, C, D, pal.rock); } }
    }
  }

  // ——— 会动的东西 ———
  dynamics() {
    const T = this.T, tx = textures(), r = this.root; this.d = new T3.Object3D();
    const inst = (g, m, n) => { const q = new T3.InstancedMesh(g, m, n); q.frustumCulled = false; r.add(q); return q; };
    this.boxM = inst(new T3.BoxGeometry(1.7, 1.7, 1.7), ink({ map: tx.crate, colors: false, tint: 0xffa63a, hatch: 0.6, glow: 0.35, id: 0.8 }), T.boxes.length);
    this.boltM = inst(boltGeo(), ink({ glow: 0.35, id: 0.85 }), T.bolts.length);
    const pg = new Geo(); for (const p of T.pads) { const hw = 2.2, L = 3.4, f = (d, s) => { const o = {}; T.at(p.s + s / T.step, p.d + d, o); return [o.x, o.y + 0.06, o.z]; }; pg.quad(f(-hw, -L), f(hw, -L), f(hw, L), f(-hw, L), 0xffffff); }
    this.padM = new T3.Mesh(pg.build(), overlay(`uniform vec3 a; void main(){ float y = vUv.y*3.0 - uT*2.6 - abs(vUv.x-0.5)*1.5; float f = fract(y); float e = min(min(vUv.x,1.0-vUv.x)*4.4, min(vUv.y,1.0-vUv.y)*6.8); vec3 c = f<0.5 ? a : vec3(0.14,0.10,0.12); c = mix(c, vec3(0.09,0.07,0.07), smoothstep(0.07,0.03,min(abs(f-0.5),min(f,1.0-f)))); c = mix(vec3(1.0,0.76,0.1), c, step(0.32,e)); c = mix(vec3(0.09,0.07,0.07), c, step(0.12,e)); gl_FragColor = vec4(c, 1.0); }`, { a: { value: col(0x25d8ff) } }, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.padM.renderOrder = 1; r.add(this.padM);
    const pool = (g, n) => { const m = ink({ map: tx.metal }), a = []; for (let i = 0; i < n; i++) { const q = new T3.Mesh(g, m); q.visible = false; r.add(q); a.push(q); } return a; };
    this.saws = pool(sawGeo(), 8); this.bombs = pool(bombGeo(), 8); this.oils = pool(oilGeo(), 16); this.spikes = pool(spikeGeo(), 10);
    const slick = overlay(`void main(){ vec2 p = vUv-0.5; float a = atan(p.y,p.x), r = length(p)*2.0; float e = 0.78+0.12*sin(a*5.0)+0.07*sin(a*9.0+1.0); if(r>e) discard; float s = step(0.6, sin((p.x+p.y)*26.0)); gl_FragColor = vec4(mix(vec3(0.10,0.08,0.13), vec3(0.42,0.36,0.62), s*step(r,e-0.2)*0.6), 0.93); }`, {}, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.slicks = this.oils.map(() => { const m = new T3.Mesh(new T3.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), slick); m.visible = false; m.renderOrder = 1; r.add(m); return m; });
    this.blast = overlay(`uniform float k; void main(){ float r = length(vUv-0.5)*2.0, a = atan(vUv.y-0.5,vUv.x-0.5); float e = k*(0.9+0.08*sin(a*9.0)); if(r>e||r<e*0.72*k) discard; gl_FragColor = vec4(r>e*0.94?vec3(0.09,0.07,0.07):vec3(0.78,0.88,0.23), 0.9); }`, { k: { value: 0 } });
    this.rings = this.bombs.map(() => { const m = new T3.Mesh(new T3.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), this.blast.clone()); m.material.uniforms.uT = U.uT; m.visible = false; r.add(m); return m; });
    if (T.def.snow) { this.snow = new Snowfall(3600); r.add(this.snow.mesh); } if (T.def.fall) { this.snow = new Falling(T.def.fall); r.add(this.snow.mesh); }
    this.traf = []; this.magLine = new T3.Mesh(new T3.CylinderGeometry(0.13, 0.13, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), ink({ glow: 1, colors: false, tint: 0xff3d5a, hatch: 0 })); this.magLine.visible = false; r.add(this.magLine);
  }
  addTraffic(list) { const m = carMat({ gloss: 0.9, id: 0.4 }), cache = {}; for (const o of list) { const k = o.kind + '_' + o.col, g = cache[k] || (cache[k] = this.T.def.snow && o.kind === 0 ? plowGeo() : trafficGeo(o.kind, COLORS[o.col].a)), q = new T3.Mesh(g, m); this.root.add(q); this.traf.push(q); } }
  update(race, t, dt, cam) {
    if (this.woods) for (const m of this.woods) { const c = m.boundingSphere.center; m.visible = (c.x - cam.position.x) ** 2 + (c.z - cam.position.z) ** 2 < (330 + m.boundingSphere.radius) ** 2; }
    U.uT.value = t % 1000; this.sky.position.copy(cam.position); if (this.snow) { this.snow.update(cam, dt, t); if (this.T.def.fall === 'rain' && race.my) this.snow.mesh.visible = !this.T.tunnel[Math.floor(mod(race.my.k.s, this.T.N))]; } if (this.tick) this.tick(t); if (this.fans) this.fans(t); this.dv.update(race, t, dt); const T = this.T, d = this.d, item = race.mode === 'item';
    for (let i = 0; i < T.boxes.length; i++) { const b = T.boxes[i], on = (item || race.du) && race.boxT[i] <= 0; d.position.set(b.x, b.y + 1.5 + Math.sin(t * 2.4 + i) * 0.16, b.z); d.rotation.set(0.35, t * 1.5 + i, 0.2); d.scale.setScalar(on ? 1 : (item || race.du) && race.boxT[i] < 0.3 ? 1 - race.boxT[i] / 0.3 : 0.0001); d.updateMatrix(); this.boxM.setMatrixAt(i, d.matrix); } this.boxM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < T.bolts.length; i++) { const b = T.bolts[i]; d.position.set(b.x, b.y + 0.95, b.z); d.rotation.set(0, t * 3 + i * 0.4, 0); d.scale.setScalar(race.boltT[i] <= 0 ? 0.95 : 0.0001); d.updateMatrix(); this.boltM.setMatrixAt(i, d.matrix); } this.boltM.instanceMatrix.needsUpdate = true;
    let oi = 0, si = 0; for (const o of race.traps.values()) { if (o.type === 'oil' && oi < this.oils.length) { const q = this.oils[oi], s = this.slicks[oi++]; q.visible = s.visible = true; const g = Math.min(1, o.age * 3); q.position.set(o.x, o.y + (1 - g) * 1.5, o.z); q.rotation.y = o.d * 3; s.position.set(o.x, o.y + 0.07, o.z); s.rotation.y = o.d * 2; s.scale.setScalar(g); } else if (o.type === 'spike' && si < this.spikes.length) { const q = this.spikes[si++]; q.visible = true; q.position.set(o.x, o.y, o.z); q.rotation.y = T.a[Math.floor(o.s) % T.N]; } }
    for (; oi < this.oils.length; oi++) this.oils[oi].visible = this.slicks[oi].visible = false; for (; si < this.spikes.length; si++) this.spikes[si].visible = false;
    let k = 0; for (const o of race.shots.values()) { if (k >= this.saws.length) break; const q = this.saws[k++]; q.visible = true; q.position.set(o.x, o.y, o.z); q.rotation.set(0.12, t * 30, 0.1); } for (; k < this.saws.length; k++) this.saws[k].visible = false;
    k = 0; for (const o of race.bombs.values()) { if (k >= this.bombs.length) break; const q = this.bombs[k], g = this.rings[k++]; if (!o.done) { const f = clamp((race.t - o.t0) / Math.max(0.1, o.at - o.t0), 0, 1); q.visible = true; g.visible = false; q.position.set(lerp(o.fx, o.x, f), lerp(o.fy, o.y + 0.6, f) + Math.sin(f * Math.PI) * 6, lerp(o.fz, o.z, f)); q.rotation.set(t * 9, t * 6, 0); } else { q.visible = false; g.visible = true; g.position.set(o.x, o.y + 0.2, o.z); g.material.uniforms.k.value = clamp((race.t - o.at) / 0.42, 0.05, 1); } } for (; k < this.bombs.length; k++) this.bombs[k].visible = this.rings[k].visible = false;
    race.traffic.forEach((o, i) => { const q = this.traf[i]; if (!q) return; const n = Math.max(0, o.knock); q.position.set(o.x, o.y + Math.sin(n * Math.PI) * 1.4, o.z); q.rotation.set(0, o.a + Math.sin(n * 12) * n * 0.5, Math.sin(n * 9) * n * 0.35); });
    const mg = race.actors.find(a => a.k.mag > 0 && a.k.magTo >= 0); this.magLine.visible = !!mg; if (mg) { const a = mg.k, b = race.actors[mg.k.magTo].k; this.magLine.position.set(a.x, a.y + 0.9, a.z); this.magLine.lookAt(b.x, b.y + 0.9, b.z); this.magLine.scale.z = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); }
  }
  farTower(x, z, w, h, r) { const c = col(this.pal.rock2).lerp(col(this.pal.fog), 0.25), g = this.bag('metal', x, z), e = this.bag('glow', x, z); g.box(w, h, w, x, h / 2 - 6, z, c, { ry: r * 3 }); for (let q = 0; q < 7; q++) { const a = (Math.floor(r * 97 + q * 3.7) % 4) * 1.571 + r * 3; e.box(w * 0.5, 1.4, 0.4, x + Math.sin(a) * w * 0.5, 4 + (q * 0.137 + r) % 1 * (h - 16), z + Math.cos(a) * w * 0.5, [0xffd98a, 0xffc06a, 0x8fd8ff, 0xff8ac0][q % 4], { ry: a }); } }
  dispose() { this.dead = true; for (const t of this.own) t.dispose(); this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
}
