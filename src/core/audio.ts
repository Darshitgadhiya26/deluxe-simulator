import { Music, type Tune } from './music';

const hash = (t: string) => { let h = 5381; for (const c of t) h = (Math.imul(h, 33) ^ c.codePointAt(0)!) >>> 0; return h.toString(16); };
/** Plays speech faster or slower without changing its pitch: short overlapping pieces, each placed where it fits the last one best. */
function stretch(c: AudioContext, b: AudioBuffer, speed: number): AudioBuffer {
  const x = b.getChannelData(0), R = b.sampleRate, N = Math.round(R * 0.032) & ~1, H = N / 2, S = Math.round(R * 0.009), n = Math.max(1, Math.floor((x.length - N - S) / (H * speed))), out = c.createBuffer(1, n * H + N, R), y = out.getChannelData(0); let at = 0;
  for (let k = 0; k < n; k++) {
    const want = Math.round(k * H * speed); let best = want;
    if (k) { let top = -Infinity; for (let s = Math.max(0, want - S); s <= want + S && s + N < x.length; s += 3) { let v = 0; for (let i = 0; i < H; i += 4) v += x[s + i]! * x[Math.min(x.length - 1, at + H + i)]!; if (v > top) { top = v; best = s; } } }
    for (let i = 0; i < N; i++) y[k * H + i]! += (x[best + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); at = best;
  }
  return out;
}
/** the short breath between two recordings, in seconds */
const GAP = 0.05;
/** Sound effects and music are made in the browser. Voices come from public/voice, one file per speaker, loaded when first needed. */
export class Audio {
  ctx?: AudioContext; private comp?: DynamicsCompressorNode; private out?: GainNode; private noise?: AudioBuffer; muted = false;
  private rub?: { g: GainNode; f: BiquadFilterNode }; private timer = 0; music?: Music;
  private packs = new Map<string, Promise<Record<string, string>>>(); private have: string[] = []; private clips = new Map<string, Promise<AudioBuffer>>(); private talk: AudioBufferSourceNode[] = []; private voiceG?: GainNode; private levels = { music: 0.6, voice: 1 }; private ownSong: AudioBuffer | null = null;

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx; this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; const comp = (this.comp = c.createDynamicsCompressor()); this.out.connect(comp).connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    // street bed: far traffic and wind
    const bed = this.loop(), lp = this.filter('lowpass', 260), g = this.gain(0.055); bed.connect(lp).connect(g).connect(this.out); const lfo = c.createOscillator(), lg = this.gain(0.02); lfo.frequency.value = 0.07; lfo.connect(lg).connect(g.gain); lfo.start();
    const rs = this.loop(), rf = this.filter('bandpass', 2600, 0.7), rg = this.gain(0); rs.connect(rf).connect(rg).connect(this.out); this.rub = { g: rg, f: rf };
    this.voiceG = this.gain(this.levels.voice * 1.5); this.voiceG.connect(this.out); this.music = new Music(c, this.out, n); this.music.level(this.levels.music); if (this.ownSong) this.music.own(this.ownSong);
    void fetch('voice/voices.json').then(r => (r.ok ? r.json() : {}) as Promise<{ files: string[]; len: Record<string, number> }>).then((l: { files: string[]; len: Record<string, number> }) => { this.have = l.files ?? []; this.lens = l.len ?? {}; for (const k of ['dukandar', 'bhikhukaka']) void this.pack(k); }).catch(() => {});
  }
  setMuted(m: boolean) { this.muted = m; if (this.out && this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05); }
  /** 0 to 1 each */
  setLevels(music: number, voice: number, pace = 1) { this.pace = pace; this.levels = { music, voice }; this.music?.level(music); if (this.voiceG && this.ctx) this.voiceG.gain.setTargetAtTime(voice * 1.5, this.ctx.currentTime, 0.05); }
  /** The radio knob: the next dayro tune, the player's own song if there is one, then off. */
  turnRadio(): Tune | null { this.click(900); return this.music?.turn() ?? null; }
  /** Plays the player's own file on the shop radio. It never leaves the device. */
  async loadSong(f: File) { const c = this.ctx ?? new OfflineAudioContext(1, 1, 44100); this.ownSong = await c.decodeAudioData(await f.arrayBuffer()); this.music?.own(this.ownSong, true); }
  suspend(s: boolean) { if (this.ctx) void (s ? this.ctx.suspend() : this.ctx.resume()); }
  private pack(who: string) { const names = [who, who + '.adult'].filter(n => this.have.includes(n)); let p = this.packs.get(who); if (!p) { p = Promise.all(names.map(n => fetch(`voice/${n}.json`).then(r => r.json() as Promise<Record<string, string>>))).then(l => Object.assign({}, ...l) as Record<string, string>).catch(() => ({})); this.packs.set(who, p); } return p; }
  private lens: Record<string, number> = {};
  /** How long a sentence takes to say, in seconds. 0 when there is no voice or it is switched off. */
  voiceLen(who: string, text: string | string[]) { if (this.muted || this.levels.voice <= 0 || !this.ctx) return 0; const l = (Array.isArray(text) ? text : [text]).map(t => (this.lens[who + hash(t)] ?? 0) / 10 / this.pace).filter(x => x); return l.reduce((a, x) => a + x + GAP, -GAP * +(l.length > 0)); }
  /** Fetches a speaker's voice early, so that the first word is not late. */
  warm(who: string) { if (this.ctx && this.levels.voice > 0) void this.pack(who); }
  /** Says a sentence if a voice exists for it. A list of texts is said one after another without a stop. */
  voice(who: string, text: string | string[]) {
    this.hush(); const c = this.ctx; if (!c || this.muted || this.levels.voice <= 0) return; const turn = ++this.turn, all = (Array.isArray(text) ? text : [text]).map(t => this.clip(c, who, t).catch(() => null));
    void Promise.all(all).then(l => { if (turn !== this.turn || this.muted) return; let at = c.currentTime, sum = 0; for (const b of l) { if (!b) continue; const s = c.createBufferSource(); s.buffer = Math.abs(this.pace - 1) < 0.02 ? b : stretch(c, b, this.pace); s.connect(this.voiceG!); s.start(at + sum); this.talk.push(s); sum += b.duration / this.pace + GAP; } if (sum) this.music?.duck(sum); });
  }
  private clip(c: AudioContext, who: string, text: string): Promise<AudioBuffer> {
    const k = who + hash(text); let clip = this.clips.get(k); if (!clip) { clip = this.pack(who).then(p => { const d = p[hash(text)]; if (!d) throw new Error('no voice'); const s = atob(d), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return c.decodeAudioData(b.buffer); }); this.clips.set(k, clip); if (this.clips.size > 60) this.clips.delete(this.clips.keys().next().value!); }
    return clip;
  }
  private turn = 0; private pace = 1;
  /** Loads a speaker's sentences now. */
  async ready(who: string) { if (this.ctx) await this.pack(who).catch(() => {}); }
  hush() { this.turn++; for (const s of this.talk) try { s.stop(); } catch { /* already over */ } this.talk = []; }

  private gain(v: number) { const g = this.ctx!.createGain(); g.gain.value = v; return g; }
  private filter(t: BiquadFilterType, f: number, q = 0.7) { const b = this.ctx!.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; return b; }
  private loop() { const s = this.ctx!.createBufferSource(); s.buffer = this.noise!; s.loop = true; s.start(); return s; }
  private env(v: number, a: number, d: number, t = this.ctx!.currentTime) { const g = this.gain(0); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return g; }
  private burst(f: number, q: number, v: number, a: number, d: number, type: BiquadFilterType = 'bandpass', t = this.ctx?.currentTime ?? 0, to?: AudioNode) { if (!this.ctx) return; const s = this.ctx.createBufferSource(); s.buffer = this.noise!; const b = this.filter(type, f, q); s.connect(b).connect(this.env(v, a, d, t)).connect(to ?? this.out!); s.start(t, Math.random()); s.stop(t + a + d + 0.05); }
  private tone(f0: number, f1: number, v: number, a: number, d: number, type: OscillatorType = 'sine', t = this.ctx?.currentTime ?? 0, to?: AudioNode) { if (!this.ctx) return; const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d); o.connect(this.env(v, a, d, t)).connect(to ?? this.out!); o.start(t); o.stop(t + a + d + 0.05); }

  /** writing in the red book */
  pen() { const t = this.ctx?.currentTime ?? 0; for (let i = 0; i < 7; i++) this.burst(3600 + Math.random() * 2400, 1.8, 0.16, 0.02, 0.07, 'bandpass', t + i * 0.1 + Math.random() * 0.03); this.thudAt(t + 0.85); }
  private thudAt(t: number) { this.tone(130, 60, 0.4, 0.002, 0.13, 'sine', t); this.burst(700, 1, 0.3, 0.002, 0.07, 'lowpass', t); }
  /** people laughing and murmuring in the square */
  crowd() { const t = this.ctx?.currentTime ?? 0; for (let k = 0; k < 5; k++) { const f = 190 + Math.random() * 190, s = t + 0.7 + k * 0.17; for (let i = 0; i < 6; i++) this.tone(f * (1 + Math.random() * 0.12), f * 0.86, 0.045, 0.015, 0.09, 'sawtooth', s + i * 0.15); } this.burst(900, 0.6, 0.12, 0.4, 1.6, 'bandpass', t + 0.6); }
  /** hammer, saw and drill behind the shutter */
  work() { const t = this.ctx?.currentTime ?? 0; for (let i = 0; i < 7; i++) { this.tone(760, 420, 0.22, 0.001, 0.06, 'square', t + 0.35 + i * 0.24); this.burst(2200, 1.6, 0.4, 0.001, 0.05, 'bandpass', t + 0.35 + i * 0.24); } for (let i = 0; i < 3; i++) this.burst(3400, 2.2, 0.22, 0.08, 0.26, 'bandpass', t + 0.5 + i * 0.5); this.tone(150, 190, 0.07, 0.1, 0.7, 'sawtooth', t + 1.3); }
  /** the new shop opens: a small tune and firecrackers */
  fanfare() { const t = this.ctx?.currentTime ?? 0; [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { this.tone(f, f, 0.15, 0.006, 0.26, 'triangle', t + i * 0.13); this.tone(f / 2, f / 2, 0.08, 0.006, 0.24, 'sawtooth', t + i * 0.13); }); for (let i = 0; i < 46; i++) { const s = t + 0.7 + Math.random() * 3.4; this.burst(1500 + Math.random() * 3200, 0.8, 0.12 + Math.random() * 0.25, 0.001, 0.05, 'bandpass', s); } }
  /** a wedding band: the radio's dayro, louder and in the open */
  party(on: boolean) { this.music?.party(on); }
  /** the customer's phone has read the code */
  beep() { const t = this.ctx?.currentTime ?? 0; this.tone(1750, 1750, 0.13, 0.002, 0.07, 'sine', t); this.tone(2330, 2330, 0.13, 0.002, 0.1, 'sine', t + 0.09); }
  /** the sound box, just before it speaks */
  paid() { const t = this.ctx?.currentTime ?? 0; [784, 1175, 988, 1568].forEach((f, i) => { this.tone(f, f, 0.13, 0.004, 0.24, 'triangle', t + i * 0.085); this.tone(f * 2, f * 2, 0.035, 0.004, 0.16, 'sine', t + i * 0.085); }); }

  click(f = 700) { this.tone(f, f * 0.6, 0.12, 0.002, 0.05, 'triangle'); }
  cut(good: boolean) { this.burst(good ? 3400 : 1500, 1.2, 0.75, 0.001, 0.045); this.tone(good ? 240 : 150, 90, 0.5, 0.001, 0.07, 'triangle'); this.burst(6200, 3, 0.25, 0.001, 0.09); if (good) this.tone(2900, 2500, 0.05, 0.001, 0.16); }
  drop(n = 5) { if (!this.ctx) return; for (let i = 0; i < n; i++) this.burst(2300 + Math.random() * 2600, 6, 0.16, 0.001, 0.03, 'bandpass', this.ctx.currentTime + Math.random() * 0.12); }
  squeeze() { this.burst(900 + Math.random() * 300, 2.5, 0.06, 0.02, 0.09); }
  pinch() { this.burst(4800, 1.4, 0.14, 0.02, 0.13, 'highpass'); }
  rubbing(speed: number) { if (!this.rub || !this.ctx) return; const t = this.ctx.currentTime, s = Math.min(1, speed); this.rub.g.gain.setTargetAtTime(s * 0.3, t, 0.03); this.rub.f.frequency.setTargetAtTime(1500 + s * 3300, t, 0.04); if (Math.random() < s * 0.4) this.burst(5200 + Math.random() * 3500, 5, 0.12 * s, 0.001, 0.02); }
  wrap() { for (let i = 0; i < 7; i++) this.burst(4200 + Math.random() * 3600, 2.5, 0.13, 0.004, 0.05, 'bandpass', (this.ctx?.currentTime ?? 0) + i * 0.035 + Math.random() * 0.02); }
  snap() { this.tone(950, 180, 0.5, 0.001, 0.07, 'square'); this.burst(3800, 1, 0.55, 0.001, 0.045); }
  ice() { for (let i = 0; i < 4; i++) this.tone(3200 + Math.random() * 1800, 2600, 0.07, 0.001, 0.09, 'triangle', (this.ctx?.currentTime ?? 0) + i * 0.035 + Math.random() * 0.02); this.burst(5200, 3, 0.2, 0.001, 0.05); }
  psst() { this.burst(5200, 0.8, 0.5, 0.004, 0.16, 'highpass'); this.tone(620, 420, 0.25, 0.001, 0.04, 'square'); }
  thud() { this.tone(110, 48, 0.8, 0.002, 0.2, 'sine'); this.burst(500, 1, 0.4, 0.002, 0.1, 'lowpass'); }
  fizz() { this.tone(900, 240, 0.3, 0.001, 0.05, 'square'); this.burst(6500, 0.6, 0.35, 0.01, 0.55, 'highpass'); }
  lighter() { for (let i = 0; i < 3; i++) this.burst(4200, 2, 0.35, 0.001, 0.03, 'bandpass', (this.ctx?.currentTime ?? 0) + i * 0.02); this.burst(700, 0.7, 0.3, 0.08, 0.5, 'lowpass', (this.ctx?.currentTime ?? 0) + 0.08); }
  whoosh() { this.burst(520, 0.8, 0.6, 0.25, 0.9, 'lowpass'); this.burst(1800, 0.6, 0.18, 0.3, 0.8); }
  ring() { const t = this.ctx?.currentTime ?? 0; for (const o of [0, 0.5]) for (let i = 0; i < 8; i++) this.tone(i % 2 ? 1180 : 940, i % 2 ? 1180 : 940, 0.07, 0.003, 0.045, 'sine', t + o + i * 0.045); }
  bike(near = 1) { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i < 46; i++) { const u = i / 46; this.tone(74 + Math.sin(u * 3.1) * 16, 52, 0.11 * near * Math.sin(u * Math.PI), 0.004, 0.05, 'sawtooth', t + u * 3.6); } }
  /** Power cut: the hum dies and the radio stops. */
  foot(soft = false) { this.burst(soft ? 420 : 620, 0.9, soft ? 0.1 : 0.16, 0.004, 0.07, 'bandpass'); this.burst(3000 + Math.random() * 900, 1.2, 0.05, 0.006, 0.05); }
  splash() { const t = this.ctx?.currentTime ?? 0; this.burst(900, 0.6, 0.5, 0.05, 0.55, 'bandpass', t); this.burst(3800, 0.7, 0.35, 0.03, 0.4, 'bandpass', t + 0.05); for (let i = 0; i < 9; i++) this.tone(900 + Math.random() * 900, 500, 0.05, 0.002, 0.05, 'sine', t + 0.25 + Math.random() * 0.5); }
  sip() { const t = this.ctx?.currentTime ?? 0; for (const o of [0, 0.75]) this.burst(2600, 2.4, 0.22, 0.22, 0.12, 'bandpass', t + o); this.tone(170, 120, 0.1, 0.05, 0.35, 'sine', t + 1.3); }
  moo() { const t = this.ctx?.currentTime ?? 0; this.tone(150, 118, 0.16, 0.18, 1.0, 'sawtooth', t); this.tone(226, 176, 0.07, 0.2, 0.9, 'triangle', t); }
  bell() { const t = this.ctx?.currentTime ?? 0; for (const [f, v] of [[620, 0.2], [1245, 0.12], [1870, 0.07], [2660, 0.04]] as const) this.tone(f, f * 0.998, v, 0.002, 2.4, 'sine', t); }
  stampIt() { this.tone(140, 60, 0.5, 0.002, 0.12, 'triangle'); this.burst(700, 1, 0.4, 0.001, 0.06); }
  photo() { const t = this.ctx?.currentTime ?? 0; this.burst(3600, 1.4, 0.4, 0.001, 0.03, 'bandpass', t); this.burst(2400, 1.4, 0.35, 0.001, 0.04, 'bandpass', t + 0.09); }
  /** Everything that is heard, for a recording. */
  tap(): MediaStreamAudioDestinationNode | null { if (!this.ctx || !this.comp) return null; const d = this.ctx.createMediaStreamDestination(); this.comp.connect(d); return d; }
  untap(d: AudioNode) { try { this.comp?.disconnect(d); } catch { /* already gone */ } }
  power(on: boolean) { const t = this.ctx?.currentTime ?? 0; if (on) { this.click(500); this.tone(50, 100, 0.12, 0.3, 0.5, 'sawtooth'); } else { this.click(300); this.tone(120, 34, 0.35, 0.01, 0.9, 'sawtooth', t + 0.02); } this.music?.power(on); }
  coin() { const t = this.ctx?.currentTime ?? 0; [2450, 3700, 5350].forEach((f, i) => this.tone(f, f * 0.99, 0.08 / (i + 1), 0.001, 0.28, 'sine', t + i * 0.006)); }
  note() { this.burst(3000, 0.8, 0.2, 0.01, 0.08); this.burst(5200, 1, 0.12, 0.01, 0.06, 'bandpass', (this.ctx?.currentTime ?? 0) + 0.05); }
  drawer() { this.burst(420, 1.5, 0.45, 0.02, 0.13); this.tone(150, 80, 0.3, 0.002, 0.12, 'triangle', (this.ctx?.currentTime ?? 0) + 0.12); this.coin(); }
  good() { const t = this.ctx?.currentTime ?? 0; [523, 659, 784, 1047].forEach((f, i) => { this.tone(f, f, 0.12, 0.005, 0.28, 'triangle', t + i * 0.075); }); }
  okay() { const t = this.ctx?.currentTime ?? 0; [440, 523].forEach((f, i) => this.tone(f, f, 0.1, 0.005, 0.2, 'triangle', t + i * 0.1)); }
  bad() { const t = this.ctx?.currentTime ?? 0; [300, 226].forEach((f, i) => this.tone(f, f * 0.92, 0.14, 0.005, 0.26, 'sawtooth', t + i * 0.16)); }
  honk(kind: 'bus' | 'chhakdo', near = 1) { const t = this.ctx?.currentTime ?? 0, v = 0.09 * near; if (kind === 'bus') for (const o of [0, 0.42]) { this.tone(311, 311, v, 0.02, 0.32, 'sawtooth', t + o); this.tone(392, 392, v, 0.02, 0.32, 'sawtooth', t + o); } else [0, 0.13, 0.26, 0.52].forEach((o, i) => this.tone(i % 2 ? 640 : 760, i % 2 ? 640 : 760, v, 0.005, 0.1, 'square', t + o)); this.burst(110, 1, 0.5 * near, 0.7, 2.2, 'lowpass', t + 0.2); }
  shutter() { for (let i = 0; i < 16; i++) this.burst(700 + Math.random() * 900, 1.6, 0.24, 0.002, 0.06, 'bandpass', (this.ctx?.currentTime ?? 0) + i * 0.055); this.tone(95, 50, 0.6, 0.002, 0.25, 'triangle', (this.ctx?.currentTime ?? 0) + 0.92); }

  update(dt: number, birds: number) {
    const c = this.ctx; if (!c || c.state !== 'running') return; this.music?.update();
    this.timer -= dt; if (this.timer < 0) { this.timer = 2 + Math.random() * 6; if (Math.random() < birds) { const f = 2300 + Math.random() * 1500, t = c.currentTime; for (let i = 0; i < 2 + Math.random() * 4; i++) this.tone(f + Math.random() * 300, f * 1.35, 0.018, 0.02, 0.07, 'sine', t + i * 0.13); if (Math.random() < 0.12) this.peacock(); } }
  }
  /** મેઆઉ! far away */
  private peacock() { const t = this.ctx!.currentTime + 0.8; for (const o of [0, 0.75]) { this.tone(720, 1180, 0.03, 0.12, 0.42, 'sawtooth', t + o); this.tone(1440, 2300, 0.012, 0.12, 0.4, 'sine', t + o); } }
}
