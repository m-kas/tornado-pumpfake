import { describe, expect, it } from 'vitest';
import {
  PULSE_BPM,
  beatPeriodSec,
  pulseActive,
  pulsePhaseFromClock,
  pulsePhaseFromMusic,
} from './pulsePhase';

describe('pulsePhase', () => {
  it('is a pure function of music position and tempo', () => {
    const period = beatPeriodSec(PULSE_BPM);
    expect(period).toBeCloseTo(60 / 90, 5);
    expect(pulsePhaseFromMusic(0, PULSE_BPM)).toBe(0);
    expect(pulsePhaseFromMusic(period / 2, PULSE_BPM)).toBeCloseTo(0.5, 5);
    expect(pulsePhaseFromMusic(period, PULSE_BPM)).toBeCloseTo(0, 5);
    expect(pulsePhaseFromMusic(period * 3 + period * 0.25, PULSE_BPM)).toBeCloseTo(0.25, 5);
  });

  it('marks the start of each beat as active for ~120 ms', () => {
    expect(pulseActive(0, 120, PULSE_BPM)).toBe(true);
    expect(pulseActive(0.5, 120, PULSE_BPM)).toBe(false);
    // 120 ms / (60/90 s) ≈ 0.18 of the beat
    expect(pulseActive(0.1, 120, PULSE_BPM)).toBe(true);
    expect(pulseActive(0.25, 120, PULSE_BPM)).toBe(false);
  });

  it('matches music phase when fed an equivalent clock', () => {
    const ms = 2500;
    expect(pulsePhaseFromClock(ms, PULSE_BPM)).toBeCloseTo(
      pulsePhaseFromMusic(ms / 1000, PULSE_BPM),
      8,
    );
  });
});
