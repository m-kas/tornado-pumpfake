import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { shouldPulseStreak } from './streakPulse';

describe('shouldPulseStreak', () => {
  it('pulses only when crossing x2 and x3 thresholds', () => {
    expect(shouldPulseStreak(CONFIG.streak.x2At - 1, CONFIG.streak.x2At)).toBe(true);
    expect(shouldPulseStreak(CONFIG.streak.x3At - 1, CONFIG.streak.x3At)).toBe(true);
    expect(shouldPulseStreak(0, 1)).toBe(false);
    expect(shouldPulseStreak(CONFIG.streak.x2At, CONFIG.streak.x2At)).toBe(false);
    expect(shouldPulseStreak(CONFIG.streak.x2At, CONFIG.streak.x2At - 1)).toBe(false);
    expect(shouldPulseStreak(CONFIG.streak.x2At, CONFIG.streak.x2At + 1)).toBe(false);
  });
});
