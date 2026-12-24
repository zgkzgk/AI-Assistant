import type { Layout } from './layout';

export interface Sprite {
  c: HTMLCanvasElement;
  w: number;
  h: number;
}

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function rr(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

export function ellipse(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  rot = 0,
) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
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

function sprite(
  w: number,
  h: number,
  ss: number,
  draw: (g: CanvasRenderingContext2D) => void,
): Sprite {
  const c = makeCanvas(w * ss, h * ss);
  const g = c.getContext('2d')!;
  g.scale(ss, ss);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  draw(g);
  return { c, w, h };
}

function whiteVariant(sp: Sprite, alpha = 0.9): Sprite {
  const c = makeCanvas(sp.c.width, sp.c.height);
  const g = c.getContext('2d')!;
  g.drawImage(sp.c, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = `rgba(255,255,255,${alpha})`;
  g.fillRect(0, 0, c.width, c.height);
  return { c, w: sp.w, h: sp.h };
}

/* ---------------------------------- enemies --------------------------------- */

function makeRedEnemy(): Sprite {
  return sprite(24, 30, 2.5, (g) => {
    ellipse(g, 12, 27.5, 9, 3.2, 'rgba(26,3,3,0.42)');
    // legs
    g.fillStyle = '#5e1010';
    rr(g, 8.2, 21, 4, 7, 1.8);
    g.fill();
    rr(g, 12, 21, 4, 7, 1.8);
    g.fill();
    // arms
    g.fillStyle = '#c22a1e';
    ellipse(g, 4.4, 16.5, 2.6, 4, '#c22a1e', -0.35);
    ellipse(g, 19.8, 16.5, 2.6, 4, '#a91f16', 0.35);
    // body
    g.beginPath();
    g.moveTo(7, 12);
    g.quadraticCurveTo(12, 8.6, 17, 12);
    g.quadraticCurveTo(20, 17, 17.4, 23);
    g.lineTo(6.6, 23);
    g.quadraticCurveTo(4, 17, 7, 12);
    g.closePath();
    g.fillStyle = linear(g, 5, 10, 19, 24, [
      [0, '#ff8a5c'],
      [0.38, '#e63a26'],
      [1, '#8a1414'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(55,6,6,0.8)';
    g.lineWidth = 1.1;
    g.stroke();
    // head
    g.beginPath();
    g.arc(12, 8.4, 5.5, 0, Math.PI * 2);
    g.fillStyle = radial(g, 10, 6.4, 0.5, 12, 8.4, 7.5, [
      [0, '#ffc08f'],
      [0.45, '#f04c30'],
      [1, '#941616'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(55,6,6,0.85)';
    g.lineWidth = 1;
    g.stroke();
    // eyes
    g.fillStyle = '#ffe36a';
    ellipse(g, 9.9, 7.9, 1.35, 1.1, '#ffe36a', -0.25);
    ellipse(g, 14.1, 7.9, 1.35, 1.1, '#ffe36a', 0.25);
    // rim light
    g.beginPath();
    g.arc(12, 8.4, 4.6, Math.PI * 1.05, Math.PI * 1.55);
    g.strokeStyle = 'rgba(255,235,210,0.55)';
    g.lineWidth = 1.1;
    g.stroke();
    g.beginPath();
    g.moveTo(8, 13.5);
    g.quadraticCurveTo(9.5, 11.8, 12, 11.5);
    g.strokeStyle = 'rgba(255,240,220,0.4)';
    g.lineWidth = 1.6;
    g.stroke();
  });
}

function makeRedElite(): Sprite {
  return sprite(38, 44, 2.5, (g) => {
    ellipse(g, 19, 40, 15, 5, 'rgba(18,0,0,0.48)');
    // legs
    g.fillStyle = '#2a0f12';
    rr(g, 11, 29, 7, 11, 2.5);
    g.fill();
    rr(g, 20, 29, 7, 11, 2.5);
    g.fill();
    g.fillStyle = '#4a1c1e';
    rr(g, 10.5, 36, 8, 5, 2);
    g.fill();
    rr(g, 19.5, 36, 8, 5, 2);
    g.fill();
    // body armor
    g.beginPath();
    g.moveTo(10, 16);
    g.quadraticCurveTo(19, 11, 28, 16);
    g.quadraticCurveTo(32, 24, 28, 33);
    g.lineTo(10, 33);
    g.quadraticCurveTo(6, 24, 10, 16);
    g.closePath();
    g.fillStyle = linear(g, 8, 14, 30, 34, [
      [0, '#ff6d3f'],
      [0.35, '#c9231d'],
      [0.75, '#7a1418'],
      [1, '#3d0c10'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(28,4,6,0.9)';
    g.lineWidth = 1.4;
    g.stroke();
    // chest plate glowing core
    g.beginPath();
    g.moveTo(19, 18.5);
    g.lineTo(24.5, 23.5);
    g.lineTo(19, 29.5);
    g.lineTo(13.5, 23.5);
    g.closePath();
    g.fillStyle = radial(g, 19, 23, 0.5, 19, 24, 7, [
      [0, '#fff3b0'],
      [0.4, '#ff9a2e'],
      [1, '#b52612'],
    ]);
    g.fill();
    g.strokeStyle = '#3a0d08';
    g.lineWidth = 1.2;
    g.stroke();
    // pauldrons with spikes
    for (const sx of [-1, 1]) {
      const cx = 19 + sx * 13.5;
      g.beginPath();
      g.moveTo(cx - 5.5, 15);
      g.quadraticCurveTo(cx, 11.5, cx + 5.5, 15);
      g.lineTo(cx + 4.5, 22);
      g.lineTo(cx - 4.5, 22);
      g.closePath();
      g.fillStyle = linear(g, cx - 6, 12, cx + 6, 22, [
        [0, '#ff8a55'],
        [0.5, '#8d1a1a'],
        [1, '#340a0c'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(25,3,4,0.9)';
      g.lineWidth = 1.2;
      g.stroke();
      // spike
      g.beginPath();
      g.moveTo(cx - 3, 12.5);
      g.lineTo(cx + sx * 5, 4.5);
      g.lineTo(cx + 3, 13.5);
      g.closePath();
      g.fillStyle = linear(g, cx, 4, cx, 14, [
        [0, '#ffe1c0'],
        [0.5, '#d8d2cc'],
        [1, '#6e6a66'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(25,3,4,0.85)';
      g.lineWidth = 1;
      g.stroke();
    }
    // head
    g.beginPath();
    g.arc(19, 12, 7, 0, Math.PI * 2);
    g.fillStyle = radial(g, 16.5, 9.5, 0.6, 19, 12, 9.5, [
      [0, '#ffb689'],
      [0.45, '#d43424'],
      [1, '#6e1014'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(25,3,4,0.9)';
    g.lineWidth = 1.3;
    g.stroke();
    // horns
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(19 + sx * 4.5, 7.5);
      g.quadraticCurveTo(19 + sx * 10, 2.5, 19 + sx * 8, -2);
      g.quadraticCurveTo(19 + sx * 6.2, 3.5, 19 + sx * 2.6, 6.5);
      g.closePath();
      g.fillStyle = linear(g, 0, 0, 0, 10, [
        [0, '#fff0d8'],
        [0.6, '#b7b0a8'],
        [1, '#57504a'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(25,3,4,0.85)';
      g.lineWidth = 1;
      g.stroke();
    }
    // fierce eyes
    for (const sx of [-1, 1]) {
      ellipse(g, 19 + sx * 3, 11.4, 1.9, 1.2, '#fff27a', sx * 0.28);
      ellipse(g, 19 + sx * 3, 11.4, 0.9, 0.7, '#ffffff');
    }
    g.beginPath();
    g.moveTo(14.5, 9.2);
    g.lineTo(17.6, 10.4);
    g.moveTo(23.5, 9.2);
    g.lineTo(20.4, 10.4);
    g.strokeStyle = '#2a0808';
    g.lineWidth = 1.2;
    g.stroke();
    // helmet plate
    g.beginPath();
    g.moveTo(13.5, 8.2);
    g.quadraticCurveTo(19, 3.4, 24.5, 8.2);
    g.quadraticCurveTo(19, 6.2, 13.5, 8.2);
    g.closePath();
    g.fillStyle = linear(g, 13, 4, 24, 9, [
      [0, '#a9b4c3'],
      [0.5, '#4e5866'],
      [1, '#1d232c'],
    ]);
    g.fill();
    g.stroke();
  });
}

/* ---------------------------------- beads ---------------------------------- */

function makeBead(pal: {
  light: string;
  mid: string;
  main: string;
  dark: string;
  rim: string;
}): Sprite {
  return sprite(34, 38, 2, (g) => {
    ellipse(g, 17, 32, 11.5, 4, 'rgba(3,9,28,0.5)');
    const ball = () =>
      g.beginPath(),
    _ = 0;
    void ball;
    void _;
    // ball body
    g.beginPath();
    g.arc(17, 15, 11.6, 0, Math.PI * 2);
    g.fillStyle = radial(g, 13, 10, 1, 17, 15, 17, [
      [0, pal.light],
      [0.26, pal.mid],
      [0.64, pal.main],
      [1, pal.dark],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,10,38,0.78)';
    g.lineWidth = 1.3;
    g.stroke();
    // rim bounce light
    g.beginPath();
    g.arc(17, 15, 10.2, 0.25, 1.35);
    g.strokeStyle = pal.rim;
    g.lineWidth = 1.8;
    g.globalAlpha = 0.55;
    g.stroke();
    g.globalAlpha = 1;
    // specular
    ellipse(g, 12.6, 9.6, 4, 2.6, 'rgba(255,255,255,0.88)', -0.55);
    ellipse(g, 10.8, 13.2, 1.2, 1, 'rgba(255,255,255,0.6)');
    // second small glint
    ellipse(g, 21.5, 19.5, 2.2, 1.2, 'rgba(160,225,255,0.3)', 0.6);
  });
}

/* --------------------------------- soldiers -------------------------------- */

function makeSoldier(v: number): Sprite {
  return sprite(20, 27, 2.5, (g) => {
    ellipse(g, 10, 24.6, 7.6, 2.8, 'rgba(3,9,28,0.48)');
    // boots
    g.fillStyle = '#14203a';
    rr(g, 6.4, 21, 3.4, 4, 1.4);
    g.fill();
    rr(g, 10.2, 21, 3.4, 4, 1.4);
    g.fill();
    // backpack
    g.fillStyle = '#16377c';
    rr(g, 4.4, 12.5, 3.4, 7, 1.5);
    g.fill();
    // body
    rr(g, 5.8, 11.5, 8.6, 10.6, 3.4);
    g.fillStyle = linear(g, 5, 11, 15, 23, [
      [0, v ? '#8fdcff' : '#6ac9ff'],
      [0.35, '#2a7dea'],
      [0.8, '#1344b0'],
      [1, '#0a2870'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(4,14,46,0.85)';
    g.lineWidth = 1;
    g.stroke();
    // arms
    ellipse(g, 4.4, 16.4, 2.2, 3.4, '#2568d6', 0.35);
    ellipse(g, 15.8, 16.4, 2.2, 3.4, '#164aa8', -0.35);
    // face
    rr(g, 8.2, 9.6, 3.8, 3.4, 1.4);
    g.fillStyle = '#f3c6a2';
    g.fill();
    // helmet
    g.beginPath();
    g.arc(10, 8.6, 5.2, Math.PI * 0.98, Math.PI * 2.02);
    g.quadraticCurveTo(10, 12.2, 4.8, 10.2);
    g.closePath();
    g.fillStyle = linear(g, 5, 3.4, 15, 12, [
      [0, '#d6f4ff'],
      [0.35, '#58b4ff'],
      [0.75, '#1a5fd6'],
      [1, '#0a2b78'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(4,14,46,0.9)';
    g.lineWidth = 1;
    g.stroke();
    // visor rim / highlight
    g.beginPath();
    g.arc(10, 8.4, 3.6, Math.PI * 1.08, Math.PI * 1.6);
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 1.2;
    g.stroke();
    // rifle
    g.strokeStyle = '#1a2436';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(v ? 15.6 : 14.8, 16.8);
    g.lineTo(v ? 17.6 : 16.6, 9.6 - v * 0.6);
    g.stroke();
    g.strokeStyle = '#7d93ad';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(v ? 15.2 : 14.4, 15.6);
    g.lineTo(v ? 17.1 : 16.1, 9.8 - v * 0.6);
    g.stroke();
  });
}

/* ----------------------------------- tank ---------------------------------- */

function makeTank(): Sprite {
  return sprite(126, 104, 2, (g) => {
    ellipse(g, 66, 90, 52, 14, 'rgba(2,6,18,0.5)');
    // tracks
    for (const tx of [12, 82]) {
      rr(g, tx, 38, 32, 48, 11);
      g.fillStyle = linear(g, tx, 38, tx + 32, 86, [
        [0, '#3a4d66'],
        [0.4, '#1c2a3d'],
        [1, '#0a1220'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(2,8,20,0.9)';
      g.lineWidth = 1.6;
      g.stroke();
      // tread lugs
      for (let i = 0; i < 7; i++) {
        const ty = 44 + i * 6.2;
        g.strokeStyle = i % 2 ? 'rgba(120,160,205,0.35)' : 'rgba(0,0,0,0.45)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(tx + 4, ty);
        g.lineTo(tx + 28, ty);
        g.stroke();
      }
      // track side highlight
      g.strokeStyle = 'rgba(160,215,255,0.32)';
      g.lineWidth = 1.6;
      rr(g, tx + 2, 40, 28, 44, 9);
      g.stroke();
    }
    // hull
    rr(g, 28, 30, 70, 58, 13);
    g.fillStyle = linear(g, 28, 30, 98, 88, [
      [0, '#8edbff'],
      [0.28, '#3f97f5'],
      [0.62, '#1a58cf'],
      [1, '#0a2a78'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.92)';
    g.lineWidth = 1.8;
    g.stroke();
    // top deck panel (3D top face)
    rr(g, 35, 33, 56, 32, 9);
    g.fillStyle = linear(g, 35, 33, 91, 65, [
      [0, '#c8f1ff'],
      [0.4, '#62b8ff'],
      [1, '#1e63d8'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.55)';
    g.lineWidth = 1.2;
    g.stroke();
    // glacis highlight + front lights
    g.fillStyle = '#fff0a8';
    ellipse(g, 41, 69, 3.4, 3.4, '#ffd76b');
    ellipse(g, 85, 69, 3.4, 3.4, '#ffd76b');
    ellipse(g, 41, 69, 1.6, 1.6, '#fffbe6');
    ellipse(g, 85, 69, 1.6, 1.6, '#fffbe6');
    // accent stripe
    g.fillStyle = 'rgba(255,207,84,0.92)';
    rr(g, 34, 78, 58, 5, 2.5);
    g.fill();
    // side skirt highlight
    g.strokeStyle = 'rgba(190,235,255,0.4)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(33, 38);
    g.lineTo(33, 80);
    g.stroke();
    // turret base
    ellipse(g, 63, 52, 27, 23, '#0a2a78');
    g.beginPath();
    g.arc(63, 48, 25, 0, Math.PI * 2);
    g.fillStyle = radial(g, 54, 39, 2, 63, 48, 30, [
      [0, '#d9f6ff'],
      [0.3, '#67bcff'],
      [0.68, '#1b5ed2'],
      [1, '#0a2a78'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.92)';
    g.lineWidth = 1.8;
    g.stroke();
    // hatch
    g.beginPath();
    g.arc(63, 46, 10.5, 0, Math.PI * 2);
    g.fillStyle = linear(g, 53, 36, 73, 56, [
      [0, '#b7e9ff'],
      [0.55, '#2f7de8'],
      [1, '#0e368f'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.8)';
    g.lineWidth = 1.4;
    g.stroke();
    ellipse(g, 59, 42, 4, 2.4, 'rgba(255,255,255,0.65)', -0.5);
    // barrel
    rr(g, 55, 4, 16, 34, 6);
    g.fillStyle = linear(g, 55, 4, 71, 4, [
      [0, '#cfeaff'],
      [0.35, '#77b6f2'],
      [0.7, '#2c5fa8'],
      [1, '#152f60'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.92)';
    g.lineWidth = 1.8;
    g.stroke();
    // muzzle brake
    rr(g, 51, 2, 24, 10, 4);
    g.fillStyle = linear(g, 51, 2, 75, 12, [
      [0, '#eef7ff'],
      [0.4, '#7a9fc9'],
      [1, '#233c62'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.92)';
    g.lineWidth = 1.6;
    g.stroke();
    g.fillStyle = 'rgba(4,14,36,0.9)';
    rr(g, 58, 5, 4, 4, 1.5);
    g.fill();
    rr(g, 64, 5, 4, 4, 1.5);
    g.fill();
  });
}

/* ----------------------------------- mech ---------------------------------- */

function makeMech(): Sprite {
  return sprite(104, 124, 2, (g) => {
    ellipse(g, 54, 118, 38, 8, 'rgba(2,6,20,0.45)');
    // legs
    for (const [lx, dark] of [
      [29, 1],
      [55, 0],
    ] as [number, number][]) {
      rr(g, lx, 84, 20, 34, 7);
      g.fillStyle = linear(g, lx, 84, lx + 20, 118, [
        [0, dark ? '#3f97f5' : '#62b8ff'],
        [0.5, '#1750c4'],
        [1, '#0a2a78'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(3,12,40,0.9)';
      g.lineWidth = 1.7;
      g.stroke();
      // knee pad
      rr(g, lx + 3, 92, 14, 11, 4);
      g.fillStyle = linear(g, lx + 3, 92, lx + 17, 103, [
        [0, '#bfeaff'],
        [0.55, '#3d8ff0'],
        [1, '#123a94'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(3,12,40,0.75)';
      g.lineWidth = 1.2;
      g.stroke();
      // boot
      rr(g, lx - 2, 110, 24, 11, 4);
      g.fillStyle = linear(g, lx - 2, 110, lx + 22, 121, [
        [0, '#9db5d2'],
        [0.5, '#3c5474'],
        [1, '#16202f'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(3,12,40,0.9)';
      g.lineWidth = 1.5;
      g.stroke();
    }
    // hips
    rr(g, 34, 76, 38, 16, 6);
    g.fillStyle = linear(g, 34, 76, 72, 92, [
      [0, '#2a6ede'],
      [0.6, '#123a94'],
      [1, '#081f56'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.9)';
    g.lineWidth = 1.6;
    g.stroke();
    // torso
    rr(g, 31, 43, 46, 42, 12);
    g.fillStyle = linear(g, 31, 43, 77, 85, [
      [0, '#9fe3ff'],
      [0.32, '#48a0f8'],
      [0.68, '#1a58cf'],
      [1, '#0a2a78'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.92)';
    g.lineWidth = 1.9;
    g.stroke();
    // chest plate
    rr(g, 39, 48, 30, 28, 8);
    g.fillStyle = linear(g, 39, 48, 69, 76, [
      [0, '#e3f8ff'],
      [0.45, '#7cc8ff'],
      [1, '#2266da'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.55)';
    g.lineWidth = 1.2;
    g.stroke();
    // chest emblem (chevron + glow)
    g.beginPath();
    g.moveTo(45, 58);
    g.lineTo(54, 52);
    g.lineTo(63, 58);
    g.lineTo(54, 64);
    g.closePath();
    g.fillStyle = radial(g, 54, 57, 0.5, 54, 58, 11, [
      [0, '#ffffff'],
      [0.45, '#8fe9ff'],
      [1, '#1d74e6'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(4,26,80,0.8)';
    g.lineWidth = 1.2;
    g.stroke();
    // vents
    g.fillStyle = 'rgba(4,16,48,0.7)';
    for (let i = 0; i < 3; i++) {
      rr(g, 43 + i * 6.5, 72, 4, 3, 1.5);
      g.fill();
    }
    // left arm (viewer left) small
    rr(g, 17, 48, 17, 30, 8);
    g.fillStyle = linear(g, 17, 48, 34, 78, [
      [0, '#8bdcff'],
      [0.5, '#2468d8'],
      [1, '#0b2c7c'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.9)';
    g.lineWidth = 1.7;
    g.stroke();
    ellipse(g, 25, 82, 10, 9, linear(g, 15, 73, 35, 91, [
      [0, '#c9f0ff'],
      [0.5, '#2f7de8'],
      [1, '#0d3288'],
    ]));
    g.strokeStyle = 'rgba(3,12,40,0.9)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(25, 82, 10, 9, 0, 0, Math.PI * 2);
    g.stroke();
    // right shoulder cannon (angled up-right toward the horde)
    g.save();
    g.translate(78, 54);
    g.rotate(-0.62);
    // shoulder pad
    rr(g, -18, -14, 34, 30, 10);
    g.fillStyle = linear(g, -18, -14, 16, 16, [
      [0, '#b9ecff'],
      [0.45, '#3b93f4'],
      [1, '#0e368f'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.9)';
    g.lineWidth = 1.8;
    g.stroke();
    // cannon barrel
    rr(g, 10, -10, 44, 20, 8);
    g.fillStyle = linear(g, 10, -10, 54, 10, [
      [0, '#e6f5ff'],
      [0.35, '#8fc4f5'],
      [0.72, '#2f62ae'],
      [1, '#16305f'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.92)';
    g.lineWidth = 1.8;
    g.stroke();
    // muzzle ring
    rr(g, 46, -13, 12, 26, 5);
    g.fillStyle = linear(g, 46, -13, 58, 13, [
      [0, '#f2fbff'],
      [0.45, '#7fa6cd'],
      [1, '#233c62'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.92)';
    g.lineWidth = 1.6;
    g.stroke();
    // muzzle glow
    radialMuzzle(g, 55, 0, 4.5);
    g.restore();
    // head
    rr(g, 42, 20, 28, 23, 8);
    g.fillStyle = linear(g, 42, 20, 70, 43, [
      [0, '#e8faff'],
      [0.4, '#6fc4ff'],
      [1, '#1750c4'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(3,12,40,0.92)';
    g.lineWidth = 1.8;
    g.stroke();
    // visor
    rr(g, 46, 28, 20, 6, 3);
    g.fillStyle = linear(g, 46, 28, 66, 34, [
      [0, '#062a5e'],
      [0.5, '#0fd4ff'],
      [1, '#8ff6ff'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(2,10,30,0.8)';
    g.lineWidth = 1;
    g.stroke();
    // antenna
    g.strokeStyle = '#0c2f7c';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(66, 22);
    g.lineTo(72, 8);
    g.stroke();
    ellipse(g, 72, 7, 3, 3, '#ffd76b');
    // head highlight
    ellipse(g, 50, 25, 8, 2.4, 'rgba(255,255,255,0.6)', -0.18);
    // torso rim
    g.beginPath();
    g.moveTo(36, 48);
    g.quadraticCurveTo(38, 44, 44, 43.5);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1.6;
    g.stroke();
  });
}

function radialMuzzle(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = radial(g, x, y, 0.2, x, y, r, [
    [0, 'rgba(255,255,255,0.95)'],
    [0.45, 'rgba(140,225,255,0.65)'],
    [1, 'rgba(60,150,255,0)'],
  ]);
  g.fill();
}

/* ---------------------------------- gunner --------------------------------- */

function makeGunner(): Sprite {
  return sprite(130, 160, 2, (g) => {
    ellipse(g, 70, 153, 48, 11, 'rgba(2,6,20,0.45)');
    // legs
    for (const [lx, d] of [
      [42, 1],
      [70, 0],
    ] as [number, number][]) {
      rr(g, lx, 110, 22, 44, 9);
      g.fillStyle = linear(g, lx, 110, lx + 22, 154, [
        [0, d ? '#5a6656' : '#6d7a66'],
        [0.45, '#3a443a'],
        [1, '#1c231e'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(8,10,8,0.9)';
      g.lineWidth = 1.8;
      g.stroke();
      // knee pad
      rr(g, lx + 3, 126, 16, 10, 4);
      g.fillStyle = linear(g, lx + 3, 126, lx + 19, 136, [
        [0, '#3d4a3e'],
        [1, '#151b17'],
      ]);
      g.fill();
      // boot
      rr(g, lx - 2, 146, 27, 11, 4);
      g.fillStyle = linear(g, lx - 2, 146, lx + 25, 157, [
        [0, '#6b5a48'],
        [0.5, '#33291f'],
        [1, '#17120d'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(8,8,6,0.9)';
      g.lineWidth = 1.5;
      g.stroke();
    }
    // right arm (viewer right, holding grip)
    g.save();
    g.translate(96, 70);
    g.rotate(0.22);
    rr(g, 0, -10, 24, 46, 12);
    g.fillStyle = linear(g, 0, -10, 24, 36, [
      [0, '#ffd8b3'],
      [0.42, '#e3a273'],
      [0.78, '#a8673f'],
      [1, '#7a452a'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(50,25,12,0.85)';
    g.lineWidth = 1.8;
    g.stroke();
    ellipse(g, 14, 40, 15, 13, linear(g, 0, 27, 28, 53, [
      [0, '#ffe0be'],
      [0.5, '#d99667'],
      [1, '#8f5433'],
    ]));
    g.strokeStyle = 'rgba(50,25,12,0.85)';
    g.beginPath();
    g.ellipse(14, 40, 15, 13, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    // torso: massive shoulders/trapezoid in tank top
    g.beginPath();
    g.moveTo(34, 62);
    g.quadraticCurveTo(66, 46, 100, 60);
    g.quadraticCurveTo(102, 88, 90, 118);
    g.lineTo(48, 118);
    g.quadraticCurveTo(30, 92, 34, 62);
    g.closePath();
    g.fillStyle = linear(g, 34, 54, 100, 120, [
      [0, '#f7fafc'],
      [0.35, '#d9e2ec'],
      [0.7, '#9aa9bc'],
      [1, '#5c6b80'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(24,28,36,0.9)';
    g.lineWidth = 2;
    g.stroke();
    // tank top straps & shading
    g.beginPath();
    g.moveTo(48, 62);
    g.quadraticCurveTo(52, 88, 48, 116);
    g.moveTo(86, 62);
    g.quadraticCurveTo(84, 88, 88, 116);
    g.strokeStyle = 'rgba(70,84,102,0.5)';
    g.lineWidth = 5;
    g.stroke();
    // chest shading (pecs)
    g.beginPath();
    g.moveTo(52, 76);
    g.quadraticCurveTo(66, 84, 80, 76);
    g.strokeStyle = 'rgba(60,72,90,0.55)';
    g.lineWidth = 3;
    g.stroke();
    g.beginPath();
    g.moveTo(68, 82);
    g.lineTo(68, 116);
    g.strokeStyle = 'rgba(60,72,90,0.45)';
    g.lineWidth = 2.4;
    g.stroke();
    // collar/strap
    g.fillStyle = '#3b4656';
    rr(g, 58, 54, 22, 8, 4);
    g.fill();
    // left arm (viewer left) huge, extended holding minigun
    g.save();
    g.translate(38, 68);
    g.rotate(-0.38);
    rr(g, -16, -8, 27, 44, 13);
    g.fillStyle = linear(g, -16, -8, 11, 36, [
      [0, '#ffe0be'],
      [0.4, '#eaa878'],
      [0.78, '#b06c44'],
      [1, '#7d482b'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(50,25,12,0.85)';
    g.lineWidth = 1.9;
    g.stroke();
    // forearm
    g.translate(-6, 30);
    g.rotate(0.22);
    rr(g, -15, 0, 30, 34, 13);
    g.fillStyle = linear(g, -15, 0, 15, 34, [
      [0, '#ffd8b3'],
      [0.45, '#dd9a6b'],
      [1, '#8a5030'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(50,25,12,0.85)';
    g.lineWidth = 1.8;
    g.stroke();
    g.restore();
    // minigun (pointing left, slightly up)
    g.save();
    g.translate(34, 100);
    g.rotate(-0.12);
    // ammo box
    rr(g, 0, -4, 26, 20, 5);
    g.fillStyle = linear(g, 0, -4, 26, 16, [
      [0, '#6b7686'],
      [0.5, '#333c49'],
      [1, '#141a22'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(4,8,14,0.9)';
    g.lineWidth = 1.6;
    g.stroke();
    // gun body
    rr(g, -26, -12, 44, 26, 8);
    g.fillStyle = linear(g, -26, -12, 18, 14, [
      [0, '#cfd9e6'],
      [0.3, '#7c8798'],
      [0.65, '#3a4352'],
      [1, '#161c25'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(4,8,14,0.92)';
    g.lineWidth = 1.8;
    g.stroke();
    // barrels
    for (let i = 0; i < 4; i++) {
      const by = -9 + i * 6.2;
      rr(g, -54, by, 34, 5, 2.5);
      g.fillStyle = linear(g, -54, by, -20, by + 5, [
        [0, '#eef5ff'],
        [0.4, '#8da2bd'],
        [0.75, '#3f4d62'],
        [1, '#1a2532'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(4,8,14,0.9)';
      g.lineWidth = 1.1;
      g.stroke();
    }
    // muzzle ring
    rr(g, -60, -13, 9, 30, 4);
    g.fillStyle = linear(g, -60, -13, -51, 17, [
      [0, '#f4f9ff'],
      [0.45, '#7b8ea8'],
      [1, '#1c2634'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(4,8,14,0.92)';
    g.lineWidth = 1.6;
    g.stroke();
    // hot glow at muzzle
    radialMuzzle(g, -60, 2, 7);
    g.restore();
    // head: bald muscle-man
    ellipse(g, 67, 39, 19, 20, linear(g, 48, 22, 86, 58, [
      [0, '#ffe6c9'],
      [0.38, '#f2bd92'],
      [0.72, '#c98a5e'],
      [1, '#8d5738'],
    ]));
    g.strokeStyle = 'rgba(48,24,12,0.9)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(67, 39, 19, 20, 0, 0, Math.PI * 2);
    g.stroke();
    // ear
    ellipse(g, 86, 40, 4.5, 6, '#d59a70');
    // dome highlight
    ellipse(g, 59, 29, 10, 5, 'rgba(255,255,255,0.6)', -0.5);
    // fierce brows + eyes (facing left)
    g.strokeStyle = '#3a2416';
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(48, 36);
    g.lineTo(60, 39);
    g.stroke();
    g.beginPath();
    g.moveTo(64, 39);
    g.lineTo(74, 36);
    g.stroke();
    g.fillStyle = '#1f140c';
    ellipse(g, 54, 41.5, 2.4, 2.2, '#24160d');
    ellipse(g, 67, 41.5, 2.4, 2.2, '#24160d');
    ellipse(g, 53.4, 40.8, 0.9, 0.8, '#fff');
    ellipse(g, 66.4, 40.8, 0.9, 0.8, '#fff');
    // nose
    g.beginPath();
    g.moveTo(59, 42);
    g.quadraticCurveTo(55, 48, 60, 49);
    g.strokeStyle = 'rgba(120,70,44,0.8)';
    g.lineWidth = 2;
    g.stroke();
    // mouth grimace
    g.beginPath();
    g.moveTo(55, 52);
    g.quadraticCurveTo(62, 55, 69, 52);
    g.strokeStyle = '#3a2014';
    g.lineWidth = 2.2;
    g.stroke();
    // jaw stubble shading
    g.beginPath();
    g.moveTo(52, 50);
    g.quadraticCurveTo(62, 60, 76, 52);
    g.strokeStyle = 'rgba(80,60,46,0.35)';
    g.lineWidth = 5;
    g.stroke();
    // shoulder highlight
    g.beginPath();
    g.moveTo(40, 64);
    g.quadraticCurveTo(58, 50, 82, 54);
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 2.4;
    g.stroke();
  });
}

/* ----------------------------------- boss ---------------------------------- */

function makeBossBody(): Sprite {
  return sprite(300, 300, 2, (g) => {
    ellipse(g, 152, 288, 108, 22, 'rgba(12,2,2,0.55)');
    // coat back / tails
    g.beginPath();
    g.moveTo(84, 88);
    g.quadraticCurveTo(46, 160, 40, 256);
    g.lineTo(78, 268);
    g.lineTo(108, 246);
    g.lineTo(192, 246);
    g.lineTo(222, 268);
    g.lineTo(260, 256);
    g.quadraticCurveTo(254, 160, 216, 88);
    g.closePath();
    g.fillStyle = linear(g, 40, 88, 260, 268, [
      [0, '#d67a34'],
      [0.35, '#b65c22'],
      [0.72, '#8b3f14'],
      [1, '#5a2509'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(32,12,4,0.92)';
    g.lineWidth = 2.6;
    g.stroke();
    // coat folds
    g.strokeStyle = 'rgba(70,26,6,0.55)';
    g.lineWidth = 3;
    for (const [x1, x2] of [
      [70, 62],
      [230, 238],
      [92, 88],
      [208, 212],
    ]) {
      g.beginPath();
      g.moveTo(x1, 128);
      g.quadraticCurveTo(x2, 190, x2 + (x1 < 150 ? -6 : 8), 252);
      g.stroke();
    }
    // coat highlight edge
    g.beginPath();
    g.moveTo(86, 92);
    g.quadraticCurveTo(54, 160, 46, 248);
    g.strokeStyle = 'rgba(255,190,120,0.45)';
    g.lineWidth = 4;
    g.stroke();
    // legs (dark leather)
    for (const [lx, d] of [
      [96, 1],
      [166, 0],
    ] as [number, number][]) {
      g.beginPath();
      g.moveTo(lx, 188);
      g.quadraticCurveTo(lx - 8, 236, lx + 2, 272);
      g.lineTo(lx + 48, 272);
      g.quadraticCurveTo(lx + 52, 232, lx + 46, 188);
      g.closePath();
      g.fillStyle = linear(g, lx, 188, lx + 50, 272, [
        [0, d ? '#4a3428' : '#5a4030'],
        [0.5, '#2e1f17'],
        [1, '#140d09'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(12,6,3,0.92)';
      g.lineWidth = 2.4;
      g.stroke();
      // knee pad
      rr(g, lx + 4, 220, 38, 20, 8);
      g.fillStyle = linear(g, lx + 4, 220, lx + 42, 240, [
        [0, '#6b5140'],
        [0.5, '#38271c'],
        [1, '#170f0a'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(12,6,3,0.9)';
      g.lineWidth = 2;
      g.stroke();
      // boot
      rr(g, lx - 8, 258, 62, 30, 10);
      g.fillStyle = linear(g, lx - 8, 258, lx + 54, 288, [
        [0, '#7c6552'],
        [0.4, '#3b2c21'],
        [1, '#150e0a'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(12,6,3,0.95)';
      g.lineWidth = 2.6;
      g.stroke();
      // boot steel toe
      rr(g, lx - 6, 270, 58, 10, 5);
      g.fillStyle = linear(g, lx - 6, 270, lx + 52, 280, [
        [0, '#b9c6d6'],
        [0.5, '#5c6878'],
        [1, '#232a34'],
      ]);
      g.fill();
    }
    // giant torso (bare muscular chest)
    g.beginPath();
    g.moveTo(104, 88);
    g.quadraticCurveTo(150, 74, 196, 88);
    g.quadraticCurveTo(214, 130, 202, 186);
    g.quadraticCurveTo(150, 202, 98, 186);
    g.quadraticCurveTo(86, 130, 104, 88);
    g.closePath();
    g.fillStyle = radial(g, 128, 110, 8, 152, 150, 108, [
      [0, '#ffe0bf'],
      [0.3, '#f0b58b'],
      [0.62, '#c8825a'],
      [0.86, '#995a3a'],
      [1, '#6e3d27'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(28,12,6,0.92)';
    g.lineWidth = 2.8;
    g.stroke();
    // pec shading
    g.strokeStyle = 'rgba(96,48,26,0.65)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(112, 126);
    g.quadraticCurveTo(132, 142, 148, 128);
    g.moveTo(152, 128);
    g.quadraticCurveTo(170, 142, 190, 126);
    g.stroke();
    // abs
    g.strokeStyle = 'rgba(96,48,26,0.6)';
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(150, 136);
    g.lineTo(150, 186);
    g.moveTo(122, 156);
    g.quadraticCurveTo(136, 162, 150, 156);
    g.quadraticCurveTo(164, 162, 180, 156);
    g.moveTo(120, 172);
    g.quadraticCurveTo(135, 178, 150, 172);
    g.quadraticCurveTo(166, 178, 182, 172);
    g.stroke();
    // leather cross straps
    g.save();
    g.strokeStyle = linear(g, 100, 92, 200, 180, [
      [0, '#5c3a22'],
      [0.5, '#33200f'],
      [1, '#190e06'],
    ]);
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(106, 92);
    g.lineTo(196, 180);
    g.stroke();
    g.beginPath();
    g.moveTo(194, 92);
    g.lineTo(104, 180);
    g.stroke();
    g.strokeStyle = 'rgba(255,200,140,0.25)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(100, 92);
    g.lineTo(190, 182);
    g.moveTo(188, 92);
    g.lineTo(98, 182);
    g.stroke();
    g.restore();
    // belt + buckle
    rr(g, 96, 180, 108, 18, 6);
    g.fillStyle = linear(g, 96, 180, 204, 198, [
      [0, '#5a3c24'],
      [0.5, '#2c1b0e'],
      [1, '#130a04'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(12,6,3,0.92)';
    g.lineWidth = 2.2;
    g.stroke();
    rr(g, 134, 176, 32, 26, 6);
    g.fillStyle = linear(g, 134, 176, 166, 202, [
      [0, '#f5d58a'],
      [0.45, '#b98a34'],
      [1, '#5e3f12'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(30,18,4,0.92)';
    g.lineWidth = 2.2;
    g.stroke();
    // static left arm (viewer left) hanging, coat sleeve + fist
    g.save();
    g.translate(84, 104);
    g.rotate(0.16);
    // sleeve
    rr(g, -18, -12, 44, 74, 16);
    g.fillStyle = linear(g, -18, -12, 26, 62, [
      [0, '#d67a34'],
      [0.45, '#a9521e'],
      [1, '#683010'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(32,12,4,0.92)';
    g.lineWidth = 2.6;
    g.stroke();
    // fur cuff
    for (let i = 0; i < 5; i++) {
      const fx = -14 + i * 8.5;
      ellipse(
        g,
        fx,
        56 + (i % 2) * 3,
        11,
        10,
        radial(g, fx - 3, 52, 0.5, fx, 58, 13, [
          [0, '#ffffff'],
          [0.55, '#d3dde8'],
          [1, '#8697ab'],
        ]),
      );
    }
    // forearm skin
    rr(g, -12, 62, 36, 42, 14);
    g.fillStyle = linear(g, -12, 62, 24, 104, [
      [0, '#ffd8b5'],
      [0.45, '#d89368'],
      [1, '#8c5030'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(32,12,6,0.9)';
    g.lineWidth = 2.4;
    g.stroke();
    // fist
    ellipse(g, 8, 108, 25, 22, radial(g, 0, 100, 2, 8, 108, 30, [
      [0, '#ffe4c6'],
      [0.4, '#e0a172'],
      [0.8, '#a05f39'],
      [1, '#6e3c22'],
    ]));
    g.strokeStyle = 'rgba(32,12,6,0.92)';
    g.lineWidth = 2.4;
    g.beginPath();
    g.ellipse(8, 108, 25, 22, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    // fur collar (fluffy)
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      const fx = 86 + t * 128;
      const fy = 82 + Math.sin(t * Math.PI) * -10;
      const fr = 15 + Math.sin(t * Math.PI) * 5;
      ellipse(
        g,
        fx,
        fy,
        fr,
        fr * 0.86,
        radial(g, fx - fr * 0.3, fy - fr * 0.4, 0.5, fx, fy, fr * 1.25, [
          [0, '#ffffff'],
          [0.5, '#dfe7f0'],
          [0.82, '#a7b6c9'],
          [1, '#71839a'],
        ]),
      );
      g.strokeStyle = 'rgba(70,84,102,0.45)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(fx, fy, fr * 0.86, 0.2, 1.2);
      g.stroke();
    }
    // dark fur under collar
    for (let i = 0; i < 7; i++) {
      const fx = 98 + i * 17;
      ellipse(g, fx, 96, 10, 7, 'rgba(44,30,20,0.55)');
    }
    // neck
    rr(g, 130, 66, 40, 26, 10);
    g.fillStyle = linear(g, 130, 66, 170, 92, [
      [0, '#e8ad82'],
      [0.6, '#b9764d'],
      [1, '#7a452a'],
    ]);
    g.fill();
    // HEAD
    // hair back (white swept)
    g.beginPath();
    g.moveTo(118, 52);
    g.quadraticCurveTo(108, 24, 130, 12);
    g.quadraticCurveTo(150, 0, 176, 10);
    g.quadraticCurveTo(198, 22, 188, 52);
    g.quadraticCurveTo(170, 36, 150, 36);
    g.quadraticCurveTo(130, 36, 118, 52);
    g.closePath();
    g.fillStyle = linear(g, 112, 8, 194, 56, [
      [0, '#ffffff'],
      [0.45, '#e2eaf3'],
      [0.8, '#b6c4d6'],
      [1, '#8999af'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(60,72,90,0.7)';
    g.lineWidth = 2;
    g.stroke();
    // hair strands
    g.strokeStyle = 'rgba(130,146,168,0.6)';
    g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(126 + i * 11, 44 - i * 2);
      g.quadraticCurveTo(136 + i * 11, 22, 148 + i * 9, 12 + i * 2);
      g.stroke();
    }
    // face
    ellipse(g, 152, 50, 30, 31, radial(g, 140, 38, 3, 152, 52, 40, [
      [0, '#ffd9b6'],
      [0.38, '#eeb28a'],
      [0.72, '#c27f57'],
      [1, '#8a5233'],
    ]));
    g.strokeStyle = 'rgba(34,16,8,0.92)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.ellipse(152, 50, 30, 31, 0, 0, Math.PI * 2);
    g.stroke();
    // ears
    ellipse(g, 121, 52, 6, 9, '#d99a70');
    ellipse(g, 183, 52, 6, 9, '#b87a54');
    // forehead highlight
    ellipse(g, 142, 32, 13, 6, 'rgba(255,255,255,0.5)', -0.35);
    // brows (white, angry)
    g.save();
    g.translate(152, 44);
    g.rotate(0.2);
    rr(g, -30, -4, 26, 7, 3.5);
    g.fillStyle = linear(g, -30, -4, -4, 3, [
      [0, '#ffffff'],
      [0.6, '#dbe4ee'],
      [1, '#9eaec2'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(40,46,58,0.85)';
    g.lineWidth = 1.6;
    g.stroke();
    g.rotate(-0.4);
    rr(g, 4, -4, 26, 7, 3.5);
    g.fillStyle = linear(g, 4, -4, 30, 3, [
      [0, '#9eaec2'],
      [0.4, '#dbe4ee'],
      [1, '#ffffff'],
    ]);
    g.fill();
    g.stroke();
    g.restore();
    // eye sockets + glowing red eyes
    ellipse(g, 140, 49, 9, 7.5, 'rgba(48,16,10,0.82)');
    ellipse(g, 164, 49, 9, 7.5, 'rgba(48,16,10,0.82)');
    for (const ex of [140, 164]) {
      g.save();
      g.shadowColor = '#ff3a1a';
      g.shadowBlur = 14;
      ellipse(g, ex, 49, 5.2, 4.4, '#ff5a24');
      g.restore();
      ellipse(g, ex, 49, 3, 2.6, '#ffd23c');
      ellipse(g, ex, 49, 1.4, 1.2, '#fffbe8');
    }
    // angry brow shadow lines
    g.strokeStyle = 'rgba(60,24,12,0.8)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(128, 42);
    g.lineTo(146, 46);
    g.moveTo(176, 42);
    g.lineTo(158, 46);
    g.stroke();
    // nose
    g.beginPath();
    g.moveTo(152, 48);
    g.quadraticCurveTo(146, 60, 152, 62);
    g.quadraticCurveTo(158, 62, 158, 60);
    g.strokeStyle = 'rgba(110,60,36,0.9)';
    g.lineWidth = 2.6;
    g.stroke();
    // cheek scar
    g.strokeStyle = 'rgba(120,52,40,0.75)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(172, 42);
    g.lineTo(176, 58);
    g.moveTo(175, 48);
    g.lineTo(169, 51);
    g.stroke();
    // beard (big white, layered)
    const beardPuffs: [number, number, number][] = [
      [124, 66, 15],
      [138, 74, 17],
      [154, 78, 19],
      [170, 74, 17],
      [182, 66, 15],
      [130, 88, 16],
      [148, 96, 20],
      [166, 92, 18],
      [150, 114, 19],
      [168, 108, 15],
      [136, 106, 14],
    ];
    for (const [bx, by, br] of beardPuffs) {
      ellipse(
        g,
        bx,
        by,
        br,
        br * 0.92,
        radial(g, bx - br * 0.3, by - br * 0.35, 1, bx, by, br * 1.3, [
          [0, '#ffffff'],
          [0.45, '#e8eef5'],
          [0.8, '#b9c7d8'],
          [1, '#8193a9'],
        ]),
      );
      g.strokeStyle = 'rgba(84,98,118,0.4)';
      g.lineWidth = 1.3;
      g.beginPath();
      g.arc(bx, by, br * 0.9, 0.3, 1.9);
      g.stroke();
    }
    // mustache
    ellipse(g, 138, 64, 15, 7, radial(g, 134, 61, 1, 138, 64, 18, [
      [0, '#ffffff'],
      [0.6, '#dfe7f0'],
      [1, '#a4b3c6'],
    ]), 0.25);
    ellipse(g, 166, 64, 15, 7, radial(g, 170, 61, 1, 166, 64, 18, [
      [0, '#f4f8fc'],
      [0.6, '#d5dfea'],
      [1, '#9cabc0'],
    ]), -0.25);
    // mouth (angry, teeth)
    g.beginPath();
    g.moveTo(141, 68);
    g.quadraticCurveTo(152, 76, 163, 68);
    g.quadraticCurveTo(152, 72, 141, 68);
    g.closePath();
    g.fillStyle = '#3a140e';
    g.fill();
    g.fillStyle = '#fff6e6';
    rr(g, 145, 68.6, 5, 3.6, 1);
    g.fill();
    rr(g, 151, 69.4, 5, 3.6, 1);
    g.fill();
    rr(g, 157, 68.6, 4.4, 3.6, 1);
    g.fill();
    // rim light (cool top-left)
    g.strokeStyle = 'rgba(160,225,255,0.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(122, 40);
    g.quadraticCurveTo(112, 22, 132, 11);
    g.stroke();
    g.beginPath();
    g.moveTo(104, 94);
    g.quadraticCurveTo(92, 128, 96, 166);
    g.strokeStyle = 'rgba(160,225,255,0.35)';
    g.lineWidth = 3;
    g.stroke();
    // red under-glow from horde side
    g.strokeStyle = 'rgba(255,90,40,0.35)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(198, 96);
    g.quadraticCurveTo(212, 136, 204, 180);
    g.stroke();
  });
}

function makeBossArm(): Sprite {
  return sprite(98, 166, 2, (g) => {
    const PIV: [number, number] = [49, 30];
    void PIV;
    // fur cuff at shoulder
    for (let i = 0; i < 4; i++) {
      const fx = 28 + i * 14;
      ellipse(g, fx, 26, 15, 13, radial(g, fx - 4, 21, 1, fx, 28, 18, [
        [0, '#ffffff'],
        [0.5, '#dfe7f0'],
        [0.85, '#a4b4c8'],
        [1, '#74869c'],
      ]));
      g.strokeStyle = 'rgba(70,84,102,0.45)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(fx, 27, 12, 0.2, 1.2);
      g.stroke();
    }
    // coat sleeve
    g.beginPath();
    g.moveTo(26, 32);
    g.quadraticCurveTo(20, 62, 28, 86);
    g.lineTo(72, 86);
    g.quadraticCurveTo(78, 60, 72, 32);
    g.closePath();
    g.fillStyle = linear(g, 22, 32, 78, 86, [
      [0, '#e08a42'],
      [0.4, '#b45a20'],
      [0.78, '#8a3c12'],
      [1, '#5c260a'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(32,12,4,0.92)';
    g.lineWidth = 2.6;
    g.stroke();
    // sleeve highlight fold
    g.beginPath();
    g.moveTo(32, 38);
    g.quadraticCurveTo(28, 60, 34, 80);
    g.strokeStyle = 'rgba(255,196,130,0.5)';
    g.lineWidth = 3.4;
    g.stroke();
    // forearm
    g.beginPath();
    g.moveTo(30, 82);
    g.quadraticCurveTo(24, 104, 30, 124);
    g.lineTo(70, 124);
    g.quadraticCurveTo(76, 104, 70, 82);
    g.closePath();
    g.fillStyle = linear(g, 26, 82, 74, 124, [
      [0, '#ffdab6'],
      [0.4, '#eaa87c'],
      [0.75, '#b9744c'],
      [1, '#84492c'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(32,12,6,0.92)';
    g.lineWidth = 2.6;
    g.stroke();
    // wrist wrap
    rr(g, 26, 114, 46, 14, 6);
    g.fillStyle = linear(g, 26, 114, 72, 128, [
      [0, '#6a4526'],
      [0.5, '#38230f'],
      [1, '#1a0f07'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(12,6,3,0.92)';
    g.lineWidth = 2.2;
    g.stroke();
    // fist
    ellipse(g, 49, 140, 29, 25, radial(g, 40, 130, 2, 49, 140, 36, [
      [0, '#ffe6ca'],
      [0.36, '#eeb084'],
      [0.72, '#b6714a'],
      [1, '#7a4428'],
    ]));
    g.strokeStyle = 'rgba(32,12,6,0.95)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.ellipse(49, 140, 29, 25, 0, 0, Math.PI * 2);
    g.stroke();
    // knuckles
    for (let i = 0; i < 4; i++) {
      const kx = 27 + i * 13.5;
      ellipse(g, kx, 126, 8, 7, radial(g, kx - 2, 123, 0.5, kx, 126, 9, [
        [0, '#fff0de'],
        [0.55, '#e0a273'],
        [1, '#96583a'],
      ]));
      g.strokeStyle = 'rgba(50,22,10,0.8)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(kx, 126, 8, Math.PI * 1.02, Math.PI * 1.9);
      g.stroke();
    }
    // thumb
    ellipse(g, 28, 143, 10, 12, linear(g, 18, 132, 38, 154, [
      [0, '#f4c29a'],
      [0.6, '#c07a50'],
      [1, '#844a2c'],
    ]), 0.3);
    g.strokeStyle = 'rgba(32,12,6,0.9)';
    g.beginPath();
    g.ellipse(28, 143, 10, 12, 0.3, 0, Math.PI * 2);
    g.stroke();
    // rim light
    g.strokeStyle = 'rgba(160,225,255,0.45)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(31, 38);
    g.quadraticCurveTo(26, 62, 31, 84);
    g.stroke();
    g.beginPath();
    g.arc(49, 140, 25, Math.PI * 1.05, Math.PI * 1.5);
    g.stroke();
    // red under glow
    g.strokeStyle = 'rgba(255,100,50,0.35)';
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(49, 140, 26, 0.2, 0.9);
    g.stroke();
  });
}

/* ---------------------------------- gates ---------------------------------- */

function makeGate(kind: 'blue' | 'yellow'): Sprite {
  const blue = kind === 'blue';
  const label = blue ? '+1' : '+99';
  const cap = blue ? '增援' : '空投';
  const pal = blue
    ? {
        frameHi: '#a9e4ff',
        frameMid: '#2c7cf0',
        frameDark: '#0a2566',
        innerA: '#d4f7ff',
        innerB: '#45b4ff',
        innerC: '#134ac4',
        innerD: '#061348',
        textA: '#ffffff',
        textB: '#bfeeff',
        stroke: '#04143f',
        glow: 'rgba(70,180,255,0.75)',
        cap: '#bfefff',
      }
    : {
        frameHi: '#fff2b0',
        frameMid: '#f0a92a',
        frameDark: '#6e3a06',
        innerA: '#fffbe0',
        innerB: '#ffd042',
        innerC: '#e07b12',
        innerD: '#5a2303',
        textA: '#ffffff',
        textB: '#fff0a6',
        stroke: '#3a1b02',
        glow: 'rgba(255,205,80,0.75)',
        cap: '#fff1b3',
      };
  return sprite(176, 112, 2.5, (g) => {
    ellipse(g, 88, 106, 76, 9, 'rgba(3,7,18,0.45)');
    // base slab (3D)
    rr(g, 20, 92, 136, 14, 6);
    g.fillStyle = linear(g, 20, 92, 156, 106, [
      [0, '#aebfd4'],
      [0.45, '#62748c'],
      [1, '#2c3648'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(8,14,26,0.9)';
    g.lineWidth = 2;
    g.stroke();
    // snow caps on base
    for (let i = 0; i < 6; i++) {
      ellipse(g, 30 + i * 23, 93 + (i % 2), 11, 4.5, 'rgba(255,255,255,0.92)');
    }
    // pillars (cylinder shading)
    for (const px of [8, 144]) {
      rr(g, px, 22, 24, 76, 8);
      g.fillStyle = linear(g, px, 22, px + 24, 98, [
        [0, pal.frameHi],
        [0.3, pal.frameMid],
        [0.7, pal.frameDark],
        [1, '#06122e'],
      ]);
      g.fill();
      g.strokeStyle = 'rgba(4,10,26,0.92)';
      g.lineWidth = 2.2;
      g.stroke();
      // pillar cap
      rr(g, px - 3, 18, 30, 12, 5);
      g.fillStyle = linear(g, px - 3, 18, px + 27, 30, [
        [0, pal.frameHi],
        [0.5, pal.frameMid],
        [1, pal.frameDark],
      ]);
      g.fill();
      g.stroke();
      // bolts
      for (let b = 0; b < 3; b++) {
        ellipse(g, px + 12, 42 + b * 16, 2, 2, 'rgba(4,10,26,0.8)');
        ellipse(g, px + 11.2, 41.2 + b * 16, 1, 1, 'rgba(255,255,255,0.65)');
      }
    }
    // arch beam
    rr(g, 8, 6, 160, 32, 13);
    g.fillStyle = linear(g, 8, 6, 168, 38, [
      [0, pal.frameHi],
      [0.3, pal.frameMid],
      [0.72, pal.frameDark],
      [1, '#06122e'],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(4,10,26,0.95)';
    g.lineWidth = 2.4;
    g.stroke();
    // arch top highlight + snow
    g.beginPath();
    g.moveTo(18, 12);
    g.quadraticCurveTo(88, 5, 158, 12);
    g.strokeStyle = 'rgba(255,255,255,0.62)';
    g.lineWidth = 3;
    g.stroke();
    for (let i = 0; i < 7; i++) {
      ellipse(
        g,
        18 + i * 22,
        8 + Math.sin(i * 1.7) * 1.6,
        12,
        5,
        'rgba(255,255,255,0.95)',
      );
    }
    // inner glowing portal panel
    rr(g, 32, 28, 112, 68, 11);
    g.fillStyle = radial(g, 88, 58, 4, 88, 62, 74, [
      [0, pal.innerA],
      [0.32, pal.innerB],
      [0.7, pal.innerC],
      [1, pal.innerD],
    ]);
    g.fill();
    g.strokeStyle = 'rgba(4,10,26,0.9)';
    g.lineWidth = 2.4;
    g.stroke();
    // panel gloss diagonal band
    g.save();
    rr(g, 32, 28, 112, 68, 11);
    g.clip();
    g.fillStyle = 'rgba(255,255,255,0.2)';
    g.beginPath();
    g.moveTo(40, 28);
    g.lineTo(70, 28);
    g.lineTo(48, 96);
    g.lineTo(32, 96);
    g.lineTo(32, 40);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.1)';
    g.beginPath();
    g.moveTo(80, 28);
    g.lineTo(92, 28);
    g.lineTo(70, 96);
    g.lineTo(58, 96);
    g.closePath();
    g.fill();
    g.restore();
    // inner thin frame line
    rr(g, 38, 34, 100, 56, 8);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1.6;
    g.stroke();
    // main label
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const fs = blue ? 46 : 40;
    g.font = `900 ${fs}px "Arial Black", "Noto Sans SC", Impact, sans-serif`;
    g.lineJoin = 'round';
    g.shadowColor = 'rgba(0,0,0,0.55)';
    g.shadowBlur = 6;
    g.shadowOffsetY = 3;
    g.strokeStyle = pal.stroke;
    g.lineWidth = 9;
    g.strokeText(label, 88, 60);
    g.shadowColor = 'transparent';
    g.fillStyle = linear(g, 0, 34, 0, 84, [
      [0, pal.textA],
      [0.55, pal.textB],
      [1, pal.textB],
    ]);
    g.fillText(label, 88, 60);
    // label top gloss
    g.globalAlpha = 0.35;
    g.fillStyle = '#ffffff';
    g.fillText(label, 88, 58);
    g.globalAlpha = 1;
    // small caption
    g.font = '800 12px "Noto Sans SC", "PingFang SC", sans-serif';
    g.lineWidth = 3.5;
    g.strokeStyle = pal.stroke;
    g.strokeText(cap, 88, 88);
    g.fillStyle = pal.cap;
    g.fillText(cap, 88, 88);
    g.restore();
    // outer rim light
    rr(g, 8, 6, 160, 32, 13);
    g.strokeStyle = 'rgba(255,255,255,0.2)';
    g.lineWidth = 1.4;
    g.stroke();
  });
}

/* ---------------------------------- glows ---------------------------------- */

function makeGlow(r: number, g2: number, b: number): Sprite {
  return sprite(128, 128, 1, (g) => {
    g.fillStyle = radial(g, 64, 64, 2, 64, 64, 64, [
      [0, `rgba(255,255,255,${Math.min(1, (r + g2 + b) / 380 + 0.45)})`],
      [0.25, `rgba(${r},${g2},${b},0.65)`],
      [0.6, `rgba(${r},${g2},${b},0.22)`],
      [1, `rgba(${r},${g2},${b},0)`],
    ]);
    g.fillRect(0, 0, 128, 128);
  });
}

function makeFoam(): Sprite {
  return sprite(320, 64, 1.5, (g) => {
    const rng = mulberry(7);
    // base froth line
    for (let i = 0; i < 46; i++) {
      const x = rng() * 320;
      const y = 34 + rng() * 20;
      const r = 7 + rng() * 11;
      ellipse(g, x, y, r, r * 0.8, radial(g, x - r * 0.3, y - r * 0.4, 1, x, y, r * 1.2, [
        [0, 'rgba(255,255,255,1)'],
        [0.5, 'rgba(198,243,255,0.95)'],
        [0.85, 'rgba(96,190,255,0.85)'],
        [1, 'rgba(30,100,220,0)'],
      ]));
    }
    // spikes bursting upward into the horde
    for (let i = 0; i < 34; i++) {
      const x = rng() * 320;
      const h = 10 + rng() * 26;
      const w = 4 + rng() * 5;
      g.beginPath();
      g.moveTo(x - w, 42);
      g.quadraticCurveTo(x - w * 0.3, 42 - h * 0.6, x + (rng() - 0.5) * 8, 42 - h);
      g.quadraticCurveTo(x + w * 0.5, 42 - h * 0.5, x + w, 42);
      g.closePath();
      g.fillStyle = linear(g, x, 42 - h, x, 42, [
        [0, 'rgba(255,246,250,0.95)'],
        [0.5, 'rgba(255,196,226,0.9)'],
        [1, 'rgba(190,238,255,0.95)'],
      ]);
      g.fill();
    }
    // debris specks
    for (let i = 0; i < 26; i++) {
      const x = rng() * 320;
      const y = 4 + rng() * 34;
      const r = 1.2 + rng() * 2.4;
      ellipse(g, x, y, r, r, rng() > 0.5 ? 'rgba(255,225,238,0.95)' : 'rgba(214,244,255,0.95)');
    }
    // bottom blue shadow blend
    g.fillStyle = linear(g, 0, 44, 0, 64, [
      [0, 'rgba(20,70,180,0)'],
      [1, 'rgba(10,42,120,0.85)'],
    ]);
    g.fillRect(0, 44, 320, 20);
  });
}

/* ---------------------------------- horde ---------------------------------- */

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

function makeHordeTile(seed: number): Sprite {
  return sprite(170, 170, 1.5, (g) => {
    const rng = mulberry(seed * 991 + 17);
    const cols = 12;
    const rows = 12;
    const cell = 170 / cols;
    const units: { x: number; y: number; kind: number; s: number }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rng() < 0.06) continue;
        units.push({
          x: cell * (c + 0.5) + (rng() - 0.5) * cell * 0.62 + (r % 2 ? cell * 0.22 : 0),
          y: cell * (r + 0.5) + (rng() - 0.5) * cell * 0.55,
          kind: rng() < 0.06 ? 2 : rng() < 0.2 ? 1 : 0,
          s: 0.85 + rng() * 0.35,
        });
      }
    }
    units.sort((a, b) => a.y - b.y);
    for (const u of units) {
      const { x, y, kind, s } = u;
      // soft shadow under unit
      ellipse(g, x + 1.5, y + 4.2 * s, 5.6 * s, 2.4 * s, 'rgba(24,2,2,0.42)');
      const base =
        kind === 2
          ? ['#ff9a62', '#c9261d', '#560d10', '#ffd76b']
          : kind === 1
            ? ['#ff7e4d', '#e03a24', '#7c1212', '#ffe36a']
            : ['#f05a3a', '#c6281f', '#70100f', '#ffd76a'];
      // body
      g.beginPath();
      g.ellipse(x, y + 1.5 * s, 5 * s, 5.6 * s, 0, 0, Math.PI * 2);
      g.fillStyle = linear(g, x - 4 * s, y - 4 * s, x + 4 * s, y + 6 * s, [
        [0, base[0]],
        [0.45, base[1]],
        [1, base[2]],
      ]);
      g.fill();
      // head
      ellipse(g, x, y - 4.6 * s, 3.7 * s, 3.6 * s, radial(g, x - 1.2 * s, y - 5.8 * s, 0.4, x, y - 4.6 * s, 5.2 * s, [
        [0, '#ffcf9f'],
        [0.45, kind === 2 ? '#e8482c' : '#ec4a2c'],
        [1, base[2]],
      ]));
      // eyes
      if (kind === 2) {
        ellipse(g, x - 1.4 * s, y - 5 * s, 0.95 * s, 0.85 * s, '#ffe36a');
        ellipse(g, x + 1.4 * s, y - 5 * s, 0.95 * s, 0.85 * s, '#ffe36a');
        // horns
        g.fillStyle = '#e8d6bc';
        g.beginPath();
        g.moveTo(x - 3 * s, y - 7.4 * s);
        g.lineTo(x - 5.2 * s, y - 11.4 * s);
        g.lineTo(x - 1.6 * s, y - 8.2 * s);
        g.closePath();
        g.fill();
        g.beginPath();
        g.moveTo(x + 3 * s, y - 7.4 * s);
        g.lineTo(x + 5.2 * s, y - 11.4 * s);
        g.lineTo(x + 1.6 * s, y - 8.2 * s);
        g.closePath();
        g.fill();
      } else if (rng() < 0.5) {
        ellipse(g, x - 1.2 * s, y - 4.8 * s, 0.7 * s, 0.6 * s, base[3]);
        ellipse(g, x + 1.2 * s, y - 4.8 * s, 0.7 * s, 0.6 * s, base[3]);
      }
      // top-left light
      ellipse(g, x - 1.6 * s, y - 1 * s, 2.4 * s, 1.4 * s, 'rgba(255,214,180,0.45)', -0.5);
    }
  });
}

/* ---------------------------------- sprites -------------------------------- */

export interface Sprites {
  redEnemy: Sprite;
  redElite: Sprite;
  beads: Sprite[];
  soldiers: Sprite[];
  tank: Sprite;
  mech: Sprite;
  gunner: Sprite;
  bossBody: Sprite;
  bossBodyFlash: Sprite;
  bossArm: Sprite;
  bossArmFlash: Sprite;
  gateBlue: Sprite;
  gateYellow: Sprite;
  glowBlue: Sprite;
  glowYellow: Sprite;
  glowWhite: Sprite;
  foam: Sprite;
  hordeTiles: Sprite[];
}

export function buildSprites(_L: Layout): Sprites {
  const bossBody = makeBossBody();
  const bossArm = makeBossArm();
  return {
    redEnemy: makeRedEnemy(),
    redElite: makeRedElite(),
    beads: [
      makeBead({ light: '#f4fdff', mid: '#67d6ff', main: '#1d74e6', dark: '#0a2f86', rim: '#a9efff' }),
      makeBead({ light: '#caf1ff', mid: '#4fb6ff', main: '#1a58cf', dark: '#081f61', rim: '#8fe2ff' }),
      makeBead({ light: '#90d4ff', mid: '#2f86f0', main: '#1240a8', dark: '#061744', rim: '#6fc6ff' }),
      makeBead({ light: '#60b4ec', mid: '#1f63cf', main: '#0c2c7f', dark: '#04102e', rim: '#4f9ee0' }),
    ],
    soldiers: [makeSoldier(0), makeSoldier(1)],
    tank: makeTank(),
    mech: makeMech(),
    gunner: makeGunner(),
    bossBody,
    bossBodyFlash: whiteVariant(bossBody, 0.86),
    bossArm,
    bossArmFlash: whiteVariant(bossArm, 0.86),
    gateBlue: makeGate('blue'),
    gateYellow: makeGate('yellow'),
    glowBlue: makeGlow(70, 170, 255),
    glowYellow: makeGlow(255, 205, 70),
    glowWhite: makeGlow(220, 240, 255),
    foam: makeFoam(),
    hordeTiles: [makeHordeTile(1), makeHordeTile(2), makeHordeTile(3)],
  };
}

/** Compose the full red horde sheet (W x 0.62H) from tiles. */
export function buildHorde(L: Layout, tiles: Sprite[]): HTMLCanvasElement {
  const W = L.W;
  const HH = Math.round(L.H * 0.62);
  const ss = 1.2;
  const c = makeCanvas(W * ss, HH * ss);
  const g = c.getContext('2d')!;
  g.scale(ss, ss);
  const rng = mulberry(4242);
  // base gradient
  g.fillStyle = linear(g, 0, 0, 0, HH, [
    [0, '#2b0505'],
    [0.3, '#440808'],
    [0.62, '#600c0a'],
    [0.85, '#7a100c'],
    [1, '#93160f'],
  ]);
  g.fillRect(0, 0, W, HH);
  // tile patchwork
  const TS = 170;
  const cols = Math.ceil(W / TS) + 1;
  const rows = Math.ceil(HH / TS) + 1;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const tile = tiles[Math.floor(rng() * tiles.length)];
      const x = col * TS - TS * 0.5 + (r % 2 ? TS * 0.35 : 0) + (rng() - 0.5) * 16;
      const y = r * TS - 8 + (rng() - 0.5) * 8;
      g.save();
      g.translate(x, y);
      if (rng() < 0.5) {
        g.translate(TS, 0);
        g.scale(-1, 1);
      }
      g.drawImage(tile.c, 0, 0, TS, TS);
      g.restore();
    }
  }
  // depth darkening toward very top (fog over the far horde)
  g.fillStyle = linear(g, 0, 0, 0, HH * 0.4, [
    [0, 'rgba(14,2,5,0.82)'],
    [0.5, 'rgba(18,2,4,0.4)'],
    [1, 'rgba(18,2,4,0)'],
  ]);
  g.fillRect(0, 0, W, HH * 0.4);
  // side darkening for volume
  g.fillStyle = linear(g, 0, 0, W, 0, [
    [0, 'rgba(10,1,3,0.55)'],
    [0.18, 'rgba(10,1,3,0)'],
    [0.82, 'rgba(10,1,3,0)'],
    [1, 'rgba(10,1,3,0.55)'],
  ]);
  g.fillRect(0, 0, W, HH);
  // warm ember glows deep in the horde
  for (let i = 0; i < 8; i++) {
    const ex = rng() * W;
    const ey = HH * (0.15 + rng() * 0.65);
    const er = 110 + rng() * 130;
    g.fillStyle = radial(g, ex, ey, 0, ex, ey, er, [
      [0, 'rgba(255,120,40,0.2)'],
      [0.5, 'rgba(255,80,24,0.09)'],
      [1, 'rgba(255,80,24,0)'],
    ]);
    g.fillRect(ex - er, ey - er, er * 2, er * 2);
  }
  // front darkening near contact line
  g.fillStyle = linear(g, 0, HH * 0.8, 0, HH, [
    [0, 'rgba(26,2,2,0)'],
    [0.7, 'rgba(26,2,2,0.3)'],
    [1, 'rgba(18,1,1,0.58)'],
  ]);
  g.fillRect(0, HH * 0.8, W, HH * 0.2);
  return c;
}

/** Vignette overlay, baked small. */
export function buildVignette(L: Layout): HTMLCanvasElement {
  const W = L.W;
  const H = L.H;
  const s = 0.38;
  const c = makeCanvas(W * s, H * s);
  const g = c.getContext('2d')!;
  g.scale(s, s);
  const gr = g.createRadialGradient(W / 2, H * 0.5, H * 0.24, W / 2, H * 0.5, H * 0.72);
  gr.addColorStop(0, 'rgba(4,8,22,0)');
  gr.addColorStop(0.62, 'rgba(4,8,22,0.12)');
  gr.addColorStop(0.86, 'rgba(3,6,18,0.4)');
  gr.addColorStop(1, 'rgba(2,4,12,0.66)');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  // top & bottom cinematic shade
  g.fillStyle = linear(g, 0, 0, 0, H * 0.14, [
    [0, 'rgba(2,4,12,0.5)'],
    [1, 'rgba(2,4,12,0)'],
  ]);
  g.fillRect(0, 0, W, H * 0.14);
  g.fillStyle = linear(g, 0, H * 0.86, 0, H, [
    [0, 'rgba(2,4,12,0)'],
    [1, 'rgba(2,4,12,0.52)'],
  ]);
  g.fillRect(0, H * 0.86, W, H * 0.14);
  return c;
}
