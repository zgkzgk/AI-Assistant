export interface Sprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

function mk(w: number, h: number, ss = 2): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * ss);
  canvas.height = Math.ceil(h * ss);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(ss, ss);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { canvas, ctx };
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function ell(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function makeGate(bgTop: string, bgMid: string, bgBot: string, label: string, strokeColor: string): Sprite {
  const w = 168;
  const h = 104;
  const { canvas, ctx } = mk(w, h);
  // drop shadow
  ctx.fillStyle = 'rgba(8, 16, 34, 0.4)';
  rr(ctx, 8, 14, w - 16, h - 18, 16);
  ctx.fill();
  // body
  const g = ctx.createLinearGradient(0, 4, 0, h - 10);
  g.addColorStop(0, bgTop);
  g.addColorStop(0.55, bgMid);
  g.addColorStop(1, bgBot);
  ctx.fillStyle = g;
  rr(ctx, 4, 4, w - 8, h - 16, 16);
  ctx.fill();
  // bevel stroke
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255,255,255,0.94)';
  rr(ctx, 6, 6, w - 12, h - 20, 14);
  ctx.stroke();
  // dark inner outline
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(7, 24, 62, 0.42)';
  rr(ctx, 11, 11, w - 22, h - 30, 10);
  ctx.stroke();
  // gloss
  const gl = ctx.createLinearGradient(0, 10, 0, 44);
  gl.addColorStop(0, 'rgba(255,255,255,0.45)');
  gl.addColorStop(1, 'rgba(255,255,255,0.02)');
  ctx.fillStyle = gl;
  rr(ctx, 13, 11, w - 26, 32, 9);
  ctx.fill();
  // bottom rim light
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  rr(ctx, 18, h - 26, w - 36, 5, 3);
  ctx.fill();
  // label
  ctx.font = '900 60px "Arial Black", Impact, "Noto Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 11;
  ctx.strokeStyle = strokeColor;
  ctx.strokeText(label, w / 2, h / 2 - 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, w / 2, h / 2 - 6);
  const hi = ctx.createLinearGradient(0, 26, 0, 72);
  hi.addColorStop(0, 'rgba(255,255,255,0.95)');
  hi.addColorStop(1, 'rgba(214, 236, 255, 0.85)');
  ctx.fillStyle = hi;
  ctx.fillText(label, w / 2, h / 2 - 6);
  return { canvas, w, h };
}

function makeBead(): Sprite {
  const w = 20;
  const h = 20;
  const { canvas, ctx } = mk(w, h);
  ctx.fillStyle = 'rgba(4, 12, 34, 0.35)';
  ell(ctx, 10, 16, 7.4, 3.2);
  ctx.fill();
  const g = ctx.createRadialGradient(6.4, 5.6, 1.5, 10, 10.4, 9.6);
  g.addColorStop(0, '#96d0ff');
  g.addColorStop(0.38, '#2f7cf2');
  g.addColorStop(0.82, '#0e3fae');
  g.addColorStop(1, '#07246e');
  ctx.fillStyle = g;
  ell(ctx, 10, 9.6, 8, 7.8);
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = '#06184a';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ell(ctx, 7, 6.2, 2.3, 1.5);
  ctx.fill();
  return { canvas, w, h };
}

function makeRedEnemy(): Sprite {
  const w = 22;
  const h = 26;
  const { canvas, ctx } = mk(w, h);
  ctx.fillStyle = 'rgba(24, 4, 8, 0.36)';
  ell(ctx, 11, 21.4, 7.6, 3.2);
  ctx.fill();
  // body
  const g = ctx.createRadialGradient(8.2, 11.4, 1.5, 11, 15, 9.4);
  g.addColorStop(0, '#ff5a52');
  g.addColorStop(0.45, '#e41f2a');
  g.addColorStop(0.86, '#9d0814');
  g.addColorStop(1, '#5e030b');
  ctx.fillStyle = g;
  rr(ctx, 4, 10, 14, 11, 5);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#4a030a';
  ctx.stroke();
  // shoulders
  ctx.fillStyle = '#c41420';
  ell(ctx, 5.2, 12.6, 3.2, 3.8);
  ctx.fill();
  ell(ctx, 16.8, 12.6, 3.2, 3.8);
  ctx.fill();
  // head / helmet
  const hg = ctx.createRadialGradient(8.8, 5.4, 1, 11, 8, 6.2);
  hg.addColorStop(0, '#ff8072');
  hg.addColorStop(0.55, '#f52c2c');
  hg.addColorStop(1, '#a90c16');
  ctx.fillStyle = hg;
  ell(ctx, 11, 8, 5.6, 5.4);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#4a030a';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ell(ctx, 9.3, 5.6, 1.6, 1.1);
  ctx.fill();
  // eyes
  ctx.fillStyle = '#2a0206';
  ell(ctx, 10.2, 11.2, 1.5, 1.2);
  ctx.fill();
  return { canvas, w, h };
}

function makeRedElite(): Sprite {
  const w = 34;
  const h = 38;
  const { canvas, ctx } = mk(w, h);
  ctx.fillStyle = 'rgba(24, 4, 8, 0.42)';
  ell(ctx, 17, 32, 12, 4.6);
  ctx.fill();
  // shoulder spikes
  ctx.fillStyle = '#f2d8c2';
  ctx.beginPath();
  ctx.moveTo(3, 18);
  ctx.lineTo(1, 8);
  ctx.lineTo(9, 14);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(31, 18);
  ctx.lineTo(33, 8);
  ctx.lineTo(25, 14);
  ctx.closePath();
  ctx.fill();
  // bulging body
  const g = ctx.createRadialGradient(12, 16, 2, 17, 22, 14);
  g.addColorStop(0, '#ff4a40');
  g.addColorStop(0.45, '#c4121e');
  g.addColorStop(0.88, '#750712');
  g.addColorStop(1, '#3f0308');
  ctx.fillStyle = g;
  rr(ctx, 5, 13, 24, 18, 8);
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#3a0107';
  ctx.stroke();
  // arms
  ctx.fillStyle = '#a80d18';
  ell(ctx, 4.6, 21, 4.6, 5.6);
  ctx.fill();
  ell(ctx, 29.4, 21, 4.6, 5.6);
  ctx.fill();
  // horns
  ctx.fillStyle = '#f7e3cd';
  ctx.beginPath();
  ctx.moveTo(9, 10);
  ctx.lineTo(7, 1.5);
  ctx.lineTo(13, 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(25, 10);
  ctx.lineTo(27, 1.5);
  ctx.lineTo(21, 8);
  ctx.closePath();
  ctx.fill();
  // head
  const hg = ctx.createRadialGradient(14, 8, 1, 17, 11, 8);
  hg.addColorStop(0, '#ff7a66');
  hg.addColorStop(0.55, '#e01b26');
  hg.addColorStop(1, '#8f0712');
  ctx.fillStyle = hg;
  ell(ctx, 17, 11.4, 7.4, 7);
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = '#3a0107';
  ctx.stroke();
  // glowing eyes
  ctx.fillStyle = '#ffe56b';
  ell(ctx, 14.2, 11.6, 1.7, 1.3);
  ctx.fill();
  ell(ctx, 19.8, 11.6, 1.7, 1.3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ell(ctx, 14.6, 7.8, 2.2, 1.4);
  ctx.fill();
  return { canvas, w, h };
}

function makeBlueFigure(pose: number): Sprite {
  const w = 28;
  const h = 34;
  const { canvas, ctx } = mk(w, h);
  ctx.fillStyle = 'rgba(4, 12, 30, 0.4)';
  ell(ctx, 14, 29.6, 8.6, 3.5);
  ctx.fill();
  // legs
  ctx.fillStyle = '#0c1f52';
  rr(ctx, 7.5, 22.5, 5.6, 8, 2.2);
  ctx.fill();
  rr(ctx, 14.9, 22.5, 5.6, 8, 2.2);
  ctx.fill();
  ctx.fillStyle = '#1b3a86';
  rr(ctx, 7.5, 22.5, 5.6, 2.4, 1.2);
  ctx.fill();
  rr(ctx, 14.9, 22.5, 5.6, 2.4, 1.2);
  ctx.fill();
  // backpack
  ctx.fillStyle = '#16274f';
  rr(ctx, pose ? 19.5 : 4.6, 13, 4.2, 8.4, 1.8);
  ctx.fill();
  // torso
  const g = ctx.createLinearGradient(0, 10, 0, 26);
  g.addColorStop(0, '#3a7dff');
  g.addColorStop(0.5, '#1c51cf');
  g.addColorStop(1, '#0a2a88');
  ctx.fillStyle = g;
  rr(ctx, 6.6, 11, 14.8, 13.4, 4.4);
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = '#071a52';
  ctx.stroke();
  // chest highlight
  ctx.fillStyle = 'rgba(140, 200, 255, 0.42)';
  rr(ctx, 9, 12.6, 10, 4.2, 2);
  ctx.fill();
  // shoulder pads
  ctx.fillStyle = '#2a63e0';
  ell(ctx, 5.6, 13.6, 3.6, 4.2);
  ctx.fill();
  ell(ctx, 22.4, 13.6, 3.6, 4.2);
  ctx.fill();
  ctx.fillStyle = '#5f9bff';
  ell(ctx, 5.2, 12.4, 1.8, 1.5);
  ctx.fill();
  ell(ctx, 22.8, 12.4, 1.8, 1.5);
  ctx.fill();
  // rifle
  ctx.save();
  ctx.translate(pose ? 13 : 15, 18.4);
  ctx.rotate(pose ? -0.42 : 0.42);
  ctx.fillStyle = '#0d1426';
  rr(ctx, -12, -1.7, 24, 3.4, 1.4);
  ctx.fill();
  ctx.fillStyle = '#33415f';
  rr(ctx, -1, -2.4, 7, 2, 1);
  ctx.fill();
  ctx.fillStyle = '#0a1020';
  rr(ctx, -3, 0.4, 3.8, 5.2, 1);
  ctx.fill();
  // hand
  ctx.fillStyle = '#d6a477';
  ell(ctx, 2.6, 1, 2.6, 2.2);
  ctx.fill();
  ctx.restore();
  // helmet
  const hg = ctx.createRadialGradient(11, 5.4, 1, 14, 8.6, 8);
  hg.addColorStop(0, '#8fc1ff');
  hg.addColorStop(0.45, '#3a86ff');
  hg.addColorStop(1, '#0e3ba8');
  ctx.fillStyle = hg;
  ell(ctx, 14, 8.4, 6.8, 6.4);
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#061a55';
  ctx.stroke();
  // visor
  ctx.fillStyle = '#0a1e4d';
  rr(ctx, 9.2, 8, 9.6, 3.2, 1.6);
  ctx.fill();
  ctx.fillStyle = '#67d8ff';
  rr(ctx, 10.4, 8.8, 5, 1.5, 0.7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ell(ctx, 11.4, 5.4, 2.2, 1.4);
  ctx.fill();
  return { canvas, w, h };
}

function makeRover(): Sprite {
  const w = 96;
  const h = 118;
  const { canvas, ctx } = mk(w, h);
  ctx.fillStyle = 'rgba(6, 12, 24, 0.36)';
  ell(ctx, 48, 105, 38, 11);
  ctx.fill();
  // tracks
  for (const tx of [8, 68]) {
    const tg = ctx.createLinearGradient(tx, 0, tx + 20, 0);
    tg.addColorStop(0, '#1b2334');
    tg.addColorStop(0.45, '#3a4660');
    tg.addColorStop(1, '#141a28');
    ctx.fillStyle = tg;
    rr(ctx, tx, 24, 20, 86, 8);
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#0a0f1a';
    ctx.stroke();
    ctx.fillStyle = '#0c111c';
    for (let i = 0; i < 8; i++) {
      rr(ctx, tx + 2.5, 31 + i * 9.6, 15, 3, 1.2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    rr(ctx, tx + 3, 28, 3.4, 78, 1.6);
    ctx.fill();
  }
  // hull
  const hg = ctx.createLinearGradient(18, 24, 78, 106);
  hg.addColorStop(0, '#5aa4ff');
  hg.addColorStop(0.4, '#2774ef');
  hg.addColorStop(1, '#0a339c');
  ctx.fillStyle = hg;
  rr(ctx, 20, 26, 56, 84, 12);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#061c5e';
  ctx.stroke();
  // front glacis
  ctx.fillStyle = 'rgba(160, 214, 255, 0.42)';
  ctx.beginPath();
  ctx.moveTo(26, 32);
  ctx.lineTo(70, 32);
  ctx.lineTo(64, 48);
  ctx.lineTo(32, 48);
  ctx.closePath();
  ctx.fill();
  // side skirts highlight
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  rr(ctx, 23, 52, 5, 50, 2.5);
  ctx.fill();
  // barrel
  const bg = ctx.createLinearGradient(42, 0, 54, 0);
  bg.addColorStop(0, '#0e2d7a');
  bg.addColorStop(0.5, '#4c95ff');
  bg.addColorStop(1, '#0b2466');
  ctx.fillStyle = bg;
  rr(ctx, 42.5, 2, 11, 44, 4);
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#061a55';
  ctx.stroke();
  ctx.fillStyle = '#9fd0ff';
  rr(ctx, 41, 1, 14, 7, 3);
  ctx.fill();
  // turret
  const tg = ctx.createRadialGradient(40, 48, 3, 48, 58, 27);
  tg.addColorStop(0, '#8ac1ff');
  tg.addColorStop(0.45, '#2f7ff5');
  tg.addColorStop(1, '#0a2f92');
  ctx.fillStyle = tg;
  ell(ctx, 48, 58, 22, 21);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#061c5e';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ell(ctx, 41, 49, 9, 5.4);
  ctx.fill();
  // hatch
  ctx.fillStyle = '#143f9e';
  ell(ctx, 48, 58, 9, 8.4);
  ctx.fill();
  ctx.strokeStyle = '#5f9fff';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#8fc4ff';
  ell(ctx, 48, 55.6, 3.4, 2);
  ctx.fill();
  // rear lights
  ctx.fillStyle = '#ffdf6b';
  ell(ctx, 28, 102, 2.6, 2);
  ctx.fill();
  ell(ctx, 68, 102, 2.6, 2);
  ctx.fill();
  return { canvas, w, h };
}

function makeLeftHero(): Sprite {
  const w = 100;
  const h = 128;
  const { canvas, ctx } = mk(w, h);
  ctx.fillStyle = 'rgba(8, 16, 32, 0.34)';
  ell(ctx, 50, 118, 30, 8.5);
  ctx.fill();
  // legs
  const lg = ctx.createLinearGradient(0, 78, 0, 118);
  lg.addColorStop(0, '#2a58c8');
  lg.addColorStop(1, '#0d2468');
  ctx.fillStyle = lg;
  rr(ctx, 30, 80, 16, 34, 5);
  ctx.fill();
  rr(ctx, 54, 80, 16, 34, 5);
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#081a50';
  ctx.stroke();
  ctx.fillStyle = '#cfe4ff';
  rr(ctx, 27, 108, 22, 9, 3.5);
  ctx.fill();
  rr(ctx, 51, 108, 22, 9, 3.5);
  ctx.fill();
  ctx.strokeStyle = '#0a1d52';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // arm cannon (right side, pointing up-right)
  ctx.save();
  ctx.translate(76, 54);
  ctx.rotate(0.28);
  ctx.fillStyle = '#16357f';
  rr(ctx, -7, -24, 15, 44, 6);
  ctx.fill();
  ctx.strokeStyle = '#071640';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#63a6ff';
  rr(ctx, -5, -22, 5, 36, 2.5);
  ctx.fill();
  ctx.fillStyle = '#c9e6ff';
  rr(ctx, -8, -30, 17, 9, 4);
  ctx.fill();
  ctx.fillStyle = '#54d6ff';
  ell(ctx, 0.5, -29, 4.6, 2.4);
  ctx.fill();
  ctx.restore();
  // torso armor
  const tg = ctx.createLinearGradient(20, 38, 80, 84);
  tg.addColorStop(0, '#e9f3ff');
  tg.addColorStop(0.5, '#9cc2f5');
  tg.addColorStop(1, '#2a5dc9');
  ctx.fillStyle = tg;
  rr(ctx, 24, 40, 52, 46, 14);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#0a1e58';
  ctx.stroke();
  // chest core
  ctx.fillStyle = '#12357f';
  rr(ctx, 36, 50, 28, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#49d6ff';
  ell(ctx, 50, 62, 8, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ell(ctx, 47.6, 59.4, 3, 2.2);
  ctx.fill();
  // left arm
  ctx.fillStyle = '#2b60d2';
  rr(ctx, 12, 46, 15, 34, 7);
  ctx.fill();
  ctx.strokeStyle = '#0a1e58';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#d9eaff';
  ell(ctx, 19, 82, 8, 7);
  ctx.fill();
  ctx.stroke();
  // shoulders
  ctx.fillStyle = '#3f7bf0';
  ell(ctx, 20, 42, 15, 11);
  ctx.fill();
  ctx.strokeStyle = '#0a1e58';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#d9eaff';
  ell(ctx, 74, 42, 14, 11);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd447';
  rr(ctx, 62, 38, 15, 5, 2.5);
  ctx.fill();
  // head
  ctx.fillStyle = '#eaf4ff';
  rr(ctx, 37, 17, 26, 24, 9);
  ctx.fill();
  ctx.strokeStyle = '#0a1e58';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#0c2a70';
  rr(ctx, 41, 25, 18, 9, 4.5);
  ctx.fill();
  ctx.fillStyle = '#5fe4ff';
  rr(ctx, 43, 27.4, 11, 4, 2);
  ctx.fill();
  ctx.fillStyle = '#3f7bf0';
  rr(ctx, 45, 11, 10, 8, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd447';
  ell(ctx, 50, 10, 4, 3);
  ctx.fill();
  return { canvas, w, h };
}

function makeRightHero(): Sprite {
  const w = 168;
  const h = 212;
  const { canvas, ctx } = mk(w, h);
  ctx.fillStyle = 'rgba(8, 14, 26, 0.36)';
  ell(ctx, 88, 200, 62, 10);
  ctx.fill();
  // legs
  const pg = ctx.createLinearGradient(0, 132, 0, 198);
  pg.addColorStop(0, '#39414f');
  pg.addColorStop(1, '#191f2b');
  ctx.fillStyle = pg;
  rr(ctx, 56, 130, 27, 62, 9);
  ctx.fill();
  rr(ctx, 90, 130, 27, 62, 9);
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#0a0f18';
  ctx.stroke();
  // boots
  ctx.fillStyle = '#20262f';
  rr(ctx, 48, 184, 38, 15, 6);
  ctx.fill();
  rr(ctx, 88, 184, 38, 15, 6);
  ctx.fill();
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, 54, 187, 24, 4, 2);
  ctx.fill();
  rr(ctx, 94, 187, 24, 4, 2);
  ctx.fill();
  // torso (broad armored vest)
  const tg = ctx.createLinearGradient(36, 70, 132, 142);
  tg.addColorStop(0, '#545d6e');
  tg.addColorStop(0.45, '#2f3644');
  tg.addColorStop(1, '#151a24');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(46, 76);
  ctx.quadraticCurveTo(86, 60, 126, 76);
  ctx.lineTo(114, 142);
  ctx.quadraticCurveTo(86, 150, 58, 142);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#0a0f18';
  ctx.stroke();
  // chest plate highlight
  ctx.fillStyle = 'rgba(160, 194, 236, 0.35)';
  ctx.beginPath();
  ctx.moveTo(66, 80);
  ctx.lineTo(106, 80);
  ctx.lineTo(100, 110);
  ctx.lineTo(72, 110);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8fb2e0';
  ell(ctx, 86, 94, 10, 9);
  ctx.fill();
  ctx.fillStyle = '#d8ecff';
  ell(ctx, 84, 91, 4, 3);
  ctx.fill();
  // belt
  ctx.fillStyle = '#5a452c';
  rr(ctx, 56, 136, 62, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#d7b25c';
  rr(ctx, 78, 134, 16, 16, 4);
  ctx.fill();
  // right arm (viewer right) flexed
  const ag = ctx.createLinearGradient(118, 84, 154, 168);
  ag.addColorStop(0, '#e8b184');
  ag.addColorStop(0.6, '#c98a58');
  ag.addColorStop(1, '#9a6238');
  ctx.fillStyle = ag;
  ctx.beginPath();
  ctx.moveTo(124, 84);
  ctx.quadraticCurveTo(152, 88, 152, 122);
  ctx.quadraticCurveTo(152, 158, 136, 168);
  ctx.lineTo(116, 158);
  ctx.quadraticCurveTo(132, 132, 122, 112);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#3a2313';
  ctx.stroke();
  ctx.fillStyle = '#d9a074';
  ell(ctx, 130, 166, 17, 15);
  ctx.fill();
  ctx.strokeStyle = '#3a2313';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ell(ctx, 145, 104, 3.5, 12);
  ctx.fill();
  // left arm holding minigun
  ctx.beginPath();
  ctx.moveTo(50, 84);
  ctx.quadraticCurveTo(22, 92, 26, 126);
  ctx.quadraticCurveTo(30, 150, 48, 156);
  ctx.lineTo(66, 142);
  ctx.quadraticCurveTo(46, 128, 48, 110);
  ctx.closePath();
  ctx.fillStyle = ag;
  ctx.fill();
  ctx.strokeStyle = '#3a2313';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ell(ctx, 34, 108, 3.2, 11);
  ctx.fill();
  // minigun (pointing down-left)
  ctx.save();
  ctx.translate(48, 156);
  ctx.rotate(0.62);
  // ammo box
  ctx.fillStyle = '#2c3442';
  rr(ctx, -6, -14, 22, 26, 5);
  ctx.fill();
  ctx.strokeStyle = '#0b0f17';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#e2b23c';
  for (let i = 0; i < 5; i++) {
    ell(ctx, 0 + i * 3.8, -24 + (i % 2) * 3, 2.4, 3.4);
    ctx.fill();
  }
  // barrels
  const bg = ctx.createLinearGradient(0, -34, 0, 34);
  bg.addColorStop(0, '#69758a');
  bg.addColorStop(0.5, '#2c3544');
  bg.addColorStop(1, '#121821');
  ctx.fillStyle = bg;
  rr(ctx, -52, -20, 52, 40, 12);
  ctx.fill();
  ctx.strokeStyle = '#090d15';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // barrel lines & rings
  ctx.strokeStyle = '#8e9cb4';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-48, -14 + i * 9.4);
    ctx.lineTo(-2, -14 + i * 9.4);
    ctx.stroke();
  }
  ctx.fillStyle = '#4b566a';
  rr(ctx, -14, -23, 7, 46, 3);
  ctx.fill();
  rr(ctx, -38, -22, 6, 44, 2.5);
  ctx.fill();
  // muzzle
  ctx.fillStyle = '#1b2029';
  rr(ctx, -58, -16, 9, 32, 3);
  ctx.fill();
  ctx.fillStyle = '#9aa8c0';
  ell(ctx, -54, 0, 3, 12);
  ctx.fill();
  ctx.restore();
  // hand on gun
  ctx.fillStyle = '#d9a074';
  ell(ctx, 48, 154, 13, 12);
  ctx.fill();
  ctx.strokeStyle = '#3a2313';
  ctx.lineWidth = 2;
  ctx.stroke();
  // head (bald, goatee, stern)
  const hg = ctx.createRadialGradient(76, 38, 4, 86, 50, 34);
  hg.addColorStop(0, '#f2c095');
  hg.addColorStop(0.55, '#d69a68');
  hg.addColorStop(1, '#a56c3e');
  ctx.fillStyle = hg;
  ell(ctx, 86, 48, 26, 29);
  ctx.fill();
  ctx.strokeStyle = '#3a2313';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // ears
  ctx.fillStyle = '#d69a68';
  ell(ctx, 60, 50, 5, 8);
  ctx.fill();
  ell(ctx, 112, 50, 5, 8);
  ctx.fill();
  ctx.stroke();
  // head top highlight
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ell(ctx, 78, 30, 11, 6);
  ctx.fill();
  // brows & eyes
  ctx.strokeStyle = '#5a3418';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(68, 44);
  ctx.lineTo(84, 50);
  ctx.moveTo(104, 44);
  ctx.lineTo(88, 50);
  ctx.stroke();
  ctx.fillStyle = '#1c1410';
  ell(ctx, 77, 54, 3.4, 2.8);
  ctx.fill();
  ell(ctx, 95, 54, 3.4, 2.8);
  ctx.fill();
  // nose
  ctx.fillStyle = '#b97c4c';
  ell(ctx, 86, 62, 5.4, 4.4);
  ctx.fill();
  // goatee
  ctx.fillStyle = '#2a2019';
  ctx.beginPath();
  ctx.moveTo(72, 72);
  ctx.quadraticCurveTo(86, 66, 100, 72);
  ctx.quadraticCurveTo(96, 88, 86, 90);
  ctx.quadraticCurveTo(76, 88, 72, 72);
  ctx.closePath();
  ctx.fill();
  // forehead scar
  ctx.strokeStyle = '#a8613c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 28);
  ctx.lineTo(102, 42);
  ctx.stroke();
  return { canvas, w, h };
}

function makeBoss(): Sprite {
  const w = 280;
  const h = 262;
  const { canvas, ctx } = mk(w, h, 3);
  ctx.fillStyle = 'rgba(8, 8, 14, 0.4)';
  ell(ctx, 140, 246, 104, 17);
  ctx.fill();
  // legs
  const lg = ctx.createLinearGradient(0, 188, 0, 244);
  lg.addColorStop(0, '#333b48');
  lg.addColorStop(1, '#12161e');
  ctx.fillStyle = lg;
  rr(ctx, 78, 186, 54, 58, 14);
  ctx.fill();
  rr(ctx, 148, 186, 54, 58, 14);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#080b11';
  ctx.stroke();
  // boots
  ctx.fillStyle = '#232933';
  rr(ctx, 68, 228, 68, 22, 9);
  ctx.fill();
  rr(ctx, 144, 228, 68, 22, 9);
  ctx.fill();
  ctx.strokeStyle = '#07090e';
  ctx.stroke();
  // arms (huge)
  const ag = ctx.createLinearGradient(18, 110, 90, 232);
  ag.addColorStop(0, '#f0bd90');
  ag.addColorStop(0.55, '#cf9360');
  ag.addColorStop(1, '#986236');
  ctx.fillStyle = ag;
  ctx.beginPath();
  ctx.moveTo(84, 94);
  ctx.quadraticCurveTo(24, 96, 20, 156);
  ctx.quadraticCurveTo(16, 206, 42, 224);
  ctx.lineTo(78, 210);
  ctx.quadraticCurveTo(54, 190, 68, 150);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = '#3a2416';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(196, 94);
  ctx.quadraticCurveTo(256, 96, 260, 156);
  ctx.quadraticCurveTo(264, 206, 238, 224);
  ctx.lineTo(202, 210);
  ctx.quadraticCurveTo(226, 190, 212, 150);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // arm highlights
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ell(ctx, 34, 140, 7, 26);
  ctx.fill();
  ell(ctx, 246, 140, 7, 26);
  ctx.fill();
  // bracers
  ctx.fillStyle = '#3a3027';
  rr(ctx, 26, 196, 54, 22, 8);
  ctx.fill();
  rr(ctx, 200, 196, 54, 22, 8);
  ctx.fill();
  ctx.strokeStyle = '#140f0a';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = '#c9a24a';
  for (let i = 0; i < 3; i++) {
    ell(ctx, 38 + i * 15, 205, 4, 4);
    ctx.fill();
    ell(ctx, 212 + i * 15, 205, 4, 4);
    ctx.fill();
  }
  // fists
  ctx.fillStyle = '#d79a66';
  ell(ctx, 52, 222, 27, 24);
  ctx.fill();
  ctx.strokeStyle = '#3a2416';
  ctx.lineWidth = 3;
  ctx.stroke();
  ell(ctx, 228, 222, 27, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ell(ctx, 46, 214, 9, 6);
  ctx.fill();
  ell(ctx, 222, 214, 9, 6);
  ctx.fill();
  // torso / vest
  const tg = ctx.createLinearGradient(70, 84, 210, 206);
  tg.addColorStop(0, '#6a5a44');
  tg.addColorStop(0.45, '#463a2b');
  tg.addColorStop(1, '#231c14');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(84, 88);
  ctx.quadraticCurveTo(140, 66, 196, 88);
  ctx.lineTo(182, 192);
  ctx.quadraticCurveTo(140, 204, 98, 192);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = '#140f0a';
  ctx.stroke();
  // chest straps
  ctx.strokeStyle = '#1c1610';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(104, 96);
  ctx.lineTo(176, 186);
  ctx.moveTo(176, 96);
  ctx.lineTo(104, 186);
  ctx.stroke();
  ctx.strokeStyle = '#7d6a50';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(104, 96);
  ctx.lineTo(176, 186);
  ctx.stroke();
  // belt
  ctx.fillStyle = '#2d2318';
  rr(ctx, 96, 176, 88, 20, 8);
  ctx.fill();
  ctx.strokeStyle = '#0f0b07';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = '#d8b055';
  rr(ctx, 126, 174, 28, 24, 6);
  ctx.fill();
  ctx.strokeStyle = '#6c5018';
  ctx.lineWidth = 2;
  ctx.stroke();
  // fur collar
  ctx.fillStyle = '#e9e0cf';
  const puffs: [number, number, number][] = [
    [80, 86, 26], [104, 76, 28], [132, 72, 28], [160, 74, 28], [186, 82, 27], [202, 94, 24],
    [70, 100, 22], [210, 106, 22],
  ];
  for (const [px, py, pr] of puffs) {
    ell(ctx, px, py, pr, pr * 0.86);
    ctx.fill();
  }
  ctx.strokeStyle = '#9c9a92';
  ctx.lineWidth = 2.4;
  for (const [px, py, pr] of puffs) {
    ell(ctx, px, py, pr, pr * 0.86);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [px, py, pr] of puffs) {
    ell(ctx, px - pr * 0.25, py - pr * 0.3, pr * 0.42, pr * 0.3);
    ctx.fill();
  }
  // shoulder plates
  ctx.fillStyle = '#3b332a';
  ell(ctx, 62, 112, 26, 20);
  ctx.fill();
  ctx.strokeStyle = '#120e0a';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ell(ctx, 218, 112, 26, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c9a24a';
  ell(ctx, 62, 110, 7, 7);
  ctx.fill();
  ell(ctx, 218, 110, 7, 7);
  ctx.fill();
  // head
  const hg = ctx.createRadialGradient(126, 44, 5, 140, 58, 40);
  hg.addColorStop(0, '#f6c79b');
  hg.addColorStop(0.55, '#d99c69');
  hg.addColorStop(1, '#a2673a');
  ctx.fillStyle = hg;
  ell(ctx, 140, 58, 34, 36);
  ctx.fill();
  ctx.strokeStyle = '#3a2416';
  ctx.lineWidth = 3;
  ctx.stroke();
  // ears
  ctx.fillStyle = '#d99c69';
  ell(ctx, 104, 60, 7, 10);
  ctx.fill();
  ell(ctx, 176, 60, 7, 10);
  ctx.fill();
  ctx.stroke();
  // white hair (spiky mane)
  ctx.fillStyle = '#f0e8d6';
  ctx.strokeStyle = '#7d7464';
  ctx.lineWidth = 2.4;
  const hair: [number, number, number, number][] = [
    [112, 30, 14, 18], [126, 22, 15, 20], [142, 18, 16, 22], [158, 22, 15, 20], [172, 32, 14, 18],
    [102, 42, 12, 15], [182, 44, 12, 15],
  ];
  for (const [hx, hy, hrx, hry] of hair) {
    ell(ctx, hx, hy, hrx, hry);
    ctx.fill();
    ctx.stroke();
  }
  // hair tufts
  ctx.beginPath();
  ctx.moveTo(118, 22);
  ctx.lineTo(112, 4);
  ctx.lineTo(130, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(146, 14);
  ctx.lineTo(150, -2);
  ctx.lineTo(160, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(166, 24);
  ctx.lineTo(182, 8);
  ctx.lineTo(176, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // white beard
  ctx.fillStyle = '#f2eada';
  ctx.beginPath();
  ctx.moveTo(104, 66);
  ctx.quadraticCurveTo(106, 100, 140, 112);
  ctx.quadraticCurveTo(174, 100, 176, 66);
  ctx.quadraticCurveTo(164, 82, 140, 80);
  ctx.quadraticCurveTo(116, 82, 104, 66);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7d7464';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // mustache
  ctx.fillStyle = '#f7f1e2';
  ctx.beginPath();
  ctx.moveTo(118, 80);
  ctx.quadraticCurveTo(140, 70, 162, 80);
  ctx.quadraticCurveTo(152, 90, 140, 84);
  ctx.quadraticCurveTo(128, 90, 118, 80);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // angry brows
  ctx.strokeStyle = '#d8d5cc';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(114, 52);
  ctx.lineTo(136, 60);
  ctx.moveTo(166, 52);
  ctx.lineTo(144, 60);
  ctx.stroke();
  // glowing eyes
  ctx.fillStyle = '#ff3b2e';
  ell(ctx, 126, 64, 5, 4);
  ctx.fill();
  ell(ctx, 154, 64, 5, 4);
  ctx.fill();
  ctx.fillStyle = '#ffd0a8';
  ell(ctx, 125, 63, 1.8, 1.4);
  ctx.fill();
  ell(ctx, 153, 63, 1.8, 1.4);
  ctx.fill();
  // nose
  ctx.fillStyle = '#c58454';
  ell(ctx, 140, 72, 6.4, 5.4);
  ctx.fill();
  // face scar
  ctx.strokeStyle = '#b06c40';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(160, 34);
  ctx.lineTo(168, 54);
  ctx.stroke();
  return { canvas, w, h };
}

function makePine(): Sprite {
  const w = 76;
  const h = 116;
  const { canvas, ctx } = mk(w, h);
  ctx.fillStyle = 'rgba(40, 62, 96, 0.2)';
  ell(ctx, 40, 108, 26, 7);
  ctx.fill();
  // trunk
  ctx.fillStyle = '#4d3a2c';
  rr(ctx, 33, 84, 10, 26, 3);
  ctx.fill();
  // tiers (bottom to top)
  const tiers: [number, number, number][] = [
    [100, 34, 62],
    [80, 28, 52],
    [60, 22, 40],
    [40, 16, 28],
  ];
  for (const [ty, half, bot] of tiers) {
    ctx.fillStyle = '#1e4a3c';
    ctx.beginPath();
    ctx.moveTo(38, ty - 28);
    ctx.lineTo(38 - half, ty);
    ctx.lineTo(38 + half, ty);
    ctx.closePath();
    ctx.fill();
    // snow cap
    const grad = ctx.createLinearGradient(38, ty - 28, 38, ty);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#e6eefb');
    grad.addColorStop(0.8, 'rgba(230, 238, 251, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(38, ty - 28);
    ctx.lineTo(38 - half, ty);
    ctx.quadraticCurveTo(38 - half * 0.5, ty - 8, 38, ty - 14);
    ctx.quadraticCurveTo(38 + half * 0.5, ty - 6, 38 + half, ty);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#14332b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(38 - half, ty);
    ctx.lineTo(38 + half, ty);
    ctx.stroke();
    void bot;
  }
  return { canvas, w, h };
}

export interface Sprites {
  gateBlue: Sprite;
  gateYellow: Sprite;
  bead: Sprite;
  redEnemy: Sprite;
  redElite: Sprite;
  blueUnit: Sprite;
  soldier: Sprite;
  rover: Sprite;
  leftHero: Sprite;
  rightHero: Sprite;
  boss: Sprite;
  pine: Sprite;
}

export function buildSprites(): Sprites {
  return {
    gateBlue: makeGate('#48a9ff', '#1d7bf0', '#0a4cc2', '+1', '#062a66'),
    gateYellow: makeGate('#fff07a', '#ffd21f', '#e59b00', '+99', '#5c3a00'),
    bead: makeBead(),
    redEnemy: makeRedEnemy(),
    redElite: makeRedElite(),
    blueUnit: makeBlueFigure(0),
    soldier: makeBlueFigure(1),
    rover: makeRover(),
    leftHero: makeLeftHero(),
    rightHero: makeRightHero(),
    boss: makeBoss(),
    pine: makePine(),
  };
}
