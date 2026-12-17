import { describe, expect, it } from 'vitest';
import { BANNER_DISMISS_ARM_MS, bannerKeyCanDismiss, bannerTapCanDismiss } from './bannerGate';

const shown = 10_000;

describe('bannerTapCanDismiss', () => {
  it('ignores a finger that went down before the banner, even if it lifts much later', () => {
    expect(bannerTapCanDismiss(shown, shown - 30, shown + 800)).toBe(false);
  });

  it('ignores a tap that started after the banner but was released before 400 ms', () => {
    expect(bannerTapCanDismiss(shown, shown + 20, shown + BANNER_DISMISS_ARM_MS - 1)).toBe(false);
  });

  it('accepts a release at 400 ms when the press started after the banner', () => {
    expect(bannerTapCanDismiss(shown, shown, shown + BANNER_DISMISS_ARM_MS)).toBe(true);
  });

  it('accepts a press during the arm window when the finger lifts after it', () => {
    expect(bannerTapCanDismiss(shown, shown + 50, shown + 500)).toBe(true);
  });

  it('does nothing before a banner has been shown', () => {
    expect(bannerTapCanDismiss(0, 10, 500)).toBe(false);
  });
});

describe('bannerKeyCanDismiss', () => {
  it('ignores auto-repeat', () => {
    expect(bannerKeyCanDismiss(shown, shown + 500, true)).toBe(false);
  });

  it('ignores a keydown timestamp from before the banner', () => {
    expect(bannerKeyCanDismiss(shown, shown - 1, false)).toBe(false);
  });

  it('accepts a fresh keydown at the moment the banner appears', () => {
    expect(bannerKeyCanDismiss(shown, shown, false)).toBe(true);
  });
});
