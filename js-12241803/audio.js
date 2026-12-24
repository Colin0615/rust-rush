// 全部声音现场合成，没有音频文件
import { clamp, rng } from './util.js';
const N = s => 440 * Math.pow(2, (s - 69) / 12);
const SONGS = {
  canyon: { bpm: 150, bass: [40, 0, 40, 43, 0, 40, 45, 0, 40, 0, 40, 43, 0, 47, 45, 43], prog: [0, 0, 3, -2], lead: 'twang', mel: [[64, 0, 0, 67, 0, 71, 0, 69, 0, 67, 0, 64, 0, 0, 62, 0], [64, 0, 0, 67, 0, 71, 0, 74, 0, 73, 0, 71, 0, 0, 0, 0], [76, 0, 74, 0, 71, 0, 0, 74, 0, 71, 0, 69, 0, 67, 0, 0], [66, 0, 0, 69, 0, 66, 0, 62, 0, 64, 0, 0, 0, 0, 0, 0]] },
  scrapcity: { bpm: 136, bass: [33, 33, 0, 33, 45, 0, 33, 0, 33, 33, 0, 33, 45, 0, 40, 43], prog: [0, -4, 3, -2], lead: 'saw', mel: [[69, 0, 72, 76, 0, 72, 79, 0, 76, 0, 72, 0, 69, 0, 71, 72], [77, 0, 0, 76, 0, 72, 0, 69, 0, 72, 0, 76, 0, 0, 0, 0], [79, 0, 76, 0, 79, 0, 83, 0, 81, 0, 79, 0, 76, 0, 74, 0], [74, 0, 0, 71, 0, 67, 0, 71, 0, 74, 0, 79, 0, 78, 0, 0]] },
  asahikawa: { bpm: 146, sleigh: true, bass: [43, 0, 50, 0, 43, 0, 50, 0, 43, 0, 50, 0, 43, 0, 47, 50], prog: [0, 2, 5, -5], lead: 'bell', mel: [[79, 0, 0, 83, 0, 86, 0, 83, 0, 88, 0, 86, 0, 83, 0, 0], [81, 0, 0, 84, 0, 88, 0, 84, 0, 83, 0, 81, 0, 0, 0, 0], [84, 0, 83, 0, 84, 0, 88, 0, 91, 0, 88, 0, 86, 0, 84, 0], [86, 0, 0, 81, 0, 81, 0, 78, 0, 81, 0, 86, 0, 0, 0, 0]] },
  frost: { bpm: 160, bass: [38, 0, 38, 0, 45, 0, 38, 0, 41, 0, 41, 0, 43, 0, 45, 0], prog: [0, 0, 5, -2], lead: 'bell', mel: [[74, 0, 77, 0, 81, 0, 0, 79, 0, 77, 0, 74, 0, 72, 0, 0], [74, 0, 77, 0, 81, 0, 84, 0, 83, 0, 81, 0, 0, 0, 0, 0], [79, 0, 0, 83, 0, 86, 0, 83, 0, 79, 0, 76, 0, 79, 0, 0], [84, 0, 83, 0, 79, 0, 76, 0, 72, 0, 74, 0, 0, 0, 0, 0]] },
};
export class Audio {
  constructor() { this.on = true; this.mus = true; this.ctx = null; this.song = null; this.next = 0; this.step = 0; this.fast = 1; }
  start() { // 必须在手势里调用
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; let c; try { c = this.ctx = new C(); } catch { return; } c.resume && c.resume().catch(() => {});
    this.out = c.createDynamicsCompressor(); this.out.connect(c.destination); this.sfx = c.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.out); this.mg = c.createGain(); this.mg.gain.value = 0.34; this.mg.connect(this.out);
    const b = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 拨弦（Karplus-Strong）：A3 样本，变速播放
    const L = c.sampleRate * 1.3 | 0, k = this.pluck = c.createBuffer(1, L, c.sampleRate), q = k.getChannelData(0), P = Math.round(c.sampleRate / 220), r = rng(9); for (let i = 0; i < P; i++) q[i] = r() * 2 - 1; for (let i = P; i < L; i++) q[i] = (q[i - P] + q[i - P + 1 > 0 ? i - P + 1 : 0]) * 0.498; for (let i = 0; i < L; i++) q[i] *= Math.min(1, (L - i) / 4000);
    // 引擎
    const e = this.eng = {}; e.g = c.createGain(); e.g.gain.value = 0; e.f = c.createBiquadFilter(); e.f.type = 'lowpass'; e.f.frequency.value = 700; e.a = c.createOscillator(); e.a.type = 'sawtooth'; e.b = c.createOscillator(); e.b.type = 'square'; const m = c.createGain(); m.gain.value = 0.55; e.a.connect(e.f); e.b.connect(m); m.connect(e.f); e.f.connect(e.g); e.g.connect(this.sfx); e.a.start(); e.b.start();
    const loop = (type, f, Q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = Q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.sfx); s.start(); return { g, f: fl }; };
    this.skid = loop('bandpass', 1700, 3); this.jet = loop('bandpass', 700, 0.8); this.wind = loop('highpass', 2500, 0.3); this.siren = {}; const s = c.createOscillator(), sg = c.createGain(); s.type = 'square'; sg.gain.value = 0; s.connect(sg); sg.connect(this.sfx); s.start(); this.siren = { s, g: sg };
  }
  mute(sfx, mus) { this.on = sfx; this.mus = mus; if (this.ctx) { this.sfx.gain.value = sfx ? 0.9 : 0; this.mg.gain.value = mus ? 0.34 : 0; } }
  engine(k, active, sirenD) {
    if (!this.ctx) return; const t = this.ctx.currentTime, sp = Math.abs(k ? k.sp : 0), gear = Math.min(5, Math.floor(sp / 10)), fr = (sp - gear * 10) / 10, rpm = active ? 0.35 + (sp < 1 ? 0 : 0.18 * gear / 5 + 0.5 * clamp(fr, 0, 1.4)) : 0; const f = 46 + rpm * 118;
    const S = (p, v, c = 0.05) => p.setTargetAtTime(v, t, c); S(this.eng.a.frequency, f); S(this.eng.b.frequency, f * 0.503); S(this.eng.f.frequency, 350 + rpm * 1100 + (k && k.bT > 0 ? 900 : 0)); S(this.eng.g.gain, active ? 0.075 + (k.bT > 0 ? 0.03 : 0) : 0, 0.08);
    S(this.skid.g.gain, active && k.drift ? 0.13 + k.slip * 0.1 : 0, 0.04); S(this.skid.f.frequency, 1500 + (k ? k.slip * 900 : 0) + Math.sin(t * 40) * 120); S(this.jet.g.gain, active && (k.bT > 0 || k.rocket > 0) ? 0.3 : 0, 0.07); S(this.jet.f.frequency, 600 + (k && k.bP ? k.bP * 1500 : 0)); S(this.wind.g.gain, active ? clamp((sp - 25) / 60, 0, 1) * 0.05 : 0, 0.1);
    const on = active && sirenD < 90; S(this.siren.g.gain, on ? 0.05 * (1 - sirenD / 90) : 0, 0.1); S(this.siren.s.frequency, Math.sin(t * 7) > 0 ? 940 : 700, 0.02);
  }
  tone(f0, f1, d, type = 'square', v = 0.15, at = 0, dest) { if (!this.ctx || !this.on && !dest) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + d + 0.02); }
  hiss(f0, f1, d, v = 0.3, type = 'lowpass', at = 0) { if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = 1; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t, Math.random()); s.stop(t + d + 0.02); }
  play(n, v = 1) {
    switch (n) {
      case 'ui': this.tone(520, 780, 0.07, 'square', 0.08); break; case 'back': this.tone(520, 330, 0.08, 'square', 0.08); break;
      case 'count': this.tone(440, 440, 0.22, 'square', 0.16); break; case 'go': this.tone(880, 880, 0.5, 'square', 0.18); this.tone(1318, 1318, 0.5, 'square', 0.1); break;
      case 'lvl': this.tone(500 + v * 230, 900 + v * 300, 0.12, 'triangle', 0.22); break; case 'mini': this.hiss(900, 3200, 0.3, 0.3, 'bandpass'); break;
      case 'spray': this.hiss(1400, 5200, 0.34, 0.45, 'bandpass'); this.tone(700, 1500, 0.12, 'square', 0.1); break; case 'nitro': this.hiss(300, 2600, 0.8, 0.6, 'bandpass'); this.tone(90, 45, 0.5, 'sawtooth', 0.3); break;
      case 'can': this.tone(660, 660, 0.08, 'square', 0.1); this.tone(990, 990, 0.16, 'square', 0.1, 0.08); break; case 'bolt': this.tone(1320, 1760, 0.07, 'triangle', 0.16); break;
      case 'box': this.hiss(3500, 700, 0.18, 0.3); this.tone(300, 900, 0.14, 'square', 0.1); break; case 'got': this.tone(784, 784, 0.08, 'square', 0.1); this.tone(1175, 1175, 0.2, 'square', 0.1, 0.09); break; case 'roll': this.tone(900 + Math.random() * 500, 900, 0.03, 'square', 0.05); break;
      case 'hit': this.hiss(2400, 180, 0.45, 0.7); this.tone(240, 50, 0.4, 'sawtooth', 0.28); break; case 'boom': this.hiss(900, 60, 0.8, 0.8 * v); this.tone(120, 32, 0.7, 'sine', 0.5 * v); break; case 'bump': this.hiss(1200, 200, 0.14, 0.4); this.tone(150, 60, 0.12, 'square', 0.16); break;
      case 'wall': this.hiss(3000, 600, 0.2, 0.32, 'bandpass'); break; case 'land': this.hiss(700, 120, 0.2, 0.4); break; case 'hop': this.tone(260, 420, 0.09, 'triangle', 0.16); break;
      case 'block': this.tone(1500, 500, 0.3, 'triangle', 0.25); break; case 'emp': this.tone(1800, 90, 0.6, 'sawtooth', 0.16); this.hiss(6000, 900, 0.4, 0.2, 'highpass'); break; case 'throw': this.hiss(800, 2400, 0.2, 0.25, 'bandpass'); break; case 'saw': this.tone(700, 1500, 0.35, 'sawtooth', 0.1); break;
      case 'warn': this.tone(1250, 1250, 0.07, 'square', 0.1); break; case 'near': this.hiss(500, 3800, 0.22, 0.35, 'bandpass'); break; case 'trick': this.tone(500, 1400, 0.25, 'triangle', 0.18); break; case 'mash': this.tone(200 + Math.random() * 90, 420, 0.06, 'square', 0.1); break;
      case 'lap': [659, 784, 988].forEach((f, i) => this.tone(f, f, 0.12, 'square', 0.1, i * 0.09)); break; case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, f, 0.18, 'square', 0.12, i * 0.13)); break; case 'lose': [392, 370, 349, 262].forEach((f, i) => this.tone(f, f, 0.2, 'square', 0.1, i * 0.17)); break; case 'fall': this.tone(900, 120, 0.8, 'triangle', 0.2); break;
    }
  }
  music(id) { this.song = id ? SONGS[id] : null; this.step = 0; this.next = this.ctx ? this.ctx.currentTime + 0.1 : 0; this.fast = 1; }
  tick() {
    const c = this.ctx, S = this.song; if (!c || !S || !this.mus || c.state !== 'running') return; const now = c.currentTime; if (this.next < now - 0.3) this.next = now + 0.05; const sx = 60 / (S.bpm * this.fast) / 4;
    while (this.next < now + 0.18) {
      const t = this.next - now, i = this.step % 16, bar = Math.floor(this.step / 16), pr = S.prog[bar % 4], g = this.mg;
      if (i % 8 === 0 || (bar % 4 === 3 && i === 14)) this.tone(130, 42, 0.16, 'sine', 0.75, t, g); if (i % 8 === 4) this.drum(t, 1900, 0.13, 0.42); if (S.sleigh && i % 4 !== 1) this.drum(t, 9500, 0.05, i % 4 === 0 ? 0.26 : 0.13); if (i % 2 === 0) this.drum(t, 7500, 0.035, i % 4 === 2 ? 0.2 : 0.1);
      const b = S.bass[i]; if (b) this.tone(N(b + pr), N(b + pr) * 0.995, sx * 1.6, 'sawtooth', 0.26, t, g);
      if (bar % 8 >= 2) { const m = S.mel[bar % 4][i]; if (m) this.lead(S.lead, m, t); } if (i % 4 === 2) this.chop(S, 52 + pr + (S.bass[0] % 12) - 4, t, sx);
      this.next += sx; this.step++;
    }
  }
  drum(at, f, d, v) { const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = f > 4000 ? 'highpass' : 'bandpass'; fl.frequency.value = f; fl.Q.value = 0.6; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(fl); fl.connect(g); g.connect(this.mg); s.start(t, Math.random()); s.stop(t + d + 0.02); }
  lead(k, m, at) { if (k === 'twang') { this.str(m, at, 0.55); } else if (k === 'bell') { this.tone(N(m), N(m), 0.35, 'triangle', 0.24, at, this.mg); this.tone(N(m) * 2.01, N(m) * 2, 0.16, 'sine', 0.12, at, this.mg); } else { this.tone(N(m), N(m), 0.2, 'sawtooth', 0.11, at, this.mg); this.tone(N(m) * 1.006, N(m) * 1.006, 0.24, 'square', 0.07, at, this.mg); } }
  chop(S, m, at, sx) { for (const o of [0, 7, 12]) this.str(m + o, at, 0.16, sx * 1.4); }
  str(m, at, v, d = 0.5) { const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.pluck; s.playbackRate.value = N(m) / 220; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(g); g.connect(this.mg); s.start(t); s.stop(t + d + 0.02); }
}
