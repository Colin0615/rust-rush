// 存档、改装间、抽卡界面。G 是主程序（main.js 的 Game）
import { CARS, COLORS } from './kart.js';
import { RAR, DRAW, SLOTS, SKINS, ORNS, NOLO, newSave, cleanSave, cleanPlate, eqOf, loOf, fitBest, draw, partTxt, payRace, payDuel } from './shop.js';
import { duelBoard } from './modes.js';
import { ICON } from './icons.js';

const $ = id => document.getElementById(id), yen = n => '¥' + Math.round(n).toLocaleString('en-US'), hex = h => '#' + h.toString(16).padStart(6, '0');
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const star = s => '★'.repeat(s) + '☆'.repeat(3 - s), sprite = i => `background-position:${(i % 6) * 20}% ${Math.floor(i / 6) * 25}%`, SI = ['engine', 'turbo', 'tire', 'nitro', 'bump'];
const wait = ms => new Promise(r => setTimeout(r, ms));

export class Shop {
  constructor(G, { store, audio, cfg, lock }) { this.G = G; this.store = store; this.audio = audio; this.lock = lock; this.cfg = cfg; this.tab = null; this.slot = 0; this.pv = null; const id = store.get('pid', ''); this.P = this.load(id) || Object.assign(newSave(''), { car: cfg.car <= 3 ? cfg.car : 0, col: cfg.col, nick: cfg.nick }); this.vc = this.P.car; }
  // ——— 存档：每个玩家号一份，存在这台手机上；两台手机进同一个房间时互相备份 ———
  load(id) { if (!/^\d{1,6}$/.test(id || '')) return null; const s = this.store.get('sv.' + id, null); return s ? Object.assign(cleanSave(s, id), { uid: String(s.uid || '').slice(0, 12) }) : null; }
  put(s) { this.store.set('sv.' + s.id, s); }
  ids() { const l = []; try { for (let i = 0; i < localStorage.length; i++) { const m = /^rust\.sv\.(\d{1,6})$/.exec(localStorage.key(i)); if (m) l.push(m[1]); } } catch {} return l.map(i => this.load(i)).filter(Boolean).sort((a, b) => b.ts - a.ts); }
  persist() { const P = this.P; if (!P.id) return; P.ts = Date.now(); this.put(P); this.push(); }
  me() { const P = this.P; return { nm: P.nick || (P.id ? P.id + ' 号' : '车手'), car: P.car, col: P.col, lo: loOf(P, P.car), pid: P.id, sv: P.id && P.id !== '999' ? P : null }; }
  push() { const G = this.G; if (G.online && G.net && !G.race) { G.net.set(this.me()); G.netDirty = true; } }
  lo() { return loOf(this.P, this.P.car); }
  merge(sv) { // 对方手机上的存档：同一份就取新的；号码相同但不是同一份，不覆盖
    if (!sv || typeof sv !== 'object' || !/^\d{1,6}$/.test(sv.id || '') || sv.id === this.P.id || sv.id === '999') return; const mine = this.load(sv.id), n = Object.assign(cleanSave(sv, sv.id), { uid: String(sv.uid || '').slice(0, 12) }), fresh = q => !q.n && q.cars.length === 4; if (!mine || (mine.uid === n.uid ? n.ts > mine.ts : fresh(mine) && !fresh(n))) this.put(n);
  }
  enter(id, nick) {
    let s = this.load(id); const made = !s; if (made) { s = Object.assign(newSave(id), { uid: Math.random().toString(36).slice(2, 10), nick }); if (!this.P.id) { s.car = this.P.car; s.col = this.P.col; } if (id === '999' && this.G.par) s.cash = 500000; } else if (id === this.P.id) s.nick = nick;
    this.P = s; this.vc = s.car; this.store.set('pid', id); this.persist(); this.G.toast(made ? `${id} 号新车库，先给你 ${yen(s.cash)}` : `欢迎回来，${s.nick || id + ' 号'}`); return s;
  }
  can(quiet) { const G = this.G, ok = !this.lock || G.par || (G.online && G.net && G.net.ok); if (!ok && !quiet) G.toast('先进家长的房间，才能买车和抽卡', 3000); return ok; }

  // ——— 赛后发钱 ———
  award(R) { let n; if (R.du) { const q = duelBoard(R).find(x => x.a === R.my); n = payDuel(q && q.r ? q.r.loot : 0); } else n = payRace(R.racers < 2 ? 4 : R.my.rank, R.laps * 3 / R.T.def.laps); this.P.cash += n; this.persist(); $('ePay').hidden = false; $('ePay').innerHTML = `<b>+${yen(n)}</b><span>${this.P.nick || this.P.id + ' 号'}，现有 ${yen(this.P.cash)}</span>`; setTimeout(() => this.audio.play('cash'), 700); return n; }

  bind() {
    const on = (id, f) => $(id).addEventListener('click', () => { const a = this.audio; a.start(); a.mute(this.cfg.sfx, this.cfg.mus); a.play('ui'); f(); });
    on('bShop', () => this.open('part')); on('bDraw', () => this.open('draw')); on('lMod', () => this.open('part')); on('lDraw', () => this.open('draw')); on('lCar', () => this.open('car')); on('sWho', () => this.who(true)); on('sBack', () => this.close()); on('bWho', () => this.who(true)); on('bBuy', () => this.buy());
    $('sTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.audio.play('ui'); this.pv = null; this.sure = null; this.cv = this.P.car; this.tab = b.dataset.t; this.ui(); $('sBody').scrollTop = 0; });
    $('sBody').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) this.act(b.dataset.a.split(',')); });
    $('sBody').addEventListener('input', e => { if (e.target.id === 'plate') { this.P.plate = cleanPlate(e.target.value); clearTimeout(this.plT); this.plT = setTimeout(() => { this.persist(); this.show(); }, 500); } });
    $('mDraw').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) { this.skip = true; return; } this.audio.play('ui'); if (b.id === 'dOk') { $('mDraw').hidden = true; this.ui(); } else this.roll(this.last[0], this.last[1]); });
    on('iOk', () => { const v = $('iNum').value.trim(); if (!/^\d{1,6}$/.test(v)) { $('iMsg').textContent = '玩家号是 1 到 6 位数字'; return; } this.go(v, $('nick').value.trim().slice(0, 8)); }); on('iNo', () => ($('mId').hidden = true));
    $('iNum').addEventListener('input', () => { const s = this.load($('iNum').value.trim()); if (s) $('nick').value = s.nick; else if (this.P.id) $('nick').value = ''; }); $('iList').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.audio.play('ui'); const s = this.load(b.dataset.id); this.go(b.dataset.id, s ? s.nick : ''); } });
  }
  who(cancel) { $('mId').hidden = false; $('iNo').hidden = !cancel; $('iMsg').textContent = '每个号有自己的钱包和车库，下次自动进'; $('iNum').value = this.P.id; $('nick').value = this.P.nick || ''; const l = $('iList'), s = this.ids().slice(0, 4); l.textContent = ''; l.hidden = !s.length; for (const q of s) { const b = el('button', 'who' + (q.id === this.P.id ? ' on' : '')); b.dataset.id = q.id; b.append(el('b', '', q.id + ' 号'), el('span', '', q.nick || ''), el('em', '', yen(q.cash))); l.append(b); } }
  go(id, nick) { this.enter(id, nick); $('mId').hidden = true; this.cv = this.P.car; const G = this.G; if (this.tab) this.ui(); else if (G.scr === 'room') G.roomUi(); else G.garage(); }

  // ——— 买车 ———
  // 首页和房间里的车库共用；v 是哪台车
  buy(v = this.vc) {
    const P = this.P, c = CARS[v], re = () => (this.tab ? this.ui() : this.G.garage()); if (P.cars.includes(v) || !this.can()) return; if (P.cash < c.price) { this.G.toast(`还差 ${yen(c.price - P.cash)}，再跑几局`); return; }
    if (this.sure !== v) { this.sure = v; re(); clearTimeout(this.sureT); this.sureT = setTimeout(() => { this.sure = null; if (this.G.scr !== 'race') re(); }, 3000); return; }
    clearTimeout(this.sureT); this.sure = null; P.cash -= c.price; P.cars.push(v); P.car = this.vc = this.cv = v; this.persist(); this.audio.play('r3'); this.G.toast(`${c.name} 归你了！`); re(); this.G.pick = 1;
  }

  // ——— 改装间 ———
  open(t) { if (!this.can()) return; const G = this.G; if (!this.P.cars.includes(this.vc)) this.vc = this.P.car; this.cv = this.P.car; this.sure = null; this.tab = t; this.busyFlag(1); this.pv = null; $('home').hidden = $('room').hidden = true; $('shop').hidden = false; this.ui(); $('sBody').scrollTop = 0; const s = t === 'car' && $('sBody').querySelector('.sel'); if (s) $('sBody').scrollTop = Math.max(0, s.offsetTop - $('sBody').offsetTop - 60); }
  busyFlag(v) { const G = this.G; if (G.online && G.net && !G.race) { G.net.set(v ? { shp: 1, rdy: 0 } : { shp: 0 }); G.netDirty = true; } } // 告诉对方「在车库」
  close(silent) { if (!this.tab) return; this.tab = null; this.pv = null; this.sure = null; this.busyFlag(0); $('shop').hidden = $('mDraw').hidden = true; if (silent) return; const G = this.G; if (G.scr === 'room') { $('room').hidden = false; G.roomUi(); } else { $('home').hidden = false; G.garage(); } }
  show() { const P = this.P; if (this.tab === 'car') return this.G.showCars([{ car: this.cv, col: P.col, lo: P.cars.includes(this.cv) ? loOf(P, this.cv) : null }]); const l = loOf(P, P.car); if (this.pv) l[this.pv[0]] = this.pv[1]; this.G.showCars([{ car: P.car, col: P.col, lo: l }]); }
  act(a) {
    const P = this.P, E = eqOf(P, P.car), k = a[0], v = +a[1]; if (!this.can()) return; this.audio.play('ui');
    if (k === 'slot') { this.slot = v; return this.ui(); } if (k === 'draw') return this.roll(v, +a[2]);
    if (k === 'cv') { this.cv = v; this.sure = null; if (P.cars.includes(v)) { P.car = this.vc = v; this.persist(); } return this.ui(); } if (k === 'buy') { this.cv = v; this.buy(v); return this.ui(); }
    if (k === 'eq') E.p[this.slot] = E.p[this.slot] === v ? -1 : v; if (k === 'best') { fitBest(P, P.car); this.G.toast('最好的都装上了'); }
    if (k === 'col') { P.col = v; this.pv = null; }
    if (k === 'sk' || k === 'or') { const own = k === 'sk' ? P.sk : P.or; if (v < 0 || own.includes(v)) { E[k] = v; this.pv = null; } else { this.pv = [k === 'sk' ? 5 : 6, v + 1]; this.G.toast((k === 'sk' ? SKINS : ORNS)[v].n + '：先看看，还没抽到', 1600); } }
    this.persist(); this.ui();
  }
  ui() {
    const P = this.P, t = this.tab, B = $('sBody'), E = eqOf(P, P.car); if (!t) return; $('sCash').textContent = yen(P.cash); $('sCar').textContent = CARS[P.car].name; $('sHd').hidden = t === 'draw' || t === 'car'; $('sWho').children[0].textContent = (P.id || '?') + ' 号'; $('sWho').children[1].textContent = P.nick; $('sWho').children[1].hidden = !P.nick; for (const b of $('sTabs').children) b.setAttribute('aria-pressed', b.dataset.t === t); this.show(); const y = B.scrollTop; let h = '';
    if (t === 'car') CARS.forEach((c, i) => {
      const own = P.cars.includes(i), on = P.car === i, sel = this.cv === i; h += `<div class="part car${sel ? ' sel' : ''}" data-a="cv,${i}" style="--r:${own ? '#1aa79a' : '#b9ae98'}"><div><b>${c.name}</b><em>${c.driver}</em><p>${c.desc}</p>${sel ? `<div class="bars">${['极速', '加速', '操控', '吨位'].map((n, q) => `<div>${n}<i>${[1, 2, 3, 4, 5].map(v => `<b class="${v <= c.bars[q] ? 'on' : ''}"></b>`).join('')}</i></div>`).join('')}</div>` : ''}</div>${own ? `<button class="btn sm${on ? '' : ' alt'}" data-a="cv,${i}">${on ? '在开' : '开它'}</button>` : `<button class="btn sm buy${P.cash < c.price ? ' poor' : ''}" data-a="buy,${i}">${this.sure === i ? '确定买？' : yen(c.price)}</button>`}</div>`; });
    else if (t === 'part') {
      h = `<div class="slots">${SLOTS.map((s, i) => { const r = E.p[i]; return `<button data-a="slot,${i}" aria-pressed="${i === this.slot}" style="--r:${r < 0 ? '#d8cfbd' : RAR[r].c}"><i>${ICON[SI[i]]}</i>${s.n}<small>${r < 0 ? '没装' : '★'.repeat(P.parts['' + i + r])}</small></button>`; }).join('')}</div>`;
      const i = this.slot, S = SLOTS[i]; for (let r = 4; r >= 0; r--) { const s = P.parts['' + i + r] || 0, f = S.fx[r], on = E.p[i] === r; h += `<div class="part${s ? '' : ' no'}" style="--r:${RAR[r].c}"><i>${ICON[SI[i]]}</i><div><b>${S.it[r]}</b><em>${RAR[r].n}${s ? ' ' + star(s) : ''}</em><p>${partTxt(i, r, s || 1)}${f ? '，' + f[1] : ''}</p></div>${s ? `<button class="btn sm${on ? '' : ' alt'}" data-a="eq,${r}">${on ? '装着' : '装上'}</button>` : '<span>没抽到</span>'}</div>`; }
      h += '<button class="btn sm" data-a="best">一键装最好的</button>';
    } else if (t === 'skin' || t === 'orn') {
      const sk = t === 'skin', L = sk ? SKINS : ORNS, own = sk ? P.sk : P.or, k = sk ? 'sk' : 'or', cur = E[k], pv = this.pv ? this.pv[1] - 1 : null; if (sk) h += `<div class="sw">${COLORS.map((c, i) => `<button data-a="col,${i}" aria-label="${c.name}" aria-pressed="${i === P.col}" style="background:linear-gradient(115deg,${hex(c.a)} 62%,${hex(c.b)} 63%)"></button>`).join('')}</div>`; else h += `<div class="plr"><span>车牌</span><input id="plate" maxlength="6" placeholder="12-24" autocomplete="off" aria-label="车牌" value="${P.plate}"></div>`;
      h += `<div class="cells"><button class="cell" data-a="${k},-1" aria-pressed="${cur < 0 && pv == null}" style="--r:#fff"><span class="none">${sk ? '原厂漆' : '不装'}</span></button>${[...L.keys()].sort((a, b) => L[b].r - L[a].r).map(i => `<button class="cell${own.includes(i) ? '' : ' no'}" data-a="${k},${i}" aria-pressed="${pv != null ? pv === i : cur === i}" style="--r:${RAR[L[i].r].c}"><span class="spr" style="${sprite(sk ? i : 18 + i)}"></span><b>${L[i].n}</b><em>${RAR[L[i].r].n}</em></button>`).join('')}</div>`;
    } else { h += `<div class="odds">${RAR.map(r => `<span style="--r:${r.c}"><b>${r.n}</b>${r.p}%</span>`).join('')}</div>`; h += '<div class="boxes">'; for (const b of [0, 1]) {
      const c = P.cash, got = b ? P.sk.length + P.or.length : Object.keys(P.parts).length, all = b ? 27 : 25; h += `<div class="box b${b}"><div class="bh"><i>${b ? '<span class="spr" style="' + sprite(16) + '"></span>' : ICON.engine}</i><div><b>${b ? '皮肤箱' : '配件箱'}</b><em>已有 ${got}/${all}</em><p><u>${DRAW.rare - P.pity[b * 2]}</u> 抽内必出稀有以上</p><p><u>${DRAW.leg - P.pity[b * 2 + 1]}</u> 抽内必出传说</p></div></div><div class="row"><button class="btn alt sm" data-a="draw,${b},1"${c < DRAW.one ? ' disabled' : ''}>抽一次 ${yen(DRAW.one)}</button><button class="btn sm" data-a="draw,${b},10"${c < DRAW.ten ? ' disabled' : ''}>十连 ${yen(DRAW.ten)}</button></div></div>`;
      if (b) h += `</div><p class="note">重复的配件会升星，最多三星，每星效果多两成；满星的配件和重复的皮肤会退一点钱</p>`;
    } }
    B.innerHTML = h; B.scrollTop = y;
  }

  // ——— 抽卡：先扣钱、记账，再放动画 ———
  async roll(box, n) {
    const P = this.P, cost = n > 1 ? DRAW.ten : DRAW.one; if (this.busy || !this.can()) return; if (P.cash < cost) { this.G.toast(`还差 ${yen(cost - P.cash)}，再跑几局`); return; } P.cash -= cost; const l = Array.from({ length: n }, () => draw(P, box)); this.last = [box, n]; this.persist(); $('sCash').textContent = yen(P.cash);
    this.busy = true; this.skip = false; const M = $('mDraw'), g = $('dGrid'); g.textContent = ''; g.className = n > 1 ? 'ten' : 'one'; $('dBtn').style.visibility = 'hidden'; M.hidden = false; $('dAgain').textContent = n > 1 ? '再来十连' : '再抽一次';
    const cs = l.map((o, i) => { const c = el('div', 'gc'), a = el('div', 'gi'), bk = el('div', 'bk', '?'), f = el('div', 'fr'); c.style.setProperty('--r', RAR[o.r].c); c.style.animationDelay = i * 45 + 'ms'; const pic = el('i'); if (o.k === 'part') pic.innerHTML = ICON[SI[o.i]]; else pic.innerHTML = `<span class="spr" style="${sprite(o.k === 'skin' ? o.i : 18 + o.i)}"></span>`; f.append(el('em', '', RAR[o.r].n), pic, el('b', '', o.n)); if (n === 1) f.append(el('p', '', o.k === 'part' ? partTxt(o.i, o.r, o.s) + (SLOTS[o.i].fx[o.r] ? '，' + SLOTS[o.i].fx[o.r][1] : '') : o.k === 'skin' ? '皮肤，哪台车都能穿' : '车顶挂件')); f.append(el('u', o.back ? 'bk2' : '', o.new ? '新！' : o.up ? `升到 ${o.s} 星` : `重复，退 ${yen(o.back)}`)); a.append(bk, f); c.append(a); g.append(c); return c; });
    this.audio.play('stage'); const zz = async ms => { for (let q = 0; q < ms && !this.skip; q += 40) await wait(40); }; await zz(500 + n * 40);
    for (let i = 0; i < n; i++) { const r = l[i].r; if (M.hidden) break; if (r >= 3) { cs[i].classList.add('hot'); this.audio.play('charge', r); await zz(r === 4 ? 1100 : 550); } cs[i].classList.add('up', 'r' + r); this.audio.play(r > 1 ? 'r' + r : 'flip', r); if (r === 4) { M.classList.remove('boom'); void M.offsetWidth; M.classList.add('boom'); await zz(900); } else await zz(n > 1 ? 170 : 300); }
    this.busy = false; $('dBtn').style.visibility = ''; $('dAgain').disabled = P.cash < cost;
  }
}
export { NOLO, yen };
