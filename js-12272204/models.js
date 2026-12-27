// 车辆与角色模型：全部由基础几何拼装，正前方为 +z
import { Geo, ink, mat, col, textures, overlay, U } from './art.js';
import { COLORS } from './kart.js';
import { SKINS, NOLO } from './shop.js';
import { ornGeo, SPIN } from './orn.js';
import { PLAYER, copParts, civilGeo, alloy, plateTex, carMat } from './cars.js';
const T3 = window.THREE;
const INK = 0x241b1c, STEEL = 0x8d8a92, DARK = 0x3a343c, RUST = 0xa8552f, BONE = 0xf1e4c8, RUB = 0x3b3338;
const shade = (h, k) => { const c = col(h); return c.multiplyScalar(k); };

let shadowTex = null;
function shadowMat() {
  if (!shadowTex) { const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(20, 18, 88, 156, 26); g.fill(); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#fff'; g.lineWidth = 4; for (let i = -10; i < 26; i++) { g.beginPath(); g.moveTo(6 + (i % 3), i * 11); g.lineTo(122, i * 11 - 52); g.stroke(); } shadowTex = new T3.CanvasTexture(c); }
  return overlay('uniform sampler2D m; void main(){ float a = texture2D(m, vUv).a; gl_FragColor = vec4(0.12,0.08,0.14, a*0.5); }', { m: { value: shadowTex } }, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
}
const flameFS = `uniform vec3 a, b; void main(){ float y = vUv.y; vec3 c = mix(b, a, smoothstep(0.25,0.55,y)); c = mix(c, vec3(1.0), step(y,0.18)); gl_FragColor = vec4(c, 0.5); }`;
export const flameGeo = new T3.ConeGeometry(0.5, 1, 7, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2);
export const flameMat = (a, b) => new T3.ShaderMaterial({ uniforms: { a: { value: col(a) }, b: { value: col(b) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec2 vUv;' + flameFS, side: T3.DoubleSide });
const bubbleFS = `uniform vec3 a; uniform float p; void main(){ vec3 v = normalize(cameraPosition - vW); float r = 1.0 - abs(dot(normalize(vN), v)); float e = smoothstep(0.58,0.62,r); float s = step(0.86, sin(vW.y*7.0 + vW.x*3.0 + uT*6.0)); gl_FragColor = vec4(mix(a, vec3(1.0), s*0.5), 0.16 + e*0.55 + s*0.12); }`;
const bubGeo = new T3.IcosahedronGeometry(2.15, 2);

const beamFS = `void main(){ float y = 1.0 - vUv.y, x = abs(vUv.x - 0.5) * 2.0; float w = 0.36 + y * 0.6; float e = smoothstep(w, w - 0.34, x) * smoothstep(1.0, 0.25, y) * smoothstep(0.0, 0.05, y); gl_FragColor = vec4(1.0, 0.86, 0.50, floor(e * 5.0 + 0.5) / 5.0 * 0.52); }`;
const glowFS = `uniform vec3 g; void main(){ vec2 p = (vUv - 0.5) * 2.0; float d = length(p * vec2(1.0, 0.92)); float e = smoothstep(1.0, 0.25, d) * (0.82 + 0.18 * sin(uT * 5.0)); gl_FragColor = vec4(g * 1.15, floor(e * 6.0 + 0.5) / 6.0 * 0.78); }`;
const glowGeo = new T3.PlaneGeometry(4.3, 7.2).rotateX(-Math.PI / 2);
const beamGeo = new T3.PlaneGeometry(7.5, 17).rotateX(-Math.PI / 2);

// 写实车模：漆面、玻璃、饰件、灯组各一个网格，轮子独立
export class KartModel {
  constructor(car, colr, parts, role, lo) {
    const C = COLORS[colr % COLORS.length], L0 = lo || NOLO, sk = parts ? null : SKINS[L0[5] - 1] || null, base = sk && sk.c1 != null ? sk.c1 : role === 'cop' && !sk ? 0xeef1f4 : C.a; this.sk = sk; this.car = car; this.root = new T3.Group(); this.tilt = new T3.Group(); this.tilt.scale.setScalar(1.13); this.root.add(this.tilt); this.body = new T3.Group(); this.tilt.add(this.body);
    const Q = parts || PLAYER[car](base), S = Q.b.S, add = (g, m) => { const q = new T3.Mesh(g.build(), m); this.body.add(q); return q; };
    this.mat = carMat({ gloss: 1, id: 0.45, skin: sk, base }); this.trim = carMat({ gloss: 0.25, id: 0.52 }); this.tailM = carMat({ gloss: 0.2, emit: 0.85, id: 0.56 }); add(Q.b.paint, this.mat); add(Q.b.glass, carMat({ gloss: 1.5, id: 0.6 })); add(Q.b.trim, this.trim); if (!Q.L.empty) add(Q.L, carMat({ gloss: 0.2, emit: 1, id: 0.56 })); if (!Q.R.empty) add(Q.R, this.tailM);
    { const p = new T3.Mesh(new T3.PlaneGeometry(0.42, 0.21).rotateY(Math.PI), ink({ map: plateTex(L0[7] || undefined), colors: false, crease: 0, hatch: 0, glow: 0.35, id: 0.64 })); p.position.set(...Q.plate); this.body.add(p); }
    this.head = new T3.Group(); this.wheels = []; const h = S.wh; for (const [z, r, x, wd, front] of [[h[0], h[2], h[4], h[6], 1], [h[1], h[3], h[5], h[7], 0]]) { const geo = alloy(r, wd, Q.wheel[0], sk && sk.rim || Q.wheel[1]); for (const s of [-1, 1]) { const piv = new T3.Group(), m = new T3.Mesh(geo, this.trim); piv.position.set(s * (x - wd * 0.22), r, z); piv.add(m); this.tilt.add(piv); this.wheels.push({ piv, m, front, r, s, z, x: s * x }); } }
    this.shadow = new T3.Mesh(new T3.PlaneGeometry(3.2, 6.0).rotateX(-Math.PI / 2), shadowMat()); this.shadow.renderOrder = 1; this.root.add(this.shadow);
    this.beam = new T3.Mesh(beamGeo, overlay(beamFS, {}, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.beam.renderOrder = 1; this.beam.position.set(0, 0.09, 10.6); this.root.add(this.beam);
    if (sk && sk.glow) { this.glow = new T3.Mesh(glowGeo, overlay(glowFS, { g: { value: col(sk.glow) } }, { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); this.glow.renderOrder = 2; this.root.add(this.glow); }
    if (L0[6] && !parts) { const y = S.roof ?? S.cab.h, z = S.roofZ ?? (S.cab.z[1] + S.cab.z[2]) / 2; this.orn = new T3.Mesh(ornGeo(L0[6] - 1), carMat({ gloss: 0.6, id: 0.66 })); this.orn.position.set(0, y - 0.02, role === 'cop' ? z - 0.55 : z); this.orn.scale.setScalar(role === 'cop' ? 0.8 : 0.95); this.ospin = SPIN[L0[6] - 1]; this.body.add(this.orn); }
    this.flames = []; this.fm = flameMat(0xff5a1f, 0xffe14d); for (const s of [-1, 1]) { const f = new T3.Mesh(flameGeo, this.fm); f.position.set(s * Q.ex[0], Q.ex[1], Q.ex[2]); f.visible = false; this.body.add(f); this.flames.push(f); }
    this.bub = new T3.Mesh(bubGeo, overlay(bubbleFS, { a: { value: col(0x3fe0d0) } }, { side: T3.DoubleSide })); this.bub.position.y = 0.9; this.bub.visible = false; this.bub.renderOrder = 5; this.root.add(this.bub);
    if (role === 'cop') this.police(S); if (role === 'rob') { const g = new Geo(), h = S.sack ?? S.cab.h; for (const [x, z, s] of [[-0.3, -0.35, 1], [0.32, -0.2, 0.9], [0.02, -0.75, 1.05]]) { g.ball(0.34 * s, x, h + 0.26, z, 0xc99a4e, { sy: 0.95, d: 2 }); g.cyl(0.2 * s, 0.1, 0.18, x, h + 0.62 * s, z, 0xb5843c, { seg: 7 }); } g.rod([-0.6, h + 0.05, -0.45], [0.6, h + 0.3, -0.4], 0.035, 0xe2323f, 4); this.sacks = new T3.Mesh(g.build(), ink({ glow: 0.35, map: textures().metal })); this.sacks.visible = false; this.body.add(this.sacks); }
    this.lean = 0; this.pitch = 0; this.spin = 0; this.squash = 1; this.hop = 0;
  }
  police(S) { // 警灯 + 车侧黑带
    const h = S.cab.h, z = (S.cab.z[1] + S.cab.z[2]) / 2; this.lights = [[-0.26, 0xff1a2c], [0.26, 0x1f6bff]].map(([x, c]) => { const g = new Geo(); g.box(0.46, 0.13, 0.24, x, h + 0.08, z, c); const m = new T3.Mesh(g.build(), carMat({ gloss: 0.3, emit: 1, id: 0.58 })); this.body.add(m); return m; }); const g = new Geo(); g.box(1.0, 0.05, 0.28, 0, h + 0.01, z, INK); const w = S.w.reduce((a, q) => Math.min(a, Math.abs(q[0]) < 1 ? q[1] : 9), 9) + 0.012, y = S.ys[Math.floor(S.ys.length / 2)][1] - 0.2; for (const s of [-1, 1]) g.box(0.03, 0.26, 1.7, s * w, y, 0, 0x1a2f6a); this.body.add(new T3.Mesh(g.build(), this.trim));
  }
  pose(k, T, dt, time, hidden) {
    if (this.lights) { const f = Math.sin(time * 15) > 0; this.lights[0].material.uniforms.uTint.value.setScalar(f ? 1.3 : 0.25); this.lights[1].material.uniforms.uTint.value.setScalar(f ? 0.25 : 1.3); }
    this.root.visible = !hidden; if (hidden) return;
    const r = this.root; r.position.set(k.x, k.y, k.z); r.rotation.y = k.h;
    const gi = Math.floor(k.s) % T.N, g2 = (gi + 2) % T.N, slope = k.air ? k.vy * 0.022 : (T.y[g2] + T.ramp[g2] - T.y[gi] - T.ramp[gi]) / (2 * T.step), rel = k.h - T.a[gi], dp = 1 - Math.exp(-9 * dt), sp = k.sp;
    const pitch = -Math.atan(slope) * Math.cos(rel); this.pitch += (pitch - this.pitch) * dp; this.tilt.rotation.x = this.pitch; const bank = k.air ? 0 : Math.atan(T.bank[gi]) * Math.cos(rel); this.tilt.rotation.z = -bank;
    const lean = -(k.drift ? k.drift * 0.075 : k.st * Math.min(1, sp / 30) * 0.05); this.lean += (lean - this.lean) * dp; this.body.rotation.z = this.lean; const dive = (k.bT > 0 ? -0.032 : 0) + (k.braking ? 0.036 : 0); this.dive = (this.dive || 0) + (dive - (this.dive || 0)) * dp; this.body.rotation.x = this.dive;
    if (k.stun > 0 && k.stunK !== 'flat') { this.spin += dt * (k.stunK === 'flip' ? 13 : 11); if (k.stunK === 'flip') { this.tilt.rotation.x += -this.spin; this.tilt.position.y = 1.0; } else this.tilt.rotation.y = this.spin; } else { this.spin = 0; this.tilt.rotation.y *= 1 - dp; this.tilt.position.y *= 1 - dp; }
    if (k.tw > 0) { this.tilt.rotation.y = (1.1 - k.tw) * 17; this.tilt.rotation.z += Math.sin(k.tw * 9) * 0.35; }
    if (k.trick > 0) { const q = 1 - k.trick, e = q * q * (3 - 2 * q); this.tilt.rotation.y = e * Math.PI * 2; this.tilt.rotation.z += Math.sin(q * Math.PI) * 0.4; }
    this.hop = Math.max(0, this.hop - dt * 4.5); this.squash += (1 - this.squash) * (1 - Math.exp(-11 * dt)); const j = Math.min(1, Math.abs(sp) / 40) * (k.off ? 0.045 : 0.01); this.body.position.y = (Math.sin(time * 41 + k.s) + Math.sin(time * 67)) * 0.5 * j - (1 - this.squash) * 0.24 + Math.sin(this.hop * Math.PI) * 0.05;
    const e = k.big > 0 ? (k.big < 0.9 && k.big !== 1 && Math.sin(time * 30) > 0 ? 1.35 : 1.95) : k.emp > 0 ? 0.84 : 1, cur = r.scale.x; r.scale.setScalar(cur + (e - cur) * dp); const fl = k.stun > 0 && k.stunK === 'flat'; this.fy = (this.fy ?? 1) + ((fl ? 0.16 : 1) - (this.fy ?? 1)) * (1 - Math.exp(-(fl ? 30 : 9) * dt)); this.tilt.scale.set(1.13 * (1 + (1 - this.fy) * 0.28), 1.13 * this.fy, 1.13 * (1 + (1 - this.fy) * 0.16));
    for (const w of this.wheels) { w.m.rotation.x += (sp / w.r / 1.13) * dt * (k.braking ? 0.2 : 1); if (w.front) w.piv.rotation.y = -k.st * 0.4 + (k.drift ? k.drift * 0.48 : 0); }
    const gy = Math.max(k.gy > -500 ? k.gy : -99, -99), dh = k.y - gy; this.shadow.visible = dh < 14 && k.gy > -500; this.shadow.position.y = -dh + 0.05; this.shadow.scale.setScalar(Math.max(0.5, 1 - dh * 0.05)); this.shadow.rotation.set(this.pitch * (k.air ? 0 : 1), 0, -bank, 'YXZ'); if (this.glow) { this.glow.visible = this.shadow.visible && dh < 5; this.glow.position.y = -dh + 0.07; this.glow.rotation.copy(this.shadow.rotation); } if (this.orn && this.ospin) this.orn.rotation.y = time * this.ospin; this.beam.visible = U.uNight.value > 0.5 && dh < 1 && k.stun <= 0 && k.gy > -500; this.beam.rotation.set(this.pitch, 0, -bank, 'YXZ'); this.beam.position.y = 0.09 - Math.sin(this.pitch) * 10.6;
    const on = k.bT > 0 || k.rocket > 0; this.flames.forEach((f, i) => { f.visible = on; const s = (k.rocket > 0 ? 2.1 : 0.8 + k.bP * 1.6) * (0.8 + 0.35 * Math.sin(time * 60 + i * 2)); f.scale.set(0.42, 0.42, 1.1 * s + 0.4); }); this.fm.uniforms.a.value.set(k.rocket > 0 ? 0xe2323f : k.bP > 0.3 ? 0x1fb5ff : 0xff5a1f); this.fm.uniforms.b.value.set(k.bP > 0.3 && !k.rocket ? 0xbdf6ff : 0xffe14d); if (this.sk && this.sk.fl && !k.rocket) { this.fm.uniforms.a.value.set(this.sk.fl[0]); this.fm.uniforms.b.value.set(this.sk.fl[1]); }
    this.tailM.uniforms.uTint.value.setScalar(k.braking || k.stun > 0 ? 1.35 : 0.72);
    this.bub.visible = k.shield > 0 || k.goo > 0; if (this.bub.visible) { this.bub.material.uniforms.a.value.set(k.goo > 0 ? 0xc6e03a : 0x3fe0d0); this.bub.rotation.y = time; const s = k.goo > 0 ? 1.18 + Math.sin(time * 9) * 0.05 : 1.14; this.bub.scale.set(s * 0.86, s * 0.8, s * 1.12); }
    this.mat.uniforms.uFlash.value = this.trim.uniforms.uFlash.value = k.inv > 0 && k.stun <= 0 ? (Math.sin(time * 34) > 0.2 ? 0.5 : 0) : 0;
  }
}
export class CopModel extends KartModel {
  constructor() { super(1, 0, copParts()); this.lights = [[-0.27, 0xff1a2c], [0.27, 0x1f6bff]].map(([x, c]) => { const g = new Geo(); g.box(0.46, 0.12, 0.22, x, 1.53, -0.2, c); const m = new T3.Mesh(g.build(), carMat({ gloss: 0.3, emit: 1, id: 0.58 })); this.body.add(m); return m; }); }
}
export const trafficGeo = civilGeo;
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
