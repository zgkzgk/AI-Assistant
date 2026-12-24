// Lightweight WebAudio synth — no external assets.
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  private lastAt: Record<string, number> = {};

  ensure() {
    if (!this.ctx) {
      const AC =
        (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.55;
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }

  private now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  private gate(key: string, ms: number) {
    const t = performance.now();
    if (this.lastAt[key] && t - this.lastAt[key] < ms) return false;
    this.lastAt[key] = t;
    return true;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    slideTo?: number,
    delay = 0,
  ) {
    if (!this.ctx || !this.master || this.muted) return;
    const t0 = this.now() + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, slideTo),
        t0 + dur,
      );
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private noise(dur: number, vol: number, freq = 1200, q = 0.8, delay = 0) {
    if (!this.ctx || !this.master || this.muted) return;
    const t0 = this.now() + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = freq;
    filt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  shoot() {
    if (!this.ctx || !this.gate('shoot', 70)) return;
    this.tone(820 + Math.random() * 120, 0.045, 'square', 0.035, 420);
  }

  kill() {
    if (!this.ctx || !this.gate('kill', 65)) return;
    this.tone(520 + Math.random() * 80, 0.06, 'triangle', 0.05, 240);
  }

  pickup() {
    if (!this.ctx || !this.gate('pickup', 170)) return;
    this.tone(620, 0.06, 'sine', 0.07, 880);
  }

  mech() {
    if (!this.ctx) return;
    this.tone(150, 0.22, 'sine', 0.16, 52);
    this.noise(0.18, 0.12, 700, 0.7);
  }

  boom() {
    if (!this.ctx || !this.gate('boom', 90)) return;
    this.noise(0.28, 0.18, 520, 0.6);
    this.tone(170, 0.2, 'sine', 0.12, 60);
  }

  airdrop() {
    if (!this.ctx) return;
    this.noise(0.35, 0.1, 2400, 0.5);
    this.tone(523, 0.1, 'triangle', 0.12, undefined, 0);
    this.tone(784, 0.12, 'triangle', 0.12, undefined, 0.07);
    this.tone(1046, 0.18, 'triangle', 0.13, undefined, 0.14);
  }

  overdrive() {
    if (!this.ctx) return;
    this.tone(220, 0.5, 'sawtooth', 0.1, 990);
    this.tone(330, 0.5, 'triangle', 0.1, 1320);
    this.noise(0.45, 0.09, 2800, 0.5);
  }

  punch() {
    if (!this.ctx) return;
    this.tone(96, 0.34, 'sine', 0.34, 38);
    this.noise(0.24, 0.24, 320, 0.6);
  }

  bossDie() {
    if (!this.ctx) return;
    this.noise(0.7, 0.26, 260, 0.5);
    this.tone(82, 0.8, 'sine', 0.3, 28);
    this.tone(196, 0.5, 'triangle', 0.1, 76);
  }

  waveClear() {
    if (!this.ctx) return;
    this.tone(523, 0.12, 'triangle', 0.1);
    this.tone(659, 0.12, 'triangle', 0.1, undefined, 0.1);
    this.tone(784, 0.12, 'triangle', 0.11, undefined, 0.2);
    this.tone(1046, 0.2, 'triangle', 0.12, undefined, 0.3);
  }

  fail() {
    if (!this.ctx) return;
    this.tone(220, 1.0, 'sawtooth', 0.14, 55);
    this.tone(110, 1.1, 'sine', 0.24, 32);
    this.noise(0.5, 0.16, 200, 0.5);
  }

  laneTick() {
    if (!this.ctx) return;
    this.tone(440, 0.035, 'sine', 0.045, 520);
  }

  start() {
    if (!this.ctx) return;
    this.tone(392, 0.1, 'triangle', 0.1);
    this.tone(587, 0.12, 'triangle', 0.1, undefined, 0.09);
    this.tone(784, 0.2, 'triangle', 0.12, undefined, 0.18);
  }
}
