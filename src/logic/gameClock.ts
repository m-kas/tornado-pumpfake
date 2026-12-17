/**
 * Gameplay clock: advances with real frame time × timeScale, freezes while paused,
 * and between frames includes elapsed real time so shoot-release timing stays accurate.
 * Do not use Phaser's this.time.now for logic — that clock is wall time and ignores pause/scale.
 */

export type GameClock = {
  /** Advance to this wall-clock sample (ms). Call once per frame. */
  tick(realNowMs: number): number;
  /**
   * Current game time in ms.
   * Pass a fresher wall-clock sample between frames (e.g. on shootRelease) to interpolate.
   */
  now(realNowMs?: number): number;
  /** Update wall anchor without advancing (e.g. during a visual freeze). */
  hold(realNowMs: number): void;
  setTimeScale(scale: number): void;
  getTimeScale(): number;
  pause(realNowMs?: number): void;
  resume(realNowMs?: number): void;
  isPaused(): boolean;
};

export function createGameClock(): GameClock {
  let gameMs = 0;
  let lastRealMs = 0;
  let started = false;
  let timeScale = 1;
  let paused = false;

  const flushTo = (realNowMs: number): number => {
    if (!started) {
      lastRealMs = realNowMs;
      started = true;
      return 0;
    }
    const dt = Math.max(0, realNowMs - lastRealMs);
    lastRealMs = realNowMs;
    if (paused || dt === 0) return 0;
    const advanced = dt * timeScale;
    gameMs += advanced;
    return advanced;
  };

  return {
    tick(realNowMs: number): number {
      return flushTo(realNowMs);
    },

    now(realNowMs?: number): number {
      if (realNowMs === undefined || !started || paused) return gameMs;
      const extra = Math.max(0, realNowMs - lastRealMs) * timeScale;
      return gameMs + extra;
    },

    hold(realNowMs: number): void {
      if (!started) {
        lastRealMs = realNowMs;
        started = true;
        return;
      }
      lastRealMs = realNowMs;
    },

    setTimeScale(scale: number): void {
      timeScale = scale < 0 ? 0 : scale;
    },

    getTimeScale(): number {
      return timeScale;
    },

    pause(realNowMs?: number): void {
      if (realNowMs !== undefined) flushTo(realNowMs);
      paused = true;
    },

    resume(realNowMs?: number): void {
      paused = false;
      if (realNowMs !== undefined) {
        lastRealMs = realNowMs;
        started = true;
      }
    },

    isPaused(): boolean {
      return paused;
    },
  };
}
