import type { Layout } from './layout';
import type { Sprites, Sprite } from './sprites';

const GATE_COUNT = 14;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function hash2(a: number, b: number) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function spr(
  g: CanvasRenderingContext2D,
  sp: Sprite,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 1,
) {
  if (alpha <= 0) return;
  if (alpha !== 1) {
    g.globalAlpha = alpha;
    g.drawImage(sp.c, x, y, w, h);
    g.globalAlpha = 1;
  } else {
    g.drawImage(sp.c, x, y, w, h);
  }
}

interface Flake {
  x: number;
  y: number;
  v: number;
  size: number;
  phase: number;
  drift: number;
  a: number;
}

export class Renderer {
  ctx: CanvasRenderingContext2D;
  L: Layout;
  sp: Sprites;
  terrain: HTMLCanvasElement;
  horde: HTMLCanvasElement;
  vignette: HTMLCanvasElement;
  pxW = 1;
  flakes: Flake[] = [];
  soldierOffsets: { x: number; y: number }[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    L: Layout,
    sp: Sprites,
    terrain: HTMLCanvasElement,
    horde: HTMLCanvasElement,
    vignette: HTMLCanvasElement,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.L = L;
    this.sp = sp;
    this.terrain = terrain;
    this.horde = horde;
    this.vignette = vignette;
    this.makeFlakes();
    this.makeSoldiers();
  }

  private makeFlakes() {
    let seed = 99;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    this.flakes = [];
    for (let i = 0; i < 72; i++) {
      this.flakes.push({
        x: rnd() * 900,
        y: rnd() * 2000,
        v: 26 + rnd() * 62,
        size: 0.9 + rnd() * 2.6,
        phase: rnd() * Math.PI * 2,
        drift: (rnd() - 0.35) * 26,
        a: 0.22 + rnd() * 0.5,
      });
    }
  }

  private makeSoldiers() {
    const sx = 0.0262 * 900;
    const sy = 0.0235;
    const offs: { x: number; y: number }[] = [];
    for (let j = -2; j <= 3; j++) {
      for (let i = -3; i <= 3; i++) {
        if (Math.abs(i) + Math.abs(j) * 0.62 > 3.5) continue;
        offs.push({ x: (i + (j & 1 ? 0.5 : 0)) * sx, y: j * sy });
      }
    }
    offs.sort((a, b) => a.y - b.y);
    this.soldierOffsets = offs.slice(0, 36);
  }

  draw(G: any) {
    const { ctx: g, L, sp } = this;
    const W = L.W;
    const H = L.H;
    const k = L.k;
    const time: number = G.time;
    const pxScale = this.pxW / W;
    g.setTransform(pxScale, 0, 0, pxScale, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';

    // camera (breathing + shake)
    const shake = G.shake;
    const shx = (Math.random() - 0.5) * 2 * shake;
    const shy = (Math.random() - 0.5) * 2 * shake;
    const camX = Math.sin(time * 0.55) * 3.2 + shx;
    const camY = Math.cos(time * 0.43) * 2.2 + shy;
    g.save();
    g.translate(camX, camY);

    // 1. terrain (slight overscan)
    g.drawImage(this.terrain, -8, -8, W + 16, H + 16);

    // 2. gates
    this.drawGates(G);

    // 3. red horde mass
    this.drawHorde(G);

    // 4. moving enemies
    this.drawEnemies(G);

    // 5. boss
    this.drawBoss(G);

    // 6. blue wall / foam / cracks
    this.drawWall(G);

    // 7. reticle when center lane
    this.drawReticle(G);

    // 8. platform heroes + plate numbers
    this.drawHeroes(G);

    // 9. deck squad + rover
    this.drawDeck(G);

    // 10. fx
    this.drawFx(G);

    // 11. snow
    this.drawSnow(time, k);

    g.restore();

    // 12. vignette
    g.drawImage(this.vignette, 0, 0, W, H);

    // 13. overdrive frame
    if (G.phase === 'playing' && G.overdrive > 0) this.drawOverdrive(time);

    // 14. banner
    this.drawBanner(G);

    // 15. gameover cinematic
    if (G.phase === 'gameover') this.drawGameover(G);

    // 16. flash
    if (G.flash > 0.01) {
      g.fillStyle = `rgba(255,${G.flashColor === 'red' ? 90 : 240},${
        G.flashColor === 'red' ? 60 : 255
      },${Math.min(0.7, G.flash)})`;
      g.fillRect(0, 0, W, H);
    }
  }

  private drawGates(G: any) {
    const { ctx: g, L, sp } = this;
    const H = L.H;
    const time: number = G.time;
    const lane: string = G.lane;
    const pulseIdx = Math.floor(((time * 0.5) % 1) * GATE_COUNT);
    const activeBlue = lane === 'left' || G.phase === 'attract';
    const activeYellow = lane === 'right';
    const items: { i: number; y: number; scale: number; x: number; side: -1 | 1 }[] = [];
    for (let i = 0; i < GATE_COUNT; i++) {
      const frac = (i + 0.5) / GATE_COUNT;
      const t = 0.15 + 0.66 * Math.pow(frac, 1.3);
      const y = H * 0.66 * t;
      const scale = 0.24 + Math.pow(t, 1.12);
      for (const side of [-1, 1] as const) {
        items.push({
          i,
          y,
          scale,
          side,
          x: side < 0 ? L.gateCxLeft(y) : L.gateCxRight(y),
        });
      }
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      const isBlue = it.side < 0;
      const s = it.scale;
      const gw = 176 * s;
      const gh = 112 * s;
      const isActive = isBlue ? activeBlue : activeYellow;
      const base = isBlue ? sp.gateBlue : sp.gateYellow;
      spr(g, base, it.x - gw / 2, it.y - gh * 0.955, gw, gh);
      // pulsing glow (additive)
      let ga = 0;
      if (isActive) {
        ga = 0.3 + 0.14 * Math.sin(time * 5 + it.i * 0.65);
        if (it.i === pulseIdx) ga += 0.38;
        if (G.phase === 'playing') ga += 0.08;
      } else {
        ga = 0.04;
      }
      if (ga > 0.02) {
        const glow = isBlue ? sp.glowBlue : sp.glowYellow;
        const gs = gw * 2.05;
        g.save();
        g.globalCompositeOperation = 'lighter';
        spr(g, glow, it.x - gs / 2, it.y - gh * 0.46 - gs / 2, gs, gs, Math.min(0.85, ga));
        // brighten the gate face itself
        spr(g, glow, it.x - gw * 0.62, it.y - gh * 0.94, gw * 1.24, gh * 1.06, Math.min(0.5, ga * 0.55));
        g.restore();
      }
    }
  }

  private drawHorde(G: any) {
    const { ctx: g, L } = this;
    const W = L.W;
    const H = L.H;
    const lineY: number = G.lineY;
    if (lineY <= 0) return;
    // Clip the red mass to the curved road so snow shoulders / pines stay visible
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    const bottom = lineY + 2;
    for (let y = -12; y <= bottom; y += 26) {
      const yy = Math.min(y, bottom);
      const cx = L.roadCx(yy);
      const hw = L.roadHalfW(yy) + 7;
      left.push([cx - hw, y]);
      right.push([cx + hw, y]);
    }
    g.save();
    g.beginPath();
    left.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
    g.closePath();
    g.clip();
    g.drawImage(this.horde, 0, 0, W, H * 0.62);
    // warm front rim (contact heat)
    const gr = g.createLinearGradient(0, lineY - H * 0.07, 0, lineY);
    gr.addColorStop(0, 'rgba(255,90,30,0)');
    gr.addColorStop(0.72, 'rgba(255,96,36,0.2)');
    gr.addColorStop(1, 'rgba(255,150,70,0.4)');
    g.fillStyle = gr;
    g.fillRect(0, lineY - H * 0.07, W, H * 0.07 + 2);
    // soft shadow on the road edge just below the mass
    g.fillStyle = 'rgba(30,4,4,0.4)';
    g.fillRect(0, lineY, W, 6);
    g.restore();
  }

  private drawEnemies(G: any) {
    const { ctx: g, L, sp } = this;
    const H = L.H;
    for (const e of G.enemies) {
      if (e.hp <= 0) continue;
      const t = clamp(e.y / H, 0, 1);
      let scale = (0.62 + 0.42 * t) * 1.5;
      const base = e.elite ? sp.redElite : sp.redEnemy;
      if (e.elite) scale *= 1.22;
      const w = base.w * scale;
      const h = base.h * scale;
      spr(g, base, e.x - w / 2, e.y - h + 2, w, h);
    }
    // elite health pips omitted (kept clean)
  }

  private drawBoss(G: any) {
    const boss = G.boss;
    if (!boss) return;
    const { ctx: g, L, sp } = this;
    const H = L.H;
    const k = L.k;
    if (boss.dead) {
      // fading corpse glow only
      return;
    }
    const size = L.bossSize;
    const sc = size / 300;
    const x = boss.x;
    const feetY = boss.y;
    const bodyX = x - 150 * sc;
    const bodyY = feetY - 288 * sc;
    // ground shadow + red under glow
    g.save();
    const gl = g.createRadialGradient(x, feetY, 10, x, feetY, size * 0.72);
    gl.addColorStop(0, 'rgba(255,80,30,0.34)');
    gl.addColorStop(1, 'rgba(255,60,20,0)');
    g.fillStyle = gl;
    g.fillRect(x - size * 0.8, feetY - size * 0.45, size * 1.6, size * 0.9);
    g.restore();

    // body (breathing scale)
    const breathe = 1 + Math.sin(G.time * 2.4) * 0.012;
    g.save();
    g.translate(x, feetY);
    g.scale(1 / breathe, breathe);
    g.translate(-x, -feetY);
    const flash = clamp(boss.hitFlash, 0, 1);
    spr(g, sp.bossBody, bodyX, bodyY, size, size);
    if (flash > 0.02) spr(g, sp.bossBodyFlash, bodyX, bodyY, size, size, flash * 0.55);
    // dynamic arm (viewer right)
    const as = sc * 1.06;
    const pvx = bodyX + 214 * sc;
    const pvy = bodyY + 102 * sc;
    g.save();
    g.translate(pvx, pvy);
    g.rotate(boss.armAngle);
    // pivot design (49,30)
    spr(g, sp.bossArm, -49 * as, -30 * as, 98 * as, 166 * as);
    if (flash > 0.02) spr(g, sp.bossArmFlash, -49 * as, -30 * as, 98 * as, 166 * as, flash * 0.5);
    g.restore();
    g.restore();

    // health bar + big number
    if (boss.arrived) {
      const bw = size * 0.82;
      const bh = 15 * k;
      const bx = x - bw / 2;
      const by = feetY - size * 0.95 - 16 * k;
      const frac = clamp(boss.hp / boss.maxHp, 0, 1);
      // bar plate
      g.save();
      g.fillStyle = 'rgba(8,4,8,0.72)';
      g.beginPath();
      g.roundRect(bx - 5, by - 5, bw + 10, bh + 10, bh * 0.7);
      g.fill();
      g.strokeStyle = 'rgba(255,190,150,0.45)';
      g.lineWidth = 2;
      g.stroke();
      // hp fill
      const hg = g.createLinearGradient(0, by, 0, by + bh);
      hg.addColorStop(0, '#ff9a6a');
      hg.addColorStop(0.4, '#ff3a26');
      hg.addColorStop(1, '#a80e12');
      g.fillStyle = hg;
      g.beginPath();
      g.roundRect(bx, by, Math.max(2, bw * frac), bh, bh * 0.5);
      g.fill();
      // gloss
      g.fillStyle = 'rgba(255,255,255,0.3)';
      g.beginPath();
      g.roundRect(bx + 3, by + 2, Math.max(0, bw * frac - 6), bh * 0.32, bh * 0.2);
      g.fill();
      g.restore();
      // big white number
      const num = Math.max(0, Math.ceil(boss.hp));
      g.save();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const fs = 44 * k;
      g.font = `900 ${fs}px "Arial Black", "Noto Sans SC", Impact, sans-serif`;
      g.lineJoin = 'round';
      const ty = by - 26 * k;
      g.strokeStyle = 'rgba(34,6,6,0.95)';
      g.lineWidth = 9 * k;
      g.strokeText(String(num), x, ty);
      g.fillStyle = '#ffffff';
      g.fillText(String(num), x, ty);
      // small boss tag
      g.font = `800 ${14 * k}px "Noto Sans SC", sans-serif`;
      g.strokeStyle = 'rgba(34,6,6,0.95)';
      g.lineWidth = 4 * k;
      g.strokeText('巨汉 · BOSS', x, by + bh + 14 * k);
      g.fillStyle = '#ffd9a8';
      g.fillText('巨汉 · BOSS', x, by + bh + 14 * k);
      g.restore();
    }
    void H;
  }

  private drawWall(G: any) {
    const { ctx: g, L, sp } = this;
    const W = L.W;
    const H = L.H;
    const k = L.k;
    const time: number = G.time;
    const lineY: number = G.lineY;
    const units: number = G.units;
    const bh = L.rowGap * 1.16;
    const avail = Math.max(1, Math.floor((L.fireBottomY + L.H * 0.012 - lineY) / bh));
    const rows = Math.min(14, avail, clamp(Math.ceil(units / 9), 0, 14));
    const cx = L.roadCx(lineY);
    const wallHalf = L.roadHalfW(lineY) * 0.965;
    const cols = 26;
    const od: boolean = G.overdrive > 0;
    const bhH = 33 * k;
    const bhW = 30 * k;

    // soft shadow under the wall mass
    g.fillStyle = 'rgba(2,5,18,0.5)';
    g.beginPath();
    g.roundRect(cx - wallHalf - 10 * k, lineY + 8 * k, wallHalf * 2 + 20 * k, Math.max(10, rows * bh + 26 * k), 18 * k);
    g.fill();

    const wallTop = lineY + 4 * k;
    if (rows > 0) {
      for (let r = 0; r < rows; r++) {
        const f = rows > 1 ? r / (rows - 1) : 0;
        let baseLv = f < 0.16 ? 0 : f < 0.42 ? 1 : f < 0.74 ? 2 : 3;
        if (od) baseLv = Math.max(0, baseLv - 1);
        const y = wallTop + r * bh;
        const halfW = wallHalf * (1 - r * 0.006);
        for (let c = 0; c < cols; c++) {
          const h = hash2(c * 3 + 1, r * 7 + 3);
          let lv = clamp(baseLv + ((h * 3) | 0) - 1, 0, 3);
          if (od && h > 0.72) lv = Math.max(0, lv - 1);
          const x = cx + ((c + 0.5) / cols - 0.5) * 2 * halfW + (r % 2 ? 8 * k : 0) + (h - 0.5) * 4 * k;
          const bob = Math.sin(time * 2.4 + c * 1.3 + r * 2.1) * 1.3 * k;
          spr(g, sp.beads[lv], x - bhW / 2, y + bob - bhH * 0.44, bhW, bhH);
          // rare glint
          if (od && h > 0.9) {
            g.save();
            g.globalCompositeOperation = 'lighter';
            spr(g, sp.glowBlue, x - 14 * k, y - 14 * k, 28 * k, 28 * k, 0.55);
            g.restore();
          }
        }
      }
      // white-hot contact foam along lineY
      const foamW = 300 * k;
      const foamH = 64 * k;
      const tiles = Math.ceil((wallHalf * 2 + 40 * k) / foamW) + 1;
      const startX = cx - tiles * foamW * 0.5;
      g.save();
      for (let i = 0; i < tiles; i++) {
        const fx = startX + i * foamW;
        const wob = Math.sin(time * 6 + i * 1.7) * 2 * k;
        g.globalAlpha = 0.95;
        g.drawImage(sp.foam.c, fx, lineY - 30 * k + wob, foamW, foamH);
        if (od) {
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = 0.45 + 0.2 * Math.sin(time * 12 + i);
          g.drawImage(sp.foam.c, fx, lineY - 30 * k + wob, foamW, foamH);
          g.globalCompositeOperation = 'source-over';
        }
      }
      g.globalAlpha = 1;
      g.restore();
      // glowing contact line
      g.save();
      g.globalCompositeOperation = 'lighter';
      const lg = g.createLinearGradient(cx - wallHalf, 0, cx + wallHalf, 0);
      lg.addColorStop(0, 'rgba(120,210,255,0)');
      lg.addColorStop(0.18, 'rgba(170,235,255,0.55)');
      lg.addColorStop(0.5, 'rgba(255,255,255,0.95)');
      lg.addColorStop(0.82, 'rgba(170,235,255,0.55)');
      lg.addColorStop(1, 'rgba(120,210,255,0)');
      g.strokeStyle = lg;
      g.lineWidth = (od ? 6 : 4) * k;
      g.beginPath();
      g.moveTo(cx - wallHalf, lineY + 2 * k);
      g.lineTo(cx + wallHalf, lineY + 2 * k);
      g.stroke();
      g.restore();
    }

    // impact flash on wall
    if (G.wallFlash > 0.02) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = `rgba(140,215,255,${Math.min(0.3, G.wallFlash * 0.3)})`;
      g.beginPath();
      g.roundRect(cx - wallHalf, lineY, wallHalf * 2, Math.max(20, rows * bh + 8), 12 * k);
      g.fill();
      g.restore();
    }

    // boss cracks through the wall
    if (G.breach > 0.01) {
      const bx = G.boss ? G.boss.x : cx;
      const a = clamp(G.breach * 1.1, 0, 1);
      const depth = wallTop + rows * bh + 14 * k;
      g.save();
      for (let j = 0; j < 3; j++) {
        const seed = j * 17 + 3;
        const pts: [number, number][] = [];
        const len = 3 + j;
        for (let i = 0; i <= len; i++) {
          const t = i / len;
          pts.push([
            bx + (hash2(seed, i) - 0.5) * 92 * k + (j - 1) * 26 * k * t,
            lineY - 6 * k + (depth - lineY + 6 * k) * t,
          ]);
        }
        g.beginPath();
        pts.forEach(([px, py], i) => (i === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
        g.strokeStyle = `rgba(16,2,4,${0.85 * a})`;
        g.lineWidth = (7 - j) * k;
        g.lineJoin = 'round';
        g.stroke();
        g.strokeStyle = `rgba(255,86,40,${0.8 * a})`;
        g.lineWidth = (2.6 - j * 0.5) * k;
        g.stroke();
      }
      g.restore();
    }
  }

  private drawReticle(G: any) {
    if (G.phase !== 'playing' || G.lane !== 'center') return;
    const { ctx: g, L } = this;
    const k = L.k;
    const time: number = G.time;
    const lineY = G.lineY;
    const x = L.roadCx(lineY) + Math.sin(time * 1.3) * L.W * 0.07;
    const y = lineY + L.H * 0.062 + Math.cos(time * 1.7) * L.H * 0.008;
    const r = 34 * k;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(x, y);
    g.rotate(time * 0.9);
    g.strokeStyle = `rgba(110,235,255,${0.75 + 0.2 * Math.sin(time * 9)})`;
    g.lineWidth = 2.4 * k;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
    // ticks
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      g.beginPath();
      g.moveTo(r + 5 * k, 0);
      g.lineTo(r + 17 * k, 0);
      g.stroke();
    }
    g.rotate(-time * 1.8);
    g.strokeStyle = 'rgba(160,245,255,0.55)';
    g.lineWidth = 1.6 * k;
    g.setLineDash([6 * k, 8 * k]);
    g.beginPath();
    g.arc(0, 0, r * 1.42, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(190,250,255,0.9)';
    g.beginPath();
    g.arc(0, 0, 3.2 * k, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // label
    g.save();
    g.textAlign = 'center';
    g.font = `900 ${17 * k}px "Noto Sans SC", sans-serif`;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(4,22,44,0.9)';
    g.lineWidth = 4 * k;
    g.strokeText('集火 ×1.35', x, y + r + 26 * k);
    g.fillStyle = '#9df2ff';
    g.fillText('集火 ×1.35', x, y + r + 26 * k);
    g.restore();
  }

  private drawHeroes(G: any) {
    const { ctx: g, L, sp } = this;
    const W = L.W;
    const k = L.k;
    const time: number = G.time;
    // ---- left mech ----
    const mw = W * 0.146;
    const mh = mw * (124 / 104);
    const mRec = G.mechRecoil;
    const mx = L.leftHeroX - mw / 2 - mRec * W * 0.008;
    const my = L.heroFeetY - mh;
    spr(g, sp.mech, mx, my, mw, mh);
    // mech muzzle flash
    if (G.mechFlash > 0.02) {
      this.drawMuzzle(L.leftMuzzle.x - mRec * 8, L.leftMuzzle.y, 46 * k * (0.7 + G.mechFlash * 0.6), G.mechFlash, '#ffd27a', '#ff8a2a');
    }
    // ---- right gunner ----
    const gw = W * 0.218;
    const gh = gw * (160 / 130);
    const gRec = G.gunRecoil;
    const gx = L.rightHeroX - gw / 2 + gRec * W * 0.012;
    const gy = L.heroFeetY - gh;
    spr(g, sp.gunner, gx, gy, gw, gh);
    if (G.gunFlash > 0.02) {
      this.drawMuzzle(L.rightMuzzle.x + gRec * 10, L.rightMuzzle.y, 34 * k * (0.6 + G.gunFlash * 0.8), G.gunFlash, '#bff2ff', '#49b8ff');
      // smoke puff
      g.save();
      g.globalAlpha = G.gunFlash * 0.22;
      g.fillStyle = '#dff3ff';
      g.beginPath();
      g.arc(L.rightMuzzle.x - 16 * k, L.rightMuzzle.y - 8 * k - (1 - G.gunFlash) * 10 * k, 16 * k * (1.4 - G.gunFlash), 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // ---- plate numbers (kill counts) ----
    this.drawPlateNum(L.leftPlate, G.leftKills, k, 0.86);
    this.drawPlateNum(L.rightPlate, G.rightKills, k, 1.1);
    void time;
  }

  private drawPlateNum(
    r: { x: number; y: number; w: number; h: number },
    value: number,
    k: number,
    scale: number,
  ) {
    const { ctx: g } = this;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const fs = r.h * 0.72 * scale;
    g.font = `900 ${fs}px "Arial Black", "Noto Sans SC", Impact, sans-serif`;
    g.lineJoin = 'round';
    const x = r.x + r.w / 2;
    const y = r.y + r.h * 0.52;
    g.strokeStyle = 'rgba(2,6,16,0.95)';
    g.lineWidth = fs * 0.22;
    g.strokeText(String(value), x, y);
    const gr = g.createLinearGradient(0, y - fs * 0.5, 0, y + fs * 0.5);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.55, '#e9f4ff');
    gr.addColorStop(1, '#a9c8ea');
    g.fillStyle = gr;
    g.fillText(String(value), x, y);
    g.restore();
    void k;
  }

  private drawMuzzle(
    x: number,
    y: number,
    r: number,
    strength: number,
    c1: string,
    c2: string,
  ) {
    const { ctx: g } = this;
    const a = clamp(strength, 0, 1);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(x, y);
    g.rotate(Math.random() * 0.6 - 0.3);
    const gr = g.createRadialGradient(0, 0, 1, 0, 0, r);
    gr.addColorStop(0, `rgba(255,255,255,${0.95 * a})`);
    gr.addColorStop(0.3, c1);
    gr.addColorStop(0.65, c2);
    gr.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = gr;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rr = i % 2 ? r * 0.45 : r;
      g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    g.closePath();
    g.fill();
    g.globalAlpha = 0.85 * a;
    g.fillStyle = c1;
    g.beginPath();
    g.ellipse(-r * 0.42, 0, r * 0.62, r * 0.24, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  private drawDeck(G: any) {
    const { ctx: g, L, sp } = this;
    const W = L.W;
    const H = L.H;
    const k = L.k;
    const time: number = G.time;
    const rx: number = G.roverX;
    const ry: number = G.roverY;
    const lane: string = G.lane;
    const charge: number = G.charge;
    const playing: boolean = G.phase === 'playing' || G.phase === 'attract';

    // lane aura under the rover
    const auraColor =
      lane === 'left'
        ? [90, 180, 255]
        : lane === 'right'
          ? [255, 205, 70]
          : [90, 235, 255];
    if (playing) {
      g.save();
      const ag = g.createRadialGradient(rx, ry, 4, rx, ry, W * 0.16);
      ag.addColorStop(0, `rgba(${auraColor[0]},${auraColor[1]},${auraColor[2]},0.4)`);
      ag.addColorStop(0.55, `rgba(${auraColor[0]},${auraColor[1]},${auraColor[2]},0.14)`);
      ag.addColorStop(1, `rgba(${auraColor[0]},${auraColor[1]},${auraColor[2]},0)`);
      g.fillStyle = ag;
      g.beginPath();
      g.ellipse(rx, ry, W * 0.18, W * 0.15, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = `rgba(${auraColor[0]},${auraColor[1]},${auraColor[2]},${0.5 + 0.2 * Math.sin(time * 5)})`;
      g.lineWidth = 2.6 * k;
      g.beginPath();
      g.ellipse(rx, ry, W * 0.125, W * 0.1, 0, 0, Math.PI * 2);
      g.stroke();
      // charge ring (right lane, or while charging)
      if (lane === 'right' || charge > 0.02) {
        g.strokeStyle = 'rgba(20,30,50,0.7)';
        g.lineWidth = 7 * k;
        g.beginPath();
        g.arc(rx, ry, W * 0.092, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = charge >= 1 ? '#fff7c2' : '#ffd34d';
        g.lineWidth = 5 * k;
        g.lineCap = 'round';
        g.beginPath();
        g.arc(rx, ry, W * 0.092, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(charge, 0, 1));
        g.stroke();
      }
      // left lane pulse dots
      if (lane === 'left') {
        for (let i = 0; i < 5; i++) {
          const p = ((time * 0.9 + i / 5) % 1);
          const ang = -Math.PI / 2 + (i - 2) * 0.5;
          const dd = W * (0.05 + 0.085 * p);
          g.fillStyle = `rgba(150,225,255,${(1 - p) * 0.8})`;
          g.beginPath();
          g.arc(rx + Math.cos(ang) * dd, ry + Math.sin(ang) * dd * 0.9, 3.2 * k, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }

    // squad + tank, depth sorted
    type Item = { y: number; kind: 'tank' | 'sol'; x: number; idx: number };
    const items: Item[] = [];
    for (let i = 0; i < this.soldierOffsets.length; i++) {
      const o = this.soldierOffsets[i];
      const sx = clamp(rx + o.x, W * 0.04, W * 0.96);
      let sy = ry + o.y * H;
      sy = clamp(sy, L.deckY + H * 0.045, H - H * 0.035);
      items.push({ y: sy, kind: 'sol', x: sx, idx: i });
    }
    items.push({ y: ry, kind: 'tank', x: rx, idx: 0 });
    items.sort((a, b) => a.y - b.y);
    const sw = 20 * 1.16;
    const sh = 27 * 1.16;
    for (const it of items) {
      if (it.kind === 'sol') {
        const bob = Math.sin(time * 7 + it.idx * 1.37) * 1.5 * k;
        const s = sp.soldiers[it.idx % 2];
        spr(g, s, it.x - sw / 2, it.y - sh + bob, sw, sh);
      } else {
        const tw = W * 0.114;
        const th = tw * (104 / 126);
        // slight sway with movement
        const tilt = clamp((G.roverTX - rx) * 0.0012, -0.1, 0.1);
        g.save();
        g.translate(it.x, it.y);
        g.rotate(tilt);
        spr(g, sp.tank, -tw / 2, -th * 0.88, tw, th);
        g.restore();
        // floating lane tag
        g.save();
        g.textAlign = 'center';
        g.font = `900 ${15 * k}px "Noto Sans SC", sans-serif`;
        g.lineJoin = 'round';
        const tag =
          lane === 'left'
            ? '左路 · 增援 +1'
            : lane === 'right'
              ? `右路 · 空投蓄能 ${Math.round(charge * 100)}%`
              : '中路 · 集火 ×1.35';
        const tyy = it.y - th * 0.88 - 18 * k;
        g.strokeStyle = 'rgba(3,10,26,0.92)';
        g.lineWidth = 4.5 * k;
        g.strokeText(tag, it.x, tyy);
        g.fillStyle =
          lane === 'left' ? '#a9e4ff' : lane === 'right' ? '#ffe08a' : '#a4f4ff';
        g.fillText(tag, it.x, tyy);
        g.restore();
      }
    }
  }

  private drawFx(G: any) {
    const { ctx: g, L } = this;
    const k = L.k;
    // rings
    for (const r of G.rings) {
      const t = r.age / r.life;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = Math.max(0, 1 - t) * (r.alpha ?? 0.9);
      g.strokeStyle = r.color;
      g.lineWidth = Math.max(1, (r.width ?? 4) * (1 - t * 0.6) * k);
      g.beginPath();
      g.ellipse(r.x, r.y, lerp(r.r0, r.r1, t), lerp(r.r0, r.r1, t) * (r.squash ?? 0.55), 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    // tracers
    for (const tr of G.tracers) {
      const t = tr.age / tr.life;
      const a = Math.max(0, 1 - t);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = a;
      const gr = g.createLinearGradient(tr.x1, tr.y1, tr.x2, tr.y2);
      gr.addColorStop(0, 'rgba(140,225,255,0.15)');
      gr.addColorStop(0.6, tr.color);
      gr.addColorStop(1, 'rgba(255,255,255,0.95)');
      g.strokeStyle = gr;
      g.lineWidth = (tr.w ?? 2.6) * k;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(tr.x1, tr.y1);
      g.lineTo(tr.x2, tr.y2);
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.beginPath();
      g.arc(tr.x2, tr.y2, 2.6 * k, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // shells (arcing)
    for (const sh of G.shells) {
      const t = clamp(sh.age / sh.life, 0, 1);
      for (let i = 0; i < 4; i++) {
        const tt = clamp(t - i * 0.06, 0, 1);
        const px = lerp(sh.x1, sh.x2, tt);
        const py = lerp(sh.y1, sh.y2, tt) - Math.sin(Math.PI * tt) * sh.arc;
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = (1 - i * 0.22) * 0.9;
        g.fillStyle = i === 0 ? '#fff6d8' : '#ffb347';
        g.beginPath();
        g.arc(px, py, (i === 0 ? 5.4 : 3.6) * k, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
    // particles
    for (const p of G.particles) {
      const t = p.age / p.life;
      if (t >= 1) continue;
      const a = Math.max(0, 1 - t);
      const x = p.x + p.vx * p.age;
      const y = p.y + p.vy * p.age + 0.5 * p.g * p.age * p.age;
      g.save();
      if (p.add) g.globalCompositeOperation = 'lighter';
      g.globalAlpha = a * (p.alpha ?? 1);
      g.fillStyle = p.color;
      if (p.shape === 'spark') {
        g.translate(x, y);
        g.rotate(Math.atan2(p.vy, p.vx));
        g.fillRect(-p.size * 2.4 * k, -p.size * 0.45 * k, p.size * 4.8 * k, p.size * 0.9 * k);
      } else if (p.shape === 'debris') {
        g.translate(x, y);
        g.rotate(p.age * (p.spin ?? 8));
        g.fillRect(-p.size * k, -p.size * k, p.size * 2 * k, p.size * 1.4 * k);
      } else {
        g.beginPath();
        g.arc(x, y, p.size * (p.grow ? 1 + t * p.grow : 1) * k, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    // floating texts
    for (const f of G.floaters) {
      const t = clamp(f.age / f.life, 0, 1);
      const a = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
      const pop = t < 0.16 ? 0.6 + (t / 0.16) * 0.55 : 1.15 - Math.min(0.15, (t - 0.16) * 0.4);
      const x = f.x + (f.vx ?? 0) * f.age;
      const y = f.y + (f.vy ?? -60) * f.age;
      const fs = f.size * pop * k;
      g.save();
      g.globalAlpha = a;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `900 ${fs}px "Arial Black", "Noto Sans SC", Impact, sans-serif`;
      g.lineJoin = 'round';
      g.strokeStyle = f.stroke ?? 'rgba(4,8,22,0.92)';
      g.lineWidth = Math.max(3, fs * 0.2);
      g.strokeText(f.text, x, y);
      g.fillStyle = f.color;
      g.fillText(f.text, x, y);
      g.restore();
    }
  }

  private drawSnow(time: number, k: number) {
    const { ctx: g, L } = this;
    const W = L.W;
    const H = L.H + 40;
    g.save();
    for (const f of this.flakes) {
      const y = ((f.y + time * f.v) % H) - 20;
      const x = (((f.x + time * f.drift * 10 + Math.sin(time * 0.8 + f.phase) * 16) % (W + 20)) + W + 20) % (W + 20) - 10;
      g.globalAlpha = f.a * (0.65 + 0.35 * Math.sin(time * 1.6 + f.phase));
      g.fillStyle = '#f4fbff';
      g.beginPath();
      g.arc(x, y, f.size * k, 0, Math.PI * 2);
      g.fill();
      if (f.size > 2.4) {
        g.globalAlpha *= 0.35;
        g.beginPath();
        g.arc(x, y, f.size * 2 * k, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  private drawOverdrive(time: number) {
    const { ctx: g, L } = this;
    const W = L.W;
    const H = L.H;
    const p = 0.5 + 0.3 * Math.sin(time * 8);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = `rgba(86,196,255,${0.5 + p * 0.35})`;
    g.lineWidth = 14;
    g.shadowColor = 'rgba(80,190,255,0.95)';
    g.shadowBlur = 26;
    g.strokeRect(4, 4, W - 8, H - 8);
    const gr = g.createLinearGradient(0, 0, 0, H * 0.16);
    gr.addColorStop(0, `rgba(80,180,255,${0.2 * p + 0.1})`);
    gr.addColorStop(1, 'rgba(80,180,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H * 0.16);
    g.restore();
  }

  private drawBanner(G: any) {
    const b = G.banner;
    if (!b || b.t >= b.life || G.phase === 'gameover') return;
    const { ctx: g, L } = this;
    const W = L.W;
    const H = L.H;
    const k = L.k;
    const t = b.t / b.life;
    let alpha = 1;
    if (t < 0.12) alpha = t / 0.12;
    else if (t > 0.78) alpha = Math.max(0, 1 - (t - 0.78) / 0.22);
    const pop = t < 0.14 ? 1.3 - (t / 0.14) * 0.3 : 1;
    const y = H * 0.232;
    g.save();
    g.globalAlpha = alpha;
    g.translate(W / 2, y);
    g.scale(pop, pop);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const fs = 58 * k;
    g.font = `900 ${fs}px "Arial Black", "Noto Sans SC", Impact, sans-serif`;
    // backdrop glow bar
    const gr = g.createLinearGradient(-W * 0.42, 0, W * 0.42, 0);
    gr.addColorStop(0, 'rgba(4,8,20,0)');
    gr.addColorStop(0.5, b.color === '#ff5b3a' ? 'rgba(60,6,4,0.62)' : 'rgba(6,14,34,0.62)');
    gr.addColorStop(1, 'rgba(4,8,20,0)');
    g.fillStyle = gr;
    g.fillRect(-W * 0.46, -fs * 0.78, W * 0.92, fs * 1.72);
    g.strokeStyle = 'rgba(4,8,22,0.95)';
    g.lineWidth = fs * 0.2;
    g.strokeText(b.text, 0, 0);
    g.fillStyle = b.color ?? '#ffffff';
    g.fillText(b.text, 0, 0);
    if (b.sub) {
      g.font = `800 ${20 * k}px "Noto Sans SC", "PingFang SC", sans-serif`;
      g.lineWidth = 5 * k;
      g.strokeStyle = 'rgba(4,8,22,0.92)';
      g.strokeText(b.sub, 0, fs * 0.78);
      g.fillStyle = '#dfeaff';
      g.fillText(b.sub, 0, fs * 0.78);
    }
    g.restore();
  }

  private drawGameover(G: any) {
    const { ctx: g, L, sp } = this;
    const W = L.W;
    const H = L.H;
    const k = L.k;
    const t = clamp(G.gameoverT / 0.6, 0, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    // dark veil
    g.fillStyle = `rgba(8,3,8,${0.56 * ease})`;
    g.fillRect(0, 0, W, H);
    // red glow
    const cx = W * 0.5;
    const cy = H * 0.36;
    const rg = g.createRadialGradient(cx, cy, 20, cx, cy, W * 0.72);
    rg.addColorStop(0, `rgba(210,36,22,${0.5 * ease})`);
    rg.addColorStop(0.45, `rgba(140,16,14,${0.3 * ease})`);
    rg.addColorStop(1, 'rgba(40,4,6,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);
    // red slash streaks
    g.save();
    g.globalAlpha = 0.5 * ease;
    for (let i = 0; i < 4; i++) {
      g.strokeStyle = i % 2 ? 'rgba(255,90,60,0.5)' : 'rgba(255,220,200,0.35)';
      g.lineWidth = (6 + i * 3) * k;
      g.beginPath();
      g.moveTo(W * (0.04 + i * 0.1), H * (0.08 + i * 0.03));
      g.lineTo(W * (0.58 + i * 0.1), H * (0.44 + i * 0.03));
      g.stroke();
    }
    g.restore();
    // boss close-up sliding in from below
    const size = W * 0.86;
    const sc = size / 300;
    const feetY = H * 0.64 + (1 - ease) * H * 0.22;
    const bx = W * 0.5 - 150 * sc + Math.sin(G.time * 1.4) * 4 * k;
    const by = feetY - 288 * sc;
    // rim glow
    g.save();
    g.globalCompositeOperation = 'lighter';
    const bg = g.createRadialGradient(W * 0.5, feetY - size * 0.45, 20, W * 0.5, feetY - size * 0.45, size * 0.8);
    bg.addColorStop(0, `rgba(255,70,30,${0.35 * ease})`);
    bg.addColorStop(1, 'rgba(255,50,20,0)');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.restore();
    spr(g, sp.bossBody, bx, by, size, size, ease);
    // arm raised in victory
    const as = sc * 1.06;
    g.save();
    g.translate(bx + 214 * sc, by + 102 * sc);
    g.rotate(-2.35 + Math.sin(G.time * 2.2) * 0.08);
    spr(g, sp.bossArm, -49 * as, -30 * as, 98 * as, 166 * as, ease);
    g.restore();
    // bottom gradient for settlement legibility
    const bgr = g.createLinearGradient(0, H * 0.62, 0, H);
    bgr.addColorStop(0, 'rgba(6,4,10,0)');
    bgr.addColorStop(0.35, 'rgba(6,4,10,0.7)');
    bgr.addColorStop(1, 'rgba(6,4,10,0.92)');
    g.fillStyle = bgr;
    g.fillRect(0, H * 0.62, W, H * 0.38);
  }
}
