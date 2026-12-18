import { describe, expect, it } from 'vitest';
import { GAME_WIDTH } from '../config';
import { measureTextWidth, missingGlyphs } from '../gfx/fontGlyphs';
import {
  formatGameOverMeta,
  formatPolishDate,
  GAME_OVER_BTN_PAD,
  GAME_OVER_MIN_GAP,
  GAME_OVER_PAD_X,
  GAME_OVER_PLAY_AGAIN,
  GAME_OVER_PLAYER,
  GAME_OVER_SHARE,
  GAME_OVER_TITLE_GAME,
  GAME_OVER_TITLE_RECORD,
  gameOverAllCopy,
  gameOverButtonsLabelFit,
  gameOverLogoTableGap,
  gameOverPlayerMenuRow,
  gameOverPrimaryButton,
  gameOverShareButton,
  gameOverTitleGap,
} from './gameOverLayout';

describe('game over layout', () => {
  it('keeps title ≥2 px below mute icons for both titles', () => {
    expect(gameOverTitleGap(GAME_OVER_TITLE_GAME)).toBeGreaterThanOrEqual(GAME_OVER_MIN_GAP);
    expect(gameOverTitleGap(GAME_OVER_TITLE_RECORD)).toBeGreaterThanOrEqual(GAME_OVER_MIN_GAP);
  });

  it('keeps ≥2 px between logo and stats table', () => {
    expect(gameOverLogoTableGap()).toBeGreaterThanOrEqual(GAME_OVER_MIN_GAP);
  });

  it('formats Polish date and KOD GRY meta', () => {
    expect(formatPolishDate(new Date(2026, 11, 18))).toBe('18.12.2026');
    expect(formatGameOverMeta(new Date(2026, 11, 18), 'B')).toBe('18.12.2026 · KOD GRY: B');
  });

  it('stacks full-width UDOSTĘPNIJ, then ZAWODNIK · MENU, then primary', () => {
    const share = gameOverShareButton();
    const row = gameOverPlayerMenuRow();
    const primary = gameOverPrimaryButton();
    expect(share.w).toBe(GAME_WIDTH - GAME_OVER_PAD_X * 2);
    expect(row.buttons.map((b) => b.label)).toEqual([GAME_OVER_PLAYER, 'MENU']);
    expect(GAME_OVER_SHARE).toBe('UDOSTĘPNIJ');
    expect(GAME_OVER_PLAY_AGAIN).toBe('ZAGRAJ JESZCZE RAZ');
    expect(primary.w).toBeGreaterThan(140);
    expect(share.y + share.h / 2).toBeLessThan(row.y - row.h / 2);
    expect(row.y + row.h / 2).toBeLessThan(primary.y - primary.h / 2);
  });

  it('fits every overlay button label with ≥4 px pad each side', () => {
    expect(gameOverButtonsLabelFit()).toBe(true);
    const share = gameOverShareButton();
    expect(measureTextWidth(GAME_OVER_SHARE) + GAME_OVER_BTN_PAD * 2).toBeLessThanOrEqual(share.w);
    const primary = gameOverPrimaryButton();
    expect(
      measureTextWidth(GAME_OVER_PLAY_AGAIN) + GAME_OVER_BTN_PAD * 2,
    ).toBeLessThanOrEqual(primary.w);
  });

  it('uses only font glyphs on the result card', () => {
    for (const text of gameOverAllCopy()) {
      expect(missingGlyphs(text), text).toEqual([]);
    }
  });
});
