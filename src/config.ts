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
  /** When true, defender can enter WYCHYLONY. */
  leanEnabled: boolean;
  /** Min/max gap between lean attempts (ms). */
  leanIntervalMinMs: number;
  leanIntervalMaxMs: number;
  /** Chance to enter WYCHYLONY when an attempt fires. */
  leanChance: number;
  /** Duration of WYCHYLONY. */
  leanMs: number;
  /**
   * Cross-possession "read" of the player's scoring method (PRZEJRZAŁ CIĘ!).
   * Coach mode reuses this with stronger values.
   */
  methodMemory: MethodMemoryConfig;
};

export type MethodMemoryConfig = {
  enabled: boolean;
  /** Consecutive makes with the same method before the next try is punished. */
  triggerAfterMakes: number;
  /** Multiply reaction delay when the read is active. */
  reactionFactor: number;
  /** Subtract from bite chance when the read is active (0–1). */
  bitePenalty: number;
  /**
   * When set, multiply bite chance instead of subtracting `bitePenalty`.
   * Coach "rozgryzł cię" uses 0.5 (half the chance). Classic leaves this unset.
   */
  biteFactor?: number;
};

export type LevelTuning = {
  greenWidth: number;
  actionClockMs: number;
  hasDefender: boolean;
  defender: DefenderProfile | null;
  /** One-line tip shown on the level-up banner (empty = no tip). */
  bannerTip: string;
};

const SLIDE_MS = 250;
const AIR_MS = 700;
const STUNNED_MS = 1200;
const FAKE_REPEAT = 0.25;
const CROSS_REPEAT = 0.7;
const LEAN_INTERVAL_MIN = 2000;
const LEAN_INTERVAL_MAX = 3000;
const LEAN_CHANCE = 0.3;
const LEAN_MS = 600;

const METHOD_MEMORY_OFF: MethodMemoryConfig = {
  enabled: false,
  triggerAfterMakes: 2,
  reactionFactor: 0.5,
  bitePenalty: 0.3,
};

const METHOD_MEMORY_ON: MethodMemoryConfig = {
  enabled: true,
  triggerAfterMakes: 2,
  reactionFactor: 0.5,
  bitePenalty: 0.3,
};

function profile(partial: {
  reactionMs: number;
  biteChance: number;
  blockChance: number;
  leanEnabled: boolean;
  methodMemoryEnabled: boolean;
  fakeRepeatPenalty?: number;
  crossoverRepeatFactor?: number;
  methodMemory?: MethodMemoryConfig;
}): DefenderProfile {
  return {
    reactionMs: partial.reactionMs,
    slideMs: SLIDE_MS,
    biteChance: partial.biteChance,
    blockChance: partial.blockChance,
    airMs: AIR_MS,
    stunnedMs: STUNNED_MS,
    fakeRepeatPenalty: partial.fakeRepeatPenalty ?? FAKE_REPEAT,
    crossoverRepeatFactor: partial.crossoverRepeatFactor ?? CROSS_REPEAT,
    leanEnabled: partial.leanEnabled,
    leanIntervalMinMs: LEAN_INTERVAL_MIN,
    leanIntervalMaxMs: LEAN_INTERVAL_MAX,
    leanChance: LEAN_CHANCE,
    leanMs: LEAN_MS,
    methodMemory:
      partial.methodMemory ??
      (partial.methodMemoryEnabled ? METHOD_MEMORY_ON : METHOD_MEMORY_OFF),
  };
}

export const CONFIG = {
  /** Fixed logic step. `run.advance()` is called only on multiples of this. */
  logicStepMs: 10,
  shotMeterMs: 600,
  /**
   * If the shot was OPEN while charging and the defender started covering at most
   * this many ms before release, the shot still counts as OPEN (Etap 9b).
   */
  openGraceMs: 100,
  /** After the meter hits 100%, wait this long then auto-release as a weak shot. */
  fullMeterHoldMs: 150,
  perfectFreezeMs: 60,
  clockLowMs: 3000,
  /** Last second of the shot clock — buzzer-beater window. */
  buzzerBeaterMs: 1000,
  lives: 4,
  makesToLevelUp: 3,
  /** Uncontested lay-up — a free lane always scores (Etap 9b). */
  layupMakeChance: 1,
  /**
   * Contested sliding lay-up make chance. Kept at 45% so raising the free
   * lay-up to 1 does not lift this to 50%.
   */
  layupContestedMakeChance: 0.45,
  /** Contested make chance multiplier when the block misses. */
  contestMakeFactor: 0.5,
  /**
   * Lay-up make multiplier when driving into a defender who has already started sliding.
   * Drive during the reaction delay (not yet moving) stays uncontested.
   * Contested chance is `layupContestedMakeChance` (not this factor × layupMakeChance).
   */
  slideDriveContestFactor: 0.5,
  /** Action pressed within this window before an anim ends is queued. */
  inputBufferMs: 150,
  /** Keep slightly under L5 reaction (300 ms) so a post-anim drive can still be free. */
  crossoverAnimMs: 250,
  driveAnimMs: 400,
  /** Full pump-fake visual: set → pump → back (shares below). */
  fakeAnimMs: 280,
  /** Fraction of fakeAnimMs spent on each pose (must sum to 1). */
  fakeAnimSetShare: 0.2,
  fakeAnimPumpShare: 0.5,
  fakeAnimBackShare: 0.3,
  /** Visual-only defender hop when the pump frame starts (does not touch OPEN/state). */
  fakeDefenderHopDelayMs: 40,
  /** Shot release pose duration before follow-through. */
  releasePoseMs: 100,
  /**
   * Max air time from release to land (even while the ball is still flying).
   * Equals releasePoseMs + followThroughMaxMs; keep ≤ 300 ms (Etap 6b §5).
   */
  shotAirMaxMs: 220,
  /**
   * Hang at followThroughJumpPx (2 px) after release before land — 120 ms.
   * releasePoseMs + this ≤ shotAirMaxMs ≤ 300 ms.
   */
  followThroughMaxMs: 120,
  /** Landing pose after hang ends / ball arrives. */
  landPoseMs: 100,
  /** Jump height during release (px); shadow stays on the floor. */
  releaseJumpPx: 4,
  /** Jump height during follow-through hang (px). */
  followThroughJumpPx: 2,
  ankleBreakerSlowMoMs: 500,
  ankleBreakerTimeScale: 0.3,
  levelBannerMs: 1500,
  /** Quiet gap after a possession before the next tip-off (ball lands, result readable). */
  possessionRestartMs: 700,
  /**
   * Court dim at the end of restart (not on make): 75 ms darken → reset at 60% →
   * 75 ms brighten. Total matches possessionDimMs.
   */
  possessionDimMs: 150,
  /** Peak overlay alpha during the possession dim. */
  possessionDimPeak: 0.6,
  /** Approximate ball-flight durations (must match visual tweens). */
  ballFlightMs: {
    swish: 600,
    rim_in: 680,
    rim_out: 800,
    airball: 540,
    bounce_out: 760,
  },
  /** Roughly every fifth possession. */
  moneyBallChance: 0.2,
  /** Restore one life when streak reaches this (0 = off). Cap at CONFIG.lives. */
  lifeOnStreakAt: 6,
  points: {
    three: 3,
    layup: 2,
    swishBonus: 1,
    ankleBreakerBonus: 2,
    buzzerBeaterBonus: 1,
  },
  streak: {
    x2At: 3,
    x3At: 6,
  },
  shotZones: {
    /** Green band starts at this fill (0–1). */
    greenStart: 0.55,
    greenMake: 0.95,
    /** OPEN green-zone release always scores. Contested green still uses greenMake. */
    greenOpenMake: 1,
    yellowMake: 0.7,
    redMake: 0.25,
    /** Yellow width on each side of green (fraction of meter). */
    yellowBand: 0.12,
    /** Misses released before this fill are AIRBALLs. */
    airballBefore: 0.3,
  },
  /** Fixed levels 1–5. Level 6+ uses scaling below. */
  levels: {
    1: {
      greenWidth: 0.25,
      actionClockMs: 8000,
      hasDefender: false,
      defender: null,
      bannerTip: '',
    },
    2: {
      greenWidth: 0.2,
      actionClockMs: 8000,
      hasDefender: true,
      defender: profile({
        reactionMs: 700,
        biteChance: 0.8,
        blockChance: 0.35,
        leanEnabled: false,
        methodMemoryEnabled: false,
      }),
      bannerTip: 'Zwód albo crossover, potem rzut',
    },
    3: {
      greenWidth: 0.19,
      actionClockMs: 8000,
      hasDefender: true,
      defender: profile({
        reactionMs: 600,
        biteChance: 0.72,
        blockChance: 0.42,
        leanEnabled: false,
        methodMemoryEnabled: true,
      }),
      bannerTip: 'Obrońca pamięta. Zmieniaj zagrania.',
    },
    4: {
      greenWidth: 0.18,
      actionClockMs: 6500,
      hasDefender: true,
      defender: profile({
        reactionMs: 550,
        biteChance: 0.68,
        blockChance: 0.48,
        leanEnabled: false,
        methodMemoryEnabled: true,
      }),
      bannerTip: 'Mniej czasu na akcję',
    },
    5: {
      greenWidth: 0.17,
      actionClockMs: 6500,
      hasDefender: true,
      defender: profile({
        reactionMs: 500,
        biteChance: 0.64,
        blockChance: 0.52,
        leanEnabled: true,
        methodMemoryEnabled: true,
      }),
      bannerTip: 'Obrońca się wychyla? Wchodź pod kosz.',
    },
  } satisfies Record<number, LevelTuning>,
  /** Scaling applied from level 6 onward (base = level 5). */
  levelScale: {
    fromLevel: 6,
    reactionMsDelta: -40,
    reactionMsMin: 220,
    biteChanceDelta: -0.03,
    biteChanceMin: 0.35,
    blockChanceDelta: 0.06,
    blockChanceMax: 0.88,
    actionClockMs: 5500,
    greenWidthDelta: -0.013,
    greenWidthMin: 0.08,
  },
  /** Etap 8h character-animation timings and sizes (visual only, not balance). */
  fx: {
    dribbleSelectCycleMs: 500,
    dribbleGameCycleMs: 333,
    dribbleFallShare: 0.45,
    dribbleHandX: 6,
    dribbleHandY: -13,
    dribbleFloorY: -3,
    dribbleFrameSplitY: -9,
    selectDribblesBeforeCross: 4,
    selectDribblesOtherHand: 2,
    blinkGapMinMs: 2500,
    blinkGapMaxMs: 5000,
    blinkClosedMs: 120,
    dustLifeMs: 250,
    dustPixels: 5,
    dustFallPixels: 8,
    dustSpreadMinPx: 3,
    dustSpreadMaxPx: 5,
    dustFallSpreadPx: 8,
    dustMaxClouds: 2,
    starsMs: 1200,
    starsReducedMs: 1000,
    starCount: 3,
    starEllipseW: 8,
    starEllipseH: 3,
    starBlinkMs: 120,
    trailEveryMs: 60,
    trailLifeMs: 150,
    trailMax: 4,
    trailLenMinPx: 4,
    trailLenMaxPx: 6,
    trailAlpha: 0.6,
  },
  /**
   * Coach easter-egg mode (Etap 9). Balance lives here; classic levels stay untouched.
   * Levels 1–4 are table values. Level 5+ scales from level 4 with the limits below.
   */
  coach: {
    widocznyOdRazu: false,
    podpowiedzOdPoziomu: 6,
    unlockTaps: 5,
    unlockWindowMs: 3000,
    logoShakeMs: 80,
    unlockBoardMs: 1500,
    whistleVolumes: [0.25, 0.5, 0.75, 1] as const,
    shoutGapMs: 3000,
    shoutHoldMs: 1500,
    fingerMs: 600,
    makesToLevelUp: 2,
    scoreMultiplier: 2,
    starFromLevel: 5,
    fakeRepeatPenalty: 0.35,
    crossoverRepeatFactor: 0.6,
    methodMemory: {
      enabled: true,
      triggerAfterMakes: 2,
      reactionFactor: 0.5,
      bitePenalty: 0,
      biteFactor: 0.5,
    } satisfies MethodMemoryConfig,
    levels: {
      1: { reactionMs: 450, biteChance: 0.65, blockChance: 0.65, actionClockMs: 6000, greenWidth: 0.16 },
      2: { reactionMs: 330, biteChance: 0.5, blockChance: 0.75, actionClockMs: 5000, greenWidth: 0.13 },
      3: { reactionMs: 240, biteChance: 0.4, blockChance: 0.85, actionClockMs: 4000, greenWidth: 0.1 },
      4: { reactionMs: 180, biteChance: 0.3, blockChance: 0.9, actionClockMs: 4000, greenWidth: 0.08 },
    },
    levelScale: {
      fromLevel: 5,
      reactionMsDelta: -15,
      reactionMsMin: 120,
      biteChanceDelta: -0.03,
      biteChanceMin: 0.15,
      blockChanceDelta: 0.01,
      blockChanceMax: 0.95,
      actionClockMs: 3500,
      greenWidthDelta: -0.005,
      greenWidthMin: 0.06,
    },
    okrzyki: {
      start: ['DO ROBOTY!', 'SKUPIENIE!'],
      block: ['ZA WOLNO!', 'NIE TĘDY!', 'WYŻEJ!'],
      fooled: ['DOBRY ZWÓD!', 'MASZ MNIE!'],
      read: ['ZNAM TO!', 'ZMIEŃ COŚ!'],
      make: ['NIEŹLE!', 'DOBRZE!', 'ŁADNIE!'],
      miss: ['NOGI!', 'ŁOKIEĆ!', 'PATRZ NA KOSZ!'],
      foul: ['NIE PCHAJ!'],
      clock: ['SZYBCIEJ!'],
      life: ['GŁOWA DO GÓRY!', 'DO KOŃCA!'],
    },
    werdykty: {
      1: 'JUTRO TRENING O 18:30. BEZ SPÓŹNIEŃ!',
      2: 'NOGI I ŁOKIEĆ. JUTRO O 18:30 POPRAWIAMY.',
      3: 'JEST LEPIEJ. JUTRO O 18:30 DOKOŃCZYMY.',
      4: 'DOBRA ROBOTA! TAK TRZYMAJ.',
      5: 'BRAWO! TYM RAZEM MNIE POKONAŁEŚ.',
      7: 'NIE MAM PYTAŃ. WIDZĘ CIĘ W PIERWSZEJ PIĄTCE!',
    },
  },
} as const;

/** Level 2 profile — exported for tests that pin stage-2 matrix numbers. */
export const LEVEL_2_DEFENDER: DefenderProfile = CONFIG.levels[2].defender!;

export function levelConfig(level: number): LevelTuning {
  const n = Math.max(1, Math.floor(level));
  if (n <= 5) {
    return CONFIG.levels[n as 1 | 2 | 3 | 4 | 5];
  }

  const base = CONFIG.levels[5];
  const steps = n - 5;
  const scale = CONFIG.levelScale;
  const def = base.defender!;
  return {
    greenWidth: Math.max(scale.greenWidthMin, base.greenWidth + scale.greenWidthDelta * steps),
    actionClockMs: scale.actionClockMs,
    hasDefender: true,
    bannerTip: n === 6 ? 'Obrońca jest szybszy' : '',
    defender: {
      ...def,
      reactionMs: Math.max(scale.reactionMsMin, def.reactionMs + scale.reactionMsDelta * steps),
      biteChance: Math.max(scale.biteChanceMin, def.biteChance + scale.biteChanceDelta * steps),
      blockChance: Math.min(scale.blockChanceMax, def.blockChance + scale.blockChanceDelta * steps),
      leanEnabled: true,
    },
  };
}

/** Defender profile for a level. Logic must receive this object — never read CONFIG itself. */
export function defenderProfileForLevel(level: number): DefenderProfile | null {
  return levelConfig(level).defender;
}

const COACH_FAKE_REPEAT = CONFIG.coach.fakeRepeatPenalty;
const COACH_CROSS_REPEAT = CONFIG.coach.crossoverRepeatFactor;

function coachDefender(partial: {
  reactionMs: number;
  biteChance: number;
  blockChance: number;
}): DefenderProfile {
  return profile({
    ...partial,
    leanEnabled: true,
    methodMemoryEnabled: true,
    fakeRepeatPenalty: COACH_FAKE_REPEAT,
    crossoverRepeatFactor: COACH_CROSS_REPEAT,
    methodMemory: CONFIG.coach.methodMemory,
  });
}

/** Coach level table. Level 5+ scales from level 4 with CONFIG.coach.levelScale limits. */
export function coachLevelConfig(level: number): LevelTuning {
  const n = Math.max(1, Math.floor(level));
  const table = CONFIG.coach.levels;
  if (n <= 4) {
    const row = table[n as 1 | 2 | 3 | 4];
    return {
      greenWidth: row.greenWidth,
      actionClockMs: row.actionClockMs,
      hasDefender: true,
      bannerTip: '',
      defender: coachDefender(row),
    };
  }
  const base = table[4];
  const steps = n - 4;
  const scale = CONFIG.coach.levelScale;
  return {
    greenWidth: Math.max(scale.greenWidthMin, base.greenWidth + scale.greenWidthDelta * steps),
    actionClockMs: scale.actionClockMs,
    hasDefender: true,
    bannerTip: '',
    defender: coachDefender({
      reactionMs: Math.max(scale.reactionMsMin, base.reactionMs + scale.reactionMsDelta * steps),
      biteChance: Math.max(scale.biteChanceMin, base.biteChance + scale.biteChanceDelta * steps),
      blockChance: Math.min(scale.blockChanceMax, base.blockChance + scale.blockChanceDelta * steps),
    }),
  };
}

/** Verdict sentence for the highest coach level reached in this game. */
export function coachVerdict(level: number): string {
  const n = Math.max(1, Math.floor(level));
  if (n >= 7) return CONFIG.coach.werdykty[7];
  if (n >= 5) return CONFIG.coach.werdykty[5];
  if (n === 4) return CONFIG.coach.werdykty[4];
  if (n === 3) return CONFIG.coach.werdykty[3];
  if (n === 2) return CONFIG.coach.werdykty[2];
  return CONFIG.coach.werdykty[1];
}
