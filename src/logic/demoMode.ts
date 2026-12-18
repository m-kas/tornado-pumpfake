/**
 * Demo presentation + run rules for the title-screen arcade attract mode.
 */

import { CONFIG, levelConfig, type LevelTuning } from '../config';
import type { GameMode } from './modes';
import { DEFAULT_MODE } from './modes';

/** Presentation gate — one place; GameScene reads this instead of scattered ifs. */
export type DemoFlags = {
  demo: true;
  showHud: false;
  showButtons: false;
  showLabels: false;
  showMeter: false;
  emitAudio: false;
  vibrate: false;
  saveRecords: false;
  saveSelection: false;
  shake: false;
  sparks: false;
  /** Soft dim so logo / GRAJ stay readable (~45% brightness). */
  courtDimAlpha: number;
};

export const DEMO_FLAGS: DemoFlags = {
  demo: true,
  showHud: false,
  showButtons: false,
  showLabels: false,
  showMeter: false,
  emitAudio: false,
  vibrate: false,
  saveRecords: false,
  saveSelection: false,
  shake: false,
  sparks: false,
  courtDimAlpha: 0.55,
};

/** Pause before each bot action so the attract mode is readable. */
export const DEMO_ACTION_PAUSE_MIN_MS = 300;
export const DEMO_ACTION_PAUSE_MAX_MS = 600;

/** Freeze attract mode if FPS stays below this for DEMO_FPS_WINDOW_MS. */
export const DEMO_FPS_MIN = 45;
export const DEMO_FPS_WINDOW_MS = 2000;

/** Attract mode uses levels 4–6 (defender, crossovers, ankle, lean). */
export function pickDemoLevel(random: () => number): number {
  return 4 + Math.min(2, Math.floor(random() * 3));
}

/** Infinite run: no lives loss end, no level-up banners, no Money Ball, long clock. */
export function createDemoGameMode(level: number): GameMode {
  const locked = Math.max(4, Math.min(6, Math.floor(level)));
  const base = levelConfig(locked);
  const tuning: LevelTuning = {
    ...base,
    // Effectively no shot-clock expiry in attract mode.
    actionClockMs: 60_000,
  };
  return {
    ...DEFAULT_MODE,
    hasTutorLevel: false,
    startingLives: 99,
    makesToLevelUp: 9999,
    moneyBallChance: 0,
    lifeOnStreakAt: 0,
    levelTuning: () => tuning,
    isGameOver: () => false,
  };
}

/** Keep CONFIG import used (lives reference for docs / future). */
void CONFIG.lives;
