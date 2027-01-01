// 比赛规则层：多车、道具、AI、警车、车流、联机状态编解码。无渲染依赖。
import { clamp, damp, lerp, mod, rng, wrapA, noise2, smooth } from './util.js';
import { getTrack, wrapN } from './track.js';
import { CARS, TOP, newKart, placeKart, stepKart, boost, addGauge, steerFor } from './kart.js';
import { liveInit, stepLive, dodge } from './live.js';
import { build, cleanLo } from './shop.js';
import { starMul } from './kart.js';
import { duelInit, duelStep, duelEnd, duelHit, duelCop, duelRob } from './modes.js';

export const MODES = [
  { id: 'item', name: '道具乱斗', desc: '锯片、胶弹、强磁钩，越落后道具越狠' },
  { id: 'speed', name: '极速竞速', desc: '没有道具，只比漂移、氮气和路线' },
  { id: 'duel', name: '警匪对决', desc: '逃犯抢钱，警察撞停他，再互换' },
  { id: 'chase', name: '亡命追缉', desc: '车流 + 警长追车，开氮气撞翻他们' },
];
export const ITEMS = {
  nitro: { name: '高压氮气', tip: '瞬间猛冲' }, saw: { name: '追踪锯片', tip: '追着前一名切' }, oil: { name: '漏油桶', tip: '丢在身后' },
  goo: { name: '胶水炸弹', tip: '抛到前方，粘住一片' }, magnet: { name: '强磁钩', tip: '把自己拽向前车' }, emp: { name: '电磁脉冲', tip: '前面的人全部降速' },
  shield: { name: '废铁护盾', tip: '挡下一次攻击' }, dust: { name: '沙尘罐', tip: '糊住前车视线' }, rocket: { name: '疯牛火箭', tip: '自动驾驶狂冲 4 秒' },
  giant: { name: '巨大化', tip: '6 秒内碾扁别人，什么都撞不动你' }, swap: { name: '乾坤大挪移', tip: '和前车瞬间换位置' }, fake: { name: '假道具箱', tip: '丢在身后，谁贪心谁上天' },
  strip: { name: '空投钉刺', tip: '落在逃犯前面，爆他的胎' }, block: { name: '路障', tip: '在逃犯前面封路，只留一个口' },
};
export const AI_NAMES = ['铁锈牙', '油门婆', '半只耳', '老扳手', '喷漆罐', '缺钉子'];
const FLAG = { L: 1, R: 2, boost: 4, shield: 8, goo: 16, stun: 32, emp: 64, rocket: 128, air: 256, brake: 512, hide: 1024, fall: 2048, trick: 4096, fin: 8192, flip: 16384, big: 32768, flat: 65536, tire: 131072, nos: 262144 };
const HURT = { saw: ['flip', 1.25, 0.12, 8], rocket: ['flip', 1.25, 0.12, 8], fake: ['flip', 1.25, 0.12, 9], lob: ['flip', 1.0, 0.25, 7], fire: ['spin', 0.8, 0.45, 0], rock: ['spin', 0.9, 0.3, 0], cop: ['spin', 0.55, 0.42, 0], flat: ['flat', 1.4, 0.2, 0], water: ['spin', 0.95, 0.42, 0], ember: ['spin', 0.6, 0.6, 0], anti: ['flip', 1.0, 0.2, 7] }, STOP = { steer: 0, drift: false, brake: false, nitro: false, item: false, gas: 0 };

const both0 = (R, b) => R.isLocal(b), A2 = (R, i) => R.actors[i] && R.actors[i].role;
const _o = {}, _p = {}, LEN = [-1.35, 0, 1.35];
let uid = 1;

export const PP = { pw: 1.5, wob: 0.3, sq: 0, ln: 0.8, m: 0.3, t0: 0.02, l0: 5, l1: 0.28, l2: 0.2, dn: 0.8, dw: 0.4, br: 2.6, kd: 4.5, kg: 3.6, ff: 0.5 };
export class Race {
  // grid: [{p: peer|null, nm, car, col}]，me: 自己的 peer；authority(): 当前负责 AI 的 peer
  constructor({ trk, mode, laps, seed, grid, me, authority, alive }) {
    const T = this.T = getTrack(trk);
    this.trk = trk; this.mode = mode; this.laps = laps; this.seed = seed; this.me = me;
    this.authority = authority || (() => me); this.alive = alive || (() => true);
    this.t = -99; this.fx = []; this.out = []; this.over = false; this.traps = new Map(); this.shots = new Map(); this.bombs = new Map();
    this.boxT = new Float32Array(T.boxes.length); this.boltT = new Float32Array(T.bolts.length);
    this.actors = grid.map((g, i) => {
      const k = newKart(g.car), row = Math.floor(i / 2);
      placeKart(k, T, T.N - 5 - i * 3.4, (i % 2 ? 1 : -1) * 3.6); k.prog = -(5 + i * 3.4);
      return this.actor(i, g.p ? 'human' : 'ai', g.p || null, g.nm, g.car, g.col, k, g.lo);
    });
    { // 电脑车跟着真人的配件水平长一半，免得改装后一路领跑没意思；车型差距也压缩一些
      const H = this.actors.filter(a => a.kind === 'human'), n = H.length || 1; let up = 0, ac = 0; for (const a of H) { up += a.C.top / CARS[a.car].top - 1; ac += a.C.acc / CARS[a.car].acc - 1; }
      for (const a of this.actors) if (a.kind === 'ai') { a.C.top = lerp(1, a.C.top, 0.6) * (1 + up / n * 0.5); a.C.acc *= 1 + ac / n * 0.5; }
    }
    this.racers = this.actors.length;
    if (mode === 'chase') for (let c = 0; c < 2; c++) { const k = newKart(1); placeKart(k, T, 0, 0); k.prog = -1e6; const a = this.actor(this.actors.length, 'cop', null, '警长' + (c ? '副手' : ''), 1, 0, k); a.hide = 10 + c * 16; this.actors.push(a); }
    this.my = this.actors.find(a => a.p === me && a.kind === 'human') || this.actors[0];
    const R = rng(seed);
    this.t0 = 0; this.stk = new Map(); this.rst = -1e9; liveInit(this); this.traffic = [];
    if (mode === 'chase' || mode === 'duel') for (let j = 0, n = mode === 'duel' ? 8 : 13; j < n; j++) this.traffic.push({ s0: 45 + (T.N - 60) * (j / n) + R() * 20, v: (12 + R() * 5) / T.step, d: (R() < 0.5 ? -1 : 1) * (0.28 + R() * 0.3), kind: Math.floor(R() * 3), col: Math.floor(R() * 6), knock: 0, x: 0, y: 0, z: 0, a: 0, last: {} });
    if (mode === 'duel') duelInit(this); this.rankNow();
  }
  actor(i, kind, p, nm, car, col, k, lo) {
    const L = cleanLo(lo), C = k.C = build(car, L); k.water = C.water || 0;
    return { lo: L, C, i, kind, p, nm, car, col, k, fin: 0, rank: i + 1, hide: 0, wreck: 0, cool: 0, ai: { line: noise2(i * 7.3, 1.7) * 1.2 - 0.6, itemT: 0, seed: i * 13.7 + 3, drift: false, skill: 0.955 + 0.045 * noise2(i * 3.1, 9.2) }, net: null, inp: { steer: 0, drift: false, brake: false, nitro: false, item: false }, disp: null };
  }
  isLocal(a) { if (a.kind === 'human') { if (a.p === this.me) return true; if (this.alive(a.p)) return false; } return this.authority() === this.me; }
  isAuto(a) { return a.kind !== 'human' || a.p !== this.me; }
  send(...ev) { this.out.push(ev); this.apply(ev, true); }
  get ct() { return this.t - this.t0; } // 本回合的时钟：负数是倒计时
  stick(key, ev) { this.stk.set(key, ev); this.send(...ev); } // 不能丢的事件：对端每次都能看到，直到补上
  sticky(l) { for (const e of l) { if (!Array.isArray(e) || !Array.isArray(e[1])) continue; const k = String(e[0]), v = e[1]; if (!this.stk.has(k)) { this.stk.set(k, v); this.apply(v, false); } } }
  patrol(a) { return a.kind === 'ai' && !this.du.ord.includes(a.i); }
  dodge(a, off) { return dodge(this, a, off); }
  // 电脑车这一圈打算走哪条岔路；警察跟着目标走
  choose(a) {
    const k = a.k, T = this.T; if (!T.F.length) return -1; if (k.f >= 0) return T.fu(T.F[k.f], k.s) > T.F[k.f].u1 - 9 ? -1 : k.f; const i = Math.floor(mod(k.s + 14, T.N)), j = T.fi[i] - 1; if (j < 0) return -1; const F = T.F[j], past = wrapN(k.s - F.s0, T.N); if (past > (k.d * F.side > 1 ? 12 : 5)) return -1; const key = j + '|' + Math.floor(k.prog / T.N + 0.1); if (a.fkKey !== key) { a.fkKey = key; const p = a.kind === 'cop' ? this.prey(a) : a.role === 'cop' ? this.actors[this.du.rob] : null; a.fkGo = p ? p.k.lf === j && Math.abs(wrapN(p.k.s - k.s, T.N)) < 160 : noise2(a.ai.seed * 1.7 + 3, Math.floor(k.prog / T.N) * 3.7 + j * 5.3 + this.seed % 17) < (F.def.ai ?? 0.5); } return a.fkGo ? j : -1;
  }
  // 走线：主路跟着预先算好的行车线，岔路贴着岔路中心；off 是在这基础上的偏移（abs 时是离路中心的绝对偏移）
  lane(a) { if (a.laneT === this.t) return; a.laneT = this.t; a.lane = this.choose(a); const T = this.T, F = T.on(a.k.s, a.lane); a.um = F ? (F.u1 - F.u0) * F.st / F.len : T.step; }
  // 前面第一个实心障碍；一次只躲一个，躲完再看下一个
  nextPost(a) { const T = this.T; let b = null, m = 60; for (const o of T.posts) { const ds = wrapN(o.s - a.k.s, T.N) * T.step; if (ds > -2 && ds < m && this.same(a, o.s, o.f)) { m = ds; b = o; } } return b; }
  // 离障碍近的时候直接瞄准它旁边的空当，而不是瞄准后面的弯
  avoidPost(a, off, abs) {
    const o = this.nextPost(a), T = this.T, k = a.k; a.aim = null; if (!o) return; const w = o.r + PP.pw, g = this.goal(a, o.s, off, abs), m = T.hwAt(o.s, a.lane) - 0.6; let t = g; if (Math.abs(o.d - g) < w) { const c = o.d + w, e = o.d - w, okC = c < m, okE = e > -m; t = okC && (!okE || Math.abs(c - k.d) < Math.abs(e - k.d)) ? c : e; }
    a.aim = { s: o.s, d: t };
  }
  same(a, s, f) { return (this.T.on(s, a.lane) ? a.lane : -1) === (f ?? -1); } // 这个位置的东西是不是在它要走的那条路上
  goal(a, s, off, abs) { const T = this.T, F = T.on(s, a.lane), w = T.hwAt(s, a.lane) - 1.25; return clamp(F ? (abs ? off : off * 0.3) : (abs ? 0 : T.ln[Math.floor(mod(s, T.N))] * PP.ln) + off, -w + PP.m, w - PP.m); }
  cv(a, m, n) { const T = this.T, f = a.lane; let s = 0, c = 0; for (let i = m; i <= n; i += 2) { const j = mod(Math.round(a.k.s) + i, T.N), F = T.on(j, f); s += F ? F.k[clamp(Math.round(T.fu(F, j)), 0, F.n)] : T.lk[j]; c++; } return s / c; }
  see(t, a, v) { this.fx.push({ t, i: a ? a.i : -1, v, me: a === this.my }); }

  // —— 主循环 ——
  step(dt, input) {
    this.t += dt; if (this.du) duelStep(this, dt); const t = this.ct, T = this.T, go = t >= 0; stepLive(this, dt);
    for (const l of [this.boxT, this.boltT]) for (let i = 0; i < l.length; i++) if (l[i] > 0) l[i] -= dt;
    if (this.traffic.length) this.stepTraffic(dt);
    for (const a of this.actors) {
      if (a.hide > 0) { if (go) this.stepHidden(a, dt); continue; }
      if (!this.isLocal(a)) { this.stepRemote(a, dt); continue; }
      a.net = null; const k = a.k;
      let inp;
      if (a === this.my && !a.fin && !a.auto) inp = input;
      else inp = a.kind === 'cop' ? this.copInput(a, dt) : this.du ? (a.role === 'cop' ? duelCop(this, a, dt) : duelRob(this, a, dt)) : this.aiInput(a, dt);
      if (this.du && this.du.end) inp = { ...STOP, brake: k.sp > 1.5 };
      if (k.rocket > 0 && a === this.my) inp = this.aiInput(a, dt);
      if (!go) {
        if (a === this.my && input.nitro) { if (t > -0.16) a.start = 2; else if (!a.start) { a.start = -1; this.see('early', a); } }
        if (a.kind === 'ai') a.start = noise2(a.ai.seed, this.seed % 97) > 0.55 ? 1 : 0;
        continue;
      }
      if (!a.gone) { a.gone = true; if (a.start > 0) this.startBoost(a); }
      if (a === this.my && t < 0.3 && inp.nitro && !a.start) { a.start = 2; this.startBoost(a); }
      if (k.goo > 0 && (inp.nitro || inp.item || (inp.drift && !a.pd))) { k.goo = Math.max(0, k.goo - 0.16); this.see('mash', a); }
      a.pd = inp.drift;
      if (!this.du && (a.kind === 'ai' || (a.kind === 'human' && a !== this.my))) k.topMul = this.rubber(a);
      if (a !== this.my || a.auto || a.fin) k.as = 1; stepKart(k, inp, T, dt, (ty, v) => this.see(ty, a, v));
      if (inp.item && a.kind !== 'cop') this.useItem(a);
      this.perks(a, dt);
      if (k.roll > 0) { k.roll -= dt; if (k.roll <= 0) { k.roll = 0; k.items.push(this.pick(a)); this.see('got', a, k.items[k.items.length - 1]); } }
      if (a.kind !== 'cop') this.pickups(a, dt);
      this.collide(a, dt);
      this.drafting(a, dt);
      if (!this.du && !a.fin && a.kind !== 'cop' && k.prog >= this.laps * T.N) this.send('fin', a.i, Math.round(t * 1000));
    }
    this.stepThings(dt);
    this.rankNow();
  }
  // —— 车和配件的特效：都在车主自己的手机上触发 ——
  perks(a, dt) {
    const k = a.k, X = a.C.fx, T = this.T, D = this.du; if (a.kind === 'cop' || k.fall > 0) return; if (D && D.end) { k.rage = 0; return; }
    if (X.rage) { let q = 0; if (D) q = a.role === 'rob' ? 1 - D.hp / 5 : clamp((this.actors[D.rob].k.prog - k.prog) * T.step / 120, 0, 1); else { const l = this.order[0]; if (l && l !== a) q = clamp((l.k.prog - k.prog) * T.step / 150, 0, 1); } k.rage = damp(k.rage, 0.05 * starMul(X.rage) * q, 1.5, dt); }
    if (X.lap) { const n = Math.floor(k.prog / T.N); if (a.lapN == null || D && a.lapR !== D.r) { a.lapN = Math.max(0, n); a.lapR = D && D.r; } else if (n > a.lapN) { a.lapN = n; if (!a.fin && (D || n < this.laps)) { boost(k, 2.7 * starMul(X.lap), 0.36); k.nosT = Math.max(k.nosT, 2.7); this.see('star', a); } } }
    if (X.storm && k.nosT > 0 && k.stun <= 0) { k.zapT -= dt; if (k.zapT <= 0) { k.zapT = 0.25; for (const b of this.actors) { if (b === a || b.hide > 0 || b.fin || b.wreck > 0 || b.kind === 'cop' || D && b.role === a.role || (b.zapAt || -9) > this.t - 4) continue; if ((b.k.x - k.x) ** 2 + (b.k.z - k.z) ** 2 < (6.5 * starMul(X.storm)) ** 2 && Math.abs(b.k.y - k.y) < 3) { b.zapAt = this.t; this.send('zap', a.i, b.i); break; } } } }
    if (X.trail && k.drift && k.lvl > 0 && !k.air) { k.emb -= dt; if (k.emb <= 0) { k.emb = 0.5; this.drop(a, 'ember'); } }
    if (k.water > 0 && a.kind === 'ai' && k.watT <= 0 && !k.items.length && !D) { const b = this.ahead(a), g = b ? (b.k.prog - k.prog) * T.step : 99; if (g > 4 && g < 20 && Math.abs(b.k.d - k.d) < 2 && noise2(this.t, a.ai.seed + 9) > 0.6) this.spray(a); }
  }
  spray(a) { const k = a.k; if (k.water <= 0 || k.watT > 0) return; k.water--; k.watT = 1.4; this.send('water', a.i); }
  startBoost(a) { boost(a.k, (a.start === 2 ? 1.25 : 0.7) * (a.C.fx.launch ? 1 + 0.6 * starMul(a.C.fx.launch) : 1), 0.32); a.k.sp = 12; this.see('start', a); }

  rubber(a) {
    let best = -1e9; for (const b of this.actors) if (b.kind === 'human' && !b.fin) best = Math.max(best, b.k.prog);
    if (best < -1e8) return a.ai.skill;
    const gap = (a.k.prog - best) * this.T.step; // 正：AI 领先
    return a.ai.skill * (gap > 0 ? lerp(1, this.mode === 'chase' ? 0.84 : 0.89, clamp(gap / 140, 0, 1)) : lerp(1, 1.075, clamp(-gap / 190, 0, 1)));
  }
  rankNow() {
    const l = this.actors.filter(a => a.kind !== 'cop').sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.k.prog - a.k.prog));
    l.forEach((a, i) => (a.rank = i + 1)); this.order = l;
  }

  // —— AI 驾驶 ——
  drive(a, off, dt, rel) {
    this.lane(a); const k = a.k, T = this.T, I = a.inp, u = a.um, tight = smooth(PP.t0, PP.t0 + 0.024, Math.abs(this.cv(a, -2, 6))), look = (PP.l0 + k.sp * PP.l1) / u * (1 - PP.l2 * tight);
    const am = a.aim, da = am ? wrapN(am.s - k.s, T.N) : 0; if (am) T.at(k.s + clamp(da, 5, look), am.d, _o, a.lane); else T.at(k.s + look, this.goal(a, k.s + look, off, !rel), _o, a.lane); a.aim = null;
    const diff = wrapA(Math.atan2(_o.x - k.x, _o.z - k.z) - k.m), c0 = this.cv(a, 0, Math.round(10 / u)), c1 = this.cv(a, Math.round(5 / u), Math.round(17 / u)), need = Math.abs(c1) * k.sp, now = Math.abs(c0) * k.sp;
    if (!a.ai.drift) { if (need > PP.dn && now > PP.dw && k.sp > 20 && !k.air && Math.sign(diff) === Math.sign(c1)) a.ai.drift = true; }
    else if (Math.max(need, now) < 0.62 || k.sp < 17 || Math.sign(diff) !== -Math.sign(k.drift || -c1) && Math.abs(diff) > 0.14) a.ai.drift = false;
    if (a.ai.drift) {
      const dir = k.drift || -Math.sign(c1), rate = Math.abs(c0) * k.sp + -diff * dir * PP.kd;
      I.steer = steerFor(k, a.C, rate * dir, dir); if (!k.drift && Math.abs(I.steer) < 0.4) I.steer = dir * 0.5; I.drift = true;
    } else { I.steer = steerFor(k, a.C, -diff * PP.kg - (a.lane >= 0 && k.f < 0 ? 0 : c0 * k.sp * PP.ff), 0); I.drift = false; }
    let hot = false; if (k.sp > 22) for (let m = 4; m <= 44; m += 5) { const q = Math.round(m / u), c2 = Math.abs(this.cv(a, q - 2, q + 2)); if (c2 > 0.03) { const v = PP.br * a.C.turn / c2; if (k.sp * k.sp > v * v + 58 * m) { hot = true; break; } } }
    I.brake = hot; I.nitro = false; I.item = false; I.gas = 1;
    return I;
  }
  aiInput(a, dt, want) {
    this.lane(a); const k = a.k, T = this.T, hw = T.hw[Math.floor(k.s) % T.N]; let off = clamp(a.ai.line * 0.5 + (noise2(this.t * 0.22, a.ai.seed) - 0.5) * 0.5, -0.5, 0.5) * hw * PP.wob * (1 - PP.sq * smooth(0.012, 0.045, Math.abs(this.cv(a, 0, 16))));
    if (want != null) off = want - T.ln[Math.floor(k.s) % T.N] * PP.ln;
    const av = (s, d, w, far, f) => { const ds = wrapN(s - k.s, T.N) * T.step; if (ds < -2 || ds > far || !this.same(a, s, f)) return; const g = this.goal(a, s, off); if (Math.abs(d - g) < w) { const L = T.hwAt(s, a.lane) - 1.2, c = d + w, e = d - w, okC = c < L, okE = e > -L; off += (okC && (!okE || Math.abs(c - k.d) < Math.abs(e - k.d)) ? c : e) - g; } };
    for (const o of this.traps.values()) { if (o.type === 'fake' && (o.by * 7 + a.i * 3) % 5 < 3) continue; av(o.s, o.d, 3.1, 28, o.f); }
    for (const o of this.traffic) av(o.s, o.dd, 3.6, 34);
    this.avoidPost(a, off);
    const I = this.drive(a, off, dt, true);
    if (k.win > 0 && noise2(this.t, a.ai.seed) > 0.62) I.nitro = true;
    else if (k.cans > 0 && k.bT <= 0 && Math.abs(this.cv(a, 2, 30)) < 0.010 && noise2(this.t * 1.5, a.ai.seed + 5) > 0.5) I.nitro = true;
    if (k.items.length && k.stun <= 0 && k.goo <= 0) { a.ai.itemT -= dt; if (a.ai.itemT <= 0 && this.wantUse(a)) { I.item = true; a.ai.itemT = 2.2 + 4 * noise2(this.t, a.ai.seed + 2); } }
    if (a.fin) { I.nitro = false; I.item = false; k.topMul = 0.62; }
    return I;
  }
  wantUse(a) {
    const it = a.k.items[0]; if (this.du && a.role === 'rob') { let g = 1e9; for (const b of this.actors) if (b.role === 'cop' && b.hide <= 0) { const q = (a.k.prog - b.k.prog) * this.T.step; if (q > -2 && q < g) g = q; } return it === 'nitro' ? g < 16 : g < 34; } if (this.du) return true;
    if (it === 'giant') { const b = this.ahead(a); return !b || (b.k.prog - a.k.prog) * this.T.step < 60; } if (it === 'swap') { const b = this.ahead(a); return !!b && (b.k.prog - a.k.prog) * this.T.step > 14; }
    if (it === 'nitro' || it === 'rocket') return Math.abs(this.T.curv(a.k.s, 2, 20)) < 0.014;
    if (it === 'oil' || it === 'fake') { const b = this.behind(a); return b && (a.k.prog - b.k.prog) * this.T.step < 40; }
    if (it === 'saw' || it === 'goo' || it === 'magnet' || it === 'emp' || it === 'dust') { const b = this.ahead(a); return b ? (b.k.prog - a.k.prog) * this.T.step < 160 : a.rank === 1; }
    return true;
  }
  ahead(a) { return this.order[a.rank - 2] || null; }
  behind(a) { return this.order[a.rank] || null; }

  // —— 警车 ——
  prey(a) { const hs = this.actors.filter(b => b.kind === 'human' && !b.fin).sort((x, y) => y.k.prog - x.k.prog); const j = a.i - this.racers; return hs[j] || this.order.find(b => !b.fin && (!hs[0] || b !== hs[0])) || this.order[0]; }
  stepHidden(a, dt) {
    if (!this.isLocal(a)) { if (a.net && !(a.net.f & FLAG.hide)) a.hide = 0; return; }
    a.hide -= dt; if (a.hide > 0) return;
    const p = this.prey(a); if (!p || p.fin || p.k.fall > 0) { a.hide = 2; return; }
    a.hide = 0; a.wreck = 0; const s = p.k.s - 34 / this.T.step; placeKart(a.k, this.T, s, 0); a.k.prog = p.k.prog - 17; a.k.sp = p.k.sp + 6; a.k.stun = 0; a.cool = 1; a.k.inv = 0; this.see('siren', a);
  }
  copInput(a, dt) {
    const k = a.k, T = this.T, p = this.prey(a);
    if (a.wreck > 0) { a.wreck -= dt; if (a.wreck <= 0) a.hide = 11; const I = a.inp; I.steer = 0; I.drift = false; I.brake = false; I.gas = 0; k.stun = 1; return I; }
    if (a.cool > 0) a.cool -= dt;
    if (!p || p.fin) { a.hide = 30; return a.inp; }
    const gap = (p.k.prog - k.prog) * T.step;
    if (gap > 230 || gap < -120) { a.hide = 5; return a.inp; }
    const want = p.k.sp + clamp(gap * 0.45, -9, 13) - (a.cool > 0 ? 9 : 0); k.topMul = clamp(want / TOP, 0.45, 1.42);
    const hw = T.hw[Math.floor(k.s) % T.N]; let off = Math.abs(gap) < 26 && a.cool <= 0 ? p.k.d : clamp(p.k.d * 0.3 + Math.sin(this.t * 0.7 + a.i * 2) * 3, -hw + 2, hw - 2);
    for (const o of this.traffic) { const ds = wrapN(o.s - k.s, T.N) * T.step; if (ds > 0 && ds < 26 && Math.abs(o.dd - off) < 3) off = o.dd + (o.dd > 0 ? -3.7 : 3.7); }
    const I = this.drive(a, this.dodge(a, off), dt);
    if (gap < -9 && gap > -40 && a.cool <= 0 && k.sp > 20) { a.cool = 6; this.drop(a, 'spike'); }
    return I;
  }

  // —— 车流（由种子和时间决定，不占带宽）——
  stepTraffic(dt) {
    const T = this.T, t = Math.max(0, this.t);
    for (const o of this.traffic) {
      o.s = mod(o.s0 + o.v * t, T.N); T.at(o.s, 0, _o); o.dd = o.d * T.hw[_o.i]; for (const p of T.posts) if (p.f < 0) { const g = Math.abs(wrapN(p.s - o.s, T.N)) * T.step; if (g < 16 && Math.abs(p.d - o.dd) < p.r + 2) o.dd = lerp(p.d + (o.dd > p.d ? 1 : -1) * (p.r + 2), o.dd, smooth(6, 16, g)); } T.at(o.s, o.dd, _o);
      let y = _o.y;
      for (const G of T.gaps) { const g = wrapN(o.s - G.c, T.N), h = G.h + 8; if (Math.abs(g) < h) y += (1 - (g / h) ** 2) * 6; }
      o.x = _o.x; o.y = y; o.z = _o.z; o.a = _o.a; if (o.knock > 0) o.knock -= dt;
    }
  }

  // —— 拾取：道具箱、螺母、加速带 ——
  pickups(a, dt) {
    const T = this.T, k = a.k; if (k.fall > 0) return;
    if (this.mode === 'item' || a.role === 'rob') for (let i = 0; i < T.boxes.length; i++) { const b = T.boxes[i]; if (this.boxT[i] <= 0 && Math.abs(b.x - k.x) < 2.3 && Math.abs(b.z - k.z) < 2.3 && Math.abs(b.y - k.y) < 3) { this.send('box', i); this.see('box', a, i); if (k.items.length + (k.roll > 0 ? 1 : 0) < 2 && k.roll <= 0) k.roll = a === this.my ? 0.85 : 0.6; } }
    for (let i = 0; i < T.bolts.length; i++) { const b = T.bolts[i]; if (this.boltT[i] <= 0 && Math.abs(b.x - k.x) < 1.9 && Math.abs(b.z - k.z) < 1.9 && Math.abs(b.y - k.y) < 2.5) { this.boltT[i] = 9; if (this.du) { if (a.role === 'rob') { this.du.loot += 100; this.see('loot', a, 100); } } else { if (k.bolts < 10) k.bolts++; k.sp += 0.8; } this.see('bolt', a, i); } }
    if (!k.air) for (const p of T.pads) { const dx = k.x - p.x, dz = k.z - p.z, f = dx * Math.sin(p.a) + dz * Math.cos(p.a), r = -dx * Math.cos(p.a) + dz * Math.sin(p.a); if (Math.abs(f) < 3.6 && Math.abs(r) < 2.4 && Math.abs(p.y - k.y) < 3) { if (k.bP < 0.34 || k.bT < 0.6) this.see('pad', a); boost(k, 0.95, 0.34); } }
  }
  pick(a) {
    if (this.du) { const l = ['nitro', 'oil', 'dust', 'shield', 'nitro', 'giant']; return l[Math.floor(Math.random() * l.length)]; }
    const n = this.racers, r = n > 1 ? (a.rank - 1) / (n - 1) : 0.5, W = {
      nitro: 1.6 + r, saw: r > 0 ? 2.2 : 0, oil: 2.4 - 2 * r, goo: r > 0 ? 2 : 0.6, magnet: r > 0 ? 0.6 + 1.8 * r : 0, emp: r > 0.45 ? 1.3 * r : 0, shield: 2.2 - 1.6 * r, dust: r > 0 ? 1.1 : 0, rocket: r > 0.7 && this.t > 20 ? 1.4 * r : 0,
      giant: r > 0.2 ? 0.5 + 0.9 * r : 0, swap: r > 0.3 ? 0.4 + 0.9 * r : 0, fake: 1.7 - 1.2 * r,
    };
    let s = 0; for (const x in W) s += W[x]; let q = Math.random() * s; for (const x in W) { q -= W[x]; if (q <= 0) return x; } return 'nitro';
  }

  // —— 使用道具 ——
  id() { return (this.me || 'x').slice(0, 5) + (uid++).toString(36); }
  useItem(a) {
    const k = a.k; if (!k.items.length && k.water > 0 && k.stun <= 0 && k.goo <= 0 && k.fall <= 0 && !(this.du && this.du.end)) return this.spray(a); if (!k.items.length || this.du && this.du.end || k.stun > 0 || k.goo > 0 || k.fall > 0 || k.rocket > 0) return;
    const it = k.items.shift(), T = this.T, tg = this.ahead(a); this.see('use', a, it);
    if (it === 'nitro') { boost(k, 1.7, 0.42); }
    else if (it === 'shield') k.shield = 9;
    else if (it === 'rocket') { k.rocket = 4.2; k.stun = 0; k.emp = 0; }
    else if (it === 'oil' || it === 'fake') this.drop(a, it);
    else if (it === 'giant') { k.big = 6; k.emp = 0; this.see('giant', a); }
    else if (it === 'swap') { if (tg && !tg.fin && tg.hide <= 0) { const r = Math.round, q = tg.k; this.send('swap', a.i, tg.i, r(k.s * 10), T.pack(k.d, k.f), r(k.prog * 10), r(k.sp * 10), r(q.s * 10), T.pack(q.d, q.f), r(q.prog * 10), r(q.sp * 10)); } else boost(k, 1.2, 0.3); }
    else if (it === 'strip' || it === 'block') {
      const p = this.actors[this.du.rob].k; let s = Math.floor(p.s + (it === 'strip' ? 58 : 92) / T.step), n = 0; const bad = i => { for (let j = -3; j <= 3; j++) { const q = mod(i + j, T.N); if (T.gap[q] || T.ramp[q] > 0) return true; } return false; }; while (bad(s) && n++ < 60) s++; s = mod(s, T.N);
      if (it === 'strip') this.send('trap', this.id(), 'strip', s * 10, Math.round(clamp(p.d, -T.hw[s] + 3, T.hw[s] - 3) * 10), a.i); else this.send('block', this.id(), s * 10, Math.round((Math.random() * 1.2 - 0.6) * T.hw[s] * 10));
    }
    else if (it === 'saw') this.send('shot', this.id(), a.i, tg ? tg.i : -1, Math.round(k.s * 10), T.pack(k.d, k.f));
    else if (it === 'goo') {
      let s = k.s + 44 / T.step, d = k.d, f = k.f;
      if (tg) { const g = (tg.k.prog - k.prog) * T.step; if (g < 75) { s = tg.k.s + tg.k.sp * 0.75 / T.step; d = tg.k.d; f = tg.k.f; } } if (f >= 0 && !T.on(s, f)) f = -1;
      this.send('bomb', this.id(), a.i, Math.round(mod(s, T.N) * 10), T.pack(d, f), Math.round((this.t + 0.95) * 1000));
    } else if (it === 'magnet') { if (tg) this.send('mag', a.i, tg.i); else boost(k, 1, 0.3); }
    else if (it === 'emp') this.send('emp', a.i);
    else if (it === 'dust') this.send('dust', a.i);
  }
  drop(a, type) { const k = a.k, T = this.T, s = mod(k.s - 5.5 / T.step, T.N); this.send('trap', this.id(), type, Math.round(s * 10), T.pack(k.d, k.f), a.i); }

  // 事件在所有端上执行同一份逻辑；命中由“被打的人”所在的手机判定
  apply(ev, mine) {
    const T = this.T, A = this.actors, [ty, a, b, c, d, e] = ev;
    switch (ty) {
      case 'box': if (this.boxT[a] <= 0) this.boxT[a] = 4; break;
      case 'trap': { const [d0, f0] = T.unpack(d); T.at(c / 10, d0, _o, f0); this.traps.set(a, { id: a, type: b, s: c / 10, d: d0, f: f0, x: _o.x, y: _o.y, z: _o.z, by: e, age: 0 }); if (A[e]) this.see('drop', A[e], b); break; }
      case 'shot': this.shots.set(a, { id: a, by: b, to: c, s: d / 10, d: T.unpack(e)[0], f: T.unpack(e)[1], jx: 0, jz: 0, age: 0, x: 0, y: 0, z: 0, a: 0 }); if (!mine && A[b]) this.see('use', A[b], 'saw'); break;
      case 'bomb': { const [d0, f0] = T.unpack(d); T.at(c / 10, d0, _o, f0); const f = A[b] ? A[b].k : _o; this.bombs.set(a, { id: a, by: b, x: _o.x, y: _o.y, z: _o.z, fx: f.x, fy: f.y + 1, fz: f.z, at: e / 1000, t0: this.t, done: 0 }); break; }
      case 'gone': { const o = this.traps.get(a) || this.shots.get(a); if (o) this.fx.push({ t: 'pop', i: -1, v: o.type || 'saw', x: o.x, y: o.y, z: o.z }); this.traps.delete(a); this.shots.delete(a); break; }
      case 'mag': { const k = A[a] && A[a].k, q = A[b] && A[b].k; if (k && this.isLocal(A[a])) { k.mag = 2.3; k.magTo = b; } if (q && this.isLocal(A[b])) { q.pull = 2.3; if (A[b] === this.my) this.see('pulled', A[b], A[a].nm); } this.see('mag', A[a], b); break; }
      case 'swap': { // 两台车互换位置；各自的手机只挪自己的车
        const go = (q, s, dd, pr, sp) => { const k = q.k; this.fx.push({ t: 'poof', i: -1, x: k.x, y: k.y, z: k.z }); if (this.isLocal(q)) { const [d, f] = T.unpack(dd), w = T.hwAt(s / 10, f); placeKart(k, T, s / 10, clamp(d, -w, w), f); k.prog = pr / 10; k.sp = sp / 10; k.inv = Math.max(k.inv, 1); } else q.net = null; };
        const X = A[a], Y = A[b]; if (!X || !Y || X.k.fall > 0 && this.isLocal(X)) break; go(X, ...ev.slice(7, 11)); go(Y, ...ev.slice(3, 7)); this.see('swapped', X, Y.nm); if (Y === this.my) this.see('swapped', Y, X.nm); break;
      }
      case 'block': { const s = b / 10, i = Math.floor(s), hw = T.hw[i], gd = c / 10, l = []; for (let q = -hw + 1; q <= hw - 1; q += 2.5) if (Math.abs(q - gd) > 3.5) { const p = T.at(s, q, {}); l.push({ x: p.x, y: p.y, z: p.z, a: p.a, d: q, r: 1.3 }); } this.blocks.set(a, { id: a, s, gd, list: l, age: 0 }); this.fx.push({ t: 'blocked', i: -1 }); break; }
      case 'cash': if (this.cashT) this.cashT[a] = 13; break;
      case 'rend': if (this.du) duelEnd(this, a, b, c, d); break;
      case 'ram': if (A[b]) { if (A[b].k && !mine) this.du.hp = c; this.see('ram', A[b], c); if (A[a] === this.my) this.fx.push({ t: 'ramok', i: a, me: true, v: c }); for (const q of A) if (q.role === 'cop') q.cool = Math.max(q.cool, q.i === a ? 5.5 : 2.6); } break;
      case 'shove': { const q = A[a]; if (!q) break; if (this.isLocal(q)) { const k = q.k; k.stun = 0.9; k.stunK = 'spin'; k.sp *= 0.3; k.bT = 0; k.drift = 0; q.cool = 5; } this.see('hit', q, 'shove'); break; }
      case 'zap': { const v = A[b]; if (!v || !A[a]) break; this.see('zap', A[a], b); v.zapAt = this.t; if (this.isLocal(v)) { if (v.k.shield > 0) { v.k.shield = 0; this.see('block', v); } else if (v.k.inv <= 0 && v.k.rocket <= 0 && v.k.big <= 0 && !v.fin) { v.k.emp = Math.max(v.k.emp, 1.5); v.k.bT = 0; if (v.k.drift) v.k.lvl = 0; this.see('emp', v, A[a].nm); } } break; }
      case 'water': { // 水炮：正前方一条水柱，扫到谁谁打滑
        const q = A[a]; if (!q) break; const k = q.k, fx = Math.sin(k.h), fz = Math.cos(k.h); this.see('water', q);
        for (const v of A) { if (v === q || v.hide > 0 || !this.isLocal(v) || this.du && v.role === q.role) continue; const dx = v.k.x - k.x, dz = v.k.z - k.z, f = dx * fx + dz * fz, r = Math.abs(dx * fz - dz * fx); if (f > 1 && f < 30 && r < 2.4 + f * 0.04 && Math.abs(v.k.y - k.y) < 4) { if (v.kind === 'cop') { if (v.wreck <= 0) this.send('wreck', v.i, a); } else this.hurt(v, 'water', a); } } break;
      }
      case 'emp': case 'dust': { const by = A[a]; if (!by) break; this.see(ty + 'cast', by); for (const v of A) if (v !== by && v.kind !== 'cop' && (this.du ? v.role !== by.role && Math.abs(v.k.prog - by.k.prog) * T.step < 150 : v.k.prog > by.k.prog) && this.isLocal(v) && !v.fin) { if (v.k.shield > 0) { v.k.shield = 0; this.see('block', v); } else if (v.k.inv <= 0 && v.k.rocket <= 0 && v.k.big <= 0) { v.k[ty] = ty === 'emp' ? 2.6 : 4.2; if (ty === 'emp') { v.k.bT = 0; if (v.k.drift) v.k.lvl = 0; } this.see(ty, v, by.nm); } } break; }
      case 'hit': { if (!mine) this.see('hit', A[a], b); if (A[c] === this.my && A[a] !== this.my) this.fx.push({ t: 'score', i: this.my.i, me: true, v: [A[a].nm, b] }); break; }
      case 'wreck': { const q = A[a]; if (!q || q.wreck > 0) break; q.wreck = 1.6; q.k.vy = 9; q.k.air = true; this.see('wreck', q); if (A[b] === this.my) this.fx.push({ t: 'takedown', i: this.my.i, me: true }); break; }
      case 'tr': if (this.traffic[a]) this.traffic[a].knock = 1; break;
      case 'fin': { const q = A[a]; if (q && !q.fin) { q.fin = b / 1000; this.see('fin', q); } break; }
    }
  }
  hurt(a, type, by) {
    const k = a.k; if (k.inv > 0 || k.rocket > 0 || k.big > 0 || k.fall > 0 || a.fin || k.stun > 0 || k.goo > 0) return false;
    if (k.shield > 0) { k.shield = 0; k.inv = 0.6; this.see('block', a); return false; }
    if (a.C.fx.grip && (type === 'oil' || type === 'spike' || type === 'strip')) { k.inv = 0.5; this.see('grip', a); return false; }
    if (this.actors[by] && this.actors[by] !== a) k.rv = true;
    k.drift = 0; k.lvl = 0; k.bT = 0; k.nosT = 0; k.bolts = Math.max(0, k.bolts - 2); k.mag = 0;
    if (type === 'goo') { k.goo = 2.3; k.inv = 0; }
    else if (type === 'strip') { k.tire = 3; k.inv = 0.4; }
    else { let [sk, st, sm, up] = HURT[type] || ['spin', 0.95, 0.42, 0]; st *= a.C.rec || 1; k.stun = st; k.stunK = sk; k.sp *= sm; if (up) { k.vy = up; k.air = true; k.airT = 0; k.y += 0.1; } k.inv = st + 1.5; }
    this.see('hit', a, type); this.send('hit', a.i, type, by); return true;
  }

  // —— 碰撞：车与车、车流、警车 ——
  collide(a, dt) {
    const k = a.k; if (k.fall > 0) return;
    for (const b of this.actors) {
      if (b === a || b.hide > 0 || b.wreck > 0 || a.wreck > 0) continue; const q = b.k; let dx = k.x - q.x, dz = k.z - q.z, r2 = dx * dx + dz * dz;
      const G = k.big > 0 || q.big > 0; if (r2 > (G ? 60 : 32) || Math.abs(k.y - q.y) > 2.2) continue;
      { const as = Math.sin(k.h), ac = Math.cos(k.h), bs = Math.sin(q.h), bc = Math.cos(q.h), X = dx, Z = dz; r2 = 99; for (const i of LEN) for (const j of LEN) { const x = X + as * i - bs * j, z = Z + ac * i - bc * j, d = x * x + z * z; if (d < r2) { r2 = d; dx = x; dz = z; } } } // 车身当成长条：取两车上最近的一对圆
      const th = G ? 3.3 : 0.98 * ((a.C.rad || 1) + (b.C.rad || 1)); if (r2 > th * th) continue; if (q.big > 0 && k.big <= 0) { this.hurt(a, 'flat', b.i); continue; } if (k.big > 0 && q.big <= 0) { if (both0(this, b)) this.hurt(b, 'flat', a.i); continue; }
      const r = Math.sqrt(r2) || 0.01, ov = th - r, ma = a.C.mass * (k.bT > 0 ? 1.4 : 1), mb = b.C.mass, sh = mb / (ma + mb), both = this.isLocal(b);
      const rv = Math.hypot(Math.sin(k.m) * k.sp - Math.sin(q.m) * q.sp, Math.cos(k.m) * k.sp - Math.cos(q.m) * q.sp);
      if (this.du && a.role === 'rob' && b.role === 'cop') duelHit(this, a, b, rv);
      if (this.du && b.role === 'rob' && a.role === 'cop' && both) duelHit(this, b, a, rv);
      if (a.kind === 'cop' || b.kind === 'cop') {
        const cop = a.kind === 'cop' ? a : b, vic = cop === a ? b : a;
        if (vic.kind !== 'cop') {
          if ((vic.k.bT > 0 || vic.k.rocket > 0) && this.isLocal(vic)) { this.send('wreck', cop.i, vic.i); if (addGauge(vic.k, 0.5)) this.see('can', vic); continue; }
          if (this.isLocal(vic) && vic.k.bT <= 0 && (!this.isLocal(cop) || cop.cool <= 0)) this.hurt(vic, 'cop', cop.i);
          if (this.isLocal(cop) && cop.cool <= 0) cop.cool = 7;
        }
      }
      if (!this.du && b.C.fx.anti && q.nosT > 0 && !(k.nosT > 0 && a.C.fx.anti) && a.kind !== 'cop' && (q.x - k.x) * Math.sin(q.m) + (q.z - k.z) * Math.cos(q.m) < 0) { this.hurt(a, 'anti', b.i); continue; }
      if (k.rocket > 0 && both) this.hurt(b, 'rocket', a.i);
      if (q.rocket > 0) { this.hurt(a, 'rocket', b.i); continue; }
      const push = ov * (both ? sh : sh * 1.15); k.x += dx / r * push; k.z += dz / r * push;
      const along = -(dx * Math.sin(k.m) + dz * Math.cos(k.m)) / r; if (along > 0.55 && k.sp > q.sp) k.sp = Math.max(q.sp, k.sp - (k.sp - q.sp) * sh * 0.9);
      if (rv > 7 && !(a.bumpT > this.t)) { a.bumpT = this.t + 0.4; this.see('bump', a, rv);
        if ((b.C.fx.spike || b.C.crush) && k.inv <= 0 && k.shield <= 0 && !(this.du && a.role === b.role) && (q.x - k.x) * Math.sin(q.m) + (q.z - k.z) * Math.cos(q.m) < 0) { // 被狼牙杠或铲雪车从后面顶上
          if (b.C.fx.spike) { k.slow = 1.1 * starMul(b.C.fx.spike); this.see('spiked', a); }
          if (b.C.crush) { const sd = (k.x - q.x) * -Math.cos(q.m) + (k.z - q.z) * Math.sin(q.m) >= 0 ? 1 : -1; k.m -= sd * 0.3; k.h -= sd * 0.18; k.sp *= 0.86; if (k.drift) { k.drift = 0; k.lvl = 0; } this.see('plowed', a); } } }
    }
    for (let j = 0; j < this.traffic.length; j++) {
      const o = this.traffic[j], dx = k.x - o.x, dz = k.z - o.z; if (dx * dx + dz * dz > 200 || Math.abs(k.y - o.y) > 2.5) { o.last[a.i] = 0; continue; }
      const f = dx * Math.sin(o.a) + dz * Math.cos(o.a), r = -dx * Math.cos(o.a) + dz * Math.sin(o.a), was = o.last[a.i] || 0;
      if (Math.abs(f) < 3.7 && Math.abs(r) < 2.35 && o.knock <= 0 && a.kind !== 'cop') {
        if (k.bT > 0 && a.C.mass > 1.5 || a.C.crush && k.sp > 24 || a.C.fx.anti && k.nosT > 0 || k.rocket > 0 || k.big > 0 || a.role === 'cop' && a.kind === 'ai') { this.send('tr', j); this.see('bump', a, 30); } else if (this.hurt(a, 'traffic', a.i)) this.send('tr', j); else { k.sp = Math.min(k.sp, 20); this.send('tr', j); }
        o.last[a.i] = 0;
      } else if (was < 0 && f >= 0 && Math.abs(r) < 4.3 && k.sp > 30 && k.stun <= 0 && a.kind !== 'cop') { if (addGauge(k, 0.2)) this.see('can', a); if (a.role === 'rob') { this.du.loot += 50; this.see('loot', a, 50); } this.see('near', a); o.last[a.i] = f; }
      else o.last[a.i] = f || 1e-6;
    }
  }
  drafting(a, dt) {
    const k = a.k; let on = false;
    if (k.sp > 28 && !k.air) for (const b of this.actors) {
      if (b === a || b.hide > 0) continue; const q = b.k, dx = q.x - k.x, dz = q.z - k.z, f = dx * Math.sin(k.m) + dz * Math.cos(k.m), r = Math.abs(dx * Math.cos(k.m) - dz * Math.sin(k.m));
      if (f > 3 && f < 17 && r < 2.3 && Math.abs(q.y - k.y) < 3 && q.sp > 22) { on = true; break; }
    }
    k.draft = k.draft < 0 ? Math.min(0, k.draft + dt) : on ? k.draft + dt : Math.max(0, k.draft - dt * 2);
    if (k.draft > 1.15) { k.draft = -2.5; boost(k, 1.0, 0.2); this.see('draft', a); }
    if (k.mag > 0) { const q = this.actors[k.magTo]; if (!q || (q.k.prog - k.prog) * this.T.step < 5) k.mag = 0; }
  }

  // —— 场上物件 ——
  stepThings(dt) {
    const T = this.T;
    for (const o of this.traps.values()) {
      o.age += dt; if (o.age > (o.type === 'ember' ? 4 : 40)) { this.traps.delete(o.id); continue; } if (o.age < (o.type === 'strip' ? 1.1 : 0.35)) continue;
      for (const a of this.actors) { if (a.kind === 'cop' || a.hide > 0 || !this.isLocal(a) || o.type === 'ember' && (a.i === o.by || this.du && A2(this, o.by) === a.role) || (this.du && (o.type === 'strip' || A2(this, o.by) !== a.role) === (a.role === 'cop') && a.role === 'cop' && o.type === 'strip')) continue; const k = a.k; if ((k.x - o.x) ** 2 + (k.z - o.z) ** 2 < (o.type === 'strip' ? 8.5 : 5.3) && Math.abs(k.y - o.y) < 1.6 && !k.air) { this.hurt(a, o.type, o.by); if (o.type !== 'ember') this.send('gone', o.id); break; } }
    }
    for (const o of this.shots.values()) {
      o.age += dt; const q = this.actors[o.to];
      const rel = q ? wrapN(q.k.s - o.s, T.N) * T.step : 99, sp = q ? Math.max(64, q.k.sp + 17) : 66;
      o.s = mod(o.s + (sp / T.step) * dt, T.N); let f = o.f; if (q && rel < 60 && q.k.f !== f && (q.k.f < 0 || T.on(o.s, q.k.f))) f = q.k.f; if (f >= 0 && !T.on(o.s, f)) f = -1; if (f !== o.f) { T.at(o.s, o.d, _o, o.f); const x = _o.x, z = _o.z; T.at(o.s, 0, _o, f); o.jx += x - _o.x; o.jz += z - _o.z; o.f = f; o.d = 0; } o.jx *= 1 - Math.min(1, 7 * dt); o.jz *= 1 - Math.min(1, 7 * dt); if (q && rel < 34 && q.k.f === o.f) o.d = damp(o.d, q.k.d, 6, dt); else o.d = damp(o.d, 0, o.f >= 0 ? 7 : 1, dt); // 换到另一条路时把横向差值慢慢收掉
      T.at(o.s, o.d, _o, o.f); o.x = _o.x + o.jx; o.y = _o.y + 0.8; o.z = _o.z + o.jz; o.a = _o.a; o.dist = rel;
      if (q && Math.abs(rel) < 3.2 && q.k.f === o.f && Math.abs(q.k.d - o.d) < 2.6 && o.age > 0.15 && Math.abs(q.k.y - o.y) < 5) { if (this.isLocal(q)) { this.hurt(q, 'saw', o.by); this.send('gone', o.id); } else { o.near = (o.near || 0) + dt; if (o.near > 0.5) this.shots.delete(o.id); } }
      if (o.age > (q ? 9 : 3.5)) this.shots.delete(o.id);
    }
    for (const o of this.bombs.values()) {
      if (!o.done && this.t >= o.at) { o.done = 1; this.fx.push({ t: 'boom', i: -1, x: o.x, y: o.y, z: o.z }); for (const a of this.actors) if (a.kind !== 'cop' && a.hide <= 0 && this.isLocal(a) && (a.k.x - o.x) ** 2 + (a.k.z - o.z) ** 2 < 62 && Math.abs(a.k.y - o.y) < 4) this.hurt(a, 'goo', o.by); }
      if (o.done && this.t > o.at + 0.6) this.bombs.delete(o.id);
    }
  }

  // —— 联机：状态压成整数数组 ——
  encode(a) {
    const k = a.k; let f = 0; if (k.drift < 0) f |= FLAG.L; if (k.drift > 0) f |= FLAG.R; if (k.bT > 0) f |= FLAG.boost; if (k.shield > 0) f |= FLAG.shield; if (k.goo > 0) f |= FLAG.goo; if (k.stun > 0) f |= FLAG.stun; if (k.stun > 0 && k.stunK === 'flip') f |= FLAG.flip;
    if (k.emp > 0) f |= FLAG.emp; if (k.rocket > 0) f |= FLAG.rocket; if (k.air) f |= FLAG.air; if (k.braking) f |= FLAG.brake; if (a.hide > 0) f |= FLAG.hide; if (k.fall > 0) f |= FLAG.fall; if (k.trick > 0) f |= FLAG.trick; if (a.fin && !this.du) f |= FLAG.fin; if (k.big > 0) f |= FLAG.big; if (k.tire > 0) f |= FLAG.tire; if (k.nosT > 0) f |= FLAG.nos; if (k.stun > 0 && k.stunK === 'flat') f |= FLAG.flat;
    const r = Math.round; return [a.i, r(k.x * 20), r(k.y * 20), r(k.z * 20), r(wrapA(k.h) * 1000), r(wrapA(k.m) * 1000), r(k.sp * 10), f, r(k.prog * 10), k.lvl, r(k.vy * 10), a.fin && !this.du ? r(a.fin * 1000) : 0, ...(this.du && a.i === this.du.rob ? [r(this.du.loot), this.du.hp, this.du.r] : [])];
  }
  receive(arr, t) { // t：发送时刻（比赛时间，秒）
    if (!Array.isArray(arr) || arr.length < 11 || !arr.every(Number.isFinite)) return; const a = this.actors[arr[0]]; if (!a || this.isLocal(a) || t < this.rst + 0.02) return; if (this.du && arr.length > 14 && arr[0] === this.du.rob && arr[14] === this.du.r) { this.du.loot = arr[12]; this.du.hp = arr[13]; }
    if (a.net && t < a.net.t) return;
    a.net = { t, x: arr[1] / 20, y: arr[2] / 20, z: arr[3] / 20, h: arr[4] / 1000, m: arr[5] / 1000, sp: arr[6] / 10, f: arr[7], prog: arr[8] / 10, lvl: arr[9], vy: arr[10] / 10, fresh: true };
    if (arr[11] && !a.fin) { a.fin = arr[11] / 1000; this.see('fin', a); }
  }
  stepRemote(a, dt) {
    const n = a.net, k = a.k, T = this.T; if (!n) return;
    const f = n.f; if (f & FLAG.hide) { a.hide = 1e9; return; }
    const age = clamp(this.t - n.t, 0, 0.45);
    let px = n.x, pz = n.z, m = n.m;
    // 沿赛道曲率外推，弯道里不会甩到墙外
    const kk = a.nk || 0, turn = f & (FLAG.L | FLAG.R) || Math.abs(kk) > 0.012 ? kk * n.sp * age : 0;
    px += Math.sin(m + turn / 2) * n.sp * age; pz += Math.cos(m + turn / 2) * n.sp * age; m += turn;
    const far = (px - k.x) ** 2 + (pz - k.z) ** 2 > 500, r = far ? 1 : 1 - Math.exp(-13 * dt);
    k.x += Math.sin(m) * n.sp * dt * (far ? 0 : 1); k.z += Math.cos(m) * n.sp * dt * (far ? 0 : 1);
    k.x += (px - k.x) * r; k.z += (pz - k.z) * r; k.h += wrapA(n.h + turn - k.h) * r; k.m += wrapA(m - k.m) * r; k.sp = n.sp;
    if (far) k.s = T.nearest(k.x, k.z); T.locate(k.x, k.z, far && T.def.bridge ? mod(n.prog, T.N) : k.s, _p, far ? -1 : k.f); k.s = _p.s; k.d = _p.d; k.f = _p.f; if (_p.f >= 0) k.lf = _p.f; a.nk = _p.k;
    k.prog = damp(k.prog, n.prog + (n.sp * age) / T.step, 12, dt); if (Math.abs(k.prog - n.prog) > 30) k.prog = n.prog;
    k.air = !!(f & (FLAG.air | FLAG.fall)); if (k.air) k.y = damp(k.y, n.y + n.vy * age, 16, dt); else k.y = _p.y > -500 ? damp(k.y, _p.y, 25, dt) : n.y;
    const was = k.drift, wb = k.bT > 0; k.drift = f & FLAG.L ? -1 : f & FLAG.R ? 1 : 0; k.slip = k.drift ? 0.5 : 0; k.lvl = n.lvl; if (k.drift && !was) this.see('drift', a);
    k.bT = f & FLAG.boost ? 0.2 : 0; if (k.bT && !wb) this.see('rboost', a); k.shield = f & FLAG.shield ? 1 : 0; k.goo = f & FLAG.goo ? 1 : 0; k.stun = f & FLAG.stun ? Math.max(k.stun - dt, 0.05) || 0.9 : 0; k.stunK = f & FLAG.flip ? 'flip' : f & FLAG.flat ? 'flat' : 'spin'; k.big = f & FLAG.big ? 1 : 0; k.tire = f & FLAG.tire ? 1 : 0; k.nosT = f & FLAG.nos ? 0.2 : 0; k.inv = Math.max(0, k.inv - dt);
    k.emp = f & FLAG.emp ? 1 : 0; k.rocket = f & FLAG.rocket ? 1 : 0; k.braking = !!(f & FLAG.brake); k.trick = f & FLAG.trick ? Math.max(0.05, (k.trick || 1) - dt * 1.7) : 0; k.fall = 0; k.off = Math.abs(k.d) > _p.hw + 0.4;
  }
}
