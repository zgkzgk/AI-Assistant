export const VIEW_W = 900;
export const MAX_UNITS = 240;
export const MAX_ACTIVE_ENEMIES = 480;
export const RED_COLS = 24;
export const GATE_COUNT = 14;
export const FORMATION_COLS = 26;
export const GATE_END_T = 0.535;

export const LANE_BOUNDS = { leftEnd: 0.355, rightStart: 0.645 };
export const LANE_CX = { left: 0.19, center: 0.5, right: 0.81 };

export interface Layout {
  W: number;
  H: number;
  k: number;
  deckY: number;
  purpleY: number;
  purpleH: number;
  purpleW: number;
  platformTop: number;
  platformH: number;
  platformW: number;
  fireBottomY: number;
  rowGap: number;
  roverYMin: number;
  roverYMax: number;
  roverStartY: number;
  battleBaseY: number;
  bossSize: number;
  roadCx(y: number): number;
  roadHalfW(y: number): number;
  roadLeft(y: number): number;
  roadRight(y: number): number;
  leftGateCx(y: number): number;
  rightGateCx(y: number): number;
  gateScale(y: number): number;
  gateW: number;
  gateH: number;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createLayout(H: number): Layout {
  const W = VIEW_W;
  const k = H / 1900;
  const deckY = H * 0.575;
  const purpleY = deckY + H * 0.007;
  const purpleH = H * 0.033;
  const purpleW = 0.68 * W;
  const platformTop = deckY - H * 0.083;
  const platformH = H * 0.086;
  const platformW = 0.232 * W;
  const fireBottomY = deckY - H * 0.012;
  const rowGap = H * 0.0105;
  const roverYMin = deckY + H * 0.085;
  const roverYMax = deckY + H * 0.265;
  const roverStartY = deckY + H * 0.165;

  const roadCx = (y: number) => {
    const t = clamp01(y / H);
    return W * 0.5 + Math.sin(t * 3.1 + 0.4) * W * 0.011;
  };
  const roadHalfW = (y: number) => {
    const t = clamp01(y / H);
    return W * (0.325 + 0.035 * t + 0.011 * Math.sin(t * 5.2 + 0.5));
  };
  const roadLeft = (y: number) => roadCx(y) - roadHalfW(y);
  const roadRight = (y: number) => roadCx(y) + roadHalfW(y);

  const gateScale = (y: number) => {
    const tg = clamp01(y / (H * 0.66));
    return 0.24 + 1.0 * Math.pow(tg, 1.12);
  };
  const leftGateCx = (y: number) => {
    const tg = clamp01(y / (H * 0.66));
    return W * (0.072 + 0.058 * tg);
  };
  const rightGateCx = (y: number) => W - leftGateCx(y);

  return {
    W,
    H,
    k,
    deckY,
    purpleY,
    purpleH,
    purpleW,
    platformTop,
    platformH,
    platformW,
    fireBottomY,
    rowGap,
    roverYMin,
    roverYMax,
    roverStartY,
    battleBaseY: H * 0.292,
    bossSize: W * 0.375,
    roadCx,
    roadHalfW,
    roadLeft,
    roadRight,
    leftGateCx,
    rightGateCx,
    gateScale,
    gateW: 168,
    gateH: 104,
  };
}
