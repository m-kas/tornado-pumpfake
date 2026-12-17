/**
 * Headless possession / round simulation for balance tuning.
 * No Phaser — pure logic + seeded RNG.
 */

import { CONFIG, levelConfig, type DefenderProfile } from '../config';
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
import { createDualRng } from './dualRng';
import { createPossessionLog, logAction, type PossessionLog } from './possessionLog';
import { createRng, type Rng } from './rng';
import { computeScore, isBuzzerBeater } from './scoring';
import { meterZone, resolveLayup, resolveShot, type MeterZone } from './shot';

export type StrategyName =
  | 'immediate_shot'
  | 'cross_shot'
  | 'double_cross_shot'
  | 'fake_drive'
  | 'fake_cross_shot'
  | 'random';

export type ZoneMix = { green: number; yellow: number; red: number };

export type PossessionOutcome = {
  scored: boolean;
  points: number;
  turnover: boolean;
  blocked: boolean;
};

const STRATEGY_ZONE_MIX: ZoneMix = { green: 0.6, yellow: 0.3, red: 0.1 };
const AVG_ZONE_MIX: ZoneMix = { green: 0.4, yellow: 0.4, red: 0.2 };
const GOOD_ZONE_MIX: ZoneMix = { green: 0.7, yellow: 0.2, red: 0.1 };

function pickZone(rng: Rng, mix: ZoneMix): MeterZone {
  const r = rng.next();
  if (r < mix.green) return 'green';
  if (r < mix.green + mix.yellow) return 'yellow';
  return 'red';
}

/** Sample a meter fill inside the chosen zone for the level's green width. */
export function meterForZone(zone: MeterZone, greenWidth: number, rng: Rng): number {
  const start = CONFIG.shotZones.greenStart;
  const greenEnd = start + greenWidth;
  const band = CONFIG.shotZones.yellowBand;
  if (zone === 'green') {
    return start + rng.next() * Math.max(0.001, greenWidth);
  }
  if (zone === 'yellow') {
    if (rng.chance(0.5)) {
      return Math.max(0, start - band) + rng.next() * band;
    }
    return greenEnd + rng.next() * band;
  }
  // Red: early or late of the yellow bands.
  if (rng.chance(0.5)) {
    return rng.next() * Math.max(0.001, start - band);
  }
  return Math.min(1, greenEnd + band + rng.next() * (1 - greenEnd - band));
}

function advanceTo(snap: DefenderSnapshot, profile: DefenderProfile | null, log: PossessionLog, now: number): DefenderSnapshot {
  return tickDefender(snap, profile, now, log).snapshot;
}

function maybeLean(
  snap: DefenderSnapshot,
  profile: DefenderProfile | null,
  log: PossessionLog,
  now: number,
  rng: Rng,
): DefenderSnapshot {
  if (!profile?.leanEnabled || snap.state !== 'GOTOWY' || now < snap.nextLeanAt) return snap;
  return tryLean(snap, profile, now, log, rng).snapshot;
}

type SimCtx = {
  profile: DefenderProfile | null;
  greenWidth: number;
  actionClockMs: number;
  planRng: Rng;
  actionRng: Rng;
  zoneMix: ZoneMix;
};

function startPossession(ctx: SimCtx, now: number): {
  side: Side;
  moneyBall: boolean;
  snap: DefenderSnapshot;
  log: PossessionLog;
  clockMs: number;
} {
  const side: Side = ctx.planRng.chance(0.5) ? 'left' : 'right';
  const moneyBall = ctx.planRng.chance(CONFIG.moneyBallChance);
  const log = createPossessionLog();
  const snap = createDefender(ctx.profile, side, now, log, ctx.actionRng);
  return { side, moneyBall, snap, log, clockMs: ctx.actionClockMs };
}

function finishShot(
  ctx: SimCtx,
  snap: DefenderSnapshot,
  side: Side,
  moneyBall: boolean,
  clockMs: number,
  streak: number,
): PossessionOutcome {
  const zone = pickZone(ctx.actionRng, ctx.zoneMix);
  const meter = meterForZone(zone, ctx.greenWidth, ctx.actionRng);
  // Sanity: zone helper should match — fall back to actual zone if sample drifted.
  const actualZone = meterZone(meter, ctx.greenWidth);
  void actualZone;

  const open = isOpen(snap, side);
  const result = resolveShot(
    {
      meter,
      greenWidth: ctx.greenWidth,
      contested: !open,
      blockChance: ctx.profile?.blockChance ?? 0,
      ankleBreaker: snap.active && snap.state === 'ZACHWIANY',
    },
    ctx.actionRng,
  );

  if (!result.made) {
    return { scored: false, points: 0, turnover: false, blocked: result.blocked };
  }

  const score = computeScore({
    basePoints: CONFIG.points.three,
    swish: result.swishBonus,
    ankleBreaker: result.ankleBreaker,
    buzzerBeater: isBuzzerBeater(clockMs),
    streakAfterMake: streak + 1,
    moneyBall,
  });
  return { scored: true, points: score.total, turnover: false, blocked: false };
}

function finishDrive(
  ctx: SimCtx,
  snap: DefenderSnapshot,
  side: Side,
  moneyBall: boolean,
  clockMs: number,
  streak: number,
): PossessionOutcome {
  const verdict = resolveDriveVsDefender(snap, side);
  if (verdict.kind === 'turnover') {
    return { scored: false, points: 0, turnover: true, blocked: false };
  }
  const layup = resolveLayup(ctx.actionRng, CONFIG.layupMakeChance, verdict.ankleBreaker);
  if (!layup.made) {
    return { scored: false, points: 0, turnover: false, blocked: false };
  }
  const score = computeScore({
    basePoints: CONFIG.points.layup,
    swish: false,
    ankleBreaker: layup.ankleBreaker,
    buzzerBeater: isBuzzerBeater(clockMs),
    streakAfterMake: streak + 1,
    moneyBall,
  });
  return { scored: true, points: score.total, turnover: false, blocked: false };
}

export function simulatePossession(
  level: number,
  strategy: StrategyName,
  seed: number,
  zoneMix: ZoneMix = STRATEGY_ZONE_MIX,
): PossessionOutcome {
  const tuning = levelConfig(level);
  const dual = createDualRng(seed);
  const ctx: SimCtx = {
    profile: tuning.defender,
    greenWidth: tuning.greenWidth,
    actionClockMs: tuning.actionClockMs,
    planRng: dual.planRng,
    actionRng: dual.actionRng,
    zoneMix,
  };

  let now = 0;
  const started = startPossession(ctx, now);
  let { side, snap, log } = started;
  const { moneyBall, clockMs } = started;
  const streak = 0;

  const spend = (ms: number) => {
    now += ms;
    snap = advanceTo(snap, ctx.profile, log, now);
    snap = maybeLean(snap, ctx.profile, log, now, ctx.actionRng);
  };

  const doCross = () => {
    side = side === 'left' ? 'right' : 'left';
    snap = applyCrossover(snap, ctx.profile, now, log, side).snapshot;
    logAction(log, now, 'crossover');
    spend(CONFIG.crossoverAnimMs);
  };

  const doFake = () => {
    snap = applyFake(snap, ctx.profile, now, log, ctx.actionRng).snapshot;
    logAction(log, now, 'fake');
    spend(120);
  };

  const pickStrategy = (): StrategyName => {
    if (strategy !== 'random') return strategy;
    const options: StrategyName[] = [
      'immediate_shot',
      'cross_shot',
      'double_cross_shot',
      'fake_drive',
      'fake_cross_shot',
    ];
    return options[ctx.actionRng.int(0, options.length - 1)]!;
  };

  const chosen = pickStrategy();

  switch (chosen) {
    case 'immediate_shot':
      spend(50);
      return finishShot(ctx, snap, side, moneyBall, clockMs - 50, streak);
    case 'cross_shot':
      spend(50);
      doCross();
      return finishShot(ctx, snap, side, moneyBall, clockMs - now, streak);
    case 'double_cross_shot':
      spend(50);
      doCross();
      doCross();
      return finishShot(ctx, snap, side, moneyBall, clockMs - now, streak);
    case 'fake_drive':
      spend(50);
      doFake();
      return finishDrive(ctx, snap, side, moneyBall, clockMs - now, streak);
    case 'fake_cross_shot':
      spend(50);
      doFake();
      doCross();
      // Wait until stunned or airborne window is usable.
      if (snap.state === 'W_POWIETRZU' || snap.pendingStunned) {
        spend(Math.min(200, Math.max(0, snap.stateEndsAt - now)));
      }
      return finishShot(ctx, snap, side, moneyBall, clockMs - now, streak);
    default:
      return finishShot(ctx, snap, side, moneyBall, clockMs, streak);
  }
}

export type StrategyStats = {
  strategy: StrategyName;
  level: number;
  possessions: number;
  scoreRate: number;
  avgPoints: number;
};

export function runStrategyBattery(
  levels: number[],
  strategies: StrategyName[],
  possessionsPerCell: number,
  seedBase = 1000,
): StrategyStats[] {
  const out: StrategyStats[] = [];
  for (const level of levels) {
    for (const strategy of strategies) {
      let scored = 0;
      let points = 0;
      for (let i = 0; i < possessionsPerCell; i += 1) {
        const result = simulatePossession(level, strategy, seedBase + level * 10_000 + i * 17 + strategy.length);
        if (result.scored) scored += 1;
        points += result.points;
      }
      out.push({
        strategy,
        level,
        possessions: possessionsPerCell,
        scoreRate: scored / possessionsPerCell,
        avgPoints: points / possessionsPerCell,
      });
    }
  }
  return out;
}

export type RoundBot = 'average' | 'good';

export type RoundResult = {
  level: number;
  score: number;
  playTimeMs: number;
};

/**
 * Adaptive round bot.
 * average — mostly cross+shot / immediate, weaker zones.
 * good — reads OPEN / WYCHYLONY / ZACHWIANY and picks the right finish.
 */
export function simulateRound(bot: RoundBot, seed: number, maxPossessions = 200): RoundResult {
  const dual = createDualRng(seed);
  const zoneMix = bot === 'good' ? GOOD_ZONE_MIX : AVG_ZONE_MIX;
  let level = 1;
  let lives: number = CONFIG.lives;
  let score = 0;
  let streak = 0;
  let makesTowardLevel = 0;
  let playTimeMs = 0;
  let possessions = 0;

  while (lives > 0 && possessions < maxPossessions) {
    possessions += 1;
    const tuning = levelConfig(level);
    const ctx: SimCtx = {
      profile: tuning.defender,
      greenWidth: tuning.greenWidth,
      actionClockMs: tuning.actionClockMs,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      zoneMix,
    };

    let now = 0;
    const started = startPossession(ctx, now);
    let { side, snap, log } = started;
    const { moneyBall } = started;
    let clockLeft = started.clockMs;

    const spend = (ms: number) => {
      now += ms;
      clockLeft = Math.max(0, clockLeft - ms);
      playTimeMs += ms;
      snap = advanceTo(snap, ctx.profile, log, now);
      snap = maybeLean(snap, ctx.profile, log, now, ctx.actionRng);
    };

    const doCross = () => {
      side = side === 'left' ? 'right' : 'left';
      snap = applyCrossover(snap, ctx.profile, now, log, side).snapshot;
      logAction(log, now, 'crossover');
      spend(CONFIG.crossoverAnimMs);
    };

    const doFake = () => {
      snap = applyFake(snap, ctx.profile, now, log, ctx.actionRng).snapshot;
      logAction(log, now, 'fake');
      spend(120);
    };

    spend(40);

    let outcome: PossessionOutcome;
    if (!ctx.profile) {
      outcome = finishShot(ctx, snap, side, moneyBall, clockLeft, streak);
    } else if (bot === 'good') {
      if (snap.state === 'WYCHYLONY' || snap.state === 'ZACHWIANY' || snap.state === 'W_POWIETRZU') {
        outcome = finishDrive(ctx, snap, side, moneyBall, clockLeft, streak);
      } else       if (!isOpen(snap, side)) {
        if (ctx.actionRng.chance(0.55)) {
          doFake();
          // Re-read after mutation — control-flow narrowing still sees pre-fake states.
          const afterFake: DefenderSnapshot = snap;
          if (afterFake.state === 'W_POWIETRZU') {
            doCross();
            spend(Math.min(150, Math.max(0, afterFake.stateEndsAt - now)));
          } else {
            doCross();
          }
          outcome = finishShot(ctx, snap, side, moneyBall, clockLeft, streak);
        } else {
          doCross();
          outcome = finishShot(ctx, snap, side, moneyBall, clockLeft, streak);
        }
      } else {
        outcome = finishShot(ctx, snap, side, moneyBall, clockLeft, streak);
      }
    } else {
      // Average: simple patterns.
      const roll = ctx.actionRng.next();
      if (roll < 0.35) {
        outcome = finishShot(ctx, snap, side, moneyBall, clockLeft, streak);
      } else if (roll < 0.7) {
        doCross();
        outcome = finishShot(ctx, snap, side, moneyBall, clockLeft, streak);
      } else if (roll < 0.85) {
        doFake();
        outcome = finishDrive(ctx, snap, side, moneyBall, clockLeft, streak);
      } else {
        doFake();
        doCross();
        outcome = finishShot(ctx, snap, side, moneyBall, clockLeft, streak);
      }
    }

    playTimeMs += 200;

    const tutor = level === 1;
    if (outcome.scored) {
      score += outcome.points;
      streak += 1;
      makesTowardLevel += 1;
      if (CONFIG.lifeOnStreakAt > 0 && streak === CONFIG.lifeOnStreakAt) {
        lives = Math.min(CONFIG.lives, lives + 1);
      }
      if (makesTowardLevel >= CONFIG.makesToLevelUp) {
        level += 1;
        makesTowardLevel = 0;
      }
    } else {
      streak = 0;
      if (!tutor) lives -= 1;
    }
  }

  return { level, score, playTimeMs };
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1]! + sorted[mid]!) / 2;
  }
  return sorted[mid]!;
}

export function formatStrategyTable(rows: StrategyStats[]): string {
  const header = 'level\tstrategy\tscoreRate\tavgPts';
  const lines = rows.map(
    (r) =>
      `${r.level}\t${r.strategy}\t${(r.scoreRate * 100).toFixed(1)}%\t${r.avgPoints.toFixed(2)}`,
  );
  return [header, ...lines].join('\n');
}

/** Convenience: seed helper for report scripts. */
export function reportSeed(): number {
  return createRng(Date.now() >>> 0).int(1, 1_000_000);
}
