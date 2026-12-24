// 免登录联机：WebRTC 数据通道，星形结构（房主转发）。对外接口与 Claude 的 room 一致，net.js 不用改。
const PRE = 'rustrush-v1-', rid = () => 'p' + Math.random().toString(36).slice(2, 10);
const MSG = { 'peer-unavailable': '没有这个房间，核对一下房号', network: '连不上配对服务器，检查网络', 'server-error': '配对服务器没响应，稍后再试', 'socket-error': '连不上配对服务器，检查网络', 'browser-incompatible': '这个浏览器不支持直连，用 Safari 打开', timeout: '连接超时。两台手机连同一个 Wi‑Fi 再试' };
export const rtcError = e => MSG[e && e.type] || '连接失败，再试一次';

export class RtcRoom {
  constructor(peer, code, host) {
    this.pj = peer; this.code = code; this.host = host; this.id = rid(); this.P = new Map(); this.conns = new Map(); this.up = null; this.heard = Date.now(); this.n = 0; this.mine = {}; this.L = []; this.C = []; this.closed = false; this.last = 0; this.was = null; this.retry = 0;
    this.P.set(this.id, this.mk(this.id, {}));
    peer.on('disconnected', () => { if (!this.closed) setTimeout(() => { if (!this.closed && !peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch {} }, 1200); });
    peer.on('error', () => {}); if (host) peer.on('connection', c => this.accept(c));
    this.timer = setInterval(() => this.tick(), 400); addEventListener('pagehide', this.bye = e => { if (!e.persisted) this.close(); });
  }
  // 房主：占一个 4 位房号；客人：连到房号
  static open(code) {
    const Peer = window.Peer, opt = { debug: 0, ...(window.__peerOpt || {}) }; if (!Peer) return Promise.reject({ type: 'network' });
    const once = (id, fn) => new Promise((ok, no) => { const p = id ? new Peer(id, opt) : new Peer(opt), t = setTimeout(() => { p.destroy(); no({ type: 'timeout' }); }, 14000); p.on('error', e => { clearTimeout(t); p.destroy(); no(e); }); p.on('open', () => fn(p, r => { clearTimeout(t); p.off('error'); ok(r); })); });
    if (code) return once(null, (p, ok) => { const c = p.connect(PRE + code, { reliable: false, serialization: 'json' }); c.on('open', () => { const r = new RtcRoom(p, code, false); r.link(c); ok(r); }); });
    const go = n => { const k = String(1000 + Math.floor(Math.random() * 9000)); return once(PRE + k, (p, ok) => ok(new RtcRoom(p, k, true))).catch(e => { if (e.type === 'unavailable-id' && n < 6) return go(n + 1); throw e; }); }; return go(0);
  }
  mk(id, presence) { return Object.freeze({ peer: id, by: null, isMe: id === this.id, sameTab: id === this.id, kind: 'viewer', guest: false, presence, updatedAt: Date.now() }); }
  accept(c) { c.on('open', () => { if (this.closed || this.conns.size >= 3) { try { c.send({ t: 'full' }); } catch {} setTimeout(() => c.close(), 300); return; } this.conns.set(c, null); for (const [id, q] of this.P) this.tx(c, { t: 's', id, n: q.n || 0, s: q.presence }); }); c.on('data', m => this.rx(m, c)); const off = () => { this.conns.delete(c); }; c.on('close', off); c.on('error', off); }
  link(c) { this.up = c; this.heard = Date.now(); c.on('data', m => this.rx(m, c)); const off = () => { if (this.up === c) this.up = null; }; c.on('close', off); c.on('error', off); this.push(); }
  tx(c, m) { try { const d = c.dataChannel; if (!c.open || (d && d.bufferedAmount > 24000)) return; c.send(m); } catch {} }
  rx(m, c) {
    if (!m || typeof m !== 'object' || this.closed) return; this.heard = Date.now();
    if (m.t === 's' && typeof m.id === 'string' && m.s && typeof m.s === 'object' && m.id !== this.id) {
      if (this.host) { if (!this.conns.has(c)) return; this.conns.set(c, m.id); } const o = this.ln || (this.ln = new Map()); if (m.n < (o.get(m.id) || 0)) return; o.set(m.id, m.n); // 迟到的旧包直接丢
      this.P.set(m.id, this.mk(m.id, m.s)); if (this.host) for (const k of this.conns.keys()) if (k !== c) this.tx(k, m); this.fire();
    } else if (m.t === 'bye' && typeof m.id === 'string') { this.P.delete(m.id); if (this.host) for (const k of this.conns.keys()) if (k !== c) this.tx(k, m); this.fire(); }
    else if (!this.host && (m.t === 'end' || m.t === 'full')) this.die(m.t);
  }
  push() { this.q = false; if (this.closed) return; this.last = Date.now(); const m = { t: 's', id: this.id, n: ++this.n, s: this.mine }; if (this.host) for (const c of this.conns.keys()) this.tx(c, m); else if (this.up) this.tx(this.up, m); }
  tick() {
    const now = Date.now(); if (now - this.last > 900) this.push(); let ch = false; for (const [id, q] of this.P) if (id !== this.id && now - q.updatedAt > 7000) { this.P.delete(id); ch = true; } if (ch) this.fire();
    if (!this.host && (!this.up || now - this.heard > 5000) && now - this.retry > 3000 && !this.pj.disconnected && !this.pj.destroyed) { this.retry = now; try { if (this.up) { const u = this.up; this.up = null; u.close(); } const c = this.pj.connect(PRE + this.code, { reliable: false, serialization: 'json' }); if (c) c.on('open', () => (this.closed ? c.close() : this.link(c))); } catch {} }
    const k = this.connected(); if (k !== this.was) { this.was = k; this.C.forEach(f => f[0](k)); }
  }
  fire() { if (this.fq) return; this.fq = true; queueMicrotask(() => { this.fq = false; if (this.closed) return; const peers = this.peers(); this.L.forEach(f => f[0]({ peers })); }); }
  die(code) { if (this.closed) return; this.L.concat(this.C).forEach(f => f[1] && f[1]({ code })); this.close(true); }
  close(q) { if (this.closed) return; if (!q) { if (this.host) for (const c of this.conns.keys()) this.tx(c, { t: 'end' }); else if (this.up) this.tx(this.up, { t: 'bye', id: this.id }); } this.closed = true; clearInterval(this.timer); removeEventListener('pagehide', this.bye); setTimeout(() => this.pj.destroy(), 250); }
  peers() { return [...this.P.values()]; }
  connected() { return !this.closed && (this.host || (!!this.up && Date.now() - this.heard < 3500)); }
  onPeers(f, e) { this.L.push([f, e]); this.fire(); return () => {}; }
  onConnection(f, e) { this.C.push([f, e]); queueMicrotask(() => f(this.connected())); return () => {}; }
  presence(p) { const n = { ...this.mine }; for (const k in p) if (p[k] === null) delete n[k]; else n[k] = p[k]; this.mine = n; this.P.set(this.id, this.mk(this.id, n)); if (!this.q) { this.q = true; queueMicrotask(() => this.push()); } this.fire(); return Promise.resolve(); }
}
