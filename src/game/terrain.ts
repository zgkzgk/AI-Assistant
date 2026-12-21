import type { Layout } from './layout';
import type { Sprites } from './sprites';

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function roadPath(ctx: CanvasRenderingContext2D, L: Layout, y0: number, y1: number) {
  const step = 26;
  ctx.beginPath();
  ctx.moveTo(L.roadLeft(y0), y0);
  for (let y = y0 + step; y <= y1; y += step) ctx.lineTo(L.roadLeft(y), y);
  ctx.lineTo(L.roadLeft(y1), y1);
  ctx.lineTo(L.roadRight(y1), y1);
  for (let y = y1 - step; y >= y0; y -= step) ctx.lineTo(L.roadRight(y), y);
  ctx.lineTo(L.roadRight(y0), y0);
  ctx.closePath();
}

export function buildTerrain(L: Layout, sprites: Sprites): HTMLCanvasElement {
  const W = L.W;
  const H = L.H;
  const TS = 1.5;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(W * TS);
  canvas.height = Math.ceil(H * TS);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(TS, TS);
  const rand = rng(20261221);

  // snow base
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f8fbff');
  bg.addColorStop(0.45, '#e6eefb');
  bg.addColorStop(0.75, '#cfdcf0');
  bg.addColorStop(1, '#b9c9e3');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // snow drifts on both sides
  for (let i = 0; i < 42; i++) {
    const side = i % 2 === 0 ? 0 : 1;
    const y = (0.03 + rand() * 0.72) * H;
    const x = side === 0 ? rand() * 70 : W - rand() * 70;
    const rx = 26 + rand() * 55;
    const ry = 10 + rand() * 24;
    ctx.fillStyle = 'rgba(150, 174, 208, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y + ry * 0.35, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx * 0.94, ry * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // pines along the top side strips
  const pineSpots: { x: number; y: number; s: number }[] = [];
  const sideCount = 9;
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < sideCount; i++) {
      const y = (0.035 + (i / sideCount) * 0.35 + rand() * 0.02) * H;
      const g = L.gateScale(y);
      const gateHalf = (L.gateW * g) / 2;
      const gateCx = side === 0 ? L.leftGateCx(y) : L.rightGateCx(y);
      const edge = side === 0 ? gateCx - gateHalf : gateCx + gateHalf;
      let x: number;
      let s = 0.42 + (y / H) * 1.1 + rand() * 0.12;
      if (side === 0) {
        const maxX = Math.min(edge - 24, 86);
        x = Math.max(8, maxX - rand() * 26);
        if (maxX < 14) continue;
      } else {
        const minX = Math.max(edge + 24, W - 86);
        x = Math.min(W - 8, minX + rand() * 26);
        if (minX > W - 14) continue;
      }
      pineSpots.push({ x, y, s });
    }
  }
  pineSpots.sort((a, b) => a.y - b.y);
  for (const p of pineSpots) {
    const sw = sprites.pine.w * p.s;
    const sh = sprites.pine.h * p.s;
    ctx.drawImage(sprites.pine.canvas, p.x - sw / 2, p.y - sh + 6, sw, sh);
  }

  // road body
  roadPath(ctx, L, 0, H);
  const rg = ctx.createLinearGradient(0, 0, 0, H);
  rg.addColorStop(0, '#96a0ae');
  rg.addColorStop(0.3, '#8b95a4');
  rg.addColorStop(0.56, '#8993a2');
  rg.addColorStop(0.62, '#929cab');
  rg.addColorStop(1, '#7e8898');
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.save();
  ctx.clip();

  // road center sheen
  const sheen = ctx.createLinearGradient(W * 0.2, 0, W * 0.8, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.13)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  // asphalt noise
  for (let i = 0; i < 520; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 0.8 + rand() * 2.2;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(20,28,44,0.09)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // tire streaks
  ctx.strokeStyle = 'rgba(40, 50, 68, 0.08)';
  ctx.lineWidth = 12;
  for (const off of [-0.14, 0.14]) {
    ctx.beginPath();
    for (let y = 0; y <= H; y += 40) {
      const x = W * (0.5 + off) + Math.sin(y * 0.004 + off * 10) * 8;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // deck panel seams
  const seams = [0.612, 0.7, 0.8, 0.9];
  for (const s of seams) {
    const y = H * s;
    ctx.strokeStyle = 'rgba(30, 40, 58, 0.2)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(L.roadLeft(y), y);
    ctx.lineTo(L.roadRight(y), y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(L.roadLeft(y), y + 2.4);
    ctx.lineTo(L.roadRight(y), y + 2.4);
    ctx.stroke();
  }
  // vertical deck seams
  for (const fx of [0.34, 0.5, 0.66]) {
    ctx.strokeStyle = 'rgba(30, 40, 58, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W * fx, H * 0.62);
    ctx.lineTo(W * fx, H);
    ctx.stroke();
  }
  ctx.restore();

  // road edge shadows
  ctx.save();
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(35, 50, 78, 0.24)';
  for (const side of [0, 1]) {
    ctx.beginPath();
    for (let y = 0; y <= L.platformTop + 20; y += 24) {
      const x = (side === 0 ? L.roadLeft(y) : L.roadRight(y)) + (side === 0 ? -5 : 5);
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // snow banks along road edges
  for (const side of [0, 1]) {
    // shadow
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(96, 122, 162, 0.45)';
    ctx.beginPath();
    for (let y = 0; y <= L.deckY + 0.04 * H; y += 20) {
      const x = (side === 0 ? L.roadLeft(y) : L.roadRight(y)) + (side === 0 ? -8 : 8);
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // bank
    ctx.lineWidth = 13;
    ctx.strokeStyle = '#f6f9ff';
    ctx.beginPath();
    for (let y = 0; y <= L.deckY + 0.04 * H; y += 20) {
      const x = (side === 0 ? L.roadLeft(y) : L.roadRight(y)) + (side === 0 ? -11 : 11);
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // guardrails from top down to hero platforms
  const railTop = H * 0.005;
  const railBottom = L.platformTop + 8;
  for (const side of [0, 1]) {
    // base shadow
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(25, 34, 52, 0.4)';
    ctx.beginPath();
    for (let y = railTop; y <= railBottom; y += 20) {
      const x = (side === 0 ? L.roadLeft(y) : L.roadRight(y)) + (side === 0 ? 8 : -8) + 3;
      if (y === railTop) ctx.moveTo(x, y + 3);
      else ctx.lineTo(x, y + 3);
    }
    ctx.stroke();
    // posts
    for (let y = railTop; y <= railBottom; y += 34) {
      const s = 0.4 + (y / H) * 1.25;
      const x = (side === 0 ? L.roadLeft(y) : L.roadRight(y)) + (side === 0 ? 8 : -8);
      const pw = 7 * s;
      const ph = 26 * s;
      ctx.fillStyle = '#c6d1e2';
      ctx.fillRect(x - pw / 2, y - ph / 2, pw, ph);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - pw / 2, y - ph / 2, pw * 0.45, ph);
      ctx.fillStyle = 'rgba(30, 42, 64, 0.45)';
      ctx.fillRect(x + pw / 2 - 1.6 * s, y - ph / 2, 1.8 * s, ph);
    }
    // rail bars
    for (let k = 0; k < 2; k++) {
      ctx.lineWidth = 5;
      ctx.strokeStyle = k === 0 ? '#f2f7ff' : '#dbe5f4';
      ctx.beginPath();
      for (let y = railTop; y <= railBottom; y += 20) {
        const s = 0.4 + (y / H) * 1.25;
        const x = (side === 0 ? L.roadLeft(y) : L.roadRight(y)) + (side === 0 ? 8 : -8);
        const off = (k === 0 ? -8 : 5) * s;
        if (y === railTop) ctx.moveTo(x, y + off);
        else ctx.lineTo(x, y + off);
      }
      ctx.stroke();
    }
    // rail highlight
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    for (let y = railTop; y <= railBottom; y += 20) {
      const s = 0.4 + (y / H) * 1.25;
      const x = (side === 0 ? L.roadLeft(y) : L.roadRight(y)) + (side === 0 ? 8 : -8);
      if (y === railTop) ctx.moveTo(x, y - 9 * s);
      else ctx.lineTo(x, y - 9 * s);
    }
    ctx.stroke();
  }

  // bottom corner snow
  const bs = ctx.createLinearGradient(0, H * 0.86, 0, H);
  bs.addColorStop(0, 'rgba(206, 221, 241, 0)');
  bs.addColorStop(1, 'rgba(196, 212, 235, 0.55)');
  ctx.fillStyle = bs;
  ctx.fillRect(0, H * 0.86, W, H * 0.14);

  return canvas;
}

export function buildHordeTile(seed = 777): HTMLCanvasElement {
  const size = 176;
  const TS = 1.5;
  const canvas = document.createElement('canvas');
  canvas.width = size * TS;
  canvas.height = size * TS;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(TS, TS);
  const rand = rng(seed);
  const cols = 12;
  const rows = 12;
  const cw = size / cols;
  const ch = size / rows;
  const reds = ['#d81926', '#ec2531', '#bd101c', '#e21d29'];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + cw / 2 + (r % 2 ? cw * 0.5 : 0) + (rand() - 0.5) * 3.4;
      const y = r * ch + ch / 2 + (rand() - 0.5) * 3.4;
      // shadow
      ctx.fillStyle = 'rgba(46, 2, 8, 0.6)';
      ctx.beginPath();
      ctx.ellipse(x + 0.8, y + 3.2, 6.3, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // body
      const g = ctx.createRadialGradient(x - 1.8, y - 2.2, 0.8, x, y, 6.4);
      g.addColorStop(0, '#ff8270');
      g.addColorStop(0.45, reds[(r + c) % reds.length]);
      g.addColorStop(1, '#a30b16');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, 6.2, 5.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // shoulder shade
      ctx.fillStyle = 'rgba(70, 3, 10, 0.4)';
      ctx.beginPath();
      ctx.ellipse(x + 1.9, y + 2.6, 3.3, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // helmet highlight
      ctx.fillStyle = 'rgba(255, 200, 180, 0.75)';
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 2.1, 2.1, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return canvas;
}

export function buildHordeFull(L: Layout, tiles: HTMLCanvasElement[]): HTMLCanvasElement {
  const W = L.W;
  const H = L.H;
  const hgt = H * 0.62;
  const TS = 1.25;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(W * TS);
  canvas.height = Math.ceil(hgt * TS);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(TS, TS);
  const tile = 174;
  const rand = rng(4242);
  for (let y = -tile; y < hgt + tile; y += tile) {
    for (let x = -tile; x < W + tile; x += tile) {
      const img = tiles[(rand() * tiles.length) | 0];
      const flip = rand() > 0.5;
      const ox = x + (rand() - 0.5) * 10;
      const oy = y + (rand() - 0.5) * 10;
      if (flip) {
        ctx.save();
        ctx.translate(ox + tile, oy);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, tile + 2, tile + 2);
        ctx.restore();
      } else {
        ctx.drawImage(img, ox, oy, tile + 2, tile + 2);
      }
    }
  }
  return canvas;
}

export function buildVignette(L: Layout): HTMLCanvasElement {
  const scale = 0.36;
  const w = Math.max(90, Math.ceil(L.W * scale));
  const h = Math.max(160, Math.ceil(L.H * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const vg = ctx.createRadialGradient(w / 2, h * 0.46, h * 0.26, w / 2, h * 0.52, h * 0.74);
  vg.addColorStop(0, 'rgba(4, 10, 24, 0)');
  vg.addColorStop(0.62, 'rgba(4, 10, 24, 0.08)');
  vg.addColorStop(1, 'rgba(4, 10, 24, 0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  return canvas;
}

export function buildGlow(inner: string, outer: string): HTMLCanvasElement {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}
