import { describe, expect, it } from 'vitest';
import { MAX_FRAME_MS, createGameClock } from './gameClock';
import { meterFromTimestamps } from './shot';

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
    // Stay under MAX_FRAME_MS so the scale test is not confused with the cap.
    clock.tick(50);
    clock.tick(100);
    expect(clock.now()).toBeCloseTo(30);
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

  it('caps interpolation to two frame lengths', () => {
    const clock = createGameClock();
    clock.tick(0);
    clock.tick(16);
    expect(clock.lastFrameRealMs()).toBe(16);
    // Stale/outlier sample far ahead of the last tick.
    expect(clock.now(16 + 100)).toBeCloseTo(16 + 32);
  });

  it('mid-frame release yields meter fill from half a frame', () => {
    const clock = createGameClock();
    const meterMs = 600;
    const frameMs = 16;

    clock.tick(1000);
    // shootStart on the frame boundary
    const start = clock.now(1000);
    clock.tick(1000 + frameMs);
    // shootRelease halfway through the next frame
    const release = clock.now(1000 + frameMs + frameMs / 2);

    expect(release - start).toBeCloseTo(frameMs + frameMs / 2);
    expect(meterFromTimestamps(start, release, meterMs)).toBeCloseTo((frameMs * 1.5) / meterMs);
  });

  it('hold advances the wall anchor without adding game time', () => {
    const clock = createGameClock();
    clock.tick(0);
    clock.tick(100);
    clock.hold(500);
    clock.tick(600);
    expect(clock.now()).toBe(200);
  });

  it('caps a long gap (restart / tab return) to MAX_FRAME_MS', () => {
    const clock = createGameClock();
    clock.tick(0);
    clock.tick(16);
    expect(clock.now()).toBe(16);
    // 10 s away from the game (GameOver screen, other tab).
    clock.tick(16 + 10_000);
    expect(clock.now()).toBe(16 + MAX_FRAME_MS);
  });

  it('first tick only anchors — does not advance from a stale wall clock', () => {
    const clock = createGameClock();
    // Scene create must not call tick(this.time.now); first update anchors.
    expect(clock.tick(5_000_000)).toBe(0);
    expect(clock.now()).toBe(0);
    expect(clock.tick(5_000_016)).toBe(16);
    expect(clock.now()).toBe(16);
  });

  it('pause mid-flight leaves game time unchanged across a long wall gap', () => {
    // Ball flight is visual; action outcome is already fixed. Pausing must not
    // dump tab-blur wall time into the possession clock.
    const clock = createGameClock();
    clock.tick(0);
    clock.tick(400); // shot released, flight started
    const atFlight = clock.now();
    clock.pause(400);
    clock.tick(400 + 5_000);
    expect(clock.now()).toBe(atFlight);
    clock.resume(5_400);
    clock.tick(5_416);
    expect(clock.now()).toBe(atFlight + 16);
  });
});
