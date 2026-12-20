import { describe, expect, it } from 'vitest';
import { COURT_HEIGHT, GAME_WIDTH } from '../config';
import { missingGlyphs, measureTextWidth } from '../gfx/fontGlyphs';
import {
  formatPauseDefender,
  formatPauseStatus,
  pauseAllCopy,
  PAUSE_NO_DEFENDER,
  pauseButtonsLabelFit,
  pauseEndGapOk,
  pauseEndScreenMarginsOk,
  pauseSoundCaptions,
  pauseSoundCaptionsOk,
  PAUSE_BTN_PAD,
  PAUSE_END,
  PAUSE_END_CONFIRM,
  PAUSE_END_GAP,
  PAUSE_END_SCREEN_MARGIN,
  PAUSE_END_SIDE_PAD,
  pauseEndButton,
  pauseHowButton,
  pausePrimaryButton,
  pauseStatusFits,
} from './pauseLayout';

describe('pause layout', () => {
  it('formats status under PAUZA', () => {
    expect(formatPauseStatus(3, 42)).toBe('POZIOM 3 · 42 PKT');
    expect(pauseStatusFits(3, 42)).toBe(true);
    expect(formatPauseDefender(3, '#28 JAKUB B.')).toBe('OBROŃCA: #28 JAKUB B.');
    expect(formatPauseDefender(1, '#28 JAKUB B.')).toBe(PAUSE_NO_DEFENDER);
  });

  it('uses the short double-tap confirm copy', () => {
    expect(PAUSE_END_CONFIRM).toBe('NA PEWNO? DOTKNIJ PONOWNIE');
  });

  it(`keeps ZAKOŃCZ GRĘ below court and ≥${PAUSE_END_GAP} px below JAK GRAĆ`, () => {
    expect(pauseEndGapOk()).toBe(true);
    const how = pauseHowButton();
    const end = pauseEndButton(how.y);
    const gap = end.y - end.h / 2 - (how.y + how.h / 2);
    expect(gap).toBeGreaterThanOrEqual(PAUSE_END_GAP);
    expect(end.y - end.h / 2).toBeGreaterThanOrEqual(COURT_HEIGHT);
  });

  it('sizes end button as longer label + 8 px each side, centered, ≥10 px from L/R', () => {
    const end = pauseEndButton();
    const longer = Math.max(measureTextWidth(PAUSE_END), measureTextWidth(PAUSE_END_CONFIRM));
    expect(end.w).toBe(longer + PAUSE_END_SIDE_PAD * 2);
    expect(end.x).toBe(GAME_WIDTH / 2);
    expect(pauseEndScreenMarginsOk()).toBe(true);
    expect(end.x - end.w / 2).toBeGreaterThanOrEqual(PAUSE_END_SCREEN_MARGIN);
    expect(GAME_WIDTH - (end.x + end.w / 2)).toBeGreaterThanOrEqual(PAUSE_END_SCREEN_MARGIN);
    for (const label of [PAUSE_END, PAUSE_END_CONFIRM]) {
      expect(end.w - measureTextWidth(label)).toBeGreaterThanOrEqual(PAUSE_BTN_PAD * 2);
    }
    expect(pauseButtonsLabelFit()).toBe(true);
  });

  it('sizes primary and how buttons so labels fit with ≥4 px pad', () => {
    const primary = pausePrimaryButton();
    const how = pauseHowButton(primary.y);
    expect(primary.w).toBeGreaterThanOrEqual(measureTextWidth('GRAJ DALEJ') + PAUSE_BTN_PAD * 2);
    expect(how.w).toBeGreaterThanOrEqual(measureTextWidth('JAK GRAĆ') + PAUSE_BTN_PAD * 2);
  });

  it('puts each pause caption on the same row as its button, without overlap', () => {
    const caps = pauseSoundCaptions();
    expect(caps.muzyka.x + caps.muzyka.w).toBe(158);
    expect(caps.efekty.x + caps.efekty.w).toBe(158);
    expect(caps.muzyka.y + caps.muzyka.h).toBeLessThanOrEqual(caps.efekty.y);
    expect(pauseSoundCaptionsOk()).toBe(true);
  });

  it('uses only font glyphs on the pause overlay', () => {
    for (const text of pauseAllCopy()) {
      expect(missingGlyphs(text), text).toEqual([]);
    }
  });
});
