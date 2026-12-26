// 会变的赛道（规则侧）：按领先者的圈数推进阶段，落石、近道、裂缝、火舌、龙卷风、火山弹
import { clamp, lerp, mod, noise2 } from './util.js';
import { wrapN } from './track.js';
import { boost } from './kart.js';
const _o = {};

export function liveInit(R) {
  R.stage = 0; R.stT = [0, 0, 0]; R.mk = R.T.M.map(() => -1); R.lobs = new Map(); R.lobT = 0; R.blocks = new Map(); R.ob = [];
  R.T.M.forEach((m, mi) => { if (m.kind === 'rocks') m.list.forEach(q => R.ob.push({ ...q, mi, look: m.look, soft: !!m.soft, st: 0 })); });
}
export const jetPh = (t, ph) => mod(t + ph, 3.4); // <1.8 熄火；1.8–2.4 预警；其余喷火
export const jetOn = (t, ph) => jetPh(t, ph) > 2.4;
export function twisterAt(R, q, t, o) { const T = R.T, s = mod(q.f * T.N + q.v * 9 * t / T.step, T.N), hw = T.hw[Math.floor(s)]; T.at(s, Math.sin(t * 0.55 + q.f * 40) * hw * 0.72, o); o.s = s; return o; }

export function stepLive(R, dt) {
  const T = R.T, t = R.t, ct = R.ct, N = T.N; let s = 0; if (ct < 0) return;
  if (R.du) s = ct > 48 ? 2 : ct > 22 ? 1 : 0;
  else { let p = 0; for (const a of R.actors) if (a.kind !== 'cop' && a.hide <= 0) p = Math.max(p, a.k.prog); const L = R.laps; s = p >= (L >= 3 ? L - 1 : L * 2 / 3) * N ? 2 : p >= (L >= 3 ? Math.floor(L / 3) : L / 3) * N ? 1 : 0; }
  while (R.stage < s) { R.stage++; R.stT[R.stage] = t; R.fx.push({ t: 'stage', i: -1, v: R.stage }); }

  let order = 0; T.M.forEach((m, i) => {
    if (R.stage < m.stage) return; const was = R.mk[i], el = R.mk[i] = t - R.stT[m.stage] - 1.3 - (m.lag ?? (m.lag = T.M.slice(0, i).filter(q => q.stage === m.stage && q.say).length * 2.6)); order++;
    if (was < 0 && el >= 0 && m.say) R.fx.push({ t: 'say', i: -1, v: m.say });
    if (el < 0) return;
    if (m.kind === 'cut' && T.cutK[i] < 1 && el > (m.look === 'plow' ? 2.2 : 0.5)) { T.cutK[i] = 1; const c = mod(m.i0 + (m.n >> 1), N); T.at(c, m.side * (m.side > 0 ? T.br : T.bl)[c], _o); R.fx.push({ t: 'cut', i: -1, v: i, x: _o.x, y: _o.y, z: _o.z }); }
    if (m.P && was < 1.5) T.setRamp(m, clamp(el / 1.1, 0, 1));
    if (m.kind === 'gap' && !m.x0) { T.at(m.c, 0, _o); m.x0 = [_o.x, _o.y, _o.z]; }
    if (m.kind === 'gap' && was < 1.5 && el >= 1.5) { T.openGap(m); R.fx.push({ t: 'crack', i: -1, v: m.look, x: m.x0[0], y: m.x0[1], z: m.x0[2] }); }
  });

  // 障碍物
  for (let j = 0; j < R.ob.length; j++) {
    const o = R.ob[j], el = R.mk[o.mi]; if (el < 0) continue; o.el = el - o.dl; if (o.st === 2) continue; if (o.st === 0) { if (o.el < 0.8) continue; o.st = 1; R.fx.push({ t: 'thud', i: -1, v: o.look, x: o.x, y: o.y, z: o.z }); for (const a of R.actors) if (R.isLocal(a) && a.hide <= 0 && near(a.k, o, o.r + 0.8)) R.hurt(a, o.soft ? 'cop' : 'rock', a.i); }
    for (const a of R.actors) if (a.hide <= 0 && R.isLocal(a)) hitSolid(R, a, o, j);
  }
  for (const o of R.blocks.values()) { o.age += dt; if (o.age > 9) { R.blocks.delete(o.id); continue; } if (o.age < 1) continue; const a = R.du && R.actors[R.du.rob]; if (a && R.isLocal(a)) for (const q of o.list) hitSolid(R, a, q, -1); }

  for (const m of T.M) {
    const el = R.mk[T.M.indexOf(m)]; if (el < 1) continue;
    if (m.kind === 'jets') for (const q of m.list) { if (!jetOn(t, q.ph)) continue; for (const a of R.actors) { if (a.hide > 0 || a.kind === 'cop' || !R.isLocal(a)) continue; const k = a.k; if (Math.abs(wrapN(k.s - q.s, N)) * T.step < 1.7 && k.d * q.side > 0.4 && k.y - T.y[q.s] < 2.6) R.hurt(a, 'fire', a.i); } }
    if (m.kind === 'twister') for (const q of m.list) { twisterAt(R, q, t, _o); for (const a of R.actors) { const k = a.k; if (a.hide > 0 || !R.isLocal(a) || k.inv > 0 || k.fall > 0 || k.big > 0 || k.air || !near(k, _o, 4.2)) continue; k.vy = 13.5; k.air = true; k.airT = 0; k.y += 0.1; k.jumpY = 1; k.inv = 3; k.tw = 1.1; k.drift = 0; R.see('twist', a); } }
    if (m.kind === 'erupt' && R.authority() === R.me && !(R.du && R.du.end) && !R.over) {
      R.lobT -= dt; if (R.lobT <= 0) { R.lobT = R.stage > 1 ? 0.62 : 0.95; const l = R.actors.filter(a => a.kind !== 'cop' && !a.fin && a.hide <= 0), a = l[Math.floor(Math.random() * l.length)]; if (a) { const s = mod(a.k.s + (a.k.sp * 2 + 6 + Math.random() * 34) / T.step, N), i = Math.floor(s); if (!T.tunnel[i] && !T.gap[i]) R.send('lob', R.id(), Math.round(s * 10), Math.round((Math.random() * 1.7 - 0.85) * T.hw[i] * 10), Math.round((t + 2) * 1000)); } }
    }
  }
  for (const o of R.lobs.values()) { if (!o.done && t >= o.at) { o.done = 1; R.fx.push({ t: 'lava', i: -1, x: o.x, y: o.y, z: o.z }); for (const a of R.actors) if (a.hide <= 0 && a.kind !== 'cop' && R.isLocal(a) && near(a.k, o, 3.3)) R.hurt(a, 'lob', a.i); } if (t > o.at + 2.5) R.lobs.delete(o.id); }
}
const near = (k, o, r) => (k.x - o.x) ** 2 + (k.z - o.z) ** 2 < r * r && Math.abs(k.y - o.y) < 3;

function hitSolid(R, a, o, j) {
  const k = a.k, rr = o.r + (k.big > 0 ? 2.2 : 1.12), dx = k.x - o.x, dz = k.z - o.z, d2 = dx * dx + dz * dz; if (d2 > rr * rr || k.y - o.y > o.r * 1.5 || k.y < o.y - 3) return;
  if (o.soft) { R.send('ob', j); if (k.bT <= 0 && k.big <= 0 && !a.C.crush) k.sp *= 0.6; return; }
  if (j >= 0 && (k.big > 0 || k.rocket > 0 || a.C.crush || a.C.fx.anti && k.nosT > 0 || (k.bT > 0 && a.C.mass > 1.5))) { R.send('ob', j); k.sp *= 0.9; return; }
  const d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d, fx = Math.sin(k.m), fz = Math.cos(k.m), into = -(nx * fx + nz * fz); k.x += nx * (rr - d); k.z += nz * (rr - d);
  if (into > 0.05) { const sd = nx * -fz + nz * fx >= 0 ? 1 : -1; k.m -= sd * into * 0.55; k.h -= sd * into * 0.4; if (k.wallT <= 0) { R.see('wall', a, into * k.sp); k.wallT = 0.3; } k.sp *= 1 - 0.6 * into * into; if (k.drift) { k.drift = 0; k.lvl = 0; k.slip = 0; } }
}

// 电脑车看路：绕开落石、火舌、红圈、龙卷风；近道开了就走
export function dodge(R, a, off, hw) {
  const T = R.T, k = a.k, N = T.N, av = (s, d, w, far) => { const ds = wrapN(s - k.s, N) * T.step; if (ds > -1 && ds < far && Math.abs(d - off) < w) { const c = d + w, e = d - w; off = Math.abs(c) < hw - 1 && (Math.abs(c - k.d) < Math.abs(e - k.d) || Math.abs(e) > hw - 1) ? c : e; } };
  for (const o of R.ob) if (o.st < 2 && R.mk[o.mi] >= 0) av(o.s, o.d, o.r + 1.7, 42);
  for (const o of R.lobs.values()) if (!o.done) av(o.s, o.d, 4.4, 40);
  for (const o of R.blocks.values()) { const ds = wrapN(o.s - k.s, N) * T.step; if (ds > 0 && ds < 60) off = o.gd; }
  T.M.forEach((m, i) => { if (R.mk[i] < 0) return; if (m.kind === 'jets') for (const q of m.list) { const ds = wrapN(q.s - k.s, N) * T.step; if (ds > 0 && ds < 40 && off * q.side > -2.6) off = -q.side * Math.min(4.6, hw - 1.4); } if (m.kind === 'twister') for (const q of m.list) { twisterAt(R, q, R.t, _o); const l = Math.sin(R.t * 0.55 + q.f * 40) * hw * 0.72; av(_o.s, l, 5, 36); } });
  return off;
}
// 返回近道中线的横向位置；没有近道返回 null
export function cutLine(R, a, look) {
  const T = R.T, k = a.k, i = Math.floor(mod(k.s + look, T.N)), op = T.open(i); if (!op) return null; const c = T.cutOf[i] - 1; if (a.pickCut !== c || a.pickLap !== Math.floor(k.prog / T.N)) { a.pickCut = c; a.pickLap = Math.floor(k.prog / T.N); a.useCut = noise2(a.ai.seed, a.pickLap * 3.7 + R.seed % 13) > 0.3; }
  return a.useCut ? op * Math.max(T.cd[i], 3) : null;
}
export { boost, lerp };
