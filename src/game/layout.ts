export const VIEW_W = 900;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function makeLayout(H: number) {
  const W = VIEW_W;
  const rowGap = H * 0.0105;
  const deckY = H * 0.575;
  const purpleY = deckY + H * 0.007;
  const purpleH = H * 0.033;
  const purpleW = W * 0.68;
  const purpleX = (W - purpleW) / 2;
  const platformTop = deckY - H * 0.083;
  const platformH = H * 0.086;
  const platformW = W * 0.232;
  const fireBottomY = deckY - H * 0.012;
  const roverYMin = deckY + H * 0.085;
  const roverYMax = deckY + H * 0.265;
  const roverStartY = deckY + H * 0.165;
  const battleBaseY = H * 0.292;
  const bossSize = W * 0.375;
  const gateEndY = H * 0.535;
  const laneLeftEnd = W * 0.355;
  const laneRightStart = W * 0.645;
  const k = H / 1920;

  const roadCx = (y: number) =>
    W * 0.5 + Math.sin((y / H) * 3.1 + 0.4) * W * 0.011;
  const roadHalfW = (y: number) => {
    const t = y / H;
    return W * (0.325 + 0.035 * t + Math.sin(t * 5.2 + 0.5) * W * 0.011 / W);
  };
  const gateT = (y: number) => Math.max(0, Math.min(1, y / (H * 0.66)));
  const gateScale = (y: number) => 0.24 + Math.pow(gateT(y), 1.12);
  const gateCxLeft = (y: number) => {
    const tg = gateT(y);
    return W * (0.072 + 0.058 * tg);
  };
  const gateCxRight = (y: number) => W - gateCxLeft(y);

  // hero anchors (feet on platform top surface)
  const heroFeetY = platformTop + platformH * 0.6;
  const leftHeroX = W * 0.116;
  const rightHeroX = W * 0.884;
  const leftMuzzle = { x: leftHeroX + W * 0.05, y: heroFeetY - H * 0.074 };
  const rightMuzzle = { x: rightHeroX - W * 0.082, y: heroFeetY - H * 0.07 };

  // score plates under heroes
  const leftPlate: Rect = {
    x: leftHeroX - W * 0.062,
    y: platformTop + platformH * 0.66,
    w: W * 0.124,
    h: H * 0.042,
  };
  const rightPlate: Rect = {
    x: rightHeroX - W * 0.082,
    y: platformTop + platformH * 0.62,
    w: W * 0.164,
    h: H * 0.05,
  };

  return {
    W,
    H,
    k,
    rowGap,
    deckY,
    purpleY,
    purpleH,
    purpleW,
    purpleX,
    platformTop,
    platformH,
    platformW,
    fireBottomY,
    roverYMin,
    roverYMax,
    roverStartY,
    battleBaseY,
    bossSize,
    gateEndY,
    laneLeftEnd,
    laneRightStart,
    laneCx: { left: W * 0.19, center: W * 0.5, right: W * 0.81 } as Record<
      'left' | 'center' | 'right',
      number
    >,
    roadCx,
    roadHalfW,
    gateT,
    gateScale,
    gateCxLeft,
    gateCxRight,
    heroFeetY,
    leftHeroX,
    rightHeroX,
    leftMuzzle,
    rightMuzzle,
    leftPlate,
    rightPlate,
  };
}

export type Layout = ReturnType<typeof makeLayout>;
