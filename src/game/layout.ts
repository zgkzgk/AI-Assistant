import type { LaneZone } from './types';

export const VIEW_W = 900;
export const REF_H = 1840;

export const FONT_DISPLAY =
  '"Arial Black", "Archivo Black", Impact, "Haettenschweiler", "Noto Sans SC", "PingFang SC", sans-serif';
export const FONT_UI =
  '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", "Segoe UI", "Helvetica Neue", Arial, sans-serif';

export const FORMATION_COLS = 26;
export const MAX_UNITS = 240;
export const MAX_ACTIVE_ENEMIES = 480;
export const RED_COLS = 24;

export const GATE_COUNT = 14;
export const GATE_SCALE_STEP = 0.96;
export const GATE_BASE_W = 0.245 * VIEW_W;
export const GATE_ASPECT = 0.46;

export const COLORS = {
  bgTop: '#0a1320',
  ice: '#e9f4ff',
  blue: '#2f8dff',
  blueDeep: '#1145ad',
  cyan: '#8fe6ff',
  yellow: '#ffd23f',
  amber: '#e39a12',
  purple: '#c33dff',
  purpleDeep: '#6e1cb8',
  red: '#ee3b3b',
  redDeep: '#7d111d',
  green: '#3f6b4e',
  ink: '#060c15',
};

export function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function zoneOfX(x: number, W = VIEW_W): LaneZone {
  if (x < W * 0.355) return 'left';
  if (x > W * 0.645) return 'right';
  return 'center';
}

export class Layout {
  readonly W = VIEW_W;
  readonly H: number;
  readonly k: number;

  readonly deckY: number;
  readonly platformTop: number;
  readonly platformH: number;
  readonly platformW: number;
  readonly platformTopFaceH: number;

  readonly purpleX: number;
  readonly purpleY: number;
  readonly purpleW: number;
  readonly purpleH: number;

  readonly fireBottomY: number;
  readonly rowGap: number;

  readonly roverYMin: number;
  readonly roverYMax: number;
  readonly roverStartY: number;
  readonly roverAttractY: number;

  readonly gateBaseH: number;
  readonly gateBottomCenterY: number;

  readonly leftHeroX: number;
  readonly rightHeroX: number;
  readonly heroAnchorY: number;

  constructor(H: number) {
    this.H = H;
    this.k = H / REF_H;

    this.deckY = H * 0.575;
    this.platformW = VIEW_W * 0.232;
    this.platformH = H * 0.086;
    this.platformTop = this.deckY - H * 0.083;
    this.platformTopFaceH = this.platformH * 0.54;

    this.purpleW = VIEW_W * 0.68;
    this.purpleX = (VIEW_W - this.purpleW) / 2;
    this.purpleY = this.deckY + H * 0.007;
    this.purpleH = H * 0.033;

    this.fireBottomY = this.deckY - H * 0.012;
    this.rowGap = H * 0.0105;

    this.roverYMin = this.deckY + H * 0.085;
    this.roverYMax = this.deckY + H * 0.265;
    this.roverStartY = this.deckY + H * 0.165;
    this.roverAttractY = this.deckY + H * 0.078;

    this.gateBaseH = GATE_BASE_W * GATE_ASPECT;
    this.gateBottomCenterY = this.platformTop - H * 0.006 - this.gateBaseH / 2;

    this.leftHeroX = this.platformW * 0.5;
    this.rightHeroX = VIEW_W - this.platformW * 0.5;
    this.heroAnchorY = this.platformTop + H * 0.011;
  }

  corridorT(y: number) {
    return clamp(y / this.deckY, 0, 1);
  }

  corridorLeft(y: number) {
    return this.W * (0.14 - 0.128 * this.corridorT(y));
  }

  corridorRight(y: number) {
    return this.W - this.corridorLeft(y);
  }

  unitScale(y: number) {
    const t = this.corridorT(y);
    return 0.46 + 0.5 * t;
  }

  /** Inner playable lane between the two gate columns. */
  laneLeft(y: number) {
    const t = this.corridorT(y);
    return this.W * (0.312 - 0.032 * t);
  }

  laneRight(y: number) {
    return this.W - this.laneLeft(y);
  }

  laneCenter(y: number) {
    return this.W * 0.5;
  }

  gateScale(i: number) {
    return Math.pow(GATE_SCALE_STEP, i);
  }

  gateWidth(i: number) {
    return GATE_BASE_W * this.gateScale(i);
  }

  gateHeight(i: number) {
    return this.gateWidth(i) * GATE_ASPECT;
  }

  gateY(i: number) {
    // i = 0 is the bottom-most gate.
    let y = this.gateBottomCenterY;
    for (let j = 0; j < i; j++) {
      y -= this.gateHeight(j) * 1.035;
    }
    return y;
  }

  gatePos(i: number, side: -1 | 1) {
    const scale = this.gateScale(i);
    const w = this.gateWidth(i);
    const h = this.gateHeight(i);
    const y = this.gateY(i);
    const t = clamp(y / this.deckY, 0, 1);
    const edge = this.W * (0.14 - 0.128 * t);
    const x = side === -1 ? edge + this.W * 0.01 + w * 0.5 : this.W - edge - this.W * 0.01 - w * 0.5;
    const rot = -side * 0.068;
    return { x, y, w, h, scale, rot, t };
  }

  formationRows(units: number) {
    return clamp(Math.ceil(Math.max(units, 1) / FORMATION_COLS), 1, Math.ceil(MAX_UNITS / FORMATION_COLS));
  }

  formationTop(units: number) {
    const rows = this.formationRows(units);
    return this.fireBottomY - (rows - 1) * this.rowGap;
  }

  formationXRange() {
    const pad = 0.012 * this.W;
    return { left: this.laneLeft(this.fireBottomY) + pad, right: this.laneRight(this.fireBottomY) - pad };
  }

  /** Returns the deterministic slot position for unit `index` in a formation of `units`. */
  blueUnitPos(index: number, units: number, topY: number) {
    const shown = Math.min(units, MAX_UNITS);
    const { left, right } = this.formationXRange();
    const fullRows = Math.floor(shown / FORMATION_COLS);
    const rem = shown % FORMATION_COLS;
    const totalRows = Math.max(1, fullRows + (rem > 0 ? 1 : 0));
    // Front rows fill first, remainder sits centered in the rear row.
    let row = 0;
    let col = 0;
    let colsInRow = FORMATION_COLS;
    let countInRow = FORMATION_COLS;
    if (index < fullRows * FORMATION_COLS) {
      row = Math.floor(index / FORMATION_COLS);
      col = index % FORMATION_COLS;
    } else {
      row = fullRows;
      col = index - fullRows * FORMATION_COLS;
      colsInRow = FORMATION_COLS;
      countInRow = rem > 0 ? rem : FORMATION_COLS;
    }
    const offset = (colsInRow - countInRow) / 2;
    const x = lerp(left, right, (col + offset + 0.5) / FORMATION_COLS);
    const y = topY + Math.min(row, totalRows - 1) * this.rowGap;
    return { x, y, row, col };
  }

  laneCenterX(zone: LaneZone) {
    if (zone === 'left') return this.W * 0.19;
    if (zone === 'right') return this.W * 0.81;
    return this.W * 0.5;
  }

  clampRoverX(x: number) {
    return clamp(x, this.W * 0.135, this.W * 0.865);
  }

  clampRoverY(y: number) {
    return clamp(y, this.roverYMin, this.roverYMax);
  }
}
