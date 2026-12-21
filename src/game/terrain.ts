import { FONT_UI, Layout, lerp } from './layout';
import type { GameSprites } from './sprites';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function buildTerrain(L: Layout, sprites: GameSprites, dpr: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(L.W * dpr);
  canvas.height = Math.round(L.H * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(canvas.width / L.W, canvas.height / L.H);
  const W = L.W;
  const H = L.H;
  const k = L.k;
  const rnd = mulberry32(77123);

  /* ---------------- snowfield base ---------------- */
  const snow = ctx.createLinearGradient(0, 0, 0, L.deckY + H * 0.04);
  snow.addColorStop(0, '#dbe8f4');
  snow.addColorStop(0.45, '#c7d9e8');
  snow.addColorStop(1, '#adc3d6');
  ctx.fillStyle = snow;
  ctx.fillRect(0, 0, W, H);

  // broad snow dune shading
  for (let i = 0; i < 34; i++) {
    const x = rnd() * W;
    const y = rnd() * H * 0.56;
    const rx = 30 + rnd() * 120;
    const ry = 8 + rnd() * 28;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rnd() * 0.5 - 0.25, 0, Math.PI * 2);
    if (rnd() > 0.45) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.08 + rnd() * 0.14})`;
    } else {
      ctx.fillStyle = `rgba(82, 118, 152, ${0.05 + rnd() * 0.09})`;
    }
    ctx.fill();
  }
  // wind-carved snow streaks
  for (let i = 0; i < 42; i++) {
    const x = rnd() * W;
    const y = rnd() * H * 0.55;
    const len = 30 + rnd() * 110;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y - 5 - rnd() * 8, x + len, y + rnd() * 6 - 3);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.14 + rnd() * 0.18})`;
    ctx.lineWidth = 1.5 + rnd() * 3;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  /* ---------------- pines & drifts outside corridor ---------------- */
  const drawDrift = (x: number, y: number, rx: number, ry: number, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.16, y + ry * 0.55, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(72, 105, 138, 0.22)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#eff7fe';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.2, y - ry * 0.3, rx * 0.62, ry * 0.48, -0.08, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fill();
    ctx.restore();
  };

  // tree placements [side, xFrac, yFrac, scale]
  const pines: Array<[number, number, number, number]> = [
    [-1, 0.018, 0.085, 0.56],
    [-1, 0.062, 0.175, 0.72],
    [-1, 0.02, 0.285, 0.9],
    [-1, 0.042, 0.365, 0.62],
    [1, 0.98, 0.07, 0.58],
    [1, 0.938, 0.16, 0.76],
    [1, 0.975, 0.275, 0.92],
    [1, 0.948, 0.35, 0.64],
  ];
  for (const [side, fx, fy, sc] of pines) {
    const x = fx * W;
    const y = fy * H;
    drawDrift(x + (side === -1 ? 10 : -10) * k, y + 4 * k, 58 * sc * k, 13 * sc * k, 0.9);
    const s = k * sc;
    ctx.drawImage(sprites.pine.canvas, x - sprites.pine.ax * s, y - sprites.pine.ay * s, sprites.pine.w * s, sprites.pine.h * s);
  }

  // snow rocks / drifts low on the banks
  const drifts: Array<[number, number, number, number]> = [
    [0.025, 0.225, 50, 15],
    [0.975, 0.215, 48, 14],
    [0.012, 0.325, 46, 14],
    [0.988, 0.31, 50, 15],
  ];
  for (const [fx, fy, rx, ry] of drifts) {
    drawDrift(fx * W, fy * H, rx * k, ry * k, 0.85);
  }

  /* ---------------- corridor road ---------------- */
  const road = new Path2D();
  road.moveTo(L.corridorLeft(0), -16);
  road.lineTo(L.corridorRight(0), -16);
  for (let y = 0; y <= L.deckY; y += H * 0.025) road.lineTo(L.corridorRight(y), y);
  road.quadraticCurveTo(W, L.deckY - H * 0.012, W + 30, L.deckY + H * 0.024);
  road.lineTo(W + 30, H + 30);
  road.lineTo(-30, H + 30);
  road.lineTo(-30, L.deckY + H * 0.024);
  road.quadraticCurveTo(0, L.deckY - H * 0.012, L.corridorLeft(L.deckY), L.deckY);
  for (let y = L.deckY; y >= 0; y -= H * 0.025) road.lineTo(L.corridorLeft(y), y);
  road.closePath();

  ctx.save();
  ctx.shadowColor = 'rgba(34, 58, 86, 0.35)';
  ctx.shadowBlur = 34 * k;
  ctx.shadowOffsetY = 10 * k;
  const roadGrad = ctx.createLinearGradient(0, 0, 0, H);
  roadGrad.addColorStop(0, '#7d8495');
  roadGrad.addColorStop(0.14, '#8f95a5');
  roadGrad.addColorStop(0.33, '#a3a8b6');
  roadGrad.addColorStop(0.51, '#b1b5c1');
  roadGrad.addColorStop(0.585, '#babdc8');
  roadGrad.addColorStop(0.66, '#a8acb8');
  roadGrad.addColorStop(0.82, '#9498a5');
  roadGrad.addColorStop(1, '#7f8492');
  ctx.fillStyle = roadGrad;
  ctx.fill(road);
  ctx.restore();

  // interior lighting, seams and asphalt grain
  ctx.save();
  ctx.clip(road);

  // depth shade at far end
  const farShade = ctx.createLinearGradient(0, 0, 0, H * 0.34);
  farShade.addColorStop(0, 'rgba(20, 28, 46, 0.34)');
  farShade.addColorStop(0.55, 'rgba(20, 28, 46, 0.12)');
  farShade.addColorStop(1, 'rgba(20, 28, 46, 0)');
  ctx.fillStyle = farShade;
  ctx.fillRect(0, 0, W, H * 0.34);

  // soft central light on the staging deck
  const deckLight = ctx.createRadialGradient(W * 0.5, H * 0.74, 10, W * 0.5, H * 0.74, W * 0.62);
  deckLight.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  deckLight.addColorStop(0.55, 'rgba(255, 255, 255, 0.06)');
  deckLight.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = deckLight;
  ctx.fillRect(0, L.deckY - H * 0.05, W, H - L.deckY + H * 0.05);

  // wall shadows cast inwards along both edges
  for (const side of [-1, 1]) {
    const g = ctx.createLinearGradient(side === -1 ? 0 : W, 0, side === -1 ? W * 0.2 : W * 0.8, 0);
    g.addColorStop(0, 'rgba(12, 20, 36, 0.32)');
    g.addColorStop(1, 'rgba(12, 20, 36, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, L.deckY + H * 0.02);
  }

  // expansion joints along the corridor
  const jointsT = [0.06, 0.14, 0.24, 0.36, 0.49, 0.63, 0.78, 0.93];
  for (const t of jointsT) {
    const y = t * L.deckY;
    const xl = L.corridorLeft(y) - 10;
    const xr = L.corridorRight(y) + 10;
    ctx.beginPath();
    ctx.moveTo(xl, y);
    ctx.lineTo(xr, y);
    ctx.strokeStyle = 'rgba(34, 42, 58, 0.16)';
    ctx.lineWidth = 2.4 * k;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(xl, y + 3 * k);
    ctx.lineTo(xr, y + 3 * k);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 2 * k;
    ctx.stroke();
  }
  for (const fy of [0.085, 0.22, 0.37]) {
    const y = L.deckY + fy * H;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.strokeStyle = 'rgba(28, 36, 52, 0.14)';
    ctx.lineWidth = 2.6 * k;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, y + 3 * k);
    ctx.lineTo(W, y + 3 * k);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2.2 * k;
    ctx.stroke();
  }

  // faint tyre runs across the staging deck
  const tyreRuns = [0.3, 0.7, 0.13, 0.87];
  for (const fx of tyreRuns) {
    ctx.beginPath();
    ctx.moveTo(fx * W, L.deckY);
    ctx.bezierCurveTo(fx * W - 18, L.deckY + H * 0.12, fx * W + 12, L.deckY + H * 0.24, fx * W - 4, H + 20);
    ctx.strokeStyle = 'rgba(40, 48, 64, 0.075)';
    ctx.lineWidth = 38 * k;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // asphalt grain
  for (let i = 0; i < 620; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const light = rnd() > 0.5;
    ctx.fillStyle = light ? `rgba(255, 255, 255, ${0.03 + rnd() * 0.05})` : `rgba(10, 16, 28, ${0.03 + rnd() * 0.06})`;
    const s = 1 + rnd() * 2.4;
    ctx.fillRect(x, y, s * 1.6, s);
  }
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const len = 14 + rnd() * 46;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + rnd() * 6 - 3);
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255, 255, 255, 0.055)' : 'rgba(12, 18, 30, 0.07)';
    ctx.lineWidth = 1.5 + rnd() * 2;
    ctx.stroke();
  }

  // deck lane separators
  ctx.setLineDash([22 * k, 24 * k]);
  for (const fx of [0.355, 0.645]) {
    ctx.beginPath();
    ctx.moveTo(fx * W, L.deckY + H * 0.058);
    ctx.lineTo(fx * W, H + 10);
    ctx.strokeStyle = 'rgba(28, 38, 56, 0.22)';
    ctx.lineWidth = 4 * k;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(fx * W + 3 * k, L.deckY + H * 0.058);
    ctx.lineTo(fx * W + 3 * k, H + 10);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2 * k;
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // darken toward the bottom so the lane controls sit cleanly
  const bottomShade = ctx.createLinearGradient(0, H * 0.82, 0, H);
  bottomShade.addColorStop(0, 'rgba(8, 13, 22, 0)');
  bottomShade.addColorStop(1, 'rgba(8, 13, 22, 0.42)');
  ctx.fillStyle = bottomShade;
  ctx.fillRect(0, H * 0.8, W, H * 0.2);

  ctx.restore();

  /* ---------------- corridor walls / rails ---------------- */
  const wallEnd = L.deckY - H * 0.058;
  const wallSteps = 12;
  for (const side of [-1, 1] as Array<-1 | 1>) {
    const inner: Array<[number, number]> = [];
    const outer: Array<[number, number]> = [];
    for (let i = 0; i <= wallSteps; i++) {
      const t = i / wallSteps;
      const y = t * wallEnd;
      const edge = side === -1 ? L.corridorLeft(y) : L.corridorRight(y);
      const th = lerp(7, 24, t * t * 0.8 + t * 0.2) * k;
      inner.push([edge, y]);
      outer.push([edge - side * th, y]);
    }
    // outer face (shaded side)
    ctx.beginPath();
    outer.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
    ctx.closePath();
    const wallGrad = ctx.createLinearGradient(0, 0, 0, wallEnd);
    wallGrad.addColorStop(0, '#8090a6');
    wallGrad.addColorStop(0.5, '#aebbcb');
    wallGrad.addColorStop(1, '#c8d3df');
    ctx.fillStyle = wallGrad;
    ctx.fill();

    // bright top rail (outer 55% of the wall thickness)
    ctx.beginPath();
    for (let i = 0; i < inner.length; i++) {
      const [ix, iy] = inner[i];
      const [ox, oy] = outer[i];
      const mx = lerp(ix, ox, 0.34);
      const my = lerp(iy, oy, 0.34);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    for (let i = outer.length - 1; i >= 0; i--) ctx.lineTo(outer[i][0], outer[i][1]);
    ctx.closePath();
    const railGrad = ctx.createLinearGradient(0, 0, 0, wallEnd);
    railGrad.addColorStop(0, '#e7eff7');
    railGrad.addColorStop(0.55, '#f7fbff');
    railGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = railGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 68, 92, 0.45)';
    ctx.lineWidth = 2.3 * k;
    ctx.stroke();

    // inner bevel line
    ctx.beginPath();
    inner.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.strokeStyle = 'rgba(16, 28, 48, 0.5)';
    ctx.lineWidth = 4 * k;
    ctx.stroke();

    // section joints + snow-capped posts
    for (const idx of [2, 4, 6, 8, 10, 12]) {
      if (idx > wallSteps) continue;
      const [ix, iy] = inner[idx];
      const [ox, oy] = outer[idx];
      ctx.beginPath();
      ctx.moveTo(ix, iy);
      ctx.lineTo(ox, oy);
      ctx.strokeStyle = 'rgba(46, 62, 86, 0.5)';
      ctx.lineWidth = 3 * k;
      ctx.stroke();
      const px = lerp(ix, ox, 0.62);
      const py = iy;
      ctx.beginPath();
      ctx.ellipse(px, py, 6.5 * k, 5.5 * k, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fcff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(46, 62, 86, 0.5)';
      ctx.lineWidth = 2 * k;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(px - 1.5 * k, py - 1.5 * k, 3 * k, 2 * k, -0.3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.fill();
    }
  }

  /* ---------------- snow drifts spilling over the walls ---------------- */
  const bankSpots: Array<[number, number, number, number]> = [
    // xFrac, yFrac, rx, ry
    [0.112, 0.135, 32, 12],
    [0.055, 0.245, 34, 13],
    [0.015, 0.345, 30, 12],
    [0.888, 0.14, 32, 12],
    [0.942, 0.26, 36, 13],
    [0.985, 0.36, 30, 12],
  ];
  for (const [fx, fy, rx, ry] of bankSpots) {
    drawDrift(fx * W, fy * H, rx * k, ry * k, 0.92);
  }

  // snow drifts at the corridor mouth
  drawDrift(W * 0.03, L.platformTop + L.platformH * 0.38, 56 * k, 22 * k, 1);
  drawDrift(W * 0.97, L.platformTop + L.platformH * 0.38, 56 * k, 22 * k, 1);

  return canvas;
}

/**
 * Pre-renders the deep red horde that fills the lane behind the live enemies.
 * Drawing a baked mass keeps the keyframe density (hundreds of soldiers deep)
 * without paying for thousands of per-frame sprite draws.
 */
export function buildHordeTexture(L: Layout, sprites: GameSprites, pxScale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(L.W * pxScale);
  canvas.height = Math.round(L.H * pxScale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(pxScale, pxScale);
  const rnd = mulberry32(424242);
  const unit = sprites.redUnit;
  const elite = sprites.redElite;
  const H = L.H;
  const yStart = -H * 0.22;
  const yEnd = L.deckY - H * 0.005;

  let y = yStart;
  let row = 0;
  while (y < yEnd) {
    const t = Math.max(0, Math.min(1, y / L.deckY));
    const s = L.unitScale(y);
    const left = L.laneLeft(y) - 16;
    const right = L.laneRight(y) + 16;
    const colStep = 28.5 * s * 0.83;
    const cols = Math.ceil((right - left) / colStep) + 2;
    const offset = (row % 2) * colStep * 0.5;
    for (let c = 0; c < cols; c++) {
      const x = left + offset + c * colStep + (rnd() - 0.5) * colStep * 0.5;
      if (x < left - 4 || x > right + 4) continue;
      const edgeDist = Math.min(x - left, right - x) / (colStep * 1.5);
      if (rnd() < 0.055 + (edgeDist < 0.5 ? 0.28 : 0)) continue;
      const isElite = rnd() < 0.055;
      const sp = isElite ? elite : unit;
      const sc = s * (0.93 + rnd() * 0.1) * (isElite ? 1.03 : 1);
      const yy = y + (rnd() - 0.5) * 34 * s * 0.42 + (isElite ? -3 * s : 0);
      ctx.save();
      ctx.translate(x, yy);
      ctx.rotate((rnd() - 0.5) * 0.24 + (x - L.W * 0.5) * 0.00022);
      ctx.scale(sc, sc);
      ctx.drawImage(sp.canvas, -sp.ax, -sp.ay, sp.w, sp.h);
      ctx.restore();
    }
    y += 35.5 * s * 0.6;
    row++;
  }

  // far end sits in cold shade; front stays vivid
  ctx.globalCompositeOperation = 'source-atop';
  const shade = ctx.createLinearGradient(0, 0, 0, L.deckY * 0.9);
  shade.addColorStop(0, 'rgba(18, 8, 24, 0.44)');
  shade.addColorStop(0.45, 'rgba(18, 8, 24, 0.12)');
  shade.addColorStop(1, 'rgba(18, 8, 24, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, L.W, L.H);
  ctx.globalCompositeOperation = 'source-over';

  return canvas;
}
