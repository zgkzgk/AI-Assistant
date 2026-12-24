import type { Layout } from './layout';
import { makeCanvas, rr, ellipse } from './sprites';

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function linear(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: [number, string][],
) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [p, c] of stops) gr.addColorStop(p, c);
  return gr;
}

function radial(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  r0: number,
  x1: number,
  y1: number,
  r1: number,
  stops: [number, string][],
) {
  const gr = g.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (const [p, c] of stops) gr.addColorStop(p, c);
  return gr;
}

/* ---------------------------------- pines ---------------------------------- */

function drawPine(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  rng: () => number,
  dark = 1,
) {
  const w = h * 0.52;
  // cast shadow toward bottom-right
  ellipse(g, x + h * 0.26, y + h * 0.02, w * 0.72, h * 0.1, 'rgba(18,36,74,0.34)', 0.12);
  // trunk
  g.fillStyle = linear(g, x - 4, y, x + 4, y, [
    [0, '#6b4a34'],
    [0.5, '#4a3020'],
    [1, '#2a1a10'],
  ]);
  rr(g, x - h * 0.035, y - h * 0.2, h * 0.07, h * 0.21, 2);
  g.fill();
  // tiers (bottom to top)
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const ty = y - h * (0.16 + t * 0.62);
    const tw = w * (1 - t * 0.62);
    const th = h * 0.34 * (1 - t * 0.25);
    // tier body
    g.beginPath();
    g.moveTo(x, ty - th);
    g.quadraticCurveTo(x + tw * 0.42, ty - th * 0.35, x + tw * 0.56, ty);
    g.quadraticCurveTo(x + tw * 0.24, ty - th * 0.08, x, ty + th * 0.04);
    g.quadraticCurveTo(x - tw * 0.24, ty - th * 0.08, x - tw * 0.56, ty);
    g.quadraticCurveTo(x - tw * 0.42, ty - th * 0.35, x, ty - th);
    g.closePath();
    g.fillStyle = linear(g, x - tw * 0.5, ty - th * 0.5, x + tw * 0.5, ty, [
      [0, `rgb(${Math.round(46 * dark)},${Math.round(116 * dark)},${Math.round(104 * dark)})`],
      [0.45, `rgb(${Math.round(24 * dark)},${Math.round(78 * dark)},${Math.round(76 * dark)})`],
      [1, `rgb(${Math.round(10 * dark)},${Math.round(42 * dark)},${Math.round(48 * dark)})`],
    ]);
    g.fill();
    // snow cap on tier (top-left heavier)
    g.beginPath();
    g.moveTo(x, ty - th - 2);
    g.quadraticCurveTo(x + tw * 0.34, ty - th * 0.38, x + tw * 0.5, ty - th * 0.06);
    g.quadraticCurveTo(x + tw * 0.2, ty - th * 0.24, x + tw * 0.04, ty - th * 0.02);
    g.quadraticCurveTo(x - tw * 0.18, ty - th * 0.3, x - tw * 0.46, ty - th * 0.02);
    g.quadraticCurveTo(x - tw * 0.3, ty - th * 0.45, x, ty - th - 2);
    g.closePath();
    g.fillStyle = linear(g, x - tw * 0.4, ty - th, x + tw * 0.4, ty, [
      [0, '#ffffff'],
      [0.55, '#e6f1fb'],
      [1, '#bcd3ea'],
    ]);
    g.fill();
    // shade dots
    for (let k = 0; k < 2; k++) {
      const dx = (rng() - 0.5) * tw * 0.4;
      ellipse(g, x + dx, ty - th * 0.16, tw * 0.06, th * 0.03, 'rgba(110,150,200,0.4)');
    }
  }
  // top highlight
  ellipse(g, x - h * 0.05, y - h * 0.9, h * 0.06, h * 0.09, 'rgba(255,255,255,0.8)', -0.4);
}

function drawRock(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rng: () => number,
) {
  ellipse(g, x + r * 0.4, y + r * 0.18, r * 1.15, r * 0.36, 'rgba(16,32,66,0.35)');
  g.beginPath();
  g.moveTo(x - r, y);
  g.quadraticCurveTo(x - r * 0.85, y - r * 0.9, x - r * 0.15, y - r * 1.05);
  g.quadraticCurveTo(x + r * 0.7, y - r * 1.0, x + r, y - r * 0.1);
  g.quadraticCurveTo(x + r * 0.65, y + r * 0.22, x - r * 0.5, y + r * 0.2);
  g.closePath();
  g.fillStyle = linear(g, x - r, y - r, x + r, y + r * 0.3, [
    [0, '#aebfd4'],
    [0.45, '#6c7f99'],
    [1, '#33445e'],
  ]);
  g.fill();
  g.strokeStyle = 'rgba(20,32,56,0.6)';
  g.lineWidth = 1.4;
  g.stroke();
  // snow cap
  g.beginPath();
  g.moveTo(x - r * 0.82, y - r * 0.42);
  g.quadraticCurveTo(x - r * 0.6, y - r * 0.95, x - r * 0.1, y - r * 1.05);
  g.quadraticCurveTo(x + r * 0.42, y - r * 1.02, x + r * 0.76, y - r * 0.52);
  g.quadraticCurveTo(x + r * 0.3, y - r * 0.66, x - r * 0.2, y - r * 0.56);
  g.quadraticCurveTo(x - r * 0.55, y - r * 0.5, x - r * 0.82, y - r * 0.42);
  g.closePath();
  g.fillStyle = linear(g, x - r, y - r, x + r, y - r * 0.4, [
    [0, '#ffffff'],
    [1, '#c6dcf2'],
  ]);
  g.fill();
  void rng;
}

function drawSnowMound(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
) {
  // soft blue shadow below-right
  ellipse(g, x + rx * 0.16, y + ry * 0.42, rx * 1.02, ry * 0.58, 'rgba(70,112,170,0.25)');
  ellipse(
    g,
    x,
    y,
    rx,
    ry,
    radial(g, x - rx * 0.34, y - ry * 0.5, ry * 0.1, x, y, rx * 1.2, [
      [0, '#ffffff'],
      [0.42, '#f0f7ff'],
      [0.78, '#cfe2f5'],
      [1, '#a9c6e4'],
    ]),
  );
  ellipse(g, x - rx * 0.32, y - ry * 0.42, rx * 0.42, ry * 0.26, 'rgba(255,255,255,0.85)', -0.2);
}

/* --------------------------------- railings -------------------------------- */

function drawRailing(
  g: CanvasRenderingContext2D,
  L: Layout,
  side: -1 | 1,
  y0: number,
  y1: number,
) {
  const W = L.W;
  const H = L.H;
  const railX = (y: number) =>
    L.roadCx(y) + side * (L.roadHalfW(y) + W * 0.014);
  const postH = (y: number) => 20 + 30 * (y / H);
  const sc = (y: number) => 0.55 + 0.62 * (y / H);
  const rng = mulberry(77 + side * 13);
  // beam shadow on snow
  g.beginPath();
  for (let y = y0; y <= y1; y += 18) {
    const ph = postH(y);
    const x = railX(y) + 8 * sc(y) * (side > 0 ? 0.4 : 1);
    if (y === y0) g.moveTo(x, y - ph * 0.2 + 5 * sc(y));
    else g.lineTo(x, y - ph * 0.2 + 5 * sc(y));
  }
  g.strokeStyle = 'rgba(16,34,72,0.3)';
  g.lineWidth = 8;
  g.stroke();
  // posts
  const step = H * 0.034;
  for (let y = y0; y <= y1; y += step) {
    const ph = postH(y);
    const s = sc(y);
    const x = railX(y);
    // cast shadow
    ellipse(g, x + 9 * s, y + 3 * s, 8 * s, 3 * s, 'rgba(16,34,72,0.34)');
    // post body
    rr(g, x - 3.6 * s, y - ph, 7.2 * s, ph + 2, 2.6 * s);
    g.fillStyle = linear(g, x - 4 * s, y, x + 4 * s, y, [
      [0, '#ffffff'],
      [0.35, '#dbe8f6'],
      [0.72, '#8ea4c0'],
      [1, '#4c6182'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(24,38,64,0.55)';
    g.lineWidth = 1.2;
    g.stroke();
    // reflector light every 3rd post
    const idx = Math.round((y - y0) / step);
    if (idx % 3 === 1) {
      ellipse(g, x, y - ph * 0.62, 2.8 * s, 2.8 * s, radial(g, x, y - ph * 0.62, 0.2, x, y - ph * 0.62, 6 * s, [
        [0, 'rgba(255,244,200,1)'],
        [0.4, 'rgba(255,196,80,0.9)'],
        [1, 'rgba(255,170,40,0)'],
      ]));
    }
  }
  // beam: draw in segments with perspective width
  const segs = Math.max(6, Math.floor((y1 - y0) / 44));
  for (let i = 0; i < segs; i++) {
    const ya = y0 + ((y1 - y0) * i) / segs;
    const yb = y0 + ((y1 - y0) * (i + 1)) / segs;
    const ym = (ya + yb) / 2;
    const s = sc(ym);
    const phA = postH(ya);
    const phB = postH(yb);
    const byA = ya - phA * 0.76;
    const byB = yb - phB * 0.76;
    const xa = railX(ya);
    const xb = railX(yb);
    // dark underside
    g.beginPath();
    g.moveTo(xa, byA + 2.5 * s);
    g.lineTo(xb, byB + 2.5 * s);
    g.strokeStyle = 'rgba(18,30,54,0.85)';
    g.lineWidth = 9 * s;
    g.lineCap = 'round';
    g.stroke();
    // main beam
    g.beginPath();
    g.moveTo(xa, byA);
    g.lineTo(xb, byB);
    g.strokeStyle = linear(g, xa, byA - 5 * s, xa, byA + 5 * s, [
      [0, '#ffffff'],
      [0.42, '#eaf2fb'],
      [0.8, '#aebfd6'],
      [1, '#6e84a4'],
    ]);
    g.lineWidth = 6.4 * s;
    g.stroke();
    // top highlight
    g.beginPath();
    g.moveTo(xa, byA - 2.4 * s);
    g.lineTo(xb, byB - 2.4 * s);
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 1.5 * s;
    g.stroke();
  }
  void rng;
}

/* ---------------------------------- terrain -------------------------------- */

export function buildTerrain(L: Layout): HTMLCanvasElement {
  const W = L.W;
  const H = L.H;
  const ss = 1.5;
  const c = makeCanvas(W * ss, H * ss);
  const g = c.getContext('2d')!;
  g.scale(ss, ss);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const rng = mulberry(20261225);

  /* ---- 1. snow ground ---- */
  g.fillStyle = linear(g, 0, 0, 0, H, [
    [0, '#d3e4f6'],
    [0.28, '#dcebf9'],
    [0.5, '#e9f3fc'],
    [0.62, '#d7e7f7'],
    [1, '#c2d9ee'],
  ]);
  g.fillRect(0, 0, W, H);
  // large soft light from top-left + blue shade on right
  g.fillStyle = radial(g, W * 0.18, H * 0.16, 20, W * 0.18, H * 0.22, W * 0.9, [
    [0, 'rgba(255,255,255,0.75)'],
    [0.45, 'rgba(240,250,255,0.28)'],
    [1, 'rgba(240,250,255,0)'],
  ]);
  g.fillRect(0, 0, W, H);
  g.fillStyle = linear(g, W * 0.5, 0, W, 0, [
    [0, 'rgba(90,130,190,0)'],
    [1, 'rgba(70,108,170,0.32)'],
  ]);
  g.fillRect(0, 0, W, H);
  // snow speckles / sparkle
  for (let i = 0; i < 320; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 0.7 + rng() * 1.8;
    g.fillStyle =
      rng() > 0.45
        ? `rgba(255,255,255,${0.35 + rng() * 0.45})`
        : `rgba(120,160,215,${0.14 + rng() * 0.2})`;
    ellipse(g, x, y, r * 1.6, r * 0.7, g.fillStyle as string, rng() * 0.6 - 0.3);
  }
  // snow drifts on left & right sides
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const y = rng() * H;
    const x = side < 0 ? rng() * W * 0.16 : W - rng() * W * 0.16;
    drawSnowMound(g, x, y, 34 + rng() * 60, 10 + rng() * 14);
  }

  /* ---- 2. pines (far to near) ---- */
  const pineList: { x: number; y: number; h: number; d?: number }[] = [];
  // top corners (frame the far end)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = side < 0 ? 26 + i * 26 + rng() * 10 : W - 26 - i * 26 - rng() * 10;
      const y = 26 + i * 30 + rng() * 16;
      pineList.push({ x, y, h: 52 + i * 12 + rng() * 14, d: 0.86 });
    }
    // flank pines beside platform band
    for (let i = 0; i < 2; i++) {
      const x = side < 0 ? 150 + i * 46 : W - 150 - i * 46;
      const y = L.platformTop - 26 + i * 16;
      pineList.push({ x, y, h: 64 + i * 20, d: 0.94 });
    }
    // bottom corner pines (foreground, larger)
    for (let i = 0; i < 3; i++) {
      const x = side < 0 ? 34 + i * 44 : W - 34 - i * 44;
      const y = H - 68 - i * 10 + (i % 2) * 8;
      pineList.push({ x, y, h: 118 - i * 18 + rng() * 14, d: 0.9 });
    }
  }
  // mid-side tiny pines near the top shoulder gaps
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    const y = 120 + i * 58 + rng() * 20;
    const x = side < 0 ? 12 + rng() * 14 : W - 12 - rng() * 14;
    pineList.push({ x, y, h: 30 + (y / H) * 46, d: 0.82 });
  }
  pineList.sort((a, b) => a.y - b.y);
  for (const p of pineList) drawPine(g, p.x, p.y, p.h, rng, p.d ?? 1);
  // rocks near snow edges
  drawRock(g, 96, H * 0.465, 22, rng);
  drawRock(g, W - 104, H * 0.47, 20, rng);
  drawRock(g, 42, H * 0.25, 14, rng);
  drawRock(g, W - 46, H * 0.245, 13, rng);

  /* ---- 3. road ---- */
  const step = 18;
  const edgeL: [number, number][] = [];
  const edgeR: [number, number][] = [];
  for (let y = -step; y <= H + step; y += step) {
    const cx = L.roadCx(y);
    const hw = L.roadHalfW(y);
    edgeL.push([cx - hw, y]);
    edgeR.push([cx + hw, y]);
  }
  g.save();
  g.beginPath();
  edgeL.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  for (let i = edgeR.length - 1; i >= 0; i--) g.lineTo(edgeR[i][0], edgeR[i][1]);
  g.closePath();
  // cylindrical cross-section shading (light from left, dark right edge)
  g.fillStyle = linear(g, W * 0.14, 0, W * 0.86, 0, [
    [0, '#33445e'],
    [0.08, '#566b89'],
    [0.34, '#6c82a2'],
    [0.52, '#7d93b3'],
    [0.72, '#63799a'],
    [0.92, '#4c6080'],
    [1, '#2c3b54'],
  ]);
  g.fill();
  g.save();
  g.clip();
  // asphalt vertical depth: dark at far top, bright sheen mid, dark near deck
  g.fillStyle = linear(g, 0, 0, 0, H, [
    [0, 'rgba(8,12,26,0.6)'],
    [0.16, 'rgba(8,12,26,0.22)'],
    [0.3, 'rgba(255,255,255,0.06)'],
    [0.44, 'rgba(8,12,26,0.05)'],
    [0.55, 'rgba(8,12,26,0.28)'],
    [0.6, 'rgba(8,12,26,0)'],
    [1, 'rgba(8,12,26,0.12)'],
  ]);
  g.fillRect(0, 0, W, H);
  // broad specular sheen band
  g.fillStyle = linear(g, W * 0.25, 0, W * 0.62, 0, [
    [0, 'rgba(255,255,255,0)'],
    [0.5, 'rgba(210,232,255,0.085)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  g.beginPath();
  g.moveTo(W * 0.2, 0);
  g.lineTo(W * 0.36, 0);
  g.lineTo(W * 0.68, H);
  g.lineTo(W * 0.42, H);
  g.closePath();
  g.fill();
  // tire tracks (two pairs, wavy)
  const trackOffsets = [-0.21, -0.14, 0.14, 0.21];
  for (const off of trackOffsets) {
    g.beginPath();
    for (let y = 0; y <= H; y += 16) {
      const x = L.roadCx(y) + off * L.roadHalfW(y) * 2;
      if (y === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokeStyle = 'rgba(10,16,32,0.16)';
    g.lineWidth = 13;
    g.stroke();
    g.strokeStyle = 'rgba(180,208,240,0.05)';
    g.lineWidth = 4;
    g.stroke();
  }
  // snow dust along road edges
  for (const side of [-1, 1]) {
    for (let y = 20; y < H * 0.56; y += 34) {
      const cx = L.roadCx(y);
      const hw = L.roadHalfW(y);
      const x = cx + side * (hw - 10 - rng() * 16);
      ellipse(
        g,
        x,
        y + rng() * 16,
        20 + rng() * 26,
        7 + rng() * 8,
        `rgba(228,242,255,${0.2 + rng() * 0.22})`,
        (rng() - 0.5) * 0.4,
      );
    }
  }
  // worn center line (dashed, subtle)
  g.setLineDash([34, 30]);
  g.beginPath();
  for (let y = 0; y <= H; y += 18) {
    const x = L.roadCx(y) + 2;
    if (y === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.strokeStyle = 'rgba(230,240,252,0.16)';
  g.lineWidth = 7;
  g.stroke();
  g.setLineDash([]);
  // edge lines
  for (const side of [-1, 1] as const) {
    g.beginPath();
    for (let y = 0; y <= H; y += 16) {
      const x =
        L.roadCx(y) + side * (L.roadHalfW(y) - 14 - (y / H) * 6);
      if (y === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokeStyle = 'rgba(16,26,46,0.5)';
    g.lineWidth = 7;
    g.stroke();
    g.strokeStyle = 'rgba(232,242,255,0.72)';
    g.lineWidth = 4;
    g.stroke();
    // inner glow line
    g.strokeStyle = 'rgba(160,205,255,0.28)';
    g.lineWidth = 1.2;
    g.stroke();
  }
  g.restore();
  g.restore();
  // road edge dark curb stroke
  for (const side of [-1, 1]) {
    g.beginPath();
    edgeL.forEach(([x, y], i) => {
      const ex = side < 0 ? x : edgeR[i][0];
      if (i === 0) g.moveTo(ex, y);
      else g.lineTo(ex, y);
    });
    g.strokeStyle = 'rgba(12,20,38,0.55)';
    g.lineWidth = 3.4;
    g.stroke();
  }

  /* ---- 4. railings along the road ---- */
  drawRailing(g, L, -1, H * 0.075, H * 0.965);
  drawRailing(g, L, 1, H * 0.075, H * 0.965);

  /* ---- 5. snowbanks hugging the road edges ---- */
  for (const side of [-1, 1]) {
    for (let y = H * 0.08; y < H * 0.56; y += 30) {
      const hw = L.roadHalfW(y);
      const x = L.roadCx(y) + side * (hw + 6 + rng() * 10);
      const rx = 20 + (y / H) * 30 + rng() * 12;
      drawSnowMound(g, x, y + rng() * 10, rx, 8 + rng() * 6);
    }
  }

  /* ---- 6. bridge deck ---- */
  const deckY = L.deckY;
  g.fillStyle = linear(g, 0, deckY, 0, H, [
    [0, '#64758f'],
    [0.1, '#7b8da8'],
    [0.3, '#687a96'],
    [0.62, '#52627d'],
    [1, '#3c4a63'],
  ]);
  g.fillRect(0, deckY, W, H - deckY);
  // deck sheen band
  g.fillStyle = linear(g, W * 0.2, 0, W * 0.8, 0, [
    [0, 'rgba(255,255,255,0)'],
    [0.45, 'rgba(214,235,255,0.15)'],
    [0.6, 'rgba(214,235,255,0.05)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  g.fillRect(0, deckY, W, H - deckY);
  // big diagonal sheen
  g.save();
  g.beginPath();
  g.rect(0, deckY, W, H - deckY);
  g.clip();
  g.fillStyle = 'rgba(230,245,255,0.06)';
  g.beginPath();
  g.moveTo(W * 0.15, deckY);
  g.lineTo(W * 0.36, deckY);
  g.lineTo(W * 0.56, H);
  g.lineTo(W * 0.26, H);
  g.closePath();
  g.fill();
  // perspective seams (converging upward)
  const seamTops = [-0.12, 0.12, 0.27, 0.42, 0.58, 0.73, 0.88, 1.12];
  for (const tb of seamTops) {
    const xb = tb * W;
    const xt = W * 0.5 + (xb - W * 0.5) * 0.62;
    g.beginPath();
    g.moveTo(xt, deckY);
    g.lineTo(xb, H);
    g.strokeStyle = 'rgba(10,18,34,0.35)';
    g.lineWidth = 3.4;
    g.stroke();
    g.beginPath();
    g.moveTo(xt + 2.4, deckY);
    g.lineTo(xb + 3, H);
    g.strokeStyle = 'rgba(200,225,255,0.12)';
    g.lineWidth = 1.6;
    g.stroke();
  }
  // horizontal seams
  for (const fy of [0.045, 0.12, 0.2, 0.29, 0.39, 0.5, 0.62, 0.75, 0.89]) {
    const y = deckY + (H - deckY) * fy;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.strokeStyle = 'rgba(10,18,34,0.3)';
    g.lineWidth = 2.6;
    g.stroke();
    g.beginPath();
    g.moveTo(0, y + 2);
    g.lineTo(W, y + 2);
    g.strokeStyle = 'rgba(200,225,255,0.1)';
    g.lineWidth = 1.4;
    g.stroke();
    // bolts
    for (let x = 34; x < W; x += 86) {
      ellipse(g, x, y - 8, 2.6, 2.6, 'rgba(12,20,36,0.5)');
      ellipse(g, x - 0.8, y - 8.8, 1.1, 1.1, 'rgba(220,238,255,0.4)');
    }
  }
  // deck front lip with hazard stripes
  const lipY = deckY - 3;
  const lipH = H * 0.014;
  g.fillStyle = 'rgba(6,10,20,0.5)';
  g.fillRect(0, lipY + lipH, W, 8);
  g.fillStyle = linear(g, 0, lipY, 0, lipY + lipH, [
    [0, '#b8c9df'],
    [0.45, '#6d7f99'],
    [1, '#2a3548'],
  ]);
  rr(g, -4, lipY, W + 8, lipH, 3);
  g.fill();
  g.save();
  rr(g, -4, lipY, W + 8, lipH, 3);
  g.clip();
  for (let x = -60; x < W + 60; x += 46) {
    g.beginPath();
    g.moveTo(x, lipY + lipH);
    g.lineTo(x + 20, lipY + lipH);
    g.lineTo(x + 32, lipY);
    g.lineTo(x + 12, lipY);
    g.closePath();
    g.fillStyle = 'rgba(255,196,64,0.7)';
    g.fill();
    g.strokeStyle = 'rgba(40,28,4,0.45)';
    g.lineWidth = 1.4;
    g.stroke();
  }
  g.restore();
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(0, lipY, W, 1.6);
  g.restore();

  // amber deck lamps along the sides
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side < 0 ? W * 0.045 : W * 0.955;
      const y = deckY + H * (0.06 + i * 0.085);
      const gl = radial(g, x, y, 1, x, y, 34, [
        [0, 'rgba(255,228,160,0.85)'],
        [0.35, 'rgba(255,190,80,0.35)'],
        [1, 'rgba(255,170,40,0)'],
      ]);
      ellipse(g, x, y, 34, 34, gl);
      ellipse(g, x, y, 4.5, 4.5, '#fff3c8');
      ellipse(g, x, y, 2.6, 2.6, '#ffffff');
    }
  }

  /* ---- 7. purple x99 bar ---- */
  const barX = L.purpleX;
  const barY = L.purpleY;
  const barW = L.purpleW;
  const barH = L.purpleH;
  const barR = barH * 0.42;
  // cast shadow below
  for (let i = 0; i < 4; i++) {
    const o = 5 + i * 4;
    rr(g, barX + 4 - i * 2, barY + o, barW + i * 4, barH, barR);
    g.fillStyle = `rgba(4,6,16,${0.22 - i * 0.045})`;
    g.fill();
  }
  // outer glow
  g.save();
  g.shadowColor = 'rgba(190,90,255,0.95)';
  g.shadowBlur = 30;
  rr(g, barX, barY, barW, barH, barR);
  g.fillStyle = linear(g, 0, barY, 0, barY + barH, [
    [0, '#f2c4ff'],
    [0.18, '#cd74ff'],
    [0.55, '#9330ea'],
    [0.86, '#5a14b0'],
    [1, '#3a0a7c'],
  ]);
  g.fill();
  g.restore();
  // 3d bevel highlight / shade
  g.save();
  rr(g, barX, barY, barW, barH, barR);
  g.clip();
  g.fillStyle = 'rgba(255,255,255,0.32)';
  rr(g, barX + 8, barY + 3, barW - 16, barH * 0.36, barR * 0.8);
  g.fill();
  g.fillStyle = 'rgba(22,2,58,0.4)';
  rr(g, barX, barY + barH * 0.76, barW, barH * 0.3, barR);
  g.fill();
  // diagonal gloss
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.beginPath();
  g.moveTo(barX + barW * 0.06, barY);
  g.lineTo(barX + barW * 0.14, barY);
  g.lineTo(barX + barW * 0.1, barY + barH);
  g.lineTo(barX + barW * 0.02, barY + barH);
  g.closePath();
  g.fill();
  g.restore();
  // border
  rr(g, barX, barY, barW, barH, barR);
  g.strokeStyle = 'rgba(255,226,255,0.6)';
  g.lineWidth = 3;
  g.stroke();
  rr(g, barX + 6, barY + 5, barW - 12, barH - 10, barR * 0.7);
  g.strokeStyle = 'rgba(60,10,120,0.5)';
  g.lineWidth = 2;
  g.stroke();
  // small blue soldiers at both ends + chevrons
  for (const sx of [barX + barW * 0.062, barX + barW - barW * 0.062]) {
    const cy = barY + barH * 0.5;
    ellipse(g, sx + 2, cy + barH * 0.24, barH * 0.26, barH * 0.1, 'rgba(10,4,40,0.45)');
    ellipse(g, sx, cy + barH * 0.04, barH * 0.23, barH * 0.25, radial(g, sx - barH * 0.08, cy - barH * 0.06, 0.5, sx, cy + barH * 0.04, barH * 0.32, [
      [0, '#d6f6ff'],
      [0.4, '#54b4ff'],
      [0.78, '#1a5ad2'],
      [1, '#0a2b7a'],
    ]));
    ellipse(g, sx - barH * 0.07, cy - barH * 0.05, barH * 0.08, barH * 0.05, 'rgba(255,255,255,0.8)', -0.4);
    rr(g, sx - barH * 0.12, cy - barH * 0.005, barH * 0.24, barH * 0.06, 3);
    g.fillStyle = '#0a1c46';
    g.fill();
  }
  for (let i = 0; i < 3; i++) {
    const ax = barX + barW * 0.14 + i * 15;
    const ay = barY + barH * 0.5;
    g.beginPath();
    g.moveTo(ax, ay - 8);
    g.lineTo(ax + 7, ay);
    g.lineTo(ax, ay + 8);
    g.closePath();
    g.fillStyle = `rgba(150,235,255,${0.75 - i * 0.16})`;
    g.fill();
    const bx = barX + barW - barW * 0.14 - i * 15;
    g.beginPath();
    g.moveTo(bx, ay - 8);
    g.lineTo(bx - 7, ay);
    g.lineTo(bx, ay + 8);
    g.closePath();
    g.fill();
  }
  // main x99 text
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const tSize = barH * 0.86;
  g.font = `900 ${tSize}px "Arial Black", "Noto Sans SC", Impact, sans-serif`;
  const ty = barY + barH * 0.54;
  g.lineJoin = 'round';
  g.shadowColor = 'rgba(20,0,50,0.7)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 4;
  g.strokeStyle = '#28075c';
  g.lineWidth = tSize * 0.2;
  g.strokeText('×99', W / 2, ty);
  g.shadowColor = 'transparent';
  g.shadowOffsetY = 0;
  g.fillStyle = linear(g, 0, barY, 0, barY + barH, [
    [0, '#ffffff'],
    [0.42, '#fff2ff'],
    [0.72, '#eab4ff'],
    [1, '#c584ff'],
  ]);
  g.fillText('×99', W / 2, ty);
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 2;
  g.strokeText('×99', W / 2, ty - 1.6);
  g.restore();
  // two tiny stars
  for (const sx of [barX + barW * 0.085, barX + barW - barW * 0.085]) {
    void sx;
  }

  /* ---- 8. platforms ---- */
  drawPlatform(g, L, -1);
  drawPlatform(g, L, 1);

  /* ---- 9. plates (numbers rendered live by engine) ---- */
  drawPlate(g, L.leftPlate, 12);
  drawPlate(g, L.rightPlate, 15);

  /* ---- 10. bottom corner snow ---- */
  for (const side of [-1, 1]) {
    g.save();
    if (side > 0) {
      g.translate(W, 0);
      g.scale(-1, 1);
    }
    const topY = H - H * 0.058;
    g.beginPath();
    g.moveTo(-10, H + 4);
    g.lineTo(-10, topY + 12);
    g.quadraticCurveTo(W * 0.05, topY - 14, W * 0.11, topY + 2);
    g.quadraticCurveTo(W * 0.16, topY + 12, W * 0.2, topY + 26);
    g.quadraticCurveTo(W * 0.24, topY + 40, W * 0.27, H + 4);
    g.closePath();
    g.fillStyle = linear(g, 0, topY, 0, H, [
      [0, '#ffffff'],
      [0.35, '#e9f3fd'],
      [0.72, '#c9dff4'],
      [1, '#9fc0e2'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(110,150,200,0.45)';
    g.lineWidth = 2.4;
    g.stroke();
    // drift highlights
    ellipse(g, W * 0.06, topY + 6, W * 0.05, 10, 'rgba(255,255,255,0.9)', -0.15);
    ellipse(g, W * 0.14, topY + 26, W * 0.06, 12, 'rgba(160,196,232,0.5)', 0.1);
    // sprinkle snow dots
    for (let i = 0; i < 14; i++) {
      ellipse(g, rng() * W * 0.24, topY + 14 + rng() * (H * 0.05), 3 + rng() * 5, 1.6 + rng() * 2, 'rgba(255,255,255,0.65)');
    }
    g.restore();
    // foreground pines on the corner
    drawPine(g, side < 0 ? 32 : W - 32, H - 26, 104, rng, 0.82);
    drawPine(g, side < 0 ? 86 : W - 86, H - 12, 74, rng, 0.88);
  }

  return c;
}

/* -------------------------------- platforms -------------------------------- */

function drawPlatform(g: CanvasRenderingContext2D, L: Layout, side: -1 | 1) {
  const W = L.W;
  const H = L.H;
  const pw = L.platformW;
  const top = L.platformTop;
  const ph = L.platformH;
  const topH = ph * 0.62;
  const faceH = ph - topH;
  const faceY = top + topH;
  g.save();
  if (side > 0) {
    g.translate(W, 0);
    g.scale(-1, 1);
  }
  // cast shadow on road (to the right / below)
  g.fillStyle = linear(g, pw - 12, 0, pw + 64, 0, [
    [0, 'rgba(3,7,18,0.55)'],
    [0.55, 'rgba(3,7,18,0.24)'],
    [1, 'rgba(3,7,18,0)'],
  ]);
  g.beginPath();
  g.moveTo(pw - 10, faceY - 6);
  g.lineTo(pw + 64, faceY + 26);
  g.lineTo(pw + 46, top + ph + 20);
  g.lineTo(pw - 6, top + ph + 4);
  g.closePath();
  g.fill();
  // shadow under front edge on deck
  g.fillStyle = linear(g, 0, top + ph, 0, top + ph + 18, [
    [0, 'rgba(3,7,18,0.5)'],
    [1, 'rgba(3,7,18,0)'],
  ]);
  rr(g, -6, top + ph - 2, pw + 8, 20, 8);
  g.fill();
  // inner side bevel (right edge thickness)
  g.beginPath();
  g.moveTo(pw, top + 8);
  g.lineTo(pw + 13, top + 20);
  g.lineTo(pw + 9, top + ph + 2);
  g.lineTo(pw, top + ph);
  g.closePath();
  g.fillStyle = linear(g, pw, 0, pw + 13, 0, [
    [0, '#4e668a'],
    [1, '#8ba6c8'],
  ]);
  g.fill();
  g.strokeStyle = 'rgba(14,26,50,0.75)';
  g.lineWidth = 2;
  g.stroke();
  // front face (thickness)
  g.beginPath();
  g.moveTo(-10, faceY);
  g.lineTo(pw, faceY);
  g.lineTo(pw, top + ph);
  g.lineTo(-10, top + ph);
  g.closePath();
  g.fillStyle = linear(g, 0, faceY, 0, top + ph, [
    [0, '#a9c0dc'],
    [0.16, '#829cbd'],
    [0.55, '#5d7598'],
    [0.88, '#42577a'],
    [1, '#2d3d5c'],
  ]);
  g.fill();
  g.strokeStyle = 'rgba(10,20,42,0.85)';
  g.lineWidth = 2.4;
  g.stroke();
  // panel seams on face
  for (const fx of [0.34, 0.68]) {
    const x = pw * fx;
    g.beginPath();
    g.moveTo(x, faceY + 2);
    g.lineTo(x, top + ph - 2);
    g.strokeStyle = 'rgba(12,24,48,0.5)';
    g.lineWidth = 2.4;
    g.stroke();
    g.beginPath();
    g.moveTo(x + 2, faceY + 2);
    g.lineTo(x + 2, top + ph - 2);
    g.strokeStyle = 'rgba(200,228,255,0.16)';
    g.lineWidth = 1.4;
    g.stroke();
  }
  // face top rim highlight
  g.beginPath();
  g.moveTo(-6, faceY + 2.5);
  g.lineTo(pw - 2, faceY + 2.5);
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 2.4;
  g.stroke();
  // cyan indicator lights on the face
  for (const fx of [0.09, 0.91]) {
    const lx = pw * fx;
    const ly = faceY + faceH * 0.52;
    ellipse(g, lx, ly, 11, 11, radial(g, lx, ly, 0.5, lx, ly, 12, [
      [0, 'rgba(190,250,255,1)'],
      [0.4, 'rgba(70,200,255,0.85)'],
      [1, 'rgba(40,150,255,0)'],
    ]));
    rr(g, lx - 5, ly - 3, 10, 6, 3);
    g.fillStyle = '#d8fbff';
    g.fill();
  }
  // snow drips over the face edge
  const dripRng = mulberry(side < 0 ? 31 : 57);
  for (let i = 0; i < 9; i++) {
    const dx = 10 + i * (pw - 20) / 8 + (dripRng() - 0.5) * 8;
    const dr = 5 + dripRng() * 6;
    ellipse(g, dx, faceY + dr * 0.4, dr * 1.25, dr, radial(g, dx - dr * 0.3, faceY - dr * 0.1, 0.5, dx, faceY + dr * 0.5, dr * 1.3, [
      [0, '#ffffff'],
      [0.6, '#e8f2fc'],
      [1, '#bed6ee'],
    ]));
  }
  // top face (snow)
  rr(g, -24, top, pw + 24, topH + 4, 16);
  const snowGrad = linear(g, 0, top, 0, top + topH, [
    [0, '#ffffff'],
    [0.4, '#f3f9ff'],
    [0.78, '#e2eefb'],
    [1, '#c7dcf2'],
  ]);
  g.fillStyle = snowGrad;
  g.fill();
  g.strokeStyle = 'rgba(122,158,204,0.85)';
  g.lineWidth = 2.6;
  g.stroke();
  // top surface shading & snow texture
  g.save();
  rr(g, -24, top, pw + 24, topH + 4, 16);
  g.clip();
  g.fillStyle = linear(g, 0, top, pw, top + topH, [
    [0, 'rgba(255,255,255,0.55)'],
    [0.45, 'rgba(255,255,255,0)'],
    [1, 'rgba(120,160,210,0.28)'],
  ]);
  g.fillRect(-24, top, pw + 24, topH + 4);
  // snow bumps
  for (let i = 0; i < 12; i++) {
    const bx = -10 + dripRng() * (pw + 10);
    const by = top + 8 + dripRng() * (topH - 12);
    ellipse(g, bx, by, 10 + dripRng() * 16, 4 + dripRng() * 5, dripRng() > 0.5 ? 'rgba(255,255,255,0.8)' : 'rgba(170,200,236,0.35)', dripRng() * 0.4 - 0.2);
  }
  // top-left highlight
  ellipse(g, pw * 0.28, top + topH * 0.28, pw * 0.24, topH * 0.16, 'rgba(255,255,255,0.85)', -0.08);
  g.restore();
  // inner bevel line on top
  rr(g, -18, top + 5, pw + 12, topH - 8, 11);
  g.strokeStyle = 'rgba(255,255,255,0.6)';
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
}

function drawPlate(g: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }, fs: number) {
  // shadow
  rr(g, r.x + 3, r.y + 5, r.w, r.h, r.h * 0.3);
  g.fillStyle = 'rgba(2,5,14,0.5)';
  g.fill();
  // plate body
  rr(g, r.x, r.y, r.w, r.h, r.h * 0.28);
  g.fillStyle = linear(g, 0, r.y, 0, r.y + r.h, [
    [0, '#26344e'],
    [0.35, '#141e32'],
    [1, '#070c18'],
  ]);
  g.fill();
  // border
  rr(g, r.x, r.y, r.w, r.h, r.h * 0.28);
  g.strokeStyle = linear(g, r.x, r.y, r.x + r.w, r.y + r.h, [
    [0, '#c6d8ee'],
    [0.4, '#63788f'],
    [0.7, '#2c3a4e'],
    [1, '#8299b3'],
  ]);
  g.lineWidth = 3;
  g.stroke();
  // top inner gloss
  rr(g, r.x + 5, r.y + 4, r.w - 10, r.h * 0.3, r.h * 0.2);
  g.fillStyle = 'rgba(255,255,255,0.1)';
  g.fill();
  // corner rivets
  for (const [cx, cy] of [
    [r.x + 9, r.y + 9],
    [r.x + r.w - 9, r.y + 9],
    [r.x + 9, r.y + r.h - 9],
    [r.x + r.w - 9, r.y + r.h - 9],
  ]) {
    ellipse(g, cx, cy, 2.2, 2.2, 'rgba(180,205,235,0.5)');
  }
  void fs;
}

/** Small decorative gate bounce pulse strip? (unused for now) */
export function terrainSize(L: Layout) {
  return { w: Math.ceil(L.W * 1.5), h: Math.ceil(L.H * 1.5) };
}
