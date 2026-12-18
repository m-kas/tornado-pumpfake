import { describe, expect, it } from 'vitest';
import { CONFIG, levelConfig } from '../config';
import { computeScore, isBuzzerBeater, shouldRestoreLife } from './scoring';

describe('levelConfig', () => {
  it('returns fixed tables for levels 1–5 (Etap 7c)', () => {
    expect(CONFIG.lives).toBe(4);
    expect(levelConfig(1).hasDefender).toBe(false);
    expect(levelConfig(1).greenWidth).toBe(0.25);
    expect(levelConfig(2).defender?.reactionMs).toBe(700);
    expect(levelConfig(2).defender?.blockChance).toBe(0.35);
    expect(levelConfig(3).defender?.reactionMs).toBe(600);
    expect(levelConfig(3).defender?.blockChance).toBe(0.42);
    expect(levelConfig(3).greenWidth).toBe(0.19);
    expect(levelConfig(3).bannerTip).toMatch(/pamięta/i);
    expect(levelConfig(4).defender?.reactionMs).toBe(550);
    expect(levelConfig(4).defender?.blockChance).toBe(0.48);
    expect(levelConfig(4).actionClockMs).toBe(6500);
    expect(levelConfig(4).bannerTip).toMatch(/mniej czasu/i);
    expect(levelConfig(5).defender?.leanEnabled).toBe(true);
    expect(levelConfig(5).defender?.reactionMs).toBe(500);
    expect(levelConfig(5).greenWidth).toBe(0.17);
    expect(levelConfig(5).bannerTip).toMatch(/wychyla/i);
  });

  it('keeps non-empty banner tips for levels 2–6 and empty from 7', () => {
    for (let level = 2; level <= 6; level += 1) {
      expect(levelConfig(level).bannerTip.trim().length, `level ${level}`).toBeGreaterThan(0);
    }
    expect(levelConfig(7).bannerTip).toBe('');
    expect(levelConfig(8).bannerTip).toBe('');
  });

  it('scales from level 6 with clamps', () => {
    const l6 = levelConfig(6);
    expect(l6.actionClockMs).toBe(5500);
    expect(l6.bannerTip).toMatch(/szybszy/i);
    expect(l6.defender?.reactionMs).toBe(460);
    expect(l6.defender?.biteChance).toBeCloseTo(0.61);
    expect(l6.defender?.blockChance).toBeCloseTo(0.58);
    expect(l6.greenWidth).toBeCloseTo(0.157);
    expect(levelConfig(7).bannerTip).toBe('');

    const hard = levelConfig(40);
    expect(hard.defender?.reactionMs).toBe(CONFIG.levelScale.reactionMsMin);
    expect(hard.defender?.biteChance).toBe(CONFIG.levelScale.biteChanceMin);
    expect(hard.defender?.blockChance).toBe(CONFIG.levelScale.blockChanceMax);
    expect(hard.greenWidth).toBe(CONFIG.levelScale.greenWidthMin);
  });
});

describe('computeScore', () => {
  it('applies (points + bonuses) × streak × money ball', () => {
    // 7th make, SWISH three: (3+1)×3 = 12
    expect(
      computeScore({
        basePoints: 3,
        swish: true,
        ankleBreaker: false,
        buzzerBeater: false,
        streakAfterMake: 7,
        moneyBall: false,
      }).total,
    ).toBe(12);

    // Same with money ball: ×2 → 24
    expect(
      computeScore({
        basePoints: 3,
        swish: true,
        ankleBreaker: false,
        buzzerBeater: false,
        streakAfterMake: 7,
        moneyBall: true,
      }).total,
    ).toBe(24);

    // Buzzer + ankle layup on streak 1: (2+2+1)×1 = 5
    expect(
      computeScore({
        basePoints: 2,
        swish: false,
        ankleBreaker: true,
        buzzerBeater: true,
        streakAfterMake: 1,
        moneyBall: false,
      }).total,
    ).toBe(5);
  });
});

describe('buzzer / life restore helpers', () => {
  it('detects the last-second window', () => {
    expect(isBuzzerBeater(1000)).toBe(true);
    expect(isBuzzerBeater(500)).toBe(true);
    expect(isBuzzerBeater(1001)).toBe(false);
    expect(isBuzzerBeater(0)).toBe(false);
  });

  it('restores a life exactly at the streak threshold', () => {
    expect(shouldRestoreLife(6)).toBe(true);
    expect(shouldRestoreLife(5)).toBe(false);
    expect(shouldRestoreLife(7)).toBe(false);
    expect(shouldRestoreLife(6, 0)).toBe(false);
  });
});
