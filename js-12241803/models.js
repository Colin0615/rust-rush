// 车辆与角色模型：全部由基础几何拼装，正前方为 +z
import { Geo, ink, mat, col, textures, overlay, U } from './art.js';
import { COLORS } from './kart.js';
const T3 = window.THREE;
const INK = 0x241b1c, STEEL = 0x8d8a92, DARK = 0x3a343c, RUST = 0xa8552f, BONE = 0xf1e4c8, RUB = 0x3b3338;
const shade = (h, k) => { const c = col(h); return c.multiplyScalar(k); };

const WHEELS = [
  { f: [0.92, 0.46, 1.18, 0.44, 0.36], r: [1.0, 0.58, -1.12, 0.58, 0.5] },
  { f: [1.02, 0.56, 1.2, 0.56, 0.5], r: [1.02, 0.56, -1.2, 0.56, 0.5] },
  { f: [0.82, 0.42, 1.25, 0.42, 0.3], r: [0.92, 0.46, -1.05, 0.46, 0.4] },
  { f: [0.95, 0.42, 1.2, 0.42, 0.36], r: [1.02, 0.6, -1.25, 0.6, 0.52] },
];

function wheelGeo(r, w, hub) {
  const g = new Geo(); g.cyl(r, r, w, 0, 0, 0, RUB, { rz: Math.PI / 2, seg: 14 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.box(w * 1.04, 0.1, r * 0.32, 0, Math.cos(a) * r, Math.sin(a) * r, 0x4d444a, { rx: a }); }
  for (const s of [-1, 1]) { g.cyl(r * 0.6, r * 0.6, 0.06, s * w * 0.5, 0, 0, hub, { rz: Math.PI / 2, seg: 10 }); g.cyl(r * 0.2, r * 0.26, 0.14, s * w * 0.53, 0, 0, INK, { rz: Math.PI / 2, seg: 6 }); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.box(0.08, r * 0.1, r * 0.1, s * w * 0.54, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, INK); } }
  return g.build();
}

const BODY = [
  (g, a, b) => { // 沙蝎：越野架 + 蝎尾
    g.box(1.25, 0.34, 2.9, 0, 0.56, 0, b); g.box(1.15, 0.44, 1.15, 0, 0.74, 1.35, a, { tx: 0.62, tz: 0.7, sz: -0.12 }); g.box(0.34, 0.12, 1.1, 0, 0.97, 1.28, BONE, { tx: 0.6 });
    for (const s of [-1, 1]) {
      g.box(0.42, 0.46, 1.25, s * 0.78, 0.72, -0.05, a, { tz: 0.75 }); g.box(0.46, 0.1, 0.5, s * 0.8, 0.98, 0.1, INK);
      g.rod([s * 0.6, 0.9, 0.55], [s * 0.5, 1.92, -0.15], 0.07, STEEL); g.rod([s * 0.5, 1.92, -0.15], [s * 0.52, 1.84, -0.95], 0.07, STEEL); g.rod([s * 0.52, 1.84, -0.95], [s * 0.62, 0.85, -1.45], 0.07, STEEL); g.rod([s * 0.6, 0.95, 0.5], [s * 0.52, 1.84, -0.95], 0.05, STEEL);
      g.tor(0.3, 0.1, s * 0.62, 0.58, 2.02, a, { rx: Math.PI / 2, rz: s > 0 ? -0.9 : 2.2, arc: 3.6, seg: 9 }); g.cyl(0.13, 0.13, 0.12, s * 0.42, 0.86, 1.86, 0xffe58a, { rx: Math.PI / 2 }); g.rod([s * 0.35, 0.7, -1.3], [s * 0.5, 0.95, -2.0], 0.13, STEEL, 8, 0.16);
    }
    g.rod([-0.5, 1.92, -0.15], [0.5, 1.92, -0.15], 0.07, STEEL); g.rod([-0.52, 1.84, -0.95], [0.52, 1.84, -0.95], 0.07, STEEL);
    g.box(0.9, 0.5, 0.7, 0, 0.92, -1.3, DARK); for (let i = 0; i < 3; i++) g.box(1.0, 0.06, 0.1, 0, 1.2, -1.1 - i * 0.2, STEEL);
    g.box(1.2, 0.3, 0.3, 0, 0.72, -1.72, a, { tx: 0.85 }); for (const s of [-1, 1]) g.box(0.24, 0.14, 0.08, s * 0.42, 0.74, -1.9, 0xff3b30);
    const p = [[0, 0.98, -1.72, 0.27], [0, 1.24, -1.98, 0.245], [0, 1.56, -2.12, 0.225], [0, 1.88, -2.1, 0.2], [0, 2.15, -1.94, 0.18], [0, 2.33, -1.7, 0.165]]; p.forEach((q, i) => { g.ball(q[3] * 1.15, q[0], q[1], q[2], i % 2 ? shade(a, 0.62) : a, { d: 2, sy: 0.86, sz: 0.95 }); }); for (const s of [-1, 1]) { g.box(0.66, 0.12, 1.0, s * 1.02, 1.24, -1.1, a, { rz: -s * 0.1, tz: 0.8 }); g.box(0.1, 0.34, 0.9, s * 0.7, 1.08, -1.1, a); g.box(0.5, 0.1, 0.7, s * 0.94, 0.98, 1.18, a, { rz: -s * 0.12 }); } g.ball(0.17, 0, 2.38, -1.44, a, { d: 2 }); g.rod([0, 2.38, -1.32], [0, 2.18, -0.82], 0.11, 0xffe14d, 7, 0.01);
  },
  (g, a, b) => { // 铁犀：推土铲重卡
    g.box(1.55, 0.5, 3.1, 0, 0.7, -0.05, b); g.box(1.6, 0.62, 1.2, 0, 1.12, 1.05, a, { tx: 0.86, tz: 0.72, sz: -0.12 }); g.box(1.62, 0.55, 0.9, 0, 1.05, -1.2, a);
    for (let i = 0; i < 4; i++) g.box(0.9, 0.07, 0.08, 0, 0.92 + i * 0.13, 1.66, INK);
    for (const s of [-1, 1]) { g.box(0.2, 0.5, 1.4, s * 0.86, 1.02, -0.1, a); g.cyl(0.15, 0.13, 1.75, s * 0.72, 1.95, -1.05, STEEL); g.cyl(0.19, 0.19, 0.3, s * 0.72, 2.78, -1.05, INK); g.cyl(0.17, 0.17, 0.12, s * 0.55, 1.2, 1.66, 0xffe58a, { rx: Math.PI / 2 }); g.rod([s * 0.6, 0.6, 1.4], [s * 0.8, 0.55, 2.05], 0.09, STEEL); g.box(0.6, 0.12, 1.0, s * 1.0, 1.2, 1.2, a, { rz: -s * 0.12 }); g.box(0.6, 0.12, 1.0, s * 1.0, 1.2, -1.2, a, { rz: -s * 0.12 }); }
    for (let i = -3; i <= 3; i++) g.box(0.36, 0.92, 0.16, i * 0.355, 0.62, 2.12 - Math.abs(i) * 0.09, i % 2 ? 0xffc21a : INK, { rx: -0.22, ry: -i * 0.09 });
    g.rod([0, 1.35, 1.55], [0, 1.95, 2.45], 0.27, BONE, 8, 0.02); g.rod([0, 1.45, 1.05], [0, 1.85, 1.4], 0.16, BONE, 8, 0.02);
    g.cyl(0.26, 0.26, 0.62, -0.36, 1.6, -1.55, RUST); g.cyl(0.26, 0.26, 0.62, 0.3, 1.6, -1.55, 0x4f8f7a); g.rod([-0.55, 1.45, -1.72], [0.55, 1.62, -1.72], 0.05, INK);
  },
  (g, a, b) => { // 疯蜂：细腰、条纹腹、薄翼
    g.box(0.95, 0.3, 2.5, 0, 0.5, 0.2, INK); g.box(0.95, 0.42, 1.2, 0, 0.72, 1.2, a, { tx: 0.55, tz: 0.5, sz: 0.1 }); g.rod([0, 0.62, 1.7], [0, 0.55, 2.45], 0.2, b, 8, 0.03);
    [[0.62, -0.75, a], [0.7, -1.12, b], [0.62, -1.5, a], [0.48, -1.86, b], [0.3, -2.14, a]].forEach(([r, z, c]) => g.ball(r, 0, 0.98, z, c, { sz: 0.42, sy: 0.92, d: 1 })); g.rod([0, 0.98, -2.2], [0, 0.86, -2.8], 0.14, INK, 7, 0.01);
    for (const s of [-1, 1]) { g.box(0.36, 0.3, 1.15, s * 0.62, 0.66, 0.25, b, { tz: 0.6 }); g.ball(0.2, s * 0.32, 0.92, 1.55, 0x8ff0e0, { d: 1 }); g.rod([s * 0.2, 0.95, 1.5], [s * 0.55, 1.5, 1.95], 0.035, INK, 5); g.ball(0.09, s * 0.55, 1.5, 1.95, a); g.box(1.5, 0.05, 0.62, s * 0.95, 1.72, -0.95, 0xcdeee8, { rz: s * 0.42, ry: s * 0.35, tx: 0.9 }); g.box(1.0, 0.05, 0.42, s * 0.75, 1.38, -1.3, 0xcdeee8, { rz: s * 0.25, ry: s * 0.6 }); g.rod([s * 0.25, 0.6, -1.3], [s * 0.42, 0.72, -2.0], 0.11, STEEL, 8, 0.14); }
  },
  (g, a, b) => { // 锤头：贴地直线机器
    g.box(1.35, 0.36, 3.3, 0, 0.5, 0, a, { tx: 0.9 }); g.box(1.05, 0.3, 1.3, 0, 0.76, -0.95, a, { tx: 0.7 }); g.box(0.95, 0.2, 1.5, 0, 0.72, 1.15, b, { tx: 0.8 });
    g.box(2.5, 0.26, 0.62, 0, 0.52, 2.05, a, { tz: 0.6 }); for (const s of [-1, 1]) { g.ball(0.2, s * 1.18, 0.62, 2.12, BONE); g.ball(0.1, s * 1.24, 0.66, 2.27, INK); for (let i = 0; i < 4; i++) { g.rod([s * 0.3, 1.02, 1.42 - i * 0.26], [s * 0.72, 0.98, 1.34 - i * 0.26], 0.07, STEEL); g.rod([s * 0.72, 0.98, 1.34 - i * 0.26], [s * 0.84, 0.72, 0.9 - i * 0.28], 0.07, STEEL); } g.box(0.1, 0.62, 0.8, s * 0.56, 1.05, -1.62, a, { tz: 0.4, sz: -0.24 }); g.cyl(0.15, 0.15, 0.4, s * 0.4, 0.62, -1.75, INK, { rx: Math.PI / 2 }); }
    for (let i = -4; i <= 4; i++) g.rod([i * 0.2, 0.42, 2.34], [i * 0.2, 0.26, 2.42], 0.06, BONE, 5, 0.01);
    g.box(0.52, 0.42, 1.1, 0, 0.98, 1.02, STEEL); g.cyl(0.26, 0.3, 0.26, 0, 1.3, 1.1, DARK); g.box(0.44, 0.2, 0.36, 0, 1.5, 1.14, 0xe2323f, { tz: 0.6 });
    g.box(0.1, 0.72, 0.85, 0, 1.28, -1.35, b, { tz: 0.25, sz: -0.3 });
  },
];

const HEADS = [
  g => { const S = 0xd58a5c; g.ball(0.36, 0, 0, 0, S, { sy: 1.08 }); g.box(0.42, 0.2, 0.3, 0, -0.24, 0.12, S, { tx: 1.1 }); g.box(0.3, 0.06, 0.05, 0, -0.2, 0.3, BONE); for (const s of [-1, 1]) { g.cyl(0.14, 0.15, 0.14, s * 0.15, 0.07, 0.3, INK, { rx: Math.PI / 2 }); g.cyl(0.1, 0.1, 0.05, s * 0.15, 0.07, 0.38, 0x5fe3d2, { rx: Math.PI / 2 }); g.ball(0.09, s * 0.36, 0, 0, S); } g.tor(0.36, 0.045, 0, 0.07, 0, INK, { rx: Math.PI / 2 }); for (let i = 0; i < 6; i++) { const a = -0.75 + i * 0.42; g.rod([0, Math.cos(a) * 0.3, -Math.sin(a) * 0.3], [0, Math.cos(a) * (0.78 - Math.abs(i - 2) * 0.05), -Math.sin(a + 0.16) * 0.78], 0.11, 0xe2323f, 5, 0.03); } },
  g => { g.box(0.86, 0.68, 0.62, 0, 0.05, 0, 0xb8a27e); g.box(0.9, 0.74, 0.14, 0, 0.05, 0.28, INK); g.rod([-0.12, 0.36, 0], [-0.42, 0.86, -0.1], 0.03, STEEL, 5); g.rod([0.12, 0.36, 0], [0.38, 0.8, -0.1], 0.03, STEEL, 5); g.ball(0.07, -0.42, 0.86, -0.1, 0xe2323f); g.ball(0.07, 0.38, 0.8, -0.1, 0xe2323f); for (let i = 0; i < 2; i++) g.cyl(0.06, 0.06, 0.08, 0.46, 0.2 - i * 0.2, 0.05, INK, { rz: Math.PI / 2, seg: 6 }); g.cyl(0.14, 0.18, 0.2, 0, -0.38, 0, DARK); },
  g => { const F = 0xe0a35c, W = 0xfbeed6; g.ball(0.36, 0, 0, 0, F, { sx: 1.02 }); g.box(0.32, 0.24, 0.4, 0, -0.1, 0.36, W, { tx: 0.75, tz: 0.8 }); g.ball(0.085, 0, 0.0, 0.56, INK); g.box(0.14, 0.05, 0.22, 0.02, -0.26, 0.48, 0xe8657a, { rx: 0.5 }); for (const s of [-1, 1]) { g.box(0.17, 0.36, 0.11, s * 0.33, 0.2, -0.06, 0x9c5f30, { rz: s * 0.55, tx: 0.45 }); g.cyl(0.14, 0.15, 0.12, s * 0.16, 0.12, 0.27, 0x5a3b26, { rx: Math.PI / 2 - 0.15 }); g.cyl(0.1, 0.1, 0.05, s * 0.16, 0.13, 0.34, 0x8ff0e0, { rx: Math.PI / 2 - 0.15 }); } g.ball(0.38, 0, 0.1, -0.05, 0x8a4c2c, { sy: 0.86, sz: 0.95, sx: 0.98 }); g.tor(0.3, 0.09, 0, -0.32, 0, 0xe2323f, { rx: Math.PI / 2 }); g.box(0.16, 0.08, 0.6, 0.12, -0.3, -0.55, 0xe2323f, { ry: 0.2, rx: 0.12 }); },
  g => { const C = 0x4f9a4a; g.cyl(0.27, 0.31, 0.72, 0, -0.02, 0, C, { seg: 9 }); g.ball(0.27, 0, 0.34, 0, C); for (const s of [-1, 1]) { g.rod([s * 0.25, -0.05, 0], [s * 0.5, -0.02, 0], 0.1, C, 7); g.rod([s * 0.5, -0.06, 0], [s * 0.52, 0.24, 0], 0.1, C, 7); g.ball(0.07, s * 0.12, 0.12, 0.28, BONE); g.ball(0.04, s * 0.12, 0.12, 0.34, INK); g.box(0.16, 0.04, 0.05, s * 0.12, 0.23, 0.3, INK, { rz: s * 0.35 }); } g.box(0.26, 0.05, 0.05, 0, -0.08, 0.29, INK); for (let i = 0; i < 12; i++) { const a = i * 1.7, y = -0.3 + i * 0.05; g.rod([Math.cos(a) * 0.28, y, Math.sin(a) * 0.28], [Math.cos(a) * 0.4, y + 0.04, Math.sin(a) * 0.4], 0.018, BONE, 4, 0.004); } g.cyl(0.62, 0.62, 0.06, 0, 0.44, 0, 0x7a4a2a, { seg: 12 }); g.cyl(0.26, 0.34, 0.36, 0, 0.64, 0, 0x8c5832, { seg: 9 }); g.cyl(0.35, 0.35, 0.08, 0, 0.52, 0, 0xe2323f, { seg: 9 }); },
];
const SUIT = [0x4b5a3a, 0x6a6470, 0x3f6f86, 0x9b5a34];
const DRIVER_Z = [-0.45, -0.25, -0.05, -0.55], DRIVER_Y = [0.92, 1.12, 0.85, 0.86];
function driver(g, i) {
  const y = DRIVER_Y[i], z = DRIVER_Z[i], c = SUIT[i], skin = [0xd58a5c, 0x8d8a92, 0xe0a35c, 0x4f9a4a][i];
  g.box(0.66, 0.62, 0.42, 0, y + 0.22, z, c, { tx: 1.12 }); g.box(0.9, 0.85, 0.16, 0, y + 0.25, z - 0.36, INK, { tx: 0.8 }); g.box(0.2, 0.5, 0.06, -0.16, y + 0.24, z + 0.22, 0x5a3b26, { rz: 0.35 });
  for (const s of [-1, 1]) { g.rod([s * 0.4, y + 0.4, z], [s * 0.42, y + 0.12, z + 0.38], 0.11, c, 6); g.rod([s * 0.42, y + 0.12, z + 0.38], [s * 0.2, y + 0.24, z + 0.72], 0.09, skin, 6); g.ball(0.11, s * 0.2, y + 0.25, z + 0.74, 0x4a3326); }
  g.tor(0.24, 0.045, 0, y + 0.26, z + 0.8, INK, { rx: -0.5, seg: 10 }); g.rod([0, y + 0.22, z + 0.82], [0, y - 0.1, z + 1.2], 0.05, STEEL, 5);
}

let shadowTex = null;
function shadowMat() {
  if (!shadowTex) { const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(20, 18, 88, 156, 26); g.fill(); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#fff'; g.lineWidth = 4; for (let i = -10; i < 26; i++) { g.beginPath(); g.moveTo(6 + (i % 3), i * 11); g.lineTo(122, i * 11 - 52); g.stroke(); } shadowTex = new T3.CanvasTexture(c); }
  return overlay('uniform sampler2D m; void main(){ float a = texture2D(m, vUv).a; gl_FragColor = vec4(0.12,0.08,0.14, a*0.5); }', { m: { value: shadowTex } }, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
}
const flameFS = `uniform vec3 a, b; void main(){ float y = vUv.y; vec3 c = mix(b, a, smoothstep(0.25,0.55,y)); c = mix(c, vec3(1.0), step(y,0.18)); gl_FragColor = vec4(c, 0.5); }`;
const flameGeo = new T3.ConeGeometry(0.5, 1, 7, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2);
export const flameMat = (a, b) => new T3.ShaderMaterial({ uniforms: { a: { value: col(a) }, b: { value: col(b) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec2 vUv;' + flameFS, side: T3.DoubleSide });
const bubbleFS = `uniform vec3 a; uniform float p; void main(){ vec3 v = normalize(cameraPosition - vW); float r = 1.0 - abs(dot(normalize(vN), v)); float e = smoothstep(0.58,0.62,r); float s = step(0.86, sin(vW.y*7.0 + vW.x*3.0 + uT*6.0)); gl_FragColor = vec4(mix(a, vec3(1.0), s*0.5), 0.16 + e*0.55 + s*0.12); }`;
const bubGeo = new T3.IcosahedronGeometry(2.15, 2);

export class KartModel {
  constructor(car, colr) {
    const C = COLORS[colr % COLORS.length]; this.car = car; this.root = new T3.Group(); this.tilt = new T3.Group(); this.root.add(this.tilt); this.body = new T3.Group(); this.tilt.add(this.body);
    const tx = textures(); this.mat = ink({ map: tx.metal, hatch: 1 });
    const g = new Geo(); BODY[car](g, C.a, C.b); driver(g, car); this.body.add(new T3.Mesh(g.build(), this.mat));
    const h = new Geo(); HEADS[car](h); this.head = new T3.Group(); this.head.add(new T3.Mesh(h.build(), this.mat)); this.head.position.set(0, DRIVER_Y[car] + 0.88, DRIVER_Z[car] + 0.02); this.body.add(this.head);
    if (car === 1) { const f = new Geo(); f.box(0.7, 0.52, 0.04, 0, 0.05, 0.36, 0x19e0c8); f.box(0.12, 0.2, 0.03, -0.17, 0.1, 0.385, INK); f.box(0.12, 0.2, 0.03, 0.17, 0.1, 0.385, INK); f.box(0.34, 0.05, 0.03, 0, -0.1, 0.385, INK); this.head.add(new T3.Mesh(f.build(), ink({ glow: 0.9, hatch: 0 }))); }
    this.wheels = []; const W = WHEELS[car], hub = car === 2 ? C.a : BONE;
    for (const [q, front] of [[W.f, 1], [W.r, 0]]) { const geo = wheelGeo(q[3], q[4], hub); for (const s of [-1, 1]) { const piv = new T3.Group(), m = new T3.Mesh(geo, this.mat); piv.position.set(s * q[0], q[1], q[2]); piv.add(m); this.tilt.add(piv); this.wheels.push({ piv, m, front, r: q[3], s, z: q[2], x: s * q[0] }); } }
    this.shadow = new T3.Mesh(new T3.PlaneGeometry(3.6, 5.2).rotateX(-Math.PI / 2), shadowMat()); this.shadow.renderOrder = 1; this.root.add(this.shadow);
    this.flames = []; this.fm = flameMat(0xff5a1f, 0xffe14d); for (const s of [-1, 1]) { const f = new T3.Mesh(flameGeo, this.fm); f.position.set(s * 0.42, 0.78, -2.0); f.visible = false; this.body.add(f); this.flames.push(f); }
    this.bub = new T3.Mesh(bubGeo, overlay(bubbleFS, { a: { value: col(0x3fe0d0) } }, { side: T3.DoubleSide })); this.bub.position.y = 1.1; this.bub.visible = false; this.bub.renderOrder = 5; this.root.add(this.bub);
    this.lean = 0; this.pitch = 0; this.spin = 0; this.squash = 1; this.roll = 0; this.sq = 0; this.trickA = 0; this.hop = 0; this.yaw = null;
  }
  // 由物理状态驱动姿态
  pose(k, T, dt, time, hidden) {
    this.root.visible = !hidden; if (hidden) return;
    const r = this.root; r.position.set(k.x, k.y, k.z); r.rotation.y = k.h;
    const gi = Math.floor(k.s) % T.N, g2 = (gi + 2) % T.N, slope = k.air ? k.vy * 0.022 : (T.y[g2] + T.ramp[g2] - T.y[gi] - T.ramp[gi]) / (2 * T.step), rel = k.h - T.a[gi];
    const dp = 1 - Math.exp(-9 * dt), sp = k.sp;
    const pitch = -Math.atan(slope) * Math.cos(rel) - (k.bT > 0 ? 0.075 : 0) + (k.braking ? 0.07 : 0); this.pitch += (pitch - this.pitch) * dp;
    const lean = k.drift ? k.drift * 0.17 : k.st * Math.min(1, sp / 30) * 0.1; this.lean += (lean - this.lean) * dp;
    this.tilt.rotation.x = this.pitch; const bank = k.air ? 0 : Math.atan(T.bank[gi]) * Math.cos(rel);
    this.body.rotation.z = this.lean; this.tilt.rotation.z = -bank;
    if (k.stun > 0) { this.spin += dt * (k.stunK === 'flip' ? 13 : 11); if (k.stunK === 'flip') { this.tilt.rotation.x += -this.spin; this.tilt.position.y = 1.0; } else this.tilt.rotation.y = this.spin; }
    else { this.spin = 0; this.tilt.rotation.y *= 1 - dp; this.tilt.position.y *= 1 - dp; }
    if (k.trick > 0) { const q = 1 - k.trick, e = q * q * (3 - 2 * q); this.tilt.rotation.y = e * Math.PI * 2; this.tilt.rotation.z += Math.sin(q * Math.PI) * 0.5; }
    this.hop = Math.max(0, this.hop - dt * 4.5); const hy = Math.sin(this.hop * Math.PI) * 0.42;
    this.sq += (-this.sq * 130 - (this.squash - 1) * 0) * 0; this.squash += (1 - this.squash) * (1 - Math.exp(-11 * dt)); const j = Math.min(1, Math.abs(sp) / 40) * (k.off ? 0.07 : 0.022);
    this.body.position.y = hy + (Math.sin(time * 41 + k.s) + Math.sin(time * 67)) * 0.5 * j - (1 - this.squash) * 0.4; this.body.scale.set(2 - this.squash, this.squash, 2 - this.squash);
    this.head.rotation.y += ((-k.st * 0.55 + (k.drift ? -k.drift * 0.5 : 0)) - this.head.rotation.y) * dp; this.head.rotation.z = this.lean * -0.6; this.head.rotation.x = k.bT > 0 ? -0.12 : 0;
    const e = k.emp > 0 ? 0.72 : 1, cur = r.scale.x; r.scale.setScalar(cur + (e - cur) * dp);
    for (const w of this.wheels) { w.m.rotation.x += (sp / w.r) * dt * (k.braking ? 0.2 : 1); if (w.front) w.piv.rotation.y = -k.st * 0.42 + (k.drift ? k.drift * 0.5 : 0); w.piv.position.y = w.r + hy * 0.8; }
    const gy = Math.max(k.gy > -500 ? k.gy : -99, -99), dh = k.y - gy; this.shadow.visible = dh < 14 && !hidden && k.gy > -500; this.shadow.position.y = -dh + 0.05; this.shadow.scale.setScalar(Math.max(0.5, 1 - dh * 0.05)); this.shadow.rotation.set(this.pitch * (k.air ? 0 : 1), 0, -bank, 'YXZ');
    const on = k.bT > 0 || k.rocket > 0; this.flames.forEach((f, i) => { f.visible = on; const s = (k.rocket > 0 ? 2.1 : 0.95 + k.bP * 1.6) * (0.8 + 0.35 * Math.sin(time * 60 + i * 2)); f.scale.set(0.75, 0.75, 1.1 * s + 0.6); }); this.fm.uniforms.a.value.set(k.rocket > 0 ? 0xe2323f : k.bP > 0.3 ? 0x1fb5ff : 0xff5a1f); this.fm.uniforms.b.value.set(k.bP > 0.3 && !k.rocket ? 0xbdf6ff : 0xffe14d);
    this.bub.visible = k.shield > 0 || k.goo > 0; if (this.bub.visible) { this.bub.material.uniforms.a.value.set(k.goo > 0 ? 0xc6e03a : 0x3fe0d0); this.bub.rotation.y = time; const s = k.goo > 0 ? 1.05 + Math.sin(time * 9) * 0.05 : 1; this.bub.scale.set(s, 2 - s, s); }
    this.mat.uniforms.uFlash.value = k.inv > 0 && k.stun <= 0 ? (Math.sin(time * 34) > 0.2 ? 0.55 : 0) : 0;
  }
}

export function copModel() {
  const g = new Geo(), B = 0x2c3140, W = 0xf1e4c8; g.box(1.75, 0.55, 3.7, 0, 0.72, 0, B); g.box(1.78, 0.4, 1.3, 0, 0.82, 0.05, W); g.box(1.5, 0.62, 1.7, 0, 1.28, -0.25, B, { tx: 0.82, tz: 0.66 }); g.box(1.34, 0.4, 1.75, 0, 1.28, -0.25, 0x86c7cf, { tx: 0.8, tz: 0.68 }); g.box(1.5, 0.1, 1.05, 0, 1.62, -0.25, W);
  for (const s of [-1, 1]) { g.rod([s * 0.7, 0.45, 2.0], [s * 0.7, 1.1, 2.0], 0.08, STEEL); g.cyl(0.16, 0.16, 0.1, s * 0.6, 0.85, 1.86, 0xffe58a, { rx: Math.PI / 2 }); g.box(0.05, 0.3, 0.3, s * 0.91, 0.84, 0.1, 0xffc21a, { rx: 0.78 }); } g.rod([-0.85, 0.62, 2.05], [0.85, 0.62, 2.05], 0.09, STEEL); g.rod([-0.85, 0.98, 2.05], [0.85, 0.98, 2.05], 0.09, STEEL); g.box(1.3, 0.1, 0.3, 0, 1.72, -0.25, INK); g.box(1.6, 0.16, 0.5, 0, 1.05, -1.75, B); g.rod([0.6, 1.0, -1.7], [0.75, 2.4, -1.9], 0.025, INK, 4);
  const L = (x, c) => { const q = new Geo(); q.box(0.52, 0.24, 0.32, x, 1.88, -0.25, c); return new T3.Mesh(q.build(), ink({ glow: 1, hatch: 0 })); };
  return { g: g.build(), lights: [L(-0.34, 0xff2b3c), L(0.34, 0x2f8bff)] };
}
export class CopModel extends KartModel {
  constructor() { super(1, 0); const c = copModel(); this.body.clear(); this.body.add(new T3.Mesh(c.g, this.mat)); this.lights = c.lights; c.lights.forEach(l => this.body.add(l)); this.flames.forEach(f => this.body.add(f)); this.head = new T3.Group(); this.wheels.forEach(w => { w.piv.scale.setScalar(0.86); w.piv.position.x = w.s * 0.86; }); }
  pose(k, T, dt, time, hidden) { super.pose(k, T, dt, time, hidden); const f = Math.sin(time * 15) > 0; this.lights[0].material.uniforms.uTint.value.setScalar(f ? 1.25 : 0.35); this.lights[1].material.uniforms.uTint.value.setScalar(f ? 0.35 : 1.25); }
}
export function trafficGeo(kind, c) {
  const g = new Geo(); const wh = (x, z, r) => { for (const s of [-1, 1]) { g.cyl(r, r, 0.4, s * x, r, z, RUB, { rz: Math.PI / 2, seg: 12 }); g.cyl(r * 0.5, r * 0.5, 0.44, s * x, r, z, BONE, { rz: Math.PI / 2, seg: 8 }); } };
  if (kind === 0) { g.box(2.0, 0.4, 6.2, 0, 0.75, 0, DARK); g.box(2.0, 1.5, 1.5, 0, 1.6, 2.2, c, { tz: 0.8, sz: -0.1 }); g.box(1.7, 0.6, 0.2, 0, 1.95, 2.86, 0x86c7cf); g.cyl(0.98, 0.98, 4.0, 0, 1.95, -1.0, 0xd8cfc0, { rx: Math.PI / 2, seg: 12 }); for (const z of [-2.6, -1, 0.6]) g.cyl(1.03, 1.03, 0.16, 0, 1.95, z, RUST, { rx: Math.PI / 2, seg: 12 }); wh(0.95, 2.1, 0.55); wh(0.95, -1.4, 0.55); wh(0.95, -2.5, 0.55); g.box(0.9, 0.5, 0.06, 0, 1.9, -3.04, 0xffc21a); }
  else if (kind === 1) { g.box(1.8, 0.6, 4.0, 0, 0.8, 0, c); g.box(1.55, 0.7, 2.0, 0, 1.4, -0.3, c, { tx: 0.76, tz: 0.7 }); g.box(1.62, 0.4, 1.9, 0, 1.38, -0.3, 0x86c7cf, { tx: 0.78, tz: 0.7 }); g.box(1.4, 0.4, 1.0, 0, 1.95, -0.3, 0x9a6a3c); g.cyl(0.2, 0.2, 0.9, 0, 2.3, -0.3, 0x4f8f7a, { rz: 1.57 }); wh(0.85, 1.25, 0.46); wh(0.85, -1.25, 0.46); for (const s of [-1, 1]) { g.box(0.35, 0.2, 0.06, s * 0.6, 0.95, -2.03, 0xe2323f); g.cyl(0.15, 0.15, 0.08, s * 0.6, 0.95, 2.02, 0xffe58a, { rx: 1.57 }); } }
  else { g.box(1.95, 1.9, 4.4, 0, 1.55, -0.2, c, { tx: 0.92 }); g.box(1.8, 0.8, 0.8, 0, 1.0, 2.2, c, { tz: 0.7 }); g.box(1.6, 0.6, 0.1, 0, 2.0, 2.0, 0x86c7cf); g.box(2.0, 0.3, 4.45, 0, 1.3, -0.2, BONE); for (let i = 0; i < 3; i++) g.box(0.5, 0.4, 0.7, -0.5 + i * 0.5, 2.7, -0.8 + i * 0.3, [RUST, 0x9a6a3c, 0x4f8f7a][i], { ry: i }); wh(0.92, 1.5, 0.48); wh(0.92, -1.5, 0.48); g.box(1.2, 0.4, 0.06, 0, 1.0, -2.42, INK); }
  return g.build();
}
export function sawGeo() { const g = new Geo(); g.cyl(0.95, 0.95, 0.12, 0, 0, 0, 0xd8dde0, { seg: 16 }); g.cyl(0.3, 0.3, 0.2, 0, 0, 0, 0xe2323f, { seg: 8 }); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.box(0.34, 0.12, 0.3, Math.cos(a) * 1.02, 0, Math.sin(a) * 1.02, 0xd8dde0, { ry: -a + 0.6, tx: 0.3 }); } return g.build(); }
export function bombGeo() { const g = new Geo(); g.ball(0.62, 0, 0, 0, 0xc6e03a, { d: 2 }); g.tor(0.62, 0.1, 0, 0, 0, INK, { rx: 1.57 }); g.cyl(0.18, 0.22, 0.3, 0, 0.66, 0, INK); g.rod([0, 0.8, 0], [0.25, 1.15, 0], 0.05, 0xffc21a, 5); return g.build(); }
export function oilGeo() { const g = new Geo(); g.cyl(0.55, 0.55, 1.2, 0, 0.58, 0, 0xe2323f, { rz: 1.4, seg: 12 }); for (const x of [-0.35, 0.35]) g.cyl(0.6, 0.6, 0.1, x, 0.58 + x * 0.17, 0, INK, { rz: 1.4, seg: 12 }); return g.build(); }
export function spikeGeo() { const g = new Geo(); for (let i = -4; i <= 4; i++) { g.rod([i * 0.4, 0, 0], [i * 0.4 + 0.1, 0.5, 0.1], 0.1, STEEL, 5, 0.01); g.rod([i * 0.4, 0.05, -0.2], [i * 0.4 - 0.1, 0.45, -0.3], 0.1, STEEL, 5, 0.01); } g.box(3.6, 0.08, 0.5, 0, 0.04, -0.1, INK); return g.build(); }
export function boltGeo() { const g = new Geo(); const s = new T3.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 0.62, Math.sin(a) * 0.62); } s.closePath(); const h = new T3.Path(); h.absarc(0, 0, 0.3, 0, Math.PI * 2, true); s.holes.push(h); const e = new T3.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: false, curveSegments: 8 }); e.translate(0, 0, -0.13); g.add(e, mat(0, 0, 0), 0xffc21a, 0.3, 0.3); return g.build(); }

export function plowGeo() { // 除雪车：黄色车头 + 大铲
  const g = new Geo(), Y = 0xffb81a; g.box(2.1, 0.5, 6.0, 0, 0.85, -0.1, INK); g.box(2.1, 1.7, 2.0, 0, 1.95, 1.5, Y, { tz: 0.86 }); g.box(1.8, 0.75, 0.12, 0, 2.3, 2.46, 0x86c7cf); g.box(2.15, 0.6, 0.9, 0, 1.3, 2.7, Y); g.box(2.0, 1.4, 3.2, 0, 1.75, -1.4, Y, { tx: 1.12 }); g.box(1.9, 0.4, 3.0, 0, 2.6, -1.4, 0xf4f8ff, { tx: 0.8, tz: 0.85 });
  g.box(3.4, 1.35, 0.22, 0, 0.8, 3.75, Y, { rx: -0.35, ry: 0.22 }); g.box(3.5, 0.2, 0.3, 0, 0.18, 3.92, INK, { ry: 0.22 }); g.cyl(0.22, 0.26, 0.34, 0.6, 3.0, 1.4, 0xff7a1a); g.cyl(0.22, 0.26, 0.34, -0.6, 3.0, 1.4, 0xff7a1a); for (let i = 0; i < 4; i++) g.box(0.5, 0.42, 0.08, -0.78 + i * 0.52, 1.1, -3.12, i % 2 ? INK : 0xe2323f, { rz: 0.4 });
  for (const z of [1.9, -1.0, -2.2]) for (const s of [-1, 1]) { g.cyl(0.58, 0.58, 0.44, s, 0.58, z, RUB, { rz: Math.PI / 2, seg: 12 }); g.cyl(0.28, 0.28, 0.48, s, 0.58, z, Y, { rz: Math.PI / 2, seg: 8 }); } return g.build();
}
export function penguinGeo() { const g = new Geo(), B = 0x2a2c3e; g.ball(0.52, 0, 0.62, 0, B, { sy: 1.25, d: 2 }); g.ball(0.42, 0, 0.58, 0.18, 0xfbf6ea, { sy: 1.2, sz: 0.86, d: 2 }); g.ball(0.33, 0, 1.42, 0.02, B, { d: 2 }); g.ball(0.2, 0, 1.38, 0.17, 0xfbf6ea, { sx: 1.15, d: 1 }); g.rod([0, 1.4, 0.3], [0, 1.34, 0.62], 0.085, 0xffa31a, 6, 0.01); for (const s of [-1, 1]) { g.ball(0.05, s * 0.12, 1.5, 0.31, INK, { d: 1 }); g.box(0.09, 0.7, 0.32, s * 0.53, 0.72, 0, B, { rz: s * 0.4, tz: 0.6 }); g.box(0.26, 0.09, 0.38, s * 0.19, 0.03, 0.18, 0xffa31a); g.ball(0.09, s * 0.27, 1.42, 0.08, 0xffc84a, { d: 1 }); } g.tor(0.3, 0.09, 0, 1.13, 0.02, 0xe2323f, { rx: Math.PI / 2, seg: 10 }); g.box(0.16, 0.42, 0.08, 0.2, 0.92, 0.42, 0xe2323f, { rx: -0.2 }); return g.build(); }
