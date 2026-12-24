import { makeLayout, VIEW_W, type Layout } from './layout';
import { buildSprites, buildHorde, buildVignette, type Sprites } from './sprites';
import { buildTerrain } from './terrain';
import { Renderer } from './render';
import { Sfx } from './audio';
import type { HudState, Lane, Phase } from './types';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const BEST_KEY = 'frostline99.best.v2';

export interface Enemy {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  elite: boolean;
}
export interface Boss {
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  targetY: number;
  delay: number;
  arrived: boolean;
  dead: boolean;
  hitFlash: number;
  punchTimer: number;
  windup: number;
  armAngle: number;
  deathT: number;
}
interface Floater {
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  age: number;
  stroke?: string;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  life: number;
  age: number;
  size: number;
  color: string;
  shape?: 'dot' | 'spark' | 'debris';
  add?: boolean;
  grow?: number;
  spin?: number;
  alpha?: number;
}
interface Tracer {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  age: number;
  color: string;
  w?: number;
}
interface Shell {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  arc: number;
  life: number;
  age: number;
  dmg: number;
}
interface Ring {
  x: number;
  y: number;
  r0: number;
  r1: number;
  life: number;
  age: number;
  color: string;
  width?: number;
  squash?: number;
  alpha?: number;
}
interface Banner {
  text: string;
  sub?: string;
  color: string;
  t: number;
  life: number;
}

export class FrostGame {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  sfx = new Sfx();
  onHud?: (h: HudState) => void;
  onLane?: (lane: Lane) => void;

  L!: Layout;
  sprites!: Sprites;
  renderer!: Renderer;
  pxW = 1;
  pxH = 1;
  raf = 0;
  last = 0;
  time = 0;
  phase: Phase = 'attract';
  muted = false;
  best = 0;

  // run stats
  score = 0;
  wave = 1;
  defense = 100;
  units = 72;
  combo = 0;
  comboTimer = 0.85;
  overdrive = 0;
  charge = 0;
  lane: Lane = 'center';
  leftKills = 0;
  rightKills = 0;

  // rover
  roverX = 450;
  roverY = 1200;
  roverTX = 450;
  roverTY = 1200;
  dragging = false;

  // battle
  enemies: Enemy[] = [];
  boss: Boss | null = null;
  lineY = 560;
  lineImpulse = 0;
  breach = 0;
  spawnRemaining = 0;
  spawnTimer = 0;
  spawnRow = 0;
  spawnTotal = 0;
  quota = 1;
  bossExpected = false;
  waveClearTimer = -1;
  runTime = 0;
  leftTimer = 0;
  gunTimer = 0;
  mechTimer = 0;
  gunRecoil = 0;
  mechRecoil = 0;
  gunFlash = 0;
  mechFlash = 0;
  shake = 0;
  flash = 0;
  flashColor: 'white' | 'red' = 'white';
  wallFlash = 0;
  reason = '';
  newRecord = false;
  gameoverT = 0;
  banner: Banner | null = null;

  // fx
  particles: Particle[] = [];
  floaters: Floater[] = [];
  tracers: Tracer[] = [];
  shells: Shell[] = [];
  rings: Ring[] = [];

  // demo timers (attract)
  demoGun = 0;
  demoMech = 0;
  demoFloat = 0;

  private hudTimer = 0;
  private ro: ResizeObserver | null = null;
  private onPointerDown: (e: PointerEvent) => void;
  private onPointerMove: (e: PointerEvent) => void;
  private onPointerUp: (e: PointerEvent) => void;
  private onVisibility: () => void;

  constructor(canvas: HTMLCanvasElement, stage: HTMLElement) {
    this.canvas = canvas;
    this.stage = stage;
    this.onPointerDown = (e) => this.pointerDown(e);
    this.onPointerMove = (e) => this.pointerMove(e);
    this.onPointerUp = (e) => this.pointerUp(e);
    this.onVisibility = () => {
      if (document.hidden && this.phase === 'playing') this.togglePause();
    };
  }

  mount() {
    try {
      this.best = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch {
      this.best = 0;
    }
    this.resize();
    this.resetAttract();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.stage);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
      this.last = now;
      if (this.phase !== 'paused') this.update(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
    this.emitHud(true);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    if (this.ro) this.ro.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    document.removeEventListener('visibilitychange', this.onVisibility);
    try {
      this.sfx.setMuted(true);
    } catch {
      /* noop */
    }
  }

  private resize() {
    const rect = this.stage.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxW = Math.max(1, Math.round(rect.width * dpr));
    const pxH = Math.max(1, Math.round(rect.height * dpr));
    this.pxW = pxW;
    this.pxH = pxH;
    this.canvas.width = pxW;
    this.canvas.height = pxH;
    const H = VIEW_W * (rect.height / rect.width);
    const old = this.L;
    if (old && Math.abs(H - old.H) < 3) {
      this.renderer.pxW = pxW;
      return;
    }
    this.L = makeLayout(H);
    if (!this.sprites) this.sprites = buildSprites(this.L);
    const terrain = buildTerrain(this.L);
    const horde = buildHorde(this.L, this.sprites.hordeTiles);
    const vignette = buildVignette(this.L);
    this.renderer = new Renderer(this.canvas, this.L, this.sprites, terrain, horde, vignette);
    this.renderer.pxW = pxW;
    if (old) {
      // rescale dynamic y coordinates
      const r = H / old.H;
      this.lineY *= r;
      this.lineImpulse *= r;
      this.roverY *= r;
      this.roverTY *= r;
      this.roverX = clamp(this.roverX, this.L.W * 0.14, this.L.W * 0.86);
      this.roverTX = clamp(this.roverTX, this.L.W * 0.14, this.L.W * 0.86);
      for (const e of this.enemies) e.y *= r;
      if (this.boss) {
        this.boss.y *= r;
        this.boss.targetY *= r;
      }
      for (const f of this.floaters) f.y *= r;
      for (const p of this.particles) p.y *= r;
      for (const rg of this.rings) rg.y *= r;
    }
  }

  /* ------------------------------ input / api ------------------------------ */

  unlockAudio() {
    this.sfx.ensure();
  }

  private pointerPos(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * this.L.W;
    const y = ((e.clientY - rect.top) / rect.height) * this.L.H;
    return { x, y };
  }

  private pointerDown(e: PointerEvent) {
    this.sfx.ensure();
    if (this.phase !== 'playing') return;
    this.dragging = true;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
    const p = this.pointerPos(e);
    this.roverTX = clamp(p.x, this.L.W * 0.14, this.L.W * 0.86);
    this.roverTY = clamp(p.y, this.L.roverYMin, this.L.roverYMax);
  }

  private pointerMove(e: PointerEvent) {
    if (!this.dragging || this.phase !== 'playing') return;
    const p = this.pointerPos(e);
    this.roverTX = clamp(p.x, this.L.W * 0.14, this.L.W * 0.86);
    this.roverTY = clamp(p.y, this.L.roverYMin, this.L.roverYMax);
  }

  private pointerUp(e: PointerEvent) {
    this.dragging = false;
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
  }

  setLane(lane: Lane) {
    if (this.phase !== 'playing') return;
    this.dragging = false;
    this.roverTX = this.L.laneCx[lane];
    this.roverTY = clamp(this.roverY, this.L.roverYMin, this.L.roverYMax);
  }

  toggleMute() {
    this.muted = !this.muted;
    this.sfx.ensure();
    this.sfx.setMuted(this.muted);
    this.emitHud(true);
  }

  togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.dragging = false;
      this.sfx.laneTick();
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.last = performance.now();
      this.sfx.laneTick();
      this.emitHud(true);
    }
  }

  resetAttract() {
    const L = this.L;
    this.phase = 'attract';
    this.score = 0;
    this.wave = 1;
    this.defense = 100;
    this.units = 160;
    this.combo = 0;
    this.comboTimer = 0.85;
    this.overdrive = 0;
    this.charge = 0.35;
    this.lane = 'center';
    this.leftKills = 5;
    this.rightKills = 888;
    this.enemies = [];
    this.boss = null;
    this.lineY = L.battleBaseY + L.H * 0.016;
    this.lineImpulse = 0;
    this.breach = 0;
    this.spawnRemaining = 0;
    this.quota = 1;
    this.bossExpected = false;
    this.waveClearTimer = -1;
    this.runTime = 0;
    this.leftTimer = 0;
    this.gunTimer = 0.4;
    this.mechTimer = 0.9;
    this.gunRecoil = 0;
    this.mechRecoil = 0;
    this.gunFlash = 0;
    this.mechFlash = 0;
    this.shake = 0;
    this.flash = 0;
    this.wallFlash = 0;
    this.reason = '';
    this.newRecord = false;
    this.gameoverT = 0;
    this.banner = null;
    this.roverX = L.W * 0.5;
    this.roverTX = this.roverX;
    this.roverY = L.roverStartY;
    this.roverTY = this.roverY;
    this.particles = [];
    this.floaters = [];
    this.tracers = [];
    this.shells = [];
    this.rings = [];
    this.emitHud(true);
  }

  startRun() {
    const L = this.L;
    this.sfx.ensure();
    this.sfx.start();
    this.phase = 'playing';
    this.score = 0;
    this.defense = 100;
    this.units = 72;
    this.combo = 0;
    this.comboTimer = 0.85;
    this.overdrive = 0;
    this.charge = 0;
    this.lane = 'center';
    this.leftKills = 0;
    this.rightKills = 0;
    this.enemies = [];
    this.boss = null;
    this.lineY = L.battleBaseY;
    this.lineImpulse = 0;
    this.breach = 0;
    this.killedThisWave = 0;
    this.spawnRemaining = 0;
    this.spawnTimer = 0;
    this.spawnRow = 0;
    this.spawnTotal = 0;
    this.quota = 1;
    this.bossExpected = false;
    this.waveClearTimer = -1;
    this.runTime = 0;
    this.leftTimer = 0;
    this.gunTimer = 0.5;
    this.mechTimer = 1.1;
    this.gunRecoil = 0;
    this.mechRecoil = 0;
    this.gunFlash = 0;
    this.mechFlash = 0;
    this.shake = 0;
    this.flash = 0;
    this.wallFlash = 0;
    this.reason = '';
    this.newRecord = false;
    this.gameoverT = 0;
    this.banner = null;
    this.roverX = L.W * 0.5;
    this.roverTX = this.roverX;
    this.roverY = L.roverStartY;
    this.roverTY = this.roverY;
    this.dragging = false;
    this.particles = [];
    this.floaters = [];
    this.tracers = [];
    this.shells = [];
    this.rings = [];
    this.startWave(1);
    this.emitHud(true);
  }

  killedThisWave = 0;

  private emitHud(force = false) {
    if (!force && this.hudTimer > 0) return;
    if (!this.onHud || !this.L) return;
    this.hudTimer = 0.085;
    const boss = this.boss;
    const total = Math.max(1, this.quota + (this.bossExpected ? 1 : 0));
    const remain = this.spawnRemaining + this.enemies.length + (boss && !boss.dead ? 1 : 0);
    const progress =
      this.phase === 'attract' ? 0.35 : clamp(1 - remain / total, 0, 1);
    const h: HudState = {
      phase: this.phase,
      defense: clamp(this.defense, 0, 100),
      wave: this.wave,
      waveProgress: progress,
      score: Math.floor(this.score),
      best: this.best,
      units: Math.round(this.units),
      combo: Math.floor(this.combo),
      comboT: clamp(this.comboTimer / 0.85, 0, 1),
      overdrive: Math.max(0, this.overdrive),
      charge: clamp(this.charge, 0, 1),
      lane: this.lane,
      boss:
        boss && !boss.dead
          ? { hp: Math.max(0, Math.ceil(boss.hp)), maxHp: boss.maxHp, active: true, arrived: boss.arrived }
          : null,
      leftKills: this.leftKills,
      rightKills: this.rightKills,
      reason: this.reason,
      newRecord: this.newRecord,
      enemies: this.enemies.length + (boss && !boss.dead ? 1 : 0),
      spawnLeft: this.spawnRemaining,
      muted: this.muted,
      waveFlash: !!(boss && !boss.dead),
    };
    this.onHud(h);
  }

  /* --------------------------------- waves --------------------------------- */

  private startWave(n: number) {
    const L = this.L;
    this.wave = n;
    this.bossExpected = n >= 2;
    this.quota = Math.round(
      Math.min(476, 150 + 30 * n) * (this.bossExpected ? 0.78 : 1),
    );
    this.spawnRemaining = this.quota;
    this.spawnTimer = 0.55;
    this.spawnRow = 0;
    this.spawnTotal = 0;
    this.killedThisWave = 0;
    this.waveClearTimer = -1;
    this.enemies = [];
    this.breach = 0;
    if (this.bossExpected) {
      const hp = Math.round(720 * Math.pow(1.32, n - 2) + 300);
      const y = this.lineY - L.H * 0.2;
      this.boss = {
        hp,
        maxHp: hp,
        x: L.roadCx(y),
        y,
        targetY: this.lineY - L.H * 0.012,
        delay: 1.5,
        arrived: false,
        dead: false,
        hitFlash: 0,
        punchTimer: 0,
        windup: -1,
        armAngle: -0.12,
        deathT: 0,
      };
    } else {
      this.boss = null;
    }
    this.banner = {
      text: this.bossExpected ? `第 ${n} 波 · 巨汉来袭` : `第 ${n} 波`,
      sub: this.bossExpected
        ? 'BOSS 将至 · 中路集火击杀巨汉'
        : n === 1
          ? '拖拽坦克切换三路 · 守住 ×99 防线'
          : '守住防线 · 清空红潮',
      color: this.bossExpected ? '#ff6a48' : '#ffffff',
      t: 0,
      life: n === 1 ? 2.8 : 1.9,
    };
  }

  private comboMult() {
    return (1 + this.combo * 0.008) * (this.overdrive > 0 ? 1.25 : 1);
  }

  private dmgMult() {
    return (this.lane === 'center' ? 1.35 : 1) * this.comboMult();
  }

  private triggerOverdrive() {
    const L = this.L;
    this.overdrive = 8.5;
    this.combo = 0;
    this.comboTimer = 0.85;
    this.banner = {
      text: '过载！',
      sub: '全队火力 ×1.25 · 持续 8.5 秒',
      color: '#8fe9ff',
      t: 0,
      life: 1.6,
    };
    this.shake = Math.max(this.shake, 10);
    this.flash = Math.max(this.flash, 0.4);
    this.flashColor = 'white';
    this.sfx.overdrive();
    this.rings.push({ x: this.roverX, y: this.roverY, r0: 20, r1: L.W * 0.42, life: 0.6, age: 0, color: '#8fe9ff', width: 10 });
    this.addBurst(this.roverX, this.roverY - L.H * 0.03, 22, ['#8fe9ff', '#ffffff', '#4fb6ff'], 3, 190);
  }

  private doAirdrop() {
    const L = this.L;
    const before = this.units;
    this.units = Math.min(240, this.units + 99);
    const added = this.units - before;
    const overflow = 99 - added;
    this.score += 30 + overflow * 6;
    if (overflow > 0) this.defense = Math.min(100, this.defense + overflow * 0.03);
    this.charge = 0;
    this.sfx.airdrop();
    this.shake = Math.max(this.shake, 7);
    this.flash = Math.max(this.flash, 0.18);
    this.flashColor = 'white';
    this.rings.push({ x: this.roverX, y: this.roverY, r0: 16, r1: L.W * 0.34, life: 0.55, age: 0, color: '#ffe08a', width: 9 });
    this.rings.push({ x: this.roverX, y: this.roverY, r0: 8, r1: L.W * 0.24, life: 0.42, age: 0, color: '#fff6cc', width: 6 });
    for (let i = 0; i < 7; i++) {
      this.floaters.push({
        x: this.roverX + (Math.random() - 0.5) * L.W * 0.24,
        y: this.roverY - L.H * (0.01 + Math.random() * 0.05),
        vx: (Math.random() - 0.5) * 30,
        vy: -70 - Math.random() * 40,
        text: '+99',
        color: i % 2 ? '#ffe08a' : '#fff3c0',
        size: 30 + Math.random() * 12,
        life: 0.95,
        age: 0,
      });
    }
    if (overflow > 0) {
      const heal = overflow * 0.03;
      this.floaters.push({
        x: this.roverX,
        y: this.roverY - L.H * 0.075,
        vx: 0,
        vy: -46,
        text: `兵力已满 · 防线 +${heal.toFixed(1)}`,
        color: '#9dffb8',
        size: 22,
        life: 1.2,
        age: 0,
      });
    }
    this.addBurst(this.roverX, this.roverY - L.H * 0.02, 16, ['#ffe08a', '#fff6cc', '#ffc14d'], 2.6, 170);
  }

  private spawnRowNow() {
    const L = this.L;
    const n = Math.min(24, this.spawnRemaining, Math.max(0, 470 - this.enemies.length));
    if (n <= 0) return;
    const baseHP = 10 * Math.pow(1.34, this.wave - 1) + this.wave * 1.5;
    const startX = L.roadCx(this.lineY);
    const halfW = L.roadHalfW(this.lineY) * 0.84;
    for (let c = 0; c < n; c++) {
      this.spawnRemaining--;
      this.spawnTotal++;
      const elite = this.spawnTotal % 17 === 0;
      const rowOff = (this.spawnRow % 5) * L.rowGap * 1.16;
      const y = this.lineY - L.H * 0.026 - rowOff - Math.random() * L.rowGap * 1.5;
      const col = (c + 0.5) / 24;
      const x = startX + (col - 0.5) * 2 * halfW + (Math.random() - 0.5) * 10;
      const hp = baseHP * (elite ? 3.3 : 0.9 + Math.random() * 0.25);
      this.enemies.push({ x, y, hp, maxHp: hp, elite });
    }
    this.spawnRow++;
  }

  private addBurst(
    x: number,
    y: number,
    n: number,
    colors: string[],
    speed = 140,
    size = 3,
  ) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.9);
      const spark = Math.random() < 0.4;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - speed * 0.25,
        g: 260,
        life: 0.32 + Math.random() * 0.42,
        age: 0,
        size: size * (0.6 + Math.random() * 0.9),
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: spark ? 'spark' : Math.random() < 0.3 ? 'debris' : 'dot',
        add: spark,
        spin: (Math.random() - 0.5) * 14,
      });
    }
  }

  private explode(x: number, y: number, big = false) {
    const L = this.L;
    this.rings.push({
      x,
      y,
      r0: big ? 14 : 8,
      r1: (big ? 0.26 : 0.13) * L.W,
      life: big ? 0.5 : 0.34,
      age: 0,
      color: big ? '#ffd08a' : '#ffbd6a',
      width: big ? 9 : 5,
      squash: 0.62,
    });
    this.addBurst(x, y, big ? 22 : 9, ['#fff3c4', '#ffd166', '#ff9a3c', '#ff5d2a'], big ? 230 : 150, big ? 4 : 2.6);
    this.flash = Math.max(this.flash, big ? 0.28 : 0.08);
    this.flashColor = 'white';
  }

  private killEnemy(idx: number, source: 'blue' | 'gun' | 'mech') {
    const e = this.enemies[idx];
    if (!e) return;
    this.enemies.splice(idx, 1);
    this.killedThisWave++;
    this.score += source === 'mech' ? 3 : source === 'gun' ? 2 : 1;
    if (source === 'gun') this.rightKills++;
    if (source === 'mech') this.leftKills++;
    this.addBurst(e.x, e.y - 6, source === 'blue' ? 3 : 4, ['#ffd9a0', '#ff6a3a', '#ffffff'], 96, 2);
    this.sfx.kill();
  }

  private damageEnemies(amount: number, source: 'blue' | 'gun' | 'mech') {
    let guard = 0;
    while (amount > 0.001 && guard++ < 80) {
      let idx = -1;
      let bestY = -1;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp > 0 && e.y > bestY) {
          bestY = e.y;
          idx = i;
        }
      }
      if (idx < 0) break;
      const e = this.enemies[idx];
      const d = Math.min(amount, e.hp);
      e.hp -= d;
      amount -= d;
      if (e.hp <= 0.001) this.killEnemy(idx, source);
    }
  }

  private damageTop(amount: number, count: number, source: 'blue' | 'gun' | 'mech') {
    const idxs: number[] = [];
    const sorted = this.enemies
      .map((e, i) => ({ i, y: e.y, hp: e.hp }))
      .filter((e) => e.hp > 0)
      .sort((a, b) => b.y - a.y)
      .slice(0, count);
    for (const s of sorted) idxs.push(s.i);
    // apply in ascending index order so splice doesn't invalidate
    idxs.sort((a, b) => a - b);
    for (let k = idxs.length - 1; k >= 0; k--) {
      const e = this.enemies[idxs[k]];
      if (!e || e.hp <= 0) continue;
      e.hp -= amount;
      if (e.hp <= 0.001) this.killEnemy(idxs[k], source);
    }
  }

  private gunShot() {
    const L = this.L;
    const wave = this.wave;
    const dmg = ((20 + 5 * wave) * this.dmgMult()) / 11;
    const mx = L.rightMuzzle.x;
    const my = L.rightMuzzle.y;
    this.gunRecoil = 1;
    this.gunFlash = 1;
    this.sfx.shoot();
    const b = this.boss;
    if (b && !b.dead && b.arrived && Math.random() < 0.5) {
      const tx = b.x + (Math.random() - 0.5) * L.bossSize * 0.3;
      const ty = b.y - L.bossSize * (0.42 + Math.random() * 0.22);
      this.tracers.push({ x1: mx, y1: my, x2: tx, y2: ty, life: 0.085, age: 0, color: 'rgba(130,225,255,0.9)', w: 2.8 });
      b.hp -= dmg;
      b.hitFlash = 1;
      this.addBurst(tx, ty, 1, ['#fff3c4', '#ffd166'], 80, 2);
      if (b.hp <= 0) this.killBoss(b);
      return;
    }
    if (this.enemies.length === 0) return;
    // pick one of the front-most enemies
    let idx = -1;
    let bestY = -1;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;
      const score = e.y + (Math.random() - 0.5) * L.H * 0.02;
      if (score > bestY) {
        bestY = score;
        idx = i;
      }
    }
    if (idx < 0) return;
    const e = this.enemies[idx];
    const tx = e.x + (Math.random() - 0.5) * 10;
    const ty = e.y - 8 - Math.random() * 8;
    this.tracers.push({ x1: mx, y1: my, x2: tx, y2: ty, life: 0.085, age: 0, color: 'rgba(130,225,255,0.9)', w: 2.8 });
    e.hp -= dmg;
    if (e.hp <= 0.001) this.killEnemy(idx, 'gun');
  }

  private mechShot() {
    const L = this.L;
    this.mechRecoil = 1;
    this.mechFlash = 1;
    this.sfx.mech();
    const b = this.boss;
    let tx = 0;
    let ty = 0;
    if (b && !b.dead && b.arrived) {
      tx = b.x + (Math.random() - 0.5) * L.bossSize * 0.25;
      ty = b.y - L.bossSize * 0.5;
    } else {
      let idx = -1;
      let bestY = -1;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp > 0 && e.y > bestY) {
          bestY = e.y;
          idx = i;
        }
      }
      if (idx < 0) return;
      tx = this.enemies[idx].x;
      ty = this.enemies[idx].y - 6;
    }
    const dmg = (30 + 7 * this.wave) * this.dmgMult();
    this.shells.push({
      x1: L.leftMuzzle.x,
      y1: L.leftMuzzle.y,
      x2: tx,
      y2: ty,
      arc: 74 * L.k,
      life: 0.34,
      age: 0,
      dmg,
    });
  }

  private mechImpact(sh: Shell) {
    const L = this.L;
    this.explode(sh.x2, sh.y2, false);
    this.shake = Math.max(this.shake, 4);
    this.sfx.boom();
    const b = this.boss;
    if (b && !b.dead && b.arrived) {
      b.hp -= sh.dmg * 1.2;
      b.hitFlash = 1;
      if (b.hp <= 0) this.killBoss(b);
      return;
    }
    this.damageTop(sh.dmg, 4, 'mech');
    void L;
  }

  private killBoss(b: Boss) {
    const L = this.L;
    b.dead = true;
    b.deathT = 0;
    b.hitFlash = 0;
    b.hp = 0;
    this.breach = 0;
    const bonus = 240 + 120 * this.wave;
    this.score += bonus;
    this.rightKills += 30;
    this.shake = Math.max(this.shake, 18);
    this.flash = Math.max(this.flash, 0.55);
    this.flashColor = 'white';
    this.sfx.bossDie();
    this.sfx.boom();
    this.explode(b.x, b.y - L.bossSize * 0.42, true);
    this.rings.push({ x: b.x, y: b.y - L.bossSize * 0.4, r0: 20, r1: L.W * 0.5, life: 0.75, age: 0, color: '#ffd28a', width: 12 });
    this.addBurst(b.x, b.y - L.bossSize * 0.45, 26, ['#ffffff', '#ffe0a0', '#ff9a3c', '#ff5d2a'], 320, 4.5);
    for (let i = 0; i < 3; i++) {
      this.floaters.push({
        x: b.x + (i - 1) * 60,
        y: b.y - L.bossSize * (0.55 + i * 0.12),
        vx: (i - 1) * 30,
        vy: -58,
        text: i === 1 ? `+${bonus}` : '击退!',
        color: i === 1 ? '#ffe08a' : '#ffffff',
        size: i === 1 ? 34 : 26,
        life: 1.3,
        age: 0,
      });
    }
    this.banner = {
      text: '巨汉已击退！',
      sub: `+${bonus} 分 · 防线裂纹修复 · 右侧击杀 +30`,
      color: '#ffe08a',
      t: 0,
      life: 1.8,
    };
  }

  private bossPunch(b: Boss) {
    const L = this.L;
    const dmg = 5 + 1.2 * this.wave;
    this.defense -= dmg;
    this.units = Math.max(0, this.units - 10);
    this.lineImpulse += L.H * 0.012;
    this.breach += 0.17;
    this.shake = Math.max(this.shake, 14);
    this.flash = Math.max(this.flash, 0.24);
    this.flashColor = 'red';
    this.wallFlash = 1;
    this.sfx.punch();
    this.sfx.boom();
    this.rings.push({ x: b.x, y: this.lineY + 14, r0: 18, r1: L.W * 0.34, life: 0.48, age: 0, color: '#ffb070', width: 11, squash: 0.4 });
    this.addBurst(b.x, this.lineY + 12, 14, ['#ffe0b0', '#ff9a5a', '#ffffff', '#ff5d2a'], 210, 3.2);
    this.floaters.push({
      x: b.x,
      y: this.lineY + L.H * 0.018,
      vx: 0,
      vy: -52,
      text: `防线 -${Math.round(dmg)}`,
      color: '#ff7a5a',
      size: 30,
      life: 1.0,
      age: 0,
    });
    this.floaters.push({
      x: b.x + L.W * 0.09,
      y: this.lineY + L.H * 0.045,
      vx: 12,
      vy: -40,
      text: '兵力 -10',
      color: '#ffb199',
      size: 21,
      life: 0.95,
      age: 0,
    });
  }

  private fail(reason: string) {
    if (this.phase !== 'playing') return;
    this.phase = 'gameover';
    this.reason = reason;
    this.gameoverT = 0;
    this.newRecord = false;
    if (this.score > this.best) {
      this.best = Math.floor(this.score);
      this.newRecord = true;
      try {
        localStorage.setItem(BEST_KEY, String(this.best));
      } catch {
        /* noop */
      }
    }
    this.shake = Math.max(this.shake, 16);
    this.flash = Math.max(this.flash, 0.5);
    this.flashColor = 'red';
    this.sfx.fail();
    this.dragging = false;
    this.emitHud(true);
  }

  /* --------------------------------- update -------------------------------- */

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    const L = this.L;
    b.hitFlash = Math.max(0, b.hitFlash - dt * 4.2);
    if (b.dead) {
      b.deathT += dt;
      return;
    }
    b.targetY = this.lineY - L.H * 0.012;
    b.x = L.roadCx(b.y) + Math.sin(this.time * 0.9) * L.W * 0.012;
    if (b.delay > 0) {
      b.delay -= dt;
      b.armAngle = -0.12 + Math.sin(this.time * 2) * 0.05;
      return;
    }
    if (b.y < b.targetY - 2) {
      const spd = Math.min(215, (132 + 10 * this.wave) * L.k);
      b.y = Math.min(b.targetY, b.y + spd * dt);
      b.armAngle = -0.18 + Math.sin(this.time * 6) * 0.22;
      return;
    }
    if (!b.arrived) {
      b.arrived = true;
      b.punchTimer = 0.6;
      b.armAngle = -0.15;
    }
    if (b.windup >= 0) {
      b.windup += dt;
      const wt = b.windup / 0.3;
      if (wt < 0.55) b.armAngle = -0.15 + (-2.25 + 0.15) * Math.min(1, wt / 0.55);
      else b.armAngle = -2.25 + (0.55 + 2.25) * Math.min(1, (wt - 0.55) / 0.45);
      if (wt >= 1) {
        b.windup = -1;
        b.punchTimer = 1.05;
        b.armAngle = 0.55;
        this.bossPunch(b);
      }
    } else {
      b.punchTimer -= dt;
      b.armAngle += (-0.15 + Math.sin(this.time * 2.2) * 0.05 - b.armAngle) * Math.min(1, dt * 10);
      if (b.punchTimer <= 0) {
        b.windup = 0;
        b.armAngle = -0.15;
      }
    }
  }

  private updatePlaying(dt: number) {
    const L = this.L;
    this.runTime += dt;

    // lane detection
    const prev = this.lane;
    this.lane =
      this.roverX < L.laneLeftEnd
        ? 'left'
        : this.roverX > L.laneRightStart
          ? 'right'
          : 'center';
    if (this.lane !== prev) {
      this.sfx.laneTick();
      this.onLane?.(this.lane);
    }

    // rover easing
    this.roverX += (this.roverTX - this.roverX) * Math.min(1, dt * 12);
    this.roverY += (this.roverTY - this.roverY) * Math.min(1, dt * 12);

    // left lane: +1 reinforcements & combo
    if (this.lane === 'left') {
      this.leftTimer += dt;
      let guard = 0;
      while (this.leftTimer >= 0.3 && guard++ < 3) {
        this.leftTimer -= 0.3;
        if (this.units < 240) this.units += 1;
        this.combo = Math.min(99, this.combo + 1);
        this.comboTimer = 0.85;
        if (Math.random() < 0.8) {
          this.floaters.push({
            x: this.roverX + (Math.random() - 0.5) * L.W * 0.14,
            y: this.roverY - L.H * 0.022,
            vx: (Math.random() - 0.5) * 22,
            vy: -74,
            text: '+1',
            color: '#a9e8ff',
            size: 24 + Math.random() * 6,
            life: 0.72,
            age: 0,
          });
        }
        if (Math.random() < 0.55) this.sfx.pickup();
        if (this.combo >= 99) {
          this.triggerOverdrive();
          break;
        }
      }
    } else {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = Math.max(0, this.combo - 1.05 * dt);
      this.leftTimer = 0;
    }
    if (this.overdrive > 0) this.overdrive = Math.max(0, this.overdrive - dt);

    // right lane: charge & airdrop
    if (this.lane === 'right') {
      this.charge += dt / 2.15;
      if (this.charge >= 1) {
        this.charge = 0;
        this.doAirdrop();
      }
    }

    // spawn rows
    if (this.spawnRemaining > 0 && this.enemies.length < 470) {
      this.spawnTimer -= dt;
      let sg = 0;
      while (this.spawnTimer <= 0 && this.spawnRemaining > 0 && this.enemies.length < 470 && sg++ < 4) {
        this.spawnTimer += 0.13;
        this.spawnRowNow();
      }
      if (this.spawnTimer < -0.2) this.spawnTimer = 0;
    }

    // enemies march to contact line
    const eSpeed = Math.min(230, (58 + 4.6 * this.wave) * L.k);
    for (const e of this.enemies) {
      if (e.y < this.lineY - 4) e.y = Math.min(this.lineY - 4, e.y + eSpeed * dt);
    }

    // boss
    this.updateBoss(dt);

    // blue army continuous damage
    const dm = this.dmgMult();
    const armyDps = this.units * (0.58 + 0.035 * this.wave) * dm;
    const b = this.boss;
    const bossUp = !!(b && !b.dead && b.arrived);
    if (bossUp && b) {
      b.hp -= armyDps * 0.58 * dt;
      b.hitFlash = Math.max(b.hitFlash, 0.3 + Math.sin(this.time * 30) * 0.12);
      if (this.enemies.length > 0) this.damageEnemies(armyDps * 0.42 * dt, 'blue');
      if (b.hp <= 0) this.killBoss(b);
    } else if (this.enemies.length > 0) {
      this.damageEnemies(armyDps * dt, 'blue');
    }

    // right hero (minigun) 11 shots/s
    this.gunTimer -= dt;
    let gg = 0;
    while (this.gunTimer <= 0 && gg++ < 4) {
      this.gunTimer += 1 / 11;
      this.gunShot();
    }
    // left hero (mech) shell every 1.42s
    this.mechTimer -= dt;
    if (this.mechTimer <= 0) {
      this.mechTimer += 1.42;
      this.mechShot();
    }

    // front line easing
    const load = clamp(this.enemies.length / 220, 0, 1);
    const target =
      L.battleBaseY +
      L.H * 0.11 * load +
      (b && !b.dead ? L.H * 0.016 : 0) +
      this.lineImpulse;
    this.lineY += (target - this.lineY) * Math.min(1, dt * 3.0);
    this.lineImpulse *= Math.exp(-dt * 2.4);

    // heavy pressure drains the defense line
    const overdepth = this.lineY / L.H - 0.395;
    if (overdepth > 0) this.defense -= overdepth * 140 * dt;

    // boss corpse cleanup
    if (this.boss && this.boss.dead && this.boss.deathT > 1.5) this.boss = null;

    // wave clear
    if (this.waveClearTimer >= 0) {
      this.waveClearTimer -= dt;
      if (this.waveClearTimer <= 0) this.startWave(this.wave + 1);
    } else if (
      this.spawnRemaining <= 0 &&
      this.enemies.length === 0 &&
      (!this.boss || (this.boss.dead && this.boss.deathT > 0.7))
    ) {
      this.defense = Math.min(100, this.defense + 5);
      const bonus = 80 + 60 * this.wave;
      this.score += bonus;
      this.banner = {
        text: `第 ${this.wave} 波 清除`,
        sub: `防线 +5 · 得分 +${bonus}`,
        color: '#9dffc4',
        t: 0,
        life: 1.45,
      };
      this.sfx.waveClear();
      this.waveClearTimer = 1.55;
    }

    // failure conditions
    if (this.breach >= 0.999) this.fail('被巨汉砸穿防线');
    else if (this.lineY >= L.purpleY - L.H * 0.006) this.fail('敌军冲过 ×99 防线');
    else if (this.defense <= 0) {
      this.defense = 0;
      this.fail('防线耐久归零');
    }
  }

  private updateAttract(dt: number) {
    const L = this.L;
    this.lineY = L.battleBaseY + L.H * 0.016 + Math.sin(this.time * 0.8) * L.H * 0.004;
    this.charge = 0.38 + 0.28 * Math.sin(this.time * 0.9);
    this.roverX = L.W * 0.5 + Math.sin(this.time * 0.45) * L.W * 0.035;
    this.roverY = L.roverStartY + Math.sin(this.time * 0.7) * L.H * 0.006;

    // demo minigun bursts
    this.demoGun -= dt;
    if (this.demoGun <= 0) {
      this.demoGun = 1 / 9;
      this.gunRecoil = 1;
      this.gunFlash = 1;
      const tx = L.roadCx(this.lineY) + (Math.random() - 0.5) * L.roadHalfW(this.lineY) * 1.2;
      const ty = this.lineY - 8 - Math.random() * L.H * 0.02;
      this.tracers.push({ x1: L.rightMuzzle.x, y1: L.rightMuzzle.y, x2: tx, y2: ty, life: 0.09, age: 0, color: 'rgba(130,225,255,0.9)', w: 2.8 });
    }
    // demo mech shells
    this.demoMech -= dt;
    if (this.demoMech <= 0) {
      this.demoMech = 1.7;
      this.mechRecoil = 1;
      this.mechFlash = 1;
      const tx = L.roadCx(this.lineY) + (Math.random() - 0.5) * L.roadHalfW(this.lineY) * 1.1;
      const ty = this.lineY + 6 + Math.random() * L.H * 0.02;
      this.shells.push({ x1: L.leftMuzzle.x, y1: L.leftMuzzle.y, x2: tx, y2: ty, arc: 74 * L.k, life: 0.36, age: 0, dmg: 0 });
    }
    // demo gate floaters
    this.demoFloat -= dt;
    if (this.demoFloat <= 0) {
      this.demoFloat = 0.3;
      const y = L.H * (0.28 + Math.random() * 0.2);
      if (Math.random() < 0.55) {
        this.floaters.push({
          x: L.gateCxLeft(y) + (Math.random() - 0.5) * L.W * 0.07,
          y,
          vx: 0,
          vy: -64,
          text: '+1',
          color: '#a9e8ff',
          size: 26 + Math.random() * 8,
          life: 0.9,
          age: 0,
        });
      } else {
        this.floaters.push({
          x: L.gateCxRight(y) + (Math.random() - 0.5) * L.W * 0.07,
          y,
          vx: 0,
          vy: -64,
          text: '+99',
          color: '#ffe08a',
          size: 28 + Math.random() * 10,
          life: 0.9,
          age: 0,
        });
      }
    }
  }

  private updateFx(dt: number) {
    for (const p of this.particles) p.age += dt;
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const f of this.floaters) f.age += dt;
    this.floaters = this.floaters.filter((f) => f.age < f.life);
    for (const t of this.tracers) t.age += dt;
    this.tracers = this.tracers.filter((t) => t.age < t.life);
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.age += dt;
      if (sh.age >= sh.life) {
        this.shells.splice(i, 1);
        if (sh.dmg > 0) this.mechImpact(sh);
        else this.explode(sh.x2, sh.y2, false);
      }
    }
    for (const r of this.rings) r.age += dt;
    this.rings = this.rings.filter((r) => r.age < r.life);
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
    if (this.floaters.length > 48) this.floaters.splice(0, this.floaters.length - 48);
  }

  update(dt: number) {
    this.time += dt;
    this.hudTimer -= dt;
    if (this.banner) this.banner.t += dt;
    this.shake *= Math.exp(-dt * 7.5);
    if (this.shake < 0.15) this.shake = 0;
    this.flash = Math.max(0, this.flash - dt * 2.4);
    this.wallFlash = Math.max(0, this.wallFlash - dt * 3.2);
    this.gunRecoil = Math.max(0, this.gunRecoil - dt * 11);
    this.mechRecoil = Math.max(0, this.mechRecoil - dt * 4.5);
    this.gunFlash = Math.max(0, this.gunFlash - dt * 16);
    this.mechFlash = Math.max(0, this.mechFlash - dt * 7);
    this.updateFx(dt);
    if (this.phase === 'playing') this.updatePlaying(dt);
    else if (this.phase === 'attract') this.updateAttract(dt);
    else if (this.phase === 'gameover') this.gameoverT += dt;
    this.emitHud();
  }

  draw() {
    if (!this.renderer) return;
    this.renderer.draw(this);
  }
}
