import { describe, expect, it } from 'vitest';
import { COURT_HEIGHT } from '../config';
import { missingGlyphs } from '../gfx/fontGlyphs';
import {
  formatPauseStatus,
  pauseAllCopy,
  pauseButtonsLabelFit,
  pauseEndGapOk,
  PAUSE_BTN_PAD,
  PAUSE_END,
  PAUSE_END_CONFIRM,
  PAUSE_END_GAP,
  pauseEndButton,
  pauseHowButton,
  pausePrimaryButton,
  pauseStatusFits,
} from './pauseLayout';
import { measureTextWidth } from '../gfx/fontGlyphs';

describe('pause layout', () => {
  it('formats status under PAUZA', () => {
    expect(formatPauseStatus(3, 42)).toBe('POZIOM 3 · 42 PKT');
    expect(pauseStatusFits(3, 42)).toBe(true);
  });

  it(`keeps ZAKOŃCZ GRĘ below court and ≥${PAUSE_END_GAP} px below JAK GRAĆ`, () => {
    expect(pauseEndGapOk()).toBe(true);
    const how = pauseHowButton();
    const end = pauseEndButton(how.y);
    const gap = end.y - end.h / 2 - (how.y + how.h / 2);
    expect(gap).toBeGreaterThanOrEqual(PAUSE_END_GAP);
    expect(end.y - end.h / 2).toBeGreaterThanOrEqual(COURT_HEIGHT);
  });

  it('sizes end button for the longer of idle/confirm labels with ≥4 px pad', () => {
    const end = pauseEndButton();
    const longer = Math.max(measureTextWidth(PAUSE_END), measureTextWidth(PAUSE_END_CONFIRM));
    expect(end.w).toBeGreaterThanOrEqual(longer + PAUSE_BTN_PAD * 2);
    expect(pauseButtonsLabelFit()).toBe(true);
  });

  it('sizes primary and how buttons so labels fit with ≥4 px pad', () => {
    const primary = pausePrimaryButton();
    const how = pauseHowButton(primary.y);
    expect(primary.w).toBeGreaterThanOrEqual(measureTextWidth('GRAJ DALEJ') + PAUSE_BTN_PAD * 2);
    expect(how.w).toBeGreaterThanOrEqual(measureTextWidth('JAK GRAĆ') + PAUSE_BTN_PAD * 2);
  });

  it('uses only font glyphs on the pause overlay', () => {
    for (const text of pauseAllCopy()) {
      expect(missingGlyphs(text), text).toEqual([]);
    }
  });
});
