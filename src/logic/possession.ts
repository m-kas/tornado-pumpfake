/**
 * Time-driven run / possession engine. GameScene renders from this;
 * balance simulation drives the same module — one source of timing truth.
 */

import { CONFIG, type DefenderProfile } from '../config';
import {
  GENERIC_RIVAL_ID,
  playerById,
  playerTag,
  ROSTER,
  type RosterPlayer,
} from '../data/roster';
import { buildDefenderOrder } from './defenderOrder';
import {
  applyCrossover,
  applyFake,
  createDefender,
  isOpen,
  resolveDriveVsDefender,
  tickDefender,
  tryLean,
  type DefenderSnapshot,
  type Side,
} from './defender';
import type { GameMode } from './modes';
import {
  createMethodMemory,
  readModifiers,
  recordScoringMethod,
  type MethodMemoryState,
} from './methodMemory';
import {
  createPossessionLog,
  logAction,
  scoringMethod,
  type PossessionLog,
} from './possessionLog';
import type { Rng } from './rng';
import {
  addPlayTime,
  addRivalry,
  createRunStats,
  noteAction,
  recordClockExpiry,
  recordShot,
  recordTurnover,
  setLevelReached,
  type RunStats,
} from './runStats';
import {
  blockFailReason,
  clockFailReason,
  formatFailResult,
  shotCountsAsOpen,
  shotMissReason,
} from './failReason';
import { formatScoreResult } from './labelLayout';
import { computeScore, isBuzzerBeater, shouldRestoreLife } from './scoring';
import {
  meterFromTimestamps,
  resolveLayup,
  resolveShot,
  type ReleaseQuality,
  type ShotKind,
  type ShotResult,
} from './shot';

export type PlayerInput = 'fake' | 'crossover' | 'drive' | 'shootStart' | 'shootRelease';

const KIND_LABEL: Record<ShotKind, string> = {
  swish: 'SWISH',
  rim_in: 'Z OBRĘCZY',
  rim_out: 'WYKRĘCONY',
  airball: 'AIRBALL',
  bounce_out: 'ODBITY',
};

export type RunPhase =
  | 'idle'
  | 'charging'
  | 'busy'
  | 'drive_anim'
  | 'flight'
  | 'banner'
  | 'restart'
  | 'game_over';

export type PossessionEndReason =
  | 'make'
  | 'miss'
  | 'block'
  | 'turnover'
  | 'clock'
  | 'game_over';

export type RunEvent =
  | { type: 'possession_start'; side: Side; level: number; moneyBall: boolean; defenderId: string | null }
  | { type: 'defender_changed'; state: string; side: Side }
  | { type: 'fake_bitten'; biteChance: number; defenderId: string | null }
  | { type: 'crossover'; side: Side; reactionMs: number; ankleCombo: boolean; leanTrap: boolean }
  | { type: 'signal'; text: string }
  | { type: 'quality'; quality: ReleaseQuality; open: boolean; contested: boolean }
  | { type: 'result'; text: string }
  | { type: 'shot_start' }
  | { type: 'shot_flight'; kind: ShotKind; moneyBall: boolean; durationMs: number }
  | {
      type: 'shot_resolved';
      kind: ShotKind | 'block' | 'layup';
      made: boolean;
      points: number;
      blocked: boolean;
      contested?: boolean;
      defenderId: string | null;
      /** Exposed for audio/FX — not a balance input. */
      buzzerBeater?: boolean;
      moneyBall?: boolean;
    }
  | { type: 'possession_end'; reason: PossessionEndReason }
  | { type: 'shot_clock_low' }
  | { type: 'blocked'; defenderId: string | null }
  | { type: 'ankle_breaker'; defenderId: string | null }
  | { type: 'turnover'; defenderId: string | null }
  | {
      type: 'level_banner';
      level: number;
      tip: string;
      durationMs: number;
      defenderLabel: string;
    }
  | { type: 'life_restored'; lives: number }
  | { type: 'life_lost'; lives: number; cause: 'block' | 'miss' | 'turnover' | 'clock' }
  | { type: 'record_broken'; score: number }
  | { type: 'money_ball'; first: boolean }
  | { type: 'game_over'; score: number; level: number; stats: RunStats }
  | { type: 'drive_start'; kind: 'layup' | 'turnover'; contested: boolean; durationMs: number }
  | { type: 'method_read'; text: string };

export type RunSnapshot = {
  phase: RunPhase;
  score: number;
  lives: number;
  level: number;
  streak: number;
  makes: number;
  clockMs: number;
  moneyBall: boolean;
  firstMakeDone: boolean;
  playerSide: Side;
  defender: DefenderSnapshot;
  profile: DefenderProfile | null;
  log: PossessionLog;
  stats: RunStats;
  charging: boolean;
  shootStartedAt: number;
  busyUntil: number;
  meterFill: number;
  greenWidth: number;
  gameOver: boolean;
  player: RosterPlayer | null;
  opponent: RosterPlayer | null;
  /** Defender ids for levels 2..current, in the order they took the floor. */
  defenders: string[];
};

type Buffered =
  | { kind: 'tap'; event: 'fake' | 'crossover' | 'drive'; at: number }
  | { kind: 'shoot'; startAt: number; releaseAt: number | null; at: number };

type PendingShot = {
  result: ShotResult;
  clockAtRelease: number;
  resolveAt: number;
};

type PendingDrive = {
  kind: 'layup' | 'turnover';
  ankleBreaker: boolean;
  contested: boolean;
  clockAtStart: number;
  resolveAt: number;
};

export type Run = {
  snapshot(): RunSnapshot;
  input(event: PlayerInput, at: number): RunEvent[];
  /** Level banner stays until the player taps or presses Space. */
  dismissBanner(at: number): RunEvent[];
  advance(now: number): RunEvent[];
};

export type CreateRunOptions = {
  mode: GameMode;
  planRng: Rng;
  actionRng: Rng;
  seed: number;
  /** Selected teammate. Defender order excludes this id. */
  playerId?: string;
  roster?: readonly RosterPlayer[];
  /** Optional: wouldBeatHighScore(score) for REKORD POBITY! */
  wouldBeatHighScore?: (score: number) => boolean;
  /** Debug: begin at this level with a level banner (full lives). */
  startLevel?: number;
};

export function createRun(opts: CreateRunOptions): Run {
  const { mode, planRng, actionRng, seed } = opts;
  const wouldBeat = opts.wouldBeatHighScore ?? (() => false);
  const roster = opts.roster ?? ROSTER;
  const playerId = opts.playerId && roster.some((player) => player.id === opts.playerId)
    ? opts.playerId
    : (roster[0]?.id ?? 'default');
  const human = playerById(playerId, roster) ?? null;
  // Fixed planRng prefix so later side / MONEY BALL rolls do not depend on play.
  let defenderOrder = buildDefenderOrder(planRng, roster, playerId, 24);

  const startLevel = Math.max(1, Math.floor(opts.startLevel ?? 1));

  let phase: RunPhase = 'idle';
  let score = 0;
  let lives: number = mode.startingLives;
  let level = startLevel;
  let streak = 0;
  let makes = 0;
  let clockMs = mode.levelTuning(level).actionClockMs;
  let moneyBall = false;
  /** First Money Ball caption in this run (Etap 7d). */
  let moneyBallAnnounced = false;
  let firstMakeDone = false;
  let recordFlashShown = false;
  let playerSide: Side = 'left';
  let profile: DefenderProfile | null = null;
  let log = createPossessionLog();
  let defender = createDefender(null, 'left', 0, log);
  const stats = createRunStats(seed);

  let charging = false;
  let shootStartedAt = 0;
  let fullAt: number | null = null;
  /** OPEN at the first charging frame — used for BLOCKED! reason copy. */
  let chargeOpenAtStart = false;
  /** True if any charging frame was OPEN (grace requires this). */
  let chargeWasOpen = false;
  /** Game-clock time when the defender started covering during this charge. */
  let coveringStartedAt: number | null = null;
  /** Last sampled OPEN while charging, to detect the covering edge. */
  let chargePrevOpen = false;
  let busyUntil = 0;
  let buffered: Buffered | null = null;
  let lastAdvance = 0;
  let phaseEndsAt = 0;
  let pendingShot: PendingShot | null = null;
  let pendingDrive: PendingDrive | null = null;
  let gameOver = false;
  let methodMemory: MethodMemoryState = createMethodMemory();
  let opponent: RosterPlayer | null = null;

  const tuning = () => mode.levelTuning(level);

  const rivalId = (): string | null => opponent?.id ?? null;

  const assignOpponent = () => {
    if (!tuning().hasDefender) {
      opponent = null;
      return;
    }
    if (mode.fixedOpponentId) {
      opponent =
        playerById(mode.fixedOpponentId, roster) ??
        playerById(mode.fixedOpponentId) ??
        null;
      return;
    }
    if (level < 2) {
      opponent = null;
      return;
    }
    const idx = level - 2;
    if (defenderOrder.length <= idx) {
      defenderOrder = defenderOrder.concat(
        buildDefenderOrder(planRng, roster, playerId, idx + 1 - defenderOrder.length),
      );
    }
    const id = defenderOrder[idx] ?? GENERIC_RIVAL_ID;
    opponent = playerById(id, roster) ?? playerById(GENERIC_RIVAL_ID, roster) ?? null;
  };

  const journal = (
    at: number,
    action: 'fake' | 'crossover' | 'drive' | 'shoot',
    holdMs?: number,
  ) => {
    logAction(log, at, action);
    noteAction(stats, at, action, holdMs);
  };

  const applyReadFrom = (probe: ReturnType<typeof scoringMethod>) => {
    const { modifiers, nextState } = readModifiers(
      methodMemory,
      profile?.methodMemory,
      probe,
    );
    // Keep the logic penalty, but hide the banner while the defender is mid-air
    // or staggered / on the floor (Etap 6c §9). Defer signalShown so it can
    // still flash once the defender settles.
    const hideRead = defender.state === 'W_POWIETRZU' || defender.state === 'ZACHWIANY';
    if (modifiers.announce && hideRead) {
      methodMemory = { ...nextState, signalShown: false };
    } else {
      methodMemory = nextState;
      if (modifiers.announce) {
        push({ type: 'method_read', text: mode.readBanner });
      }
    }
    return modifiers;
  };
  const events: RunEvent[] = [];
  const push = (e: RunEvent) => {
    events.push(e);
  };
  const take = (): RunEvent[] => {
    const out = events.splice(0, events.length);
    return out;
  };

  const emitDefender = () => {
    push({ type: 'defender_changed', state: defender.state, side: defender.side });
  };

  const advanceDefender = (now: number) => {
    if (!defender.active) return;
    const { snapshot, changed } = tickDefender(defender, profile, now, log);
    defender = snapshot;
    if (changed) emitDefender();
  };

  let clockLowEmitted = false;

  const maybeLean = (now: number) => {
    if (!defender.active || !profile?.leanEnabled) return;
    // Leaning is a crossover guess — never start it while the player is shooting.
    if (charging || phase === 'charging') return;
    if (defender.state !== 'GOTOWY') return;
    if (now < defender.nextLeanAt) return;
    const lean = tryLean(defender, profile, now, log, actionRng);
    defender = lean.snapshot;
    if (lean.started) emitDefender();
  };

  const startPossession = (now: number) => {
    phase = 'idle';
    charging = false;
    fullAt = null;
    busyUntil = 0;
    buffered = null;
    pendingShot = null;
    pendingDrive = null;
    clockLowEmitted = false;
    clockMs = tuning().actionClockMs;
    profile = tuning().defender;
    log = createPossessionLog();
    playerSide = planRng.chance(0.5) ? 'left' : 'right';
    moneyBall = planRng.chance(mode.moneyBallChance);
    defender = createDefender(profile, playerSide, now, log, actionRng);
    // Ball appears on possession_start; ching / caption follow so the dim has finished.
    push({ type: 'possession_start', side: playerSide, level, moneyBall, defenderId: rivalId() });
    if (moneyBall) {
      const first = !moneyBallAnnounced;
      moneyBallAnnounced = true;
      push({ type: 'money_ball', first });
    }
  };

  const applyLifeLoss = (cause: 'block' | 'miss' | 'turnover' | 'clock') => {
    if (level === 1 && mode.hasTutorLevel) return;
    const before = lives;
    lives = Math.max(0, lives - 1);
    if (lives < before) push({ type: 'life_lost', lives, cause });
  };

  /** After a level-up make, show the result during restart, then the banner. */
  let pendingLevelBanner = false;

  const armRestart = (now: number, reason: PossessionEndReason) => {
    push({ type: 'possession_end', reason });
    phase = 'restart';
    charging = false;
    fullAt = null;
    buffered = null;
    pendingShot = null;
    pendingDrive = null;
    phaseEndsAt = now + CONFIG.possessionRestartMs;
  };

  const endGame = () => {
    gameOver = true;
    phase = 'game_over';
    setLevelReached(stats, level);
    push({ type: 'game_over', score, level, stats });
  };

  const registerMake = (input: {
    basePoints: number;
    swish: boolean;
    ankleBreaker: boolean;
    buzzerBeater: boolean;
    kind?: ShotKind;
  }): { gained: number; leveled: boolean } => {
    const streakAfter = streak + 1;
    const breakdown = computeScore({
      basePoints: input.basePoints,
      swish: input.swish,
      ankleBreaker: input.ankleBreaker,
      buzzerBeater: input.buzzerBeater,
      streakAfterMake: streakAfter,
      moneyBall,
    });
    const gained = breakdown.total * mode.scoreMultiplier;
    score += gained;
    streak = streakAfter;
    makes += 1;
    firstMakeDone = true;

    const method = scoringMethod(log);
    methodMemory = recordScoringMethod(methodMemory, method);
    addRivalry(stats, opponent?.id ?? null, { points: gained });
    recordShot(stats, {
      made: true,
      kind: input.kind,
      blocked: false,
      ankleBreaker: input.ankleBreaker,
      streak,
      method,
    });

    if (shouldRestoreLife(streakAfter, mode.lifeOnStreakAt) && lives < mode.startingLives) {
      lives += 1;
      push({ type: 'life_restored', lives });
      push({ type: 'signal', text: '+1 ŻYCIE' });
    }

    if (!recordFlashShown && wouldBeat(score)) {
      recordFlashShown = true;
      push({ type: 'record_broken', score });
      push({ type: 'signal', text: 'REKORD POBITY!' });
    }

    if (makes >= mode.makesToLevelUp) {
      level += 1;
      makes = 0;
      setLevelReached(stats, level);
      return { gained, leveled: true };
    }
    return { gained, leveled: false };
  };

  const showLevelBanner = () => {
    phase = 'banner';
    // Clock shows the full upcoming action time, not leftover from the last play.
    clockMs = tuning().actionClockMs;
    clockLowEmitted = false;
    profile = tuning().defender;
    // New defender already on the wing in GOTOWY while the banner is up.
    defender = createDefender(profile, playerSide, lastAdvance, log, actionRng);
    emitDefender();
    const tip = tuning().bannerTip;
    push({
      type: 'level_banner',
      level,
      tip,
      durationMs: 0,
      defenderLabel: playerTag(opponent),
    });
  };

  const closeLevelBanner = (now: number) => {
    if (phase !== 'banner') return;
    armRestart(now, 'make');
  };

  const finishShotAt = (meter: number, now: number) => {
    if (phase !== 'charging') return;

    advanceDefender(now);
    // Sample covering on the release clock before clearing charge (grace uses this).
    noteChargeOpen(now);
    charging = false;
    fullAt = null;

    // Do not lean on release — contested/open is frozen at the charge state.
    journal(now, 'shoot', now - shootStartedAt);
    const openNow = isOpen(defender, playerSide);
    const open = shotCountsAsOpen({
      openNow,
      wasOpenDuringCharge: chargeWasOpen,
      coveringStartedAt,
      releaseAt: now,
      graceMs: CONFIG.openGraceMs,
    });
    const contested = !open;
    const ankleBreaker = defender.active && defender.state === 'ZACHWIANY';
    const clockAtRelease = clockMs;
    const openAtChargeStart = chargeOpenAtStart;

    const result = resolveShot(
      {
        meter,
        greenWidth: tuning().greenWidth,
        contested,
        blockChance: profile?.blockChance ?? 0,
        ankleBreaker,
      },
      actionRng,
    );

    if (result.blocked) {
      // No release-quality flash on a block — the cause is "no OPEN" (Etap 6c §9).
      const id = rivalId();
      addRivalry(stats, id, { blocks: 1 });
      push({ type: 'blocked', defenderId: id });
      push({
        type: 'shot_resolved',
        kind: 'block',
        made: false,
        points: 0,
        blocked: true,
        defenderId: id,
      });
      push({
        type: 'result',
        text: formatFailResult('BLOCKED!', blockFailReason(openAtChargeStart)),
      });
      streak = 0;
      recordShot(stats, { made: false, blocked: true, streak: 0 });
      applyLifeLoss('block');
      armRestart(now, 'block');
      return;
    }

    // OPEN rides on the quality plate — a separate OPEN! signal would cover it.
    push({
      type: 'quality',
      quality: result.quality,
      open: open && defender.active,
      contested: !open && defender.active,
    });

    // Perfect freeze is visual-only (scene holds the game clock). Flight uses game time.
    const flightMs = CONFIG.ballFlightMs[result.kind];
    pendingShot = { result, clockAtRelease, resolveAt: now + flightMs };
    phase = 'flight';
    phaseEndsAt = pendingShot.resolveAt;
    push({
      type: 'shot_flight',
      kind: result.kind,
      moneyBall,
      durationMs: flightMs,
    });
  };

  const resolvePendingShot = (now: number) => {
    const pending = pendingShot;
    pendingShot = null;
    if (!pending) return;

    const { result, clockAtRelease } = pending;
    if (result.made) {
      const id = rivalId();
      if (result.ankleBreaker) push({ type: 'ankle_breaker', defenderId: id });
      const { gained, leveled } = registerMake({
        basePoints: CONFIG.points.three,
        swish: result.swishBonus,
        ankleBreaker: result.ankleBreaker,
        buzzerBeater: isBuzzerBeater(clockAtRelease),
        kind: result.kind,
      });
      push({
        type: 'shot_resolved',
        kind: result.kind,
        made: true,
        points: gained,
        blocked: false,
        defenderId: id,
        buzzerBeater: isBuzzerBeater(clockAtRelease),
        moneyBall,
      });
      push({
        type: 'result',
        text: formatScoreResult({
          kind: KIND_LABEL[result.kind],
          points: gained,
          ankleBreaker: result.ankleBreaker,
          buzzer: isBuzzerBeater(clockAtRelease),
        }),
      });
      if (leveled) {
        assignOpponent();
        pendingLevelBanner = true;
        armRestart(now, 'make');
        return;
      }
      armRestart(now, 'make');
      return;
    }
    streak = 0;
    recordShot(stats, { made: false, kind: result.kind, streak: 0 });
    push({
      type: 'shot_resolved',
      kind: result.kind,
      made: false,
      points: 0,
      blocked: false,
      defenderId: rivalId(),
    });
    push({
      type: 'result',
      text: formatFailResult(
        KIND_LABEL[result.kind],
        shotMissReason(result.contested, result.zone, result.quality),
      ),
    });
    applyLifeLoss('miss');
    armRestart(now, 'miss');
  };

  const resolvePendingDrive = (now: number) => {
    const pending = pendingDrive;
    pendingDrive = null;
    if (!pending) return;

    if (pending.kind === 'turnover') {
      const id = rivalId();
      addRivalry(stats, id, { turnovers: 1 });
      push({ type: 'turnover', defenderId: id });
      push({ type: 'result', text: 'FAUL W ATAKU\nobrońca stał przed tobą' });
      streak = 0;
      recordTurnover(stats);
      applyLifeLoss('turnover');
      armRestart(now, 'turnover');
      return;
    }

    const layup = resolveLayup(
      actionRng,
      CONFIG.layupMakeChance,
      pending.ankleBreaker,
      pending.contested,
    );
    if (layup.made) {
      const id = rivalId();
      // ankle_breaker event already fired at drive_start when known; label stays here.
      const { gained, leveled } = registerMake({
        basePoints: CONFIG.points.layup,
        swish: false,
        ankleBreaker: layup.ankleBreaker,
        buzzerBeater: isBuzzerBeater(pending.clockAtStart),
      });
      push({
        type: 'shot_resolved',
        kind: 'layup',
        made: true,
        points: gained,
        blocked: false,
        contested: pending.contested,
        defenderId: id,
        buzzerBeater: isBuzzerBeater(pending.clockAtStart),
        moneyBall,
      });
      // Contested sliding lay-up (×0.5): spell out why, not the opaque LAYUP*.
      const head =
        pending.contested && !layup.ankleBreaker ? 'LAYUP MIMO OBROŃCY' : 'LAYUP';
      push({
        type: 'result',
        text: formatScoreResult({
          kind: head,
          points: gained,
          ankleBreaker: layup.ankleBreaker,
          buzzer: isBuzzerBeater(pending.clockAtStart),
        }),
      });
      if (leveled) {
        assignOpponent();
        pendingLevelBanner = true;
        armRestart(now, 'make');
        return;
      }
      armRestart(now, 'make');
      return;
    }
    streak = 0;
    recordShot(stats, { made: false, streak: 0 });
    push({
      type: 'shot_resolved',
      kind: 'layup',
      made: false,
      points: 0,
      blocked: false,
      contested: pending.contested,
      defenderId: rivalId(),
    });
    push({
      type: 'result',
      text: pending.contested ? 'PUDŁO\nobrońca już dobiegał' : 'PUDŁO',
    });
    applyLifeLoss('miss');
    armRestart(now, 'miss');
  };

  const noteChargeOpen = (now: number) => {
    if (!charging) return;
    const open = isOpen(defender, playerSide);
    if (open) {
      chargeWasOpen = true;
      coveringStartedAt = null;
    } else if (chargePrevOpen && coveringStartedAt === null) {
      coveringStartedAt = now;
    }
    chargePrevOpen = open;
  };

  const beginShoot = (now: number) => {
    phase = 'charging';
    charging = true;
    shootStartedAt = now;
    fullAt = null;
    buffered = null;
    chargeOpenAtStart = isOpen(defender, playerSide);
    chargeWasOpen = chargeOpenAtStart;
    coveringStartedAt = null;
    chargePrevOpen = chargeOpenAtStart;
    push({ type: 'shot_start' });
  };

  const doFake = (now: number) => {
    advanceDefender(now);
    // Do not maybeLean here — lean only from advance(), never on the action frame.
    const peekLog = [...log, { kind: 'action' as const, at: now, action: 'fake' as const }];
    const mods = applyReadFrom(scoringMethod(peekLog));
    const result = applyFake(defender, profile, now, log, actionRng, {
      bitePenalty: mods.bitePenalty,
      biteFactor: mods.biteFactor,
    });
    defender = result.snapshot;
    journal(now, 'fake');
    if (result.bitten) {
      push({ type: 'fake_bitten', biteChance: result.biteChance, defenderId: rivalId() });
      push({ type: 'result', text: 'NABRAŁ SIĘ!' });
      emitDefender();
    }
    phase = 'busy';
    busyUntil = now + 120;
  };

  const doCrossover = (now: number) => {
    advanceDefender(now);
    // Do not maybeLean here — avoids same-frame lean → instant PUŁAPKA!.
    playerSide = playerSide === 'left' ? 'right' : 'left';
    const peekLog = [...log, { kind: 'action' as const, at: now, action: 'crossover' as const }];
    const mods = applyReadFrom(scoringMethod(peekLog));
    const result = applyCrossover(defender, profile, now, log, playerSide, {
      reactionFactor: mods.reactionFactor,
    });
    defender = result.snapshot;
    journal(now, 'crossover');
    push({
      type: 'crossover',
      side: playerSide,
      reactionMs: result.reactionMs,
      ankleCombo: result.ankleCombo,
      leanTrap: result.leanTrap,
    });
    if (result.leanTrap) push({ type: 'result', text: 'PUŁAPKA!' });
    if (result.ankleCombo || defender.active) emitDefender();
    phase = 'busy';
    busyUntil = now + CONFIG.crossoverAnimMs;
  };

  const doDrive = (now: number) => {
    advanceDefender(now);
    journal(now, 'drive');
    applyReadFrom(scoringMethod(log));
    const verdict = resolveDriveVsDefender(defender, playerSide, now);
    phase = 'drive_anim';
    buffered = null;
    const duration = CONFIG.driveAnimMs;
    if (verdict.kind === 'turnover') {
      pendingDrive = {
        kind: 'turnover',
        ankleBreaker: false,
        contested: false,
        clockAtStart: clockMs,
        resolveAt: now + duration,
      };
      push({ type: 'drive_start', kind: 'turnover', contested: false, durationMs: duration });
    } else {
      pendingDrive = {
        kind: 'layup',
        ankleBreaker: verdict.ankleBreaker,
        contested: verdict.contested,
        clockAtStart: clockMs,
        resolveAt: now + duration,
      };
      // Slow-mo starts at drive start when ankleBreaker is already known.
      if (verdict.ankleBreaker) {
        push({ type: 'ankle_breaker', defenderId: rivalId() });
      }
      push({
        type: 'drive_start',
        kind: 'layup',
        contested: verdict.contested,
        durationMs: duration,
      });
    }
    phaseEndsAt = now + duration;
  };

  const handleAction = (event: PlayerInput, now: number) => {
    if (event === 'fake') doFake(now);
    else if (event === 'crossover') doCrossover(now);
    else if (event === 'drive') doDrive(now);
    else if (event === 'shootStart') beginShoot(now);
  };

  const flushBuffer = (now: number) => {
    const buf = buffered;
    if (!buf) return;
    if (now - buf.at > CONFIG.inputBufferMs + 50) {
      buffered = null;
      return;
    }
    buffered = null;
    if (phase !== 'idle') return;
    if (buf.kind === 'tap') {
      handleAction(buf.event, now);
      return;
    }
    if (buf.releaseAt !== null) {
      const meter = meterFromTimestamps(buf.startAt, buf.releaseAt, CONFIG.shotMeterMs);
      beginShoot(buf.startAt);
      finishShotAt(meter, buf.releaseAt);
      return;
    }
    beginShoot(buf.startAt);
  };

  const meterFillAt = (now: number) => {
    if (!charging) return 0;
    return meterFromTimestamps(shootStartedAt, now, CONFIG.shotMeterMs);
  };

  setLevelReached(stats, level);
  assignOpponent();
  if (mode.openingBanner || startLevel > 1) {
    // Debug / skip / coach entry: open on a banner, then tip-off after dismiss.
    playerSide = planRng.chance(0.5) ? 'left' : 'right';
    showLevelBanner();
  } else {
    startPossession(0);
  }

  return {
    snapshot(): RunSnapshot {
      return {
        phase,
        score,
        lives,
        level,
        streak,
        makes,
        clockMs,
        moneyBall,
        firstMakeDone,
        playerSide,
        defender,
        profile,
        log,
        stats,
        charging,
        shootStartedAt,
        busyUntil,
        meterFill: meterFillAt(lastAdvance),
        greenWidth: tuning().greenWidth,
        gameOver,
        player: human,
        opponent,
        defenders: mode.fixedOpponentId
          ? Array.from({ length: Math.max(1, level) }, () => mode.fixedOpponentId!)
          : defenderOrder.slice(0, Math.max(0, level - 1)),
      };
    },

    dismissBanner(at: number): RunEvent[] {
      if (gameOver || phase !== 'banner') return [];
      // Banner frames do not call advance(), so lastAdvance and lean stay frozen.
      // Shift those clocks to `at` without rolling lean or actionRng.
      const delta = Math.max(0, at - lastAdvance);
      if (delta > 0) {
        lastAdvance = at;
        defender = {
          ...defender,
          nextLeanAt: Number.isFinite(defender.nextLeanAt)
            ? defender.nextLeanAt + delta
            : defender.nextLeanAt,
          stateEndsAt: Number.isFinite(defender.stateEndsAt)
            ? defender.stateEndsAt + delta
            : defender.stateEndsAt,
          slideStartsAt: Number.isFinite(defender.slideStartsAt)
            ? defender.slideStartsAt + delta
            : defender.slideStartsAt,
        };
      }
      closeLevelBanner(at);
      return take();
    },

    input(event: PlayerInput, at: number): RunEvent[] {
      if (gameOver || phase === 'game_over') return [];
      if (phase === 'banner' || phase === 'restart' || phase === 'flight' || phase === 'drive_anim') {
        return [];
      }

      advanceDefender(at);
      // Lean only from advance() ticks — never on the player-input frame.

      if (phase === 'charging') {
        if (event === 'shootRelease' && charging) {
          finishShotAt(meterFillAt(at), at);
        }
        return take();
      }

      if (phase === 'busy') {
        const inWindow = at >= busyUntil - CONFIG.inputBufferMs;
        if (event === 'shootRelease' && buffered?.kind === 'shoot') {
          buffered = { ...buffered, releaseAt: at };
          return take();
        }
        if (!inWindow) return take();
        if (event === 'shootStart') {
          buffered = { kind: 'shoot', startAt: at, releaseAt: null, at };
          return take();
        }
        if (event === 'fake' || event === 'crossover' || event === 'drive') {
          buffered = { kind: 'tap', event, at };
        }
        return take();
      }

      if (phase !== 'idle') return take();
      handleAction(event, at);
      return take();
    },

    advance(now: number): RunEvent[] {
      if (gameOver || phase === 'game_over') return [];

      const prev = lastAdvance;
      const dt = Math.max(0, now - prev);
      lastAdvance = now;

      advanceDefender(now);
      maybeLean(now);

      if (phase === 'busy' && now >= busyUntil) {
        phase = 'idle';
        flushBuffer(now);
      }

      if (phase === 'charging' && charging) {
        noteChargeOpen(now);
        const fill = meterFillAt(now);
        if (fill >= 1) {
          if (fullAt === null) fullAt = now;
          if (now - fullAt >= CONFIG.fullMeterHoldMs) {
            finishShotAt(1, now);
            return take();
          }
        }
      }

      if (phase === 'flight' && pendingShot && now >= pendingShot.resolveAt) {
        resolvePendingShot(now);
      }

      if (phase === 'drive_anim' && pendingDrive && now >= pendingDrive.resolveAt) {
        resolvePendingDrive(now);
      }

      if (phase === 'restart' && now >= phaseEndsAt) {
        if (mode.isGameOver(lives)) {
          endGame();
          return take();
        }
        if (pendingLevelBanner) {
          pendingLevelBanner = false;
          showLevelBanner();
        } else {
          startPossession(now);
        }
      }

      // Shot clock only while playable.
      if (phase === 'idle' || phase === 'charging' || phase === 'busy') {
        if (dt > 0) {
          clockMs = Math.max(0, clockMs - dt);
          addPlayTime(stats, dt);
        }
        if (!clockLowEmitted && clockMs > 0 && clockMs <= CONFIG.clockLowMs) {
          clockLowEmitted = true;
          push({ type: 'shot_clock_low' });
        }
        if (clockMs <= 0) {
          if (phase === 'charging') {
            finishShotAt(meterFillAt(now), now);
          } else if (phase === 'idle' || phase === 'busy') {
            push({ type: 'result', text: formatFailResult('CZAS!', clockFailReason()) });
            streak = 0;
            recordClockExpiry(stats);
            applyLifeLoss('clock');
            armRestart(now, 'clock');
          }
        }
      }

      return take();
    },
  };
}

/** Hold duration targeting a meter zone (for bots). */
export function holdMsForZone(
  zone: 'green' | 'yellow' | 'red',
  greenWidth: number,
  rng: Rng,
  meterMs = CONFIG.shotMeterMs,
): number {
  const start = CONFIG.shotZones.greenStart;
  const greenEnd = start + greenWidth;
  const band = CONFIG.shotZones.yellowBand;
  let fill: number;
  if (zone === 'green') {
    fill = start + rng.next() * Math.max(0.001, greenWidth);
  } else if (zone === 'yellow') {
    fill = rng.chance(0.5)
      ? Math.max(0, start - band) + rng.next() * band
      : greenEnd + rng.next() * band;
  } else {
    fill = rng.chance(0.5)
      ? rng.next() * Math.max(0.001, Math.max(0.01, start - band))
      : Math.min(1, greenEnd + band + rng.next() * Math.max(0.01, 1 - greenEnd - band));
  }
  return Math.round(fill * meterMs);
}
