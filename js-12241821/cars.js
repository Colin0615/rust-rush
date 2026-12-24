// 写实比例的车身：用截面放样出连续曲面，轮拱直接从侧围上切出来。单位约等于米，车头朝 +z
import { clamp, lerp, smooth } from './util.js';
import { Geo, col, mat, U, textures } from './art.js';
const T3 = window.THREE, BLK = 0x14151a, DARK = 0x23252d, GLASS = 0x10141c, CHROME = 0xb9c0ca;

// 关键点插值（非均匀 Hermite）
const K = (a, z) => { const n = a.length; if (z <= a[0][0]) return a[0][1]; if (z >= a[n - 1][0]) return a[n - 1][1]; let i = 0; while (a[i + 1][0] < z) i++; const [x0, y0] = a[i], [x1, y1] = a[i + 1], h = x1 - x0, t = (z - x0) / h, m = (y1 - y0) / h, m0 = i ? (m + (y0 - a[i - 1][1]) / (x0 - a[i - 1][0])) / 2 : m, m1 = i < n - 2 ? (m + (a[i + 2][1] - y1) / (a[i + 2][0] - x1)) / 2 : m, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1; };

export const SPECS = {
  gt: { zF: 2.3, zR: -2.2, wh: [1.4, -1.3, 0.35, 0.365, 0.86, 0.88, 0.25, 0.29], arch: 0.055,
    w: [[-2.2, 0.79], [-2.0, 0.9], [-1.3, 0.985], [-0.45, 0.915], [0.45, 0.91], [1.4, 0.965], [1.95, 0.9], [2.18, 0.8], [2.3, 0.66]],
    yt: [[-2.2, 0.95], [-2.0, 0.975], [-1.2, 0.95], [0, 0.93], [0.75, 0.91], [1.4, 0.84], [1.95, 0.73], [2.18, 0.63], [2.3, 0.53]],
    ys: [[-2.2, 0.83], [-1.9, 0.89], [-1.3, 0.915], [-0.4, 0.8], [0.6, 0.79], [1.4, 0.83], [1.95, 0.67], [2.3, 0.47]],
    yb: [[-2.2, 0.38], [-1.95, 0.25], [-1, 0.17], [1, 0.16], [2.0, 0.16], [2.3, 0.2]],
    cab: { z: [0.86, 0.05, -0.72, -1.78], h: 1.31, wb: 0.8, wt: 0.585, side: [0.62, -1.08], B: -0.5 } },
  suv: { zF: 2.15, zR: -2.15, wh: [1.38, -1.36, 0.46, 0.46, 0.84, 0.84, 0.3, 0.3], arch: 0.1,
    w: [[-2.15, 0.87], [-2.05, 0.93], [-1.36, 0.95], [0, 0.94], [1.38, 0.95], [2.0, 0.92], [2.15, 0.84]],
    yt: [[-2.15, 1.2], [-1.5, 1.22], [0.6, 1.24], [1.4, 1.21], [2.0, 1.17], [2.15, 1.07]],
    ys: [[-2.15, 1.12], [-1.36, 1.14], [0.6, 1.14], [1.4, 1.13], [2.0, 1.08], [2.15, 0.98]],
    yb: [[-2.15, 0.62], [-1.8, 0.52], [1.8, 0.5], [2.15, 0.6]],
    cab: { z: [0.86, 0.5, -1.98, -2.14], h: 1.93, wb: 0.875, wt: 0.79, side: [0.62, -1.96], B: -0.32, C: -1.18 } },
  hatch: { zF: 2.02, zR: -1.92, wh: [1.26, -1.2, 0.34, 0.34, 0.83, 0.84, 0.24, 0.24], arch: 0.05,
    w: [[-1.92, 0.8], [-1.75, 0.89], [-1.2, 0.945], [-0.3, 0.885], [0.4, 0.88], [1.26, 0.93], [1.75, 0.87], [1.92, 0.79], [2.02, 0.67]],
    yt: [[-1.92, 1.0], [-1.2, 1.0], [0, 0.98], [0.9, 0.98], [1.4, 0.92], [1.8, 0.82], [1.95, 0.72], [2.02, 0.62]],
    ys: [[-1.92, 0.92], [-1.2, 0.94], [-0.3, 0.87], [0.6, 0.86], [1.26, 0.87], [1.75, 0.75], [2.02, 0.55]],
    yb: [[-1.92, 0.4], [-1.7, 0.26], [-1, 0.19], [1, 0.18], [1.8, 0.18], [2.02, 0.23]],
    cab: { z: [1.02, 0.28, -1.42, -1.86], h: 1.47, wb: 0.79, wt: 0.62, side: [0.76, -1.42], B: -0.36, C: -1.12 } },
  super: { zF: 2.36, zR: -2.12, wh: [1.42, -1.27, 0.345, 0.375, 0.87, 0.9, 0.26, 0.36], arch: 0.045,
    w: [[-2.12, 0.88], [-1.95, 0.97], [-1.27, 1.02], [-0.5, 0.94], [0.4, 0.9], [1.42, 0.965], [1.95, 0.9], [2.2, 0.8], [2.36, 0.62]],
    yt: [[-2.12, 0.9], [-1.9, 0.94], [-1.27, 0.9], [-0.4, 0.86], [0.6, 0.8], [1.2, 0.71], [1.8, 0.57], [2.2, 0.44], [2.36, 0.36]],
    ys: [[-2.12, 0.78], [-1.9, 0.86], [-1.27, 0.905], [-0.5, 0.76], [0.4, 0.68], [1.0, 0.72], [1.42, 0.79], [1.9, 0.58], [2.2, 0.42], [2.36, 0.33]],
    yb: [[-2.12, 0.36], [-1.9, 0.22], [-1, 0.14], [1, 0.13], [2.1, 0.13], [2.36, 0.17]],
    cab: { z: [1.18, 0.2, -0.4, -1.62], h: 1.14, wb: 0.78, wt: 0.52, side: [0.86, -0.74], B: -0.42 } },
  sedan: { zF: 2.4, zR: -2.38, wh: [1.42, -1.38, 0.34, 0.34, 0.82, 0.82, 0.23, 0.23], arch: 0.05,
    w: [[-2.38, 0.8], [-2.15, 0.88], [-1.38, 0.91], [0, 0.9], [1.42, 0.91], [2.1, 0.86], [2.4, 0.68]],
    yt: [[-2.38, 0.98], [-2.1, 1.02], [-1.4, 1.02], [0, 0.96], [0.9, 0.96], [1.6, 0.88], [2.2, 0.76], [2.4, 0.62]],
    ys: [[-2.38, 0.88], [-1.9, 0.93], [-1.38, 0.94], [0, 0.88], [1.42, 0.86], [2.1, 0.7], [2.4, 0.55]],
    yb: [[-2.38, 0.42], [-2.0, 0.28], [-1, 0.2], [1, 0.19], [2.1, 0.2], [2.4, 0.26]],
    cab: { z: [1.02, 0.2, -0.95, -1.72], h: 1.43, wb: 0.79, wt: 0.6, side: [0.76, -1.3], B: -0.35, C: -1.0 } },
  van: { zF: 1.95, zR: -1.95, wh: [1.25, -1.25, 0.31, 0.31, 0.74, 0.74, 0.2, 0.2], arch: 0.045,
    w: [[-1.95, 0.8], [-1.8, 0.84], [0, 0.85], [1.7, 0.83], [1.95, 0.72]],
    yt: [[-1.95, 1.0], [1.3, 1.02], [1.8, 0.94], [1.95, 0.8]], ys: [[-1.95, 0.95], [1.3, 0.95], [1.8, 0.86], [1.95, 0.72]], yb: [[-1.95, 0.34], [-1.7, 0.24], [1.6, 0.22], [1.95, 0.3]],
    cab: { z: [1.72, 1.12, -1.78, -1.93], h: 1.86, wb: 0.8, wt: 0.72, side: [1.3, -1.72], B: 0.3, C: -0.75 } },
};

// 车身曲面上的一点：z 为纵向位置，u∈[0,9] 从门槛走到车顶中线
const RAT = [[0.90, 0], [0.975, 0.16], [1, 0.42], [0.985, 0.70], [0.955, 0.9]];
function sect(S, z) {
  const w = K(S.w, z), yt = K(S.yt, z), ys = K(S.ys, z); let b = K(S.yb, z); for (const [zw, r] of [[S.wh[0], S.wh[2]], [S.wh[1], S.wh[3]]]) { const R = r + S.arch, d = Math.abs(z - zw); if (d < R) b = Math.max(b, r + Math.sqrt(R * R - d * d)); } b = Math.min(b, ys - 0.03);
  const H = ys - b, d = yt - ys, p = RAT.map(([a, t]) => [w * a, b + H * t]); p.push([w * 0.9, ys], [w * 0.79, ys + d * 0.46], [w * 0.55, ys + d * 0.82], [w * 0.28, ys + d * 0.96], [0, yt]); return p;
}
const onBody = (S, z, u, off = 0) => { const at = (zz, uu) => { const p = sect(S, zz), i = clamp(Math.floor(uu), 0, 8), t = uu - i; return [lerp(p[i][0], p[i + 1][0], t), lerp(p[i][1], p[i + 1][1], t), zz]; }; const a = at(z, u); if (!off) return a; const b = at(z + 0.02, u), c = at(z, Math.min(9, u + 0.15)), d = at(z, Math.max(0, u - 0.15)), ux = b[0] - a[0], uy = b[1] - a[1], uz = 0.02, vx = c[0] - d[0], vy = c[1] - d[1]; let nx = uy * 0 - uz * vy, ny = uz * vx, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1, s = nx < 0 ? -1 : 1; return [a[0] + nx / l * off * s, a[1] + ny / l * off * s, a[2] + nz / l * off * s]; };

// 把网格写进 Geo，法线按网格差分求平滑；pick(i,j) 决定每格进哪个 Geo 与颜色
function surf(P, pick, twoSide = true) {
  const n = P.length, m = P[0].length, N = P.map((r, i) => r.map((p, j) => { const a = P[Math.min(n - 1, i + 1)][j], b = P[Math.max(0, i - 1)][j], c = r[Math.min(m - 1, j + 1)], d = r[Math.max(0, j - 1)]; const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2]; let x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; if (x < -0.02 || (Math.abs(x) <= 0.02 && y < 0)) { x = -x; y = -y; z = -z; } return j === m - 1 ? [0, Math.hypot(x, y) * Math.sign(y || 1) || 1, z] : [x, y, z]; }));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const q = pick(i, j); if (!q) continue; const [g, c0] = q, c = c0.isColor ? c0 : col(c0); for (const s of twoSide ? [1, -1] : [1]) { const o = g.p.length / 3; for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]) g.vert(P[a][b][0] * s, P[a][b][1], P[a][b][2], N[a][b][0] * s, N[a][b][1], N[a][b][2], P[a][b][2] * 0.2, P[a][b][1] * 0.2, c); s * Math.sign(P[1][0][2] - P[0][0][2]) > 0 ? g.ix.push(o, o + 1, o + 2, o, o + 2, o + 3) : g.ix.push(o, o + 2, o + 1, o, o + 3, o + 2); } }
}

// 返回 { paint, glass, trim }，三个 Geo
export function buildBody(S, colr, { hi = true, two = null, roof = null } = {}) {
  const paint = new Geo(), glass = new Geo(), trim = new Geo(), C = col(colr), n = hi ? 46 : 26, zs = new Set(); for (let i = 0; i <= n; i++) zs.add(+lerp(S.zR, S.zF, i / n).toFixed(3)); for (const [zw, r] of [[S.wh[0], S.wh[2]], [S.wh[1], S.wh[3]]]) for (let q = 0; q <= (hi ? 12 : 7); q++) zs.add(+(zw - Math.cos(q / (hi ? 12 : 7) * Math.PI) * (r + S.arch) * 0.999).toFixed(3)); const Z = [...zs].sort((a, b) => a - b), P = Z.map(z => sect(S, z).map(p => [p[0], p[1], z]));
  surf(P, (i, j) => [paint, two ? two(Z[i], j) : C]);
  for (const [k, s] of [[0, -1], [Z.length - 1, 1]]) { // 车头车尾封板
    const r = P[k], z = Z[k], mid = (r[0][1] + r[9][1]) / 2, cc = two ? two(z, 3) : C, tri = (a, b, c) => { const o = paint.p.length / 3; for (const q of [a, b, c]) paint.vert(q[0], q[1], z, q[0] * 0.35, 0.12, s, 0, 0, cc); paint.ix.push(o, o + 1, o + 2); };
    for (const x of [1, -1]) { const L = [[0, r[0][1]], ...r.map(q => [q[0] * x, q[1]])]; for (let j = 0; j < L.length - 1; j++) s * x > 0 ? tri([0, mid], L[j], L[j + 1]) : tri([0, mid], L[j + 1], L[j]); }
  }
  // 座舱
  const c = S.cab, [z0, z1, z2, z3] = c.z, m = hi ? 9 : 5, cz = []; for (const [a, b, q] of [[z0, z1, m], [z1, z2, m], [z2, z3, m]]) for (let i = 0; i < q; i++) cz.push(lerp(a, b, i / q)); cz.push(z3); for (const e of [c.B + 0.05, c.B - 0.05, c.C && c.C + 0.05, c.C && c.C - 0.05, ...c.side]) if (e) cz.push(e); cz.sort((a, b) => a - b);
  const rf = z => { const base = K(S.yt, z) - 0.02; if (z > z1) { const t = (z0 - z) / (z0 - z1); return lerp(K(S.yt, z0) - 0.02, c.h * 0.985, Math.sin(t * Math.PI / 2 * 0.86) / Math.sin(Math.PI / 2 * 0.86)); } if (z > z2) { const t = (z1 - z) / (z1 - z2); return c.h * (0.985 + 0.015 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - 0.012 * t * t); } const t = (z2 - z) / (z2 - z3); return Math.max(base, lerp(c.h * 0.973, K(S.yt, z3) - 0.02, t * t * 0.35 + t * 0.65)); };
  const G = cz.map(z => { const yr = rf(z), be = K(S.ys, z) - 0.05, f = z > z1 ? (z0 - z) / (z0 - z1) : z < z2 ? (z - z3) / (z2 - z3) : 1, wb = Math.min(c.wb, K(S.w, z) * 0.9), wt = lerp(wb * 0.9, c.wt, smooth(0, 1, f)), sd = yr - 0.055 * f - 0.01; return [[wb, be, z], [lerp(wb, wt, 0.5) + 0.012, lerp(be, sd, 0.52), z], [wt, sd, z], [wt * 0.86, lerp(sd, yr, 0.72), z], [wt * 0.45, lerp(sd, yr, 0.97), z], [0, yr, z]]; });
  const RC = roof ? col(roof) : two ? two(0, 9) : C;
  surf(G, (i, j) => { const z = (cz[i] + cz[i + 1]) / 2; if (j >= 3) return z > z1 - 0.01 || z < z2 + 0.01 ? [glass, GLASS] : [paint, RC]; if (j === 2) return [paint, RC]; const pil = z > c.side[0] || z < c.side[1] || Math.abs(z - c.B) < 0.05 || (c.C && Math.abs(z - c.C) < 0.05); return pil ? [z > c.side[0] ? trim : Math.abs(z - c.B) < 0.05 ? trim : paint, z > c.side[0] || Math.abs(z - c.B) < 0.05 ? BLK : RC] : [glass, GLASS]; });
  // 底盘（从轮拱里能看到的黑色内衬）
  const wm = Math.min(...S.w.map(q => q[1])); trim.box((wm + 0.02) * 2 - 0.34, 0.5, S.zF - S.zR - 0.5, 0, K(S.yb, 0) + 0.33, (S.zF + S.zR) / 2, 0x0b0c10); for (const s of [-1, 1]) trim.box(0.1, 0.1, S.wh[0] - S.wh[1] - S.wh[2] - S.wh[3] - 0.12, s * K(S.w, 0) * 0.9, K(S.yb, 0) + 0.02, (S.wh[0] + S.wh[1]) / 2, BLK);
  const api = {
    S, paint, glass, trim,
    // 沿车身表面画缝线
    seam(pts, wd = 0.013, c2 = 0x0c0d11, g = trim) { for (const s of [-1, 1]) { let pv = null; for (let q = 0; q < pts.length - 1; q++) for (let t = 0; t <= 6; t++) { const p = onBody(S, lerp(pts[q][0], pts[q + 1][0], t / 6), lerp(pts[q][1], pts[q + 1][1], t / 6), 0.003); p[0] *= s; if (pv && Math.hypot(p[0] - pv[0], p[1] - pv[1], p[2] - pv[2]) > 0.004) g.rod(pv, p, wd, c2, 4); pv = p; } } return api; },
    // 贴着表面的一块（灯、进气口）
    patch(g, za, zb, ua, ub, c2, off = 0.012, one = 0) { const N2 = 5, R = []; for (let i = 0; i <= N2; i++) { const r = []; for (let j = 0; j <= 3; j++) r.push(onBody(S, lerp(za, zb, i / N2), lerp(typeof ua === 'number' ? ua : lerp(ua[0], ua[1], i / N2), typeof ub === 'number' ? ub : lerp(ub[0], ub[1], i / N2), j / 3), off)); R.push(r); } surf(R, () => [g, c2]); return api; },
    arches(r2, c2) { for (const [zw, r] of [[S.wh[0], S.wh[2]], [S.wh[1], S.wh[3]]]) for (const s of [-1, 1]) { let pv = null; for (let q = 0; q <= 14; q++) { const zz = zw - Math.cos(q / 14 * Math.PI) * (r + S.arch), p = onBody(S, zz, 0.25, 0.004); p[0] *= s; if (pv) trim.rod(pv, p, r2, c2, 5); pv = p; } } return api; },
  }; return api;
}

// 铝合金轮毂 + 刹车盘
export function alloy(r, w, style, rim = 0xaeb4bd, cal = 0xc8141e) {
  const g = new Geo(), pr = [[r * 0.7, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.36], [r, w * 0.36], [r * 0.93, w / 2], [r * 0.7, w / 2]].map(q => new T3.Vector2(q[0], q[1])); const l = new T3.LatheGeometry(pr, 22); g.add(l, mat(0, 0, 0, 0, 0, Math.PI / 2), 0x1b1c20, 3, 1); l.dispose();
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; g.box(w * 0.7, 0.008, 0.02, 0, Math.cos(a) * (r + 0.001), Math.sin(a) * (r + 0.001), 0x0b0b0e, { rx: a }); }
  for (const s of [-1, 1]) { const x = s * w * 0.5; g.cyl(r * 0.7, r * 0.7, 0.03, s * w * 0.2, 0, 0, 0x2b2d34, { rz: Math.PI / 2, seg: 20 }); g.cyl(r * 0.52, r * 0.52, 0.02, s * w * 0.27, 0, 0, 0x8b9098, { rz: Math.PI / 2, seg: 18 }); g.tor(r * 0.7, 0.022, x * 0.96, 0, 0, rim, { ry: Math.PI / 2, seg: 22 });
    const n = [5, 6, 7, 10][style], sp = [2, 1, 1, 1][style]; for (let i = 0; i < n; i++) for (let k = 0; k < sp; k++) { const a = (i + (sp > 1 ? (k ? 0.13 : -0.13) : 0)) / n * Math.PI * 2, L = r * 0.62; g.box(0.03, L, [0.034, 0.085, 0.042, 0.026][style], x * 0.86, Math.cos(a) * L * 0.55, Math.sin(a) * L * 0.55, rim, { rx: a, tz: 0.75 }); } g.cyl(r * 0.16, r * 0.18, 0.04, x * 0.9, 0, 0, rim, { rz: Math.PI / 2, seg: 10 }); g.cyl(r * 0.07, r * 0.07, 0.05, x * 0.93, 0, 0, BLK, { rz: Math.PI / 2, seg: 8 }); } void cal;
  return g.build();
}

let plateT = null;
export const plateTex = () => { if (plateT) return plateT; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f4f6f2'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#1d6b45'; g.lineWidth = 6; g.strokeRect(5, 5, 246, 118); g.fillStyle = '#1d6b45'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 30px "PingFang SC","Noto Sans SC",sans-serif'; g.fillText('废铁 330', 128, 30); g.font = '800 64px -apple-system,Arial,sans-serif'; g.fillText('12-24', 128, 82); plateT = new T3.CanvasTexture(c); plateT.colorSpace = T3.NoColorSpace; return plateT; };

const mirror = (b, z, y, x, c) => { for (const s of [-1, 1]) { b.paint.ball(0.1, s * (x + 0.13), y + 0.05, z - 0.01, c, { sx: 1.15, sy: 0.72, sz: 0.8, d: 2 }); b.trim.rod([s * (x - 0.06), y - 0.03, z], [s * (x + 0.09), y + 0.02, z], 0.022, BLK, 5); b.glass.box(0.17, 0.1, 0.02, s * (x + 0.13), y + 0.05, z - 0.085, 0x5a6674); } };
const handle = (b, z, y, x) => { for (const s of [-1, 1]) b.trim.box(0.03, 0.028, 0.16, s * x, y, z, BLK); };

// —— 四台玩家车 ——。lamp: 白色灯组，tail: 尾灯（会随刹车变亮）
export const PLAYER = [
  c => { const S = SPECS.gt, b = buildBody(S, c), L = new Geo(), R = new Geo(), t = b.trim;
    b.seam([[0.72, 0.6], [0.7, 4.4]]).seam([[-0.52, 0.6], [-0.56, 4.4]]).seam([[0.86, 6.6], [1.5, 6.2], [2.08, 6.4]]).seam([[-1.8, 6.4], [-2.16, 6.4]]); b.patch(t, 2.16, 1.78, [4.7, 4.9], [6.3, 5.6], BLK, 0.008); b.patch(L, 2.13, 1.86, [5.0, 5.05], [5.45, 5.3], 0xf2f8ff, 0.016); b.patch(L, 2.13, 2.02, 5.8, 6.1, 0xf2f8ff, 0.016);
    t.box(1.0, 0.17, 0.08, 0, 0.36, 2.3, BLK); for (let i = 0; i < 4; i++) t.box(0.94, 0.012, 0.03, 0, 0.3 + i * 0.04, 2.345, 0x3a3d46); for (const s of [-1, 1]) { t.box(0.3, 0.15, 0.1, s * 0.66, 0.3, 2.16, BLK, { ry: s * 0.6 }); t.box(0.03, 0.12, 0.34, s * 0.935, 0.62, 0.95, BLK); } t.box(1.72, 0.035, 0.24, 0, 0.17, 2.2, BLK); 
    t.box(1.5, 0.1, 0.04, 0, 0.8, -2.2, BLK); R.box(1.56, 0.035, 0.04, 0, 0.83, -2.225, 0xff1a22); for (const s of [-1, 1]) { R.box(0.36, 0.075, 0.05, s * 0.6, 0.79, -2.222, 0xff1a22); t.cyl(0.055, 0.055, 0.14, s * 0.52, 0.3, -2.2, CHROME, { rx: Math.PI / 2, seg: 12 }); t.cyl(0.055, 0.055, 0.14, s * 0.66, 0.3, -2.18, CHROME, { rx: Math.PI / 2, seg: 12 }); } t.box(1.5, 0.2, 0.12, 0, 0.32, -2.14, BLK); for (let i = -2; i <= 2; i++) t.box(0.018, 0.16, 0.22, i * 0.17, 0.26, -2.18, 0x3a3d46); b.paint.box(1.5, 0.035, 0.2, 0, 1.0, -2.1, c, { rx: 0.28 }); mirror(b, 0.62, 0.93, 0.83, c); handle(b, -0.3, 0.74, 0.918);
    return { b, L, R, plate: [0, 0.6, -2.235], ex: [0.58, 0.3, -2.3], wheel: [0, 0xb4bac4] }; },
  c => { const S = SPECS.suv, b = buildBody(S, c), L = new Geo(), R = new Geo(), t = b.trim; b.arches(0.055, BLK).seam([[0.62, 0.4], [0.62, 4.6]]).seam([[-0.32, 0.4], [-0.32, 4.6]]).seam([[-1.16, 2.4], [-1.18, 4.6]]).seam([[0.88, 6.4], [2.02, 6.4]]);
    t.box(1.36, 0.27, 0.1, 0, 0.94, 2.14, BLK); for (let i = -4; i <= 4; i++) t.box(0.05, 0.22, 0.05, i * 0.135, 0.94, 2.2, 0x565b66); for (const s of [-1, 1]) { t.cyl(0.155, 0.155, 0.08, s * 0.65, 0.95, 2.15, BLK, { rx: Math.PI / 2, seg: 16 }); L.cyl(0.118, 0.118, 0.07, s * 0.65, 0.95, 2.18, 0xf6f4e6, { rx: Math.PI / 2, seg: 16 }); L.box(0.2, 0.05, 0.05, s * 0.62, 0.68, 2.24, 0xffe0a0); t.box(0.14, 0.1, 2.4, s * 0.95, 0.5, 0, BLK); R.box(0.12, 0.28, 0.06, s * 0.82, 0.98, -2.16, 0xff1a22); t.box(0.05, 0.06, 2.1, s * 0.7, 1.99, -0.75, BLK); t.box(0.1, 0.24, 0.12, s * 0.42, 0.52, 2.24, 0xc8141e); }
    t.box(1.86, 0.2, 0.22, 0, 0.66, 2.16, DARK); t.box(1.1, 0.09, 0.3, 0, 0.5, 2.12, 0x8b9098, { rx: 0.5 }); t.box(1.86, 0.2, 0.2, 0, 0.66, -2.16, DARK); for (let i = -1; i <= 1; i++) t.box(1.4, 0.045, 0.06, 0, 2.02, -0.75 + i * 0.75, BLK); for (let i = -2; i <= 2; i++) { t.box(0.21, 0.13, 0.1, i * 0.25, 2.02, 0.42, BLK); L.box(0.16, 0.085, 0.03, i * 0.25, 2.02, 0.48, 0xfff2cc); }
    { const g = new T3.CylinderGeometry(0.43, 0.43, 0.24, 20); t.add(g, mat(0.05, 1.12, -2.3, Math.PI / 2, 0, 0), 0x1b1c20); g.dispose(); t.cyl(0.29, 0.29, 0.26, 0.05, 1.12, -2.31, DARK, { rx: Math.PI / 2, seg: 16 }); } mirror(b, 0.7, 1.2, 0.9, BLK); handle(b, 0, 1.03, 0.95); handle(b, -0.86, 1.03, 0.95); t.cyl(0.06, 0.06, 1.0, -0.86, 1.6, 0.6, BLK, { seg: 8 }); t.box(0.16, 0.14, 0.18, -0.86, 2.12, 0.62, BLK);
    return { b, L, R, plate: [-0.55, 0.88, -2.19], ex: [0.6, 0.42, -2.25], wheel: [1, 0x3b3e47] }; },
  c => { const S = SPECS.hatch, b = buildBody(S, c, { roof: 0x15161b }), L = new Geo(), R = new Geo(), t = b.trim; b.arches(0.026, BLK).seam([[0.74, 0.6], [0.72, 4.4]]).seam([[-0.37, 0.6], [-0.4, 4.4]]).seam([[1.0, 6.5], [1.5, 6.3], [1.86, 6.4]]); b.patch(t, 1.94, 1.52, [4.4, 4.5], [6.4, 5.5], BLK, 0.008); b.patch(L, 1.91, 1.6, [4.75, 4.8], [5.05, 5.0], 0xf2f8ff, 0.016); b.patch(L, 1.91, 1.78, 5.5, 5.95, 0xf2f8ff, 0.016);
    t.box(1.16, 0.13, 0.08, 0, 0.56, 2.0, BLK); t.box(1.3, 0.2, 0.1, 0, 0.33, 2.02, BLK); for (let i = -5; i <= 5; i++) t.box(0.012, 0.18, 0.04, i * 0.1, 0.33, 2.075, 0x3a3d46); t.box(1.56, 0.035, 0.24, 0, 0.19, 1.94, 0xc8141e); t.box(0.52, 0.06, 0.42, 0, 0.99, 1.28, BLK, { tx: 0.8, rx: 0.1 }); for (const s of [-1, 1]) { R.box(0.1, 0.3, 0.12, s * 0.74, 0.96, -1.88, 0xff1a22); R.box(0.3, 0.07, 0.05, s * 0.56, 0.86, -1.925, 0xff1a22); t.box(0.08, 0.05, 1.7, s * 0.9, 0.2, 0.02, BLK); t.cyl(0.07, 0.07, 0.12, s * 0.5, 0.31, -1.94, CHROME, { rx: Math.PI / 2, seg: 12 }); L.cyl(0.05, 0.05, 0.05, s * 0.62, 0.34, 2.06, 0xffe9a8, { rx: Math.PI / 2, seg: 10 }); }
    t.box(1.3, 0.05, 0.36, 0, 1.5, -1.62, 0x15161b, { rx: 0.1 }); for (const s of [-1, 1]) t.box(0.04, 0.13, 0.32, s * 0.65, 1.46, -1.62, 0x15161b); t.box(1.34, 0.2, 0.1, 0, 0.32, -1.9, BLK); mirror(b, 0.76, 1.0, 0.82, 0x15161b); handle(b, -0.18, 0.82, 0.888); t.box(0.05, 0.1, 0.16, 0, 1.52, -1.3, BLK, { tz: 0.3 });
    return { b, L, R, plate: [0, 0.68, -1.945], ex: [0.5, 0.31, -2.02], wheel: [3, 0xd9dde2] }; },
  c => { const S = SPECS.super, b = buildBody(S, c), L = new Geo(), R = new Geo(), t = b.trim; b.seam([[0.96, 0.8], [0.62, 4.2]]).seam([[-0.42, 0.9], [-0.5, 4.3]]).seam([[1.2, 6.6], [1.7, 5.9], [2.2, 6.7]]); b.patch(t, 2.12, 1.55, [4.6, 4.5], [5.5, 5.2], BLK, 0.008); b.patch(L, 2.08, 1.68, [4.9, 4.72], [5.15, 4.9], 0xf2f8ff, 0.016);
    t.box(0.7, 0.13, 0.08, 0, 0.26, 2.36, BLK); for (const s of [-1, 1]) { t.box(0.46, 0.17, 0.16, s * 0.6, 0.27, 2.2, BLK, { ry: s * 0.5 }); b.paint.box(0.03, 0.17, 0.2, s * 0.6, 0.27, 2.27, c, { ry: s * 0.5 }); t.box(0.06, 0.32, 0.46, s * 0.93, 0.5, -0.62, BLK, { sz: 0.12 }); t.box(0.1, 0.06, 1.7, s * 0.9, 0.15, 0.05, BLK); R.tor(0.085, 0.024, s * 0.72, 0.74, -2.13, 0xff1a22, { seg: 16 }); R.tor(0.085, 0.024, s * 0.5, 0.74, -2.13, 0xff1a22, { seg: 16 }); t.cyl(0.075, 0.075, 0.16, s * 0.13, 0.5, -2.12, CHROME, { rx: Math.PI / 2, seg: 12 }); }
    t.box(1.78, 0.035, 0.26, 0, 0.13, 2.22, BLK); t.box(1.6, 0.2, 0.04, 0, 0.74, -2.11, BLK); t.box(1.7, 0.2, 0.2, 0, 0.27, -2.08, BLK); for (let i = -3; i <= 3; i++) t.box(0.018, 0.2, 0.34, i * 0.2, 0.22, -2.12, 0x3a3d46); for (let i = 0; i < 5; i++) t.box(0.86 - i * 0.07, 0.022, 0.1, 0, 1.06 - i * 0.036, -0.62 - i * 0.17, BLK, { rx: -0.2 });
    b.paint.box(1.72, 0.04, 0.32, 0, 1.18, -1.98, c, { rx: 0.12 }); for (const s of [-1, 1]) { t.box(0.03, 0.27, 0.2, s * 0.52, 1.04, -1.95, BLK); b.paint.box(0.03, 0.14, 0.36, s * 0.86, 1.17, -1.98, c); } mirror(b, 0.9, 0.86, 0.8, c);
    return { b, L, R, plate: [0, 0.58, -2.15], ex: [0.13, 0.5, -2.25], wheel: [2, 0x2f323a] }; },
];
export function copParts() { const S = SPECS.sedan, W = col(0xe9ecee), B = col(0x101116), b = buildBody(S, 0xffffff, { two: (z, j) => (j >= 4 ? W : B) }), L = new Geo(), R = new Geo(), t = b.trim; sedanBits(b, L, R, W); t.box(0.96, 0.05, 0.24, 0, 1.45, -0.2, BLK); t.box(1.5, 0.05, 0.05, 0, 0.55, 2.52, BLK); t.box(1.5, 0.05, 0.05, 0, 0.36, 2.54, BLK); for (const s of [-1, 1]) t.box(0.05, 0.32, 0.12, s * 0.5, 0.45, 2.48, BLK); return { b, L, R, plate: [0, 0.68, -2.41], ex: [0.5, 0.3, -2.45], wheel: [1, 0x8b9098] }; }
function sedanBits(b, L, R, c) { const t = b.trim; b.seam([[0.72, 0.6], [0.72, 4.4]]).seam([[-0.36, 0.6], [-0.36, 4.4]]).seam([[-1.1, 3], [-1.12, 4.4]]); b.patch(L, 2.26, 1.92, [4.5, 4.6], [5.9, 5.2], 0xf2f4ea, 0.012); t.box(0.9, 0.14, 0.08, 0, 0.55, 2.4, BLK); for (let i = 0; i < 3; i++) t.box(0.86, 0.014, 0.03, 0, 0.51 + i * 0.04, 2.445, CHROME); t.box(1.1, 0.1, 0.08, 0, 0.34, 2.4, BLK); for (const s of [-1, 1]) { R.box(0.4, 0.15, 0.08, s * 0.58, 0.84, -2.37, 0xff1a22); t.box(0.3, 0.05, 0.03, s * 0.55, 0.84, -2.42, 0x7a1014); } t.box(1.3, 0.12, 0.08, 0, 0.42, -2.37, BLK); mirror(b, 0.72, 0.97, 0.8, c); handle(b, -0.2, 0.8, 0.9); handle(b, -0.98, 0.82, 0.9); }

// 路上的社会车辆：全部并进一个几何体
export function civilGeo(kind, c) {
  const g = new Geo(), join = q => { const o = g.p.length / 3; for (const k of ['p', 'n', 'u', 'c']) for (const v of q[k]) g[k].push(v); for (const i of q.ix) g.ix.push(i + o); }, L = new Geo(), R = new Geo();
  const wheels = S => { const w = new Geo(); for (const [z, r, x, wd] of [[S.wh[0], S.wh[2], S.wh[4], S.wh[6]], [S.wh[1], S.wh[3], S.wh[5], S.wh[7]]]) for (const s of [-1, 1]) { w.cyl(r, r, wd, s * x, r, z, 0x1b1c20, { rz: Math.PI / 2, seg: 16 }); w.cyl(r * 0.64, r * 0.64, wd + 0.02, s * x, r, z, 0x9aa0a8, { rz: Math.PI / 2, seg: 12 }); w.cyl(r * 0.2, r * 0.2, wd + 0.05, s * x, r, z, BLK, { rz: Math.PI / 2, seg: 8 }); } return w; };
  if (kind === 1) { const b = buildBody(SPECS.sedan, c, { hi: false }); sedanBits(b, L, R, c); [b.paint, b.glass, b.trim, L, R, wheels(SPECS.sedan)].forEach(join); }
  else if (kind === 2) { const S = SPECS.van, b = buildBody(S, c, { hi: false }), t = b.trim; b.seam([[0.98, 0.6], [0.98, 4.4]]).seam([[0.3, 0.6], [0.3, 4.4]]); b.patch(L, 1.88, 1.62, 4.2, 5.8, 0xf2f4ea, 0.012); t.box(0.9, 0.1, 0.06, 0, 0.62, 1.95, BLK); t.box(1.4, 0.14, 0.1, 0, 0.38, 1.93, BLK); for (const s of [-1, 1]) R.box(0.1, 0.4, 0.05, s * 0.72, 1.0, -1.96, 0xff1a22); t.box(1.4, 0.14, 0.1, 0, 0.4, -1.95, BLK); mirror(b, 1.36, 1.06, 0.8, BLK); [b.paint, b.glass, b.trim, L, R, wheels(S)].forEach(join); }
  else { const t = new Geo(); t.box(1.0, 0.24, 6.6, 0, 0.72, -0.1, DARK); t.box(2.16, 1.95, 1.7, 0, 1.75, 2.45, c, { tz: 0.9, tx: 0.95, sz: -0.06 }); t.box(1.86, 0.78, 0.08, 0, 2.18, 3.23, GLASS, { rx: -0.07 }); for (const s of [-1, 1]) { t.box(0.05, 0.7, 0.86, s * 1.045, 2.16, 2.55, GLASS); L.box(0.36, 0.17, 0.08, s * 0.8, 1.02, 3.3, 0xf2f4ea); R.box(0.3, 0.12, 0.06, s * 0.88, 0.82, -3.46, 0xff1a22); t.box(0.08, 0.36, 0.2, s * 1.26, 2.1, 3.1, BLK); } t.box(2.1, 0.32, 0.14, 0, 0.72, 3.26, DARK); t.box(1.3, 0.2, 0.06, 0, 1.3, 3.3, BLK); t.box(2.28, 2.3, 4.9, 0, 2.05, -0.95, 0xe4e7ea); t.box(2.3, 0.22, 4.92, 0, 1.2, -0.95, c); for (let i = 0; i < 6; i++) t.box(2.3, 2.2, 0.03, 0, 2.05, 1.2 - i * 0.86, 0xb9c0c6); for (const z of [2.35, -1.7, -2.6]) for (const s of [-1, 1]) { t.cyl(0.48, 0.48, 0.34, s * 0.9, 0.48, z, 0x1b1c20, { rz: Math.PI / 2, seg: 16 }); t.cyl(0.28, 0.28, 0.36, s * 0.9, 0.48, z, 0x9aa0a8, { rz: Math.PI / 2, seg: 12 }); } [t, L, R].forEach(join); }
  return g.build();
}

// 车漆：清漆反射 + 移动的灯光流影，不画排线
const PVS = `varying vec3 vN, vW, vC; void main(){ vC = color; vec4 p = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vW = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`;
const PFS = `uniform vec3 uSun, uLit, uShade, uFog, uSkyT, uSkyL, uTint; uniform vec2 uFogR; uniform float uNight, uFlash, uGloss, uId, uEmit; varying vec3 vN, vW, vC;
void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; vec3 v = normalize(cameraPosition - vW), base = vC * uTint; float nv = max(0.0, dot(n, v));
  float l = dot(n, uSun), d = smoothstep(-0.25, 0.75, l), up = 0.5 + 0.5 * n.y; vec3 amb = mix(uShade * 0.62, mix(uShade, uSkyL, 0.4), up); vec3 c = base * (amb + uLit * d * 0.66);
  vec3 r = reflect(-v, n); float h = r.y; vec3 sky = mix(uSkyL * 1.08, uSkyT, smoothstep(0.02, 0.75, h)); vec3 gr = mix(uShade * 0.38, uLit * 0.42, 0.45); vec3 env = mix(gr, sky, smoothstep(-0.05, 0.05, h)); env *= 1.0 - 0.45 * smoothstep(0.09, 0.0, abs(h - 0.02));
  float st = sin(vW.x * 0.21 + vW.z * 0.21 + r.z * 5.0 + r.x * 5.0); float lamp = smoothstep(0.93, 0.985, st) * smoothstep(0.25, 0.55, h) * uNight; env += vec3(1.0, 0.72, 0.38) * lamp * 1.3;
  float f = (0.05 + 0.75 * pow(1.0 - nv, 4.0)) * uGloss + 0.10 * uGloss; c = mix(c, env, clamp(f, 0.0, 0.85));
  vec3 hv = normalize(uSun + v); float sp = pow(max(0.0, dot(n, hv)), 160.0); c += vec3(1.0, 0.97, 0.9) * (smoothstep(0.35, 0.7, sp) * 0.85 + pow(max(0.0, dot(n, hv)), 18.0) * 0.10) * uGloss * mix(1.0, 0.55, uNight);
  c = mix(c, base * 1.35, uEmit); c = mix(c, vec3(1.0, 0.95, 0.85), uFlash); float fg = smoothstep(uFogR.x, uFogR.y, length(vW - cameraPosition)); c = mix(c, uFog, fg * (1.0 - 0.5 * uEmit)); gl_FragColor = vec4(c, uId); }`;
export const carMat = ({ gloss = 1, emit = 0, id = 0.5 } = {}) => new T3.ShaderMaterial({ vertexShader: PVS, fragmentShader: PFS, vertexColors: true, uniforms: { ...U, uTint: { value: col(0xffffff) }, uFlash: { value: 0 }, uGloss: { value: gloss }, uEmit: { value: emit }, uId: { value: id } } });
