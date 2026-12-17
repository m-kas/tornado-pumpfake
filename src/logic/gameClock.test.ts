import { describe, expect, it } from 'vitest';
import { createGameClock } from './gameClock';

describe('gameClock', () => {
  it('does not grow while paused', () => {
    const clock = createGameClock();
    clock.tick(1000);
    clock.tick(1100);
    expect(clock.now()).toBe(100);

    clock.pause(1100);
    clock.tick(1500);
    expect(clock.now()).toBe(100);
    expect(clock.isPaused()).toBe(true);

    clock.resume(1500);
    clock.tick(1600);
    expect(clock.now()).toBe(200);
  });

  it('grows at 30% when timeScale is 0.3', () => {
    const clock = createGameClock();
    clock.tick(0);
    clock.setTimeScale(0.3);
    clock.tick(1000);
    expect(clock.now()).toBeCloseTo(300);
  });

  it('interpolates between frames for an accurate release moment', () => {
    const clock = createGameClock();
    clock.tick(0);
    clock.tick(100);
    expect(clock.now()).toBe(100);
    // Input halfway to the next frame.
    expect(clock.now(150)).toBe(150);
    // Next tick must not double-count the interpolated stretch.
    clock.tick(200);
    expect(clock.now()).toBe(200);
  });

  it('hold advances the wall anchor without adding game time', () => {
    const clock = createGameClock();
    clock.tick(0);
    clock.tick(100);
    clock.hold(500);
    clock.tick(600);
    expect(clock.now()).toBe(200);
  });
});
