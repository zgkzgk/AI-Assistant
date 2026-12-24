export type Lane = 'left' | 'center' | 'right';
export type Phase = 'attract' | 'playing' | 'paused' | 'gameover';

export interface BossHud {
  hp: number;
  maxHp: number;
  active: boolean;
  arrived: boolean;
}

export interface HudState {
  phase: Phase;
  defense: number;
  wave: number;
  waveProgress: number; // 0..1
  score: number;
  best: number;
  units: number;
  combo: number;
  comboT: number; // 0..1 grace progress
  overdrive: number; // seconds left
  charge: number; // 0..1
  lane: Lane;
  boss: BossHud | null;
  leftKills: number;
  rightKills: number;
  reason: string;
  newRecord: boolean;
  enemies: number;
  spawnLeft: number;
  muted: boolean;
  waveFlash: boolean;
}

export const initialHud: HudState = {
  phase: 'attract',
  defense: 100,
  wave: 1,
  waveProgress: 0.35,
  score: 0,
  best: 0,
  units: 160,
  combo: 0,
  comboT: 1,
  overdrive: 0,
  charge: 0.35,
  lane: 'center',
  boss: null,
  leftKills: 5,
  rightKills: 888,
  reason: '',
  newRecord: false,
  enemies: 0,
  spawnLeft: 0,
  muted: false,
  waveFlash: false,
};
