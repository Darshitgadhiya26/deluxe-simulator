/** Music made on the spot: a quiet flute in the background, and dayro tunes on the shop radio. Every melody here is new. */
export interface Tune { id: number; gu: string; hi: string; en: string }
interface Song extends Tune { beat: number; root: number; scale: number[]; lines: number[][]; form: number[] }
// Degrees of the scale, one per half beat. 99 holds the note, 98 is a rest.
const _ = 99, R = 98;
const SONGS: Song[] = [
  { id: 1, gu: 'દાયરો 1: મોજે દરિયા', hi: 'डायरो 1: मौजे दरिया', en: 'Dayro 1: Moje Dariya', beat: 0.30, root: 277.2, scale: [0, 2, 4, 5, 7, 9, 10], form: [0, 0, 1, 0, 2, 2, 1, 0], lines: [[4, _, 5, 4, 3, _, 2, _, 3, 4, 3, 2, 1, _, R, 1], [6, _, 6, 7, 8, _, 7, 6, 5, _, 6, 5, 4, _, R, 4], [8, _, 9, 8, 7, _, 6, _, 7, 8, 7, 6, 5, 4, 5, _]] },
  { id: 2, gu: 'દાયરો 2: ગિરનારી ઘડો', hi: 'डायरो 2: गिरनारी घड़ो', en: 'Dayro 2: Girnari Ghado', beat: 0.235, root: 311.1, scale: [0, 2, 3, 5, 7, 9, 10], form: [0, 1, 0, 1, 2, 3, 0, 1], lines: [[0, 2, 4, 4, 4, 5, 4, 3, 2, 3, 4, _, 2, _, 0, R], [2, 3, 4, 4, 6, 5, 4, 5, 4, 3, 2, 1, 0, _, _, R], [7, _, 7, 8, 7, 6, 5, _, 6, 7, 6, 5, 4, _, R, 4], [5, 5, 6, 5, 4, 3, 4, _, 3, 2, 1, 2, 0, _, _, R]] },
  { id: 3, gu: 'દાયરો 3: સોરઠની સાંજ', hi: 'डायरो 3: सोरठ की साँझ', en: 'Dayro 3: Sorath Evening', beat: 0.40, root: 246.9, scale: [0, 1, 4, 5, 7, 8, 11], form: [0, 1, 2, 1, 0, 1, 3, 1], lines: [[0, _, _, 2, 3, _, 2, _, 4, _, 3, 2, 1, _, 0, _], [2, _, 3, 4, 5, _, 4, _, 3, 2, 1, _, 0, _, _, R], [4, _, _, 5, 6, _, 7, _, 7, 8, 7, 6, 5, _, 4, _], [7, _, 9, 8, 7, _, 6, 5, 4, _, 5, 4, 2, _, 1, 0]] },
];
const OWN: Tune = { id: 9, gu: 'તમારું ગીત', hi: 'आपका गाना', en: 'Your song' };

export class Music {
  private bg: GainNode; private radio: GainNode; private master: GainNode; private bgLevel = 0.6; private on: Tune | null = null; private dark = false; private next = 0; private bar = 0; private bgNext = 0; private deg = 4; private song: AudioBuffer | null = null; private src: AudioBufferSourceNode | null = null; private duckTill = 0; private wet: ConvolverNode;
  constructor(private c: AudioContext, out: AudioNode, private noise: AudioBuffer) {
    const G = (v: number) => { const g = c.createGain(); g.gain.value = v; return g; }; this.master = G(1); this.master.connect(out); this.bg = G(0); this.radio = G(0);
    // a soft room for the flute
    const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); } this.wet = c.createConvolver(); this.wet.buffer = ir; const w = G(0.35); this.bg.connect(this.master); this.bg.connect(this.wet); this.wet.connect(w).connect(this.master);
    // the radio is a small box with a small speaker
    const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), pk = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 230; lp.type = 'lowpass'; lp.frequency.value = 4600; pk.type = 'peaking'; pk.frequency.value = 1300; pk.gain.value = 4; this.radio.connect(hp).connect(pk).connect(lp).connect(this.master); this.bgNext = c.currentTime + 1; this.mix();
  }
  level(v: number) { this.bgLevel = v; this.mix(); }
  private mix() { const t = this.c.currentTime, d = t < this.duckTill ? 0.42 : 1, v = this.bgLevel; this.bg.gain.setTargetAtTime(this.on || this.dark ? (this.dark ? 0.1 * v : 0) : 0.17 * v * d, t, 0.25); this.radio.gain.setTargetAtTime(this.on && !this.dark ? 0.8 * v * d : 0, t, 0.12); }
  /** Quieter while somebody is speaking. */
  duck(secs: number) { this.duckTill = this.c.currentTime + secs; this.mix(); }
  power(on: boolean) { this.dark = !on; this.mix(); }
  get playing() { return this.on; }
  own(b: AudioBuffer, play = false) { this.song = b; if (play) { this.stop(); this.on = OWN; this.startOwn(); this.mix(); } }
  turn(): Tune | null { const list: Tune[] = [...SONGS, ...(this.song ? [OWN] : [])], i = this.on ? list.findIndex(s => s.id === this.on!.id) : -1; this.stop(); this.on = list[i + 1] ?? null; this.bar = 0; this.next = this.c.currentTime + 0.35; this.static(); if (this.on === OWN) this.startOwn(); this.mix(); return this.on; }
  private before: Tune | null = null;
  /** The wedding plays its own dayro; afterwards the radio goes back to what it was playing. */
  party(on: boolean) { if (on) this.before = this.on; this.stop(); this.on = on ? SONGS[1] ?? SONGS[0]! : this.before; this.bar = on ? 8 : 0; this.next = this.c.currentTime + 0.15; if (this.on === OWN) this.startOwn(); this.mix(); }
  private stop() { try { this.src?.stop(); } catch { /* over */ } this.src = null; }
  private startOwn() { const s = this.c.createBufferSource(); s.buffer = this.song; s.loop = true; const g = this.c.createGain(); g.gain.value = 3.2; s.connect(g).connect(this.radio); s.start(); this.src = s; }
  private static() { const s = this.c.createBufferSource(), g = this.c.createGain(), t = this.c.currentTime; s.buffer = this.noise; g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35); s.connect(g).connect(this.radio); s.start(); s.stop(t + 0.4); }

  update() { const t = this.c.currentTime; if (this.duckTill && t > this.duckTill) { this.duckTill = 0; this.mix(); } if (this.on && this.on !== OWN) while (t > this.next - 0.4) { if (t > this.next + 0.5) this.next = t + 0.05; this.dayro(this.on as Song); } if (!this.on) { if (t > this.bgNext - 0.4) { if (t > this.bgNext + 1) this.bgNext = t + 0.05; this.flute(); } } else this.bgNext = t + 1.5; }

  // ---------- instruments
  private env(to: AudioNode, t: number, v: number, a: number, hold: number, r: number) { const g = this.c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r); g.connect(to); return g; }
  private osc(type: OscillatorType, f: number, t: number, d: number, to: AudioNode, f1 = f, glide = 0.03) { const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + glide); o.connect(to); o.start(t); o.stop(t + d); return o; }
  private hit(f: number, q: number, t: number, v: number, d: number, to: AudioNode, type: BiquadFilterType = 'bandpass') { const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(); s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(this.env(to, t, v, 0.001, 0, d)); s.start(t, Math.random()); s.stop(t + d + 0.05); }
  /** dholak: low open stroke, high rim stroke, muted tap */
  private dha(t: number, v = 1) { this.osc('sine', 168, t, 0.4, this.env(this.radio, t, 0.85 * v, 0.002, 0.02, 0.28), 82, 0.09); this.hit(1100, 1.5, t, 0.3 * v, 0.03, this.radio); }
  private na(t: number, v = 1) { this.osc('triangle', 430, t, 0.18, this.env(this.radio, t, 0.42 * v, 0.001, 0, 0.12), 392); this.hit(2500, 3, t, 0.42 * v, 0.04, this.radio); }
  private ge(t: number, v = 1) { this.osc('sine', 104, t, 0.36, this.env(this.radio, t, 0.7 * v, 0.004, 0.03, 0.24), 148, 0.16); }
  private manjira(t: number, v = 1) { for (const [f, k] of [[5210, 1], [7340, 0.6], [9120, 0.35]] as const) this.osc('sine', f, t, 0.35, this.env(this.radio, t, 0.075 * v * k, 0.001, 0, 0.26)); }
  private clap(t: number, v = 1) { for (const o of [0, 0.011, 0.024]) this.hit(1500 + Math.random() * 500, 1.1, t + o, 0.32 * v, 0.055, this.radio); }
  /** harmonium: three reeds with a small shake */
  private reed(f: number, t: number, d: number, v: number, to: AudioNode) { const lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(5200, f * 5.5); lp.connect(this.env(to, t, v, 0.035, Math.max(0.01, d - 0.08), 0.07)); for (const [k, w, a] of [[1, 'sawtooth', 0], [2.004, 'square', 0], [0.4995, 'sawtooth', 0]] as const) { const g = this.c.createGain(); g.gain.value = k === 1 ? 0.5 : k > 1 ? 0.13 : 0.3; g.connect(lp); this.osc(w, f * k + a, t, d + 0.1, g); } }
  /** ektaro: one plucked string */
  private pluck(f: number, t: number, v: number, to: AudioNode, d = 0.7) { const lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 9, t); lp.frequency.exponentialRampToValueAtTime(f * 1.6, t + d * 0.6); lp.connect(this.env(to, t, v, 0.002, 0, d)); this.osc('sawtooth', f, t, d + 0.05, lp); this.osc('triangle', f * 2.001, t, d + 0.05, lp); }
  /** "હે…" from the men sitting round the singer */
  private hey(f: number, t: number, d: number, v: number) { for (const [m, k] of [[1, 1], [1.007, 0.8], [0.5, 0.7]] as const) { const g = this.env(this.radio, t, v * k, 0.07, d, 0.22), mix = this.c.createGain(); mix.connect(g); for (const [ff, q, a] of [[560, 7, 1], [1850, 10, 0.5], [2600, 12, 0.22]] as const) { const b = this.c.createBiquadFilter(), z = this.c.createGain(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; z.gain.value = a * 2.4; b.connect(z).connect(mix); const o = this.osc('sawtooth', f * m * 0.94, t, d + 0.4, b, f * m, 0.12); const lfo = this.c.createOscillator(), lg = this.c.createGain(); lfo.frequency.value = 5.4; lg.gain.value = f * 0.011; lfo.connect(lg).connect(o.frequency); lfo.start(t + 0.2); lfo.stop(t + d + 0.4); } } }

  private hz(s: Song, d: number) { const n = s.scale.length, o = Math.floor(d / n), k = ((d % n) + n) % n; return s.root * 2 ** (o + s.scale[k]! / 12); }
  /** One bar of eight beats: keherwa on the dholak, manjira, claps, drone, harmonium, and an answer on the ektaro. */
  private dayro(s: Song) {
    const B = s.beat, t0 = this.next, L = s.lines[s.form[this.bar % s.form.length]!]!, part = Math.floor(this.bar / s.form.length) % 3, fill = this.bar % 4 === 3, H = (x: number) => t0 + x * B; this.next = t0 + 8 * B;
    [[0, 'd'], [1, 'g'], [1.5, 'n'], [2, 'n'], [3, 'g'], [4, 'n'], [4.5, 'k'], [5, 'g'], [6, 'd'], [7, 'n'], ...(fill ? [[6.5, 'n'], [7.25, 'n'], [7.5, 'n'], [7.75, 'd']] : [[7.5, 'k']])].forEach(([x, k]) => { const t = H(x as number) + Math.random() * 0.006; if (k === 'd') this.dha(t); else if (k === 'g') this.ge(t, 0.8); else if (k === 'n') this.na(t, 0.85); else this.na(t, 0.4); });
    for (let i = 0; i < 8; i++) this.manjira(H(i + (i % 2 ? 0 : 0)), i % 2 ? 1 : 0.55); if (part) for (const x of [1, 3, 5, 7]) this.clap(H(x), 0.8);
    this.reed(s.root / 2, t0, 8 * B, 0.075, this.radio); this.reed((s.root / 2) * 1.5, t0, 8 * B, 0.045, this.radio); for (let i = 0; i < 4; i++) this.pluck(s.root / 2, H(i * 2), 0.2, this.radio, 0.6);
    for (let i = 0; i < 16; i++) { const d = L[i]!; if (d >= R) continue; let n = 1; while (L[i + n] === _) n++; const f = this.hz(s, d), t = H(i / 2), len = (n * B) / 2; this.reed(f, t, len * 0.96, 0.2, this.radio); if (part === 2) this.pluck(f * 2, t, 0.16, this.radio, 0.5); if (n > 2) this.reed(this.hz(s, d + 1), t + len * 0.45, 0.07, 0.12, this.radio); }
    if (this.bar % 8 === 7) this.hey(s.root * 1.5, H(6), B * 1.6, 0.3); if (this.bar % 8 === 3) this.hey(s.root, H(6.5), B * 1.1, 0.24); this.bar++;
  }
  /** Slow flute over a tanpura: wanders up and down a five-note scale and always comes home. */
  private flute() {
    const root = 293.7, S = [0, 2, 4, 7, 9], hz = (d: number) => root * 2 ** (Math.floor(d / 5) + S[((d % 5) + 5) % 5]! / 12), t0 = this.bgNext, n = 4 + ((Math.random() * 3) | 0); let t = t0 + 0.4;
    [0.75, 1, 1, 0.5].forEach((k, i) => this.pluck((root / 2) * k, t0 + i * 0.85, 0.34, this.bg, 2.6)); [0.75, 1, 1, 0.5].forEach((k, i) => this.pluck((root / 2) * k, t0 + 3.4 + i * 0.85, 0.3, this.bg, 2.6));
    for (let i = 0; i < n; i++) { const home = i === n - 1; this.deg = home ? (this.deg > 5 ? 5 : this.deg > 2 ? 3 : 0) : Math.max(0, Math.min(9, this.deg + [-2, -1, -1, 1, 1, 2][(Math.random() * 6) | 0]!)); const f = hz(this.deg), d = home ? 1.7 : [0.45, 0.7, 0.95][(Math.random() * 3) | 0]!, g = this.env(this.bg, t, 0.5, 0.09, d * 0.75, 0.3), o = this.osc('sine', f * 0.985, t, d + 0.5, g, f, 0.08), h = this.c.createGain(); h.gain.value = 0.16; h.connect(g); this.osc('triangle', f * 2, t, d + 0.5, h); const v = this.c.createOscillator(), vg = this.c.createGain(); v.frequency.value = 4.8; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.008, t + d); v.connect(vg).connect(o.frequency); v.start(t); v.stop(t + d + 0.5); this.hit(f * 2.2, 1.2, t, 0.05, 0.16, this.bg); t += d; }
    this.bgNext = t0 + 7 + Math.random() * 3;
  }
}
