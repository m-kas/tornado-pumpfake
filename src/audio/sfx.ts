/**
 * ZzFX parameter tables for every cue (Etap 7).
 * Arrays are `[volume, randomness, frequency, attack, sustain, release, shape, …]`.
 * Playback goes through the audio engine so Vitest never constructs an AudioContext.
 */

export const SfxId = {
  /** Soft floor “tup” — dribble / bounce (quietest in the mix). */
  Dribble: 'dribble',
  /** Shoe squeak on crossover. */
  Crossover: 'crossover',
  /** Defender shoe squeak when fake bites. */
  FakeSqueak: 'fakeSqueak',
  /** Short crowd “ooo” (fake bite / block). */
  CrowdOoo: 'crowdOoo',
  /** Low “bzzt” for PRZEJRZAŁ CIĘ!. */
  MethodBzzt: 'methodBzzt',
  /** Shot release “fiuu”. */
  Shot: 'shot',
  /** Bright “ding” on IDEALNIE release. */
  IdealDing: 'idealDing',
  /** Metal rim “klang”. */
  Rim: 'rim',
  /** Dull board “łup”. */
  Board: 'board',
  /** Net swish. */
  Swish: 'swish',
  /** Floor bounce after flight (volume scaled per hop). */
  FloorBounce: 'floorBounce',
  /** Block hand slap “plask”. */
  Block: 'block',
  /** Referee whistle (foul / future coach). */
  Whistle: 'whistle',
  /** Crowd “uuu” on ankle breaker. */
  AnkleCrowd: 'ankleCrowd',
  /** Shot-clock second tick. */
  ClockTick: 'clockTick',
  /** Shot-clock buzzer. */
  Buzzer: 'buzzer',
  /** MONEY BALL make “ka-ching”. */
  MoneyBall: 'moneyBall',
  /** Life lost “bum”. */
  LifeLost: 'lifeLost',
  /** Life restored upward arpeggio. */
  LifeGain: 'lifeGain',
  /** Record broken fanfare. */
  RecordFanfare: 'recordFanfare',
  /** Level banner fanfare. */
  LevelFanfare: 'levelFanfare',
  /** Soft click when dismissing a banner. */
  BannerClick: 'bannerClick',
  /** Descending game-over melody. */
  GameOver: 'gameOver',
  /** Quiet UI click (menu / cards / buttons). */
  UiClick: 'uiClick',
} as const;

export type SfxIdName = (typeof SfxId)[keyof typeof SfxId];

export const SFX_IDS: readonly SfxIdName[] = Object.values(SfxId);

/** ZzFX parameter packs (holes = library defaults). No AudioContext at import. */
export const SFX: Record<SfxIdName, (number | undefined)[]> = {
  // Quiet rubber floor tup.
  [SfxId.Dribble]: [0.22, 0.05, 110, , 0.01, 0.06, 1, 1.4, -3, , , , , 0.35],
  // Lateral shoe squeak.
  [SfxId.Crossover]: [0.55, 0.1, 650, 0.01, , 0.12, 3, 1.8, -12, , , , , 0.3, , 0.1],
  // Defender bite squeak (slightly higher).
  [SfxId.FakeSqueak]: [0.5, 0.08, 720, 0.01, , 0.1, 3, 1.6, -10, , , , , 0.25],
  // Short crowd “ooo”.
  [SfxId.CrowdOoo]: [0.55, 0.05, 200, 0.04, 0.2, 0.25, 2, 0.55, 1.2, , , , , 0.12, 0.35, , 0.15, 0.65],
  // Low method-read buzz.
  [SfxId.MethodBzzt]: [0.45, 0.02, 90, , 0.04, 0.08, 1, 0.4, , , , , , 0.5, , 0.4],
  // Release whoosh “fiuu”.
  [SfxId.Shot]: [0.4, 0.05, 280, 0.02, 0.05, 0.16, 1, 1.4, -2, , , , , , , , 0.08],
  // Ideal release ding.
  [SfxId.IdealDing]: [0.5, 0.01, 880, 0.01, 0.04, 0.18, 1, 1.8, , 0.15, 440, 0.05],
  // Rim clang.
  [SfxId.Rim]: [0.65, 0.08, 420, , 0.01, 0.18, 1, 2.2, , , 200, 0.05, , 0.2],
  // Backboard thud.
  [SfxId.Board]: [0.6, 0.06, 160, , 0.02, 0.14, 4, 1.2, , , , , , 0.45],
  // Net swish (variant B — softer mid + short high tail).
  [SfxId.Swish]: [
    0.88, 0, 500, 0.015, 0.05, 0.25, 4, 1, -0.5, 0, 0, 0, 0.05, 0, 0, 0, 0, 1, 0, 0.35, -2000,
  ],
  // Floor bounce (caller lowers volume per hop).
  [SfxId.FloorBounce]: [0.4, 0.05, 130, , 0.01, 0.07, 1, 1.3, -2, , , , , 0.4],
  // Block slap.
  [SfxId.Block]: [0.9, 0.05, 90, , 0.02, 0.12, 4, 1.6, , , , , , 0.55, , 0.15],
  // Referee whistle.
  [SfxId.Whistle]: [0.55, 0.02, 1400, 0.02, 0.12, 0.08, 1, 0.6, , , 200, 0.04, , , 0.2],
  // Ankle-breaker crowd “uuu”.
  [SfxId.AnkleCrowd]: [0.75, 0.05, 170, 0.06, 0.4, 0.45, 2, 0.55, 1.6, , , , , 0.15, 0.45, , 0.22, 0.7],
  // Clock tick.
  [SfxId.ClockTick]: [0.35, 0.01, 880, , , 0.04, 0, 1],
  // End-of-clock buzzer.
  [SfxId.Buzzer]: [0.8, 0.01, 140, 0.02, 0.25, 0.05, 1, 0.3, , , , , , , , , , 0.9],
  // Money-ball ka-ching.
  [SfxId.MoneyBall]: [0.55, 0.02, 660, 0.01, 0.05, 0.2, 1, 1.4, , 0.25, 330, 0.08, 0.12],
  // Life lost thud.
  [SfxId.LifeLost]: [0.7, 0.04, 70, , 0.03, 0.2, 4, 1.1, , , , , , 0.4],
  // Life gain arpeggio.
  [SfxId.LifeGain]: [0.5, 0.02, 440, 0.01, 0.05, 0.22, 1, 1.5, , 0.3, 220, 0.06, 0.1],
  // Record fanfare.
  [SfxId.RecordFanfare]: [0.6, 0.02, 520, 0.01, 0.1, 0.28, 1, 1.3, , 0.35, 260, 0.1, 0.15],
  // Level-up fanfare.
  [SfxId.LevelFanfare]: [0.55, 0.02, 440, 0.01, 0.08, 0.22, 1, 1.2, , 0.25, 220, 0.08, 0.12],
  // Soft banner / UI dismiss click.
  [SfxId.BannerClick]: [0.3, 0.02, 520, , , 0.04, 0, 1],
  // Game-over descending tone.
  [SfxId.GameOver]: [0.6, 0.02, 220, 0.02, 0.22, 0.45, 1, 1.1, -4, , , , , , , , 0.1],
  // Quiet menu click.
  [SfxId.UiClick]: [0.28, 0.02, 480, , , 0.035, 0, 1],
};
