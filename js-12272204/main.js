// 主循环、相机、HUD、操作、大厅流程
import { clamp, lerp, damp, wrapA, mod, fmtTime, smooth } from './util.js';
import { TRACKS, getTrack } from './track.js';
import { CARS, COLORS, TOP, newKart, placeKart } from './kart.js';
import { Race, MODES, ITEMS, AI_NAMES } from './race.js';
import { DU, duelBoard } from './modes.js';
import { Post, textures, FONT, U } from './art.js';
import { World, applyPalette } from './world.js';
import { KartModel, CopModel } from './models.js';
import { Fx } from './fx.js';
import { Audio } from './audio.js';
import { Net, openRoom } from './net.js';
import { ICON } from './icons.js';
import { SKINS, ORNS, cleanLo, loOf } from './shop.js';
import { Shop, yen } from './shopui.js';

const RTC = !!window.RUST_RTC; // 独立网页版：不经过 Claude，手机之间直连

// 家长锁：仓库里只放密钥的 PBKDF2 摘要。没解锁的手机不能单人玩、不能开房，只能加入家长的房间
const LOCK = RTC && window.RUST_LOCK || null, normKey = k => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
async function checkKey(k) {
  k = normKey(k); if (!LOCK || k.length !== 12) return false;
  try { const e = new TextEncoder(), b = await crypto.subtle.importKey('raw', e.encode(k), 'PBKDF2', false, ['deriveBits']), d = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode(LOCK.salt), iterations: LOCK.it }, b, 256); return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('') === LOCK.hash; } catch { return false; }
}

const T3 = window.THREE, $ = id => document.getElementById(id), hex = h => '#' + h.toString(16).padStart(6, '0');
const store = { get(k, d) { try { const v = localStorage.getItem('rust.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('rust.' + k, JSON.stringify(v)); } catch {} } };
const S = Object.assign({ car: 0, col: 0, nick: '', trk: 0, mode: 'item', laps: 3, ai: 4, mus: true, sfx: true, steer: 'pad', rot: 'auto', q: 'auto', runs: 0, cops: 1 }, store.get('cfg', {}));
S.car = clamp(S.car | 0, 0, 3); S.nick = String(S.nick || ''); S.col = clamp(S.col | 0, 0, 5); S.trk = clamp(S.trk | 0, 0, TRACKS.length - 1); S.cops = clamp(S.cops | 0, 0, 3);
if (!S.seenB) { S.seenB = 1; S.trk = 4; } // 新地图首次打开时直接亮相
if (!MODES.some(m => m.id === S.mode)) S.mode = 'item';
// 电脑车：从全部车型里挑，偶尔穿皮肤、顶挂件
const aiLook = () => { const L = l => { const q = [...l.keys()].filter(i => l[i].r < 3); return 1 + q[Math.floor(Math.random() * q.length)]; }; return [0, 0, 0, 0, 0, Math.random() < 0.45 ? L(SKINS) : 0, Math.random() < 0.25 ? L(ORNS) : 0, '']; };
const aiCars = me => { const l = CARS.map((_, i) => i).filter(i => i !== me); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const calmFx = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
const save = () => store.set('cfg', S);
const audio = window.__audio = new Audio();

class Game {
  constructor() {
    this.scr = 'home'; this.seenI = {}; this.race = null; this.net = null; this.online = false; this.models = []; this.shake = 0; this.t = 0; this.last = performance.now(); this.paused = false; this.input = { steer: 0, drift: false, brake: false, nitro: false, item: false, gas: 1 }; this.keys = {}; this.camY = 0; this.yaw = 0; this.show = []; this.hv = {}; this.sh = new Shop(this, { store, audio, cfg: S, lock: LOCK });
    const r = this.r = new T3.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance', stencil: false }); r.outputColorSpace = T3.LinearSRGBColorSpace; r.autoClear = true; r.debug.checkShaderErrors = !!window.__debug;
    this.scene = new T3.Scene(); this.cam = new T3.PerspectiveCamera(64, 2, 0.3, 1500); this.post = new Post(r); this.fx = new Fx(); this.scene.add(this.fx.root); this.pr = Math.min(window.devicePixelRatio || 1, 2); this.ft = 16; this.ftN = 0; this.qLock = 0;
    this.layout(); addEventListener('resize', () => this.layout()); window.visualViewport && visualViewport.addEventListener('resize', () => this.layout());
  }
  // ——— 画面方向：手机竖着时，比赛画面自动转 90°，横过来握就是正的 ———
  layout() {
    const vw = innerWidth, vh = innerHeight, st = $('stage'), rot = this.scr === 'race' && S.rot === 'auto' && vh > vw * 1.15 && vw < 620; this.rot = rot;
    const W = this.W = rot ? vh : vw, H = this.H = rot ? vw : vh; st.style.width = W + 'px'; st.style.height = H + 'px'; st.style.transform = rot ? `translate(${vw}px,0) rotate(90deg)` : ''; st.classList.toggle('rot', rot); st.classList.toggle('tall', H > W);
    this.vw = vw; this.size(); if (this.scr === 'race' && !this.pt) this.knob(null);
  }
  size() { const q = S.q === 'low' ? 1 : S.q === 'high' ? Math.min(devicePixelRatio || 1, 2.5) : this.pr, w = Math.max(2, Math.round(this.W * q)), h = Math.max(2, Math.round(this.H * q)); this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.post.size(w, h); this.cam.aspect = this.W / this.H; this.cam.updateProjectionMatrix(); }
  local(e) { return this.rot ? { x: e.clientY, y: this.vw - e.clientX } : { x: e.clientX, y: e.clientY }; }

  async init() {
    try { await Promise.race([document.fonts.load(`40px ${FONT}`, '废铁狂飙二手轮胎只炸过一次胖姐机油喝了上头请勿饮用前方急弯遗嘱提备好诚聘拆车工先从你这台起无事故天刚擦掉重写的老板跑路价氮气买罐加站没有枪终点快到骗还两圈漂移近道轰砰哐嗖咔嚓啪叽换！'), new Promise(r => setTimeout(r, 2600))]); } catch {}
    audio.music('menu'); textures(); this.setWorld(S.trk); this.ui(); this.par = !LOCK; if (LOCK) await this.lockInit(); if (!this.sh.P.id) this.sh.who(false); $('bSolo').disabled = $('bNet').disabled = false; this.loop = this.loop.bind(this); this.last = performance.now(); requestAnimationFrame(this.loop);
    if (RTC) addEventListener('hashchange', () => { if (/^#(parent-.+|\d{4})$/.test(location.hash) && !this.net && !this.race) location.reload(); });
    if (RTC) { this.roomTried = true; const k = /^#(\d{4})$/.exec(location.hash); if (k) this.rtcUi(k[1]); } else openRoom().then(room => { this.roomTried = true; if (!room) return this.netUi(); this.net = new Net(room); this.net.onChange = () => (this.netDirty = true); this.netDirty = true; if (this.wantNet) { this.wantNet = false; this.goNet(); } });
  }
  setWorld(i) { if (this.world && this.worldI === i) { applyPalette(TRACKS[i].pal, TRACKS[i].night); this.world.mood.st = 9; return; } if (this.world) { this.scene.remove(this.world.root); this.world.dispose(); } this.world = new World(getTrack(i)); this.world.fx = this.fx; this.worldI = i; this.scene.add(this.world.root); this.world.setLamps(0); }
  clearModels() { for (const m of this.models) { this.scene.remove(m.root); m.root.traverse(o => { if (o.isMesh && o.material.dispose) o.material.dispose(); }); } this.models = []; $('tags').textContent = ''; this.tags = []; }

  // ——— 车库展示 ———
  showCars(list) {
    const key = JSON.stringify(list) + this.worldI; if (key === this.showKey && !this.race) return; this.showKey = key; this.clearModels(); const T = this.world.T; this.show = list.map((c, i) => { const m = new KartModel(c.car, c.col, null, null, cleanLo(c.lo)), k = newKart(c.car); placeKart(k, T, T.N - 7 - (i % 2) * 1.2, (i - (list.length - 1) / 2) * 3.9); this.scene.add(m.root); this.models.push(m); return { m, k }; }); this.pick = 1;
  }
  menuFrame(dt) {
    const T = this.world.T; for (const q of this.show) { q.k.st = Math.sin(this.t * 0.9) * 0.5; q.m.pose(q.k, T, dt, this.t, false); } this.pick = Math.max(0, (this.pick || 0) - dt * 2.4); if (this.show[0]) this.show[0].m.body.position.y += Math.sin(this.pick * Math.PI) * 0.7;
    const k = this.show[0].k, n = this.show.length, tall = this.H > this.W, a = k.h + (n > 1 ? Math.sin(this.t * 0.3) * 0.35 : 0.6 + Math.sin(this.t * 0.25) * 0.5), d = (tall ? 14.5 : 9.2) + (n - 1) * (tall ? 2.6 : 1.5); let cx = 0, cy = 0, cz = 0; for (const q of this.show) { cx += q.k.x / n; cy += q.k.y / n; cz += q.k.z / n; }
    const c = this.cam; c.fov = tall ? 50 : 42; c.position.set(cx + Math.sin(a) * d, cy + 2.7, cz + Math.cos(a) * d); c.lookAt(cx, cy + 1.05, cz); if (n === 1 && [9, 10].includes(this.show[0].m.car)) { const q = tall ? 1.36 : 1.3; c.position.set(cx + Math.sin(a) * d * q, cy + 3.5, cz + Math.cos(a) * d * q); c.lookAt(cx, cy + 1.3, cz); } c.setViewOffset(this.W, this.H, tall ? 0 : this.W * 0.23, tall ? this.H * (this.sh.tab ? 0.24 : 0.15) : 0, this.W, this.H); c.updateProjectionMatrix();
    const u = this.post.u; u.spd.value = u.hurt.value = u.dust.value = u.emp.value = u.dark.value = 0; this.fakeRace = this.fakeRace || { mode: 'x', boxT: new Float32Array(99), boltT: new Float32Array(99), traps: new Map(), shots: new Map(), bombs: new Map(), traffic: [], actors: [], t: 0 }; this.world.update(this.fakeRace, this.t, dt, c);
  }

  // ——— 开赛 ———
  async begin(cfg, online) {
    if (this.starting) return; this.starting = true; $('wipe').textContent = TRACKS[cfg.trk].name; $('wipe').classList.add('on'); await new Promise(r => setTimeout(r, 330));
    this.closeAll(); this.scr = 'race'; $('home').hidden = $('room').hidden = true; this.online = online; this.setWorld(cfg.trk); this.clearModels(); this.showKey = null;
    if (this.world.traf.length) { this.world.traf.forEach(m => this.world.root.remove(m)); this.world.traf = []; }
    const me = online ? this.net.me : 'me'; const R = this.race = new Race({ ...cfg, me, authority: online ? () => { for (const g of cfg.grid) if (g.p && this.net.alive(g.p)) return g.p; return me; } : null, alive: online ? id => this.net.alive(id) : null });
    this.cfg = cfg; this.world.addTraffic(R.traffic); this.buildCars(); this.duR = -1; this.imp = 0; this.impT = 0; this.flT = 0;
    R.t = online ? -99 : -4.6; this.startLocal = 0; this.lapN = 0; this.lapAt = 0; this.bestLap = null; this.ended = false; this.cntN = 9; this.fx.last.clear(); this.fx.p.forEach(p => (p.l = 0)); this.shake = 0; this.yaw = R.my.k.m; this.hv = {}; this.endT = 0; this.warnT = 0; this.paused = false; this.hurtT = 0; this.world.setLamps(0);
    $('hud').hidden = false; $('hOf').textContent = '/' + R.racers; $('cItem').hidden = R.mode !== 'item' && !R.du && !R.my.C.water; $('ePay').hidden = true; $('rank').hidden = $('lap').hidden = !!R.du; $('duel').hidden = !R.du; $('ban').hidden = true; $('hud').classList.toggle('du', !!R.du); $('net').hidden = !online; $('pops').textContent = ''; $('cnt').hidden = true; $('warn').hidden = true; this.steerMode(); this.drawMap(); this.layout();
    S.runs++; save(); if (S.runs <= 4) this.hint(['左手滑动转向，油门自动', '转向时按住「漂移」，攒满氮气', '松开漂移后立刻点「氮气」= 小喷', '看准「GO」点氮气，起步就能甩开人']); audio.music(R.du ? 'duel' : TRACKS[cfg.trk].id);
    if (online) { this.net.begin(R, cfg.id); this.net.set({ ld: cfg.id, st: 2 }); this.pop('等待对手…'); }
    this.last = performance.now(); setTimeout(() => $('wipe').classList.remove('on'), 60); this.starting = false;
  }
  buildCars() {
    const R = this.race; this.clearModels(); this.models = R.actors.map(a => { const pt = R.du && a.kind === 'ai' && a.role === 'cop' && R.patrol(a), m = a.kind === 'cop' || pt ? new CopModel() : new KartModel(a.car, a.col, null, a.role, a.lo); this.scene.add(m.root); return m; });
    this.tags = R.actors.filter(a => a !== R.my && (a.kind === 'human' || a.role === 'rob')).map(a => { const e = document.createElement('div'); e.className = 'tag' + (a.role === 'rob' ? ' rob' : ''); e.textContent = (a.role === 'rob' ? '逃犯 ' : a.role === 'cop' ? '警察 ' : '') + a.nm; $('tags').append(e); return { a, e }; });
  }
  newRound(R, me) {
    const n = this.duR = R.du.r, r = me.role === 'rob'; if (n > 0) { $('wipe').textContent = '互换身份'; $('wipe').classList.add('on'); setTimeout(() => $('wipe').classList.remove('on'), 900); this.buildCars(); this.ended = false; }
    this.cntN = 9; this.lapN = 0; this.yaw = me.k.m; this.camY = me.k.y; this.fx.last.clear(); this.hurtT = 0; setTimeout(() => this.race === R && this.banner(r ? '你是逃犯：抢钱，别被撞停' : '你是警察：撞停逃犯！', r ? 'rob' : 'cop', 3600), n ? 700 : 0);
  }
  banner(t, c = '', ms = 2600) { const e = $('ban'); e.className = c; e.textContent = t; e.hidden = false; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; clearTimeout(this.banT); this.banT = setTimeout(() => (e.hidden = true), ms); }
  impact(s = 0.1) { if (calmFx || this.t - this.impT < 1.6) return; this.impT = this.t; this.imp = s; }
  flash(c, a) { const f = this.post.u.flash.value; this.fc = this.fc || new T3.Color(); this.fc.set(c); f.set(this.fc.r, this.fc.g, this.fc.b, calmFx ? a * 0.4 : a); }
  hint(l) { $('hint').hidden = false; let i = 0; clearInterval(this.hintI); const f = () => { if (i >= l.length || !this.race) { $('hint').hidden = true; clearInterval(this.hintI); return; } $('hintT').textContent = l[i++]; }; f(); this.hintI = setInterval(f, 3400); }
  leave(to) {
    clearInterval(this.hintI); $('hint').hidden = true; this.race = null; $('hud').hidden = true; $('mEnd').hidden = $('mPause').hidden = true; audio.music('menu'); audio.engine(null, false, 999); { const u = this.post.u; u.imp.value = u.flash.value.w = 0; } this.clearModels(); if (this.world.traf.length) { this.world.traf.forEach(m => this.world.root.remove(m)); this.world.traf = []; }
    if (this.online && this.net) { const host = this.isHost(); this.net.end(); this.net.set({ ...this.sh.me(), st: to === 'home' ? 0 : 1, rdy: 0, ...(host || to === 'home' ? { race: null } : {}) }); } if (to === 'home') this.dropNet(); this.go(to);
  }
  solo() { if (!this.par) return; const P = this.sh.P, cars = aiCars(P.car), grid = [{ p: 'me', nm: P.nick || '你', car: P.car, col: P.col, lo: this.sh.lo() }], used = new Set([P.col]); const du = S.mode === 'duel'; for (let i = 0; i < (du ? 1 + S.cops : S.ai); i++) { let c = i; while (used.has(c % 6) && used.size < 6) c++; used.add(c % 6); grid.push({ p: null, nm: du && i ? '巡警' + '甲乙丙'[i - 1] : AI_NAMES[i], car: cars[i], col: c % 6, lo: aiLook() }); } const me = grid.shift(); grid.push(me); this.begin({ trk: S.trk, mode: S.mode, laps: S.laps, seed: (Math.random() * 1e9) | 0, grid }, false); }

  // ——— 联机流程 ———
  isHost() { const h = this.net && this.net.host; return !!h && h.me; }
  async lockInit() {
    const h = /^#parent-([A-Za-z0-9-]+)$/.exec(location.hash); if (h) history.replaceState(null, '', location.pathname + location.search); this.par = await checkKey(h ? h[1] : store.get('pkey', ''));
    if (h && this.par) store.set('pkey', normKey(h[1])); this.parUi(); if (h) this.toast(this.par ? '家长模式已开启，这台手机可以开房间' : '家长链接不对，核对一下', 3600);
  }
  parUi() { const p = this.par; $('bSolo').hidden = !p; $('nMake').hidden = !p; $('sPar').textContent = p ? '已解锁' : '未解锁'; $('bNet').textContent = p ? '双机联机' : '加入家长的房间'; }
  async parTry() { const k = $('pKey').value; $('pMsg').textContent = '核对中…'; if (await checkKey(k)) { store.set('pkey', normKey(k)); this.par = true; this.parUi(); $('mPar').hidden = true; this.toast('家长模式已开启'); } else $('pMsg').textContent = '家长码不对'; $('pKey').value = ''; }
  // 孩子的手机：家长断开就冻结，等 60 秒没回来就退出；家长主动退出则立刻结束。返回 true 表示已退出
  guard() {
    if (!LOCK || this.par || !this.online || !this.net) { this.frozen = false; return false; } const N = this.net, now = Date.now();
    const kick = t => { this.frozen = false; this.gone = 0; $('mGone').hidden = true; if (this.race) this.leave('home'); else { this.dropNet(); this.closeAll(); this.go('home'); } this.toast(t, 4500); return true; };
    if (N.dead) return this.starting ? false : kick(N.dead === 'full' ? '房间满了' : '家长退出了，今天先玩到这儿'); if (N.room.connected()) { if (this.frozen) { this.frozen = false; $('mGone').hidden = true; } this.gone = 0; return false; }
    this.gone = this.gone || now; const s = (now - this.gone) / 1000; if (s > 1.5 && !this.frozen) { this.frozen = true; this.clearInput(); $('mGone').hidden = false; } if (this.frozen) $('gT').textContent = Math.max(0, Math.ceil(60 - s)); return s > 60 && !this.starting ? kick('家长没回来，先休息吧') : false;
  }
  dropNet() { this.online = false; if (RTC && this.net) { const r = this.net.room; this.net = null; r.close(); history.replaceState(null, '', location.pathname + location.search); if (this.lock) { this.lock.release().catch(() => {}); this.lock = null; } } }
  rtcUi(code) { $('mNet').hidden = false; $('nMsg').textContent = code ? '扫码成功，点「加入」进房间' : this.par ? '一台开房间，另一台扫码或输房号' : '让家长开房间，再扫码或输房号'; $('code').value = code || ''; }
  async rtcOpen(code) {
    if (this.dialing || (!code && !this.par)) return; this.dialing = true; const b = [$('nMake'), $('nJoin')]; b.forEach(e => (e.disabled = true)); $('nMsg').textContent = code ? '正在连接…' : '正在开房间…';
    try { const m = await import('./rtc.js'); try { const r = await m.RtcRoom.open(code); if ($('mNet').hidden) { r.close(); return; } this.net = new Net(r); this.net.onChange = () => (this.netDirty = true); $('mNet').hidden = true; history.replaceState(null, '', location.pathname + location.search + '#' + r.code); if (r.host) this.drawQr(r.code); if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => (this.lock = l)).catch(() => {}); this.goNet(); } catch (e) { $('nMsg').textContent = m.rtcError(e); } } finally { this.dialing = false; b.forEach(e => (e.disabled = false)); }
  }
  drawQr(code) { const q = window.qrcode(0, 'M'); q.addData(location.origin + location.pathname + '#' + code); q.make(); const n = q.getModuleCount(), c = $('qrC'), z = 6, g = c.getContext('2d'); c.width = c.height = (n + 8) * z; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#17110f'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * z, (y + 4) * z, z, z); $('qrN').textContent = code; }
  goNet() { if (RTC && !this.net) return this.rtcUi(); if (!this.net) { if (this.roomTried) { this.toast('这个窗口连不上联机通道。请在两台手机上都登录 Claude 后，从 Claude 里打开这个页面', 5200); return; } this.wantNet = true; this.toast('正在接通联机通道…'); return; } this.online = true; this.net.set({ ...this.sh.me(), st: 1, bv: window.RUST_V || 0, j: RTC && this.net.room.host ? 1 : Date.now(), rdy: 0, race: null, cfg: { trk: S.trk, mode: S.mode, laps: S.laps, ai: S.ai, cops: S.cops } }); this.go('room'); }
  cfgNow() { if (!this.online || this.isHost()) return S; const h = this.net.host, c = h && h.p.cfg || {}; return { trk: clamp(c.trk | 0, 0, TRACKS.length - 1), mode: MODES.some(m => m.id === c.mode) ? c.mode : 'item', laps: clamp(c.laps | 0, 1, 7), ai: clamp(c.ai | 0, 0, 5), cops: clamp(c.cops | 0, 0, 3) }; }
  hostStart() {
    if (this.net.lobby().some(q => !q.me && (q.p.bv || 0) !== (window.RUST_V || 0))) return;
    if (LOCK && !(this.par && this.net.room.host)) return;
    const L = this.net.lobby(), cars = aiCars(-1), used = new Set(L.map(q => q.p.col | 0)), grid = [], du = S.mode === 'duel'; let n = Math.min(du ? S.cops : S.ai, 6 - L.length), c = 0; for (let i = 0; i < n; i++) { while (used.has(c) && used.size < 6) c = (c + 1) % 6; used.add(c); grid.push([0, du ? '巡警' + '甲乙丙'[i] : AI_NAMES[i], cars[i], c, aiLook()]); c = (c + 1) % 6; } L.sort(() => Math.random() - 0.5).forEach(q => grid.push([q.id, String(q.p.nm || '车手').slice(0, 8), clamp(q.p.car | 0, 0, CARS.length - 1), clamp(q.p.col | 0, 0, 5), cleanLo(q.p.lo)]));
    this.net.set({ race: { id: Math.random().toString(36).slice(2, 9), seed: (Math.random() * 1e9) | 0, trk: S.trk, mode: S.mode, laps: S.laps, grid, start: 0 } }); this.netDirty = true;
  }
  netFrame() {
    const N = this.net; if (!N) return; if (this.guard()) return; if (RTC && N.dead && this.scr === 'room') { this.toast(N.dead === 'full' ? '房间满了' : '房主关了房间', 3000); this.dropNet(); this.go('home'); return; } N.tick(); const h = N.host; if (!this.online || !h) { if (this.netDirty) { this.netDirty = false; this.netUi(); } return; }
    const rc = h.p.race;
    if (rc && rc.id && Array.isArray(rc.grid) && rc.grid.length <= 6 && this.scr === 'room' && !this.starting && rc.id !== this.lastRid && rc.grid.some(g => g[0] === N.me)) { this.lastRid = rc.id; this.hostId = h.id; this.begin({ id: rc.id, seed: rc.seed | 0, trk: clamp(rc.trk | 0, 0, TRACKS.length - 1), mode: MODES.some(m => m.id === rc.mode) ? rc.mode : 'item', laps: clamp(rc.laps | 0, 1, 7), grid: rc.grid.map(g => ({ p: g[0] ? String(g[0]) : null, nm: String(g[1]).slice(0, 8), car: clamp(g[2] | 0, 0, CARS.length - 1), col: clamp(g[3] | 0, 0, 5), lo: cleanLo(g[4]) })) }, true); this.loadT = Date.now(); return; }
    if (this.race) {
      const hp = N.list.find(q => q.id === this.hostId), r2 = this.hostId === N.me ? N.st.race : hp && hp.p.race; if (r2 && r2.id === this.cfg.id && r2.start > 0) { const s = r2.start - N.offset(this.hostId); this.startLocal = this.startLocal && this.race.t > -1 ? lerp(this.startLocal, s, 0.02) : s; }
      if (this.hostId === N.me && N.st.race && !N.st.race.start) { const all = this.cfg.grid.every(g => !g.p || g.p === N.me || N.list.some(q => q.id === g.p && q.p.ld === this.cfg.id)); if (all || Date.now() - this.loadT > 14000) N.set({ race: { ...N.st.race, start: Date.now() + 4700 } }); }
      if (!this.startLocal && Date.now() - this.loadT > 20000 && this.hostId !== N.me) { this.toast('没等到房主发车，已回大厅', 3500); this.leave('room'); return; }
    }
    if (this.netDirty) { this.netDirty = false; this.netUi(); }
  }
  netUi() {
    const N = this.net; if (this.scr === 'home') { const w = N && N.list.some(q => q.p.st >= 1); $('bNet').textContent = w ? '加入对局' : this.par === false ? '加入家长的房间' : '双机联机'; if (w && !this.told) { this.told = true; this.toast('另一台手机在车库等你', 3000); } if (!w) this.told = false; }
    if (this.scr === 'room') this.roomUi();
  }

  // ——— 界面 ———
  ui() {
    $('bSet').innerHTML = ICON.gear; $('bPrev').innerHTML = $('kL').innerHTML = ICON.left; $('bNext').innerHTML = $('kR').innerHTML = ICON.right; $('bPause').innerHTML = ICON.pause; $('can0').innerHTML = $('can1').innerHTML = ICON.nitro; this.sh.bind();
    const on = (id, f) => $(id).addEventListener('click', () => { audio.start(); audio.mute(S.sfx, S.mus); audio.play('ui'); f(); });
    const car = d => { const h = this.sh; h.vc = mod(h.vc + d, CARS.length); if (h.P.cars.includes(h.vc)) { h.P.car = h.vc; h.persist(); } this.garage(); }; on('bPrev', () => car(-1)); on('bNext', () => car(1)); on('bSolo', () => { this.online = false; this.go('room'); }); on('bNet', () => this.goNet());
    on('bBack', () => { if (this.online && this.net) { this.net.set({ st: 0, race: null, rdy: 0 }); this.dropNet(); } this.go('home'); });
    if (RTC) { on('nMake', () => this.rtcOpen()); on('nJoin', () => { const v = $('code').value.trim(); if (/^\d{4}$/.test(v)) this.rtcOpen(v); else $('nMsg').textContent = '房号是 4 位数字'; }); on('nCancel', () => ($('mNet').hidden = true)); if (LOCK) { on('sPar', () => { if (this.par) { store.set('pkey', ''); this.par = false; this.parUi(); if (this.net) this.dropNet(); $('mSet').hidden = true; if (this.race) this.leave('home'); else this.go('home'); this.toast('这台手机已上锁'); } else { $('pMsg').textContent = '输入 12 位家长码'; $('mPar').hidden = false; } }); on('pOk', () => this.parTry()); on('pNo', () => ($('mPar').hidden = true)); } } on('lCol', () => { const h = this.sh; h.P.col = (h.P.col + 1) % 6; h.persist(); this.roomUi(); }); on('bGo', () => { if (!this.online) return this.solo(); if (this.isHost()) this.hostStart(); else { this.net.set({ rdy: this.net.st.rdy ? 0 : 1 }); this.netDirty = true; } });
    on('bSet', () => this.setUi(true)); on('bSet2', () => this.setUi(true)); on('bSetOk', () => { $('mSet').hidden = true; this.layout(); this.steerMode(); }); on('bPause', () => this.pause(true)); on('bResume', () => this.pause(false)); on('bQuit', () => this.leave(this.online ? 'room' : 'home')); on('bLeave', () => { if (this.online) { this.leave('room'); this.sh.open('car'); } else this.leave('home'); });  on('bAgain', () => { if (this.online) this.leave('room'); else { $('mEnd').hidden = true; this.race = null; this.solo(); } });
    const cyc = (id, k, vals) => on(id, () => { S[k] = vals[(vals.indexOf(S[k]) + 1) % vals.length]; save(); audio.mute(S.sfx, S.mus); this.setUi(true); }); cyc('sMus', 'mus', [true, false]); cyc('sSfx', 'sfx', [true, false]); cyc('sSteer', 'steer', ['pad', 'keys']); cyc('sRot', 'rot', ['auto', 'off']); cyc('sQ', 'q', ['auto', 'high', 'low']);
    $('cSw').innerHTML = COLORS.map((c, i) => `<button data-c="${i}" aria-label="${c.name}" style="background:linear-gradient(115deg,${hex(c.a)} 62%,${hex(c.b)} 63%)"></button>`).join(''); $('cSw').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; audio.start(); audio.play('ui'); this.sh.P.col = +b.dataset.c; this.sh.persist(); this.garage(); });
    $('oTrk').innerHTML = TRACKS.map((t, i) => `<button class="opt" data-v="${i}"><canvas width="200" height="124"></canvas>${t.id === 'volcano' ? '<i>新</i>' : ''}<b>${t.name}</b>${t.sub}</button>`).join(''); $('oMode').innerHTML = MODES.map(m => `<button class="opt" data-v="${m.id}">${m.id === 'duel' ? '<i>新</i>' : ''}<b>${m.name}</b>${m.desc}</button>`).join(''); document.querySelectorAll('#oTrk canvas').forEach((c, i) => this.mapThumb(c, i));
    const pick = (id, k, f) => $(id).addEventListener('click', e => { const b = e.target.closest('.opt'); if (!b || (this.online && !this.isHost())) return; audio.play('ui'); S[k] = f(b.dataset.v); save(); this.pushCfg(); }); pick('oTrk', 'trk', Number); pick('oMode', 'mode', String);
    document.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => { if (this.online && !this.isHost()) return; audio.play('ui'); const [k, d] = b.dataset.s.split(','); if (k === 'laps') S.laps = clamp(S.laps + +d, 1, 7); else if (S.mode === 'duel') S.cops = clamp(S.cops + +d, 0, 3); else S.ai = clamp(S.ai + +d, 0, 5); save(); this.pushCfg(); }));
    this.controls(); this.garage();
  }
  pushCfg() { if (this.online) this.net.set({ cfg: { trk: S.trk, mode: S.mode, laps: S.laps, ai: S.ai, cops: S.cops } }); this.roomUi(); }
  garage() { const h = this.sh, P = h.P, c = CARS[h.vc], own = P.cars.includes(h.vc); $('garage').classList.toggle('lock', !own); $('bBuy').hidden = own; $('bShop').hidden = !own; if (!own) { $('bBuy').textContent = h.sure === h.vc ? `确定花 ${yen(c.price)}？` : `买下 ${yen(c.price)}`; $('bBuy').classList.toggle('hot', P.cash >= c.price); } $('wId').textContent = (P.id || '?') + ' 号'; $('wNm').textContent = P.nick; $('wCash').textContent = yen(P.cash); $('cName').textContent = c.name; $('cDrv').textContent = c.driver; $('cDesc').textContent = c.desc; $('cBars').innerHTML = ['极速', '加速', '操控', '吨位'].map((n, i) => `<div>${n}<i>${[1, 2, 3, 4, 5].map(v => `<b class="${v <= c.bars[i] ? 'on' : ''}"></b>`).join('')}</i></div>`).join(''); $('cSw').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === P.col)); this.showCars([{ car: h.vc, col: P.col, lo: own ? loOf(P, h.vc) : null }]); }
  go(s) { this.scr = s; if (s === 'room') this.sh.vc = this.sh.P.car; if (audio.cur !== 'menu') audio.music('menu'); $('home').hidden = s !== 'home'; $('room').hidden = s !== 'room'; if (s === 'home') { this.setWorld(S.trk); this.garage(); this.netDirty = true; } if (s === 'room') this.roomUi(); this.layout(); }
  closeAll() { this.sh.close(true); if (this.sh.P.id) $('mId').hidden = true; $('mSet').hidden = $('mPause').hidden = $('mEnd').hidden = true; if (RTC) $('mNet').hidden = true; }
  roomUi() {
    { const c = this.cfgNow(); audio.preload(c.mode === 'duel' ? 'duel' : TRACKS[c.trk].id); }
    const on = this.online, host = !on || this.isHost(), c = this.cfgNow(); $('rTitle').textContent = on ? '联机车库' : '单人赛'; $('bBack').textContent = on ? '退出房间' : '返回'; if (this.worldI !== c.trk) this.setWorld(c.trk);
    document.querySelectorAll('#oTrk .opt').forEach((b, i) => { b.setAttribute('aria-pressed', i === c.trk); b.disabled = !host; }); document.querySelectorAll('#oMode .opt').forEach(b => { b.setAttribute('aria-pressed', b.dataset.v === c.mode); b.disabled = !host; }); const du = c.mode === 'duel'; $('vLaps').textContent = c.laps; $('mDesc').textContent = MODES.find(m => m.id === c.mode).desc; $('vAi').textContent = du ? c.cops : c.ai; $('sLaps').hidden = du; $('sAiN').textContent = du ? '巡警帮手' : '电脑对手'; document.querySelectorAll('[data-s]').forEach(b => (b.style.visibility = host ? '' : 'hidden'));
    const L = on ? this.net.lobby() : [{ me: true, id: 'me', p: this.sh.me() }], box = $('plist'); box.textContent = '';
    L.forEach((q, i) => { const d = document.createElement('div'); d.className = 'pl'; const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = hex(COLORS[clamp(q.p.col | 0, 0, 5)].a); const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = String(q.p.nm || '车手').slice(0, 8) + (q.me && on ? '（你）' : ''); const e = document.createElement('em'); const rt = on && !q.me ? this.net.rtt(q.id) : null; e.textContent = rt ? `${rt}ms` : CARS[clamp(q.p.car | 0, 0, CARS.length - 1)].name; d.append(dot, nm, e); if (on) { const s = document.createElement('em'); if (i === 0 || q.p.rdy || q.p.st === 2) { s.className = 'ok'; s.textContent = q.p.st === 2 ? '比赛中' : i === 0 ? '房主' : '准备好了'; } else s.textContent = q.p.shp ? '在车库' : '未准备'; d.append(s); } box.append(d); });
    if (!this.sh.tab) this.showCars(L.map(q => ({ car: clamp(q.p.car | 0, 0, CARS.length - 1), col: clamp(q.p.col | 0, 0, 5), lo: cleanLo(q.p.lo) }))); if (on) for (const q of L) if (!q.me && q.p.sv) this.sh.merge(q.p.sv); const dup = on && this.sh.P.id && L.some(q => !q.me && q.p.pid === this.sh.P.id) ? `两台手机都是 ${this.sh.P.id} 号，有一台点「车库」换个号` : '';
    const go = $('bGo'); if (RTC) $('qr').hidden = true; if (!on) { go.textContent = '开跑'; go.disabled = false; $('tip').textContent = du ? `你先当逃犯，再当警察 · 巡警 ${c.cops} 台` : `对手：${c.ai} 台电脑车`; $('pHead').textContent = '车手'; return; }
    const old = L.find(q => !q.me && (q.p.bv || 0) !== (window.RUST_V || 0)); const others = L.filter(q => !q.me), watch = this.net.list.filter(q => q.p.st === 0).length; $('pHead').textContent = `车手 ${L.length}/4`;
    if (host) { const ok = !old && others.length > 0 && others.every(q => q.p.rdy && q.p.st === 1); go.disabled = !ok; go.textContent = ok ? '全员就位，开跑' : others.length ? '等对方准备…' : '等第二台手机…'; } else { const b = L[0] && L[0].p.st === 2; go.disabled = b; go.textContent = b ? '房主还在比赛…' : this.net.st.rdy ? '取消准备' : '准备'; }
    if (RTC) { const h = this.net.room.host; $('rTitle').textContent = '房号 ' + this.net.room.code; $('qr').hidden = !h || others.length > 0; $('tip').textContent = !this.net.ok ? '正在重连…' : dup ? dup : old ? '两台手机的版本不一样，都刷新一下页面再进' : others.length ? (h ? '赛道和玩法由你定' : '赛道和玩法由房主定') : ''; return; }
    $('tip').textContent = !this.net.ok ? '正在连接…' : others.length ? (host ? '赛道和玩法由你定' : '赛道和玩法由房主定') : watch ? '另一台手机已打开页面，让它点「双机联机」' : '在第二台 iPhone 上登录 Claude，打开这同一个页面，点「双机联机」就会出现在这里';
  }
  setUi(o) { if (o) $('mSet').hidden = false; $('sMus').textContent = S.mus ? '开' : '关'; $('sSfx').textContent = S.sfx ? '开' : '关'; $('sSteer').textContent = S.steer === 'pad' ? '滑杆' : '左右键'; $('sRot').textContent = S.rot === 'auto' ? '强制横屏' : '跟随手机'; $('sQ').textContent = { auto: '自动', high: '高', low: '省电' }[S.q]; }
  pause(v) { if (!this.race || this.ended) return; this.paused = v; $('mPause').hidden = !v; $('mpT').textContent = this.online ? '联机赛不会暂停' : '停一下'; this.last = performance.now(); if (v) this.clearInput(); }
  toast(t, ms = 2400) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(this.toastI); this.toastI = setTimeout(() => (e.hidden = true), ms); }
  pop(t, c = '') { const now = performance.now(); if (t === this.popL && now - this.popT < 1600) return; this.popL = t; this.popT = now; const p = $('pops'), e = document.createElement('div'); e.className = 'pop ' + c; e.textContent = t; while (p.children.length > 2) p.firstChild.remove(); p.append(e); setTimeout(() => e.remove(), 1000); }

  // ——— 操作 ———
  clearInput() { this.keys = {}; this.pt = null; Object.assign(this.input, { steer: 0, drift: false, brake: false, nitro: false, item: false }); this.bL = this.bR = false; document.querySelectorAll('.ctl.dn').forEach(e => e.classList.remove('dn')); this.knob(null); }
  steerMode() { const k = S.steer === 'keys'; $('kL').hidden = $('kR').hidden = !k; $('steer').hidden = k; this.knob(null); }
  knob(p) { const b = $('sBase'), z = $('steer'); if (!z.offsetWidth) return; if (!p) { b.style.left = Math.min(z.offsetWidth * 0.5, 176) + 'px'; b.style.top = z.offsetHeight - 82 + 'px'; $('sKnob').style.left = '50%'; b.style.opacity = 0.75; return; } b.style.opacity = 1; b.style.left = p.ox - z.offsetLeft + 'px'; b.style.top = clamp(p.oy - z.offsetTop, 36, z.offsetHeight - 36) + 'px'; $('sKnob').style.left = 50 + this.pv * 36 + '%'; }
  controls() {
    const z = $('steer'), hold = (id, dn, up) => { const e = $(id); e.addEventListener('pointerdown', v => { v.preventDefault(); audio.start(); try { e.setPointerCapture(v.pointerId); } catch {} e.classList.add('dn'); dn(); }); const u = () => { e.classList.remove('dn'); up && up(); }; e.addEventListener('pointerup', u); e.addEventListener('pointercancel', u); e.addEventListener('lostpointercapture', u); e.addEventListener('contextmenu', v => v.preventDefault()); };
    this.pv = 0; const R = 54;
    z.addEventListener('pointerdown', e => { e.preventDefault(); audio.start(); if (this.pt) return; try { z.setPointerCapture(e.pointerId); } catch {} const l = this.local(e); this.pt = { id: e.pointerId, ox: l.x, oy: l.y }; this.pv = 0; this.knob(this.pt); });
    z.addEventListener('pointermove', e => { if (!this.pt || e.pointerId !== this.pt.id) return; const l = this.local(e); let d = l.x - this.pt.ox; if (Math.abs(d) > R * 1.25) { this.pt.ox = l.x - Math.sign(d) * R * 1.25; d = l.x - this.pt.ox; } this.pv = clamp(d / R, -1, 1); this.knob(this.pt); });
    const end = e => { if (this.pt && e.pointerId === this.pt.id) { this.pt = null; this.pv = 0; this.knob(null); } }; z.addEventListener('pointerup', end); z.addEventListener('pointercancel', end); z.addEventListener('lostpointercapture', end);
    hold('kL', () => (this.bL = true), () => (this.bL = false)); hold('kR', () => (this.bR = true), () => (this.bR = false)); hold('cDrift', () => (this.bD = true), () => (this.bD = false)); hold('cBrake', () => (this.bB = true), () => (this.bB = false)); hold('cNos', () => (this.input.nitro = true)); hold('cItem', () => (this.input.item = true));
    addEventListener('touchmove', e => { if (this.scr === 'race' && e.cancelable && !e.target.closest('.card')) e.preventDefault(); }, { passive: false }); addEventListener('gesturestart', e => e.preventDefault()); addEventListener('dblclick', e => e.preventDefault());
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const k = e.code; if (this.scr !== 'race') return; if (/Arrow|Space/.test(k)) e.preventDefault(); if (e.repeat) return; audio.start(); this.keys[k] = 1; if (/^(KeyZ|ControlLeft|KeyJ|KeyN)$/.test(k)) this.input.nitro = true; if (/^(KeyX|KeyK|KeyE)$/.test(k)) this.input.item = true; if (k === 'Escape') this.pause($('mPause').hidden); }); addEventListener('keyup', e => { this.keys[e.code] = 0; }); addEventListener('blur', () => this.clearInput());
    document.addEventListener('visibilitychange', () => { this.last = performance.now(); if (document.hidden) { audio.ctx && audio.ctx.suspend && audio.ctx.suspend().catch(() => {}); this.clearInput(); if (this.race && !this.online && !this.ended) this.pause(true); } else audio.ctx && audio.ctx.resume().catch(() => {}); });
  }
  readInput() { const K = this.keys, I = this.input; let s = (K.ArrowRight || K.KeyD || this.bR ? 1 : 0) - (K.ArrowLeft || K.KeyA || this.bL ? 1 : 0); if (this.pt) s = Math.sign(this.pv) * Math.pow(Math.abs(this.pv), 1.25); I.steer = s; I.drift = !!(this.bD || K.ShiftLeft || K.ShiftRight || K.Space); I.brake = !!(this.bB || K.ArrowDown || K.KeyS); return I; }

  // ——— 每帧 ———
  loop(ts) {
    requestAnimationFrame(this.loop); const raw = (ts - this.last) / 1000; this.last = ts; if (!(raw > 0)) return; const dt = Math.min(raw, 0.1); this.t += dt; this.quality(raw * 1000); this.netFrame();
    if (this.race) { this.cam.view && this.cam.clearViewOffset(); this.raceFrame(dt); } else if (this.show.length) this.menuFrame(dt); if (!this.frozen) { audio.tick(); this.fx.update(dt); } this.post.render(this.scene, this.cam, this.t);
  }
  quality(ms) { // 自动降分辨率；若降了也没变快（系统锁 30 帧），就恢复
    if (S.q !== 'auto' || document.hidden || ms > 200) return; this.ft += (ms - this.ft) * 0.04; if (++this.ftN < 110) return; const max = Math.min(devicePixelRatio || 1, 2);
    if (this.trial) { if (this.ft > this.trial.ft * 0.9) { this.pr = this.trial.pr; this.qLock++; } this.trial = null; this.ftN = 0; this.size(); return; } if (this.ft > 20.5 && this.pr > 1 && this.qLock < 2) { this.trial = { ft: this.ft, pr: this.pr }; this.pr = Math.max(1, this.pr - 0.35); this.size(); } this.ftN = 0; this.pr = Math.min(this.pr, max);
  }
  raceFrame(dt) {
    if (this.frozen) { audio.engine(null, false, 999); audio.dim(2); return; }
    const R = this.race, T = R.T, me = R.my, k = me.k, I = this.readInput(); audio.dim(this.paused && !this.online ? 1 : k.emp > 0 ? 1 : 0); let target = R.t;
    if (this.online) { if (this.startLocal) target = (Date.now() - this.startLocal) / 1000; if (target - R.t > 0.6 || target < R.t - 0.6) R.t = target - Math.min(dt, 0.05); } else if (!this.paused) target = R.t + dt;
    let rem = clamp(target - R.t, 0, 0.12); while (rem > 1e-4) { const h = Math.min(rem, 1 / 50); R.step(h, I); I.nitro = I.item = false; rem -= h; } if (R.t < -5 || this.paused) I.nitro = I.item = false;
    if (R.du && this.duR !== R.du.r) this.newRound(R, me); this.events(R); this.count(R.ct);
    const N = T.N, lap = Math.floor(k.prog / N); if (!R.du && lap > this.lapN && lap <= R.laps) { const lt = (me.fin || R.t) - this.lapAt; if (this.bestLap == null || lt < this.bestLap) this.bestLap = lt; this.lapN = lap; this.lapAt = R.t; if (lap < R.laps) { audio.play('lap'); if (lap === R.laps - 1) { this.pop('最后一圈', 'big'); audio.fast = 1.13; } else this.pop('第 ' + (lap + 1) + ' 圈 ' + fmtTime(lt)); } }
    R.actors.forEach((a, i) => { this.models[i].pose(a.k, T, this.paused && !this.online ? 0 : dt, this.t, a.hide > 0 || (a.kind === 'cop' && !a.net && !a.gone && R.ct < 0) || (a.wreck > 0 && a.wreck < 0.25)); if (a.wreck > 0) this.models[i].tilt.rotation.x = a.wreck * 7; if (a.hide <= 0) { this.trail(a, dt); this.skinTrail(a, this.models[i], dt); } }); this.extras(R, dt);
    this.camera(dt); this.unblock(R); this.world.update(R, this.t, dt, this.cam); this.hudFrame(dt); let sd = 999; for (const a of R.actors) if ((a.kind === 'cop' || a.role === 'cop' && a !== me) && a.hide <= 0 && me.role !== 'cop') sd = Math.min(sd, Math.hypot(a.k.x - k.x, a.k.z - k.z)); this.copD = sd; if (R.du && me.role === 'cop' && R.ct > 0 && !R.du.end) sd = 30; audio.engine(k, R.ct > -4 && !this.paused && !(this.ended && me.fin), sd);
    if (me.fin && !this.ended) { this.endT += dt; if (this.endT > (R.du ? 0.3 : 2.6)) this.finish(); } if (this.ended && (this.resT = (this.resT || 0) + dt) > 0.5) { this.resT = 0; this.results(); }
  }
  count(t) { const n = t < -3 ? 4 : t < -2 ? 3 : t < -1 ? 2 : t < 0 ? 1 : 0; if (n === this.cntN || t < -5) return; const first = this.cntN === 9; this.cntN = n; if (n === 4 || (first && n === 0)) return; const e = $('cnt'); e.hidden = false; e.classList.remove('z'); void e.offsetWidth; e.classList.add('z'); e.textContent = n || 'GO!'; audio.play(n ? 'count' : 'go'); this.world.setLamps(n ? 4 - n : 4); if (!n) setTimeout(() => (e.hidden = true), 800); }

  camera(dt) {
    const R = this.race, a = R.my, k = a.k, c = this.cam, tall = this.H > this.W, v = clamp(k.sp / TOP, 0, 1.6);
    const tgt = k.m + wrapA(k.h - k.m) * (k.drift ? 0.22 : 0.3); this.yaw += wrapA(tgt - this.yaw) * (1 - Math.exp(-(k.drift ? 5.5 : 7.5) * dt)); const cb = a.C.cam || 0; let yaw = this.yaw, back = 6.7 + v * 1.2 + (k.bT > 0 ? 0.6 : 0) + cb, up = 2.95 + cb * 0.75, look = 5.5;
    if (k.big > 0) { back *= 1.55; up *= 1.6; look = 9; }
    if (R.ct < 0 && R.t > -90) { const q = smooth(-3.9, -0.9, R.ct); yaw += (1 - q) * 2.6; back = lerp(6.4, back, q); up = lerp(1.7, up, q); look = lerp(0, look, q); } else if (R.t <= -90) { yaw += 2.6 + this.t * 0.15; look = 0; back = 6.6; }
    if (R.du && R.du.end && !a.fin) { const q = clamp((R.t - R.du.end) / 1.2, 0, 1); yaw += q * 2.2; up = lerp(up, 2.2, q); look = lerp(look, 0, q); }
    if (a.fin) { const q = Math.min(1, this.endT / 1.6); yaw += q * 2.5 + (this.ended ? Math.sin(this.t * 0.25) * 0.5 : 0); up = lerp(up, 2.0, q); look = lerp(look, 0, q); }
    this.camY = Math.abs(this.camY - k.y) > 14 ? k.y : damp(this.camY, k.y, k.air ? 5 : 12, dt); this.shake = Math.max(0, this.shake - dt * 2.6); const s = this.shake * this.shake * 0.5 + (k.bT > 0 ? 0.018 : 0) + (k.off && v > 0.3 ? 0.03 : 0), sx = (Math.random() - 0.5) * s, sy = (Math.random() - 0.5) * s;
    c.position.set(k.x - Math.sin(yaw) * back + sx, this.camY + up + sy, k.z - Math.cos(yaw) * back + sx); c.lookAt(k.x + Math.sin(yaw) * look, this.camY + (tall ? 1.35 : 0.8) + sy, k.z + Math.cos(yaw) * look); c.rotateZ(-k.st * 0.025 - (k.drift ? k.drift * -0.03 : 0));
    const f = (tall ? 74 : 57) + v * 9 + (k.bT > 0 ? 9 : 0) + (k.rocket > 0 ? 6 : 0); c.fov = damp(c.fov, f, 5, dt); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const u = this.post.u; u.spd.value = damp(u.spd.value, k.bT > 0 || k.rocket > 0 ? 0.85 : k.sp > TOP * 0.98 ? 0.22 : 0, 7, dt); this.hurtT = Math.max(0, this.hurtT - dt * 1.7); u.hurt.value = this.hurtT; u.dust.value = damp(u.dust.value, k.dust > 0 ? Math.min(1, k.dust) * 0.72 : 0, 5, dt); if (u.dust.value < 0.02) u.dust.value = 0; u.emp.value = k.emp > 0 ? 1 : 0; u.dark.value = T_dark(this, k); if (this.imp > 0) { this.imp -= dt; u.imp.value = this.imp > 0 ? 1 : 0; } else u.imp.value = 0; u.flash.value.w = Math.max(0, u.flash.value.w - dt * 2.2);
  }

  // 夹在镜头和自己之间的车先隐去（影子保留）
  unblock(R) {
    const c = this.cam.position, k = R.my.k, dx = k.x - c.x, dz = k.z - c.z, L = Math.hypot(dx, dz) || 1; R.actors.forEach((a, i) => { const m = this.models[i]; if (a === R.my) return; const ex = a.k.x - c.x, ez = a.k.z - c.z, al = (ex * dx + ez * dz) / L, side = Math.abs(ex * dz - ez * dx) / L; m.tilt.visible = !(Math.abs(a.k.y - k.y) < 5 && al > -3 && ((al < L - 2.6 && side < 1.9) || al < 3.4 && side < 3)); });
  }
  // 尾烟、火花、胎印
  trail(a, dt) {
    const k = a.k, F = this.fx, i = a.i, near = a === this.race.my || (k.x - this.cam.position.x) ** 2 + (k.z - this.cam.position.z) ** 2 < 4900; if (!near) return; const fx = Math.sin(k.h), fz = Math.cos(k.h), rx = -fz, rz = fx, id = this.race.T.def.id, snowy = id === 'frost' || !!this.race.T.def.snow, dust = snowy ? 0xf4fbff : id === 'scrapcity' ? 0xc79bb4 : 0xf0c078; a.em = (a.em || 0) + dt;
    const wheel = s => [k.x - fx * 1.15 + rx * s, k.y + 0.12, k.z - fz * 1.15 + rz * s], gnd = !k.air && k.sp > 6, sk = gnd && (!!k.drift || (k.braking && k.sp > 14) || k.stun > 0); for (const s of [-1, 1]) { const w = wheel(s); F.skid(i * 2 + (s > 0 ? 1 : 0), w[0], w[1] - 0.1, w[2], sk && !k.off); }
    { const nt = U.uNight.value > 0.5, sk = this.models[i].sk, L = k.drift && k.lvl ? 1 : k.bT > 0 || k.rocket > 0 ? 2 : sk && sk.r > 2 && k.sp > 24 ? 4 : nt && k.sp > 26 ? 3 : 0, C = L === 4 ? sk.glow : L === 1 ? [0, 0x35c8ff, 0xffa01a, 0xc36bff][k.lvl] : L === 2 ? (k.bP > 0.3 || k.rocket > 0 ? 0x5fd8ff : 0xff8a3a) : 0xff2a20, z = k.big > 0 ? 1.9 : 1; for (const s of [-1, 1]) F.ribbon(i * 2 + (s > 0 ? 1 : 0), k.x - fx * 2.45 * z + rx * s * 0.78 * z, k.y + 0.86 * z, k.z - fz * 2.45 * z + rz * s * 0.78 * z, L > 0 && k.stun <= 0, C, L === 3 ? 0.4 : 0.95); }
    if (a.em < 0.035) return; a.em = 0; if (snowy && k.drift && gnd) for (const s of [-1, 1]) { const w = wheel(s); F.add(11, w[0], w[1] + 0.2, w[2], -fx * 3 + (Math.random() - 0.5) * 7 - rx * k.drift * 5, 4 + Math.random() * 4, -fz * 3 + (Math.random() - 0.5) * 7 - rz * k.drift * 5, 0.5 + Math.random() * 0.5, 0.55, 0xffffff, { g: 17, spin: 5 }); } const rnd = () => Math.random() - 0.5;
    if (k.drift && gnd) { const c = [0xffffff, 0x35c8ff, 0xffb01a, 0xc36bff][k.lvl] || 0xffffff; for (const s of [-1, 1]) { const w = wheel(s); F.add(0, w[0], w[1] + 0.25, w[2], rnd() * 2, 1.3 + Math.random(), rnd() * 2, 0.85, 0.42, 0xffffff, { grow: 1.8 }); if (k.lvl) F.add(2, w[0], w[1] + 0.1, w[2], -fx * 6 + rnd() * 9 + rx * s * 3, 3 + Math.random() * 4, -fz * 6 + rnd() * 9 + rz * s * 3, 0.42 + k.lvl * 0.13, 0.3, c, { g: 16, grow: 0.3 }); } }
    else if ((k.off && k.sp > 10) || (gnd && k.sp > (snowy ? 12 : 30) && Math.random() < (this.race.T.def.snow ? 0.6 : 0.18))) { const w = wheel(Math.random() < 0.5 ? -1 : 1); F.add(1, w[0], w[1] + 0.2, w[2], rnd() * 2, 1.5 + Math.random() * 1.6, rnd() * 2, k.off ? 1.2 : 0.7, 0.5, dust, { grow: 1.7 }); }
    if (k.bT > 0 || k.rocket > 0) F.add(3, k.x - fx * 2.7 + rnd() * 0.6, k.y + 0.75 + rnd() * 0.3, k.z - fz * 2.7 + rnd() * 0.6, fx * k.sp * 0.4, 0.6, fz * k.sp * 0.4, k.rocket > 0 ? 1.4 : 0.75, 0.2, k.bP > 0.3 ? 0x7fe0ff : 0xffb340, { grow: 0.3 });
    if (k.emp > 0 && Math.random() < 0.5) F.add(7, k.x + rnd() * 2.4, k.y + 1 + Math.random() * 1.2, k.z + rnd() * 2.4, 0, 1, 0, 0.9, 0.16, 0xffe14d); if (k.mag > 0) F.add(2, k.x + fx * 2, k.y + 0.9, k.z + fz * 2, fx * k.sp, 1, fz * k.sp, 0.5, 0.15, 0xff5a7a);
  }

  // 火痕、水柱、皮肤尾迹
  extras(R, dt) {
    const F = this.fx, c = this.cam.position, rnd = () => Math.random() - 0.5; for (const o of R.traps.values()) if (o.type === 'ember' && (o.x - c.x) ** 2 + (o.z - c.z) ** 2 < 6400) { const n = dt * 34 * clamp((4.2 - o.age) * 0.8, 0, 1); for (let q = 0; q < 3; q++) if (Math.random() < n - q) F.add(3, o.x + rnd() * 2.6, o.y + 0.35, o.z + rnd() * 2.6, 0, 2.8 + Math.random() * 2, 0, 1.55, 0.44, Math.random() < 0.5 ? 0xff5a1f : 0xffc21a, { grow: 0.4 }); }
    if (this.hose) { for (const h of this.hose) { h.t -= dt; const k = h.k, fx = Math.sin(k.h), fz = Math.cos(k.h), v = k.sp + 46; for (let q = 0; q < 8; q++) { const u = q / 8 * dt; F.add(q % 4 ? 6 : 0, k.x + fx * (2.5 + v * u) + rnd() * 0.4, k.y + 3.3 + rnd() * 0.3, k.z + fz * (2.5 + v * u) + rnd() * 0.4, fx * v + rnd() * 6, 5.5 + rnd() * 3, fz * v + rnd() * 6, 0.95, 0.66, [0x4fc0ff, 0x8fdcff, 0xffffff, 0x6fd0ff][q % 4], { g: 17, drag: 0.35, grow: 1.8 }); } } this.hose = this.hose.filter(h => h.t > 0); }
  }
  skinTrail(a, m, dt) {
    const k = a.k, tr = m.sk && m.sk.tr; if (!tr || k.sp < 20 || k.air || k.stun > 0) return; a.st2 = (a.st2 || 0) + dt; if (a.st2 < 0.055) return; a.st2 = 0; const F = this.fx, fx = Math.sin(k.h), fz = Math.cos(k.h), s = Math.random() < 0.5 ? -0.8 : 0.8, x = k.x - fx * 2.3 - fz * s, z = k.z - fz * 2.3 + fx * s, y = k.y + 0.35, r = () => Math.random() - 0.5, vx = fx * k.sp * 0.25, vz = fz * k.sp * 0.25;
    if (tr === 'fire') F.add(3, x, y, z, vx, 1.6, vz, 0.6, 0.34, Math.random() < 0.5 ? 0xff5a1f : 0xffc21a, { grow: 0.3 }); else if (tr === 'petal') F.add(10, x, y + 0.5, z, vx + r() * 3, 1.8, vz + r() * 3, 0.42, 1.1, Math.random() < 0.6 ? 0xff9ac0 : 0xffe0ea, { g: 1.5, spin: 6 }); else if (tr === 'ice') F.add(11, x, y, z, vx + r() * 2, 2, vz + r() * 2, 0.42, 0.7, 0xdff6ff, { g: 6, spin: 3 }); else if (tr === 'cash') { if (Math.random() < 0.5) F.add(12, x, y + 0.6, z, vx + r() * 3, 3, vz + r() * 3, 0.6, 0.9, 0x9fd88a, { g: 6, spin: 5 }); } else F.add(2, x, y + 0.3, z, vx + r() * 4, 2 + Math.random() * 2, vz + r() * 4, 0.42, 0.5, Math.random() < 0.5 ? m.sk.c2 : m.sk.c3 ?? 0xffe14d, { g: 5, grow: 0.3 });
  }
  events(R) {
    const F = this.fx, A = R.actors, me = R.my; for (const e of R.fx) {
      const a = e.i >= 0 ? A[e.i] : null, k = a ? a.k : null, my = e.me && a === me, d = k ? Math.hypot(k.x - me.k.x, k.z - me.k.z) : e.x != null ? Math.hypot(e.x - me.k.x, e.z - me.k.z) : 0, vol = clamp(1 - d / 90, 0, 1), m = a ? this.models[e.i] : null; const P = (n, v) => { if (my) audio.play(n, v); };
      switch (e.t) {
        case 'drift': if (m) { m.hop = 1; } P('hop'); break; case 'lvl': P('lvl', e.v); break; case 'mini': P('mini'); if (m) m.squash = 0.86; break;
        case 'spray': P('spray'); if (my) this.pop(e.v > 1 ? `小喷 ×${e.v}` : '小喷！', 'cool'); break; case 'nitro': P('nitro'); if (my) { this.shake = 0.5; } if (k && vol > 0.2) F.burst(0, k.x - Math.sin(k.h) * 2, k.y + 0.6, k.z - Math.cos(k.h) * 2, 7, 5, 1.2, 0.45, 0xffffff); break;
        case 'can': P('can'); if (my) this.pop('氮气 +1', 'cool'); break; case 'pad': P('mini'); if (my) this.shake = 0.35; break; case 'draft': P('mini'); if (my) this.pop('尾流加速', 'cool'); break;
        case 'start': P('nitro'); if (my) this.pop(a.start === 2 ? '完美起步！' : '起步加速', 'big'); break; case 'early': if (my) this.pop('点早了', 'bad'); break;
        case 'jump': if (m) m.squash = 1.18; break; case 'land': if (m) m.squash = 0.72; P('land'); if (my) this.shake = 0.4; if (vol > 0.2) F.burst(1, k.x, k.y + 0.2, k.z, 8, 6, 1.1, 0.5, R.T.def.id === 'frost' || R.T.def.snow ? 0xffffff : 0xf0c078); break; case 'trick': P('trick'); if (my) this.pop('空中特技！'); break; case 'trickland': P('mini'); break;
        case 'wall': P('wall'); if (my) this.shake = Math.min(0.7, e.v / 32); if (vol > 0.2) F.burst(2, k.x, k.y + 0.6, k.z, 7, 9, 0.6, 0.35, 0xffd23a, { g: 14 }); break; case 'bump': if (vol > 0.1) { if (d < 30) audio.play('bump'); F.burst(2, k.x, k.y + 0.7, k.z, 6, 8, 0.6, 0.3, 0xffe58a, { g: 12 }); } if (my) this.shake = 0.35; break;
        case 'near': P('near'); if (my) this.pop('擦身而过 +20% 氮气', 'cool'); break; case 'box': { const b = R.T.boxes[e.v]; if (vol > 0.1) F.burst(5, b.x, b.y + 1.4, b.z, 9, 8, 0.7, 0.55, [0xffa63a, 0xffc21a, 0x8c5a3a], { g: 20, spin: 2 }); P('box'); break; } case 'bolt': { P('bolt'); const b = R.T.bolts[e.v]; if (vol > 0.4) F.burst(2, b.x, b.y + 1, b.z, 3, 4, 0.45, 0.25, 0xffc21a); break; }
        case 'got': P('got'); break; case 'use': if (my) audio.play(e.v === 'saw' ? 'saw' : e.v === 'nitro' || e.v === 'rocket' ? 'nitro' : 'throw'); if (my && e.v === 'rocket') this.pop('疯牛火箭！', 'big'); break;
        case 'hit': { if (vol <= 0 && !my) break; const goo = e.v === 'goo'; F.burst(goo ? 6 : 4, k.x, k.y + 1, k.z, goo ? 12 : 3, goo ? 9 : 2, goo ? 0.8 : 2.6, goo ? 0.6 : 0.3, goo ? 0xc6e03a : [0xffc21a, 0xff5a1f], { g: goo ? 16 : 0 }); if (!goo) { F.burst(0, k.x, k.y + 0.8, k.z, 9, 7, 1.5, 0.7, 0xffffff, { grow: 1.6 }); F.burst(5, k.x, k.y + 1, k.z, 7, 10, 0.5, 0.8, [COLORS[a.col].a, 0x8d8a92], { g: 22, spin: 3 }); } if (d < 60) audio.play('hit'); if (d < 70) F.word({ goo: 5, flat: 5, rocket: 0, lob: 0, fake: 0, fire: 0, traffic: 1, cop: 1, saw: 4, strip: 4 }[e.v] ?? 2, k.x, k.y + 2.6, k.z, my ? 2.6 : 3.8); if (e.v === 'fake' && d < 90) F.boom(k.x, k.y, k.z, 0.7); if (my) { if (['saw', 'rocket', 'flat', 'fake'].includes(e.v)) this.impact(); this.shake = 1.1; this.hurtT = 1; this.pop({ saw: '被锯片切中', oil: '踩油打滑', goo: '被粘住了！狂点脱困', spike: '钉刺带！', traffic: '撞车了', cop: '被警车顶翻', rocket: '被火箭撞飞', fake: '假箱子！上当了', lob: '火山弹！', fire: '烧着了', rock: '被砸中了', flat: '被压扁了', strip: '爆胎了！', shove: '被他甩开了', water: '被水炮冲翻了', ember: '轧到火痕了', anti: '被撞飞了' }[e.v] || '中招', 'bad'); } break; }
        case 'block': if (my) this.pop('护盾挡下！', 'cool'); if (d < 50) audio.play('block'); F.burst(5, k.x, k.y + 1, k.z, 9, 10, 0.6, 0.5, 0x3fe0d0, { g: 18, spin: 3 }); break; case 'score': this.pop(`干翻 ${e.v[0]}`, 'big'); audio.play('can'); break; case 'takedown': this.pop('撞翻警车！', 'big'); this.shake = 0.9; this.impact(); audio.play('boom'); break;
        case 'wreck': F.burst(4, k.x, k.y + 1, k.z, 3, 2, 3.4, 0.4, [0xffc21a, 0xff5a1f]); F.burst(0, k.x, k.y + 1, k.z, 12, 8, 2, 0.9, 0xffffff, { grow: 1.6 }); F.burst(5, k.x, k.y + 1, k.z, 10, 12, 0.7, 0.9, [0x2c3140, 0xf1e4c8], { g: 20, spin: 3 }); if (d < 80) audio.play('boom', vol); break;
        case 'boom': F.burst(6, e.x, e.y + 0.6, e.z, 22, 13, 1.1, 0.7, [0xc6e03a, 0xe6f58a], { g: 20, up: 0.9 }); F.burst(4, e.x, e.y + 1.4, e.z, 1, 0.1, 6, 0.24, 0xe6f58a); if (d < 90) audio.play('boom', vol); if (d < 18) this.shake = 0.8; break; case 'pop': F.burst(0, e.x, e.y + 0.6, e.z, 5, 4, 1, 0.4, 0xffffff); F.burst(5, e.x, e.y + 0.6, e.z, 5, 8, 0.5, 0.5, 0xd8dde0, { g: 18, spin: 3 }); break;
        case 'empcast': case 'dustcast': audio.play(e.t === 'empcast' ? 'emp' : 'throw'); F.burst(e.t === 'empcast' ? 7 : 1, k.x, k.y + 1.5, k.z, 12, 12, 1.4, 0.5, e.t === 'empcast' ? 0xffe14d : 0xd9a05a); break; case 'emp': if (my) { this.pop('被电瘫了', 'bad'); audio.play('emp'); this.shake = 0.6; } break; case 'dust': if (my) this.pop('沙子糊脸', 'bad'); break; case 'pulled': this.pop(`${e.v} 勾住了你`, 'bad'); break;
        case 'mash': P('mash'); if (m) m.squash = 0.8; if (my) F.burst(6, k.x, k.y + 1, k.z, 2, 7, 0.5, 0.4, 0xc6e03a, { g: 16 }); break; case 'fall': P('fall'); break; case 'respawn': if (my) this.pop('捞回来了'); break; case 'rev': if (my) this.pop('引擎咆哮！', 'cool'); P('lvl', 3); break; case 'saver': if (my) this.pop('这罐免费！', 'cool'); break; case 'grip': if (my) this.pop('壁虎胎：不打滑', 'cool'); P('block'); break;
        case 'revenge': if (my) { this.pop('复仇反冲！', 'big'); this.shake = 0.5; } P('nitro'); break; case 'star': if (my) { this.pop('星核喷射！', 'big'); this.flash(0x6fe6ff, 0.5); this.shake = 0.6; } P('nitro'); if (vol > 0.1) F.burst(2, k.x, k.y + 1, k.z, 16, 13, 0.8, 0.6, [0x6fe6ff, 0xffe14d, 0xffffff], { g: 8 }); break;
        case 'field': if (my) this.pop('力场护盾', 'cool'); P('got'); break; case 'spiked': if (my) { this.pop('被狼牙杠顶了', 'bad'); this.shake = 0.6; } break; case 'plowed': if (my) { this.pop('被铲到一边', 'bad'); this.shake = 0.7; } if (vol > 0.2) F.burst(1, k.x, k.y + 0.4, k.z, 9, 9, 1.2, 0.5, 0xffffff); break;
        case 'zap': { const b = A[e.v] && A[e.v].k; if (!b || d > 120) break; for (let q = 0; q <= 10; q++) { const u = q / 10; F.add(7, lerp(k.x, b.x, u) + (Math.random() - 0.5) * 1.4, lerp(k.y, b.y, u) + 1 + Math.random(), lerp(k.z, b.z, u) + (Math.random() - 0.5) * 1.4, 0, 0, 0, 1.3, 0.28, q % 2 ? 0xffe14d : 0x9fe8ff); } audio.play('emp'); if (my) this.pop('电瘫 ' + A[e.v].nm, 'cool'); break; }
        case 'water': if (d < 120) audio.play('water'); this.hose = this.hose || []; this.hose.push({ k, t: 0.55 }); if (my) { this.shake = 0.4; this.pop('水炮！', 'big'); } break;
        case 'siren': if (d < 200) { this.pop('警长来了！', 'bad'); } break;
        case 'stage': this.shake = Math.max(this.shake, 0.7); audio.play('stage'); this.flash(R.T.def.id === 'volcano' ? 0xff5a1a : 0xfff0c0, 0.55); break;
        case 'say': this.banner(e.v); break;
        case 'cut': F.boom(e.x, e.y, e.z, 1.1, [R.T.def.pal.rock, R.T.def.pal.wall, 0xffc21a]); if (d < 160) { audio.play('boom', 0.8); this.shake = Math.max(this.shake, d < 50 ? 0.9 : 0.4); } break;
        case 'crack': if (d < 220) { audio.play('crack'); this.shake = Math.max(this.shake, d < 60 ? 1 : 0.4); } F.word(4, e.x, e.y + 4, e.z, 9, 0.9); if (e.v === 'lava') F.boom(e.x, e.y, e.z, 1.4); else F.burst(11, e.x, e.y + 0.5, e.z, 26, 13, 1.1, 1.1, [0xdff4ff, 0x9fe4ff, 0xffffff], { g: 18, up: 1.2, spin: 4 }); break;
        case 'thud': { const v = clamp(1 - d / 120, 0, 1); if (v > 0) audio.play('thud', v); if (d < 40) this.shake = Math.max(this.shake, 0.5); F.burst(1, e.x, e.y + 0.3, e.z, 10, 9, 1.7, 0.7, e.v === 'snow' ? 0xffffff : 0xd8b088, { grow: 1.8 }); break; }
        case 'smash': if (d < 90) audio.play(e.v === 'snow' ? 'land' : 'hit'); F.burst(e.v === 'snow' ? 1 : 5, e.x, e.y + 1, e.z, 16, 12, 1.5, 0.9, e.v === 'snow' ? 0xffffff : [R.T.def.pal.rock, R.T.def.pal.rock2], { g: 18, spin: 3 }); if (e.v !== 'snow') F.word(1, e.x, e.y + 2.4, e.z, 4); break;
        case 'lava': F.boom(e.x, e.y, e.z, d < 60 ? 0.85 : 0.6); if (d < 100) audio.play('boom', vol * 0.8); if (d < 14) this.shake = Math.max(this.shake, 0.6); break;
        case 'twist': if (d < 60) audio.play('twist'); if (my) { this.pop('卷上天了！点漂移做特技', 'cool'); this.shake = 0.6; } break;
        case 'poof': F.burst(8, e.x, e.y + 1, e.z, 3, 3, 3, 0.4, 0xc98aff, { grow: 1.8 }); F.burst(0, e.x, e.y + 1, e.z, 9, 6, 1.6, 0.5, [0xe3c6ff, 0xffffff]); F.word(6, e.x, e.y + 2.8, e.z, 4); break;
        case 'swapped': if (my) { this.pop(e.v + ' 和你换了位置', 'big'); this.flash(0xb05cff, 0.6); this.yaw = k.m; this.camY = k.y; audio.play('swap'); } break;
        case 'giant': if (my) this.pop('巨大化！碾过去', 'big'); if (d < 90) audio.play('giant'); F.word(3, k.x, k.y + 3, k.z, 4); break;
        case 'blocked': if (me.role === 'rob') this.pop('前面有路障！找缺口', 'bad'); break;
        case 'airdrop': if (my) this.pop('直升机空投！', 'cool'); if (d < 120) audio.play('land'); break;
        case 'loot': if (my) { audio.play(e.v > 100 ? 'cash' : 'bolt'); if (e.v >= 500) this.pop('+¥' + e.v, 'big'); } F.burst(12, k.x, k.y + 1.2, k.z, e.v > 100 ? 12 : 2, 7, 0.75, 0.9, [0x9fd88a, 0xffe14d, 0xffffff], { g: 9, spin: 4, up: 1.3 }); break;
        case 'ram': { F.word(2, k.x, k.y + 2.8, k.z, my ? 3 : 4.4); F.burst(2, k.x, k.y + 0.9, k.z, 14, 15, 0.7, 0.4, [0xffe14d, 0xffffff], { g: 14 }); F.burst(5, k.x, k.y + 1, k.z, 6, 10, 0.6, 0.8, COLORS[a.col].a, { g: 22, spin: 4 }); F.burst(12, k.x, k.y + 1.4, k.z, 12, 9, 0.75, 1.1, [0x9fd88a, 0xffe14d], { g: 8, spin: 4, up: 1.3 }); if (d < 90) audio.play('hit'); if (my) { this.shake = 1; this.hurtT = 1; this.pop(e.v > 0 ? `车况只剩 ${e.v} 格` : '车废了！', 'bad'); } break; }
        case 'ramok': this.pop(e.v > 0 ? '撞中！' : '截停！', 'big'); this.shake = 0.8; audio.play('can'); break;
        case 'round': break;
        case 'rend': { const L = R.du.res[R.du.r], w = e.v === 'bust'; this.banner(w ? (my ? '你被捕了！赃款没收一半' : '逮捕！') : my ? '逃脱成功！奖金 ¥1000' : '让他跑了…', w ? 'cop' : 'rob', 3200); audio.play(w ? 'arrest' : 'win'); this.impact(0.12); this.shake = 0.8; void L; break; }
        case 'fin': if (a.rank <= 3 || my) { for (let q = 0; q < 3; q++) F.burst(10, k.x + (Math.random() - 0.5) * 14, k.y + 5 + q * 2, k.z + (Math.random() - 0.5) * 14, 16, 9, 0.8, 2.4, [0xe2323f, 0xffc21a, 0x12b5a5, 0xb05cff, 0xffffff], { g: 5, spin: 7, up: 1, drag: 1.4 }); } if (my) { this.pop(a.rank === 1 ? '第一名！' : '第 ' + a.rank + ' 名', 'big'); audio.play(a.rank <= 3 ? 'win' : 'lose'); this.clearInput(); } break;
      }
    } R.fx.length = 0;
  }

  // ——— HUD ———
  set(id, v, f) { if (this.hv[id] === v) return; this.hv[id] = v; f ? f($(id), v) : ($(id).textContent = v); }
  hudFrame(dt) {
    const R = this.race, a = R.my, k = a.k; this.set('hRank', a.rank); this.set('lap', `圈 ${clamp(Math.floor(k.prog / R.T.N) + 1, 1, R.laps)}/${R.laps}`); this.set('time', fmtTime(a.fin || Math.max(0, R.t))); this.set('hSpd', Math.round(Math.abs(k.sp) * 5));
    this.set('hG', Math.round((k.cans >= 2 ? 1 : k.gauge) * 50) / 50, (e, v) => (e.style.transform = `scaleX(${v})`)); for (const i of [0, 1]) this.set('can' + i, k.cans > i, (e, v) => e.classList.toggle('on', v)); this.set('cDrift', k.drift ? 'l' + k.lvl : '', (e, v) => { e.classList.remove('l0', 'l1', 'l2', 'l3'); v && e.classList.add(v); }); this.set('cNos', k.win > 0 ? 'win' : k.cans > 0 ? 'on' : 'off', (e, v) => { e.classList.toggle('win', v === 'win'); e.classList.toggle('off', v === 'off'); e.textContent = v === 'win' ? '小喷!' : '氮气'; });
    if (R.du) this.duelHud(R, a);
    if (R.mode === 'item' || R.du || a.C.water) { const wt = k.water > 0 && !k.items.length && !(k.roll > 0); let it = k.items[0] || (wt ? 'water' : ''); if (!it && k.roll > 0) { const n = Object.keys(ITEMS); it = n[Math.floor(this.t * 14) % n.length]; this.rollS = (this.rollS || 0) + dt; if (this.rollS > 0.08) { this.rollS = 0; audio.play('roll'); } } this.set('cI', it, (e, v) => (e.innerHTML = v ? ICON[v] : '')); this.set('cItem', !k.items.length && !(wt && k.watT <= 0), (e, v) => e.classList.toggle('off', v)); this.set('cItem2', k.items[1] || (k.water > 0 ? 'w' + k.water : ''), (e, v) => { e.hidden = !v; if (v && v[0] === 'w') e.textContent = v[1]; else e.innerHTML = v ? ICON[v] : ''; }); if (k.items[0] !== this.lastIt) { this.lastIt = k.items[0]; if (k.items[0] && (S.runs <= 6 || !this.seenI[k.items[0]])) this.pop(`${ITEMS[k.items[0]].name}：${ITEMS[k.items[0]].tip}`); if (k.items[0]) this.seenI[k.items[0]] = 1; } }
    let w = ''; for (const o of R.shots.values()) if (o.to === a.i && o.dist < 75) w = `锯片来袭 ${Math.round(o.dist)}m`; if (!w && k.wrong > 1) w = '方向反了，掉头'; if (!w && this.copD < 38 && a.role !== 'cop') w = '警车贴上来了'; this.set('warn', w, (e, v) => { e.hidden = !v; e.textContent = v; }); if (w && w[0] === '锯' && (this.warnT -= dt) <= 0) { audio.play('warn'); this.warnT = 0.22; }
    if (this.online && (this.nT = (this.nT || 0) + dt) > 0.7) { this.nT = 0; const o = this.cfg.grid.filter(g => g.p && g.p !== R.me), rt = Math.max(0, ...o.map(g => this.net.rtt(g.p) || 0)), al = o.some(g => this.net.alive(g.p)); this.set('net', !this.net.ok ? '重连中…' : al ? rt + 'ms' : '对方掉线，电脑接管'); }
    const cam = this.cam, v = this._v || (this._v = new T3.Vector3()); for (const q of this.tags) { const b = q.a.k; v.set(b.x, b.y + 3.1, b.z).project(cam); const on = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; q.e.style.display = on ? '' : 'none'; if (on) q.e.style.transform = `translate(${(v.x * 0.5 + 0.5) * this.W}px,${(0.5 - v.y * 0.5) * this.H}px) translate(-50%,-100%)`; }
    if ((this.mapT = (this.mapT || 0) + dt) > 0.05) { this.mapT = 0; this.miniMap(); }
  }
  duelHud(R, a) {
    const D = R.du, rob = R.actors[D.rob], me = a === rob; this.set('dRole', me ? '逃犯' : '警察', (e, v) => { e.textContent = v; e.className = me ? 'rob' : 'cop'; }); this.set('dCash', '¥' + Math.floor(D.loot).toLocaleString('en-US')); this.set('dHp', D.hp, (e, v) => { e.innerHTML = Array.from({ length: DU.HP }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join(''); });
    const g = Math.round((rob.k.prog - a.k.prog) * R.T.step); this.set('dGap', me ? '车况' : D.end || R.ct < 0 ? '逃犯车况' : g > 4 ? `前方 ${g} 米` : g < -4 ? `在你身后 ${-g} 米` : '就在旁边！'); const left = Math.max(0, DU.T - Math.max(0, R.ct)); this.set('time', D.end ? '回合结束' : left.toFixed(1), (e, v) => { e.textContent = v; e.style.color = left < 10 ? '#ff6b5e' : ''; });
    const bo = D.res.filter(Boolean).map(r => `${R.actors[r.i].nm} ¥${r.loot.toLocaleString('en-US')}`).join('　'); this.set('dOld', bo);
  }
  path(g, T, W, H, pad) { const b = T.box, s = Math.min((W - pad * 2) / (b.x1 - b.x0), (H - pad * 2) / (b.z1 - b.z0)), ox = (W - (b.x1 - b.x0) * s) / 2, oy = (H - (b.z1 - b.z0) * s) / 2, f = (x, z) => [ox + (b.x1 - x) * s, oy + (b.z1 - z) * s]; g.beginPath(); for (let i = 0; i < T.N; i += 4) { const p = f(T.x[i], T.z[i]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.closePath(); return f; }
  mapThumb(c, i) { const g = c.getContext('2d'), T = getTrack(i), p = T.def.pal; g.fillStyle = hex(p.sand); g.fillRect(0, 0, 200, 124); g.fillStyle = hex(p.skyMid); g.globalAlpha = 0.55; for (let x = 0; x < 200; x += 9) for (let y = 0; y < 124; y += 9) { g.beginPath(); g.arc(x + (y / 9 % 2) * 4.5, y, 2.2, 0, 7); g.fill(); } g.globalAlpha = 1; g.lineJoin = 'round'; const f = this.path(g, T, 200, 124, 16); g.strokeStyle = '#17110f'; g.lineWidth = 13; g.stroke(); g.strokeStyle = hex(p.accent); g.lineWidth = 6; g.stroke(); const s = f(T.x[0], T.z[0]); g.fillStyle = '#fff'; g.fillRect(s[0] - 6, s[1] - 6, 12, 12); g.lineWidth = 3; g.strokeStyle = '#17110f'; g.strokeRect(s[0] - 6, s[1] - 6, 12, 12); }
  drawMap() { const c = this.mapBg = document.createElement('canvas'); c.width = c.height = 224; const g = c.getContext('2d'); g.lineJoin = 'round'; this.mapF = this.path(g, this.race.T, 224, 224, 18); g.strokeStyle = '#17110f'; g.lineWidth = 17; g.stroke(); g.strokeStyle = '#fff3d6'; g.lineWidth = 8; g.stroke(); const T = this.race.T, s = this.mapF(T.x[0], T.z[0]); g.fillStyle = '#e2323f'; g.fillRect(s[0] - 6, s[1] - 6, 12, 12); }
  miniMap() { const R = this.race, g = $('map').getContext('2d'); g.clearRect(0, 0, 224, 224); g.drawImage(this.mapBg, 0, 0); g.lineWidth = 4; g.strokeStyle = '#17110f'; const dot = (x, z, r, c) => { const p = this.mapF(x, z); g.fillStyle = c; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); g.stroke(); }; for (const o of R.traffic) dot(o.x, o.z, 4, '#9b8f86'); for (const a of [...R.actors].reverse()) { if (a.hide > 0 || a === R.my) continue; dot(a.k.x, a.k.z, a.kind === 'human' ? 9 : 7, a.kind === 'cop' || a.role === 'cop' ? (this.t * 6 % 2 < 1 ? '#ff2b3c' : '#2f8bff') : a.role === 'rob' ? '#ffe14d' : hex(COLORS[a.col].a)); } dot(R.my.k.x, R.my.k.z, 11, '#ffc21a'); }

  // ——— 结算 ———
  finish() {
    $('ban').hidden = true; this.ended = true; if (this.race.du) { const R = this.race, B = duelBoard(R), w = B[0].a === R.my; this.sh.award(R); $('eT').textContent = w ? '你赢了！' : B[0].a.nm + ' 赢了'; $('rBest').textContent = '比的是抢到的钱。被捕没收一半，逃脱奖 ¥1000'; $('bAgain').textContent = this.online ? '回大厅' : '再来一局'; $('bLeave').textContent = '回车库'; $('mPause').hidden = true; $('mEnd').hidden = false; audio.play(w ? 'win' : 'lose'); this.results(); return; }
    const R = this.race, key = `${this.cfg.trk}`; const best = store.get('best', {}), b = best[key], nw = this.bestLap && (!b || this.bestLap < b); if (nw) { best[key] = this.bestLap; store.set('best', best); }
    this.sh.award(R); $('eT').textContent = R.my.rank === 1 ? '全场最快！' : `第 ${R.my.rank} 名`; $('rBest').textContent = `本场最快单圈 ${fmtTime(this.bestLap)}` + (nw ? '，刷新纪录！' : b ? `（纪录 ${fmtTime(b)}）` : ''); $('bAgain').textContent = this.online ? '回大厅' : '再来一局'; $('bLeave').textContent = '回车库'; $('mPause').hidden = true; $('mEnd').hidden = false; this.results();
  }
  results() { const R = this.race, l = $('rl'); l.textContent = ''; if (R.du) { duelBoard(R).forEach(({ a, r }, i) => { const li = document.createElement('li'); if (a === R.my) li.className = 'me'; const b = document.createElement('b'), n = document.createElement('span'), e = document.createElement('em'); b.textContent = i + 1; n.textContent = a.nm + (r ? r.why === 'bust' ? ' · 被捕' : ' · 逃脱' : ''); e.textContent = r ? '¥' + r.loot.toLocaleString('en-US') : '—'; li.append(b, n, e); l.append(li); }); return; } const f = R.order[0]; R.order.forEach((a, i) => { const li = document.createElement('li'); if (a === R.my) li.className = 'me'; const b = document.createElement('b'), n = document.createElement('span'), e = document.createElement('em'); b.textContent = i + 1; n.textContent = a.nm; e.textContent = a.fin ? (i && f.fin ? '+' + (a.fin - f.fin).toFixed(2) : fmtTime(a.fin)) : '还在跑'; li.append(b, n, e); l.append(li); }); }
}
const T_dark = (g, k) => (g.race.T.tunnel[Math.floor(k.s) % g.race.T.N] ? 0.25 : 0);

const boot = () => { if (!T3) { $('cDesc').textContent = '3D 引擎没加载出来，检查网络后刷新页面'; return; } let g; try { g = new Game(); } catch (e) { $('cDesc').textContent = '这台设备打不开 3D 画面（需要 WebGL2）'; console.error(e); return; } window.__game = g; g.init().catch(e => { $('cDesc').textContent = '启动失败：' + e.message; console.error(e); }); };
boot();
