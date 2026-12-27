import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { ROSTER } from '../data/roster';
import { createDualRng } from './dualRng';
import { CLASSIC_MODE, COACH_MODE, type GameMode } from './modes';
import {
  createRun,
  type PlayerInput,
  type Run,
  type RunEvent,
  type RunPhase,
  type RunSnapshot,
} from './possession';
import { createRng } from './rng';
import { createSteppedRun } from './steppedRun';

type Cue =
  | { t: number; kind: 'input'; event: PlayerInput }
  | { t: number; kind: 'dismiss' };

type Outcome = {
  score: number;
  level: number;
  lives: number;
  phase: RunPhase;
};

const MATCH_CAP_MS = 90_000;
/** Longer than the 2–3 s lean interval so overdue leans would fire if the wait leaked. */
const BANNER_WAIT_MS = 2503;

function makeInner(seed: number, mode: GameMode, startLevel?: number): Run {
  const dual = createDualRng(seed);
  return createRun({
    mode,
    planRng: dual.planRng,
    actionRng: dual.actionRng,
    seed,
    playerId: ROSTER[0]!.id,
    roster: ROSTER,
    startLevel,
    wouldBeatHighScore: () => false,
  });
}

function spyRun(inner: Run): { run: Run; advances: number[] } {
  const advances: number[] = [];
  return {
    advances,
    run: {
      snapshot: () => inner.snapshot(),
      input: (event, at) => inner.input(event, at),
      dismissBanner: (at) => inner.dismissBanner(at),
      advance: (now) => {
        advances.push(now);
        return inner.advance(now);
      },
    },
  };
}

function outcomeOf(snap: RunSnapshot): Outcome {
  return { score: snap.score, level: snap.level, lives: snap.lives, phase: snap.phase };
}

function waitBanner(stepped: ReturnType<typeof createSteppedRun>, waitMs: number): void {
  for (let t = 16; t <= waitMs; t += 16) stepped.advance(t);
  stepped.advance(waitMs);
}

function playAfterBanner(
  seed: number,
  mode: GameMode,
  waitMs: number,
  startLevel?: number,
): Outcome {
  const stepped = createSteppedRun(makeInner(seed, mode, startLevel));
  stepped.advance(0);
  expect(stepped.snapshot().phase).toBe('banner');
  waitBanner(stepped, waitMs);
  stepped.dismissBanner(waitMs);

  let t = waitMs;
  while (stepped.snapshot().phase !== 'idle' && t < waitMs + 3000) {
    t += CONFIG.logicStepMs;
    stepped.advance(t);
  }
  const t0 = t;
  const tap = (at: number, event: PlayerInput) => {
    stepped.input(event, at);
    stepped.advance(at);
  };
  tap(t0 + 203, 'fake');
  tap(t0 + 451, 'crossover');
  tap(t0 + 708, 'shootStart');
  stepped.input('shootRelease', t0 + 1124);
  for (let u = t0 + 710; u <= t0 + 2800; u += CONFIG.logicStepMs) stepped.advance(u);
  return outcomeOf(stepped.snapshot());
}

function recordCues(
  seed: number,
  mode: GameMode,
  startLevel?: number,
): { cues: Cue[]; endAt: number } {
  const stepped = createSteppedRun(makeInner(seed, mode, startLevel));
  stepped.advance(0);
  const rng = createRng((seed ^ 0x9e3779b9) >>> 0);
  const cues: Cue[] = [];
  let t = 0;
  let releaseAt: number | null = null;
  let dismissAt: number | null =
    stepped.snapshot().phase === 'banner' ? BANNER_WAIT_MS : null;

  const offGrid = (base: number) => base + 1 + (seed % 8);

  while (t < MATCH_CAP_MS && !stepped.snapshot().gameOver) {
    t += CONFIG.logicStepMs;
    stepped.advance(t);
    const snap = stepped.snapshot();

    if (snap.phase === 'banner') {
      if (dismissAt === null) dismissAt = t + BANNER_WAIT_MS;
      if (t >= dismissAt) {
        const at = offGrid(t);
        cues.push({ t: at, kind: 'dismiss' });
        stepped.dismissBanner(at);
        dismissAt = null;
      }
      continue;
    }

    if (snap.phase === 'charging' && releaseAt !== null && t >= releaseAt) {
      const at = offGrid(t);
      cues.push({ t: at, kind: 'input', event: 'shootRelease' });
      stepped.input('shootRelease', at);
      releaseAt = null;
      continue;
    }

    if (snap.phase !== 'idle') continue;
    if (!rng.chance(0.12)) continue;

    const at = offGrid(t);
    const roll = rng.int(0, 3);
    if (roll === 0) {
      cues.push({ t: at, kind: 'input', event: 'fake' });
      stepped.input('fake', at);
    } else if (roll === 1) {
      cues.push({ t: at, kind: 'input', event: 'crossover' });
      stepped.input('crossover', at);
    } else if (roll === 2) {
      cues.push({ t: at, kind: 'input', event: 'drive' });
      stepped.input('drive', at);
    } else {
      cues.push({ t: at, kind: 'input', event: 'shootStart' });
      stepped.input('shootStart', at);
      releaseAt = at + 180 + rng.int(0, 420);
    }
  }

  return { cues, endAt: t + 9 };
}

function replay(
  seed: number,
  mode: GameMode,
  cues: Cue[],
  endAt: number,
  fps: number,
  jitterSeed: number,
  startLevel?: number,
): Outcome {
  const stepped = createSteppedRun(makeInner(seed, mode, startLevel));
  stepped.advance(0);
  const jitter = createRng(jitterSeed);
  const base = 1000 / fps;
  let frameT = 0;
  let cueI = 0;

  const applyUntil = (limit: number) => {
    while (cueI < cues.length && cues[cueI]!.t <= limit) {
      const cue = cues[cueI]!;
      if (cue.kind === 'dismiss') stepped.dismissBanner(cue.t);
      else stepped.input(cue.event, cue.t);
      cueI += 1;
    }
  };

  while (frameT < endAt && !stepped.snapshot().gameOver) {
    const scale = 1 + (jitter.next() * 2 - 1) * 0.3;
    frameT = Math.min(endAt, frameT + base * scale);
    applyUntil(frameT);
    stepped.advance(frameT);
  }
  applyUntil(endAt);
  if (frameT < endAt) stepped.advance(endAt);
  return outcomeOf(stepped.snapshot());
}

function assertFpsLock(count: number, mode: GameMode, seed0: number, startLevel?: number): void {
  let progressed = 0;
  for (let i = 0; i < count; i += 1) {
    const seed = (seed0 + i * 17) >>> 0;
    const { cues, endAt } = recordCues(seed, mode, startLevel);
    expect(cues.some((c) => c.t % CONFIG.logicStepMs !== 0)).toBe(true);
    const a = replay(seed, mode, cues, endAt, 30, seed ^ 30, startLevel);
    const b = replay(seed, mode, cues, endAt, 60, seed ^ 60, startLevel);
    const c = replay(seed, mode, cues, endAt, 120, seed ^ 120, startLevel);
    expect(b, `seed ${seed} 60fps`).toEqual(a);
    expect(c, `seed ${seed} 120fps`).toEqual(a);
    if (a.score > 0 || a.lives < mode.startingLives || a.phase === 'game_over' || a.level > 1) {
      progressed += 1;
    }
  }
  expect(progressed).toBe(count);
}

describe('createSteppedRun', () => {
  it('exposes start events from the wrapped advance(0)', () => {
    const inner = makeInner(1, CLASSIC_MODE);
    const stepped = createSteppedRun(inner);
    const events = stepped.advance(0);
    expect(events.some((e: RunEvent) => e.type === 'possession_start')).toBe(true);
    expect(stepped.snapshot().phase).toBe('idle');
  });

  it('does not rewind time when an input is earlier than the last frame', () => {
    const stepped = createSteppedRun(makeInner(2, CLASSIC_MODE));
    stepped.advance(0);
    stepped.advance(50);
    expect(stepped.lastTime()).toBe(50);
    const played = stepped.input('fake', 40);
    expect(played.at).toBe(50);
    expect(stepped.lastTime()).toBe(50);
  });

  it('catches up 10 steps in order on a 100 ms frame', () => {
    const { run, advances } = spyRun(makeInner(3, CLASSIC_MODE));
    const stepped = createSteppedRun(run);
    expect(advances).toEqual([0]);
    stepped.advance(100);
    expect(advances).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  });

  it('runs caught-up step events before the input events', () => {
    const stepped = createSteppedRun(makeInner(4, CLASSIC_MODE));
    stepped.advance(0);
    stepped.advance(16);
    const played = stepped.input('crossover', 25);
    expect(played.at).toBe(25);
    expect(played.events.length).toBeGreaterThan(0);
    const crossoverAt = played.events.findIndex((e) => e.type === 'crossover');
    expect(crossoverAt).toBeGreaterThanOrEqual(0);
  });

  it('waits 10 minutes on the VS card without stepping or changing the match', () => {
    const { run, advances } = spyRun(makeInner(5, COACH_MODE));
    const stepped = createSteppedRun(run);
    stepped.advance(0);
    expect(stepped.snapshot().phase).toBe('banner');
    const before = stepped.snapshot();
    const callsAfterStart = advances.length;

    const waitMs = 10 * 60 * 1000;
    waitBanner(stepped, waitMs);

    expect(advances.length).toBe(callsAfterStart);
    const after = stepped.snapshot();
    expect(after.phase).toBe('banner');
    expect(after.score).toBe(before.score);
    expect(after.level).toBe(before.level);
    expect(after.lives).toBe(before.lives);
    expect(after.clockMs).toBe(before.clockMs);

    const longWait = playAfterBanner(5, COACH_MODE, waitMs);
    const shortWait = playAfterBanner(5, COACH_MODE, 400);
    expect(longWait).toEqual(shortWait);
  });

  it('keeps coach and classic lean matches identical after different VS waits', () => {
    for (const seed of [5, 11, 21, 42, 123]) {
      const coachShort = playAfterBanner(seed, COACH_MODE, 400);
      const coachLong = playAfterBanner(seed, COACH_MODE, 2500);
      expect(coachLong, `coach seed ${seed}`).toEqual(coachShort);

      const classicShort = playAfterBanner(seed, CLASSIC_MODE, 400, 5);
      const classicLong = playAfterBanner(seed, CLASSIC_MODE, 2500, 5);
      expect(classicLong, `classic L5 seed ${seed}`).toEqual(classicShort);
    }
  });

  it(
    'keeps 200 classic matches identical at 30, 60 and 120 fps with ±30% jitter',
    () => {
      assertFpsLock(200, CLASSIC_MODE, 1000);
    },
    120_000,
  );

  it(
    'keeps 100 coach matches identical at 30, 60 and 120 fps with ±30% jitter',
    () => {
      assertFpsLock(100, COACH_MODE, 5000);
    },
    120_000,
  );

  it(
    'keeps classic level-5 matches identical at 30, 60 and 120 fps with lean on',
    () => {
      assertFpsLock(20, CLASSIC_MODE, 8000, 5);
    },
    60_000,
  );
});
