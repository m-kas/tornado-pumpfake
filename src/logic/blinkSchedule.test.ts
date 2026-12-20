import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import {
  blinkAllowed,
  blinkEnabled,
  blinkGapMs,
  startBlinkClock,
  stepBlink,
  type BlinkClock,
} from './blinkSchedule';

describe('blink schedule', () => {
  it('spaces blinks 2.5–5 s apart and closes the eyes for about 120 ms', () => {
    expect(blinkGapMs(() => 0)).toBe(CONFIG.fx.blinkGapMinMs);
    expect(blinkGapMs(() => 0.9999)).toBe(CONFIG.fx.blinkGapMaxMs);
    expect(blinkGapMs(() => 0.5)).toBeGreaterThanOrEqual(CONFIG.fx.blinkGapMinMs);
    expect(blinkGapMs(() => 0.5)).toBeLessThanOrEqual(CONFIG.fx.blinkGapMaxMs);

    let clock: BlinkClock = startBlinkClock(0, () => 0);
    const starts: number[] = [];
    let closedFor = 0;
    let wasClosed = false;
    for (let now = 0; now <= 16000; now += 10) {
      const step = stepBlink(clock, now, () => 0, true, false);
      clock = step.clock;
      if (step.closed && !wasClosed) starts.push(now);
      if (step.closed) closedFor += 10;
      if (!step.closed && wasClosed) {
        expect(closedFor).toBeGreaterThanOrEqual(CONFIG.fx.blinkClosedMs);
        expect(closedFor).toBeLessThanOrEqual(CONFIG.fx.blinkClosedMs + 10);
        closedFor = 0;
      }
      wasClosed = step.closed;
    }
    expect(starts.length).toBeGreaterThan(2);
    for (let i = 1; i < starts.length; i += 1) {
      const gap = starts[i]! - starts[i - 1]!;
      expect(gap).toBeGreaterThanOrEqual(CONFIG.fx.blinkGapMinMs);
      expect(gap).toBeLessThanOrEqual(CONFIG.fx.blinkGapMaxMs + 10);
    }
  });

  it('blinks only in dribble and ready poses, and reduced motion turns blinks off', () => {
    expect(blinkAllowed('dribbleA')).toBe(true);
    expect(blinkAllowed('dribbleB')).toBe(true);
    expect(blinkAllowed('readyA')).toBe(true);
    expect(blinkAllowed('readyB')).toBe(true);
    expect(blinkAllowed('crossA')).toBe(false);
    expect(blinkAllowed('fall')).toBe(false);
    expect(blinkEnabled(true)).toBe(false);

    let clock = startBlinkClock(0, () => 0);
    const blocked = stepBlink(clock, 5000, () => 0, false, false);
    expect(blocked.closed).toBe(false);
    clock = startBlinkClock(0, () => 0);
    const reduced = stepBlink(clock, 5000, () => 0, true, true);
    expect(reduced.closed).toBe(false);
  });
});
