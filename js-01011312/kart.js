// 单车物理：转向、漂移蓄气、出弯小喷、氮气、腾空、撞墙
import { clamp, lerp, damp, wrapA, mod } from './util.js';
import { wrapN } from './track.js';

export const CARS = [
  { id: 'gt', name: '白夜 GT', driver: '前置后驱跑车', desc: '均衡好开，漂移角度最好控制', top: 1.0, acc: 1.0, turn: 1.04, charge: 1.0, mass: 1.0, bars: [3, 3, 4, 3] },
  { id: 'suv', name: '雪原 4×4', driver: '硬派越野车', desc: '又重又稳，撞谁谁飞', top: 1.025, acc: 0.86, turn: 0.95, charge: 0.92, mass: 1.7, bars: [4, 2, 2, 5] },
  { id: 'hatch', name: '疾风 RS', driver: '拉力小钢炮', desc: '轻、灵、攒气快，怕被撞', top: 0.98, acc: 1.16, turn: 1.1, charge: 1.18, mass: 0.75, bars: [2, 5, 5, 1] },
  { id: 'super', name: '赤焰 V12', driver: '中置超级跑车', desc: '极速最高，直线王，弯里要会漂', top: 1.045, acc: 0.94, turn: 0.96, charge: 1.02, mass: 1.15, bars: [5, 3, 2, 4] },
  { id: 'kei', name: '豆丁 660', driver: '方盒小车', desc: '车身窄，能钻缝；被打中后恢复最快', price: 6000, top: 0.975, acc: 1.1, turn: 1.13, charge: 1.1, mass: 0.6, bars: [2, 4, 5, 1], rad: 0.86, rec: 0.6 },
  { id: 'drift', name: '夜樱 2000', driver: '后驱老跑车', desc: '漂移攒氮气快三成', price: 12000, top: 1.0, acc: 1.02, turn: 1.08, charge: 1.3, mass: 0.95, bars: [3, 3, 5, 2] },
  { id: 'rally', name: '北极狐 WR', driver: '四驱拉力车', desc: '冰雪不打滑，冲出路面也不怎么减速', price: 15000, top: 1.0, acc: 1.12, turn: 1.05, charge: 1.02, mass: 1.1, bars: [3, 4, 4, 3], noIce: true, offr: 0.86 },
  { id: 'muscle', name: '黑熊 V8', driver: '肌肉车', desc: '氮气喷得更久，弯里爱甩尾', price: 18000, top: 1.035, acc: 1.04, turn: 0.96, charge: 0.98, mass: 1.35, bars: [5, 4, 2, 4], bo: 1.35, tail: 0.1 },
  { id: 'ev', name: '闪电 E', driver: '电动轿跑', desc: '起步最猛，氮气会自己慢慢回', price: 25000, top: 1.01, acc: 1.36, turn: 1.0, charge: 0.95, mass: 1.25, bars: [3, 5, 3, 4], reg: 0.022 },
  { id: 'plow', name: '开路者', driver: '铲雪车', desc: '顶开前车，路上的货车一撞就飞', price: 30000, top: 1.01, acc: 0.88, turn: 0.95, charge: 1.0, mass: 2.6, bars: [3, 2, 2, 5], crush: true, cam: 0.95 },
  { id: 'fire', name: '红巨人', driver: '消防车', desc: '每局三发水炮，把前车冲打滑', price: 30000, top: 1.015, acc: 0.92, turn: 0.96, charge: 1.0, mass: 2.1, bars: [3, 2, 2, 5], water: 3, cam: 0.95 },
  { id: 'hyper', name: '天隼 R', driver: '赛道级超跑', desc: '全场极速最高，但很怕撞', price: 50000, top: 1.07, acc: 1.08, turn: 1.03, charge: 1.05, mass: 0.7, bars: [5, 4, 4, 1], rec: 1.3 },
];
export const COLORS = [
  { name: '竞速红', a: 0xc4121c, b: 0x1a1b20 }, { name: '珠光白', a: 0xe9ebe8, b: 0x2b2d34 }, { name: '深海蓝', a: 0x1546ab, b: 0xb9c0ca },
  { name: '钛银', a: 0x8d959f, b: 0x1a1b20 }, { name: '曜石黑', a: 0x17181d, b: 0x8d959f }, { name: '日落橙', a: 0xe8650e, b: 0x1a1b20 },
];

// —— 手感参数 —— 数组的三格是驾驶辅助：关 / 标准 / 强
export const H = {
  steer: 1.45, expo: 0.35, damp: 17,           // 抓地转向：每秒最多转多少；轻推转得少、推到底才转得多
  in: 8,                                       // 进漂移时弧线变急的快慢
  mini: [0, 0.12, 0.16, 0.2], spray: 0.2,      // 小喷加速：太猛的话下一个弯反而进不去
  base: 0.018, inw: 0.042, maxW: 2.9,          // 漂移走的弧：不打方向时的弯度、往里打到底再加多少
  follow: [0, 0.55, 0.85],                     // 漂移时弧线跟着赛道弯度走多少
  A: 66, scrub: 20,                            // 弯越急速度降得越多，不用踩刹车
  slip: 0.3, slipI: 0.24, relH: 11, relM: 1.5, // 车身甩出的角度；松手后车头先回正，车不再往里钻
  align: [0, 1.1, 2.2], ff: [0, 0.25, 0.6],    // 手指松开时车头自己顺着路
  gT: [0, 0.4, 0.55], gW: [0, 1.5, 2.6],       // 快蹭到墙时轻轻带一把
  airS: 0.85, air: [0, 0.6, 0.9], fallG: 2,    // 空中转向；过了断口就快点落地
  wallK: 0.65, wallCut: 0.6, half: 1.0,        // 蹭墙掉多少速度、撞多狠才打断漂移、半个车宽
};
// 前面一小段路的弯度（左弯为正）
function bendAt(k, T, a, b) { const N = T.N, F = k.f >= 0 ? T.F[k.f] : null, u = F ? T.fu(F, k.s) : 0; let s = 0, c = 0; for (let m = a; m <= b; m += 2) { const j = Math.round(m / T.step); s += F ? F.k[clamp(Math.round(u) + j, 0, F.n)] : T.k[mod(Math.floor(k.s) + j, N)]; c++; } return s / c; }
// 这个拉杆位置每秒转多少（右为正）；dr 是漂移方向，0 是抓地
export function turnRate(k, C, st, dr) {
  const v = Math.abs(k.sp), as = k.as || 0, g = C.turn * (k.ice && !C.noIce ? 0.86 : 1), gr = st * (1 - H.expo + H.expo * Math.abs(st)) * H.steer * g * clamp(v / 11, 0, 1);
  if (!dr) return gr;
  const kd = clamp(-(k.tk || 0) * dr, 0, 0.066), base = lerp(H.base, Math.max(H.base * 0.6, kd), H.follow[as]), s = st * dr;
  const w = dr * Math.min(H.maxW, (base + (s > 0 ? s * H.inw : s * base * 0.92)) * g * v); return k.drift ? lerp(gr, w, 1 - Math.exp(-H.in * k.driftT)) : w;
}
// 反过来：想每秒转这么多，拉杆该推到哪
export function steerFor(k, C, want, dr) { let a = -1, b = 1; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (turnRate(k, C, m, dr) < want) a = m; else b = m; } return (a + b) / 2; }

export const starMul = s => 1 + (s - 1) * 0.2; // 配件每升一星，效果多两成
export const TOP = 44, GRAV = 26;
const _l = {};

export function newKart(car) {
  return {
    car, x: 0, y: 0, z: 0, vy: 0, h: 0, m: 0, sp: 0, st: 0, s: 0, d: 0, f: -1, lf: -1, prog: 0, gy: 0,
    air: false, airT: 0, drift: 0, driftT: 0, slip: 0, lvl: 0, relT: 0, win: 0, winL: 0,
    gauge: 0, cans: 0, bT: 0, bP: 0, bolts: 0, items: [], roll: 0,
    stun: 0, stunK: '', goo: 0, emp: 0, dust: 0, shield: 0, rocket: 0, mag: 0, magTo: -1, pull: 0, inv: 0, big: 0, tire: 0,
    draft: 0, trick: 0, tricked: false, fall: 0, wallT: 0, wrong: 0, topMul: 1, pitch: 0, roll3: 0, braking: false, off: false, ice: false, jumpY: 0, combo: 0, comboT: 0, prevDrift: false,
    nosT: 0, nosN: 0, revT: 0, rv: false, as: 0, tk: 0, om: 0, ta: 0, gl: 9, gr: 9, rage: 0, slow: 0, fldT: 0, emb: 0, zapT: 0, water: 0, watT: 0,
  };
}

export function placeKart(k, T, s, d, f = -1) {
  const o = {}; T.at(s, d, o, f);
  k.x = o.x; k.y = o.y; k.z = o.z; k.gy = o.y; k.h = k.m = o.a; k.s = mod(s, T.N); k.d = d; k.vy = 0; k.air = false; k.drift = 0; k.slip = 0; k.f = o.f;
}

const NOFX = {};
export function boost(k, t, p) { if (k.bT <= 0 || p >= k.bP) k.bP = p; k.bT = Math.max(k.bT, t); }

export function addGauge(k, v) {
  k.gauge += v;
  if (k.gauge >= 1) { if (k.cans < 2) { k.cans++; k.gauge -= 1; return true; } k.gauge = 1; }
  return false;
}

// out(type, data) 收集表现事件
export function stepKart(k, inp, T, dt, out) {
  const C = k.C || CARS[k.car], X = C.fx || NOFX;
  for (const t of ['nosT', 'slow', 'watT', 'stun', 'goo', 'emp', 'dust', 'shield', 'rocket', 'mag', 'pull', 'inv', 'win', 'wallT', 'relT', 'comboT', 'big', 'tire']) if (k[t] > 0) k[t] = Math.max(0, k[t] - dt);
  if (k.bT > 0) { k.bT -= dt; if (k.bT <= 0) { k.bT = 0; k.bP = 0; } }

  if (k.fall > 0) { // 掉崖：短暂下落后放回赛道
    k.fall -= dt; k.vy -= GRAV * dt; k.y += k.vy * dt; k.x += Math.sin(k.m) * k.sp * 0.4 * dt; k.z += Math.cos(k.m) * k.sp * 0.4 * dt;
    if (k.fall <= 0) { let s = Math.round(k.s); const G = q => T.gap[mod(q, T.N)]; if (G(s)) { while (G(s)) s++; s += 4; } else for (let q = 1; q < 24; q++) if (G(s + q)) { s -= 26 - q; break; } const back = mod(s, T.N); const p0 = k.s; s = back; k.prog += ((s - p0 + T.N * 1.5) % T.N) - T.N / 2; placeKart(k, T, s, 0); k.y += 3; k.sp = 16; k.inv = 2; k.fall = 0; k.bT = 0; out('respawn'); }
    return;
  }

  const ctrl = k.stun <= 0 && k.goo <= 0;
  if (k.rv && ctrl) { k.rv = false; if (X.revenge) { boost(k, 1.2 * starMul(X.revenge), 0.33); k.sp = Math.max(k.sp, 22); out('revenge'); } }
  if (C.reg && ctrl && addGauge(k, C.reg * dt)) out('can');
  if (X.rev) { const was = k.revT > 3; k.revT = k.sp > TOP * C.top * k.topMul * 0.93 && !k.drift ? k.revT + dt : 0; if (!was && k.revT > 3) out('rev'); }
  if (X.field) { if (k.shield > 0) k.fldT = 0; else if ((k.fldT += dt) > 25 / starMul(X.field)) { k.fldT = 0; k.shield = 25; out('field'); } }
  const as = k.as || 0, steer = ctrl ? clamp(inp.steer, -1, 1) : 0;
  k.st = damp(k.st, k.tire > 0 ? clamp(steer + Math.sin(k.tire * 9) * 0.4, -1, 1) : steer, H.damp, dt); k.tk = bendAt(k, T, 2, Math.max(4, k.sp * 0.22));

  // —— 漂移状态机 ——
  if (ctrl && inp.drift && !k.prevDrift && k.air && k.airT > 0.05 && !k.tricked && k.jumpY > 0.5) { k.tricked = true; k.trick = 1; out('trick'); }
  let dd = Math.abs(k.st) > 0.22 ? Math.sign(k.st) : 0; if (!dd && as && ctrl && inp.drift && !k.drift) { const b = bendAt(k, T, 4, 22); if (Math.abs(b) > 0.02) dd = -Math.sign(b); } // 没推方向就按漂移：顺着前面的弯
  if (ctrl && !k.air && inp.drift && !k.drift && dd && k.sp > 15 && !k.rocket) { k.drift = dd; k.driftT = 0; k.lvl = 0; k.slip = 0; out('drift'); }
  k.prevDrift = inp.drift;
  if (k.drift && (!inp.drift || !ctrl || k.sp < 11)) endDrift(k, ctrl && k.sp >= 11, out);

  // —— 小喷 / 氮气 ——
  if (ctrl && inp.nitro) {
    if (k.win > 0) { boost(k, (0.55 + 0.2 * k.winL) * (X.mini ? 1 + 0.3 * starMul(X.mini) : 1), H.spray); k.win = 0; k.combo = k.comboT > 0 ? k.combo + 1 : 1; k.comboT = 4; if (addGauge(k, 0.08 + 0.03 * Math.min(4, k.combo))) out('can'); out('spray', k.combo); }
    else if (k.cans > 0 && k.emp <= 0 && !k.air) { if (X.saver && ++k.nosN > (X.saver > 2 ? 2 : 3)) { k.nosN = 0; out('saver'); } else k.cans--; const t = 2.7 * (C.bo || 1) * (X.long ? 1 + 0.3 * starMul(X.long) : 1); boost(k, t, 0.36); k.nosT = t; out('nitro'); }
  }

  // —— 目标极速 ——
  let max = TOP * C.top * k.topMul * (1 + Math.min(10, k.bolts) * 0.006) * (1 + (k.revT > 3 ? 0.022 * starMul(X.rev) : 0) + k.rage);
  if (k.off && k.bT <= 0 && !k.rocket && k.big <= 0) max *= C.offr || 0.6;
  if (k.drift) max *= 0.975;
  if (k.emp > 0) max *= 0.62;
  if (k.tire > 0) max *= 0.7;
  if (k.slow > 0) max *= 0.8;
  if (k.big > 0) max *= 1.09;
  if (k.pull > 0) max *= 0.84;
  if (k.mag > 0) max *= 1.3;
  if (k.bT > 0 && k.emp <= 0) max *= 1 + k.bP;
  if (k.rocket > 0) max = TOP * 1.55;
  if (k.stun > 0) max = 4;
  if (k.goo > 0) max = 0;
  let sc = 13; if (k.drift && k.rocket <= 0) { const q = Math.sqrt(H.A * (k.bT > 0 ? 1.3 : 1) / Math.max(1e-3, Math.abs(turnRate(k, C, k.st, k.drift)) / Math.max(8, Math.abs(k.sp)))); if (q < max) { max = q; sc = H.scrub; } }
  k.braking = ctrl && inp.brake;
  if (k.braking) { k.sp -= (k.sp > 0 ? 44 : 9) * dt; k.sp = Math.max(k.sp, -11); }
  else if (k.goo > 0) k.sp = damp(k.sp, 0, 7, dt);
  else if (k.sp < max) { const boosted = k.bT > 0 || k.rocket > 0 || k.mag > 0; k.sp += (boosted ? 46 : 25 * C.acc * (1 - k.sp / (max * 1.06)) + 3) * dt * (inp.gas === 0 ? 0 : 1); if (k.sp > max) k.sp = max; }
  else k.sp -= Math.min((k.off ? 34 : sc) * dt, k.sp - max);

  // —— 转向 ——
  const ice = k.ice && !C.noIce, v = Math.abs(k.sp), dirSign = k.sp < 0 ? -1 : 1, m0 = k.m;
  if (k.air) { // 空中也能打方向，并且跟着路弯一点；不然落地就冲到墙上
    const w = (1 - Math.min(1, Math.abs(k.st) * 1.6)) ** 2, hold = as && ctrl ? clamp(wrapA(k.ta - k.m) * H.align[as] * 0.7, -0.6, 0.6) * w : 0, tn = (k.st * H.airS - k.tk * v * H.air[as] - hold) * dt;
    k.m -= tn; k.h -= tn; k.h += wrapA(k.m - k.h) * (1 - Math.exp(-4 * dt));
  }
  else if (k.drift) {
    k.driftT += dt;
    const inw = k.st * k.drift, rate = Math.abs(turnRate(k, C, k.st, k.drift)) + k.drift * guard(k, v, as, dt);
    const target = H.slip + H.slipI * clamp(rate / 1.6, 0, 1.2) + (ice ? 0.14 : 0) + (C.tail || 0);
    k.slip = damp(k.slip, target, 5.5, dt);
    k.m -= k.drift * rate * dt; k.h = k.m - k.drift * k.slip;
    if (addGauge(k, (0.10 + 0.36 * k.slip) * (k.sp / TOP) * C.charge * dt)) out('can');
    const L = k.driftT > 2.1 ? 3 : k.driftT > 1.25 ? 2 : k.driftT > 0.55 ? 1 : 0;
    if (L > k.lvl) { k.lvl = L; out('lvl', L); }
  } else {
    const w = (1 - Math.min(1, Math.abs(k.st) * 1.6)) ** 2, hold = as && v > 8 && dirSign > 0 && ctrl ? (clamp(wrapA(k.ta - k.m) * H.align[as], -0.9, 0.9) + k.tk * v * H.ff[as]) * w : 0;
    const turn = (turnRate(k, C, k.st, 0) * dirSign - hold + (dirSign > 0 ? guard(k, v, as, dt) : 0)) * dt, rel = k.relT > 0; // 右为正
    k.h -= turn; if (rel) k.m -= turn * 0.85; const df = wrapA(k.h - k.m), grip = rel ? H.relM : ice ? 2.6 : 10 * (T.def.grip || 1);
    k.m += df * (1 - Math.exp(-grip * dt)); if (rel) k.h -= df * (1 - Math.exp(-H.relH * dt));
    k.sp -= Math.abs(k.st) * v * 0.028 * dt * 2;
  }

  k.om = wrapA(k.m - m0) / dt;

  // —— 位移 ——
  k.x += Math.sin(k.m) * k.sp * dt; k.z += Math.cos(k.m) * k.sp * dt;
  const ps = k.s; T.locate(k.x, k.z, k.s, _l, k.f);
  let ds = _l.s - ps; if (ds > T.N / 2) ds -= T.N; else if (ds < -T.N / 2) ds += T.N;
  k.s = _l.s; k.d = _l.d; k.prog += ds; k.ice = !!_l.ice && !k.air;
  { const q = T.nw, n = k.f >= 0 ? T.F[k.f].nw : q, N1 = k.f >= 0 ? T.F[k.f].n : 0, i0 = k.f >= 0 ? Math.round(_l.u) : _l.i, at = j => k.f >= 0 ? n[clamp(i0 + j, 0, N1)] : n[mod(i0 + j, T.N)] & ~T.op[mod(i0 + j, T.N)], mo = k.f >= 0 && T.F[k.f].open ? 0 : at(0) | at(6) | at(12); k.ta = _l.a; k.gl = mo & 1 ? 99 : k.d - _l.lo - H.half; k.gr = mo & 2 ? 99 : _l.hi - H.half - k.d; } // 离两边还有多远；岔路口那边不拦
  k.off = !k.air && !_l.road && _l.gap !== 2; if (_l.f >= 0) k.lf = _l.f; k.f = _l.f;

  // —— 护栏 ——
  const oR = k.d - _l.hi + H.half, oL = _l.lo + H.half - k.d, sd = oR > oL ? 1 : -1, over = Math.max(oR, oL); // 右正；右向量 = (-cos, sin)
  if (over > 0 && !(_l.op & (sd > 0 ? 2 : 1))) {
    k.x += Math.cos(_l.a) * over * sd; k.z -= Math.sin(_l.a) * over * sd; k.d -= sd * over;
    const wa = _l.a - Math.atan2(sd > 0 ? _l.hiT : _l.loT, Math.max(0.12, 1 + _l.k * k.d)), rel = wrapA(k.m - wa), into = -Math.sin(rel) * sd * Math.sign(k.sp || 1); // 朝墙的分量
    if (into > 0) {
      const hit = into * v;
      if (hit > 5 && k.wallT <= 0) { out('wall', hit); k.wallT = 0.25; }
      if (k.drift && into > H.wallCut) endDrift(k, false, out);
      k.sp *= 1 - clamp(into * into * H.wallK + 0.2 * dt, 0, 0.6) * (X.wall ? 0.4 / starMul(X.wall) : 1);
      const fwd = Math.cos(rel) >= 0 ? wa : wa + Math.PI, away = fwd + sd * 0.05 * (Math.cos(rel) >= 0 ? 1 : -1);
      const turn = wrapA(away - k.m); k.m += turn; k.h += wrapA(away - k.h) * (k.drift ? 0.12 : 0.35);
    }
  }

  // —— 竖直方向 ——
  const g = _l.y, prevG = k.gy; k.gy = g;
  if (k.air) {
    k.vy -= GRAV * (g > -500 && k.airT > 0.15 ? H.fallG : 1) * dt; k.y += k.vy * dt; k.airT += dt; k.jumpY = Math.max(k.jumpY, k.y - Math.max(g, k.y - 9));
    if (g < -500 ? k.y < _l.y0 - 5 : k.y < g - 6) { k.fall = 0.8; out('fall', 0); endDrift(k, false, out); return; }
    if (k.y <= g) {
      if (g - k.y > 2.4 && k.airT > 0.2) { k.fall = 0.5; out('fall'); return; } // 撞崖壁
      k.y = g; const hard = -k.vy; k.air = false; k.vy = 0;
      if (k.airT > 0.3) out('land', hard);
      if (k.tricked) { boost(k, 0.9, 0.28); if (addGauge(k, 0.15)) out('can'); out('trickland'); }
      k.tricked = false; k.airT = 0; k.jumpY = 0;
    }
  } else {
    const slope = prevG > -500 && g > -500 ? (g - prevG) / dt : 0;
    if (g < k.y - 0.55 || (g < k.y - 0.02 && k.vy > 5 && slope < k.vy - 8)) { k.air = true; k.airT = 0; k.jumpY = 0; k.vy = Math.max(0, k.vy); k.y += k.vy * dt; if (k.drift) endDrift(k, true, out); if (k.vy > 4) out('jump'); }
    else { k.y = g; k.vy = clamp(slope, -14, 13); }
  }
  k.trick = Math.max(0, k.trick - dt * 1.7);
  const facing = Math.cos(wrapA(k.m - _l.a)) * Math.sign(k.sp || 1); k.wrong = facing < -0.3 && v > 6 ? k.wrong + dt : 0;
}

// 快蹭到墙时轻轻带一把：估计 gT 秒后会不会出界，会就补一点方向；右为正
function guard(k, v, as, dt) {
  if (!as || v < 10 || k.air) return 0; const t = H.gT[as], rel = wrapA(k.m - k.ta), vr = -Math.sin(rel) * v, ar = -Math.cos(rel) * (k.om - (k.tk || 0) * v) * v, x = vr * t + 0.5 * ar * t * t, c = 0.5 * v * t * t;
  let q = 0; if (x > k.gr) q = -(x - k.gr) / c; else if (-x > k.gl) q = (-x - k.gl) / c; q = clamp(q, -H.gW[as], H.gW[as]); k.gq = damp(k.gq || 0, q, 18, dt); return k.gq;
}

export function endDrift(k, good, out) {
  if (!k.drift) return; const X = k.C && k.C.fx || NOFX;
  k.drift = 0; k.relT = 0.3;
  if (good && k.lvl > 0) { boost(k, [0, 0.35, 0.6, 1.0][k.lvl] * (X.mini ? 1 + 0.3 * starMul(X.mini) : 1), H.mini[k.lvl]); k.win = 0.6; k.winL = k.lvl; out('mini', k.lvl); }
  else if (good && k.driftT > 0.3) { k.win = 0.5; k.winL = 0; out('window'); }
  k.lvl = 0; k.slip = 0;
}
