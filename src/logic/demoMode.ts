/**
 * Demo presentation + run rules for the title-screen arcade attract mode.
 */

import { CONFIG, levelConfig, type LevelTuning } from '../config';
import type { GameMode } from './modes';
import { DEFAULT_MODE } from './modes';

/**
 * One presentation object for GameScene — replace scattered `if (this.demo)` gates.
 * Live play uses LIVE_PRESENTATION; attract mode uses DEMO_PRESENTATION.
 */
export type Presentation = {
  /** Attract-mode run (bot driver, FPS freeze, visibility pause). */
  demo: boolean;
  labels: boolean;
  meter: boolean;
  hud: boolean;
  buttons: boolean;
  sfx: boolean;
  shake: boolean;
  sparks: boolean;
  records: boolean;
  selection: boolean;
  /** Player can dismiss banners / ESC / end game. */
  interactive: boolean;
  musicLevel: boolean;
  clockTick: boolean;
  ankleSlowMo: boolean;
  /**
   * When false, menu owns LED showcase text; possession_start must not overwrite.
   * Flashes (SWISH / ANKLE / …) still allowed.
   */
  ledOpponentScroll: boolean;
  /** Soft dim so logo / GRAJ stay readable (~45% brightness). 0 = none. */
  courtDimAlpha: number;
};

export const DEMO_PRESENTATION: Presentation = {
  demo: true,
  labels: false,
  meter: false,
  hud: false,
  buttons: false,
  sfx: false,
  shake: false,
  sparks: false,
  records: false,
  selection: false,
  interactive: false,
  musicLevel: false,
  clockTick: false,
  ankleSlowMo: false,
  ledOpponentScroll: false,
  courtDimAlpha: 0.55,
};

export const LIVE_PRESENTATION: Presentation = {
  demo: false,
  labels: true,
  meter: true,
  hud: true,
  buttons: true,
  sfx: true,
  shake: true,
  sparks: true,
  records: true,
  selection: true,
  interactive: true,
  musicLevel: true,
  clockTick: true,
  ankleSlowMo: true,
  ledOpponentScroll: true,
  courtDimAlpha: 0,
};

/** @deprecated Prefer DEMO_PRESENTATION — kept as alias for older imports. */
export const DEMO_FLAGS = DEMO_PRESENTATION;

/** Pause only before the first action of a possession (director think time). */
export const DEMO_FIRST_PAUSE_MIN_MS = 400;
export const DEMO_FIRST_PAUSE_MAX_MS = 700;

/** Mid-play react between actions. */
export const DEMO_REACT_MIN_MS = 150;
export const DEMO_REACT_MAX_MS = 250;

/** @deprecated Director uses first-pause + react; kept for any stray callers. */
export const DEMO_ACTION_PAUSE_MIN_MS = DEMO_FIRST_PAUSE_MIN_MS;
export const DEMO_ACTION_PAUSE_MAX_MS = DEMO_FIRST_PAUSE_MAX_MS;

/** Freeze attract mode if FPS stays below this for DEMO_FPS_WINDOW_MS. */
export const DEMO_FPS_MIN = 45;
export const DEMO_FPS_WINDOW_MS = 2000;

/** Attract mode uses levels 4–6 (defender, crossovers, ankle, lean). */
export function pickDemoLevel(random: () => number): number {
  return 4 + Math.min(2, Math.floor(random() * 3));
}

/** Infinite run: no lives loss end, no level-up banners, no Money Ball; 8 s action clock. */
export function createDemoGameMode(level: number): GameMode {
  const locked = Math.max(4, Math.min(6, Math.floor(level)));
  const base = levelConfig(locked);
  const tuning: LevelTuning = {
    ...base,
    actionClockMs: 8000,
  };
  return {
    ...DEFAULT_MODE,
    hasTutorLevel: false,
    startingLives: 99,
    makesToLevelUp: 9999,
    moneyBallChance: 0,
    lifeOnStreakAt: 0,
    openingBanner: false,
    showTutorTip: false,
    levelTuning: () => tuning,
    isGameOver: () => false,
  };
}

/** Keep CONFIG import used (lives reference for docs / future). */
void CONFIG.lives;
