/**
 * Tiny procedural sound engine (no external audio files).
 * Everything is synthesized with WebAudio oscillators and a shared noise buffer.
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private lastShotAt = 0;
  private lastPickupAt = 0;
  private lastLeakAt = 0;

  unlock() {
    try {
      if (!this.ctx) {
        const Ctor: typeof AudioContext | undefined =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.42;
        this.master.connect(this.ctx.destination);
        const len = Math.floor(this.ctx.sampleRate * 0.6);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      /* audio is best-effort */
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  }

  dispose() {
    try {
      void this.ctx?.close();
    } catch {
      /* noop */
    }
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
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
    try {
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch {
      /* noop */
    }
  }

  private noise(dur: number, vol: number, filters: Array<[BiquadFilterType, number, number?]>, delay = 0) {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const gain = this.ctx.createGain();
      let node: AudioNode = src;
      for (const [type, freq, q] of filters) {
        const f = this.ctx.createBiquadFilter();
        f.type = type;
        f.frequency.value = freq;
        if (q !== undefined) f.Q.value = q;
        node.connect(f);
        node = f;
      }
      node.connect(gain);
      gain.connect(this.master);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.start(t0);
      src.stop(t0 + dur + 0.03);
    } catch {
      /* noop */
    }
  }

  ui() {
    this.tone(620, 0.06, 'triangle', 0.07, 880);
  }

  start() {
    this.tone(196, 0.18, 'sawtooth', 0.08, 392);
    this.tone(392, 0.24, 'triangle', 0.09, 784, 0.1);
    this.noise(0.35, 0.07, [['highpass', 900]], 0.02);
  }

  shoot() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShotAt < 0.085) return;
    this.lastShotAt = now;
    this.noise(0.055, 0.035, [
      ['bandpass', 1700, 0.8],
    ]);
    this.tone(150, 0.05, 'square', 0.015, 80);
  }

  shellFire() {
    this.tone(130, 0.16, 'sawtooth', 0.07, 55);
    this.noise(0.1, 0.05, [['lowpass', 900]]);
  }

  shellHit() {
    this.tone(90, 0.2, 'sine', 0.09, 42);
    this.noise(0.18, 0.07, [['lowpass', 700]]);
  }

  pickup1() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPickupAt < 0.075) return;
    this.lastPickupAt = now;
    this.tone(760 + Math.random() * 60, 0.075, 'triangle', 0.055, 1100);
  }

  pickup99() {
    this.noise(0.28, 0.07, [['bandpass', 1400, 0.7]]);
    this.tone(330, 0.14, 'square', 0.06, 660);
    this.tone(660, 0.18, 'triangle', 0.08, 1320, 0.07);
    this.tone(990, 0.22, 'triangle', 0.055, 1480, 0.14);
  }

  overdrive() {
    this.tone(220, 0.5, 'sawtooth', 0.065, 880);
    this.tone(440, 0.55, 'square', 0.04, 1320, 0.06);
    this.noise(0.5, 0.06, [['highpass', 1200]], 0.05);
  }

  overdriveEnd() {
    this.tone(600, 0.22, 'triangle', 0.04, 260);
  }

  waveStart() {
    this.tone(196, 0.16, 'square', 0.055, 196);
    this.tone(294, 0.22, 'square', 0.055, 294, 0.14);
    this.noise(0.24, 0.04, [['bandpass', 500, 0.6]]);
  }

  bossSpawn() {
    this.tone(62, 0.65, 'sawtooth', 0.11, 38);
    this.tone(93, 0.5, 'square', 0.045, 55, 0.05);
    this.noise(0.6, 0.08, [['lowpass', 260]], 0.05);
  }

  bossSlam() {
    this.tone(70, 0.34, 'sine', 0.14, 32);
    this.noise(0.32, 0.11, [['lowpass', 420]]);
  }

  bossDown() {
    this.tone(160, 0.5, 'sawtooth', 0.09, 44);
    this.noise(0.55, 0.11, [['lowpass', 900]]);
    this.tone(523, 0.2, 'triangle', 0.07, 784, 0.16);
    this.tone(784, 0.3, 'triangle', 0.07, 1046, 0.26);
  }

  leak() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastLeakAt < 0.09) return;
    this.lastLeakAt = now;
    this.tone(220, 0.09, 'square', 0.035, 110);
    this.noise(0.07, 0.04, [['bandpass', 800, 0.8]]);
  }

  waveClear() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => this.tone(n, 0.26, 'triangle', 0.065, n, i * 0.09));
  }

  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((n, i) => this.tone(n, 0.42, 'sawtooth', 0.055, n * 0.94, i * 0.17));
    this.noise(0.8, 0.06, [['lowpass', 320]], 0.1);
  }
}
