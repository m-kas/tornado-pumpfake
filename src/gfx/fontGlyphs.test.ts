import { describe, expect, it } from 'vitest';
import {
  BELOW_BASELINE,
  FONT_BASE_SIZE,
  FONT_CELL_W,
  FONT_CHAR_ORDER,
  GLYPH_W,
  bitmapFontDataSize,
  boldenGlyphRows,
  glyphBodyBottom,
  glyphBodyTop,
  glyphDrawnWidth,
  glyphRows,
} from './fontGlyphs';

const CAPS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const SHORT_LOWER = 'acemnorsuvwxz';
const DESCENDERS = ['g', 'j', 'p', 'q', 'y', 'ą', 'ę'] as const;

function rowHasInk(rows: string[] | undefined, row: number): boolean {
  return Boolean(rows?.[row]?.includes('#'));
}

describe('font glyph cell layout (5×11)', () => {
  it('keeps capitals and digits in rows 2–8', () => {
    for (const ch of `${CAPS}${DIGITS}`) {
      expect(glyphBodyTop(ch), ch).toBeGreaterThanOrEqual(2);
      expect(glyphBodyBottom(ch), ch).toBeLessThanOrEqual(8);
      expect(rowHasInk(glyphRows(ch), 0) || rowHasInk(glyphRows(ch), 1), `${ch} no descender band`).toBe(
        false,
      );
      expect(rowHasInk(glyphRows(ch), 9) || rowHasInk(glyphRows(ch), 10), `${ch} no below`).toBe(false);
    }
  });

  it('keeps short lowercase in rows 4–8', () => {
    for (const ch of SHORT_LOWER) {
      expect(glyphBodyTop(ch), ch).toBeGreaterThanOrEqual(4);
      expect(glyphBodyBottom(ch), ch).toBe(8);
      expect(rowHasInk(glyphRows(ch), 9) || rowHasInk(glyphRows(ch), 10), ch).toBe(false);
    }
  });

  it('ends descender bodies on row 8 and reaches row 10', () => {
    for (const ch of DESCENDERS) {
      expect(glyphBodyBottom(ch), ch).toBe(8);
      expect(rowHasInk(glyphRows(ch), 10), ch).toBe(true);
      expect(BELOW_BASELINE.has(ch) || ch === 'ą' || ch === 'ę', ch).toBe(true);
    }
  });

  it('starts period, comma and the lower colon dot at row 8', () => {
    expect(rowHasInk(glyphRows('.'), 8)).toBe(true);
    expect(rowHasInk(glyphRows(','), 8)).toBe(true);
    expect(rowHasInk(glyphRows(':'), 8)).toBe(true);
    // Upper colon dots sit higher.
    expect(rowHasInk(glyphRows(':'), 4)).toBe(true);
  });

  it('matches the Etap 6b p/q/g/%/# cells', () => {
    expect(glyphRows('p')).toEqual([
      '.....',
      '.....',
      '.....',
      '.....',
      '####.',
      '#...#',
      '#...#',
      '#...#',
      '####.',
      '#....',
      '#....',
    ]);
    expect(glyphRows('q')).toEqual([
      '.....',
      '.....',
      '.....',
      '.....',
      '.####',
      '#...#',
      '#...#',
      '#...#',
      '.####',
      '....#',
      '....#',
    ]);
    expect(glyphRows('g')).toEqual([
      '.....',
      '.....',
      '.....',
      '.....',
      '.####',
      '#...#',
      '#...#',
      '#...#',
      '.####',
      '....#',
      '.###.',
    ]);
    expect(glyphRows('%')?.slice(2, 9)).toEqual([
      '##...',
      '##..#',
      '...#.',
      '..#..',
      '.#...',
      '#..##',
      '...##',
    ]);
    expect(glyphRows('#')?.slice(2, 9)).toEqual([
      '.#.#.',
      '.#.#.',
      '#####',
      '.#.#.',
      '#####',
      '.#.#.',
      '.#.#.',
    ]);
  });

  it('covers every character in the atlas order', () => {
    expect(FONT_CHAR_ORDER.length).toBeGreaterThan(60);
    for (const ch of FONT_CHAR_ORDER) {
      expect(glyphRows(ch), ch).toBeDefined();
    }
  });

  it('keeps regular and bold bitmap base size equal to the default draw size', () => {
    // RetroFont.Parse stores the atlas cell width: 6 regular, 7 bold.
    expect(bitmapFontDataSize(FONT_CELL_W)).toBe(FONT_BASE_SIZE);
    expect(bitmapFontDataSize(FONT_CELL_W + 1)).toBe(FONT_BASE_SIZE);
    expect(FONT_BASE_SIZE).toBe(FONT_CELL_W);
    expect(FONT_BASE_SIZE).toBe(6);
  });

  it('makes a bold glyph 1 px wider and keeps every regular pixel', () => {
    for (const ch of FONT_CHAR_ORDER) {
      const regular = glyphRows(ch);
      if (!regular) continue;
      const bold = boldenGlyphRows(regular);
      expect(bold[0]?.length, ch).toBe(GLYPH_W + 1);
      for (let y = 0; y < regular.length; y += 1) {
        const src = regular[y] ?? '';
        const dst = bold[y] ?? '';
        for (let x = 0; x < src.length; x += 1) {
          if (src[x] !== '#') continue;
          expect(dst[x], `${ch} @${x},${y}`).toBe('#');
        }
      }
      if (ch === ' ' || glyphDrawnWidth(ch) === 0) continue;
      expect(glyphDrawnWidth(ch, true), ch).toBe(glyphDrawnWidth(ch) + 1);
    }
  });
});
