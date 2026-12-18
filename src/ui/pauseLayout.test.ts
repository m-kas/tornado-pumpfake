import { describe, expect, it } from 'vitest';
import { missingGlyphs } from '../gfx/fontGlyphs';
import {
  formatPauseStatus,
  pauseAllCopy,
  pauseEndGapOk,
  PAUSE_END_GAP,
  pauseEndButton,
  pauseHowButton,
  pauseStatusFits,
} from './pauseLayout';

describe('pause layout', () => {
  it('formats status under PAUZA', () => {
    expect(formatPauseStatus(3, 42)).toBe('POZIOM 3 · 42 PKT');
    expect(pauseStatusFits(3, 42)).toBe(true);
  });

  it(`keeps ZAKOŃCZ GRĘ ≥${PAUSE_END_GAP} px below JAK GRAĆ`, () => {
    expect(pauseEndGapOk()).toBe(true);
    const how = pauseHowButton();
    const end = pauseEndButton(how.y);
    const gap = end.y - end.h / 2 - (how.y + how.h / 2);
    expect(gap).toBeGreaterThanOrEqual(PAUSE_END_GAP);
  });

  it('uses only font glyphs on the pause overlay', () => {
    for (const text of pauseAllCopy()) {
      expect(missingGlyphs(text), text).toEqual([]);
    }
  });
});
