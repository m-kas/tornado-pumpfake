/**
 * Fixed-step wrapper around Run. Logic advances only on CONFIG.logicStepMs
 * multiples so a match depends on seed, player, mode and inputs — not frame rate.
 */

import { CONFIG } from '../config';
import type { PlayerInput, Run, RunEvent, RunSnapshot } from './possession';

export type SteppedInputResult = {
  events: RunEvent[];
  /** Time actually used after 1 ms rounding and the no-rewind clamp. */
  at: number;
};

export type SteppedRun = {
  advance(now: number): RunEvent[];
  input(event: PlayerInput, now: number): SteppedInputResult;
  dismissBanner(now: number): SteppedInputResult;
  snapshot(): RunSnapshot;
  lastTime(): number;
};

function roundMs(now: number): number {
  return Math.round(now);
}

export function createSteppedRun(run: Run): SteppedRun {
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
      events.push(...run.input(event, at));
      lastTime = at;
      return { events, at };
    },

    dismissBanner(now: number): SteppedInputResult {
      const at = clampTime(now);
      const events = takeStartEvents();
      events.push(...catchUp(at));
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
  };
}
