/**
 * Fixed-step wrapper around Run. Logic advances only on CONFIG.logicStepMs
 * multiples so a match depends on seed, player, mode and inputs — not frame rate.
 */

import { CONFIG } from '../config';
import type { PlayerInput, Run, RunEvent, RunPhase, RunSnapshot } from './possession';
import { encodeRunLog, type RunLogCode, type RunLogEntry } from './runLog';

export type SteppedInputResult = {
  events: RunEvent[];
  /** Time actually used after 1 ms rounding and the no-rewind clamp. */
  at: number;
};

export type SteppedRunOptions = {
  /** Menu demo turns logging off. Default is on. */
  log?: boolean;
};

export type SteppedRun = {
  advance(now: number): RunEvent[];
  input(event: PlayerInput, now: number): SteppedInputResult;
  dismissBanner(now: number): SteppedInputResult;
  snapshot(): RunSnapshot;
  lastTime(): number;
  /** Encoded accepted-play log. Empty when logging is off. */
  log(): string;
};

const INPUT_CODE: Record<PlayerInput, RunLogCode> = {
  crossover: 'C',
  fake: 'F',
  drive: 'D',
  shootStart: 'S',
  shootRelease: 'R',
};

const REJECT_INPUT_PHASES: ReadonlySet<RunPhase> = new Set([
  'banner',
  'restart',
  'flight',
  'drive_anim',
  'game_over',
]);

function roundMs(now: number): number {
  return Math.round(now);
}

/** Logic rejects C/F/D/S/R in these phases, and B outside banner. */
export function playAcceptedAfterCatchUp(
  snap: RunSnapshot,
  kind: 'input' | 'banner',
): boolean {
  if (kind === 'banner') return snap.phase === 'banner' && !snap.gameOver;
  if (snap.gameOver || snap.phase === 'game_over') return false;
  return !REJECT_INPUT_PHASES.has(snap.phase);
}

export function createSteppedRun(run: Run, options?: SteppedRunOptions): SteppedRun {
  const recordLog = options?.log !== false;
  const plays: RunLogEntry[] = [];
  const step = CONFIG.logicStepMs;
  const startEvents = run.advance(0);
  let startEventsPending = true;
  let lastTime = 0;
  let lastStep = 0;

  const clampTime = (now: number): number => Math.max(lastTime, roundMs(now));

  const takeStartEvents = (): RunEvent[] => {
    if (!startEventsPending) return [];
    startEventsPending = false;
    return startEvents;
  };

  const onBanner = (): boolean => run.snapshot().phase === 'banner';

  /** Move the counter on the VS card without running logic steps. */
  const parkBanner = (t: number): void => {
    lastTime = t;
    lastStep = Math.floor(t / step) * step;
  };

  const catchUp = (t: number): RunEvent[] => {
    const events: RunEvent[] = [];
    if (onBanner()) {
      parkBanner(t);
      return events;
    }

    let next = lastStep + step;
    while (next <= t) {
      events.push(...run.advance(next));
      lastStep = next;
      next += step;
      const snap = run.snapshot();
      if (snap.phase === 'banner' || snap.gameOver || snap.phase === 'game_over') {
        if (snap.phase === 'banner') lastStep = Math.floor(t / step) * step;
        break;
      }
    }
    lastTime = t;
    return events;
  };

  const notePlay = (code: RunLogCode, at: number, kind: 'input' | 'banner'): void => {
    if (!recordLog) return;
    // Decide only after catch-up, from the phase that will see the play.
    if (!playAcceptedAfterCatchUp(run.snapshot(), kind)) return;
    plays.push({ at, code });
  };

  return {
    advance(now: number): RunEvent[] {
      const events = takeStartEvents();
      events.push(...catchUp(clampTime(now)));
      return events;
    },

    input(event: PlayerInput, now: number): SteppedInputResult {
      const at = clampTime(now);
      const events = takeStartEvents();
      events.push(...catchUp(at));
      notePlay(INPUT_CODE[event], at, 'input');
      events.push(...run.input(event, at));
      lastTime = at;
      return { events, at };
    },

    dismissBanner(now: number): SteppedInputResult {
      const at = clampTime(now);
      const events = takeStartEvents();
      events.push(...catchUp(at));
      notePlay('B', at, 'banner');
      // Inner dismissBanner shifts lastAdvance / lean by the frozen wait.
      events.push(...run.dismissBanner(at));
      lastTime = at;
      lastStep = Math.floor(at / step) * step;
      return { events, at };
    },

    snapshot(): RunSnapshot {
      return run.snapshot();
    },

    lastTime(): number {
      return lastTime;
    },

    log(): string {
      return recordLog ? encodeRunLog(plays) : '';
    },
  };
}
