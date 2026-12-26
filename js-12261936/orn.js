// 车顶挂件。原点在车顶中心，正前方 +z
import { Geo } from './art.js';
import { penguinGeo } from './models.js';
import { crabGeo } from './volcano.js';
const INK = 0x1a1518;
const B = [
  () => { const g = new Geo(), Y = 0xffcf1f; g.ball(0.34, 0, 0.26, -0.06, Y, { sy: 0.8, sz: 1.2, d: 2 }); g.ball(0.23, 0, 0.62, 0.14, Y, { d: 2 }); g.box(0.2, 0.06, 0.18, 0, 0.58, 0.39, 0xff7a1a, { tx: 0.8 }); for (const s of [-1, 1]) { g.ball(0.035, s * 0.12, 0.69, 0.32, INK, { d: 1 }); g.ball(0.17, s * 0.3, 0.3, -0.12, 0xf2b810, { sx: 0.4, sz: 1.3, d: 1 }); } g.box(0.16, 0.2, 0.14, 0, 0.42, -0.44, Y, { rx: 0.7 }); return g; },
  () => { const g = new Geo(); g.box(0.62, 0.07, 0.62, 0, 0.035, 0, INK); g.cyl(0.1, 0.25, 0.32, 0, 0.22, 0, 0xff5a1f, { seg: 14 }); g.cyl(0.155, 0.19, 0.12, 0, 0.42, 0, 0xffffff, { seg: 14 }); g.cyl(0.06, 0.155, 0.32, 0, 0.62, 0, 0xff5a1f, { seg: 14 }); return g; },
  () => { const g = new Geo(); for (let i = -6; i <= 6; i++) { const u = i / 6.6, w = 0.62 * Math.sqrt(Math.max(0.02, 1 - u * u)); g.box(w, 0.07, 0.225, 0, 0.2 + u * u * 0.12, i * 0.21, i % 5 === 0 ? 0xffffff : 0x21c0d8); } g.box(0.07, 0.078, 2.4, 0, 0.21, 0, 0xffc21a); g.box(0.03, 0.2, 0.2, 0, 0.42, -1.18, INK, { rx: -0.3 }); for (const z of [-0.5, 0.5]) { g.box(0.9, 0.05, 0.07, 0, 0.13, z, INK); g.box(0.06, 0.12, 0.07, 0.4, 0.07, z, INK); g.box(0.06, 0.12, 0.07, -0.4, 0.07, z, INK); } return g; },
  () => [penguinGeo(), 0.5], () => [crabGeo(), 0.52],
  () => { const g = new Geo(), C = 0x5d7f98; for (let i = 0; i < 7; i++) g.box(0.13 - i * 0.012, 0.13, 0.95 - i * 0.12, 0, 0.065 + i * 0.12, -0.05 - i * 0.085, C, { tz: 0.88, sz: -0.05 }); g.box(0.3, 0.05, 1.05, 0, 0.02, 0, 0x4a6a80); return g; },
  () => { const g = new Geo(), Y = 0xffc83a; g.cyl(0.36, 0.33, 0.2, 0, 0.14, 0, Y, { seg: 18 }); g.cyl(0.375, 0.375, 0.05, 0, 0.05, 0, 0xe2323f, { seg: 18 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, x = Math.sin(a) * 0.32, z = Math.cos(a) * 0.32; g.cyl(0.01, 0.11, 0.3, x, 0.36, z, Y, { seg: 6 }); g.ball(0.06, x, 0.54, z, i % 2 ? 0x3fa8ff : 0xe2323f, { d: 1 }); } g.ball(0.25, 0, 0.2, 0, 0xb0203a, { sy: 0.7, d: 2 }); return g; },
  () => { const g = new Geo(); for (const s of [-1, 1]) { g.cyl(0.17, 0.17, 1.0, s * 0.28, 0.26, 0, 0xe2323f, { rx: Math.PI / 2, seg: 14 }); g.cyl(0.02, 0.17, 0.34, s * 0.28, 0.26, 0.67, 0xf4f4f0, { rx: Math.PI / 2, seg: 14 }); g.cyl(0.175, 0.175, 0.1, s * 0.28, 0.26, 0.2, 0xf4f4f0, { rx: Math.PI / 2, seg: 14 }); g.cyl(0.13, 0.2, 0.2, s * 0.28, 0.26, -0.58, INK, { rx: -Math.PI / 2, seg: 14 }); g.box(0.04, 0.24, 0.3, s * 0.48, 0.3, -0.36, 0xffc21a, { rz: -s * 0.6 }); } g.box(0.7, 0.08, 0.16, 0, 0.06, 0.25, INK); g.box(0.7, 0.08, 0.16, 0, 0.06, -0.25, INK); return g; },
  () => { const g = new Geo(); g.cyl(0.36, 0.72, 0.15, 0, 0.42, 0, 0xc4ccd4, { seg: 22 }); g.cyl(0.72, 0.4, 0.13, 0, 0.29, 0, 0x8b95a0, { seg: 22 }); g.ball(0.3, 0, 0.5, 0, 0x5fe8c8, { sy: 0.85, d: 2 }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.ball(0.065, Math.sin(a) * 0.6, 0.38, Math.cos(a) * 0.6, i % 2 ? 0xffe14d : 0xff5ab0, { d: 1 }); } g.cyl(0.08, 0.24, 0.22, 0, 0.11, 0, 0x5fe8c8, { seg: 10 }); return g; },
];
const cache = [];
export function ornGeo(i) { if (cache[i]) return cache[i]; const q = B[i](); let g; if (Array.isArray(q)) { g = q[0].build ? q[0].build() : q[0].clone(); g.scale(q[1], q[1], q[1]); } else g = q.build(); return (cache[i] = g); }
export const SPIN = [0, 0, 0, 0, 0, 0, 0, 0, 1.6];
