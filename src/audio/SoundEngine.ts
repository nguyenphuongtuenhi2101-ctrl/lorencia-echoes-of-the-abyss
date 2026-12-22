export type SoundName =
  | 'ting' | 'loot' | 'whoosh' | 'whirl' | 'heavyHit' | 'magic' | 'evilSpirit' | 'bow' | 'pierce'
  | 'potion' | 'buff' | 'heal' | 'teleport' | 'hit' | 'hurt' | 'block' | 'levelup' | 'equip' | 'error'
  | 'enchant' | 'soulFail' | 'chaosTension' | 'chaosSuccess' | 'chaosExplosion' | 'monsterDeath' | 'roar' | 'ui';

const THROTTLE: Partial<Record<SoundName, number>> = {
  hit: 40, hurt: 110, whoosh: 55, bow: 35, magic: 70, block: 90, monsterDeath: 55, error: 280, ui: 35,
  heavyHit: 90, pierce: 80, roar: 600, levelup: 200, enchant: 100, soulFail: 100, ting: 65, loot: 65,
};

/** Fully procedural Web Audio synth. No samples, no external assets. */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private readonly lastPlayed = new Map<SoundName, number>();

  get isMuted(): boolean { return this.muted; }

  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new Ctor();
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.32;
      this.master.connect(this.ctx.destination);
      const length = Math.floor(this.ctx.sampleRate * 2);
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.32, t, 0.02);
    }
    return this.muted;
  }

  play(name: SoundName): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    const now = performance.now();
    const gap = THROTTLE[name] ?? 0;
    if (gap && now - (this.lastPlayed.get(name) ?? -1e9) < gap) return;
    this.lastPlayed.set(name, now);
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    switch (name) {
      case 'ting': this.jewelTing(); break;
      case 'loot': this.loot(); break;
      case 'whoosh': this.whoosh(); break;
      case 'whirl': this.whirl(); break;
      case 'heavyHit': this.heavyHit(); break;
      case 'magic': this.magic(); break;
      case 'evilSpirit': this.evilSpirit(); break;
      case 'bow': this.bow(); break;
      case 'pierce': this.pierce(); break;
      case 'potion': this.potion(); break;
      case 'buff': case 'heal': this.buff(); break;
      case 'teleport': this.teleport(); break;
      case 'hit': this.hit(); break;
      case 'hurt': this.hurt(); break;
      case 'block': this.block(); break;
      case 'levelup': this.levelUp(); break;
      case 'equip': this.equip(); break;
      case 'error': this.error(); break;
      case 'enchant': this.enchant(); break;
      case 'soulFail': this.soulFail(); break;
      case 'chaosTension': this.chaosTension(); break;
      case 'chaosSuccess': this.chaosSuccess(); break;
      case 'chaosExplosion': this.chaosExplosion(); break;
      case 'monsterDeath': this.monsterDeath(); break;
      case 'roar': this.roar(); break;
      case 'ui': this.uiClick(); break;
    }
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, peak: number, delay = 0): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + Math.min(0.025, dur * 0.22));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  private noise(dur: number, peak: number, f0: number, f1: number, type: BiquadFilterType = 'bandpass', q = 1, delay = 0): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noiseBuffer) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(20, f0), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + Math.min(0.015, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(master);
    src.start(t, Math.random() * 0.05, dur + 0.03);
  }

  private jewelTing(): void {
    const notes = [2093, 3136, 4186, 5588];
    for (let i = 0; i < 3; i++) {
      const f = notes[i];
      this.tone('sine', f, f * 1.004, 0.85 - i * 0.08, 0.3, i * 0.055);
      this.tone('triangle', f * 1.5, f * 1.5, 0.42, 0.12, i * 0.055);
    }
    this.tone('sine', notes[3], notes[3] * 0.998, 0.55, 0.15, 0.15);
    this.noise(0.12, 0.13, 6000, 9000, 'highpass', 0.7);
  }

  private loot(): void {
    this.tone('sine', 880, 900, 0.14, 0.18);
    this.tone('sine', 1320, 1340, 0.2, 0.15, 0.07);
  }

  private whoosh(): void {
    this.noise(0.24, 0.3, 420, 1900, 'bandpass', 1.4);
    this.noise(0.18, 0.16, 2400, 420, 'bandpass', 1.1, 0.06);
    this.tone('sine', 170, 65, 0.13, 0.1);
  }

  private whirl(): void {
    this.noise(0.55, 0.28, 280, 1600, 'bandpass', 2.2);
    this.noise(0.5, 0.2, 2200, 500, 'bandpass', 2.2, 0.12);
    this.tone('sawtooth', 95, 140, 0.5, 0.09);
    this.tone('triangle', 240, 520, 0.42, 0.08, 0.04);
  }

  private heavyHit(): void {
    this.tone('sine', 150, 42, 0.3, 0.5);
    this.tone('square', 85, 40, 0.15, 0.14);
    this.noise(0.22, 0.32, 700, 120, 'lowpass', 0.8);
  }

  private magic(): void {
    this.tone('triangle', 380, 960, 0.28, 0.22);
    this.tone('sine', 760, 1520, 0.32, 0.16, 0.03);
    this.noise(0.3, 0.15, 1800, 4600, 'bandpass', 2.4, 0.02);
    this.tone('sine', 1280, 640, 0.25, 0.08, 0.1);
  }

  private evilSpirit(): void {
    this.tone('sawtooth', 150, 55, 0.95, 0.2);
    this.tone('sine', 112, 82, 0.9, 0.24, 0.04);
    this.tone('sawtooth', 226, 122, 0.8, 0.08, 0.12);
    this.noise(0.9, 0.23, 480, 120, 'lowpass', 2.8);
    this.noise(0.75, 0.12, 900, 2600, 'bandpass', 4, 0.2);
  }

  private bow(): void {
    this.noise(0.09, 0.26, 1600, 3600, 'bandpass', 1.8);
    this.tone('triangle', 760, 260, 0.13, 0.2);
    this.tone('sine', 1320, 900, 0.07, 0.1, 0.01);
  }

  private pierce(): void {
    this.noise(0.1, 0.28, 1400, 4200, 'bandpass', 2);
    this.tone('triangle', 820, 240, 0.14, 0.24);
    this.tone('sine', 880, 2640, 0.32, 0.2, 0.03);
    this.tone('sawtooth', 440, 1320, 0.24, 0.07, 0.03);
  }

  private potion(): void {
    for (let i = 0; i < 2; i++) {
      const d = i * 0.13;
      this.tone('sine', 310, 150, 0.11, 0.24, d);
      this.tone('sine', 520, 240, 0.07, 0.1, d + 0.02);
      this.noise(0.09, 0.08, 300, 800, 'lowpass', 1.4, d);
    }
  }

  private buff(): void {
    [392, 523.25, 659.25, 783.99].forEach((f, i) => this.tone('triangle', f, f * 1.01, 0.55, 0.14, i * 0.07));
    this.noise(0.6, 0.08, 1200, 3800, 'bandpass', 2.5, 0.05);
  }

  private teleport(): void {
    this.tone('sine', 1700, 180, 0.24, 0.2);
    this.tone('triangle', 520, 1500, 0.2, 0.12, 0.04);
    this.noise(0.3, 0.2, 5000, 500, 'bandpass', 2.5);
  }

  private hit(): void {
    this.noise(0.065, 0.22, 950, 380, 'bandpass', 1.3);
    this.tone('sine', 150, 62, 0.08, 0.15);
  }

  private hurt(): void {
    this.tone('sawtooth', 190, 72, 0.22, 0.2);
    this.tone('sine', 110, 60, 0.2, 0.25);
    this.noise(0.16, 0.16, 540, 180, 'lowpass', 1.2);
  }

  private block(): void {
    this.tone('triangle', 170, 95, 0.1, 0.22);
    this.noise(0.06, 0.16, 1200, 700, 'bandpass', 3);
  }

  private levelUp(): void {
    [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.tone('triangle', f, f, 0.5, 0.2, i * 0.075);
      this.tone('sine', f * 2, f * 2, 0.32, 0.08, i * 0.075);
    });
    this.noise(0.8, 0.1, 2500, 7000, 'highpass', 0.8, 0.12);
  }

  private equip(): void {
    this.noise(0.07, 0.18, 2800, 1100, 'bandpass', 2.5);
    this.tone('triangle', 980, 720, 0.12, 0.15);
    this.tone('sine', 1960, 1560, 0.15, 0.07, 0.02);
  }

  private error(): void {
    this.tone('square', 180, 160, 0.09, 0.1);
    this.tone('square', 145, 130, 0.12, 0.09, 0.1);
  }

  private enchant(): void {
    [659.25, 830.6, 987.77, 1318.5].forEach((f, i) => this.tone('triangle', f, f, 0.38, 0.18, i * 0.06));
    this.tone('sine', 2637, 2637, 0.45, 0.11, 0.18);
    this.noise(0.48, 0.1, 3200, 6500, 'bandpass', 2.2, 0.05);
  }

  private soulFail(): void {
    this.tone('sawtooth', 330, 92, 0.45, 0.2);
    this.tone('sine', 180, 58, 0.5, 0.28, 0.03);
    this.noise(0.42, 0.2, 900, 190, 'lowpass', 1.2);
  }

  private chaosTension(): void {
    this.tone('sawtooth', 75, 235, 1.05, 0.16);
    this.tone('sine', 150, 470, 1.05, 0.12, 0.02);
    for (let i = 0; i < 7; i++) this.noise(0.09, 0.08 + i * 0.02, 420 + i * 80, 900 + i * 120, 'bandpass', 3, i * 0.14);
    this.tone('triangle', 600, 900, 0.22, 0.08, 0.85);
  }

  private chaosSuccess(): void {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      this.tone('triangle', f, f, 0.62, 0.2, i * 0.07);
      this.tone('sine', f * 2, f * 2, 0.4, 0.08, i * 0.07 + 0.02);
    });
    this.noise(0.9, 0.13, 4000, 8000, 'highpass', 0.8, 0.2);
  }

  private chaosExplosion(): void {
    this.noise(0.85, 0.5, 1400, 70, 'lowpass', 0.7);
    this.tone('sine', 125, 28, 0.8, 0.5);
    this.tone('sawtooth', 200, 42, 0.42, 0.25, 0.02);
    this.noise(0.2, 0.3, 2500, 500, 'bandpass', 1, 0.12);
    this.noise(0.18, 0.24, 380, 180, 'lowpass', 1, 0.34);
  }

  private monsterDeath(): void {
    this.tone('sawtooth', 230, 65, 0.3, 0.15);
    this.noise(0.26, 0.22, 900, 220, 'lowpass', 1.1);
    this.tone('sine', 90, 45, 0.3, 0.22, 0.02);
  }

  private roar(): void {
    this.tone('sawtooth', 86, 56, 0.75, 0.26);
    this.tone('sine', 64, 48, 0.85, 0.3, 0.04);
    this.noise(0.8, 0.25, 380, 120, 'lowpass', 2);
  }

  private uiClick(): void {
    this.tone('triangle', 660, 620, 0.05, 0.09);
  }
}
