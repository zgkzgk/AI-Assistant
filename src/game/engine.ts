import {
  createLayout,
  type Layout,
  VIEW_W,
  MAX_UNITS,
  MAX_ACTIVE_ENEMIES,
  RED_COLS,
  GATE_COUNT,
  GATE_END_T,
  LANE_BOUNDS,
  LANE_CX,
} from './layout';
import { buildSprites, type Sprites } from './sprites';
import { buildTerrain, buildHordeTile, buildHordeFull, buildVignette, buildGlow } from './terrain';
import { Sfx } from './audio';
import type { GamePhase, HudState, Lane, RunResult } from './types';

interface Enemy {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  elite: boolean;
  wob: number;
  wobAmp: number;
}

interface BossState {
  active: boolean;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  smashT: number;
  smashAnim: number;
  hitFlash: number;
  delay: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'spark' | 'ring' | 'debris' | 'glow';
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  stroke: string;
  size: number;
  life: number;
  max: number;
  vy: number;
}

interface Tracer {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  max: number;
  color: string;
  width: number;
}

interface Shell {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
  dur: number;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  ph: number;
}

export interface EngineCallbacks {
  onHud: (h: HudState) => void;
  onGameOver: (r: RunResult) => void;
}

const BEST_KEY = 'frostline99.best.v2';

export class FrostGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cb: EngineCallbacks;
  private sfx = new Sfx();
  private sprites: Sprites;
  private hordeTiles: HTMLCanvasElement[];
  private hordeFull: HTMLCanvasElement;
  private vignette: HTMLCanvasElement;
  private glowBlue: HTMLCanvasElement;
  private glowYellow: HTMLCanvasElement;
  private L: Layout;
  private terrain: HTMLCanvasElement;
  private pxScale = 1;
  private dpr = 1;
  private raf = 0;
  private lastTs = 0;
  private time = 0;
  private destroyed = false;
  private ro: ResizeObserver | null = null;

  phase: GamePhase = 'attract';
  private best = 0;
  private defense = 100;
  private score = 0;
  private wave = 0;
  private units = 36;
  private combo = 0;
  private comboTimer = 0;
  private overdrive = 0;
  private charge = 0;
  private leftKills = 5;
  private rightKills = 888;
  private lane: Lane = 'left';
  private muted = false;

  // wave / battle
  private quota = 180;
  private alive = 0;
  private spawnRemaining = 0;
  private spawnTimer = 0;
  private spawnRow = 0;
  private lineY = 0;
  private lineImpulse = 0;
  private waveClearTimer = -1;
  private intermission = 0;
  private bannerT = 0;
  private bannerText = '';
  private bannerSub = '';
  private enemies: Enemy[] = [];
  private boss: BossState = {
    active: false,
    x: VIEW_W / 2,
    y: 0,
    hp: 0,
    maxHp: 0,
    smashT: 0,
    smashAnim: 0,
    hitFlash: 0,
    delay: 0,
  };
  private bossWarnT = 0;
  private breach = 0;

  // rover
  private rx = 200;
  private ry = 1200;
  private tx = 200;
  private ty = 1200;
  private dragging = false;
  private leftTimer = 0;
  private floatTimer = 0;
  private squadCx = 200;
  private squadCy = 1300;

  // fx
  private particles: Particle[] = [];
  private floats: FloatText[] = [];
  private tracers: Tracer[] = [];
  private shells: Shell[] = [];
  private snow: Snowflake[] = [];
  private shake = 0;
  private flash = 0;
  private flashColor = '255,255,255';
  private gunFlash = 0;
  private fireRightTimer = 0;
  private fireLeftTimer = 0;
  private sparkTimer = 0;
  private cardinalTimer = 0;
  private hudTimer = 0;
  private blueAccum = 0;
  private gameoverT = 0;
  private attractT = 0;
  private overdrivePulse = 0;
  private squadOffsets: { ox: number; oy: number; ph: number; kind: number }[] = [];

  constructor(canvas: HTMLCanvasElement, cb: EngineCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.cb = cb;
    this.sprites = buildSprites();
    this.hordeTiles = [buildHordeTile(777), buildHordeTile(991), buildHordeTile(1337)];
    this.glowBlue = buildGlow('rgba(150, 216, 255, 0.95)', 'rgba(90, 180, 255, 0.35)');
    this.glowYellow = buildGlow('rgba(255, 240, 150, 0.95)', 'rgba(255, 205, 60, 0.35)');
    const rect = canvas.getBoundingClientRect();
    const startH = rect.width > 4 ? VIEW_W * (rect.height / rect.width) : 1900;
    this.L = createLayout(Math.max(1400, startH));
    this.terrain = buildTerrain(this.L, this.sprites);
    this.hordeFull = buildHordeFull(this.L, this.hordeTiles);
    this.vignette = buildVignette(this.L);
    this.buildSquadOffsets();
    this.loadBest();
    this.resetState('attract');
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.bindPointer();
    this.lastTs = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    this.syncHud(true);
  }

  // ---------- lifecycle ----------
  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.ro = null;
    this.unbindPointer();
  }

  startRun() {
    this.sfx.unlock();
    this.resetState('playing');
    this.sfx.start();
    this.startWave(1);
    this.bannerText = '第 1 波';
    this.bannerSub = '守住防线';
    this.bannerT = 2.1;
    this.syncHud(true);
  }

  togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.syncHud(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTs = performance.now();
      this.syncHud(true);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.sfx.muted = this.muted;
    this.syncHud(true);
  }

  unlockAudio() {
    this.sfx.unlock();
  }

  click() {
    this.sfx.unlock();
    this.sfx.click();
  }

  setLane(lane: Lane) {
    if (this.phase !== 'playing') return;
    this.sfx.unlock();
    this.lane = lane;
    this.tx = this.L.W * LANE_CX[lane];
    if (lane === 'center') {
      this.ty = this.L.roverStartY - this.L.H * 0.01;
    } else {
      this.ty = this.L.roverStartY;
    }
    this.dragging = false;
    this.syncHud(true);
  }
  // ---------- setup / helpers ----------
  private loadBest() {
    try {
      this.best = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch {
      this.best = 0;
    }
  }

  private saveBest() {
    try {
      localStorage.setItem(BEST_KEY, String(this.best));
    } catch {
      /* ignore */
    }
  }

  private buildSquadOffsets() {
    this.squadOffsets = [];
    const cols = 7;
    for (let i = 0; i < 38; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const ox = (c - (cols - 1) / 2) * 1.02 + (r % 2 ? 0.5 : 0);
      const oy = (r - 2.5) * 0.92;
      this.squadOffsets.push({ ox, oy, ph: i * 1.37, kind: i % 2 });
    }
  }

  private rebuildSnow() {
    const L = this.L;
    this.snow = [];
    for (let i = 0; i < 64; i++) {
      this.snow.push({
        x: Math.random() * L.W,
        y: Math.random() * L.H,
        r: 1.2 + Math.random() * 2.6,
        vy: 26 + Math.random() * 60,
        vx: -12 - Math.random() * 26,
        ph: Math.random() * Math.PI * 2,
      });
    }
  }

  private resetState(phase: GamePhase) {
    const L = this.L;
    this.phase = phase;
    this.defense = 100;
    this.score = 0;
    this.wave = 0;
    this.units = phase === 'attract' ? 172 : 72;
    this.combo = 0;
    this.comboTimer = 0;
    this.overdrive = 0;
    this.charge = 0;
    this.leftKills = phase === 'attract' ? 5 : 0;
    this.rightKills = phase === 'attract' ? 888 : 0;
    this.lane = 'left';
    this.quota = 180;
    this.alive = 0;
    this.spawnRemaining = 0;
    this.spawnTimer = 0;
    this.spawnRow = 0;
    this.lineY = L.battleBaseY;
    this.lineImpulse = 0;
    this.waveClearTimer = -1;
    this.intermission = 0;
    this.bannerT = 0;
    this.bannerText = '';
    this.bannerSub = '';
    this.enemies.length = 0;
    this.boss = { active: false, x: L.W * 0.5, y: -L.H * 0.2, hp: 0, maxHp: 0, smashT: 0, smashAnim: 0, hitFlash: 0, delay: 0 };
    this.bossWarnT = 0;
    this.breach = 0;
    this.particles.length = 0;
    this.floats.length = 0;
    this.tracers.length = 0;
    this.shells.length = 0;
    this.shake = 0;
    this.flash = 0;
    this.gunFlash = 0;
    this.fireRightTimer = 0;
    this.fireLeftTimer = 0;
    this.sparkTimer = 0;
    this.cardinalTimer = 0;
    this.leftTimer = 0;
    this.floatTimer = 0;
    this.blueAccum = 0;
    this.gameoverT = 0;
    this.overdrivePulse = 0;
    this.rx = this.tx = L.W * LANE_CX.left;
    this.ry = this.ty = L.roverStartY;
    this.dragging = false;
    this.squadCx = this.rx;
    this.squadCy = this.ry + L.H * 0.085;
    this.hudTimer = 0;
  }

  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(rect.width, 1);
    const cssH = Math.max(rect.height, 1);
    const H = Math.max(1200, VIEW_W * (cssH / cssW));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxW = Math.max(1, Math.round(cssW * dpr));
    const pxH = Math.max(1, Math.round(cssH * dpr));
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }
    this.dpr = dpr;
    this.pxScale = pxW / VIEW_W;
    if (!this.L || Math.abs(this.L.H - H) > 3) {
      const prev = this.L;
      const L = createLayout(H);
      this.L = L;
      this.terrain = buildTerrain(L, this.sprites);
      this.hordeFull = buildHordeFull(L, this.hordeTiles);
      this.vignette = buildVignette(L);
      this.rebuildSnow();
      if (prev && prev.H > 0) {
        const ry = this.ry / prev.H;
        const ty = this.ty / prev.H;
        const rx = this.rx / prev.W;
        const txF = this.tx / prev.W;
        this.ry = ry * L.H;
        this.ty = ty * L.H;
        this.rx = rx * L.W;
        this.tx = txF * L.W;
        this.lineY = (this.lineY / prev.H) * L.H;
        this.squadCy = (this.squadCy / prev.H) * L.H;
        for (const e of this.enemies) {
          e.y = (e.y / prev.H) * L.H;
        }
        if (this.boss.active) this.boss.y = (this.boss.y / prev.H) * L.H;
      }
    }
  }

  private onPointerDown = (ev: PointerEvent) => {
    if (this.phase !== 'playing') return;
    this.sfx.unlock();
    this.dragging = true;
    try {
      this.canvas.setPointerCapture(ev.pointerId);
    } catch {
      /* ignore */
    }
    this.pointerToRover(ev);
    ev.preventDefault();
  };

  private onPointerMove = (ev: PointerEvent) => {
    if (!this.dragging || this.phase !== 'playing') return;
    this.pointerToRover(ev);
  };

  private onPointerUp = (ev: PointerEvent) => {
    this.dragging = false;
    try {
      this.canvas.releasePointerCapture(ev.pointerId);
    } catch {
      /* ignore */
    }
  };

  private pointerToRover(ev: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    const lx = ((ev.clientX - rect.left) / Math.max(rect.width, 1)) * this.L.W;
    const ly = ((ev.clientY - rect.top) / Math.max(rect.height, 1)) * this.L.H;
    this.tx = Math.min(this.L.W * 0.86, Math.max(this.L.W * 0.14, lx));
    this.ty = Math.min(this.L.roverYMax, Math.max(this.L.roverYMin, ly));
  }

  private bindPointer() {
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
  }

  private unbindPointer() {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
  }

  private syncHud(force: boolean) {
    const key = [
      this.phase,
      Math.round(this.defense),
      this.score,
      this.wave,
      this.combo,
      Math.round(this.charge * 50),
      this.overdrive > 0 ? 1 : 0,
      this.units,
      this.leftKills,
      this.rightKills,
      this.muted ? 1 : 0,
      this.lane,
      this.best,
    ].join('|');
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.cb.onHud({
      phase: this.phase,
      defense: Math.max(0, Math.round(this.defense)),
      score: this.score,
      wave: Math.max(1, this.wave),
      combo: this.combo,
      charge: Math.min(1, this.charge),
      overdrive: this.overdrive,
      units: this.units,
      leftKills: this.leftKills,
      rightKills: this.rightKills,
      muted: this.muted,
      lane: this.lane,
      best: this.best,
    });
  }
  private lastHudKey = '';

  // ---------- waves ----------
  private startWave(n: number) {
    const L = this.L;
    this.wave = n;
    this.quota = Math.min(476, 150 + 30 * n);
    this.spawnRemaining = this.quota;
    this.spawnTimer = 0;
    this.spawnRow = 0;
    this.waveClearTimer = -1;
    this.intermission = 0;
    this.bossWarnT = 0;
    this.breach = 0;
    if (n >= 2) {
      const hp = Math.round(950 * Math.pow(1.42, n - 2) + 350);
      this.boss = {
        active: false,
        x: L.W * 0.5,
        y: -L.H * 0.2,
        hp,
        maxHp: hp,
        smashT: 1.5,
        smashAnim: 0,
        hitFlash: 0,
        delay: 1.6,
      };
      this.bossWarnT = 2.2;
    }
  }

  private spawnEnemyRow() {
    const L = this.L;
    const W = L.W;
    const baseHp = 10 * Math.pow(1.34, Math.max(0, this.wave - 1)) + this.wave * 1.5;
    const baseSpeed = Math.min(230, (58 + 4.6 * this.wave) * L.k);
    const rowIndex = this.spawnRow;
    // red horde masses right at the front line (dense carpet fills above it)
    const rowTop = this.lineY - L.H * 0.022 - rowIndex * L.rowGap * 1.16;
    for (let c = 0; c < RED_COLS; c++) {
      if (this.spawnRemaining <= 0 || this.enemies.length >= MAX_ACTIVE_ENEMIES) break;
      this.spawnRemaining--;
      const refY = Math.max(0, Math.min(L.H * 0.5, rowTop));
      const l = L.roadLeft(refY) + W * 0.048;
      const r = L.roadRight(refY) - W * 0.048;
      const x = l + (r - l) * ((c + 0.5 + (Math.random() - 0.5) * 0.5) / RED_COLS);
      const y = rowTop - L.rowGap * 0.3 + Math.sin(c * 1.7 + rowIndex * 0.9) * L.H * 0.003;
      const elite = rowIndex * RED_COLS + c > 0 && (rowIndex * RED_COLS + c) % 17 === 16;
      const speed = baseSpeed * (elite ? 0.86 : 1) * (0.88 + Math.random() * 0.24);
      const hp = baseHp * (elite ? 3.3 : 1);
      this.enemies.push({
        x,
        y,
        hp,
        maxHp: hp,
        speed,
        elite,
        wob: Math.random() * Math.PI * 2,
        wobAmp: 4 + Math.random() * 9,
      });
    }
    this.spawnRow++;
  }

  private frontEnemy(): Enemy | null {
    let best: Enemy | null = null;
    for (const e of this.enemies) {
      if (!best || e.y > best.y) best = e;
    }
    return best;
  }

  private bossInBand(): boolean {
    const b = this.boss;
    return b.active && b.y > this.lineY - this.L.H * 0.24;
  }

  private killEnemy(e: Enemy, source: 'blue' | 'right' | 'left' | 'shell') {
    const idx = this.enemies.indexOf(e);
    if (idx < 0) return;
    this.enemies[idx] = this.enemies[this.enemies.length - 1];
    this.enemies.pop();
    this.emitHit(e.x, e.y, e.elite);
    if (source === 'left' || source === 'shell') this.leftKills++;
    else this.rightKills++;
    this.score += e.elite ? 8 : 2;
    if (e.elite) {
      this.particles.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.32, max: 0.32, size: 26, color: '255,190,90', kind: 'ring' });
    }
  }

  private damageBoss(amount: number) {
    const b = this.boss;
    if (!b.active) return;
    b.hp -= amount;
    b.hitFlash = 0.09;
    if (b.hp <= 0) {
      b.hp = 0;
      const bonus = 240 + 120 * this.wave;
      this.score += bonus;
      this.rightKills += 30;
      this.floats.push({
        x: b.x,
        y: b.y - this.L.bossSize * 0.42,
        text: `BOSS 击破 +${bonus}`,
        color: '#ffe45c',
        stroke: '#6b2a00',
        size: 42,
        life: 1.8,
        max: 1.8,
        vy: -44,
      });
      this.explode(b.x, b.y, true);
      this.shake = Math.max(this.shake, 22);
      this.flash = 0.75;
      this.flashColor = '255, 224, 130';
      this.sfx.boom();
      b.active = false;
      b.y = -99999;
      this.breach = 0;
    }
  }

  private applyBlueDamage(total: number) {
    if (total <= 0) return;
    if (this.bossInBand()) {
      this.damageBoss(total);
      return;
    }
    let remain = total;
    let guard = 0;
    while (remain > 0.0001 && guard++ < 4) {
      const e = this.frontEnemy();
      if (!e) break;
      const dmg = Math.min(remain, e.hp);
      e.hp -= dmg;
      remain -= dmg;
      if (e.hp <= 0.0001) this.killEnemy(e, 'blue');
    }
  }

  private applyRightShot(dmg: number) {
    if (this.bossInBand()) {
      this.damageBoss(dmg);
      return;
    }
    const e = this.frontEnemy();
    if (!e) return;
    e.hp -= dmg;
    if (e.hp <= 0.0001) this.killEnemy(e, 'right');
  }

  private fireLeftShell(dmg: number) {
    const L = this.L;
    const p = this.leftHeroPos();
    const targetBoss = this.bossInBand();
    let tx = L.W * 0.5;
    let ty = this.lineY;
    if (targetBoss) {
      tx = this.boss.x;
      ty = this.boss.y;
    } else {
      const e = this.frontEnemy();
      if (e) {
        tx = e.x;
        ty = e.y;
      } else {
        tx = L.roadCx(this.lineY);
        ty = this.lineY;
      }
    }
    this.shells.push({ x1: p.x + 26, y1: p.y - 22, x2: tx, y2: ty, t: 0, dur: 0.24 });
    this.sfx.shoot();
  }

  private resolveLeftShell(s: Shell) {
    const L = this.L;
    const wave = this.wave;
    const mult = (1 + this.combo * 0.008) * (this.overdrive > 0 ? 1.25 : 1);
    const dmg = (30 + 7 * wave) * mult;
    this.particles.push({ x: s.x2, y: s.y2, vx: 0, vy: 0, life: 0.4, max: 0.4, size: 64 + wave * 4, color: '120, 220, 255', kind: 'ring' });
    this.explode(s.x2, s.y2, false);
    if (this.bossInBand()) {
      this.damageBoss(dmg * 1.2);
      return;
    }
    const sorted = this.enemies
      .filter((e) => e.y > this.lineY - L.H * 0.16)
      .sort((a, b) => b.y - a.y)
      .slice(0, 4);
    if (sorted.length === 0) {
      const e = this.frontEnemy();
      if (e) sorted.push(e);
    }
    for (const e of sorted) {
      if (!this.enemies.includes(e)) continue;
      e.hp -= dmg;
      if (e.hp <= 0.0001) this.killEnemy(e, 'shell');
    }
    this.sfx.hit();
  }

  private drop99() {
    const L = this.L;
    const add = Math.min(99, MAX_UNITS - this.units);
    this.units += add;
    const overflow = 99 - add;
    if (overflow > 0) {
      this.defense = Math.min(100, this.defense + overflow * 0.03);
      this.score += overflow * 6;
    }
    this.floats.push({
      x: this.rx,
      y: this.ry - L.H * 0.03,
      text: '+99',
      color: '#fff05a',
      stroke: '#6b4300',
      size: 64,
      life: 1.0,
      max: 1.0,
      vy: -90,
    });
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 80 + Math.random() * 220;
      this.particles.push({
        x: this.rx + (Math.random() - 0.5) * L.W * 0.08,
        y: this.ry + (Math.random() - 0.5) * L.H * 0.02,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.7 - 60,
        life: 0.5 + Math.random() * 0.35,
        max: 0.85,
        size: 5 + Math.random() * 6,
        color: '255, 224, 90',
        kind: 'spark',
      });
    }
    this.particles.push({ x: this.rx, y: this.ry, vx: 0, vy: 0, life: 0.45, max: 0.45, size: 90, color: '255, 226, 90', kind: 'ring' });
    this.shake = Math.max(this.shake, 7);
    this.flash = Math.max(this.flash, 0.16);
    this.flashColor = '255, 226, 110';
    this.sfx.drop();
  }

  private emitHit(x: number, y: number, elite: boolean) {
    const n = elite ? 5 : 3;
    const cols = ['255, 240, 220', '255, 120, 110', '255, 196, 160', '160, 224, 255'];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 140;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 0.2 + Math.random() * 0.2,
        max: 0.4,
        size: 2.2 + Math.random() * 3,
        color: cols[(Math.random() * cols.length) | 0],
        kind: 'spark',
      });
    }
    if (elite || Math.random() < 0.16) {
      this.particles.push({ x, y, vx: 0, vy: 0, life: 0.24, max: 0.24, size: elite ? 26 : 14, color: '255, 236, 210', kind: 'ring' });
    }
  }

  private explode(x: number, y: number, big: boolean) {
    const n = big ? 40 : 14;
    const cols = ['255, 236, 160', '255, 150, 80', '255, 255, 255', '255, 90, 70'];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (big ? 120 : 60) + Math.random() * (big ? 420 : 200);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 60,
        life: 0.35 + Math.random() * (big ? 0.6 : 0.3),
        max: big ? 0.95 : 0.65,
        size: (big ? 6 : 3.4) + Math.random() * 7,
        color: cols[(Math.random() * cols.length) | 0],
        kind: big && i % 3 === 0 ? 'debris' : 'spark',
      });
    }
    this.particles.push({ x, y, vx: 0, vy: 0, life: big ? 0.7 : 0.38, max: big ? 0.7 : 0.38, size: big ? 210 : 74, color: big ? '255, 214, 120' : '120, 220, 255', kind: 'ring' });
  }

  private leftHeroPos() {
    const L = this.L;
    return { x: L.platformW * 0.54, y: L.platformTop - L.platformH * 0.12 };
  }

  private rightHeroPos() {
    const L = this.L;
    return { x: L.W - L.platformW * 0.52, y: L.platformTop - L.platformH * 0.24 };
  }

  // ---------- update ----------
  private update(dt: number) {
    const L = this.L;
    const W = L.W;
    const H = L.H;

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 34);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.gunFlash > 0) this.gunFlash = Math.max(0, this.gunFlash - dt);
    if (this.bannerT > 0) this.bannerT = Math.max(0, this.bannerT - dt);
    if (this.bossWarnT > 0) this.bossWarnT = Math.max(0, this.bossWarnT - dt);
    if (this.overdrivePulse > 0) this.overdrivePulse = Math.max(0, this.overdrivePulse - dt);

    // rover
    this.rx += (this.tx - this.rx) * Math.min(1, dt * 8.5);
    this.ry += (this.ty - this.ry) * Math.min(1, dt * 8.5);
    this.rx = Math.min(W * 0.86, Math.max(W * 0.14, this.rx));
    this.ry = Math.min(L.roverYMax, Math.max(L.roverYMin, this.ry));
    let zone: Lane = 'center';
    if (this.rx < W * LANE_BOUNDS.leftEnd) zone = 'left';
    else if (this.rx > W * LANE_BOUNDS.rightStart) zone = 'right';
    this.lane = zone;

    // squad follow
    const sTargetX = this.rx + Math.sin(this.time * 0.5) * W * 0.022;
    const sTargetY = this.ry + H * 0.088 + Math.cos(this.time * 0.7) * H * 0.006;
    this.squadCx += (sTargetX - this.squadCx) * Math.min(1, dt * 2.2);
    this.squadCy += (sTargetY - this.squadCy) * Math.min(1, dt * 2.2);
    const roadMidY = Math.max(L.purpleY + L.purpleH + H * 0.06, L.roverYMin);
    this.squadCy = Math.min(H * 0.935, Math.max(roadMidY, this.squadCy));
    this.squadCx = Math.min(L.roadRight(this.squadCy) - W * 0.08, Math.max(L.roadLeft(this.squadCy) + W * 0.08, this.squadCx));

    // economy: left +1
    if (zone === 'left') {
      this.leftTimer += dt;
      this.comboTimer = 0;
      while (this.leftTimer >= 0.3) {
        this.leftTimer -= 0.3;
        if (this.units < MAX_UNITS) this.units++;
        this.combo++;
        this.floatTimer -= 0.3;
        if (this.floatTimer <= 0) {
          this.floatTimer = 0.42;
          this.floats.push({
            x: this.rx + (Math.random() - 0.5) * W * 0.08,
            y: this.ry - H * 0.024,
            text: '+1',
            color: '#fff6a0',
            stroke: '#7a4a00',
            size: 34,
            life: 0.8,
            max: 0.8,
            vy: -74,
          });
        }
        this.particles.push({ x: this.rx + (Math.random() - 0.5) * W * 0.05, y: this.ry + H * 0.012, vx: 0, vy: -30, life: 0.32, max: 0.32, size: 14, color: '255, 232, 90', kind: 'spark' });
        this.sfx.collect();
        if (this.combo >= 99 && this.overdrive <= 0) {
          this.combo = 0;
          this.overdrive = 8.5;
          this.overdrivePulse = 1.2;
          this.bannerText = '×99 过载';
          this.bannerSub = '火力全开';
          this.bannerT = 1.5;
          this.flash = Math.max(this.flash, 0.34);
          this.flashColor = '120, 220, 255';
          this.shake = Math.max(this.shake, 8);
          this.sfx.overdrive();
        }
      }
    } else {
      this.leftTimer = 0;
      if (this.combo > 0) {
        this.comboTimer += dt;
        if (this.comboTimer > 0.85) {
          this.combo = Math.max(0, this.combo - 1.05 * dt);
        }
      }
    }
    if (this.overdrive > 0) {
      this.overdrive = Math.max(0, this.overdrive - dt);
    }

    // economy: right +99 charge
    if (zone === 'right') {
      const prev = this.charge;
      this.charge += dt / 2.15;
      if (prev < 1 && this.charge >= 1) {
        this.charge -= 1;
        this.drop99();
      }
    }
    this.charge = Math.min(this.charge, 1);

    // combat multipliers
    const dmgMult = zone === 'center' ? 1.35 : 1;
    const comboMult = (1 + this.combo * 0.008) * (this.overdrive > 0 ? 1.25 : 1);

    // spawning
    if (this.spawnRemaining > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEnemyRow();
        this.spawnTimer += 0.13;
      }
    }

    // boss
    const b = this.boss;
    if (b.maxHp > 0 && b.hp > 0) {
      if (!b.active) {
        b.delay -= dt;
        if (b.delay <= 0) {
          b.active = true;
          b.y = -H * 0.16;
          b.smashT = 1.5;
          this.bannerText = 'BOSS 来袭';
          this.bannerSub = '击退白毛巨汉';
          this.bannerT = 1.8;
          this.shake = Math.max(this.shake, 8);
        }
      } else {
        const bossSpeed = (132 + 10 * this.wave) * L.k;
        const targetY = this.lineY - L.bossSize * 0.36;
        if (b.y < targetY) {
          b.y = Math.min(targetY, b.y + bossSpeed * dt);
        }
        const sw = Math.sin(this.time * 0.9) * W * 0.055;
        b.x = W * 0.5 + sw;
        if (b.y >= targetY - 2) {
          b.smashT -= dt;
          if (b.smashT <= 0) {
            b.smashT = 1.18;
            b.smashAnim = 0.38;
            this.defense = Math.max(0, this.defense - (5 + 1.2 * this.wave));
            this.units = Math.max(0, this.units - 10);
            this.lineImpulse += H * 0.011;
            this.shake = Math.max(this.shake, 15);
            this.flash = Math.max(this.flash, 0.42);
            this.flashColor = '255, 90, 60';
            const ix = b.x;
            const iy = this.lineY;
            for (let i = 0; i < 22; i++) {
              const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
              const sp = 120 + Math.random() * 420;
              this.particles.push({
                x: ix + (Math.random() - 0.5) * W * 0.12,
                y: iy,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp * 0.75,
                life: 0.35 + Math.random() * 0.45,
                max: 0.8,
                size: 4 + Math.random() * 7,
                color: Math.random() > 0.5 ? '255, 255, 255' : '150, 210, 255',
                kind: 'debris',
              });
            }
            this.particles.push({ x: ix, y: iy, vx: 0, vy: 0, life: 0.45, max: 0.45, size: 150, color: '255, 236, 220', kind: 'ring' });
            this.sfx.smash();
            this.breach = Math.min(1, this.breach + 0.2);
            if (this.breach >= 1) {
              this.endRun('broke');
              return;
            }
          }
        }
        if (b.smashAnim > 0) b.smashAnim = Math.max(0, b.smashAnim - dt);
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
      }
    }

    // move enemies toward battle line
    if (this.lineImpulse > 0) this.lineImpulse *= Math.exp(-dt * 1.5);
    const load = this.quota > 0 ? Math.min(1, this.enemies.length / this.quota) : 0;
    let targetLine = L.battleBaseY + H * 0.078 * load;
    if (b.active) targetLine += H * 0.02;
    if (this.overdrive > 0) targetLine -= H * 0.008;
    targetLine += this.lineImpulse;
    targetLine = Math.min(L.purpleY + H * 0.035, Math.max(H * 0.16, targetLine));
    this.lineY += (targetLine - this.lineY) * Math.min(1, dt * 0.95);
    if (this.lineY < H * 0.16) this.lineY = H * 0.16;

    for (const e of this.enemies) {
      e.wob += dt * 5;
      const limit = this.lineY - H * 0.004 + Math.sin(e.wob) * H * 0.0035;
      if (e.y < limit) {
        e.y = Math.min(limit, e.y + e.speed * dt);
      } else {
        e.y = limit;
      }
      const minX = L.roadLeft(e.y) + W * 0.035;
      const maxX = L.roadRight(e.y) - W * 0.035;
      const cx = L.roadCx(e.y);
      e.x = Math.max(minX, Math.min(maxX, cx + (e.x - cx) * (1 - dt * 0.15)));
    }

    // blue wall DPS
    const blueDps = this.units * (0.58 + 0.035 * this.wave) * dmgMult;
    if (blueDps > 0) this.applyBlueDamage(blueDps * dt);
    this.blueAccum += blueDps * dt;

    // right hero shots
    this.fireRightTimer += dt;
    const rightRate = 11;
    const rightDmg = ((20 + 5 * this.wave) * comboMult) / rightRate;
    let shots = 0;
    while (this.fireRightTimer >= 1 / rightRate && shots < 4) {
      this.fireRightTimer -= 1 / rightRate;
      shots++;
      const mz = this.rightMuzzle();
      const mx = mz.x;
      const my = mz.y;
      const tb = this.bossInBand();
      let tx = this.L.roadCx(this.lineY);
      let ty = this.lineY;
      if (tb) {
        tx = b.x + (Math.random() - 0.5) * this.L.bossSize * 0.3;
        ty = b.y + (Math.random() - 0.3) * this.L.bossSize * 0.25;
      } else {
        const fe = this.frontEnemy();
        if (fe) {
          tx = fe.x + (Math.random() - 0.5) * 18;
          ty = fe.y + (Math.random() - 0.5) * 14;
        } else {
          continue;
        }
      }
      this.tracers.push({ x1: mx, y1: my, x2: tx, y2: ty, life: 0.075, max: 0.075, color: '255, 236, 150', width: 3.2 });
      this.gunFlash = 0.06;
      this.applyRightShot(rightDmg);
      this.sfx.shoot();
      if (Math.random() < 0.4) {
        this.particles.push({ x: tx, y: ty, vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 60, life: 0.18, max: 0.18, size: 4, color: '255, 236, 180', kind: 'spark' });
      }
    }
    if (this.fireRightTimer > 0.2) this.fireRightTimer = 0; // no banked shots

    // left hero shell
    this.fireLeftTimer += dt;
    if (this.fireLeftTimer >= 1.42) {
      this.fireLeftTimer -= 1.42;
      const hasTarget = this.bossInBand() || this.frontEnemy();
      if (hasTarget) this.fireLeftShell((30 + 7 * this.wave) * comboMult);
    }

    // shells
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.t += dt;
      if (s.t >= s.dur) {
        this.shells.splice(i, 1);
        this.resolveLeftShell(s);
        if (this.phase !== 'playing') return;
      }
    }

    // wave clear / next wave
    const bossAlive = b.maxHp > 0 && b.hp > 0;
    if (this.waveClearTimer >= 0) {
      this.waveClearTimer -= dt;
      if (this.waveClearTimer <= 0) {
        this.startWave(this.wave + 1);
        this.bannerText = `第 ${this.wave} 波`;
        this.bannerSub = this.wave >= 2 ? 'BOSS 将至' : '守住防线';
        this.bannerT = 1.9;
      }
    } else if (this.spawnRemaining <= 0 && this.enemies.length === 0 && !bossAlive) {
      this.waveClearTimer = 1.5;
      const bonus = 80 + 60 * this.wave;
      this.score += bonus;
      this.defense = Math.min(100, this.defense + 5);
      this.floats.push({
        x: W * 0.5,
        y: H * 0.42,
        text: `第 ${this.wave} 波 清除 +${bonus}`,
        color: '#9ff2ff',
        stroke: '#053a5c',
        size: 40,
        life: 1.5,
        max: 1.5,
        vy: -30,
      });
      this.sfx.waveClear();
    }

    // line pressure drain
    if (this.lineY > H * 0.4) {
      const depth = Math.min(1.8, (this.lineY - H * 0.4) / (H * 0.1));
      this.defense = Math.max(0, this.defense - (0.7 + this.wave * 0.22) * depth * dt);
    }

    // contact sparks along the front
    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0) {
      this.sparkTimer = 0.05;
      const cx = L.roadCx(this.lineY) + (Math.random() - 0.5) * L.roadHalfW(this.lineY) * 1.3;
      this.particles.push({
        x: cx,
        y: this.lineY + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 90,
        vy: -30 - Math.random() * 90,
        life: 0.2 + Math.random() * 0.22,
        max: 0.42,
        size: 2.4 + Math.random() * 3.6,
        color: Math.random() > 0.45 ? '255, 245, 240' : '255, 170, 180',
        kind: 'spark',
      });
    }

    // ambient floating +1 from collect ring
    this.cardinalTimer += dt;
    if (this.cardinalTimer >= 1.6) {
      this.cardinalTimer = 0;
      if (Math.random() < 0.6) {
        this.particles.push({ x: this.rx + (Math.random() - 0.5) * 20, y: this.ry + 10, vx: 0, vy: -20, life: 0.5, max: 0.5, size: 34, color: '255, 230, 110', kind: 'glow' });
      }
    }

    this.updateFx(dt);

    // lose conditions
    if (this.lineY >= L.purpleY - H * 0.006) {
      this.endRun('broke');
      return;
    }
    if (this.defense <= 0) {
      this.endRun('defense');
    }
  }

  private updateAttract(dt: number) {
    const L = this.L;
    const W = L.W;
    if (this.bannerT > 0) this.bannerT = Math.max(0, this.bannerT - dt);
    // gentle rover sway and +1 ring feedback
    this.rx = W * LANE_CX.left + Math.sin(this.time * 0.7) * W * 0.025;
    this.ry = L.roverStartY + Math.sin(this.time * 1.1) * L.H * 0.008;
    this.tx = this.rx;
    this.ty = this.ry;
    this.lineY = L.battleBaseY + Math.sin(this.time * 0.6) * L.H * 0.006;
    this.squadCx += (this.rx + Math.sin(this.time * 0.5) * W * 0.02 - this.squadCx) * Math.min(1, dt * 2);
    this.squadCy += (this.ry + L.H * 0.088 - this.squadCy) * Math.min(1, dt * 2);
    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0) {
      this.sparkTimer = 0.07;
      const cx = L.roadCx(this.lineY) + (Math.random() - 0.5) * L.roadHalfW(this.lineY) * 1.3;
      this.particles.push({
        x: cx,
        y: this.lineY + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 80,
        vy: -30 - Math.random() * 80,
        life: 0.2 + Math.random() * 0.2,
        max: 0.4,
        size: 2.4 + Math.random() * 3.4,
        color: '255, 244, 236',
        kind: 'spark',
      });
    }
    this.floatTimer -= dt;
    if (this.floatTimer <= 0) {
      this.floatTimer = 0.62;
      this.floats.push({
        x: this.rx + (Math.random() - 0.5) * W * 0.08,
        y: this.ry - L.H * 0.024,
        text: '+1',
        color: '#fff6a0',
        stroke: '#7a4a00',
        size: 34,
        life: 0.9,
        max: 0.9,
        vy: -70,
      });
    }
    this.updateFx(dt);
  }

  private updateFx(dt: number) {
    const L = this.L;
    const W = L.W;
    const H = L.H;
    // snow
    for (const s of this.snow) {
      s.y += s.vy * dt;
      s.x += (s.vx + Math.sin(this.time * 0.8 + s.ph) * 16) * dt;
      if (s.y > H + 10) {
        s.y = -10;
        s.x = Math.random() * W;
      }
      if (s.x < -10) s.x = W + 10;
    }
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'spark' || p.kind === 'debris') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.kind === 'debris' ? 620 : 200) * dt;
        p.vx *= 1 - dt * 1.5;
      }
    }
    // tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) this.tracers.splice(i, 1);
    }
    // floats
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }

  private endRun(reason: 'broke' | 'defense') {
    if (this.phase !== 'playing') return;
    this.phase = 'gameover';
    this.gameoverT = 0;
    this.shake = 26;
    this.flash = 0.85;
    this.flashColor = '255, 70, 60';
    this.dragging = false;
    const prevBest = this.best;
    const isNewBest = this.score > prevBest;
    if (isNewBest) {
      this.best = this.score;
      this.saveBest();
    }
    this.sfx.fail();
    void reason;
    this.syncHud(true);
    this.cb.onGameOver({ score: this.score, wave: Math.max(1, this.wave), best: this.best, isNewBest });
  }
  // ---------- render ----------
  private render() {
    const ctx = this.ctx;
    const L = this.L;
    const W = L.W;
    const H = L.H;
    const f = this.pxScale;
    ctx.setTransform(f, 0, 0, f, 0, 0);
    ctx.imageSmoothingEnabled = true;

    let camX = 0;
    let camY = 0;
    if (this.shake > 0.2) {
      camX = (Math.random() - 0.5) * this.shake;
      camY = (Math.random() - 0.5) * this.shake;
    }
    const breathe = Math.sin(this.time * 0.55) * 3.5;
    ctx.save();
    ctx.translate(W / 2 + camX, H / 2 + camY + breathe);
    ctx.scale(1.012, 1.012);
    ctx.translate(-W / 2, -H / 2);

    // terrain
    ctx.drawImage(this.terrain, 0, 0, this.terrain.width, this.terrain.height, 0, 0, W, H);

    // gates
    this.drawGates(ctx);

    // scene layers
    this.drawRedZone(ctx);
    if (this.phase !== 'attract') this.drawEnemies(ctx);
    this.drawBlueWall(ctx);
    this.drawPurpleBar(ctx);
    this.drawPlatforms(ctx);
    this.drawDeck(ctx);
    this.drawFx(ctx);
    this.drawSnow(ctx);
    this.drawBanner(ctx);

    ctx.restore();

    // vignette (prebaked)
    ctx.drawImage(this.vignette, 0, 0, this.vignette.width, this.vignette.height, 0, 0, W, H);

    // overdrive border glow
    if (this.overdrive > 0) {
      const a = 0.2 + 0.14 * Math.sin(this.time * 10);
      const og = ctx.createLinearGradient(0, 0, 0, H);
      og.addColorStop(0, `rgba(90, 210, 255, ${a})`);
      og.addColorStop(0.4, 'rgba(90, 210, 255, 0)');
      og.addColorStop(1, `rgba(255, 220, 90, ${a})`);
      ctx.strokeStyle = og;
      ctx.lineWidth = 16;
      ctx.strokeRect(6, 6, W - 12, H - 12);
    }

    if (this.phase === 'gameover') {
      this.drawGameOverScene(ctx);
    }

    if (this.flash > 0.001) {
      ctx.fillStyle = `rgba(${this.flashColor}, ${Math.min(0.7, this.flash * 0.62)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  private drawGates(ctx: CanvasRenderingContext2D) {
    const L = this.L;
    const W = L.W;
    const H = L.H;
    const endY = H * GATE_END_T;
    const activeSide = this.phase === 'playing' || this.phase === 'paused' ? this.lane : 'left';
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 6.5);
    for (let i = 0; i < GATE_COUNT; i++) {
      const u = (i + 0.4) / GATE_COUNT;
      const y = H * 0.004 + Math.pow(u, 0.95) * (endY - H * 0.004);
      const g = L.gateScale(y);
      const gw = L.gateW * g;
      const gh = L.gateH * g;
      // left blue gate
      const lx = L.leftGateCx(y);
      if (activeSide === 'left') {
        ctx.save();
        ctx.globalAlpha = 0.38 + 0.3 * pulse;
        ctx.drawImage(this.glowBlue, lx - gw * 1.05, y - gh * 1.1, gw * 2.1, gh * 2.2);
        ctx.restore();
      }
      ctx.drawImage(this.sprites.gateBlue.canvas, lx - gw / 2, y - gh / 2, gw, gh);
      // right yellow gate
      const rx = L.rightGateCx(y);
      if (activeSide === 'right') {
        ctx.save();
        ctx.globalAlpha = 0.4 + 0.3 * pulse;
        ctx.drawImage(this.glowYellow, rx - gw * 1.05, y - gh * 1.1, gw * 2.1, gh * 2.2);
        ctx.restore();
      }
      ctx.drawImage(this.sprites.gateYellow.canvas, rx - gw / 2, y - gh / 2, gw, gh);
    }
    void W;
  }

  private drawRedZone(ctx: CanvasRenderingContext2D) {
    const L = this.L;
    const W = L.W;
    const H = L.H;
    const frontY = this.lineY;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(L.roadLeft(-20), -30);
    for (let y = 0; y <= frontY; y += 22) ctx.lineTo(L.roadLeft(y), y);
    ctx.lineTo(L.roadLeft(frontY), frontY);
    ctx.lineTo(L.roadRight(frontY), frontY);
    for (let y = frontY; y >= 0; y -= 22) ctx.lineTo(L.roadRight(y), y);
    ctx.lineTo(L.roadRight(-20), -30);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#650912';
    ctx.fillRect(0, -40, W, frontY + 60);
    const hgt = H * 0.62;
    ctx.drawImage(this.hordeFull, 0, 0, this.hordeFull.width, this.hordeFull.height, 0, 0, W, hgt);
    // darken the far top slightly
    const topG = ctx.createLinearGradient(0, 0, 0, H * 0.14);
    topG.addColorStop(0, 'rgba(30, 4, 10, 0.45)');
    topG.addColorStop(1, 'rgba(30, 4, 10, 0)');
    ctx.fillStyle = topG;
    ctx.fillRect(0, 0, W, H * 0.14);
    ctx.restore();
  }

  private drawEnemies(ctx: CanvasRenderingContext2D) {
    const L = this.L;
    const H = L.H;
    const frontY = this.lineY + 8;
    const sprites = this.sprites;
    for (const e of this.enemies) {
      if (e.y < -40 || e.y > frontY + 30) continue;
      const t = Math.max(0, Math.min(1, e.y / H));
      const scale = 0.62 + 0.42 * t;
      const spr = e.elite ? sprites.redElite : sprites.redEnemy;
      const mul = e.elite ? 1.5 : 1.5;
      const w = spr.w * scale * mul;
      const h = spr.h * scale * mul;
      const ox = Math.sin(e.wob) * e.wobAmp * 0.4;
      ctx.drawImage(spr.canvas, e.x + ox - w / 2, e.y - h * 0.72, w, h);
    }
    // boss
    const b = this.boss;
    if (b.active && b.hp > 0 && b.y > -H * 0.2 && this.phase !== 'gameover') {
      const size = L.bossSize * (1 + b.hitFlash * 0.35);
      const bh = size * (262 / 280);
      const bob = Math.sin(this.time * 3.2) * 4;
      let punchX = 0;
      let punchY = 0;
      if (b.smashAnim > 0) {
        const p = Math.sin((b.smashAnim / 0.38) * Math.PI);
        punchY = p * size * 0.06;
        punchX = Math.sin(this.time * 60) * p * 6;
      }
      ctx.fillStyle = 'rgba(12, 6, 10, 0.35)';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + bh * 0.42, size * 0.36, size * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(sprites.boss.canvas, b.x + punchX - size / 2, b.y + bob + punchY - bh / 2, size, bh);
      if (b.hitFlash > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.16, b.hitFlash * 1.6);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + bob, size * 0.3, bh * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      this.drawBossBar(ctx, b);
    }
  }

  private drawBossBar(ctx: CanvasRenderingContext2D, b: BossState) {
    const L = this.L;
    const W = L.W;
    const H = L.H;
    const bw = W * 0.42;
    const bh = H * 0.017;
    let by = b.y - L.bossSize * 0.56;
    by = Math.max(H * 0.062, by);
    const bx = W / 2 - bw / 2;
    const ratio = Math.max(0, Math.min(1, b.hp / Math.max(1, b.maxHp)));
    ctx.save();
    // backing plate
    ctx.fillStyle = 'rgba(10, 10, 16, 0.82)';
    roundRectPath(ctx, bx - 6, by - 6, bw + 12, bh + 12, bh * 0.55);
    ctx.fill();
    // track
    ctx.fillStyle = '#3a0a0e';
    roundRectPath(ctx, bx, by, bw, bh, bh * 0.45);
    ctx.fill();
    // fill
    const g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, '#ff6a5a');
    g.addColorStop(0.5, '#ee1c2a');
    g.addColorStop(1, '#a80813');
    ctx.fillStyle = g;
    roundRectPath(ctx, bx, by, Math.max(bh * 0.6, bw * ratio), bh, bh * 0.45);
    ctx.fill();
    // gloss
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    roundRectPath(ctx, bx + 4, by + 2, Math.max(0, bw * ratio - 8), bh * 0.38, bh * 0.2);
    ctx.fill();
    // border
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(255, 244, 236, 0.92)';
    roundRectPath(ctx, bx, by, bw, bh, bh * 0.45);
    ctx.stroke();
    // hp number
    const txt = String(Math.ceil(b.hp));
    ctx.font = `900 ${Math.round(W * 0.095)}px "Arial Black", Impact, "Noto Sans SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(7, W * 0.012);
    ctx.strokeStyle = '#17070a';
    ctx.strokeText(txt, W / 2, by - 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(txt, W / 2, by - 2);
    ctx.restore();
  }

  private drawBlueWall(ctx: CanvasRenderingContext2D) {
    const L = this.L;
    const W = L.W;
    const H = L.H;
    const units = this.phase === 'attract' ? 172 : this.units;
    const cols = 26;
    const rows = Math.max(0, Math.min(14, Math.ceil(units / 18)));
    if (rows <= 0) return;
    const top = this.lineY + H * 0.003;
    const bh = L.rowGap * 1.16;
    const midY = top + rows * bh * 0.5;
    const l = L.roadLeft(midY) + W * 0.018;
    const r = L.roadRight(midY) - W * 0.018;
    const bw = (r - l) / cols;
    const bead = this.sprites.bead;

    // solid base
    ctx.fillStyle = '#071a52';
    roundRectPath(ctx, l - 4, top - 2, r - l + 8, rows * bh + 6, 16);
    ctx.fill();
    const baseG = ctx.createLinearGradient(0, top, 0, top + rows * bh);
    baseG.addColorStop(0, '#123a9e');
    baseG.addColorStop(0.5, '#0a2a7e');
    baseG.addColorStop(1, '#05143f');
    ctx.fillStyle = baseG;
    roundRectPath(ctx, l - 2, top, r - l + 4, rows * bh + 2, 14);
    ctx.fill();

    for (let rr = 0; rr < rows; rr++) {
      const y = top + rr * bh + bh * 0.52;
      const offset = rr % 2 ? bw * 0.5 : 0;
      const rowScale = 1.42 * (0.78 + 0.24 * ((rr + 1) / rows));
      for (let c = -1; c <= cols; c++) {
        const x = l + (c + 0.5) * bw + offset + Math.sin(this.time * 2.4 + rr * 0.9 + c * 0.37) * 0.9;
        const jy = Math.sin(this.time * 3.4 + rr * 1.3 + c * 0.55) * bh * 0.07;
        const sz = 20;
        ctx.drawImage(
          bead.canvas,
          x - (sz * rowScale) / 2,
          y - (sz * rowScale) / 2 + jy,
          sz * rowScale,
          sz * rowScale,
        );
      }
    }

    // crack lines from boss smashes
    if (this.breach > 0 && this.boss.active) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.88, 0.25 + this.breach * 0.8);
      ctx.strokeStyle = '#061233';
      ctx.lineWidth = 4.4;
      const nCracks = Math.max(1, Math.round(this.breach * 5));
      for (let i = 0; i < nCracks; i++) {
        let cx = this.boss.x + (i - (nCracks - 1) / 2) * bw * 2.2;
        let cy = top + 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let k = 1; k <= Math.max(2, rows - 1); k++) {
          cx += Math.sin(i * 3.7 + k * 1.9) * bw * 1.1;
          cy += bh * 1.05;
          ctx.lineTo(cx, Math.min(cy, top + rows * bh));
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // contact band: white-hot foam along the top edge
    const pulseT = this.time;
    ctx.save();
    for (let i = 0; i < 28; i++) {
      const u = (i + 0.5) / 28;
      const x = l + (r - l) * u + Math.sin(i * 1.7 + pulseT * 3.2) * 5;
      const pulse = 0.5 + 0.5 * Math.sin(pulseT * 9 + i * 2.1);
      const w = bw * (0.62 + 0.3 * pulse);
      const h = bh * (0.34 + 0.22 * pulse);
      ctx.fillStyle = `rgba(255, 232, 236, ${0.34 + 0.46 * pulse})`;
      ctx.beginPath();
      ctx.ellipse(x, top - 1 + Math.sin(i * 2.3 + pulseT * 4) * 2.4, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // upright spikes
    ctx.fillStyle = 'rgba(255, 246, 244, 0.86)';
    for (let i = 0; i < 16; i++) {
      const u = (i + 0.5) / 16;
      const x = l + (r - l) * u + Math.sin(i * 2.9 + pulseT * 2.4) * 4;
      const hgt = bh * (0.55 + 0.42 * Math.abs(Math.sin(pulseT * 6 + i * 1.9)));
      ctx.beginPath();
      ctx.moveTo(x - bw * 0.26, top + 2);
      ctx.lineTo(x + (Math.sin(i * 5.1) * bw * 0.2), top - hgt);
      ctx.lineTo(x + bw * 0.26, top + 2);
      ctx.closePath();
      ctx.fill();
    }
    // pink chips
    for (let i = 0; i < 10; i++) {
      const u = (i + 0.5) / 10;
      const x = l + (r - l) * u;
      const y = top - bh * (0.2 + 0.35 * Math.abs(Math.sin(pulseT * 5 + i * 3.3)));
      ctx.fillStyle = 'rgba(255, 170, 186, 0.7)';
      ctx.beginPath();
      ctx.ellipse(x, y, bw * 0.28, bh * 0.18, Math.sin(i + pulseT * 3) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPurpleBar(ctx: CanvasRenderingContext2D) {
    const L = this.L;
    const W = L.W;
    const H = L.H;
    const bw = L.purpleW;
    const bh = L.purpleH;
    const x = W / 2 - bw / 2;
    const y = L.purpleY;
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(8, 8, 20, 0.4)';
    roundRectPath(ctx, x + 4, y + bh * 0.42, bw - 8, bh * 0.82, 14);
    ctx.fill();
    // body
    const g = ctx.createLinearGradient(0, y, 0, y + bh);
    g.addColorStop(0, '#d65bff');
    g.addColorStop(0.35, '#b527f2');
    g.addColorStop(0.72, '#8c12d4');
    g.addColorStop(1, '#6608a8');
    ctx.fillStyle = g;
    roundRectPath(ctx, x, y, bw, bh, 14);
    ctx.fill();
    // top gloss
    const gl = ctx.createLinearGradient(0, y + 3, 0, y + bh * 0.46);
    gl.addColorStop(0, 'rgba(255,255,255,0.42)');
    gl.addColorStop(1, 'rgba(255,255,255,0.02)');
    ctx.fillStyle = gl;
    roundRectPath(ctx, x + 8, y + 3, bw - 16, bh * 0.42, 9);
    ctx.fill();
    // border
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255, 232, 255, 0.9)';
    roundRectPath(ctx, x + 2, y + 2, bw - 4, bh - 4, 12);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(60, 4, 110, 0.7)';
    roundRectPath(ctx, x + 6, y + 6, bw - 12, bh - 12, 9);
    ctx.stroke();
    // end caps
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    roundRectPath(ctx, x + 12, y + bh * 0.28, 7, bh * 0.44, 3.5);
    ctx.fill();
    roundRectPath(ctx, x + bw - 19, y + bh * 0.28, 7, bh * 0.44, 3.5);
    ctx.fill();
    // label
    ctx.font = `900 ${Math.round(bh * 0.86)}px "Arial Black", Impact, "Noto Sans SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(5, bh * 0.2);
    ctx.strokeStyle = '#36035e';
    ctx.strokeText('×99', W / 2, y + bh * 0.54);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('×99', W / 2, y + bh * 0.54);
    // little commander on the bar
    const bob = Math.sin(this.time * 3) * 2;
    const cm = this.sprites.blueUnit;
    const cw = W * 0.046;
    const ch = cw * (cm.h / cm.w);
    ctx.drawImage(cm.canvas, W / 2 - cw * 0.5, y + bh * 0.08 + bob - ch * 0.55, cw, ch);
    ctx.restore();
    void H;
  }
  private rightMuzzle() {
    const L = this.L;
    const W = L.W;
    const rw = W * 0.218;
    const rhh = rw * (212 / 168);
    const rbaseX = W - W * 0.105;
    const rbaseY = L.platformTop + L.platformH * 0.92;
    return {
      x: rbaseX - rw / 2 + rw * 0.04,
      y: rbaseY - rhh + rhh * 0.59 + Math.sin(this.time * 1.8) * 2,
    };
  }

  private drawPlatforms(ctx: CanvasRenderingContext2D) {
    const L = this.L;
    const W = L.W;
    const H = L.H;
    const drawSlab = (x: number, w: number) => {
      const y = L.platformTop;
      const h = L.platformH;
      ctx.fillStyle = 'rgba(10, 18, 34, 0.35)';
      roundRectPath(ctx, x + 4, y + 12, w, h, 12);
      ctx.fill();
      const fg = ctx.createLinearGradient(0, y + h * 0.68, 0, y + h * 1.1);
      fg.addColorStop(0, '#b6c5da');
      fg.addColorStop(1, '#7b8ba3');
      ctx.fillStyle = fg;
      roundRectPath(ctx, x, y + h * 0.62, w, h * 0.42, 10);
      ctx.fill();
      const tg = ctx.createLinearGradient(0, y, 0, y + h * 0.78);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.6, '#eef3fb');
      tg.addColorStop(1, '#d2deee');
      ctx.fillStyle = tg;
      roundRectPath(ctx, x, y, w, h * 0.78, 10);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      roundRectPath(ctx, x, y, w, h * 0.78, 10);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(118, 146, 186, 0.45)';
      roundRectPath(ctx, x + 8, y + 8, w - 16, h * 0.78 - 16, 7);
      ctx.stroke();
      ctx.fillStyle = 'rgba(86, 140, 220, 0.24)';
      roundRectPath(ctx, x + 14, y + h * 0.55, w - 28, 6, 3);
      ctx.fill();
      // corner bolts
      ctx.fillStyle = 'rgba(130, 152, 184, 0.6)';
      for (const [bx, by] of [
        [x + 14, y + 14],
        [x + w - 14, y + 14],
        [x + 14, y + h * 0.78 - 14],
        [x + w - 14, y + h * 0.78 - 14],
      ]) {
        ctx.beginPath();
        ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawSlab(-W * 0.012, L.platformW);
    drawSlab(W - L.platformW + W * 0.012, L.platformW);

    // left small mech
    const lh = this.sprites.leftHero;
    const lw = W * 0.128;
    const lhh = lw * (lh.h / lh.w);
    const lbob = Math.sin(this.time * 2.6) * 2.4;
    const lbaseY = L.platformTop + L.platformH * 0.82;
    ctx.fillStyle = 'rgba(10, 20, 40, 0.25)';
    ctx.beginPath();
    ctx.ellipse(W * 0.104, lbaseY - 4, lw * 0.36, lw * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(lh.canvas, W * 0.104 - lw / 2, lbaseY - lhh + lbob, lw, lhh);

    // right big gunner
    const rh = this.sprites.rightHero;
    const rw = W * 0.218;
    const rhh = rw * (rh.h / rh.w);
    const sway = Math.sin(this.time * 1.8) * 2;
    const rbaseX = W - W * 0.105;
    const rbaseY = L.platformTop + L.platformH * 0.92;
    ctx.fillStyle = 'rgba(10, 20, 40, 0.28)';
    ctx.beginPath();
    ctx.ellipse(rbaseX - rw * 0.02, rbaseY - 4, rw * 0.38, rw * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(rh.canvas, rbaseX - rw / 2, rbaseY - rhh + sway, rw, rhh);
    // gun muzzle flash
    if (this.gunFlash > 0 && this.phase === 'playing') {
      const mz = this.rightMuzzle();
      const a = Math.min(1, this.gunFlash / 0.06);
      const r = W * 0.036 * (0.7 + 0.5 * a);
      const fg = ctx.createRadialGradient(mz.x, mz.y, 1, mz.x, mz.y, r);
      fg.addColorStop(0, `rgba(255,255,255,${0.95 * a})`);
      fg.addColorStop(0.4, `rgba(255,230,140,${0.8 * a})`);
      fg.addColorStop(1, 'rgba(255,150,40,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(mz.x, mz.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 244, 190, ${0.85 * a})`;
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const ang = -Math.PI * 0.9 + i * 0.5 - 0.7;
        ctx.beginPath();
        ctx.moveTo(mz.x + Math.cos(ang) * r * 0.3, mz.y + Math.sin(ang) * r * 0.3);
        ctx.lineTo(mz.x + Math.cos(ang) * r * 1.35, mz.y + Math.sin(ang) * r * 1.35);
        ctx.stroke();
      }
    }

    // kill-count badges under the platforms
    const badge = (cx: number, text: string, color: string) => {
      const bw = W * 0.15;
      const bh = H * 0.029;
      const bx = cx - bw / 2;
      const by = L.platformTop + L.platformH * 0.955;
      ctx.fillStyle = 'rgba(15, 23, 38, 0.94)';
      roundRectPath(ctx, bx, by, bw, bh, 7);
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      roundRectPath(ctx, bx, by, bw, bh, 7);
      ctx.stroke();
      ctx.font = `900 ${Math.round(bh * 0.82)}px "Arial Black", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(text, cx, by + bh * 0.54);
    };
    badge(W * 0.104, String(this.leftKills), '#bfe8ff');
    badge(W - W * 0.104, String(this.rightKills), '#ffffff');
  }

  private drawDeck(ctx: CanvasRenderingContext2D) {
    const L = this.L;
    const W = L.W;
    const H = L.H;
    const attraction = this.phase === 'attract';
    // marching squad cluster
    const spacing = W * 0.0262;
    const soldiers: { x: number; y: number; kind: number; ph: number }[] = [];
    for (const o of this.squadOffsets) {
      const x = this.squadCx + o.ox * spacing;
      const y = this.squadCy + o.oy * spacing * 0.94;
      soldiers.push({ x, y, kind: o.kind, ph: o.ph });
    }
    soldiers.sort((a, b) => a.y - b.y);
    const drawSoldier = (s: { x: number; y: number; kind: number; ph: number }) => {
      const t = Math.max(0, Math.min(1, s.y / H));
      const sc = 0.62 + 0.38 * t;
      const spr = s.kind === 0 ? this.sprites.blueUnit : this.sprites.soldier;
      const sw = spr.w * sc * 1.16;
      const sh = spr.h * sc * 1.16;
      const bob = Math.sin(this.time * 4.4 + s.ph) * 1.8;
      const step = Math.sin(this.time * 4.4 + s.ph) * 2.2;
      ctx.drawImage(spr.canvas, s.x - sw / 2 + step, s.y - sh * 0.78 + bob, sw, sh);
    };
    for (const s of soldiers) {
      if (s.y < this.ry - H * 0.004) drawSoldier(s);
    }

    // tank halo
    const showHalo = attraction || this.lane !== 'center';
    if (showHalo) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 7);
      const rx0 = W * 0.108 * (1 + 0.06 * Math.sin(this.time * 7));
      const ry0 = rx0 * 0.44;
      ctx.save();
      ctx.translate(this.rx, this.ry + H * 0.046);
      ctx.save();
      ctx.scale(1, ry0 / rx0 / 1.12);
      ctx.globalAlpha = 0.5 + 0.28 * pulse;
      ctx.drawImage(this.glowYellow, -rx0 * 1.35, -rx0 * 1.35, rx0 * 2.7, rx0 * 2.7);
      ctx.restore();
      ctx.lineWidth = 16;
      ctx.strokeStyle = `rgba(255, 228, 76, ${0.3 + 0.16 * pulse})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx0, ry0, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(255, 240, 130, 0.98)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx0, ry0, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx0 * 0.93, ry0 * 0.93, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (this.phase === 'playing') {
      // center focus reticle
      const r = W * 0.082;
      ctx.save();
      ctx.translate(this.rx, this.ry + H * 0.008);
      ctx.strokeStyle = 'rgba(110, 226, 255, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 0.44);
        ctx.lineTo(Math.cos(a) * r * 1.32, Math.sin(a) * r * 0.56);
        ctx.stroke();
      }
      ctx.restore();
    }

    // tank
    const rover = this.sprites.rover;
    const rw = W * 0.114;
    const rh = rw * (rover.h / rover.w);
    const rot = Math.max(-0.18, Math.min(0.18, ((this.tx - this.rx) / W) * 1.1));
    ctx.save();
    ctx.translate(this.rx, this.ry);
    ctx.rotate(rot);
    ctx.drawImage(rover.canvas, -rw / 2, -rh / 2, rw, rh);
    ctx.restore();

    for (const s of soldiers) {
      if (s.y >= this.ry - H * 0.004) drawSoldier(s);
    }
  }

  private drawFx(ctx: CanvasRenderingContext2D) {
    const L = this.L;
    const W = L.W;
    // tracers
    for (const t of this.tracers) {
      const a = Math.max(0, t.life / t.max);
      const g = ctx.createLinearGradient(t.x1, t.y1, t.x2, t.y2);
      g.addColorStop(0, `rgba(${t.color}, ${0.25 * a})`);
      g.addColorStop(1, `rgba(255, 250, 210, ${a})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = t.width;
      ctx.beginPath();
      ctx.moveTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * a})`;
      ctx.lineWidth = t.width * 0.4;
      ctx.beginPath();
      ctx.moveTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
      ctx.stroke();
    }
    // shells
    for (const s of this.shells) {
      const t = Math.min(1, s.t / s.dur);
      const cx = (s.x1 + s.x2) / 2 - W * 0.03;
      const cy = Math.min(s.y1, s.y2) - L.H * 0.07;
      const pt = (u: number) => ({
        x: (1 - u) * (1 - u) * s.x1 + 2 * (1 - u) * u * cx + u * u * s.x2,
        y: (1 - u) * (1 - u) * s.y1 + 2 * (1 - u) * u * cy + u * u * s.y2,
      });
      const p = pt(t);
      const p0 = pt(Math.max(0, t - 0.16));
      const tg = ctx.createLinearGradient(p0.x, p0.y, p.x, p.y);
      tg.addColorStop(0, 'rgba(110, 220, 255, 0)');
      tg.addColorStop(1, 'rgba(150, 238, 255, 0.9)');
      ctx.strokeStyle = tg;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 22);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(130, 230, 255, 0.95)');
      g.addColorStop(1, 'rgba(60, 160, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    // particles
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'ring') {
        const grow = 1 - a;
        const r = p.size * (0.35 + grow * 0.95);
        ctx.strokeStyle = `rgba(${p.color}, ${a * 0.85})`;
        ctx.lineWidth = 4 + 6 * a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'glow') {
        const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.size);
        g.addColorStop(0, `rgba(${p.color}, ${a * 0.8})`);
        g.addColorStop(1, `rgba(${p.color}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'debris') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.x * 0.05 + p.life * 9);
        ctx.fillStyle = `rgba(${p.color}, ${a})`;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.restore();
      } else {
        ctx.fillStyle = `rgba(${p.color}, ${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * a), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // floating texts
    for (const f of this.floats) {
      const lifeA = Math.max(0, f.life / f.max);
      const a = Math.min(1, lifeA * 1.8);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${Math.round(f.size)}px "Arial Black", Impact, "Noto Sans SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(5, f.size * 0.16);
      ctx.strokeStyle = f.stroke;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  private drawSnow(ctx: CanvasRenderingContext2D) {
    for (const s of this.snow) {
      const a = 0.3 + 0.3 * Math.abs(Math.sin(this.time * 1.3 + s.ph));
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBanner(ctx: CanvasRenderingContext2D) {
    if (this.bannerT <= 0 || this.phase === 'attract' || this.phase === 'gameover') return;
    const L = this.L;
    const W = L.W;
    const H = L.H;
    const total = 2.1;
    const shown = Math.max(0.001, total - this.bannerT);
    const fadeIn = Math.min(1, shown / 0.18);
    const fadeOut = Math.min(1, this.bannerT / 0.35);
    const a = Math.min(fadeIn, fadeOut);
    ctx.save();
    ctx.globalAlpha = a;
    const y = H * 0.155;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const size = Math.round(W * 0.082);
    ctx.font = `900 ${size}px "Arial Black", Impact, "Noto Sans SC", "WenQuanYi Micro Hei", sans-serif`;
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = '#06142e';
    ctx.strokeText(this.bannerText, W / 2, y);
    const g = ctx.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#d7f0ff');
    g.addColorStop(1, '#7fc4ff');
    ctx.fillStyle = g;
    ctx.fillText(this.bannerText, W / 2, y);
    if (this.bannerSub) {
      const ss = Math.round(W * 0.036);
      ctx.font = `800 ${ss}px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.lineWidth = ss * 0.28;
      ctx.strokeStyle = '#06142e';
      ctx.strokeText(this.bannerSub, W / 2, y + size * 0.78);
      ctx.fillStyle = '#fff4c4';
      ctx.fillText(this.bannerSub, W / 2, y + size * 0.78);
    }
    ctx.restore();
  }

  private drawGameOverScene(ctx: CanvasRenderingContext2D) {
    const L = this.L;
    const W = L.W;
    const H = L.H;
    const t = this.gameoverT;
    const a = Math.min(1, t / 0.35);
    ctx.fillStyle = `rgba(6, 7, 13, ${0.56 * a})`;
    ctx.fillRect(0, 0, W, H);
    const rg = ctx.createRadialGradient(W / 2, H * 0.55, W * 0.05, W / 2, H * 0.55, W * 0.85);
    rg.addColorStop(0, `rgba(196, 26, 22, ${0.42 * a})`);
    rg.addColorStop(1, 'rgba(196, 26, 22, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
    const ease = 1 - Math.pow(1 - Math.min(1, t / 0.52), 3);
    const bossS = this.sprites.boss;
    const bw = W * (0.74 + 0.14 * ease);
    const bh = bw * (bossS.h / bossS.w);
    const bx = W / 2 - bw / 2;
    const by = H * 0.58 - bh * 0.3 + (1 - ease) * H * 0.34 + Math.sin(this.time * 1.7) * 5;
    ctx.drawImage(bossS.canvas, bx, by, bw, bh);
    // dark red bottom gradient
    const bg = ctx.createLinearGradient(0, H * 0.78, 0, H);
    bg.addColorStop(0, 'rgba(8, 8, 14, 0)');
    bg.addColorStop(1, `rgba(8, 8, 14, ${0.78 * a})`);
    ctx.fillStyle = bg;
    ctx.fillRect(0, H * 0.78, W, H * 0.22);
  }

  private loop = (ts: number) => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dtRaw = Math.max(0, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    const dt = Math.min(0.05, dtRaw);
    if (this.phase === 'playing') {
      this.time += dt;
      this.update(dt);
    } else if (this.phase === 'attract') {
      this.time += dt;
      this.updateAttract(dt);
    } else if (this.phase === 'gameover') {
      this.time += dt;
      this.gameoverT += dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 34);
      if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.6);
      this.updateFx(dt);
    }
    this.render();
    this.hudTimer -= dtRaw;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.08;
      this.syncHud(false);
    }
  };
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
