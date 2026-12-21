import { FONT_DISPLAY } from './layout';

export interface Sprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  ax: number;
  ay: number;
  mx?: number;
  my?: number;
}

export interface GameSprites {
  gateBlue: Sprite;
  gateYellow: Sprite;
  blueUnit: Sprite;
  redUnit: Sprite;
  redElite: Sprite;
  rightHero: Sprite;
  leftHero: Sprite;
  boss: Sprite;
  rover: Sprite;
  pine: Sprite;
}

const SS = 2;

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

function lg(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: Array<[number, string]>,
) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [p, c] of stops) g.addColorStop(p, c);
  return g;
}

function rg(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  r0: number,
  x1: number,
  y1: number,
  r1: number,
  stops: Array<[number, string]>,
) {
  const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (const [p, c] of stops) g.addColorStop(p, c);
  return g;
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

function strokeFill(
  ctx: CanvasRenderingContext2D,
  fill: string | CanvasGradient,
  stroke: string | CanvasGradient,
  lw: number,
) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function makeSprite(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  anchor?: { ax: number; ay: number; mx?: number; my?: number },
): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * SS);
  canvas.height = Math.ceil(h * SS);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SS, SS);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx);
  return {
    canvas,
    w,
    h,
    ax: anchor?.ax ?? w / 2,
    ay: anchor?.ay ?? h / 2,
    mx: anchor?.mx,
    my: anchor?.my,
  };
}

/* ------------------------------------------------------------------ */
/* Gates                                                               */
/* ------------------------------------------------------------------ */

function drawGateBase(ctx: CanvasRenderingContext2D, yellow: boolean) {
  const W = 300;
  const H = 144;
  const border = yellow ? '#4a2900' : '#061a44';

  // contact shadow
  ctx.save();
  ctx.shadowColor = 'rgba(2, 8, 18, 0.5)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 8;
  rr(ctx, 16, 30, 270, 98, 20);
  ctx.fillStyle = 'rgba(3, 8, 16, 0.55)';
  ctx.fill();
  ctx.restore();

  // 3d extrusion / underside
  rr(ctx, 8, 26, 284, 104, 20);
  strokeFill(
    ctx,
    lg(ctx, 0, 106, 0, 138, yellow ? [
      [0, '#c07c0b'],
      [1, '#744300'],
    ] : [
      [0, '#0f4bb6'],
      [1, '#092c78'],
    ]),
    border,
    6,
  );

  // top face
  rr(ctx, 8, 9, 284, 106, 20);
  strokeFill(
    ctx,
    lg(ctx, 0, 9, 0, 115, yellow ? [
      [0, '#fffbe0'],
      [0.32, '#ffe95c'],
      [0.7, '#ffd12b'],
      [1, '#f0a30a'],
    ] : [
      [0, '#b4f0ff'],
      [0.3, '#5dbeff'],
      [0.7, '#2589f8'],
      [1, '#1461dc'],
    ]),
    border,
    7,
  );

  // inner bevel
  rr(ctx, 16, 17, 268, 90, 14);
  ctx.strokeStyle = yellow ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // glossy sweep
  ctx.save();
  rr(ctx, 8, 9, 284, 106, 20);
  ctx.clip();
  ctx.fillStyle = yellow ? 'rgba(255, 255, 255, 0.36)' : 'rgba(255, 255, 255, 0.3)';
  ellipse(ctx, 86, 4, 122, 34, -0.16);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 12, 44, 0.1)';
  ellipse(ctx, 248, 118, 110, 32, -0.18);
  ctx.fill();
  ctx.restore();

  // corner rivets
  const bolts: Array<[number, number]> = [
    [28, 31],
    [272, 31],
    [28, 94],
    [272, 94],
  ];
  for (const [bx, by] of bolts) {
    ellipse(ctx, bx, by, 4.2, 4.2);
    ctx.fillStyle = yellow ? 'rgba(119, 67, 0, 0.55)' : 'rgba(5, 28, 80, 0.58)';
    ctx.fill();
    ellipse(ctx, bx - 1, by - 1, 1.6, 1.6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (yellow) {
    // extruded text shadow
    ctx.font = `italic 900 76px ${FONT_DISPLAY}`;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#9f6200';
    ctx.lineWidth = 15;
    ctx.strokeText('+99', W / 2, 73);
    ctx.fillStyle = '#9f6200';
    ctx.fillText('+99', W / 2, 73);
    // main text: bright rim, dark core
    ctx.strokeStyle = '#fff2ae';
    ctx.lineWidth = 12;
    ctx.strokeText('+99', W / 2, 66);
    ctx.fillStyle = '#3b1e00';
    ctx.fillText('+99', W / 2, 66);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillText('+99', W / 2 - 1, 64);
  } else {
    ctx.font = `italic 900 86px ${FONT_DISPLAY}`;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0a2d77';
    ctx.lineWidth = 15;
    ctx.strokeText('+1', W / 2, 74);
    ctx.fillStyle = '#0a3182';
    ctx.fillText('+1', W / 2, 74);
    ctx.strokeStyle = '#07235c';
    ctx.lineWidth = 14;
    ctx.strokeText('+1', W / 2, 66);
    ctx.fillStyle = '#f8fdff';
    ctx.fillText('+1', W / 2, 66);
  }
}

/* ------------------------------------------------------------------ */
/* Units                                                               */
/* ------------------------------------------------------------------ */

function drawBlueUnit(ctx: CanvasRenderingContext2D) {
  // shadow
  ellipse(ctx, 33, 63, 17, 7);
  ctx.fillStyle = 'rgba(4, 10, 24, 0.42)';
  ctx.fill();

  // legs
  rr(ctx, 23, 44, 7, 18, 3);
  ctx.fillStyle = '#102a60';
  ctx.fill();
  rr(ctx, 34, 44, 7, 18, 3);
  ctx.fill();

  // arms
  rr(ctx, 9, 33, 10, 14, 4);
  strokeFill(ctx, '#3d8cff', '#081d4d', 2.2);
  rr(ctx, 45, 33, 10, 14, 4);
  strokeFill(ctx, '#2670e6', '#081d4d', 2.2);

  // rifle
  rr(ctx, 47, 2, 7, 39, 3);
  ctx.fillStyle = '#0b1730';
  ctx.fill();
  rr(ctx, 48, 1, 5, 8, 2);
  ctx.fillStyle = '#415f8e';
  ctx.fill();

  // torso
  rr(ctx, 17, 25, 30, 31, 12);
  strokeFill(ctx, lg(ctx, 0, 25, 0, 55, [
    [0, '#66bcff'],
    [0.5, '#2e7ff4'],
    [1, '#134bbd'],
  ]), '#081d4d', 2.6);

  // backpack
  rr(ctx, 21, 15, 22, 25, 7);
  strokeFill(ctx, lg(ctx, 0, 15, 0, 40, [
    [0, '#58a5ff'],
    [1, '#1a4bb4'],
  ]), '#081d4d', 2.4);
  rr(ctx, 26, 19, 12, 5, 2.5);
  ctx.fillStyle = 'rgba(190, 235, 255, 0.7)';
  ctx.fill();

  // shoulder highlights
  ellipse(ctx, 20, 31, 5.5, 3.4, -0.4);
  ctx.fillStyle = 'rgba(170, 225, 255, 0.55)';
  ctx.fill();

  // helmet
  ellipse(ctx, 32, 20, 14.5, 14.5);
  strokeFill(ctx, lg(ctx, 20, 7, 44, 35, [
    [0, '#f3fbff'],
    [0.45, '#b9dcff'],
    [1, '#6fa7e3'],
  ]), '#0c2a5e', 2.8);
  rr(ctx, 21, 21, 22, 6, 3);
  ctx.fillStyle = 'rgba(8, 36, 88, 0.55)';
  ctx.fill();
  ellipse(ctx, 26, 13, 6.5, 3.6, -0.55);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fill();
}

function drawRedUnit(ctx: CanvasRenderingContext2D) {
  ellipse(ctx, 33, 63, 17, 7);
  ctx.fillStyle = 'rgba(20, 5, 8, 0.4)';
  ctx.fill();

  rr(ctx, 24, 46, 7, 15, 3);
  ctx.fillStyle = '#3c0a10';
  ctx.fill();
  rr(ctx, 34, 46, 7, 15, 3);
  ctx.fill();

  rr(ctx, 25, 50, 9, 22, 3);
  ctx.fillStyle = '#1a1014';
  ctx.fill();

  rr(ctx, 9, 32, 10, 15, 4);
  strokeFill(ctx, '#d13b38', '#3d080e', 2.2);
  rr(ctx, 45, 32, 10, 15, 4);
  strokeFill(ctx, '#b02a2c', '#3d080e', 2.2);

  rr(ctx, 17, 26, 30, 28, 11);
  strokeFill(ctx, lg(ctx, 0, 26, 0, 54, [
    [0, '#ff6c5c'],
    [0.45, '#e23a39'],
    [1, '#8d1621'],
  ]), '#3d080e', 2.6);

  ellipse(ctx, 17, 31, 6.5, 5.5);
  ctx.fillStyle = '#b9262c';
  ctx.fill();
  ellipse(ctx, 47, 31, 6.5, 5.5);
  ctx.fillStyle = '#9e1d24';
  ctx.fill();

  // hood crest
  ctx.beginPath();
  ctx.moveTo(32, 1);
  ctx.quadraticCurveTo(25, 9, 22, 18);
  ctx.lineTo(42, 18);
  ctx.quadraticCurveTo(39, 9, 32, 1);
  ctx.closePath();
  strokeFill(ctx, lg(ctx, 0, 1, 0, 20, [
    [0, '#d63834'],
    [1, '#6f1018'],
  ]), '#3d080e', 2.4);

  ellipse(ctx, 32, 21, 14.6, 14.2);
  strokeFill(ctx, lg(ctx, 19, 8, 44, 35, [
    [0, '#ffad8c'],
    [0.45, '#f05246'],
    [1, '#a51b25'],
  ]), '#3d080e', 2.8);

  rr(ctx, 21, 22, 22, 6, 3);
  ctx.fillStyle = 'rgba(42, 6, 10, 0.65)';
  ctx.fill();
  ctx.fillStyle = '#ffc06b';
  ellipse(ctx, 26, 25, 2.1, 1.7);
  ctx.fill();
  ellipse(ctx, 38, 25, 2.1, 1.7);
  ctx.fill();

  ellipse(ctx, 26, 14, 6, 3.4, -0.5);
  ctx.fillStyle = 'rgba(255, 220, 200, 0.6)';
  ctx.fill();
}

function drawRedElite(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(40, 47);
  ctx.scale(1.26, 1.26);
  ctx.translate(-32, -34);
  // armor aura
  ellipse(ctx, 32, 33, 27, 30);
  ctx.fillStyle = 'rgba(255, 64, 48, 0.22)';
  ctx.fill();
  drawRedUnit(ctx);
  ctx.restore();

  // horns
  ctx.beginPath();
  ctx.moveTo(22, 13);
  ctx.quadraticCurveTo(7, 2, 5, -4);
  ctx.quadraticCurveTo(16, -2, 28, 8);
  ctx.closePath();
  strokeFill(ctx, '#f4d9b0', '#3d080e', 2.4);
  ctx.beginPath();
  ctx.moveTo(58, 13);
  ctx.quadraticCurveTo(73, 2, 75, -4);
  ctx.quadraticCurveTo(64, -2, 52, 8);
  ctx.closePath();
  strokeFill(ctx, '#e3c296', '#3d080e', 2.4);

  // shoulder plates
  rr(ctx, 4, 38, 20, 14, 6);
  strokeFill(ctx, '#3a222b', '#1c0910', 2.4);
  rr(ctx, 56, 38, 20, 14, 6);
  strokeFill(ctx, '#2f1a22', '#1c0910', 2.4);
  ellipse(ctx, 14, 43, 4, 2.6, -0.3);
  ctx.fillStyle = 'rgba(255, 130, 80, 0.6)';
  ctx.fill();
}

/* ------------------------------------------------------------------ */
/* Heroes                                                              */
/* ------------------------------------------------------------------ */

function drawLeftHero(ctx: CanvasRenderingContext2D) {
  // shadow under feet
  ellipse(ctx, 135, 246, 94, 20);
  ctx.fillStyle = 'rgba(4, 10, 22, 0.34)';
  ctx.fill();

  // side tanks
  rr(ctx, 44, 156, 18, 62, 8);
  strokeFill(ctx, lg(ctx, 44, 0, 62, 0, [
    [0, '#6f86a6'],
    [1, '#2b3d5b'],
  ]), '#101b2e', 3.6);
  rr(ctx, 208, 146, 18, 72, 8);
  strokeFill(ctx, lg(ctx, 208, 0, 226, 0, [
    [0, '#7e97b8'],
    [1, '#2d405e'],
  ]), '#101b2e', 3.6);

  // feet
  rr(ctx, 46, 214, 68, 28, 9);
  strokeFill(ctx, lg(ctx, 0, 214, 0, 242, [
    [0, '#5f7391'],
    [1, '#253550'],
  ]), '#0d1626', 4);
  rr(ctx, 156, 214, 68, 28, 9);
  strokeFill(ctx, lg(ctx, 0, 214, 0, 242, [
    [0, '#667b9a'],
    [1, '#253550'],
  ]), '#0d1626', 4);

  // chassis
  rr(ctx, 56, 178, 158, 50, 18);
  strokeFill(ctx, lg(ctx, 0, 178, 0, 228, [
    [0, '#9aabc2'],
    [0.5, '#586c88'],
    [1, '#2a3952'],
  ]), '#0d1626', 4.4);
  rr(ctx, 86, 196, 98, 14, 6);
  ctx.fillStyle = 'rgba(8, 18, 34, 0.45)';
  ctx.fill();

  // snow on feet
  for (const [sx, sy, rx, ry] of [
    [62, 218, 26, 9],
    [196, 220, 28, 9],
    [130, 234, 42, 8],
  ] as Array<[number, number, number, number]>) {
    ellipse(ctx, sx, sy, rx, ry);
    ctx.fillStyle = 'rgba(244, 250, 255, 0.92)';
    ctx.fill();
  }

  // main dome body
  rr(ctx, 68, 100, 134, 104, 44);
  strokeFill(ctx, lg(ctx, 0, 100, 0, 204, [
    [0, '#9fe0ff'],
    [0.35, '#4897f4'],
    [0.72, '#225fc9'],
    [1, '#153a8c'],
  ]), '#07193e', 5);

  // shoulder pods
  for (const px of [76, 194]) {
    ellipse(ctx, px, 122, 19, 19);
    strokeFill(ctx, lg(ctx, px - 18, 104, px + 18, 140, [
      [0, '#a6c5ee'],
      [0.5, '#4d75b4'],
      [1, '#203e73'],
    ]), '#0d1c36', 4);
    ellipse(ctx, px - 5, 115, 6, 3.6, -0.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();
  }

  // snow camo blobs
  ctx.save();
  rr(ctx, 68, 100, 134, 104, 44);
  ctx.clip();
  for (const [sx, sy, rx, ry, rot] of [
    [172, 128, 34, 13, -0.35],
    [92, 172, 34, 12, 0.25],
    [190, 182, 30, 12, -0.15],
  ] as Array<[number, number, number, number, number]>) {
    ellipse(ctx, sx, sy, rx, ry, rot);
    ctx.fillStyle = 'rgba(244, 251, 255, 0.88)';
    ctx.fill();
  }
  // gloss
  ellipse(ctx, 108, 128, 42, 18, -0.35);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.fill();
  ctx.restore();

  // visor
  rr(ctx, 94, 144, 62, 28, 13);
  strokeFill(ctx, '#0b1a33', '#05101f', 3.4);
  rr(ctx, 103, 152, 38, 10, 5);
  ctx.save();
  ctx.shadowColor = '#69efff';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#8ff5ff';
  ctx.fill();
  ctx.restore();
  ellipse(ctx, 144, 157, 4, 4);
  ctx.fillStyle = '#d6fbff';
  ctx.fill();

  // turret ring
  ellipse(ctx, 134, 100, 34, 26);
  strokeFill(ctx, lg(ctx, 0, 74, 0, 126, [
    [0, '#a8c4ea'],
    [1, '#3a5c96'],
  ]), '#0a1830', 4.2);

  // barrel group
  ctx.save();
  ctx.translate(134, 92);
  ctx.rotate(-0.62);
  rr(ctx, -8, -19, 96, 38, 12);
  strokeFill(ctx, lg(ctx, 0, -19, 0, 19, [
    [0, '#d4e3f7'],
    [0.45, '#7b96bd'],
    [1, '#31486c'],
  ]), '#0e1d35', 4.2);
  rr(ctx, 56, -23, 52, 15, 6);
  strokeFill(ctx, lg(ctx, 0, -23, 0, -8, [
    [0, '#f0f8ff'],
    [1, '#627c9f'],
  ]), '#0e1d35', 3.2);
  rr(ctx, 56, 8, 52, 15, 6);
  strokeFill(ctx, lg(ctx, 0, 8, 0, 23, [
    [0, '#d8e8fb'],
    [1, '#4b6489'],
  ]), '#0e1d35', 3.2);
  rr(ctx, 98, -26, 18, 21, 5);
  strokeFill(ctx, '#223b5d', '#081426', 3.2);
  rr(ctx, 98, 5, 18, 21, 5);
  strokeFill(ctx, '#1c3150', '#081426', 3.2);
  ellipse(ctx, 110, -15.5, 3.2, 4.4);
  ctx.fillStyle = '#79ecff';
  ctx.fill();
  ellipse(ctx, 110, 15.5, 3.2, 4.4);
  ctx.fill();
  ctx.restore();

  // snow cap
  ellipse(ctx, 112, 108, 26, 8, -0.2);
  ctx.fillStyle = 'rgba(247, 252, 255, 0.95)';
  ctx.fill();
}

function drawRightHero(ctx: CanvasRenderingContext2D) {
  // ground shadow
  ellipse(ctx, 184, 286, 122, 25);
  ctx.fillStyle = 'rgba(4, 8, 16, 0.38)';
  ctx.fill();

  /* ---- club held behind the body ---- */
  ctx.save();
  ctx.translate(286, 248);
  ctx.rotate(0.3);
  rr(ctx, -11, -170, 22, 174, 9);
  strokeFill(ctx, lg(ctx, -11, 0, 11, 0, [
    [0, '#8a6a4a'],
    [1, '#3d2a1a'],
  ]), '#1d120a', 4);
  // club head
  ctx.save();
  ctx.translate(0, -180);
  ctx.rotate(-0.22);
  rr(ctx, -36, -38, 72, 86, 28);
  strokeFill(ctx, lg(ctx, -36, -38, 36, 48, [
    [0, '#9aa3ad'],
    [0.5, '#5d6670'],
    [1, '#2c333b'],
  ]), '#12161b', 5);
  // spikes
  for (const [sx, sy, rot] of [
    [-36, -14, -0.4],
    [36, -14, 0.4],
    [-32, 24, -0.2],
    [32, 24, 0.2],
    [0, -40, 0],
  ] as Array<[number, number, number]>) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-8, 6);
    ctx.lineTo(0, -14);
    ctx.lineTo(8, 6);
    ctx.closePath();
    strokeFill(ctx, '#d5dde6', '#12161b', 3);
    ctx.restore();
  }
  rr(ctx, -26, -12, 32, 9, 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fill();
  ctx.restore();
  ctx.restore();

  /* ---- back arm (his left arm, on viewer right) ---- */
  ctx.beginPath();
  ctx.moveTo(246, 136);
  ctx.quadraticCurveTo(292, 160, 276, 206);
  ctx.strokeStyle = '#3a2619';
  ctx.lineWidth = 48;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#b9825d';
  ctx.lineWidth = 39;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(252, 134);
  ctx.quadraticCurveTo(286, 158, 274, 190);
  ctx.strokeStyle = '#dfa97f';
  ctx.lineWidth = 22;
  ctx.stroke();
  // wrist band
  ctx.save();
  ctx.translate(278, 202);
  ctx.rotate(0.35);
  rr(ctx, -25, -9, 50, 18, 6);
  strokeFill(ctx, '#272d37', '#10131a', 3.4);
  ctx.restore();

  /* ---- legs ---- */
  // left leg
  ctx.save();
  ctx.translate(148, 224);
  ctx.rotate(-0.08);
  rr(ctx, -34, -18, 68, 62, 22);
  strokeFill(ctx, lg(ctx, -34, 0, 34, 0, [
    [0, '#6a7557'],
    [0.5, '#4d5941'],
    [1, '#333c2c'],
  ]), '#12160f', 5);
  // camo blobs
  ellipse(ctx, -12, 12, 14, 8, 0.3);
  ctx.fillStyle = 'rgba(34, 42, 28, 0.7)';
  ctx.fill();
  ellipse(ctx, 16, -2, 11, 6, -0.2);
  ctx.fillStyle = 'rgba(120, 124, 86, 0.55)';
  ctx.fill();
  // knee pad
  rr(ctx, -23, 34, 46, 28, 11);
  strokeFill(ctx, '#262b26', '#0e100d', 4);
  rr(ctx, -15, 40, 16, 6, 3);
  ctx.fillStyle = 'rgba(185, 195, 175, 0.25)';
  ctx.fill();
  ctx.restore();
  // left boot
  rr(ctx, 104, 274, 82, 26, 10);
  strokeFill(ctx, lg(ctx, 0, 274, 0, 300, [
    [0, '#3b4048'],
    [1, '#15181c'],
  ]), '#090b0e', 4.4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  rr(ctx, 116, 279, 44, 6, 3);
  ctx.fill();

  // right leg (stepping)
  ctx.save();
  ctx.translate(222, 222);
  ctx.rotate(0.12);
  rr(ctx, -32, -16, 64, 62, 22);
  strokeFill(ctx, lg(ctx, -32, 0, 32, 0, [
    [0, '#5c6a50'],
    [0.5, '#46523c'],
    [1, '#2d3628'],
  ]), '#12160f', 5);
  ellipse(ctx, 10, 10, 13, 7, -0.2);
  ctx.fillStyle = 'rgba(34, 42, 28, 0.65)';
  ctx.fill();
  rr(ctx, -22, 33, 44, 28, 11);
  strokeFill(ctx, '#232823', '#0e100d', 4);
  ctx.restore();
  rr(ctx, 206, 274, 82, 26, 10);
  strokeFill(ctx, lg(ctx, 0, 274, 0, 300, [
    [0, '#3b4048'],
    [1, '#15181c'],
  ]), '#090b0e', 4.4);
  rr(ctx, 218, 279, 44, 6, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();

  /* ---- ammo pack on back ---- */
  rr(ctx, 236, 122, 46, 86, 16);
  strokeFill(ctx, lg(ctx, 236, 0, 282, 0, [
    [0, '#4a5a42'],
    [1, '#232c20'],
  ]), '#0f140d', 4.6);
  rr(ctx, 244, 138, 30, 8, 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();

  /* ---- torso ---- */
  ctx.beginPath();
  ctx.moveTo(118, 116);
  ctx.quadraticCurveTo(176, 88, 246, 112);
  ctx.quadraticCurveTo(280, 150, 264, 202);
  ctx.quadraticCurveTo(254, 236, 218, 242);
  ctx.lineTo(136, 242);
  ctx.quadraticCurveTo(96, 220, 98, 172);
  ctx.quadraticCurveTo(100, 134, 118, 116);
  ctx.closePath();
  strokeFill(ctx, lg(ctx, 0, 100, 0, 246, [
    [0, '#66735a'],
    [0.4, '#48543f'],
    [0.8, '#2f3829'],
    [1, '#22291e'],
  ]), '#0f140d', 5.4);

  // vest shading
  ellipse(ctx, 150, 166, 48, 56, -0.1);
  ctx.fillStyle = 'rgba(24, 31, 21, 0.35)';
  ctx.fill();
  ellipse(ctx, 232, 160, 30, 46, 0.12);
  ctx.fillStyle = 'rgba(150, 170, 130, 0.16)';
  ctx.fill();

  // torn hem
  ctx.beginPath();
  ctx.moveTo(136, 240);
  ctx.lineTo(154, 224);
  ctx.lineTo(170, 242);
  ctx.lineTo(190, 226);
  ctx.lineTo(208, 242);
  ctx.lineTo(220, 228);
  ctx.strokeStyle = '#1b2116';
  ctx.lineWidth = 5;
  ctx.stroke();

  // bandolier with bullets
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(232, 120);
  ctx.lineTo(134, 222);
  ctx.strokeStyle = '#1e1710';
  ctx.lineWidth = 22;
  ctx.stroke();
  ctx.strokeStyle = '#4e3821';
  ctx.lineWidth = 14;
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const t = 0.08 + i * 0.135;
    const bx = 232 + (134 - 232) * t;
    const by = 120 + (222 - 120) * t;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(0.4);
    rr(ctx, -4.5, -11, 9, 20, 3);
    strokeFill(ctx, '#e3b24a', '#3a260d', 2);
    rr(ctx, -4.5, -15, 9, 7, 3);
    strokeFill(ctx, '#d2a45b', '#3a260d', 2);
    ctx.restore();
  }
  ctx.restore();

  // chest strap buckle
  rr(ctx, 158, 182, 24, 18, 5);
  strokeFill(ctx, '#8c97a4', '#20262e', 3);

  /* ---- neck & head ---- */
  rr(ctx, 152, 88, 60, 48, 18);
  strokeFill(ctx, '#b57c56', '#2f1c11', 4.4);

  // ear
  ellipse(ctx, 213, 73, 10, 13, 0.15);
  strokeFill(ctx, '#c98e67', '#3a2318', 3.6);
  ellipse(ctx, 213, 74, 4.5, 7, 0.15);
  ctx.fillStyle = 'rgba(80, 44, 28, 0.55)';
  ctx.fill();

  // head shape
  ellipse(ctx, 175, 69, 40, 42);
  strokeFill(ctx, rg(ctx, 160, 48, 6, 178, 72, 60, [
    [0, '#f5cda6'],
    [0.45, '#dba379'],
    [0.82, '#b77d57'],
    [1, '#96603f'],
  ]), '#382115', 4.8);

  // beard
  ctx.save();
  ellipse(ctx, 175, 69, 39, 41);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(132, 86);
  ctx.quadraticCurveTo(140, 122, 178, 122);
  ctx.quadraticCurveTo(212, 122, 218, 86);
  ctx.quadraticCurveTo(204, 100, 190, 96);
  ctx.quadraticCurveTo(176, 108, 162, 96);
  ctx.quadraticCurveTo(144, 100, 132, 86);
  ctx.closePath();
  ctx.fillStyle = '#4c3527';
  ctx.fill();
  // chin highlight
  ellipse(ctx, 172, 110, 16, 7, 0);
  ctx.fillStyle = 'rgba(107, 78, 58, 0.75)';
  ctx.fill();
  // mouth
  ctx.beginPath();
  ctx.moveTo(157, 99);
  ctx.quadraticCurveTo(175, 95, 192, 100);
  ctx.strokeStyle = '#2b1910';
  ctx.lineWidth = 4;
  ctx.stroke();
  // moustache
  ctx.beginPath();
  ctx.moveTo(148, 91);
  ctx.quadraticCurveTo(166, 84, 180, 91);
  ctx.quadraticCurveTo(196, 86, 205, 92);
  ctx.strokeStyle = '#3d2a1f';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.restore();

  // nose
  ctx.beginPath();
  ctx.moveTo(143, 70);
  ctx.quadraticCurveTo(128, 76, 137, 86);
  ctx.quadraticCurveTo(145, 91, 150, 84);
  ctx.closePath();
  strokeFill(ctx, '#cf946b', '#3a2318', 3.4);

  // brow + eye
  ctx.beginPath();
  ctx.moveTo(148, 62);
  ctx.quadraticCurveTo(165, 56, 184, 63);
  ctx.strokeStyle = '#3b281d';
  ctx.lineWidth = 6;
  ctx.stroke();
  ellipse(ctx, 164, 70, 7.5, 4.4, -0.08);
  ctx.fillStyle = '#f8f1e5';
  ctx.fill();
  ellipse(ctx, 161, 70, 3.1, 3.4);
  ctx.fillStyle = '#2a1b12';
  ctx.fill();
  ellipse(ctx, 160, 69, 1.1, 1.1);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fill();

  // stubble
  ctx.save();
  ellipse(ctx, 175, 69, 39, 41);
  ctx.clip();
  rr(ctx, 142, 96, 62, 16, 8);
  ctx.fillStyle = 'rgba(60, 38, 26, 0.22)';
  ctx.fill();
  ctx.restore();

  // bald shine
  ellipse(ctx, 166, 42, 18, 8, -0.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(175, 69, 37, -2.55, -1.95);
  ctx.strokeStyle = 'rgba(255, 238, 214, 0.4)';
  ctx.lineWidth = 4;
  ctx.stroke();

  /* ---- minigun ---- */
  ctx.save();
  ctx.translate(152, 168);
  ctx.rotate(-0.08);

  // ammo feed belt
  ctx.beginPath();
  ctx.moveTo(84, -34);
  ctx.quadraticCurveTo(52, -58, 12, -42);
  ctx.strokeStyle = '#1a1d21';
  ctx.lineWidth = 17;
  ctx.stroke();
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = '#e0b04a';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.setLineDash([]);

  // under barrel drum
  ellipse(ctx, -8, 38, 25, 25);
  strokeFill(ctx, lg(ctx, -30, 14, 18, 62, [
    [0, '#657285'],
    [0.5, '#333c49'],
    [1, '#161a20'],
  ]), '#090c11', 4.4);
  ellipse(ctx, -12, 32, 14, 8, -0.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();

  // barrel cluster
  for (let i = 0; i < 5; i++) {
    const by = -25 + i * 12.5;
    rr(ctx, -148, by - 4.2, 100, 8.4, 4.2);
    strokeFill(ctx, lg(ctx, 0, by - 4, 0, by + 4, i % 2 === 0 ? [
      [0, '#c7d3e0'],
      [0.5, '#76859a'],
      [1, '#343e4c'],
    ] : [
      [0, '#8f9eb1'],
      [0.5, '#4c596b'],
      [1, '#232a35'],
    ]), '#0b0f15', 2.6);
  }
  // barrel clamps
  for (const cx of [-84, -120]) {
    rr(ctx, cx, -31, 11, 62, 5);
    strokeFill(ctx, lg(ctx, 0, -31, 0, 31, [
      [0, '#5f6c7e'],
      [0.5, '#2f3743'],
      [1, '#161b22'],
    ]), '#080b10', 3.4);
  }
  rr(ctx, -152, -33, 16, 66, 6);
  strokeFill(ctx, lg(ctx, 0, -33, 0, 33, [
    [0, '#6b788a'],
    [0.5, '#353e4b'],
    [1, '#171c23'],
  ]), '#080b10', 4);
  ellipse(ctx, -149, 0, 3.4, 24);
  ctx.fillStyle = 'rgba(8, 11, 16, 0.85)';
  ctx.fill();

  // housing
  rr(ctx, -62, -36, 130, 72, 17);
  strokeFill(ctx, lg(ctx, 0, -36, 0, 36, [
    [0, '#7d8b9f'],
    [0.32, '#4e5c70'],
    [0.72, '#2b3442'],
    [1, '#151a22'],
  ]), '#080b10', 5);
  rr(ctx, -46, -27, 86, 15, 6);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fill();
  // vent slots
  for (let i = 0; i < 3; i++) {
    rr(ctx, 12 + i * 13, -10, 8, 28, 4);
    ctx.fillStyle = 'rgba(7, 10, 15, 0.75)';
    ctx.fill();
  }
  // orange indicator
  ellipse(ctx, -36, 22, 5, 5);
  ctx.fillStyle = '#ffb23e';
  ctx.fill();
  rr(ctx, 22, 26, 18, 32, 5);
  strokeFill(ctx, '#232a33', '#080b10', 3.4);
  ctx.restore();

  /* ---- front arm & gripping hand ---- */
  ctx.beginPath();
  ctx.moveTo(126, 138);
  ctx.quadraticCurveTo(98, 166, 104, 190);
  ctx.strokeStyle = '#38241a';
  ctx.lineWidth = 48;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#c68d66';
  ctx.lineWidth = 39;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(126, 134);
  ctx.quadraticCurveTo(102, 160, 102, 178);
  ctx.strokeStyle = '#e8b88e';
  ctx.lineWidth = 22;
  ctx.stroke();

  // glove
  ellipse(ctx, 94, 184, 25, 23, -0.25);
  strokeFill(ctx, lg(ctx, 70, 160, 118, 206, [
    [0, '#4a5361'],
    [0.5, '#262d37'],
    [1, '#11151b'],
  ]), '#070a0e', 4.4);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(82 + i * 11, 178 + i * 3, 6, Math.PI * 1.05, Math.PI * 1.85);
    ctx.strokeStyle = 'rgba(160, 176, 198, 0.42)';
    ctx.lineWidth = 3.4;
    ctx.stroke();
  }
}

/* ------------------------------------------------------------------ */
/* Boss                                                                */
/* ------------------------------------------------------------------ */

function drawBoss(ctx: CanvasRenderingContext2D) {
  // shadow
  ellipse(ctx, 182, 318, 132, 26);
  ctx.fillStyle = 'rgba(6, 4, 8, 0.48)';
  ctx.fill();

  /* ---- club behind ---- */
  ctx.save();
  ctx.translate(286, 246);
  ctx.rotate(0.34);
  rr(ctx, -10, -150, 20, 156, 8);
  strokeFill(ctx, lg(ctx, -10, 0, 10, 0, [
    [0, '#8d6a48'],
    [1, '#3c2918'],
  ]), '#1b1109', 4.4);
  ctx.save();
  ctx.translate(0, -158);
  ctx.rotate(-0.2);
  rr(ctx, -40, -42, 80, 96, 30);
  strokeFill(ctx, lg(ctx, -40, -42, 40, 54, [
    [0, '#a8b0b8'],
    [0.5, '#636b74'],
    [1, '#2c3239'],
  ]), '#10141a', 5.4);
  for (const [sx, sy, rot] of [
    [-40, -16, -0.4],
    [40, -16, 0.4],
    [-36, 28, -0.2],
    [36, 28, 0.2],
    [0, -44, 0],
  ] as Array<[number, number, number]>) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-9, 7);
    ctx.lineTo(0, -16);
    ctx.lineTo(9, 7);
    ctx.closePath();
    strokeFill(ctx, '#d9e1e8', '#10141a', 3.4);
    ctx.restore();
  }
  rr(ctx, -28, -14, 36, 10, 5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fill();
  ctx.restore();
  ctx.restore();

  /* ---- legs ---- */
  rr(ctx, 108, 234, 74, 86, 24);
  strokeFill(ctx, lg(ctx, 108, 0, 182, 0, [
    [0, '#3b443c'],
    [0.5, '#272e28'],
    [1, '#161b17'],
  ]), '#0b0f0c', 5.4);
  rr(ctx, 188, 234, 74, 86, 24);
  strokeFill(ctx, lg(ctx, 188, 0, 262, 0, [
    [0, '#333b34'],
    [0.5, '#232924'],
    [1, '#131713'],
  ]), '#0b0f0c', 5.4);
  // boots
  rr(ctx, 98, 300, 88, 28, 11);
  strokeFill(ctx, lg(ctx, 0, 300, 0, 328, [
    [0, '#3e444a'],
    [1, '#15181c'],
  ]), '#080a0d', 4.6);
  rr(ctx, 184, 300, 88, 28, 11);
  strokeFill(ctx, lg(ctx, 0, 300, 0, 328, [
    [0, '#383e44'],
    [1, '#13161a'],
  ]), '#080a0d', 4.6);

  /* ---- torso ---- */
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(112, 118);
  ctx.quadraticCurveTo(180, 82, 250, 116);
  ctx.quadraticCurveTo(296, 156, 284, 214);
  ctx.quadraticCurveTo(272, 278, 182, 286);
  ctx.quadraticCurveTo(92, 282, 80, 212);
  ctx.quadraticCurveTo(70, 154, 112, 118);
  ctx.closePath();
  strokeFill(ctx, lg(ctx, 0, 86, 0, 288, [
    [0, '#78a683'],
    [0.35, '#4f7c5d'],
    [0.72, '#33553f'],
    [1, '#1d3325'],
  ]), '#0f1c13', 6);

  // shirt shading / folds
  ctx.save();
  ctx.clip();
  ellipse(ctx, 218, 196, 62, 86, 0.1);
  ctx.fillStyle = 'rgba(18, 34, 23, 0.28)';
  ctx.fill();
  ellipse(ctx, 128, 156, 54, 44, -0.3);
  ctx.fillStyle = 'rgba(176, 208, 172, 0.18)';
  ctx.fill();
  // torn bottom
  ctx.beginPath();
  ctx.moveTo(92, 268);
  ctx.lineTo(112, 246);
  ctx.lineTo(128, 270);
  ctx.lineTo(150, 250);
  ctx.lineTo(170, 278);
  ctx.strokeStyle = '#1b3022';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();

  // skull print
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.strokeStyle = '#eee4ce';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(146, 206);
  ctx.lineTo(220, 152);
  ctx.moveTo(146, 154);
  ctx.lineTo(220, 206);
  ctx.stroke();
  ellipse(ctx, 183, 176, 31, 29);
  ctx.fillStyle = '#f0e7d2';
  ctx.fill();
  ctx.strokeStyle = '#16241a';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  rr(ctx, 167, 196, 32, 25, 8);
  ctx.fillStyle = '#f0e7d2';
  ctx.fill();
  ctx.stroke();
  // sockets
  ellipse(ctx, 172, 176, 8.5, 9.5, -0.1);
  ctx.fillStyle = '#2b4433';
  ctx.fill();
  ellipse(ctx, 195, 176, 8.5, 9.5, 0.1);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(183, 184);
  ctx.lineTo(178, 193);
  ctx.lineTo(188, 193);
  ctx.closePath();
  ctx.fillStyle = '#2b4433';
  ctx.fill();
  // teeth
  for (let i = 0; i < 4; i++) {
    rr(ctx, 171 + i * 7, 203, 4, 14, 2);
    ctx.fillStyle = '#2b4433';
    ctx.fill();
  }
  ctx.restore();

  // strap
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(104, 128);
  ctx.lineTo(250, 236);
  ctx.strokeStyle = '#1d140d';
  ctx.lineWidth = 25;
  ctx.stroke();
  ctx.strokeStyle = '#624326';
  ctx.lineWidth = 16;
  ctx.stroke();
  ctx.setLineDash([2, 22]);
  ctx.strokeStyle = '#d3ab55';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  ctx.restore();

  /* ---- left arm (viewer left) ---- */
  ctx.beginPath();
  ctx.moveTo(104, 144);
  ctx.quadraticCurveTo(52, 176, 64, 216);
  ctx.quadraticCurveTo(74, 240, 100, 242);
  ctx.strokeStyle = '#3a2417';
  ctx.lineWidth = 62;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#c58f69';
  ctx.lineWidth = 52;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(100, 140);
  ctx.quadraticCurveTo(62, 170, 70, 200);
  ctx.strokeStyle = '#e8b78e';
  ctx.lineWidth = 28;
  ctx.stroke();
  // spiked shoulder pad
  ctx.save();
  ctx.translate(96, 134);
  ctx.rotate(-0.35);
  rr(ctx, -34, -24, 64, 42, 17);
  strokeFill(ctx, lg(ctx, 0, -24, 0, 18, [
    [0, '#7e8a96'],
    [0.5, '#444e59'],
    [1, '#20262d'],
  ]), '#0b0f14', 4.8);
  for (const sx of [-22, 2, 24]) {
    ctx.beginPath();
    ctx.moveTo(sx - 8, -22);
    ctx.lineTo(sx, -42);
    ctx.lineTo(sx + 8, -22);
    ctx.closePath();
    strokeFill(ctx, '#d7dde4', '#0b0f14', 3.2);
  }
  ctx.restore();
  // wrist band + fist
  ctx.save();
  ctx.translate(78, 222);
  ctx.rotate(0.3);
  rr(ctx, -27, -10, 54, 20, 7);
  strokeFill(ctx, '#2c231b', '#100b07', 3.6);
  ctx.restore();
  ellipse(ctx, 98, 244, 30, 27, -0.2);
  strokeFill(ctx, rg(ctx, 88, 232, 3, 98, 244, 32, [
    [0, '#efc198'],
    [0.6, '#c58f69'],
    [1, '#95623f'],
  ]), '#3a2417', 4.8);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(84 + i * 13, 246 + i * 3, 7, Math.PI * 1.05, Math.PI * 1.85);
    ctx.strokeStyle = 'rgba(74, 44, 27, 0.62)';
    ctx.lineWidth = 3.6;
    ctx.stroke();
  }

  /* ---- right arm (viewer right) gripping club ---- */
  ctx.beginPath();
  ctx.moveTo(260, 150);
  ctx.quadraticCurveTo(304, 178, 296, 228);
  ctx.strokeStyle = '#3a2417';
  ctx.lineWidth = 56;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#bd8762';
  ctx.lineWidth = 46;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(258, 148);
  ctx.quadraticCurveTo(292, 172, 288, 204);
  ctx.strokeStyle = '#e5b38b';
  ctx.lineWidth = 24;
  ctx.stroke();
  ctx.save();
  ctx.translate(296, 218);
  ctx.rotate(-0.22);
  rr(ctx, -26, -9, 52, 18, 6);
  strokeFill(ctx, '#2b2a24', '#100d09', 3.6);
  ctx.restore();
  ellipse(ctx, 294, 238, 28, 26, 0.2);
  strokeFill(ctx, rg(ctx, 286, 228, 3, 294, 238, 30, [
    [0, '#edbf96'],
    [0.6, '#c08a64'],
    [1, '#8f5e3d'],
  ]), '#3a2417', 4.8);

  /* ---- head ---- */
  rr(ctx, 150, 82, 62, 46, 18);
  strokeFill(ctx, '#b07a57', '#2f1c11', 4.4);

  // ears
  ellipse(ctx, 135, 76, 10, 14, 0.1);
  strokeFill(ctx, '#c68f68', '#3a2318', 3.8);
  ellipse(ctx, 225, 76, 10, 14, -0.1);
  strokeFill(ctx, '#b27c58', '#3a2318', 3.8);

  // head shape
  ellipse(ctx, 180, 70, 45, 44);
  strokeFill(ctx, rg(ctx, 164, 50, 5, 182, 74, 64, [
    [0, '#f1c299'],
    [0.45, '#d39c73'],
    [0.82, '#a97150'],
    [1, '#855438'],
  ]), '#352014', 5);

  // facial details
  ctx.save();
  ellipse(ctx, 180, 70, 44, 43);
  ctx.clip();
  // war paint / grime
  rr(ctx, 146, 86, 24, 9, 4);
  ctx.fillStyle = 'rgba(150, 42, 36, 0.55)';
  ctx.fill();
  // stubble
  ellipse(ctx, 180, 102, 34, 18);
  ctx.fillStyle = 'rgba(48, 31, 22, 0.32)';
  ctx.fill();
  // brow ridge
  ctx.beginPath();
  ctx.moveTo(150, 72);
  ctx.quadraticCurveTo(180, 62, 210, 72);
  ctx.strokeStyle = '#4a2f1e';
  ctx.lineWidth = 8;
  ctx.stroke();
  // eyes
  ellipse(ctx, 164, 79, 8, 5, 0.08);
  ctx.fillStyle = '#f3e8d6';
  ctx.fill();
  ellipse(ctx, 196, 79, 8, 5, -0.08);
  ctx.fill();
  ellipse(ctx, 164, 80, 3.4, 3.8);
  ctx.fillStyle = '#2a160e';
  ctx.fill();
  ellipse(ctx, 196, 80, 3.4, 3.8);
  ctx.fill();
  // mouth / teeth
  ctx.beginPath();
  ctx.moveTo(160, 105);
  ctx.quadraticCurveTo(180, 112, 200, 105);
  ctx.strokeStyle = '#2b170f';
  ctx.lineWidth = 6;
  ctx.stroke();
  rr(ctx, 168, 104, 24, 6, 2);
  ctx.fillStyle = '#efe2cd';
  ctx.fill();
  ctx.restore();

  // nose
  ctx.beginPath();
  ctx.moveTo(174, 78);
  ctx.quadraticCurveTo(180, 92, 188, 84);
  ctx.strokeStyle = '#7b4b31';
  ctx.lineWidth = 4.4;
  ctx.stroke();
  ellipse(ctx, 180, 86, 7, 4.4);
  ctx.fillStyle = 'rgba(115, 69, 45, 0.6)';
  ctx.fill();

  // scar
  ctx.beginPath();
  ctx.moveTo(205, 58);
  ctx.lineTo(212, 86);
  ctx.strokeStyle = 'rgba(104, 50, 38, 0.7)';
  ctx.lineWidth = 3.6;
  ctx.stroke();

  // helmet dome
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(180, 70, 45, 44, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  strokeFill(ctx, lg(ctx, 136, 26, 224, 70, [
    [0, '#d37a68'],
    [0.45, '#a94e45'],
    [1, '#6f2a2a'],
  ]), '#3a1414', 5.2);
  ctx.clip();
  ellipse(ctx, 162, 46, 24, 10, -0.4);
  ctx.fillStyle = 'rgba(255, 210, 190, 0.3)';
  ctx.fill();
  ctx.restore();
  // helmet rim
  rr(ctx, 133, 62, 94, 15, 7);
  strokeFill(ctx, lg(ctx, 0, 62, 0, 77, [
    [0, '#9a4038'],
    [1, '#5e2424'],
  ]), '#351111', 4.4);
  rr(ctx, 168, 42, 26, 16, 5);
  ctx.fillStyle = 'rgba(255, 228, 200, 0.32)';
  ctx.fill();
  ellipse(ctx, 158, 58, 4, 4);
  ctx.fillStyle = '#d8c49a';
  ctx.fill();
  ellipse(ctx, 202, 58, 4, 4);
  ctx.fillStyle = '#c7b187';
  ctx.fill();

  // chin strap
  ctx.beginPath();
  ctx.moveTo(138, 76);
  ctx.quadraticCurveTo(144, 108, 180, 116);
  ctx.quadraticCurveTo(216, 108, 222, 76);
  ctx.strokeStyle = 'rgba(42, 28, 19, 0.75)';
  ctx.lineWidth = 4.4;
  ctx.stroke();
}

/* ------------------------------------------------------------------ */
/* Rover                                                               */
/* ------------------------------------------------------------------ */

function drawRover(ctx: CanvasRenderingContext2D) {
  // shadow
  ellipse(ctx, 78, 150, 58, 22);
  ctx.fillStyle = 'rgba(4, 8, 18, 0.44)';
  ctx.fill();

  // tracks
  for (const tx of [14, 104]) {
    rr(ctx, tx, 42, 32, 114, 14);
    strokeFill(ctx, lg(ctx, tx, 0, tx + 32, 0, [
      [0, '#2f456d'],
      [0.5, '#1a2a47'],
      [1, '#0b1528'],
    ]), '#050c18', 4.4);
    for (let y = 52; y <= 148; y += 11) {
      ctx.beginPath();
      ctx.moveTo(tx + 6, y);
      ctx.lineTo(tx + 26, y);
      ctx.strokeStyle = 'rgba(148, 178, 220, 0.3)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // hull
  rr(ctx, 34, 46, 82, 110, 18);
  strokeFill(ctx, lg(ctx, 34, 46, 116, 156, [
    [0, '#62acff'],
    [0.35, '#2f7df2'],
    [0.75, '#184fc0'],
    [1, '#0e348c'],
  ]), '#061634', 5);
  // hull gloss
  ctx.save();
  rr(ctx, 34, 46, 82, 110, 18);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(36, 58);
  ctx.lineTo(68, 46);
  ctx.lineTo(58, 154);
  ctx.lineTo(34, 154);
  ctx.closePath();
  ctx.fillStyle = 'rgba(190, 230, 255, 0.2)';
  ctx.fill();
  // side armor lines
  ctx.beginPath();
  ctx.moveTo(42, 120);
  ctx.lineTo(108, 120);
  ctx.strokeStyle = 'rgba(6, 24, 62, 0.45)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // rear vents
  for (let i = 0; i < 3; i++) {
    rr(ctx, 48, 130 + i * 8, 54, 5, 2.5);
    ctx.fillStyle = 'rgba(6, 20, 52, 0.65)';
    ctx.fill();
  }

  // white chevron marking
  ctx.beginPath();
  ctx.moveTo(44, 72);
  ctx.lineTo(54, 80);
  ctx.lineTo(44, 88);
  ctx.strokeStyle = 'rgba(240, 250, 255, 0.9)';
  ctx.lineWidth = 4.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(55, 72);
  ctx.lineTo(65, 80);
  ctx.lineTo(55, 88);
  ctx.stroke();

  // front plow
  rr(ctx, 22, 34, 106, 24, 10);
  strokeFill(ctx, lg(ctx, 0, 34, 0, 58, [
    [0, '#c2e6ff'],
    [0.4, '#66a6f2'],
    [1, '#1c4caa'],
  ]), '#061634', 4.4);
  // headlights
  for (const lx of [40, 110]) {
    ctx.save();
    ctx.shadowColor = '#fff1a8';
    ctx.shadowBlur = 10;
    ellipse(ctx, lx, 46, 6, 6);
    ctx.fillStyle = '#fff4b8';
    ctx.fill();
    ctx.restore();
    ellipse(ctx, lx, 46, 2.4, 2.4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fill();
  }

  // turret ring
  ellipse(ctx, 75, 94, 35, 35);
  strokeFill(ctx, '#123c99', '#06142f', 4.4);
  // turret dome
  ellipse(ctx, 75, 90, 28, 28);
  strokeFill(ctx, rg(ctx, 65, 76, 4, 75, 92, 34, [
    [0, '#b6e6ff'],
    [0.35, '#55a3fb'],
    [0.75, '#2263d8'],
    [1, '#143e9c'],
  ]), '#061a3e', 4.2);
  ellipse(ctx, 67, 81, 9, 5, -0.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fill();
  // hatch
  ellipse(ctx, 82, 96, 13, 13);
  strokeFill(ctx, '#2b6ee2', '#0a2358', 3.2);
  ellipse(ctx, 82, 96, 4.4, 4.4);
  ctx.fillStyle = '#9bd8ff';
  ctx.fill();

  // cannon barrel
  ctx.save();
  ctx.translate(75, 88);
  ctx.rotate(-0.03);
  rr(ctx, -9, -72, 18, 62, 6);
  strokeFill(ctx, lg(ctx, -9, 0, 9, 0, [
    [0, '#b8d4f6'],
    [0.45, '#6485b4'],
    [1, '#273f66'],
  ]), '#08172e', 4.2);
  rr(ctx, -14, -84, 28, 22, 6);
  strokeFill(ctx, lg(ctx, -14, 0, 14, 0, [
    [0, '#cfe2fb'],
    [0.5, '#7394c0'],
    [1, '#2e496f'],
  ]), '#08172e', 4);
  rr(ctx, -5, -81, 10, 7, 2.5);
  ctx.fillStyle = 'rgba(8, 18, 36, 0.75)';
  ctx.fill();
  ctx.restore();

  // antenna
  ctx.beginPath();
  ctx.moveTo(100, 76);
  ctx.quadraticCurveTo(108, 54, 114, 30);
  ctx.strokeStyle = '#d7e9ff';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ellipse(ctx, 114, 28, 3.4, 3.4);
  ctx.fillStyle = '#ff6a4a';
  ctx.fill();

  // snow dusting
  ellipse(ctx, 48, 116, 8, 3, -0.4);
  ctx.fillStyle = 'rgba(240, 250, 255, 0.65)';
  ctx.fill();
  ellipse(ctx, 98, 136, 6, 2.6, 0.3);
  ctx.fill();
}

/* ------------------------------------------------------------------ */
/* Pine                                                                */
/* ------------------------------------------------------------------ */

function drawPine(ctx: CanvasRenderingContext2D) {
  ellipse(ctx, 62, 172, 42, 11);
  ctx.fillStyle = 'rgba(36, 62, 92, 0.22)';
  ctx.fill();

  rr(ctx, 54, 128, 12, 44, 4);
  ctx.fillStyle = '#4a3a2c';
  ctx.fill();

  const tiers: Array<[number, number, number, number, number]> = [
    // apexX, apexY, baseY, halfWidth, shade
    [60, 74, 150, 48, 0],
    [60, 46, 118, 38, 1],
    [60, 14, 86, 28, 2],
  ];
  for (const [ax, ay, by, hw, idx] of tiers) {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(ax + hw * 0.42, ay + (by - ay) * 0.55, ax + hw, by);
    ctx.quadraticCurveTo(ax, by + 8, ax - hw, by);
    ctx.quadraticCurveTo(ax - hw * 0.42, ay + (by - ay) * 0.55, ax, ay);
    ctx.closePath();
    strokeFill(ctx, lg(ctx, ax - hw, ay, ax + hw, by, [
      [0, '#5b8b81'],
      [0.4, '#3a6a65'],
      [1, '#1e4649'],
    ]), '#173a3c', 3);

    // snow cap
    ctx.beginPath();
    ctx.moveTo(ax, ay + 2);
    ctx.quadraticCurveTo(ax + hw * 0.26, ay + (by - ay) * 0.34, ax + hw * 0.52, ay + (by - ay) * 0.48);
    ctx.quadraticCurveTo(ax + hw * 0.2, ay + (by - ay) * 0.6, ax + hw * 0.04, ay + (by - ay) * 0.42);
    ctx.quadraticCurveTo(ax - hw * 0.16, ay + (by - ay) * 0.6, ax - hw * 0.44, ay + (by - ay) * 0.44);
    ctx.quadraticCurveTo(ax - hw * 0.22, ay + (by - ay) * 0.3, ax, ay + 2);
    ctx.closePath();
    ctx.fillStyle = idx === 1 ? 'rgba(245, 250, 255, 0.95)' : 'rgba(235, 245, 255, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(160, 191, 219, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // snow mound at base
  ellipse(ctx, 60, 168, 34, 8);
  ctx.fillStyle = 'rgba(244, 250, 255, 0.95)';
  ctx.fill();
}

/* ------------------------------------------------------------------ */

export function createSprites(): GameSprites {
  const gateBlue = makeSprite(300, 144, (ctx) => drawGateBase(ctx, false));
  const gateYellow = makeSprite(300, 144, (ctx) => drawGateBase(ctx, true));
  const blueUnit = makeSprite(64, 76, drawBlueUnit);
  const redUnit = makeSprite(64, 76, drawRedUnit);
  const redElite = makeSprite(80, 94, drawRedElite);
  const leftHero = makeSprite(270, 260, drawLeftHero, { ax: 135, ay: 244, mx: 218, my: 32 });
  const rightHero = makeSprite(330, 310, drawRightHero, { ax: 190, ay: 290, mx: 8, my: 180 });
  const boss = makeSprite(360, 334, drawBoss, { ax: 180, ay: 322 });
  const rover = makeSprite(150, 180, drawRover, { ax: 75, ay: 92, mx: 75, my: 6 });
  const pine = makeSprite(120, 184, drawPine, { ax: 60, ay: 172 });

  return { gateBlue, gateYellow, blueUnit, redUnit, redElite, rightHero, leftHero, boss, rover, pine };
}
