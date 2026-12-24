// 两个新玩法的规则：警匪对决、定时炸弹
import { clamp, mod, noise2, wrapA } from './util.js';
import { getTrack, wrapN } from './track.js';
import { TOP, newKart, placeKart, boost } from './kart.js';
import { liveInit } from './live.js';
export const DU = { T: 75, HP: 5, SWAP: 3.4, NEXT: 8.4 };
const _o = {}, FUSE = 16;

// ————— 警匪对决 —————
export function duelInit(R) {
  const hs = R.actors.filter(a => a.kind === 'human'), ai = R.actors.filter(a => a.kind === 'ai'), ord = hs.map(a => a.i); if (ord.length === 1 && ai.length) ord.push(ai[0].i); else if (R.seed % 2) ord.reverse();
  const T = R.T, bags = R.cash = []; for (let c = 0; c < 14; c++) { let i = Math.round(T.N * (0.03 + c / 14)) % T.N; while (T.soon[i] || T.gap[i] || T.ramp[i] > 0) i = (i + 3) % T.N; const o = T.at(i, (c % 3 - 1) * 0.72 * T.hw[i], {}); bags.push({ s: i, d: (c % 3 - 1) * 0.72 * T.hw[i], x: o.x, y: o.y, z: o.z }); }
  R.du = { ord, r: 0, res: [], end: 0, over: false }; duelReset(R);
}
function duelReset(R) {
  const D = R.du, T = R.T = getTrack(R.trk).fork(); D.rob = D.ord[D.r]; D.end = 0; D.hp = DU.HP; D.loot = 0; D.swapped = false; R.cashT = new Float32Array(R.cash.length); R.rst = R.t; liveInit(R); R.traps.clear(); R.shots.clear(); R.bombs.clear(); R.boxT.fill(0); R.boltT.fill(0);
  let j = 0; for (const a of R.actors) { const k = a.k; Object.assign(k, newKart(a.car)); a.role = a.i === D.rob ? 'rob' : 'cop'; a.fin = 0; a.gone = false; a.start = 0; a.net = null; a.chg = 3; a.cool = 0; a.far = 0; a.hide = 0; a.auto = false; if (a.role === 'rob') { placeKart(k, T, 14, 0); k.prog = 14; } else { placeKart(k, T, T.N - 6 - j * 3.2, (j % 2 ? -1 : 1) * 3.4); k.prog = -(6 + j * 3.2); j++; } }
  R.fx.push({ t: 'round', i: -1, v: D.r });
}
export function duelStep(R, dt) {
  const D = R.du, t = R.t, T = R.T, rob = R.actors[D.rob];
  if (D.end) { if (t > D.end + DU.SWAP && !D.swapped) { D.swapped = true; if (D.r + 1 < D.ord.length) { const at = D.end + DU.NEXT; D.r++; R.t0 = at; duelReset(R); } else if (!D.over) { D.over = R.over = true; for (const a of R.actors) a.fin = a.fin || t; R.fx.push({ t: 'duelover', i: -1 }); } } return; }
  for (let i = 0; i < R.cashT.length; i++) if (R.cashT[i] > 0) R.cashT[i] -= dt; if (R.ct < 0) return;
  if (R.isLocal(rob)) {
    const k = rob.k; D.loot += dt * 12; for (let i = 0; i < R.cash.length; i++) { const b = R.cash[i]; if (R.cashT[i] <= 0 && (b.x - k.x) ** 2 + (b.z - k.z) ** 2 < 7.5 && Math.abs(b.y - k.y) < 3) { R.send('cash', i); D.loot += 500; R.see('loot', rob, 500); } }
    if (D.hp <= 0) end(R, 'bust'); else if (R.ct >= DU.T) end(R, 'out');
  }
  for (const a of R.actors) if (a.role === 'cop' && R.isLocal(a)) {
    const k = a.k, gap = (rob.k.prog - k.prog) * T.step; a.chg += dt; if (a.chg > 6 && k.items.length < 2) { a.chg = 0; const l = ['strip', 'block', 'nitro', 'emp']; k.items.push(l[Math.floor(Math.random() * 4)]); R.see('got', a, k.items[k.items.length - 1]); }
    k.topMul = a.kind === 'human' && a.p === R.me ? (gap > 0 ? 1.03 + clamp(gap / 200, 0, 1) * 0.17 : gap < -14 ? 0.9 : 0.99) : k.topMul; a.far = Math.abs(gap) > 170 ? a.far + dt : 0;
    if (a.far > 1.6 && k.fall <= 0) { a.far = 0; const i = Math.floor(rob.k.s); placeKart(k, T, rob.k.s - 42 / T.step, clamp(rob.k.d * 0.5, -4, 4)); k.prog = rob.k.prog - 42 / T.step; k.y += 13; k.air = true; k.airT = 0; k.vy = 0; k.sp = Math.max(24, rob.k.sp); k.stun = 0; void i; R.see('airdrop', a); }
  }
}
function end(R, why) { const D = R.du; if (R.stk.has('rend' + D.r)) return; R.stick('rend' + D.r, ['rend', D.r, why, Math.round(D.loot), Math.round(R.t * 1000)]); }
export function duelEnd(R, r, why, loot, at) { const D = R.du; if (D.res[r]) return; D.res[r] = { i: D.ord[r], why, loot: why === 'bust' ? Math.round(loot / 2) : loot + 1000 }; if (r === D.r) { D.end = at / 1000; R.fx.push({ t: 'rend', i: D.ord[r], v: why, me: D.ord[r] === R.my.i }); } }
// 逃犯这边判定：谁撞了谁
export function duelHit(R, rob, cop, rv) {
  const D = R.du, k = rob.k, q = cop.k; if (D.end || R.ct < 0 || k.fall > 0) return;
  if (k.big > 0 || k.rocket > 0 || (k.bT > 0 && q.bT <= 0)) { if (!(cop.shT > R.t)) { cop.shT = R.t + 2; R.send('shove', cop.i); } return; }
  if (k.inv > 0 || (rv < 2.2 && q.bT <= 0)) return; if (k.shield > 0) { k.shield = 0; k.inv = 1.2; R.see('block', rob); return; }
  const hard = q.bT > 0 || rv > 13; D.hp--; D.loot *= 0.86; k.inv = 3.2; k.bT = 0; k.drift = 0; k.sp *= hard ? 0.5 : 0.7; if (hard) { k.stun = 0.5; k.stunK = 'spin'; } R.send('ram', cop.i, rob.i, D.hp);
}
export function duelCop(R, a, dt) {
  const D = R.du, p = R.actors[D.rob], k = a.k, T = R.T, gap = (p.k.prog - k.prog) * T.step, hw = T.hw[Math.floor(k.s) % T.N]; if (a.cool > 0) a.cool -= dt;
  k.topMul = clamp((p.k.sp + clamp(gap * 0.4, -9, 11) - (a.cool > 0 ? 9 : 0)) / TOP, 0.5, gap > 60 ? 1.18 : R.patrol(a) ? 1.02 : 1.07);
  let off = gap < 24 && gap > -6 && a.cool <= 0 ? p.k.d : clamp(p.k.d * 0.4 + Math.sin(R.t * 0.6 + a.i * 2.1) * 3.4, -hw + 2, hw - 2);
  const cut = R.cutLine(a, 6); if (cut != null) off = gap < 24 ? off : cut; else off = R.dodge(a, clamp(off, -hw + 1.2, hw - 1.2), hw);
  const I = R.drive(a, off, dt, cut != null); a.ramT = (a.ramT || 0) - dt; if (gap > 5 && gap < 26 && a.cool <= 0 && a.ramT <= 0 && Math.abs(T.curv(k.s, 2, 14)) < 0.012) { a.ramT = (R.patrol(a) ? 11 : 6.5) + 5 * noise2(R.t, a.ai.seed); boost(k, 0.8, 0.24); }
  if (k.items.length && gap > 0 && gap < 120) { a.ai.itemT -= dt; if (a.ai.itemT <= 0) { I.item = true; a.ai.itemT = 6 + 6 * noise2(R.t, a.ai.seed + 2); } }
  return I;
}
export function duelRob(R, a, dt) {
  const k = a.k, T = R.T, hw = T.hw[Math.floor(k.s) % T.N]; let near = 1e9, side = 0; for (const b of R.actors) if (b.role === 'cop' && b.hide <= 0) { const g = (k.prog - b.k.prog) * T.step; if (g > -4 && g < near) { near = g; side = b.k.d; } }
  k.topMul = a.ai.skill * (near > 60 ? 0.94 : near < 16 ? 1.02 : 0.99); let off = null; for (const b of R.cash) { const j = R.cash.indexOf(b), ds = wrapN(b.s - k.s, T.N) * T.step; if (ds > 4 && ds < 48 && R.cashT[j] <= 0) { off = b.d; break; } }
  const I = R.aiInput(a, dt, off); if (near < 12 && k.bT <= 0 && k.cans > 0) I.nitro = true; if (near < 7 && Math.abs(side - k.d) < 2) I.steer = clamp(I.steer + (k.d > side ? 0.4 : -0.4), -1, 1); return I;
}
export const duelBoard = R => R.du.ord.map((i, r) => ({ a: R.actors[i], r: R.du.res[r] })).sort((x, y) => (y.r ? y.r.loot : -1) - (x.r ? x.r.loot : -1));

// ————— 定时炸弹 —————
export function bombInit(R) { R.bm = { n: 0, who: -1, at: 5, held: 0 }; }
const setBomb = (R, who, at, by = -1) => { const ev = ['bset', R.bm.n + 1, who, Math.round(at * 1000), by]; R.stk.set('bomb', ev); R.send(...ev); };
export function bombStep(R, dt) {
  const B = R.bm, t = R.t; if (R.ct < 0) return; B.held += dt; const live = R.order.filter(a => !a.fin);
  if (B.who < 0) { if (t >= B.at && R.authority() === R.me && live.length > 1) { const l = live.slice(0, Math.max(1, Math.ceil(live.length / 2))); setBomb(R, l[Math.floor(Math.random() * l.length)].i, t + FUSE + Math.random() * 3); } return; }
  const h = R.actors[B.who]; if (!R.isLocal(h)) { if (t > B.at + 3 && R.authority() === R.me) setBomb(R, -1, t + 2); return; }
  if (h.fin) { setBomb(R, -1, t + 1.5); return; }
  if (t >= B.at) { const k = h.k; R.send('blow', h.i); k.shield = 0; k.inv = 0; R.hurt(h, 'bomb', h.i); setBomb(R, -1, t + 3.5); }
}
export function bombTouch(R, a, b, r2) { const B = R.bm; if (B.who !== a.i || B.held < 0.7 || r2 > 7.8 || b.fin || b.kind === 'cop' || b.k.inv > 0 || b.k.fall > 0) return; setBomb(R, b.i, Math.max(B.at, R.t + 1.8), a.i); }
export function bombLine(R, a, off, hw) { // 拿着的去撞人，没拿的躲
  const B = R.bm; if (B.who < 0) return off; const T = R.T, k = a.k; if (B.who === a.i) { let m = 70, q = null; for (const b of R.actors) if (b !== a && !b.fin && b.hide <= 0) { const g = (b.k.prog - k.prog) * T.step; if (g > -8 && g < m) { m = g; q = b; } } return q ? q.k.d : off; }
  const h = R.actors[B.who], g = (k.prog - h.k.prog) * T.step; return g > -4 && g < 24 ? clamp(k.d + (k.d >= h.k.d ? 3 : -3), -hw + 1.3, hw - 1.3) : off;
}
export { mod, wrapA };
