import { Sfx } from './audio';
import {
  clamp,
  FONT_DISPLAY,
  FONT_UI,
  FORMATION_COLS,
  GATE_COUNT,
  Layout,
  lerp,
  MAX_ACTIVE_ENEMIES,
  MAX_UNITS,
  RED_COLS,
  VIEW_W,
  zoneOfX,
} from './layout';
import { createSprites, type GameSprites, type Sprite } from './sprites';
import { buildHordeTexture, buildTerrain } from './terrain';
import type { GameOverStats, GamePhase, HudState, LaneZone } from './types';

type EnemyTier = 'grunt' | 'elite';
type DamageSource = 'squad' | 'right' | 'left' | 'none';
type BulletKind = 'squad' | 'right' | 'left';

interface Enemy {
  tier: EnemyTier;
  y: number;
  xf: number;
  hp: number;
  maxHp: number;
  speed: number;
  phase: number;
  hurt: number;
  scale: number;
  dead: boolean;
}

interface Boss {
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  hurt: number;
  bob: number;
  slamTimer: number;
  slamming: number;
  arriving: boolean;
}

interface Bullet {
  x0: number;
  y0: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  t: number;
  dur: number;
  kind: BulletKind;
  bossHit: boolean;
  explode: boolean;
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
  kind: 'dot' | 'shard' | 'ring' | 'puff' | 'spark';
  rot: number;
  vr: number;
  grav: number;
  drag: number;
}

interface Floater {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  stroke: string;
  size: number;
  life: number;
  max: number;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  drift: number;
  f: number;
  a: number;
}

interface Banner {
  text: string;
  sub: string;
  t: number;
  dur: number;
  tone: 'ice' | 'gold' | 'purple' | 'red';
}

interface WaveState {
  quota: number;
  spawnLeft: number;
  spawned: number;
  spawnInterval: number;
  spawnTimer: number;
  clearDelay: number;
  active: boolean;
}

const BEST_KEY = 'frostline99.best.v2';
const ATTRACT_UNITS = 165;
const ATTRACT_BOSS_HP = 600;
const LEFT_HARVEST_INTERVAL = 0.3;
const RIGHT_CHARGE_TIME = 2.15;
const COMBO_MAX = 99;
const MAX_COMBO_SCAN = 26;

function loadBest(): number {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    return raw ? Math.max(0, Number(raw) || 0) : 0;
  } catch {
    return 0;
  }
}

function saveBest(v: number) {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.round(v)));
  } catch {
    /* ignore */
  }
}

function easeOutCubic(t: number) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

export class FrostlineGame {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sprites: GameSprites;
  private readonly audio: Sfx;
  private readonly onHud: (hud: HudState) => void;
  private layout!: Layout;
  private terrainCanvas!: HTMLCanvasElement;
  private hordeCanvas!: HTMLCanvasElement;
  private pxScale = 1;
  private resizeObserver: ResizeObserver | null = null;

  private phase: GamePhase = 'attract';
  private raf = 0;
  private lastNow = 0;
  private time = 0;
  private runTime = 0;
  private hudTimer = 0;
  private destroyed = false;
  private muted = false;

  // run stats
  private best = 0;
  private score = 0;
  private wave = 1;
  private baseHp = 100;
  private readonly maxBaseHp = 100;
  private units = ATTRACT_UNITS;
  private combo = 0;
  private overdrive = false;
  private kills = 0;
  private leaks = 0;
  private leftHeroKills = 5;
  private rightHeroKills = 868;
  private maxUnits = 5;
  private maxCombo = 0;
  private gameOver: GameOverStats | null = null;
  private isNewBest = false;

  // lane / economy timers
  private leftTimer = 0.2;
  private rightCharge = 0;
  private awayT = 0;

  // combat timers
  private squadFireAcc = 0;
  private rightFireAcc = 0;
  private leftFireTimer = 1.4;
  private rightMuzzle = 0;
  private leftMuzzle = 0;
  private visTop = 0;

  // entities
  private enemies: Enemy[] = [];
  private hordeFrontY = -Infinity;
  private leftPickupTick = 0;
  private boss: Boss | null = null;
  private bullets: Bullet[] = [];
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private snow: Snowflake[] = [];

  // wave director
  private ws: WaveState = {
    quota: 0,
    spawnLeft: 0,
    spawned: 0,
    spawnInterval: 0.16,
    spawnTimer: 0,
    clearDelay: 0,
    active: false,
  };
  private nextCol = 0;

  // fx
  private gateFlashL = 0;
  private gateFlashR = 0;
  private gateSlotL = 0;
  private leftPulseT = 0.2;
  private rightPulseT = 1.2;
  private shake = 0;
  private flashColor = '#ffffff';
  private flashAlpha = 0;
  private banner: Banner | null = null;
  private vignette: CanvasGradient | null = null;

  // input
  private rover = { x: 0, y: 0, tx: 0, ty: 0, tilt: 0, vx: 0 };
  private dragging = false;
  private dragPointerId: number | null = null;

  constructor(canvas: HTMLCanvasElement, options: { onHud: (hud: HudState) => void }) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is not available');
    this.ctx = ctx;
    this.onHud = options.onHud;
    this.sprites = createSprites();
    this.audio = new Sfx();
    this.best = loadBest();
    this.layout = new Layout(1840);
    this.rover = {
      x: VIEW_W * 0.21,
      y: this.layout.roverAttractY,
      tx: VIEW_W * 0.21,
      ty: this.layout.roverAttractY,
      tilt: 0,
      vx: 0,
    };
    this.initSnow();

    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas);
    }

    this.resize();
    this.resetAttract();
  }

  /* ------------------------------------------------------------------ */
  /* Public API                                                          */
  /* ------------------------------------------------------------------ */

  start() {
    if (this.raf || this.destroyed) return;
    this.lastNow = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    this.emitHud();
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.audio.dispose();
  }

  startRun() {
    if (this.destroyed) return;
    this.phase = 'playing';
    this.audio.unlock();
    this.audio.setMuted(this.muted);
    this.audio.start();
    this.runTime = 0;
    this.score = 0;
    this.wave = 1;
    this.baseHp = this.maxBaseHp;
    this.units = 5;
    this.combo = 0;
    this.overdrive = false;
    this.kills = 0;
    this.leaks = 0;
    this.leftHeroKills = 0;
    this.rightHeroKills = 0;
    this.maxUnits = this.units;
    this.maxCombo = 0;
    this.gameOver = null;
    this.isNewBest = false;
    this.leftTimer = 0.16;
    this.rightCharge = 0;
    this.awayT = 0;
    this.squadFireAcc = 0;
    this.rightFireAcc = 0;
    this.leftFireTimer = 1.2;
    this.rightMuzzle = 0;
    this.leftMuzzle = 0;
    this.enemies = [];
    this.hordeFrontY = -Infinity;
    this.boss = null;
    this.bullets = [];
    this.particles = [];
    this.floaters = [];
    this.gateFlashL = 0;
    this.gateFlashR = 0;
    this.gateSlotL = 0;
    this.leftPickupTick = 0;
    this.shake = 0;
    this.flashAlpha = 0;
    this.banner = null;
    this.nextCol = 0;
    this.ws = {
      quota: 0,
      spawnLeft: 0,
      spawned: 0,
      spawnInterval: 0.16,
      spawnTimer: 0,
      clearDelay: 0,
      active: false,
    };
    this.dragging = false;
    this.dragPointerId = null;
    const L = this.layout;
    const sx = L.laneCenterX('left');
    this.rover.x = sx;
    this.rover.tx = sx;
    this.rover.y = L.roverStartY;
    this.rover.ty = L.roverStartY;
    this.rover.vx = 0;
    this.rover.tilt = 0;
    this.visTop = L.formationTop(this.units);
    this.lastNow = performance.now();
    this.startWave(1);
    this.emitHud();
  }

  restart() {
    this.startRun();
  }

  togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.dragging = false;
      this.audio.ui();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.resume();
    }
  }

  pause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.dragging = false;
      this.emitHud();
    }
  }

  resume() {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastNow = performance.now();
      this.audio.ui();
      this.emitHud();
    }
  }

  toAttract() {
    if (this.phase === 'playing') this.audio.ui();
    this.audio.unlock();
    this.audio.ui();
    this.resetAttract();
    this.lastNow = performance.now();
    this.emitHud();
  }

  setZone(zone: LaneZone) {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.dragging = false;
    this.rover.tx = this.layout.laneCenterX(zone);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.audio.unlock();
    this.applyMute();
    this.emitHud();
  }

  toggleMute() {
    this.setMuted(!this.muted);
  }

  getHud(): HudState {
    const attract = this.phase === 'attract';
    return {
      phase: this.phase,
      score: attract ? 28460 : Math.round(this.score),
      best: this.best,
      wave: attract ? 4 : this.wave,
      baseHp: attract ? 86 : Math.max(0, Math.ceil(this.baseHp)),
      maxBaseHp: this.maxBaseHp,
      units: attract ? ATTRACT_UNITS : Math.floor(this.units),
      combo: attract ? COMBO_MAX : Math.floor(this.combo + 0.0001),
      kills: attract ? 873 : this.kills,
      zone: zoneOfX(this.rover.x, VIEW_W),
      rightCharge: attract ? 1 : clamp(this.rightCharge, 0, 1),
      overdrive: attract ? true : this.overdrive,
      leftHeroKills: attract ? 5 : this.leftHeroKills,
      rightHeroKills: attract ? 868 : this.rightHeroKills,
      bossHp: this.boss ? Math.max(0, Math.ceil(this.boss.hp)) : null,
      bossMaxHp: this.boss ? Math.round(this.boss.maxHp) : null,
      muted: this.muted,
      gameOver: this.gameOver,
      isNewBest: this.isNewBest,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Input                                                               */
  /* ------------------------------------------------------------------ */

  private pointerTarget(e: PointerEvent) {
    const L = this.layout;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    this.rover.tx = L.clampRoverX(nx * VIEW_W);
    this.rover.ty = L.clampRoverY(ny * L.H);
  }

  private onPointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    this.audio.unlock();
    this.dragging = true;
    this.dragPointerId = e.pointerId;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    this.pointerTarget(e);
    e.preventDefault();
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging || this.phase !== 'playing' || e.pointerId !== this.dragPointerId) return;
    this.pointerTarget(e);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId !== this.dragPointerId) return;
    this.dragging = false;
    this.dragPointerId = null;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    const key = e.key.toLowerCase();

    if (key === 'm') {
      this.toggleMute();
      return;
    }

    if (this.phase === 'attract') {
      if ((key === 'enter' || key === ' ') && !e.repeat) {
        e.preventDefault();
        this.startRun();
      }
      return;
    }
    if (this.phase === 'gameover') {
      if ((key === 'enter' || key === 'r' || key === ' ') && !e.repeat) {
        e.preventDefault();
        this.startRun();
      }
      return;
    }
    if (this.phase === 'paused') {
      if ((key === 'p' || key === 'escape' || key === 'enter' || key === ' ') && !e.repeat) {
        e.preventDefault();
        this.resume();
      } else if (key === 'r' && !e.repeat) {
        this.startRun();
      }
      return;
    }

    // playing
    if (key === 'a' || key === 'arrowleft') {
      e.preventDefault();
      this.setZone('left');
    } else if (key === 'd' || key === 'arrowright') {
      e.preventDefault();
      this.setZone('right');
    } else if (key === 's' || key === 'arrowdown' || key === 'w' || key === 'arrowup') {
      e.preventDefault();
      this.setZone('center');
    } else if ((key === 'p' || key === 'escape') && !e.repeat) {
      e.preventDefault();
      this.pause();
    } else if (key === ' ' && !e.repeat) {
      e.preventDefault();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    if (this.phase === 'playing') {
      const key = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) e.preventDefault();
    }
  };

  private onVisibility = () => {
    if (document.hidden && this.phase === 'playing') this.pause();
  };

  /* ------------------------------------------------------------------ */
  /* Lifecycle, layout & ambient                                         */
  /* ------------------------------------------------------------------ */

  private applyMute() {
    this.audio.setMuted(this.muted || this.phase === 'attract');
  }

  private resize = () => {
    if (this.destroyed) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(1, Math.round(rect.width * dpr));
    const ch = Math.max(1, Math.round(rect.height * dpr));
    const targetH = clamp(VIEW_W * (rect.height / rect.width), VIEW_W * 1.25, VIEW_W * 2.7);

    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
    this.pxScale = cw / VIEW_W;

    const oldL = this.layout;
    const oldH = oldL.H;
    const layoutChanged = Math.abs(oldH - targetH) > 0.75 || !this.terrainCanvas;
    if (layoutChanged) {
      const newL = new Layout(targetH);
      this.layout = newL;
      if (this.terrainCanvas && Math.abs(targetH - oldH) > 0.75) {
        this.rescaleWorld(targetH / oldH);
      }
      this.visTop = newL.formationTop(this.phase === 'attract' ? ATTRACT_UNITS : this.units);
      this.terrainCanvas = buildTerrain(newL, this.sprites, this.pxScale);
      this.hordeCanvas = buildHordeTexture(newL, this.sprites, this.pxScale);
      const g = this.ctx.createRadialGradient(
        VIEW_W * 0.5,
        newL.H * 0.46,
        VIEW_W * 0.34,
        VIEW_W * 0.5,
        newL.H * 0.5,
        newL.H * 0.68,
      );
      g.addColorStop(0, 'rgba(4, 8, 16, 0)');
      g.addColorStop(0.62, 'rgba(4, 8, 16, 0.06)');
      g.addColorStop(1, 'rgba(3, 7, 14, 0.44)');
      this.vignette = g;
    } else if (this.terrainCanvas.width !== cw || this.terrainCanvas.height !== ch) {
      this.terrainCanvas = buildTerrain(this.layout, this.sprites, this.pxScale);
      this.hordeCanvas = buildHordeTexture(this.layout, this.sprites, this.pxScale);
    }
  };

  private rescaleWorld(ratio: number) {
    const r = this.rover;
    r.y *= ratio;
    r.ty *= ratio;
    for (const e of this.enemies) e.y *= ratio;
    if (this.boss) this.boss.y *= ratio;
    for (const b of this.bullets) {
      b.y0 *= ratio;
      b.y *= ratio;
      b.ty *= ratio;
    }
    for (const p of this.particles) {
      p.y *= ratio;
      p.vy *= ratio;
    }
    for (const f of this.floaters) {
      f.y *= ratio;
      f.vy *= ratio;
    }
    for (const s of this.snow) s.y = ((s.y * ratio) % (this.layout.H + 20)) - 10;
    this.visTop *= ratio;
  }

  private initSnow() {
    this.snow = [];
    const n = 46;
    for (let i = 0; i < n; i++) {
      this.snow.push({
        x: Math.random() * VIEW_W,
        y: Math.random() * 1900,
        r: 0.9 + Math.random() * 2.3,
        vy: 20 + Math.random() * 55,
        drift: 10 + Math.random() * 26,
        f: 0.4 + Math.random() * 1.4,
        a: 0.25 + Math.random() * 0.55,
      });
    }
  }

  private emitHud() {
    if (this.destroyed) return;
    this.onHud(this.getHud());
  }

  private formatBossBarY(bossY: number, drawH: number) {
    return clamp(bossY - drawH - this.layout.H * 0.046, this.layout.H * 0.12, this.layout.deckY + 40);
  }

  private attractBossFeetY() {
    return this.layout.formationTop(ATTRACT_UNITS) - this.layout.H * 0.004;
  }

  private frame = (now: number) => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);
    let dt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    if (!Number.isFinite(dt) || dt <= 0) dt = 1 / 60;
    if (dt > 0.05) dt = 0.05;

    if (this.phase !== 'paused') {
      this.time += dt;
      this.updateRover(dt);
      if (this.phase === 'attract') this.updateAttract(dt);
      else if (this.phase === 'playing') this.updatePlaying(dt);
      this.updateEffects(dt);
      this.hudTimer += dt;
      if (this.hudTimer >= 0.065) {
        this.hudTimer = 0;
        this.emitHud();
      }
    }
    this.render();
  };

  private updateRover(dt: number) {
    const L = this.layout;
    const r = this.rover;
    const follow = 1 - Math.exp(-dt * 8.5);
    const px = r.x;
    r.x = clamp(lerp(r.x, r.tx, follow), L.W * 0.115, L.W * 0.885);
    r.y = clamp(lerp(r.y, r.ty, follow), L.roverYMin, L.roverYMax);
    if (dt > 0.0001) r.vx = (r.x - px) / dt;
    r.tilt = lerp(r.tilt, clamp(r.vx / (L.W * 2.1), -0.14, 0.14), 1 - Math.exp(-dt * 10));
  }

  /* ------------------------------------------------------------------ */
  /* Attract / keyframe scene                                            */
  /* ------------------------------------------------------------------ */

  private resetAttract() {
    const L = this.layout;
    this.phase = 'attract';
    this.banner = null;
    this.gameOver = null;
    this.isNewBest = false;
    this.overdrive = true;
    this.units = ATTRACT_UNITS;
    this.combo = COMBO_MAX;
    this.wave = 4;
    this.baseHp = 86;
    this.score = 28460;
    this.kills = 873;
    this.leaks = 0;
    this.leftHeroKills = 5;
    this.rightHeroKills = 868;
    this.rightCharge = 1;
    this.awayT = 0;
    this.squadFireAcc = 0;
    this.rightFireAcc = 0;
    this.leftFireTimer = 0.7;
    this.rightMuzzle = 0;
    this.leftMuzzle = 0;
    this.leftTimer = 0.25;
    this.rightPulseT = 1.2;
    this.gateFlashL = 0;
    this.gateFlashR = 0;
    this.gateSlotL = 0;
    this.leftPickupTick = 0;
    this.shake = 0;
    this.flashAlpha = 0;
    this.bullets = [];
    this.particles = [];
    this.floaters = [];
    this.enemies = [];
    this.hordeFrontY = -Infinity;
    this.nextCol = 0;
    this.ws.active = false;
    this.dragging = false;
    this.dragPointerId = null;

    this.rover.x = L.W * 0.21;
    this.rover.tx = this.rover.x;
    this.rover.y = L.roverAttractY;
    this.rover.ty = L.roverAttractY;
    this.rover.vx = 0;
    this.rover.tilt = 0;
    this.visTop = L.formationTop(ATTRACT_UNITS);

    this.boss = {
      hp: ATTRACT_BOSS_HP,
      maxHp: ATTRACT_BOSS_HP,
      x: L.W * 0.5,
      y: this.attractBossFeetY(),
      hurt: 0,
      bob: 0,
      slamTimer: 0,
      slamming: 0,
      arriving: false,
    };
    this.fillAttractHorde(190);
    this.applyMute();
  }

  private fillAttractHorde(target: number) {
    const L = this.layout;
    if (!this.boss) return;
    const limit = this.boss.y - L.H * 0.12;
    const top = limit - L.H * 0.25;
    let guard = 0;
    while (this.enemies.length < target && guard++ < 400) {
      const y = lerp(top, limit, Math.random());
      const tier: EnemyTier = Math.random() < 0.055 ? 'elite' : 'grunt';
      const e = this.makeEnemy(y, tier, 4, undefined, 6 + Math.random() * 12);
      e.speed = (5.5 + Math.random() * 4.5) * L.k;
      this.enemies.push(e);
    }
  }

  private updateAttract(dt: number) {
    const L = this.layout;
    const H = L.H;
    this.rover.tx = L.W * (0.21 + 0.018 * Math.sin(this.time * 0.5));
    this.rover.ty = L.roverAttractY;

    this.leftTimer -= dt;
    if (this.leftTimer <= 0) {
      this.leftTimer = 0.42;
      this.gateSlotL = (this.gateSlotL + 1) % 5;
      this.gateFlashL = 0.18;
    }
    this.rightPulseT -= dt;
    if (this.rightPulseT <= 0) {
      this.rightPulseT = 2.15;
      this.gateFlashR = 0.3;
    }

    const b = this.boss;
    if (b) {
      b.y = this.attractBossFeetY();
      b.x = L.W * 0.5 + Math.sin(this.time * 0.55) * L.W * 0.014;
      b.hurt = Math.max(0, b.hurt - dt);
      b.slamming = Math.max(0, b.slamming - dt);
      b.hp -= dt * 8;
      if (b.hp <= 105) {
        b.hp = ATTRACT_BOSS_HP;
        b.hurt = 0.22;
        b.slamming = 0.26;
        this.burstShards(b.x, b.y - H * 0.105, 14, ['#c33dff', '#e58bff', '#ffdc6b', '#ff6a5c'], 220);
        this.shake = Math.max(this.shake, 5);
      }

      const limit = b.y - H * 0.12;
      const wrap = H * 0.25;
      for (const e of this.enemies) {
        if (e.dead) continue;
        e.hurt = Math.max(0, e.hurt - dt);
        e.y += e.speed * dt;
        if (e.y > limit) e.y -= wrap;
      }
      this.enemies = this.enemies.filter((e) => !e.dead);
      this.fillAttractHorde(190);
    }

    this.attractFire(dt);
  }

  private attractFire(dt: number) {
    const rate = 25;
    this.squadFireAcc += dt * rate;
    let guard = 0;
    while (this.squadFireAcc >= 1 && guard++ < 4) {
      this.squadFireAcc -= 1;
      const target = this.pickTarget(0.42);
      if (!target) continue;
      const origin = this.randomUnitOrigin();
      if (target.type === 'boss' && this.boss) {
        const b = this.boss;
        const H = this.layout.H;
        this.pushBullet(origin.x, origin.y, b.x + (Math.random() - 0.5) * 0.12 * VIEW_W, b.y - H * 0.075 + (Math.random() - 0.5) * H * 0.04, 'squad', true, false);
        this.damageBoss(7.2, 'squad', true);
      } else if (target.type === 'enemy') {
        const e = target.enemy;
        this.pushBullet(origin.x, origin.y, this.enemyX(e) + (Math.random() - 0.5) * 14, e.y + (Math.random() - 0.5) * 8, 'squad', false, false);
        this.damageEnemy(e, 7.2, 'squad', true);
      }
    }
    if (this.squadFireAcc > 2) this.squadFireAcc = 0;

    this.rightFireAcc += dt * 10;
    guard = 0;
    while (this.rightFireAcc >= 1 && guard++ < 3) {
      this.rightFireAcc -= 1;
      const target = this.pickTarget(0.6);
      if (!target) continue;
      const m = this.rightMuzzlePos();
      if (target.type === 'boss' && this.boss) {
        const b = this.boss;
        const H = this.layout.H;
        this.pushBullet(m.x, m.y, b.x + (Math.random() - 0.5) * 0.14 * VIEW_W, b.y - H * 0.08 + (Math.random() - 0.5) * H * 0.05, 'right', true, false);
        this.damageBoss(3.2, 'right', true);
      } else if (target.type === 'enemy') {
        const e = target.enemy;
        this.pushBullet(m.x, m.y, this.enemyX(e) + (Math.random() - 0.5) * 12, e.y, 'right', false, false);
        this.damageEnemy(e, 3.2, 'right', true);
      }
      this.rightMuzzle = 0.06;
    }
    if (this.rightFireAcc > 2) this.rightFireAcc = 0;

    this.leftFireTimer -= dt;
    if (this.leftFireTimer <= 0) {
      this.leftFireTimer = 1.3;
      this.fireLeftShell(true);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Wave director                                                       */
  /* ------------------------------------------------------------------ */

  private startWave(n: number) {
    const L = this.layout;
    const H = L.H;
    this.wave = n;
    const quota = Math.min(MAX_ACTIVE_ENEMIES - 4, 150 + n * 30);
    const rows = Math.ceil(quota / RED_COLS);
    const frontY = H * 0.335 + Math.min(H * 0.055, (n - 1) * H * 0.008);
    const bandH = Math.min(H * 0.38, (rows - 1) * H * 0.03);
    const topBandY = frontY - bandH;
    this.nextCol = (n * 5) % RED_COLS;
    for (let i = 0; i < quota; i++) {
      const row = Math.floor(i / RED_COLS);
      const rowT = rows > 1 ? row / (rows - 1) : 1;
      const y = topBandY + rowT * bandH + (Math.random() - 0.5) * H * 0.008;
      const elite = i % 17 === 7;
      this.enemies.push(this.makeEnemy(y, elite ? 'elite' : 'grunt', n));
    }
    this.ws = {
      quota,
      spawnLeft: 0,
      spawned: quota,
      spawnInterval: 0.1,
      spawnTimer: 0,
      clearDelay: 0,
      active: true,
    };
    if (n >= 2) this.spawnBoss(n);
    this.setBanner(
      `第 ${n} 波`,
      n === 1 ? '拖动坦克 · 抢占增援通道' : n === 2 ? '重装首领来袭' : '重装首领 · 持续压制',
      n === 1 ? 1.9 : 1.6,
      n === 1 ? 'ice' : 'red',
    );
    this.audio.waveStart();
  }

  private waveCleared() {
    const L = this.layout;
    const ws = this.ws;
    ws.clearDelay = 2.3;
    this.score += 80 + this.wave * 60;
    this.baseHp = Math.min(this.maxBaseHp, this.baseHp + 5);
    this.rightCharge = Math.min(1, this.rightCharge + 0.35);
    this.setBanner(`第 ${this.wave} 波 肃清`, '防线修复 +5 · 下一波增援中', 1.9, 'ice');
    this.audio.waveClear();
    this.addFloater(L.W * 0.5, L.fireBottomY + L.H * 0.11, '防线 +5', '#a6ecff', 46, '#0b2a4a');
    for (let i = 0; i < 4; i++) {
      this.addRing(
        L.W * 0.5 + (Math.random() - 0.5) * L.W * 0.4,
        L.purpleY + L.purpleH * 0.5,
        (70 + i * 26) * L.k,
        '#8fe6ff',
        0.55 + i * 0.08,
      );
    }
    this.flashColor = '#8fe6ff';
    this.flashAlpha = Math.max(this.flashAlpha, 0.12);
  }

  private updatePlaying(dt: number) {
    const L = this.layout;
    const H = L.H;
    this.runTime += dt;

    // ---- lane economy ----
    const zone = zoneOfX(this.rover.x, L.W);
    if (zone === 'left') {
      this.awayT = 0;
      this.leftTimer -= dt;
      if (this.leftTimer <= 0) {
        this.harvestLeft();
        this.leftTimer += LEFT_HARVEST_INTERVAL;
        if (this.leftTimer < 0) this.leftTimer = LEFT_HARVEST_INTERVAL;
      }
    } else {
      this.leftTimer = Math.min(this.leftTimer, 0.1);
      this.awayT += dt;
      if (this.awayT > 0.85) {
        this.combo = Math.max(0, this.combo - dt * 1.05);
      }
    }
    if (zone === 'right') {
      this.rightCharge += dt / RIGHT_CHARGE_TIME;
      if (this.rightCharge >= 1) {
        this.rightCharge = 0;
        this.harvestRight();
      }
    }

    const wasOver = this.overdrive;
    const nowOver = this.combo >= COMBO_MAX - 0.0001;
    if (nowOver && !wasOver) this.triggerOverdrive();
    else if (!nowOver && wasOver) this.audio.overdriveEnd();
    this.overdrive = nowOver;

    // ---- formation top follows squad size ----
    const targetTop = L.formationTop(this.units);
    this.visTop = lerp(this.visTop, targetTop, 1 - Math.exp(-dt * 11));
    if (Math.abs(this.visTop - targetTop) < 0.2) this.visTop = targetTop;
    this.maxUnits = Math.max(this.maxUnits, this.units);
    this.maxCombo = Math.max(this.maxCombo, this.combo);

    // ---- boss ----
    this.updateBoss(dt);

    // ---- red horde advances ----
    const stopY = this.visTop - H * 0.003;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.hurt = Math.max(0, e.hurt - dt);
      e.y += e.speed * dt;
      if (e.y >= stopY) this.enemyLeak(e);
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    if (this.baseHp <= 0) {
      this.finishRun();
      return;
    }

    // ---- fire & waves ----
    this.combatTick(dt, false);
    this.directorTick(dt);
    if (this.baseHp <= 0) this.finishRun();
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    const L = this.layout;
    const H = L.H;
    b.hurt = Math.max(0, b.hurt - dt);
    b.bob += dt;
    b.slamming = Math.max(0, b.slamming - dt);
    const stopY = Math.min(this.visTop - H * 0.012, L.fireBottomY - H * 0.022);
    const speed = (46 + this.wave * 5.2) * L.k;
    if (b.y < stopY) {
      b.y = Math.min(stopY, b.y + speed * dt);
      b.slamTimer = 0.72;
      return;
    }
    b.slamTimer -= dt;
    if (b.slamTimer <= 0) {
      b.slamTimer = 1.18;
      b.slamming = 0.34;
      const dmg = 5 + this.wave * 1.2;
      this.baseHp -= dmg;
      this.units = Math.max(0, this.units - 10);
      this.shake = Math.max(this.shake, 18);
      this.audio.bossSlam();
      const fy = this.visTop + H * 0.02;
      this.addRing(b.x, fy, H * 0.075, '#ffb08a', 0.55);
      this.addRing(b.x, fy, H * 0.042, '#ff5d4a', 0.42);
      this.burstShards(b.x, fy, 12, ['#ff6a5c', '#c02832', '#8fe6ff', '#4aa4ff'], 260);
      this.addPuff(b.x - L.W * 0.11, fy, H * 0.035, 'rgba(150, 170, 195, 0.55)');
      this.addPuff(b.x + L.W * 0.11, fy, H * 0.035, 'rgba(150, 170, 195, 0.55)');
      if (this.floaters.length < 14) {
        this.addFloater(L.W * 0.5, L.purpleY - H * 0.004, `-${Math.round(dmg)} 防线`, '#ff8a7d', 38, '#45090c');
      }
    }
  }

  private directorTick(dt: number) {
    const ws = this.ws;
    const L = this.layout;
    if (!ws.active) return;
    if (ws.clearDelay > 0) {
      ws.clearDelay -= dt;
      if (ws.clearDelay <= 0) {
        ws.active = false;
        this.startWave(this.wave + 1);
      }
      return;
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    const anyAlive = this.enemies.length > 0 || this.boss !== null;
    if (!anyAlive) this.waveCleared();
  }

  private enemyLeak(e: Enemy) {
    if (e.dead) return;
    e.dead = true;
    this.leaks++;
    const dmg = e.tier === 'elite' ? 2 : 1;
    this.baseHp -= dmg;
    this.units = Math.max(0, this.units - 1);
    this.shake = Math.max(this.shake, 6);
    this.audio.leak();
    const x = this.enemyX(e);
    const y = this.visTop + this.layout.H * 0.006;
    this.burstShards(x, y, 4, ['#ff6a5c', '#ffcf6b', '#6fc4ff'], 150);
    if (this.floaters.length < 10 || dmg > 1) {
      this.addFloater(x, y - this.layout.H * 0.018, `-${dmg}`, '#ff9a8f', 30, '#4a0d10');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Effects update                                                      */
  /* ------------------------------------------------------------------ */

  private updateEffects(dt: number) {
    const L = this.layout;
    const H = L.H;

    this.gateFlashL = Math.max(0, this.gateFlashL - dt);
    this.gateFlashR = Math.max(0, this.gateFlashR - dt);
    this.rightMuzzle = Math.max(0, this.rightMuzzle - dt);
    this.leftMuzzle = Math.max(0, this.leftMuzzle - dt);
    this.shake *= Math.exp(-dt * 8);
    if (this.shake < 0.05) this.shake = 0;
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.1);
    if (this.banner) {
      this.banner.t -= dt;
      if (this.banner.t <= 0) this.banner = null;
    }

    // bullets
    let bw = 0;
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      b.t += dt;
      const k = clamp(b.t / b.dur, 0, 1);
      b.x = lerp(b.x0, b.tx, k);
      b.y = lerp(b.y0, b.ty, k);
      if (b.t >= b.dur) {
        this.onBulletImpact(b);
        continue;
      }
      this.bullets[bw++] = b;
    }
    this.bullets.length = bw;

    // particles
    let pw = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.grav * dt;
      const drag = Math.pow(p.drag, dt * 60);
      p.vx *= drag;
      p.vy *= drag;
      p.rot += p.vr * dt;
      this.particles[pw++] = p;
    }
    this.particles.length = pw;

    // floating text
    let fw = 0;
    for (let i = 0; i < this.floaters.length; i++) {
      const f = this.floaters[i];
      f.life -= dt;
      if (f.life <= 0) continue;
      f.y -= f.vy * dt;
      this.floaters[fw++] = f;
    }
    this.floaters.length = fw;

    // snow
    const maxY = H + 20;
    for (const f of this.snow) {
      f.y += f.vy * dt;
      f.x += Math.sin(this.time * f.f + f.y * 0.01) * f.drift * dt + 9 * dt;
      if (f.y > maxY) {
        f.y = -12;
        f.x = Math.random() * VIEW_W;
      }
      if (f.x > VIEW_W + 12) f.x = -12;
      if (f.x < -12) f.x = VIEW_W + 12;
    }
  }

  private onBulletImpact(b: Bullet) {
    const k = this.layout.k;
    if (b.kind === 'left') {
      this.addRing(b.tx, b.ty, 96 * k, b.explode ? '#ffe27a' : '#a9edff', 0.36);
      this.addRing(b.tx, b.ty, 46 * k, '#ffffff', 0.24);
      this.burstShards(b.tx, b.ty, 9, b.explode ? ['#c33dff', '#e58bff', '#ffdc6b', '#ff6a5c'] : ['#8fe6ff', '#d9f7ff', '#4aa4ff', '#c33dff'], 300);
      this.audio.shellHit();
      return;
    }
    if (this.particles.length > 380) return;
    if (b.bossHit) {
      this.addSpark(b.tx, b.ty, b.kind === 'right' ? '#ffd56a' : '#a9edff', 2.2 * k);
      if (Math.random() < 0.4) this.addShard(b.tx + (Math.random() - 0.5) * 30, b.ty, '#c33dff', 7 * k, 120 + Math.random() * 160, 0.4);
    } else if (Math.random() < 0.55) {
      this.addSpark(b.tx, b.ty, b.kind === 'right' ? '#ffe08a' : '#c2f0ff', 1.8 * k);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Combat                                                              */
  /* ------------------------------------------------------------------ */

  private enemyX(e: Enemy) {
    const L = this.layout;
    const y = clamp(e.y, 0, L.deckY);
    const left = L.laneLeft(y);
    const right = L.laneRight(y);
    return left + e.xf * (right - left);
  }

  private baseEnemyHp(wave: number) {
    return 10 * Math.pow(1.34, wave - 1) + wave * 1.5;
  }

  private makeEnemy(y: number, tier: EnemyTier, wave: number, xfOverride?: number, hpOverride?: number): Enemy {
    const L = this.layout;
    const col = this.nextCol++ % RED_COLS;
    const xf = xfOverride ?? clamp((col + 0.5 + (Math.random() - 0.5) * 0.55) / RED_COLS, 0.02, 0.98);
    const base = this.baseEnemyHp(wave);
    const hp = hpOverride ?? base * (tier === 'elite' ? 3.3 : 0.9 + Math.random() * 0.2);
    const speed = (19 + wave * 2.4) * L.k * (tier === 'elite' ? 0.82 : 1) * (0.9 + Math.random() * 0.2);
    return {
      tier,
      y,
      xf,
      hp,
      maxHp: hp,
      speed,
      phase: Math.random() * Math.PI * 2,
      hurt: 0,
      scale: 0.93 + Math.random() * 0.1,
      dead: false,
    };
  }

  private spawnBoss(wave: number) {
    const L = this.layout;
    const hp = Math.round(950 * Math.pow(1.42, wave - 2) + 350);
    this.boss = {
      hp,
      maxHp: hp,
      x: L.W * 0.5,
      y: L.H * 0.05,
      hurt: 0,
      bob: Math.random() * 3,
      slamTimer: 0.8,
      slamming: 0,
      arriving: true,
    };
    this.audio.bossSpawn();
    this.addRing(L.W * 0.5, L.H * 0.12, L.H * 0.07, '#ff9c8a', 0.6);
    this.shake = Math.max(this.shake, 8);
  }

  private killBoss(source: DamageSource) {
    const b = this.boss;
    if (!b) return;
    const L = this.layout;
    const H = L.H;
    this.boss = null;
    const bonus = 250 + this.wave * 120;
    this.score += Math.round(bonus * (1 + this.combo * 0.02));
    this.kills += 1;
    if (source === 'left') this.leftHeroKills += 12;
    if (source === 'right') this.rightHeroKills += 12;
    this.baseHp = Math.min(this.maxBaseHp, this.baseHp + 4);
    this.units = Math.min(MAX_UNITS, this.units + 12);
    this.shake = Math.max(this.shake, 24);
    this.flashColor = '#ffe6a6';
    this.flashAlpha = Math.max(this.flashAlpha, 0.26);
    const cx = b.x;
    const cy = b.y - H * 0.075;
    this.addRing(cx, cy, L.W * 0.36, '#ffe27a', 0.6);
    this.addRing(cx, cy, L.W * 0.24, '#ff7b6b', 0.42);
    this.burstShards(cx, cy, 32, ['#c33dff', '#e58bff', '#ffdc6b', '#ff6a5c', '#ffffff'], 430);
    this.audio.bossDown();
    this.setBanner('首领击破', `+${bonus} 分 · 防线 +4 · 缴获增援 +12`, 1.8, 'gold');
    this.addFloater(cx, b.y - H * 0.12, 'BOSS 击破', '#ffe56a', 56, '#4a2500');
  }

  private damageEnemy(e: Enemy, dmg: number, source: DamageSource, attract: boolean) {
    if (e.dead) return;
    e.hp -= dmg;
    e.hurt = 0.075;
    if (e.hp > 0) return;
    e.dead = true;
    const x = this.enemyX(e);
    if (attract) {
      this.burstShards(x, e.y, 3, ['#ff6a5c', '#c02832', '#ffb08f', '#c33dff'], 150);
      return;
    }
    this.kills += 1;
    if (source === 'left') this.leftHeroKills += 1;
    else if (source === 'right') this.rightHeroKills += 1;
    const base = e.tier === 'elite' ? 30 + this.wave * 8 : 10 + this.wave * 4;
    this.score += Math.round(base * (1 + this.combo * 0.02));
    this.burstShards(x, e.y, e.tier === 'elite' ? 8 : 4, ['#ff6a5c', '#c02832', '#ffb08f', '#c33dff'], 175);
    if (this.particles.length < 420 && Math.random() < 0.3) {
      this.addPuff(x, e.y, 12 * this.layout.k, 'rgba(176, 52, 52, 0.34)');
    }
  }

  private damageBoss(dmg: number, source: DamageSource, attract: boolean) {
    const b = this.boss;
    if (!b) return;
    b.hp -= dmg;
    b.hurt = 0.06;
    if (b.hp <= 0) {
      if (attract) b.hp = 40;
      else this.killBoss(source);
    }
  }

  private frontEnemy(): Enemy | null {
    let first: Enemy | null = null;
    let second: Enemy | null = null;
    let third: Enemy | null = null;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (!first || e.y > first.y) {
        third = second;
        second = first;
        first = e;
      } else if (!second || e.y > second.y) {
        third = second;
        second = e;
      } else if (!third || e.y > third.y) {
        third = e;
      }
    }
    const pool = [first, second, third].filter(Boolean) as Enemy[];
    if (!pool.length) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private pickTarget(bossChance: number): { type: 'boss' } | { type: 'enemy'; enemy: Enemy } | null {
    const hasBoss = this.boss !== null;
    if (hasBoss && Math.random() < bossChance) return { type: 'boss' };
    const e = this.frontEnemy();
    if (e) return { type: 'enemy', enemy: e };
    if (hasBoss) return { type: 'boss' };
    return null;
  }

  private comboAndOverdriveMult() {
    return (1 + this.combo * 0.008) * (this.overdrive ? 1.25 : 1);
  }

  private damageMult() {
    const bonus = zoneOfX(this.rover.x, VIEW_W) === 'center' ? 1.35 : 1;
    return this.comboAndOverdriveMult() * bonus;
  }

  private pushBullet(
    x0: number,
    y0: number,
    tx: number,
    ty: number,
    kind: BulletKind,
    bossHit: boolean,
    explode: boolean,
  ) {
    const L = this.layout;
    const dist = Math.hypot(tx - x0, ty - y0);
    const speed = (kind === 'squad' ? 2700 : kind === 'right' ? 3100 : 2050) * L.k;
    const dur = clamp(dist / Math.max(260, speed), 0.04, 0.38);
    if (this.bullets.length > 300) this.bullets.shift();
    this.bullets.push({ x0, y0, x: x0, y: y0, tx, ty, t: 0, dur, kind, bossHit, explode });
  }

  private randomUnitOrigin() {
    const L = this.layout;
    if (this.units <= 0) return { x: L.W * 0.5, y: L.fireBottomY };
    const frontCount = Math.min(this.units, FORMATION_COLS * 2);
    const index = Math.floor(Math.random() * frontCount);
    const p = L.blueUnitPos(index, this.units, this.visTop);
    const s = L.unitScale(p.y) * 0.97;
    return { x: p.x + 15 * s, y: p.y - 29 * s };
  }

  private leftMuzzlePos() {
    const L = this.layout;
    const sp = this.sprites.leftHero;
    const hs = L.k * 0.92;
    return {
      x: L.leftHeroX + ((sp.mx ?? sp.w * 0.7) - sp.ax) * hs,
      y: L.heroAnchorY + ((sp.my ?? 60) - sp.ay) * hs,
    };
  }

  private rightMuzzlePos() {
    const L = this.layout;
    const sp = this.sprites.rightHero;
    const hs = L.k * 0.92;
    return {
      x: L.rightHeroX + ((sp.mx ?? 10) - sp.ax) * hs,
      y: L.heroAnchorY + ((sp.my ?? 180) - sp.ay) * hs,
    };
  }

  private combatTick(dt: number, _attract: boolean) {
    const hasTargets = this.enemies.length > 0 || this.boss !== null;
    if (!hasTargets) {
      this.squadFireAcc = 0;
      this.rightFireAcc = 0;
      if (this.leftFireTimer > 0.3) this.leftFireTimer = 0.3;
      return;
    }
    const L = this.layout;
    const H = L.H;

    // squad aggregate fire
    const squadDps = this.units * (0.58 + this.wave * 0.035) * this.damageMult();
    const rate = clamp(5 + this.units * 0.115, 5, 30);
    this.squadFireAcc += dt * rate;
    let guard = 0;
    while (this.squadFireAcc >= 1 && guard++ < 8) {
      this.squadFireAcc -= 1;
      if (this.enemies.length === 0 && !this.boss) break;
      const dmg = squadDps / rate;
      const target = this.pickTarget(0.5);
      if (!target) break;
      const origin = this.randomUnitOrigin();
      if (target.type === 'boss' && this.boss) {
        const b = this.boss;
        this.pushBullet(
          origin.x,
          origin.y,
          b.x + (Math.random() - 0.5) * L.W * 0.13,
          b.y - H * 0.08 + (Math.random() - 0.5) * H * 0.055,
          'squad',
          true,
          false,
        );
        this.damageBoss(dmg, 'squad', false);
      } else if (target.type === 'enemy') {
        const e = target.enemy;
        this.pushBullet(origin.x, origin.y, this.enemyX(e) + (Math.random() - 0.5) * 16, e.y + (Math.random() - 0.5) * 8, 'squad', false, false);
        this.damageEnemy(e, dmg, 'squad', false);
      }
    }
    if (this.squadFireAcc > 2) this.squadFireAcc = 0;

    // right hero minigun
    const rightDps = (20 + this.wave * 5) * this.comboAndOverdriveMult();
    this.rightFireAcc += dt * 11;
    guard = 0;
    while (this.rightFireAcc >= 1 && guard++ < 4) {
      this.rightFireAcc -= 1;
      if (this.enemies.length === 0 && !this.boss) break;
      const target = this.pickTarget(0.62);
      if (!target) break;
      const m = this.rightMuzzlePos();
      const dmg = rightDps / 11;
      this.rightMuzzle = 0.07;
      if (target.type === 'boss' && this.boss) {
        const b = this.boss;
        this.pushBullet(m.x, m.y, b.x + (Math.random() - 0.5) * L.W * 0.14, b.y - H * 0.08 + (Math.random() - 0.5) * H * 0.06, 'right', true, false);
        this.damageBoss(dmg, 'right', false);
      } else if (target.type === 'enemy') {
        const e = target.enemy;
        this.pushBullet(m.x, m.y, this.enemyX(e) + (Math.random() - 0.5) * 12, e.y, 'right', false, false);
        this.damageEnemy(e, dmg, 'right', false);
      }
    }
    if (this.rightFireAcc > 2) this.rightFireAcc = 0;

    // left hero cannon
    this.leftFireTimer -= dt;
    if (this.leftFireTimer <= 0) {
      this.leftFireTimer = 1.42;
      this.fireLeftShell(false);
    }

    this.audio.shoot();
  }

  private fireLeftShell(attract: boolean) {
    const L = this.layout;
    const H = L.H;
    const b = this.boss;
    const targetEnemy = this.frontEnemy();
    if (!b && !targetEnemy) {
      this.leftFireTimer = 0.3;
      return;
    }
    const m = this.leftMuzzlePos();
    const power = attract ? 58 : (30 + this.wave * 7) * this.comboAndOverdriveMult();
    if (b && (!targetEnemy || Math.random() < 0.7)) {
      this.pushBullet(m.x, m.y, b.x + (Math.random() - 0.5) * L.W * 0.07, b.y - H * 0.08, 'left', true, true);
      this.damageBoss(power * 1.2, 'left', attract);
    } else if (targetEnemy) {
      const cx = this.enemyX(targetEnemy);
      const cy = targetEnemy.y;
      this.pushBullet(m.x, m.y, cx, cy, 'left', false, true);
      const nearby: Enemy[] = [];
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (Math.abs(this.enemyX(e) - cx) < L.W * 0.11 && Math.abs(e.y - cy) < H * 0.065) nearby.push(e);
      }
      nearby.sort((a, c) => c.y - a.y);
      const limit = Math.min(4, nearby.length);
      for (let i = 0; i < limit; i++) {
        this.damageEnemy(nearby[i], power * (i === 0 ? 1 : 0.62), 'left', attract);
      }
    }
    this.leftMuzzle = 0.1;
    this.audio.shellFire();
  }

  /* ------------------------------------------------------------------ */
  /* Lane rewards                                                        */
  /* ------------------------------------------------------------------ */

  private harvestLeft() {
    const L = this.layout;
    this.gateSlotL = (this.gateSlotL + 1) % 5;
    this.gateFlashL = 0.22;
    let overflow = false;
    if (this.units < MAX_UNITS) {
      this.units += 1;
    } else {
      overflow = true;
      this.score += 14;
      this.baseHp = Math.min(this.maxBaseHp, this.baseHp + 0.15);
    }
    this.combo = Math.min(COMBO_MAX, this.combo + 1);
    const gp = L.gatePos(0, -1);
    this.burstShards(gp.x + gp.w * 0.28, gp.y + gp.h * 0.1, 3, ['#8fe6ff', '#d9f7ff', '#3b98ff'], 140);
    this.leftPickupTick++;
    if (this.leftPickupTick % 2 === 1 && this.floaters.length < 12) {
      this.addFloater(
        this.rover.x + 44 * L.k,
        this.rover.y - 44 * L.k,
        overflow ? '+1 护盾' : '+1',
        '#c2f1ff',
        30,
        '#09275e',
      );
    }
    this.audio.pickup1();
  }

  private harvestRight() {
    const L = this.layout;
    const H = L.H;
    const gp = L.gatePos(0, 1);
    const space = MAX_UNITS - this.units;
    const gained = Math.min(99, space);
    const overflow = 99 - gained;
    this.units += gained;
    if (overflow > 0) {
      this.baseHp = Math.min(this.maxBaseHp, this.baseHp + overflow * 0.03);
      this.score += overflow * 6;
    }
    this.score += 60;
    this.gateFlashR = 0.36;
    this.burstShards(gp.x - gp.w * 0.25, gp.y, 16, ['#ffd23f', '#fff3a6', '#ffae1a', '#ffffff'], 290);
    this.burstShards(L.laneRight(L.fireBottomY) - 22, L.fireBottomY - H * 0.06, 10, ['#ffd23f', '#8fe6ff', '#fff3a6'], 250);
    this.addRing(gp.x, gp.y, 128 * L.k, '#ffe27a', 0.35);
    this.flashColor = '#ffe27a';
    this.flashAlpha = Math.max(this.flashAlpha, 0.16);
    this.shake = Math.max(this.shake, 6);
    this.addFloater(gp.x - gp.w * 0.2, gp.y - H * 0.012, '+99', '#fff08a', 64, '#4a2a00');
    if (overflow > 0) {
      this.addFloater(L.W * 0.5, L.fireBottomY - H * 0.024, `增援满载 · 防线 +${(overflow * 0.03).toFixed(1)}`, '#b9f2ff', 34, '#0a2d4f');
    }
    this.audio.pickup99();
  }

  private triggerOverdrive() {
    const L = this.layout;
    this.overdrive = true;
    this.flashColor = '#d08cff';
    this.flashAlpha = Math.max(this.flashAlpha, 0.22);
    this.shake = Math.max(this.shake, 9);
    this.setBanner('×99 火力过载', '全军伤害 +25% · 射速全开', 1.55, 'purple');
    this.audio.overdrive();
    this.addRing(L.W * 0.5, this.visTop + 40, L.W * 0.34, '#d08cff', 0.5);
    this.addRing(L.W * 0.5, this.visTop + 40, L.W * 0.22, '#8fe6ff', 0.4);
    this.burstShards(L.W * 0.5, this.visTop + 20, 18, ['#d08cff', '#8fe6ff', '#ffffff', '#c33dff'], 310);
  }

  private finishRun() {
    if (this.phase !== 'playing') return;
    const L = this.layout;
    this.baseHp = 0;
    this.phase = 'gameover';
    this.dragging = false;
    this.dragPointerId = null;
    this.overdrive = false;
    const stats: GameOverStats = {
      score: Math.round(this.score),
      wave: this.wave,
      kills: this.kills,
      bestCombo: Math.round(this.maxCombo),
      maxUnits: Math.round(this.maxUnits),
      timeSec: Math.round(this.runTime),
    };
    this.gameOver = stats;
    this.isNewBest = stats.score > this.best;
    if (this.isNewBest) {
      this.best = stats.score;
      saveBest(this.best);
    }
    this.shake = 26;
    this.flashColor = '#ff5b4b';
    this.flashAlpha = 0.26;
    this.burstShards(L.W * 0.5, L.purpleY, 28, ['#ff6a5c', '#ffd23f', '#8fe6ff', '#c33dff'], 350);
    this.addRing(L.W * 0.5, L.purpleY, L.W * 0.5, '#ffb08a', 0.7);
    this.audio.gameOver();
    this.emitHud();
  }

  private setBanner(text: string, sub: string, dur: number, tone: Banner['tone'] = 'ice') {
    this.banner = { text, sub, t: dur, dur, tone };
  }

  /* ------------------------------------------------------------------ */
  /* Particle / floating text helpers                                    */
  /* ------------------------------------------------------------------ */

  private addRing(x: number, y: number, size: number, color: string, life: number) {
    if (this.particles.length > 460) return;
    this.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life, max: life, size, color, rot: 0, vr: 0, grav: 0, drag: 1 });
  }

  private addPuff(x: number, y: number, size: number, color: string) {
    if (this.particles.length > 460) return;
    const life = 0.42 + Math.random() * 0.16;
    this.particles.push({
      kind: 'puff',
      x,
      y,
      vx: (Math.random() - 0.5) * 26,
      vy: -14 - Math.random() * 22,
      life,
      max: life,
      size,
      color,
      rot: 0,
      vr: 0,
      grav: 0,
      drag: 0.93,
    });
  }

  private addSpark(x: number, y: number, color: string, size: number) {
    if (this.particles.length > 460) return;
    const a = Math.random() * Math.PI * 2;
    const sp = 70 + Math.random() * 200;
    const life = 0.16 + Math.random() * 0.16;
    this.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      life,
      max: life,
      size,
      color,
      rot: a,
      vr: 0,
      grav: 260,
      drag: 0.96,
    });
  }

  private addShard(x: number, y: number, color: string, size: number, speed: number, life: number) {
    if (this.particles.length > 460) return;
    const a = -Math.PI * (0.12 + Math.random() * 0.76);
    this.particles.push({
      kind: 'shard',
      x,
      y,
      vx: Math.cos(a) * speed * (0.4 + Math.random() * 0.7),
      vy: Math.sin(a) * speed * (0.5 + Math.random() * 0.7),
      life,
      max: life,
      size,
      color,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 16,
      grav: 520,
      drag: 0.988,
    });
  }

  private burstShards(x: number, y: number, count: number, colors: string[], speed: number) {
    const k = this.layout.k;
    for (let i = 0; i < count; i++) {
      const color = colors[Math.floor(Math.random() * colors.length)];
      this.addShard(
        x + (Math.random() - 0.5) * 26 * k,
        y + (Math.random() - 0.5) * 18 * k,
        color,
        (5 + Math.random() * 7) * k,
        speed * (0.4 + Math.random() * 0.7),
        0.34 + Math.random() * 0.36,
      );
    }
  }

  private addFloater(x: number, y: number, text: string, color: string, size: number, stroke: string) {
    if (this.floaters.length >= 22) this.floaters.shift();
    const k = this.layout.k;
    this.floaters.push({ x, y, vy: 54 * k, text, color, stroke, size: size * k, life: 0.92, max: 0.92 });
  }

  /* ------------------------------------------------------------------ */
  /* Rendering                                                           */
  /* ------------------------------------------------------------------ */

  private rrPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  private withAlpha(hex: string, alpha: number) {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
  }

  private render() {
    const ctx = this.ctx;
    const L = this.layout;
    if (!L || !this.terrainCanvas) return;
    const W = L.W;
    const H = L.H;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0a1320';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.pxScale, 0, 0, this.pxScale, 0, 0);

    let ox = 0;
    let oy = 0;
    if (this.shake > 0.05) {
      ox = (Math.random() - 0.5) * this.shake;
      oy = (Math.random() - 0.5) * this.shake;
    }
    ctx.save();
    ctx.translate(ox, oy);
    ctx.drawImage(this.terrainCanvas, -12, -12, W + 24, H + 24);

    this.drawDeckGlow(ctx);
    this.drawEnemies(ctx);
    this.drawBoss(ctx);
    this.drawGates(ctx);
    this.drawPlatforms(ctx);
    this.drawHeroes(ctx);
    this.drawFormation(ctx);
    this.drawBullets(ctx);
    this.drawParticles(ctx);
    this.drawPurpleBar(ctx);
    this.drawRover(ctx);
    this.drawSnow(ctx);
    this.drawFloaters(ctx);
    this.drawBanner(ctx);
    ctx.restore();

    if (this.vignette) {
      ctx.fillStyle = this.vignette;
      ctx.fillRect(0, 0, W, H);
    }
    if (this.flashAlpha > 0.004) {
      ctx.save();
      ctx.globalAlpha = clamp(this.flashAlpha, 0, 0.55);
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  private drawDeckGlow(ctx: CanvasRenderingContext2D) {
    const L = this.layout;
    const H = L.H;
    const r = this.rover;
    const zone = zoneOfX(r.x, L.W);
    const color = zone === 'left' ? '#2f8dff' : zone === 'right' ? '#ffcf33' : '#b44dff';
    const lx = L.laneCenterX(zone);
    const top = L.purpleY + L.purpleH + 4 * L.k;
    const bottom = L.roverYMax + H * 0.045;

    ctx.save();
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, this.withAlpha(color, 0));
    g.addColorStop(0.32, this.withAlpha(color, this.overdrive ? 0.15 : 0.11));
    g.addColorStop(0.82, this.withAlpha(color, 0.045));
    g.addColorStop(1, this.withAlpha(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(lx - L.W * 0.132, top, L.W * 0.264, bottom - top);

    // subtle edge lines for the active lane
    ctx.strokeStyle = this.withAlpha(color, 0.3);
    ctx.lineWidth = 2.4 * L.k;
    ctx.beginPath();
    ctx.moveTo(lx - L.W * 0.132, top + 6 * L.k);
    ctx.lineTo(lx - L.W * 0.132, bottom - 10 * L.k);
    ctx.moveTo(lx + L.W * 0.132, top + 6 * L.k);
    ctx.lineTo(lx + L.W * 0.132, bottom - 10 * L.k);
    ctx.stroke();

    // soft pad under the rover
    const pulse = 0.24 + 0.05 * Math.sin(this.time * 5.2);
    ctx.translate(r.x, r.y + H * 0.02);
    ctx.scale(1, 0.5);
    const rg = ctx.createRadialGradient(0, 0, 8, 0, 0, L.W * 0.2);
    rg.addColorStop(0, this.withAlpha(color, pulse + 0.16));
    rg.addColorStop(0.55, this.withAlpha(color, pulse * 0.52));
    rg.addColorStop(1, this.withAlpha(color, 0));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, L.W * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawHordeUnderlay(ctx: CanvasRenderingContext2D) {
    if (!this.hordeCanvas) return;
    const L = this.layout;
    const H = L.H;
    const ys: number[] = [];
    for (const e of this.enemies) {
      if (!e.dead) ys.push(e.y);
    }
    let frontY = -Infinity;
    if (ys.length) {
      ys.sort((a, b) => b - a);
      // Use a robust front rank so killing a few lead runners does not collapse the wall.
      const idx = Math.min(ys.length - 1, 5 + Math.floor(ys.length * 0.05));
      frontY = ys[idx] + H * 0.034;
    }
    if (this.boss) {
      frontY = Math.max(frontY, this.boss.y - H * (this.phase === 'attract' ? 0.032 : 0.028));
    }
    if (!Number.isFinite(frontY) || frontY < 0) {
      this.hordeFrontY = -Infinity;
      return;
    }
    if (this.phase === 'attract' && this.boss) {
      frontY = this.boss.y - H * 0.032 + Math.sin(this.time * 1.7) * H * 0.004;
    } else {
      frontY = Math.min(frontY, L.deckY - H * 0.018);
    }
    this.hordeFrontY = frontY;
    if (frontY < H * 0.01) return;

    const pad = 34;
    const path = new Path2D();
    path.moveTo(L.laneLeft(0) - pad, -40);
    path.lineTo(L.laneRight(0) + pad, -40);
    const steps = 30;
    for (let i = 0; i <= steps; i++) {
      const y = (frontY * i) / steps;
      path.lineTo(L.laneRight(y) + pad, y);
    }
    // churning, slightly ragged front edge (right to left)
    for (let i = 0; i <= steps; i++) {
      const x = lerp(L.laneRight(frontY) + pad, L.laneLeft(frontY) - pad, i / steps);
      const bump =
        Math.sin(i * 1.9 + this.time * 1.7) * H * 0.0028 +
        Math.sin(i * 4.3 - this.time * 1.1) * H * 0.0018;
      path.lineTo(x, frontY + bump);
    }
    for (let i = steps; i >= 0; i--) {
      const y = (frontY * i) / steps;
      path.lineTo(L.laneLeft(y) - pad, y);
    }
    path.closePath();

    ctx.save();
    ctx.clip(path);
    ctx.drawImage(this.hordeCanvas, 0, 0, L.W, L.H);
    ctx.restore();
  }

  private drawEnemies(ctx: CanvasRenderingContext2D) {
    const L = this.layout;
    const H = L.H;
    if (!this.enemies.length && !this.boss) return;
    this.drawHordeUnderlay(ctx);
    if (!this.enemies.length) return;
    const attract = this.phase === 'attract';
    const bandTop = this.hordeFrontY - H * 0.135;
    const list = this.enemies
      .filter((e) => !e.dead && e.y > -H * 0.14 && e.y < L.deckY + 40 && (attract || e.y >= bandTop))
      .sort((a, b) => a.y - b.y);
    const unit = this.sprites.redUnit;
    const elite = this.sprites.redElite;
    for (const e of list) {
      const x = this.enemyX(e);
      const s = L.unitScale(e.y) * 0.99 * e.scale;
      const wob = Math.sin(this.time * 7 + e.phase) * 1.6 * s;
      const sway = Math.sin(this.time * 4.2 + e.phase * 1.7) * 1.3 * s;
      const sp = e.tier === 'elite' ? elite : unit;
      ctx.save();
      ctx.translate(x + sway, e.y + wob);
      ctx.scale(s, s);
      ctx.drawImage(sp.canvas, -sp.ax, -sp.ay, sp.w, sp.h);
      if (e.hurt > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(e.hurt * 10, 0, 0.75);
        ctx.drawImage(sp.canvas, -sp.ax, -sp.ay, sp.w, sp.h);
      }
      ctx.restore();
    }
  }

  private drawBoss(ctx: CanvasRenderingContext2D) {
    const b = this.boss;
    if (!b) return;
    const L = this.layout;
    const H = L.H;
    const sp = this.sprites.boss;
    const drawH = H * 0.185;
    const s = drawH / sp.h;
    const bob = Math.sin(this.time * 3.1 + b.bob) * H * 0.0038;
    const slamT = b.slamming > 0 ? 1 - b.slamming / 0.34 : 0;
    const slam = b.slamming > 0 ? Math.sin(slamT * Math.PI) : 0;
    const tilt = Math.sin(this.time * 4.2 + b.bob) * 0.012 + slam * 0.05;

    ctx.save();
    ctx.translate(b.x, b.y + bob);
    ctx.rotate(tilt);
    ctx.scale(s * (1 + slam * 0.045), s * (1 - slam * 0.055));
    ctx.drawImage(sp.canvas, -sp.ax, -sp.ay, sp.w, sp.h);
    if (b.hurt > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(b.hurt * 11, 0, 0.7);
      ctx.drawImage(sp.canvas, -sp.ax, -sp.ay, sp.w, sp.h);
    }
    ctx.restore();

    const barY = this.formatBossBarY(b.y + bob, drawH);
    this.drawBossBar(ctx, b, barY);
  }

  private drawBossBar(ctx: CanvasRenderingContext2D, b: Boss, y: number) {
    const L = this.layout;
    const H = L.H;
    const bw = L.W * 0.4;
    const bh = H * 0.029;
    const x = (L.W - bw) / 2;
    const radius = bh * 0.44;
    const ratio = clamp(b.hp / b.maxHp, 0, 1);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 12 * L.k;
    ctx.shadowOffsetY = 5 * L.k;
    this.rrPath(ctx, x, y, bw, bh, radius);
    ctx.fillStyle = '#120708';
    ctx.fill();
    ctx.restore();

    ctx.save();
    this.rrPath(ctx, x, y, bw, bh, radius);
    ctx.fillStyle = '#1c0c0f';
    ctx.fill();
    ctx.clip();
    const ix = x + 5 * L.k;
    const iy = y + 5 * L.k;
    const iw = bw - 10 * L.k;
    const ih = bh - 10 * L.k;
    const fw = iw * ratio;
    if (fw > 0.5) {
      const g = ctx.createLinearGradient(ix, 0, ix + iw, 0);
      g.addColorStop(0, '#ff3b30');
      g.addColorStop(0.55, '#f22b2b');
      g.addColorStop(1, '#980f18');
      ctx.fillStyle = g;
      ctx.fillRect(ix, iy, fw, ih);
      const hg = ctx.createLinearGradient(0, iy, 0, iy + ih);
      hg.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      hg.addColorStop(0.45, 'rgba(255, 255, 255, 0.05)');
      hg.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
      ctx.fillStyle = hg;
      ctx.fillRect(ix, iy, fw, ih);
    }
    ctx.restore();

    this.rrPath(ctx, x, y, bw, bh, radius);
    ctx.strokeStyle = '#050203';
    ctx.lineWidth = 6 * L.k;
    ctx.stroke();
    this.rrPath(ctx, x + 3 * L.k, y + 3 * L.k, bw - 6 * L.k, bh - 6 * L.k, radius);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = 2.2 * L.k;
    ctx.stroke();

    // skull pip
    const px = x + bh * 0.58;
    const py = y + bh * 0.5;
    ctx.beginPath();
    ctx.arc(px, py - 1 * L.k, bh * 0.19, Math.PI, Math.PI * 2);
    ctx.lineTo(px + bh * 0.16, py + bh * 0.14);
    ctx.lineTo(px - bh * 0.16, py + bh * 0.14);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 240, 226, 0.95)';
    ctx.fill();
    ctx.fillStyle = '#3a0a0c';
    ctx.beginPath();
    ctx.arc(px - bh * 0.075, py - bh * 0.015, bh * 0.045, 0, Math.PI * 2);
    ctx.arc(px + bh * 0.075, py - bh * 0.015, bh * 0.045, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `italic 900 ${Math.round(bh * 0.78)}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const label = String(Math.max(0, Math.ceil(b.hp)));
    ctx.strokeStyle = 'rgba(26, 4, 6, 0.95)';
    ctx.lineWidth = bh * 0.2;
    ctx.strokeText(label, L.W * 0.5 + bh * 0.08, y + bh * 0.54);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, L.W * 0.5 + bh * 0.08, y + bh * 0.54);
  }

  private drawGates(ctx: CanvasRenderingContext2D) {
    const L = this.layout;
    const H = L.H;
    for (const side of [-1, 1] as Array<-1 | 1>) {
      const sp = side === -1 ? this.sprites.gateBlue : this.sprites.gateYellow;
      const accent = side === -1 ? '#3d9bff' : '#ffd23f';
      const flash = side === -1 ? this.gateFlashL : this.gateFlashR;
      const activeSlot = side === -1 ? this.gateSlotL : 0;
      for (let i = GATE_COUNT - 1; i >= 0; i--) {
        const p = L.gatePos(i, side);
        if (p.y + p.h / 2 < -H * 0.06 || p.y - p.h / 2 > L.deckY) continue;
        const active = i === activeSlot;
        const chasing = active ? flash : 0;
        let pop = 1;
        if (active) {
          pop += chasing * 0.085 + 0.01 * Math.sin(this.time * 6 + (side === -1 ? 0 : 1.4));
          if (side === 1 && this.rightCharge > 0.55) pop += 0.014 * Math.sin(this.time * 11);
          if (side === 1 && this.rightCharge > 0.974) pop += 0.04;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(pop, pop);
        if (active) {
          ctx.save();
          ctx.shadowColor = accent;
          ctx.shadowBlur = (16 + chasing * 54 + (side === 1 ? this.rightCharge * 12 : 0)) * L.k;
          ctx.globalAlpha = 0.9;
          ctx.drawImage(sp.canvas, -p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
        ctx.drawImage(sp.canvas, -p.w / 2, -p.h / 2, p.w, p.h);

        if (side === 1 && active) {
          const charge = this.phase === 'attract' ? 1 : clamp(this.rightCharge, 0, 1);
          if (charge < 0.995) {
            ctx.save();
            this.rrPath(ctx, -p.w / 2 + p.w * 0.026, -p.h / 2 + p.h * 0.045, p.w * 0.948, p.h * 0.89, p.w * 0.062);
            ctx.clip();
            const totalH = p.h * 0.89;
            const shadeH = totalH * (1 - charge);
            ctx.fillStyle = 'rgba(8, 13, 24, 0.52)';
            ctx.fillRect(-p.w / 2, -p.h / 2 + p.h * 0.045, p.w, shadeH);
            ctx.fillStyle = 'rgba(255, 246, 200, 0.72)';
            ctx.fillRect(-p.w / 2, -p.h / 2 + p.h * 0.045 + shadeH - p.h * 0.022, p.w, p.h * 0.026);
            ctx.restore();
          }
        }
        ctx.restore();
      }
    }
  }

  private drawPlatforms(ctx: CanvasRenderingContext2D) {
    const L = this.layout;
    const W = L.W;
    const H = L.H;
    const k = L.k;
    for (const side of [-1, 1] as Array<-1 | 1>) {
      const w = L.platformW;
      const x0 = side === -1 ? -W * 0.012 : W - w + W * 0.012;
      const y0 = L.platformTop;
      const h = L.platformH;
      const topH = L.platformTopFaceH;

      // cast shadow
      ctx.save();
      ctx.fillStyle = 'rgba(4, 8, 16, 0.36)';
      this.rrPath(ctx, x0 + 10 * k, y0 + 13 * k, w, h, 13 * k);
      ctx.fill();
      ctx.restore();

      // front face
      const faceTop = y0 + topH * 0.82;
      this.rrPath(ctx, x0, faceTop, w, y0 + h - faceTop, 11 * k);
      const fg = ctx.createLinearGradient(0, faceTop, 0, y0 + h);
      fg.addColorStop(0, '#bcc4cf');
      fg.addColorStop(0.45, '#9098a5');
      fg.addColorStop(1, '#686f7d');
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.strokeStyle = '#343c49';
      ctx.lineWidth = 4 * k;
      ctx.stroke();

      // top face
      this.rrPath(ctx, x0 + 3 * k, y0, w - 6 * k, topH, 12 * k);
      const tg = ctx.createLinearGradient(0, y0, 0, y0 + topH);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.62, '#ebf0f6');
      tg.addColorStop(1, '#c7d1dd');
      ctx.fillStyle = tg;
      ctx.fill();
      ctx.strokeStyle = '#4d5868';
      ctx.lineWidth = 4.4 * k;
      ctx.stroke();

      // inner bevel
      this.rrPath(ctx, x0 + 12 * k, y0 + 8 * k, w - 24 * k, topH - 17 * k, 8 * k);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2 * k;
      ctx.stroke();

      // grime & snow at platform corners
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.ellipse(x0 + w * 0.14, y0 + 12 * k, 30 * k, 7 * k, 0.05, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x0 + w * 0.9, y0 + topH - 14 * k, 22 * k, 6 * k, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // kill counter on the front face
      const label = side === -1 ? this.leftHeroKills : this.rightHeroKills;
      const cx = side === -1 ? L.leftHeroX : L.rightHeroX;
      const cy = y0 + topH + (h - topH) * 0.56;
      ctx.save();
      ctx.font = `italic 900 ${Math.round(H * 0.033)}px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(22, 28, 38, 0.94)';
      ctx.lineWidth = 8.5 * k;
      ctx.strokeText(String(label), cx, cy);
      const lg = ctx.createLinearGradient(0, cy - H * 0.018, 0, cy + H * 0.018);
      lg.addColorStop(0, '#ffffff');
      lg.addColorStop(1, '#dbe5f0');
      ctx.fillStyle = lg;
      ctx.fillText(String(label), cx, cy);
      ctx.restore();
    }
  }

  private drawHeroes(ctx: CanvasRenderingContext2D) {
    const L = this.layout;
    const H = L.H;
    const hs = L.k * 0.92;

    // left: frost cannon turret
    const leftRecoil = this.leftMuzzle > 0 ? Math.sin((this.leftMuzzle / 0.1) * Math.PI) * 3.4 * L.k : 0;
    ctx.save();
    ctx.translate(L.leftHeroX - leftRecoil, L.heroAnchorY + Math.sin(this.time * 2.1) * 1.4 * L.k);
    ctx.scale(hs, hs);
    const lsp = this.sprites.leftHero;
    ctx.drawImage(lsp.canvas, -lsp.ax, -lsp.ay, lsp.w, lsp.h);
    ctx.restore();
    if (this.leftMuzzle > 0) {
      const m = this.leftMuzzlePos();
      this.drawMuzzleFlash(ctx, m.x, m.y, 0.35 + (this.leftMuzzle / 0.1) * 0.75, '#9fefff', -0.62);
    }

    // right: minigun heavy
    const rightRecoil = this.rightMuzzle > 0 ? (this.rightMuzzle / 0.07) * 5 * L.k : 0;
    ctx.save();
    ctx.translate(L.rightHeroX + rightRecoil, L.heroAnchorY + Math.sin(this.time * 2.1 + 1.5) * 1.4 * L.k);
    ctx.scale(hs, hs);
    const rsp = this.sprites.rightHero;
    ctx.drawImage(rsp.canvas, -rsp.ax, -rsp.ay, rsp.w, rsp.h);
    ctx.restore();
    if (this.rightMuzzle > 0) {
      const m = this.rightMuzzlePos();
      this.drawMuzzleFlash(ctx, m.x, m.y, 0.3 + (this.rightMuzzle / 0.07) * 0.7, '#ffd45e', Math.PI);
    }
  }

  private drawMuzzleFlash(ctx: CanvasRenderingContext2D, x: number, y: number, power: number, color: string, angle: number) {
    const L = this.layout;
    const r = (20 + power * 32) * L.k;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 1, r * 0.25, 0, r * 1.3);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.32, this.withAlpha(color, 0.85));
    g.addColorStop(1, this.withAlpha(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(r * 0.35, 0, r * 1.3, r * 0.64, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(2, 3 * L.k);
    for (let i = 0; i < 3; i++) {
      const a = (i - 1) * 0.36;
      ctx.beginPath();
      ctx.moveTo(r * 0.1, 0);
      ctx.lineTo(Math.cos(a) * r * 1.75, Math.sin(a) * r * 1.75);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawFormation(ctx: CanvasRenderingContext2D) {
    const L = this.layout;
    const H = L.H;
    const units = Math.min(Math.floor(this.units), MAX_UNITS);
    if (units <= 0) return;
    const top = this.visTop;
    const sp = this.sprites.blueUnit;
    const { left, right } = L.formationXRange();
    const bboxTop = top - H * 0.026;
    const bboxBottom = L.fireBottomY + H * 0.018;
    const midY = (bboxTop + bboxBottom) / 2;

    // soft aura behind the formation
    ctx.save();
    const g = ctx.createLinearGradient(0, bboxTop - H * 0.012, 0, bboxBottom + H * 0.022);
    if (this.overdrive || this.phase === 'attract') {
      g.addColorStop(0, 'rgba(195, 61, 255, 0)');
      g.addColorStop(0.35, 'rgba(160, 110, 255, 0.22)');
      g.addColorStop(0.74, 'rgba(70, 160, 255, 0.18)');
      g.addColorStop(1, 'rgba(70, 160, 255, 0)');
    } else {
      g.addColorStop(0, 'rgba(80, 160, 255, 0)');
      g.addColorStop(0.5, 'rgba(80, 160, 255, 0.12)');
      g.addColorStop(1, 'rgba(80, 160, 255, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(L.W * 0.5, midY, (right - left) * 0.64, (bboxBottom - bboxTop) * 0.62 + H * 0.016, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // soldiers, front rows first
    for (let i = 0; i < units; i++) {
      const p = L.blueUnitPos(i, units, top);
      const s = L.unitScale(p.y) * 0.98;
      const bob = Math.sin(this.time * 5.6 + p.col * 0.92 + p.row * 0.55) * 1.5 * s;
      const jitter = Math.sin(i * 12.9898) * 2.2 * s;
      ctx.save();
      ctx.translate(p.x + jitter, p.y + bob);
      ctx.scale(s, s);
      ctx.rotate(Math.sin(i * 78.233) * 0.045);
      ctx.drawImage(sp.canvas, -sp.ax, -sp.ay, sp.w, sp.h);
      ctx.restore();
    }

    // sparkling muzzle flicker from the front rows
    const frontCount = Math.min(units, FORMATION_COLS * 2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < frontCount; i++) {
      const p = L.blueUnitPos(i, units, top);
      const s = L.unitScale(p.y) * 0.98;
      const fl = Math.sin(this.time * 17 + p.col * 1.73 + p.row * 0.9);
      if (fl > 0.58) {
        const a = (fl - 0.58) / 0.42;
        const fx = p.x + 17 * s;
        const fy = p.y - 35 * s;
        const r = 8 * s * (0.7 + a);
        const c = this.overdrive || this.phase === 'attract' ? '#d7a6ff' : '#a9edff';
        ctx.fillStyle = this.withAlpha(c, 0.5 * a);
        ctx.beginPath();
        ctx.arc(fx, fy, r * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = this.withAlpha(c, 0.8 * a);
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * a})`;
        ctx.beginPath();
        ctx.arc(fx, fy, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawBullets(ctx: CanvasRenderingContext2D) {
    if (!this.bullets.length) return;
    const L = this.layout;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const b of this.bullets) {
      const dx = b.tx - b.x0;
      const dy = b.ty - b.y0;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      if (b.kind === 'left') {
        const r = 13 * L.k;
        const tail = 62 * L.k;
        const tx = b.x - ux * tail;
        const ty = b.y - uy * tail;
        const tg = ctx.createLinearGradient(tx, ty, b.x, b.y);
        const c = b.explode ? '#ffe27a' : '#9fefff';
        tg.addColorStop(0, this.withAlpha(c, 0));
        tg.addColorStop(0.65, this.withAlpha(c, 0.55));
        tg.addColorStop(1, this.withAlpha(c, 0.95));
        ctx.strokeStyle = tg;
        ctx.lineWidth = 11 * L.k;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        const og = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r * 2);
        og.addColorStop(0, 'rgba(255, 255, 255, 1)');
        og.addColorStop(0.4, this.withAlpha(c, 0.9));
        og.addColorStop(1, this.withAlpha(c, 0));
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r * 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      const isRight = b.kind === 'right';
      const coreLen = (isRight ? 46 : 32 + Math.min(26, len * 0.06)) * L.k;
      const glowLen = coreLen * 2.1;
      ctx.strokeStyle = isRight ? 'rgba(255, 170, 48, 0.5)' : 'rgba(58, 150, 255, 0.44)';
      ctx.lineWidth = (isRight ? 7.6 : 5.2) * L.k;
      ctx.beginPath();
      ctx.moveTo(b.x - ux * glowLen, b.y - uy * glowLen);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = isRight ? 'rgba(255, 243, 190, 0.96)' : 'rgba(214, 245, 255, 0.95)';
      ctx.lineWidth = (isRight ? 3 : 2) * L.k;
      ctx.beginPath();
      ctx.moveTo(b.x - ux * coreLen, b.y - uy * coreLen);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = isRight ? 'rgba(255, 240, 170, 0.9)' : 'rgba(220, 248, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, (isRight ? 4.2 : 3) * L.k, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    if (!this.particles.length) return;
    const L = this.layout;

    for (const p of this.particles) {
      if (p.kind !== 'puff') continue;
      const a = clamp(p.life / p.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = a * 0.72;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.7 - a * 0.7), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      if (p.kind === 'puff') continue;
      const a = clamp(p.life / p.max, 0, 1);
      if (p.kind === 'ring') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.6, 6 * L.k * a);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size * (0.2 + 0.8 * (1 - a))), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'shard') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, a * 1.7);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(-p.size, p.size * 0.62);
        ctx.lineTo(0, -p.size);
        ctx.lineTo(p.size, p.size * 0.5);
        ctx.lineTo(p.size * 0.22, p.size * 0.86);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'spark') {
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.4, p.size * 0.9);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
        ctx.stroke();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawPurpleBar(ctx: CanvasRenderingContext2D) {
    const L = this.layout;
    const H = L.H;
    const k = L.k;
    const x = L.purpleX;
    const y = L.purpleY;
    const w = L.purpleW;
    const h = L.purpleH;
    const r = h * 0.27;
    const attract = this.phase === 'attract';
    const combo = attract ? COMBO_MAX : clamp(this.combo, 0, COMBO_MAX);
    const ratio = combo / COMBO_MAX;
    const over = attract || this.overdrive;

    // drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(30, 6, 56, 0.6)';
    ctx.shadowBlur = 18 * k;
    ctx.shadowOffsetY = 7 * k;
    this.rrPath(ctx, x, y, w, h, r);
    ctx.fillStyle = '#22093c';
    ctx.fill();
    ctx.restore();

    // body
    this.rrPath(ctx, x, y, w, h, r);
    const bg = ctx.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, '#4b1a7a');
    bg.addColorStop(1, '#290b4c');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = '#16052b';
    ctx.lineWidth = 5.5 * k;
    ctx.stroke();

    // fill
    ctx.save();
    this.rrPath(ctx, x + 4 * k, y + 4 * k, w - 8 * k, h - 8 * k, r * 0.82);
    ctx.clip();
    const fillW = (w - 8 * k) * clamp(ratio, 0.035, 1);
    const fg = ctx.createLinearGradient(x, 0, x + w, 0);
    fg.addColorStop(0, '#8f2bd4');
    fg.addColorStop(0.55, '#c33dff');
    fg.addColorStop(1, over ? '#ff9cf1' : '#a83df3');
    ctx.fillStyle = fg;
    ctx.fillRect(x + 4 * k, y, fillW, h);
    const gloss = ctx.createLinearGradient(0, y, 0, y + h);
    gloss.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    gloss.addColorStop(0.42, 'rgba(255, 255, 255, 0.05)');
    gloss.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
    ctx.fillStyle = gloss;
    ctx.fillRect(x + 4 * k, y, fillW, h);
    if (over) {
      const span = w + 240 * k;
      const sx = x - 140 * k + ((this.time * 300 * k) % span);
      const sg = ctx.createLinearGradient(sx, 0, sx + 90 * k, 0);
      sg.addColorStop(0, 'rgba(255, 255, 255, 0)');
      sg.addColorStop(0.5, 'rgba(255, 255, 255, 0.3)');
      sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx, y, 90 * k, h);
    }
    ctx.restore();

    // rim highlight
    this.rrPath(ctx, x + 2.6 * k, y + 2.6 * k, w - 5.2 * k, h - 5.2 * k, r);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 2 * k;
    ctx.stroke();

    // label
    const label = `×${Math.max(1, Math.floor(combo + 0.0001))}`;
    ctx.save();
    ctx.font = `italic 900 ${Math.round(h * 0.84)}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(22, 5, 42, 0.94)';
    ctx.lineWidth = h * 0.22;
    if (over) {
      ctx.save();
      ctx.shadowColor = '#e27bff';
      ctx.shadowBlur = 14 * k;
      ctx.strokeText(label, L.W * 0.5, y + h * 0.55);
      ctx.restore();
    } else {
      ctx.strokeText(label, L.W * 0.5, y + h * 0.55);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, L.W * 0.5, y + h * 0.55);
    ctx.restore();
  }

  private drawRover(ctx: CanvasRenderingContext2D) {
    const L = this.layout;
    const H = L.H;
    const k = L.k;
    const r = this.rover;
    const zone = zoneOfX(r.x, L.W);
    const accent = zone === 'left' ? '#8fd2ff' : zone === 'right' ? '#ffe27a' : '#e2b1ff';

    // lane pad ring around the tank
    ctx.save();
    ctx.strokeStyle = this.withAlpha(accent, 0.55);
    ctx.lineWidth = 3.6 * k;
    ctx.setLineDash([24 * k, 18 * k]);
    ctx.lineDashOffset = -this.time * 58 * k;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + H * 0.054, L.W * 0.112, H * 0.029, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const sp = this.sprites.rover;
    const s = k * 0.98;
    ctx.save();
    ctx.translate(r.x, r.y + Math.sin(this.time * 4.2) * 1.2 * k);
    ctx.rotate(r.tilt);
    ctx.scale(s, s);
    ctx.drawImage(sp.canvas, -sp.ax, -sp.ay, sp.w, sp.h);
    // turret scanner glint
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = this.withAlpha(accent, 0.25 + 0.15 * Math.sin(this.time * 6));
    ctx.beginPath();
    ctx.arc(75, 90, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSnow(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.fillStyle = '#f6fbff';
    for (const f of this.snow) {
      ctx.globalAlpha = f.a * (0.55 + 0.45 * Math.sin(this.time * f.f * 2 + f.x * 0.02));
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawFloaters(ctx: CanvasRenderingContext2D) {
    for (const f of this.floaters) {
      const age = f.max - f.life;
      const pop = 1 + 0.35 * Math.exp(-age * 15);
      const alpha = clamp(f.life / 0.24, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(f.x, f.y);
      ctx.rotate(-0.06);
      ctx.scale(pop, pop);
      ctx.font = `italic 900 ${Math.round(f.size)}px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = f.stroke;
      ctx.lineWidth = Math.max(4, f.size * 0.2);
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
  }

  private drawBanner(ctx: CanvasRenderingContext2D) {
    const b = this.banner;
    if (!b) return;
    const L = this.layout;
    const H = L.H;
    const W = L.W;
    const age = b.dur - b.t;
    const fadeIn = clamp(age / 0.24, 0, 1);
    const fadeOut = clamp(b.t / 0.36, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);
    const scale = 1.18 - 0.18 * easeOutCubic(clamp(age / 0.3, 0, 1));
    const colors: Record<Banner['tone'], [string, string]> = {
      ice: ['#f5fbff', '#0b2746'],
      gold: ['#ffe56a', '#4a2900'],
      purple: ['#e7b5ff', '#2a0b4a'],
      red: ['#ffe1d8', '#4f0d10'],
    };
    const [fill, stroke] = colors[b.tone];
    const y = H * 0.212;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W * 0.5, y);
    ctx.scale(scale, scale);

    const band = ctx.createLinearGradient(-W * 0.47, 0, W * 0.47, 0);
    band.addColorStop(0, 'rgba(5, 11, 22, 0)');
    band.addColorStop(0.22, 'rgba(5, 11, 22, 0.46)');
    band.addColorStop(0.78, 'rgba(5, 11, 22, 0.46)');
    band.addColorStop(1, 'rgba(5, 11, 22, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(-W * 0.47, -H * 0.052, W * 0.94, H * 0.114);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.font = `italic 900 ${Math.round(H * 0.066)}px ${FONT_DISPLAY}`;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = H * 0.016;
    ctx.strokeText(b.text, 0, -H * 0.008);
    ctx.fillStyle = fill;
    ctx.fillText(b.text, 0, -H * 0.008);
    if (b.tone === 'gold' || b.tone === 'purple') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = fill;
      ctx.fillText(b.text, 0, -H * 0.008);
      ctx.restore();
    }

    ctx.font = `800 ${Math.round(H * 0.023)}px ${FONT_UI}`;
    ctx.strokeStyle = 'rgba(4, 10, 20, 0.88)';
    ctx.lineWidth = 7 * L.k;
    ctx.strokeText(b.sub, 0, H * 0.044);
    ctx.fillStyle = '#eaf5ff';
    ctx.fillText(b.sub, 0, H * 0.044);

    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * W * 0.2, H * 0.044);
      ctx.lineTo(dir * W * 0.36, H * 0.044);
      ctx.strokeStyle = this.withAlpha('#dff3ff', 0.55);
      ctx.lineWidth = 2.4 * L.k;
      ctx.stroke();
    }
    ctx.restore();
  }
}
