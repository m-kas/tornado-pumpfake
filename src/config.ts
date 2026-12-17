/** Shared layout + balance numbers. Change values here, not in scene logic. */

export const GAME_WIDTH = 180;
export const GAME_HEIGHT = 320;
export const COURT_HEIGHT = 200;
export const BUTTON_AREA_HEIGHT = 120;

export const CONFIG = {
  shotMeterMs: 600,
  /** After the meter hits 100%, wait this long then auto-release as a weak shot. */
  fullMeterHoldMs: 150,
  perfectFreezeMs: 60,
  clockLowMs: 3000,
  lives: 3,
  makesToLevelUp: 3,
  layupMakeChance: 0.9,
  points: {
    three: 3,
    layup: 2,
    swishBonus: 1,
  },
  streak: {
    x2At: 3,
    x3At: 6,
  },
  shotZones: {
    /** Green band starts at this fill (0–1). */
    greenStart: 0.55,
    greenMake: 0.95,
    yellowMake: 0.7,
    redMake: 0.25,
    /** Yellow width on each side of green (fraction of meter). */
    yellowBand: 0.12,
    /** Misses released before this fill are AIRBALLs. */
    airballBefore: 0.3,
  },
} as const;

export type LevelTuning = {
  greenWidth: number;
  actionClockMs: number;
};

const LEVEL_1: LevelTuning = { greenWidth: 0.25, actionClockMs: 8000 };

/** Per-level tuning. Stage 3 extends this table in one place. */
const LEVELS: Record<number, LevelTuning> = {
  1: LEVEL_1,
};

export function levelConfig(level: number): LevelTuning {
  return LEVELS[level] ?? LEVEL_1;
}
