export type GamePhase = 'attract' | 'playing' | 'paused' | 'gameover';
export type LaneZone = 'left' | 'center' | 'right';

export interface GameOverStats {
  score: number;
  wave: number;
  kills: number;
  bestCombo: number;
  maxUnits: number;
  timeSec: number;
}

export interface HudState {
  phase: GamePhase;
  score: number;
  best: number;
  wave: number;
  baseHp: number;
  maxBaseHp: number;
  units: number;
  combo: number;
  kills: number;
  zone: LaneZone;
  rightCharge: number;
  overdrive: boolean;
  leftHeroKills: number;
  rightHeroKills: number;
  bossHp: number | null;
  bossMaxHp: number | null;
  muted: boolean;
  gameOver: GameOverStats | null;
  isNewBest: boolean;
}

export const INITIAL_HUD: HudState = {
  phase: 'attract',
  score: 28460,
  best: 0,
  wave: 4,
  baseHp: 86,
  maxBaseHp: 100,
  units: 165,
  combo: 99,
  kills: 873,
  zone: 'left',
  rightCharge: 1,
  overdrive: true,
  leftHeroKills: 5,
  rightHeroKills: 868,
  bossHp: 600,
  bossMaxHp: 600,
  muted: false,
  gameOver: null,
  isNewBest: false,
};
