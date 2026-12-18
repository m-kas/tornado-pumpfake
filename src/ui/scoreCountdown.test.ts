import { describe, expect, it } from 'vitest';
import {
  SCORE_COUNT_MS,
  createScoreCountdown,
  updateScoreCountdown,
} from './scoreCountdown';

describe('scoreCountdown', () => {
  it('reaches target in ~300ms when update() is called every frame with the same score', () => {
    let state = createScoreCountdown(0);
    const dt = 16;
    let elapsed = 0;
    while (state.display < 42 && elapsed < 1000) {
      state = updateScoreCountdown(state, 42, dt);
      elapsed += dt;
    }
    expect(state.display).toBe(42);
    expect(elapsed).toBeGreaterThanOrEqual(SCORE_COUNT_MS);
    expect(elapsed).toBeLessThanOrEqual(SCORE_COUNT_MS + dt);
  });

  it('does not restart when the target is unchanged across frames', () => {
    let state = createScoreCountdown(0);
    state = updateScoreCountdown(state, 100, 100);
    expect(state.display).toBe(Math.round((100 * 100) / SCORE_COUNT_MS));
    expect(state.target).toBe(100);

    state = updateScoreCountdown(state, 100, 100);
    expect(state.display).toBe(Math.round((100 * 200) / SCORE_COUNT_MS));
    expect(state.elapsedMs).toBe(200);
  });

  it('snaps immediately on score drop (new game)', () => {
    let state = createScoreCountdown(0);
    state = updateScoreCountdown(state, 80, 150);
    expect(state.display).toBeGreaterThan(0);

    state = updateScoreCountdown(state, 0, 16);
    expect(state.display).toBe(0);
    expect(state.target).toBe(0);
    expect(state.elapsedMs).toBeNull();
  });
});
