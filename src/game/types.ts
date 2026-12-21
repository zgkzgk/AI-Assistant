export type GamePhase = 'attract' | 'playing' | 'paused' | 'gameover';
export type Lane = 'left' | 'center' | 'right';

export interface HudState {
  phase: GamePhase;
  defense: number;
  score: number;
  wave: number;
  combo: number;
  charge: number;
  overdrive: number;
  units: number;
  leftKills: number;
  rightKills: number;
  muted: boolean;
  lane: Lane;
  best: number;
}

export interface RunResult {
  score: number;
  wave: number;
  best: number;
  isNewBest: boolean;
}
