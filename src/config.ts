/** Shared layout + balance numbers. Change values here, not in scene logic. */

export const GAME_WIDTH = 180;
export const GAME_HEIGHT = 320;
export const COURT_HEIGHT = 200;
export const BUTTON_AREA_HEIGHT = 120;

export const CONFIG = {
  shotMeterMs: 600,
  perfectFreezeMs: 60,
  actionClockMs: 8000,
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
  levels: {
    1: {
      greenWidth: 0.25,
      actionClockMs: 8000,
    },
  },
} as const;

export type LevelId = keyof typeof CONFIG.levels;
