export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  muted = false;
  private lastShoot = 0;
  private lastCollect = 0;
  private lastHit = 0;

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    } catch {
      this.ctx = null;
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
    if (!this.ctx || !this.master || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq: number, q = 1, delay = 0) {
    if (!this.ctx || !this.master || !this.noiseBuf || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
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
    const now = performance.now();
    if (now - this.lastShoot < 70) return;
    this.lastShoot = now;
    this.noise(0.045, 0.16, 1800, 1.4);
    this.tone(300, 0.04, 'square', 0.05, 120);
  }

  hit() {
    const now = performance.now();
    if (now - this.lastHit < 90) return;
    this.lastHit = now;
    this.noise(0.035, 0.09, 900, 2);
  }

  collect() {
    const now = performance.now();
    if (now - this.lastCollect < 90) return;
    this.lastCollect = now;
    this.tone(620, 0.09, 'sine', 0.18, 980);
    this.tone(930, 0.07, 'triangle', 0.08, 1240, 0.04);
  }

  drop() {
    this.tone(180, 0.32, 'sawtooth', 0.16, 720);
    this.noise(0.35, 0.22, 500, 0.8);
    this.tone(880, 0.16, 'square', 0.1, 1320, 0.12);
  }

  overdrive() {
    this.tone(420, 0.18, 'sawtooth', 0.12, 840);
    this.tone(640, 0.22, 'square', 0.1, 1280, 0.1);
  }

  smash() {
    this.noise(0.3, 0.42, 160, 0.6);
    this.tone(90, 0.34, 'sine', 0.34, 38);
    this.tone(140, 0.2, 'sawtooth', 0.14, 50);
  }

  boom() {
    this.noise(0.5, 0.45, 120, 0.5);
    this.tone(70, 0.55, 'sine', 0.36, 28);
    this.tone(220, 0.2, 'square', 0.1, 40);
  }

  waveClear() {
    this.tone(523, 0.14, 'triangle', 0.16);
    this.tone(659, 0.14, 'triangle', 0.16, undefined, 0.1);
    this.tone(784, 0.24, 'triangle', 0.18, undefined, 0.2);
  }

  start() {
    this.tone(392, 0.12, 'triangle', 0.16);
    this.tone(523, 0.12, 'triangle', 0.16, undefined, 0.09);
    this.tone(784, 0.2, 'triangle', 0.18, undefined, 0.18);
  }

  click() {
    this.tone(540, 0.05, 'square', 0.06, 720);
  }

  fail() {
    this.tone(300, 0.4, 'sawtooth', 0.2, 80);
    this.tone(220, 0.5, 'sawtooth', 0.18, 60, 0.18);
    this.tone(110, 0.8, 'sine', 0.24, 40, 0.4);
    this.noise(0.7, 0.22, 140, 0.5);
  }
}
