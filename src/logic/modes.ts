import { CONFIG, levelConfig, type LevelTuning } from '../config';

export type GameModeId = 'classic';

/**
 * Round rules as data. Classic is the first mode; coach / daily challenge become
 * additional objects later — the scene should not branch on mode id.
 */
export type GameMode = {
  id: GameModeId;
  /** Display name for records / game over. */
  label: string;
  makesToLevelUp: number;
  /** Multiplier applied after streak and money ball (coach uses 2). */
  scoreMultiplier: number;
  /** Level 1 has no defender and mistakes cost no lives. */
  hasTutorLevel: boolean;
  startingLives: number;
  moneyBallChance: number;
  lifeOnStreakAt: number;
  levelTuning(level: number): LevelTuning;
  /** End the run when lives hit zero. */
  isGameOver(lives: number): boolean;
};

export const CLASSIC_MODE: GameMode = {
  id: 'classic',
  label: 'Klasyczny',
  makesToLevelUp: CONFIG.makesToLevelUp,
  scoreMultiplier: 1,
  hasTutorLevel: true,
  startingLives: CONFIG.lives,
  moneyBallChance: CONFIG.moneyBallChance,
  lifeOnStreakAt: CONFIG.lifeOnStreakAt,
  levelTuning: levelConfig,
  isGameOver(lives: number): boolean {
    return lives <= 0;
  },
};

export const DEFAULT_MODE: GameMode = CLASSIC_MODE;

export function modeById(id: GameModeId): GameMode {
  if (id === 'classic') return CLASSIC_MODE;
  return CLASSIC_MODE;
}
