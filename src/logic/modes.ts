import { CONFIG, coachLevelConfig, levelConfig, type LevelTuning } from '../config';
/** Kept as a string so modes.ts does not import the roster module at runtime cycle risk. */
const COACH_ID = 'trener';

export type GameModeId = 'classic' | 'coach';

/**
 * Round rules as data. Classic is the first mode; coach is a second object.
 * The scene reads these fields and does not branch on mode id.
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
  /** Banner shown when method memory fires. */
  readBanner: string;
  /** When set, this player defends every possession. */
  fixedOpponentId: string | null;
  /** Open the run on a VS / banner card before the first possession. */
  openingBanner: boolean;
  /** Court tip on the tutor level. */
  showTutorTip: boolean;
  /** Replay button copy on the result card. */
  replayLabel: string;
  vsTitle(level: number, opening: boolean): string;
  vsCaption(level: number, opening: boolean): string | null;
  /** Select meta under the name uses the coach record line. */
  selectCoachRecord: boolean;
  /** Result card shows the coach verdict instead of the rivalry fact. */
  coachVerdict: boolean;
  /** Opening VS card uses the whistle pose and whistle cue. */
  openingWhistle: boolean;
  /** LED board shouts between priority slogans. */
  ledShouts: boolean;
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
  readBanner: 'PRZEJRZAŁ CIĘ!',
  fixedOpponentId: null,
  openingBanner: false,
  showTutorTip: true,
  replayLabel: 'ZAGRAJ JESZCZE RAZ',
  vsTitle(level: number): string {
    return `POZIOM ${level}`;
  },
  vsCaption(level: number, opening: boolean): string | null {
    if (opening) return null;
    return level <= 2 ? 'PIERWSZY OBROŃCA' : 'NOWY OBROŃCA';
  },
  selectCoachRecord: false,
  coachVerdict: false,
  openingWhistle: false,
  ledShouts: false,
};

export const COACH_MODE: GameMode = {
  id: 'coach',
  label: 'Trener',
  makesToLevelUp: CONFIG.coach.makesToLevelUp,
  scoreMultiplier: CONFIG.coach.scoreMultiplier,
  hasTutorLevel: false,
  startingLives: CONFIG.lives,
  moneyBallChance: CONFIG.moneyBallChance,
  lifeOnStreakAt: CONFIG.lifeOnStreakAt,
  levelTuning: coachLevelConfig,
  isGameOver(lives: number): boolean {
    return lives <= 0;
  },
  readBanner: 'ROZGRYZŁ CIĘ!',
  fixedOpponentId: COACH_ID,
  openingBanner: true,
  showTutorTip: false,
  replayLabel: 'JESZCZE RAZ',
  vsTitle(_level: number, opening: boolean): string {
    return opening ? 'TRENER WCHODZI DO GRY' : `POZIOM ${_level}`;
  },
  vsCaption(level: number, opening: boolean): string | null {
    if (opening) return null;
    return level === CONFIG.coach.starFromLevel ? 'TRENER POKONANY!' : 'TRENER PRZYSPIESZA';
  },
  selectCoachRecord: true,
  coachVerdict: true,
  openingWhistle: true,
  ledShouts: true,
};

export const DEFAULT_MODE: GameMode = CLASSIC_MODE;

export function modeById(id: GameModeId | string | undefined): GameMode {
  if (id === 'coach') return COACH_MODE;
  return CLASSIC_MODE;
}
