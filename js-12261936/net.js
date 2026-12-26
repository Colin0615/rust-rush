// 联机层：只用 room 的 presence（谁都能发、掉包也会被下一帧的完整状态盖掉）。
// 事件放进一个 2.5 秒的滑动窗口随状态重复发送，对端按序号去重。
export class Net {
  constructor(room) {
    this.room = room; this.me = null; this.list = []; this.clk = new Map(); this.seq = 0; this.pong = new Map(); this.ev = []; this.evN = 0; this.seen = new Map(); this.rid = null; this.dead = null; this.onChange = () => {}; this.lastSend = 0; this.lastPing = 0; this.st = { v: 1, st: 0 };
    const bad = e => { this.dead = e && e.code || 'lost'; this.onChange(); };
    room.onPeers(ch => this.peers(ch.peers), bad); room.onConnection(() => this.onChange(), bad);
    this.set({ v: 1, st: 0 });
  }
  get ok() { return !this.dead && this.room.connected(); }
  set(p) { Object.assign(this.st, p); this.room.presence(p).catch(() => {}); }
  peers(ps) {
    const now = Date.now(); const L = [];
    for (const q of ps) {
      if (q.sameTab) { this.me = q.peer; continue; } if (q.kind !== 'viewer') continue; const p = q.presence || {}; if (p.v !== 1) continue; L.push({ id: q.peer, p, t: q.updatedAt || now });
      // 时钟同步：对方的 ping 记下来，自己的 pong 算出偏移
      if (Array.isArray(p.pg)) { const o = this.pong.get(q.peer); if (!o || o[0] !== p.pg[0]) this.pong.set(q.peer, [p.pg[0], +p.pg[1], now]); }
      if (Array.isArray(p.pn)) for (const x of p.pn) { if (!Array.isArray(x) || x[0] !== this.me) continue; let c = this.clk.get(q.peer); if (!c) this.clk.set(q.peer, c = { n: 0, s: [], off: 0, rtt: 0 }); if (x[1] === c.n) continue; c.n = x[1]; const rtt = Math.max(1, now - x[2] - (x[4] - x[3])), off = (x[3] - x[2] + x[4] - now) / 2; if (!isFinite(rtt + off)) continue; c.s.push([rtt, off]); if (c.s.length > 9) c.s.shift(); const b = c.s.reduce((a, e) => (e[0] < a[0] ? e : a)); c.off = b[1]; c.rtt = c.s.reduce((a, e) => a + e[0], 0) / c.s.length; }
      if (this.race && p.r === this.rid) this.feed(q.peer, p);
    }
    this.list = L; this.onChange();
  }
  // 大厅成员（含自己），按进入时间排序，第一个是房主
  lobby() { const l = this.list.filter(q => q.p.st >= 1).map(q => ({ id: q.id, p: q.p, me: false })); if (this.st.st >= 1 && this.me) l.push({ id: this.me, p: this.st, me: true }); return l.sort((a, b) => (a.p.j - b.p.j) || (a.id < b.id ? -1 : 1)).slice(0, 4); }
  get host() { const l = this.lobby(); return l[0] || null; }
  offset(id) { if (id === this.me) return 0; const c = this.clk.get(id); return c ? c.off : 0; }
  rtt(id) { const c = this.clk.get(id); return c && c.s.length ? Math.round(c.rtt) : null; }
  alive(id) { if (id === this.me) return true; const q = this.list.find(x => x.id === id); return !!q && q.p.r === this.rid && Date.now() - q.t < 4000; }
  begin(race, rid) { this.race = race; this.rid = rid; this.ev = []; this.evN = 0; this.seen.clear(); this.set({ r: rid, sv: null, k: null, a: null, ev: null, sx: null }); }
  end() { this.race = null; this.rid = null; this.set({ r: null, k: null, a: null, ev: null, sx: null, ld: null }); }
  feed(id, p) {
    const R = this.race; if (Array.isArray(p.ev)) { let last = this.seen.get(id) || 0; for (const e of p.ev) if (Array.isArray(e) && e[0] > last) { last = e[0]; try { R.apply(e.slice(1), false); } catch {} } this.seen.set(id, last); }
    if (Array.isArray(p.sx)) try { R.sticky(p.sx); } catch {}
    const own = R.actors.find(a => a.p === id); if (Array.isArray(p.k) && own && p.k[1] === own.i) R.receive(p.k.slice(1), p.k[0] / 1000);
    if (Array.isArray(p.a) && Array.isArray(p.a[1])) for (const a of p.a[1]) if (Array.isArray(a) && a[0] !== R.my.i && a[0] !== (own && own.i)) R.receive(a, p.a[0] / 1000);
  }
  tick() { // 每帧调用：20Hz 状态 + 2Hz 对时
    const now = Date.now(), p = {}; const R = this.race;
    if (this.list.length && now - this.lastPing > (R ? 1000 : 400)) { this.lastPing = now; p.pg = [++this.seq, now]; }
    if (R) { for (const e of R.out) this.ev.push([++this.evN, now, e]); R.out.length = 0; this.ev = this.ev.filter(e => now - e[1] < 2500).slice(-26); }
    if (now - this.lastSend < (R ? 50 : 200)) { if (p.pg) this.set(p); return; } this.lastSend = now;
    if (this.pong.size) p.pn = [...this.pong].slice(-4).map(([id, x]) => [id, x[0], x[1], x[2], now]);
    if (R && R.my) { const t = Math.round(R.t * 1000); p.k = [t, ...R.encode(R.my)]; const ai = R.actors.filter(a => a !== R.my && R.isLocal(a)).map(a => R.encode(a)); p.a = ai.length ? [t, ai] : null; p.ev = this.ev.length ? this.ev.map(e => [e[0], ...e[2]]) : null; if (R.stk.size) p.sx = [...R.stk]; }
    if (R || p.pg || p.pn) this.set(p);
  }
}
export async function openRoom() { try { if (window.__room) return window.__room(); if (!window.claude || !window.claude.use) return null; return await window.claude.use('room'); } catch { return null; } }
