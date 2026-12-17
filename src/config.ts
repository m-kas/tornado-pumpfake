/** Shared layout + balance numbers. Change values here, not in scene logic. */

export const GAME_WIDTH = 180;
export const GAME_HEIGHT = 320;
export const COURT_HEIGHT = 200;
export const BUTTON_AREA_HEIGHT = 120;

export type DefenderProfile = {
  /** Delay before defender starts sliding after a crossover. */
  reactionMs: number;
  /** Time to slide onto the player's new side. */
  slideMs: number;
  /** Base chance the defender bites a pump fake. */
  biteChance: number;
  /** Chance to block a contested shot. */
  blockChance: number;
  /** Duration of W_POWIETRZU after a successful fake. */
  airMs: number;
  /** Duration of ZACHWIANY after fake + crossover. */
  stunnedMs: number;
  /** Bite chance drop per consecutive fake (percentage points as 0–1). */
  fakeRepeatPenalty: number;
  /** Multiply reaction delay by this for each consecutive crossover (0.7 = 30% faster). */
  crossoverRepeatFactor: number;
  /** WYCHYLONY is stage 3; profile carries the flag so logic stays generic. */
  leanEnabled: boolean;
};

export const CONFIG = {
  shotMeterMs: 600,
  /** After the meter hits 100%, wait this long then auto-release as a weak shot. */
  fullMeterHoldMs: 150,
  perfectFreezeMs: 60,
  clockLowMs: 3000,
  lives: 3,
  makesToLevelUp: 3,
  layupMakeChance: 0.9,
  /** Contested make chance multiplier when the block misses. */
  contestMakeFactor: 0.5,
  /** Action pressed within this window before an anim ends is queued. */
  inputBufferMs: 150,
  crossoverAnimMs: 300,
  driveAnimMs: 400,
  ankleBreakerSlowMoMs: 500,
  ankleBreakerTimeScale: 0.3,
  points: {
    three: 3,
    layup: 2,
    swishBonus: 1,
    ankleBreakerBonus: 2,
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
  hasDefender: boolean;
  defender: DefenderProfile | null;
};

const NO_DEFENDER: DefenderProfile | null = null;

/** Level 2 profile — stage 2 plays with these values once the tutor level ends. */
export const LEVEL_2_DEFENDER: DefenderProfile = {
  reactionMs: 700,
  slideMs: 250,
  biteChance: 0.8,
  blockChance: 0.5,
  airMs: 700,
  stunnedMs: 1200,
  fakeRepeatPenalty: 0.25,
  crossoverRepeatFactor: 0.7,
  leanEnabled: false,
};

const LEVEL_1: LevelTuning = {
  greenWidth: 0.25,
  actionClockMs: 8000,
  hasDefender: false,
  defender: NO_DEFENDER,
};

const LEVEL_2: LevelTuning = {
  greenWidth: 0.2,
  actionClockMs: 8000,
  hasDefender: true,
  defender: LEVEL_2_DEFENDER,
};

/** Per-level tuning. Stage 3 extends this table in one place. */
const LEVELS: Record<number, LevelTuning> = {
  1: LEVEL_1,
  2: LEVEL_2,
};

export function levelConfig(level: number): LevelTuning {
  return LEVELS[level] ?? LEVEL_2;
}

/** Defender profile for a level. Logic must receive this object — never read CONFIG itself. */
export function defenderProfileForLevel(level: number): DefenderProfile | null {
  return levelConfig(level).defender;
}
