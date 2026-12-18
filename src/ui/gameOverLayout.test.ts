import { describe, expect, it } from 'vitest';
import { missingGlyphs } from '../gfx/fontGlyphs';
import {
  formatGameOverMeta,
  formatPolishDate,
  GAME_OVER_TITLE_GAME,
  GAME_OVER_TITLE_RECORD,
  gameOverAllCopy,
  gameOverPrimaryButton,
  gameOverSecondaryRow,
  gameOverTitleGap,
  GAME_OVER_MIN_GAP,
  GAME_OVER_PLAY_AGAIN,
  GAME_OVER_PLAYER,
} from './gameOverLayout';

describe('game over layout', () => {
  it('keeps title ≥2 px below mute icons for both titles', () => {
    expect(gameOverTitleGap(GAME_OVER_TITLE_GAME)).toBeGreaterThanOrEqual(GAME_OVER_MIN_GAP);
    expect(gameOverTitleGap(GAME_OVER_TITLE_RECORD)).toBeGreaterThanOrEqual(GAME_OVER_MIN_GAP);
  });

  it('formats Polish date and KOD GRY meta', () => {
    expect(formatPolishDate(new Date(2026, 11, 18))).toBe('18.12.2026');
    expect(formatGameOverMeta(new Date(2026, 11, 18), 'B')).toBe('18.12.2026 · KOD GRY: B');
  });

  it('places full-width primary under secondary ZAWODNIK row', () => {
    const primary = gameOverPrimaryButton();
    const row = gameOverSecondaryRow();
    expect(row.buttons.map((b) => b.label)).toEqual(['UDOSTĘPNIJ', 'ZAWODNIK', 'MENU']);
    expect(GAME_OVER_PLAYER).toBe('ZAWODNIK');
    expect(GAME_OVER_PLAY_AGAIN).toBe('ZAGRAJ JESZCZE RAZ');
    expect(primary.w).toBeGreaterThan(140);
    expect(row.y + row.h / 2).toBeLessThan(primary.y - primary.h / 2);
  });

  it('uses only font glyphs on the result card', () => {
    for (const text of gameOverAllCopy()) {
      expect(missingGlyphs(text), text).toEqual([]);
    }
  });
});
