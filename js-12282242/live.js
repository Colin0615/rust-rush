// 路障（警匪对决里警察放的）：碰撞规则与电脑车的躲避
import { mod } from './util.js';
import { wrapN } from './track.js';

export function liveInit(R) { R.blocks = new Map(); }
export function stepLive(R, dt) {
  const T = R.T; if (T.posts.length) for (const a of R.actors) { if (a.hide > 0 || !R.isLocal(a) || a.k.fall > 0) continue; const k = a.k; for (const o of T.posts) { const dx = k.x - o.x, dz = k.z - o.z; if (dx * dx + dz * dz < 30) hitSolid(R, a, o); } }
  if (R.ct < 0) return;
  for (const o of R.blocks.values()) { o.age += dt; if (o.age > 9) { R.blocks.delete(o.id); continue; } if (o.age < 1) continue; const a = R.du && R.actors[R.du.rob]; if (a && R.isLocal(a)) for (const q of o.list) hitSolid(R, a, q); }
}
function hitSolid(R, a, o) {
  const k = a.k, rr = o.r + (k.big > 0 ? 2.2 : 1.12), dx = k.x - o.x, dz = k.z - o.z, d2 = dx * dx + dz * dz; if (d2 > rr * rr || k.y - o.y > o.r * 1.5 || k.y < o.y - 3) return;
  const d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d, fx = Math.sin(k.m), fz = Math.cos(k.m), into = -(nx * fx + nz * fz); k.x += nx * (rr - d); k.z += nz * (rr - d);
  if (into > 0.05) { const sd = nx * -fz + nz * fx >= 0 ? 1 : -1; k.m -= sd * into * 0.55; k.h -= sd * into * 0.4; if (k.wallT <= 0) { R.see('wall', a, into * k.sp); k.wallT = 0.3; } k.sp *= 1 - 0.6 * into * into; if (k.drift) { k.drift = 0; k.lvl = 0; k.slip = 0; } }
}
// 警察等按绝对位置开的车：绕开实心障碍和路障
export function dodge(R, a, off) {
  R.lane(a); const k = a.k, T = R.T; R.avoidPost(a, off, true);
  for (const o of R.blocks.values()) { const ds = wrapN(o.s - k.s, T.N) * T.step; if (ds > 0 && ds < 60) off = o.gd; } return off;
}
