import { describe, expect, it } from 'vitest';
import { ROSTER } from '../data/roster';
import {
  FONT_CHAR_ORDER,
  FONT_LINE_HEIGHT,
  GLYPH_W,
  glyphAdvance,
  glyphDrawnWidth,
  glyphInkBounds,
  glyphRows,
  glyphXOffset,
  measureTextWidth,
  SPACE_ADVANCE,
} from '../gfx/fontGlyphs';
import {
  CARD_H,
  CARD_META_BOTTOM,
  CARD_META_SIZE,
  CARD_META_Y,
  CARD_NAME_MAX_W,
  CARD_NAME_Y,
  CARD_NATIVE_SIZE,
  CARD_NUMBER_H,
  CARD_NUMBER_SIZE,
  CARD_NUMBER_Y,
  CARD_W,
  cardMetaLine,
  cardMetaWidth,
  cardNameBottom,
  cardNameLines,
  cardNameRect,
  cardNumberRect,
  cardTextFits,
  rectsOverlap,
} from './selectLayout';

const DISTINCT_PAIRS: Array<[string, string]> = [
  ['O', 'C'],
  ['U', 'L'],
  ['B', 'E'],
  ['D', 'C'],
  ['P', 'F'],
  ['6', 'E'],
  ['H', 'I'],
];

const ACUTE_LETTERS = ['ó', 'ć', 'ń', 'ś', 'ź', 'Ó', 'Ć', 'Ń', 'Ś', 'Ź'];
const LEFT_FLUSH = ['.', ',', ':', 'I', '1'];

describe('proportional pixel font', () => {
  it('keeps every ink pixel inside the glyph drawn width after xOffset', () => {
    for (const ch of FONT_CHAR_ORDER) {
      const width = glyphDrawnWidth(ch);
      const bounds = glyphInkBounds(ch);
      const rows = glyphRows(ch);
      expect(rows, ch).toBeDefined();
      for (const row of rows ?? []) {
        expect(row.length, ch).toBe(GLYPH_W);
        for (let x = 0; x < row.length; x += 1) {
          if (row[x] !== '#') continue;
          expect(bounds, ch).not.toBeNull();
          expect(x, `${ch}@${x}`).toBeGreaterThanOrEqual(bounds!.minX);
          expect(x, `${ch}@${x}`).toBeLessThanOrEqual(bounds!.maxX);
          expect(x + glyphXOffset(ch), `${ch} drawn col`).toBeLessThan(width || GLYPH_W);
        }
      }
      if (ch === ' ') {
        expect(glyphAdvance(ch)).toBe(SPACE_ADVANCE);
        expect(glyphInkBounds(ch)).toBeNull();
        expect(glyphXOffset(ch)).toBe(0);
      } else if (width > 0) {
        expect(glyphXOffset(ch)).toBe(bounds!.minX === 0 ? 0 : -bounds!.minX);
        expect(glyphAdvance(ch)).toBe(width + 1);
      }
    }
  });

  it('keeps lookalike capitals and digits as different drawings', () => {
    for (const [a, b] of DISTINCT_PAIRS) {
      expect(glyphRows(a), `${a}/${b}`).not.toEqual(glyphRows(b));
    }
  });

  it('draws acute marks rising to the right', () => {
    for (const ch of ACUTE_LETTERS) {
      const rows = glyphRows(ch);
      expect(rows, ch).toBeDefined();
      const plainTop = ch === ch.toUpperCase() ? 2 : 4;
      const markTop = plainTop === 4 ? 2 : 0;
      const topRow = rows![markTop] ?? '';
      const botRow = rows![markTop + 1] ?? '';
      const topX = topRow.indexOf('#');
      const botX = botRow.indexOf('#');
      expect(topX, `${ch} top`).toBeGreaterThanOrEqual(0);
      expect(botX, `${ch} bot`).toBeGreaterThanOrEqual(0);
      expect(topX, `${ch} acute`).toBeGreaterThan(botX);
    }
  });

  it('left-aligns punctuation, I and 1 with no empty leading columns', () => {
    for (const ch of LEFT_FLUSH) {
      const bounds = glyphInkBounds(ch);
      expect(bounds, ch).not.toBeNull();
      expect(bounds!.minX, ch).toBe(0);
      expect(glyphXOffset(ch), ch).toBe(0);
    }
  });

  it('keeps “JAKUB K. 52” compact with proportional advances', () => {
    expect(measureTextWidth('JAKUB K. 52')).toBeLessThanOrEqual(CARD_NAME_MAX_W + 8);
    expect(measureTextWidth('JAKUB K. 52')).toBeLessThan(measureTextWidth('JAKUB KX 52'));
  });
});

describe('select cards', () => {
  it('fits every roster name on one line (card 55 / name ≤51)', () => {
    expect(CARD_W).toBe(55);
    expect(CARD_NAME_MAX_W).toBe(51);
    expect(CARD_META_BOTTOM).toBeLessThanOrEqual(CARD_H);
    expect(CARD_META_Y + FONT_LINE_HEIGHT).toBe(CARD_META_BOTTOM);
    for (const player of ROSTER) {
      const lines = cardNameLines(player.nazwa).split('\n');
      expect(lines.length, player.nazwa).toBe(1);
      expect(measureTextWidth(player.nazwa), player.nazwa).toBeLessThanOrEqual(CARD_NAME_MAX_W);
      expect(cardNameBottom(player.nazwa), player.nazwa).toBeLessThanOrEqual(CARD_META_Y);
      expect(cardTextFits(player.nazwa), player.nazwa).toBe(true);
      expect(CARD_NAME_Y).toBeLessThan(CARD_META_Y);
    }
    expect(measureTextWidth('NIKODEM Ł.')).toBeLessThanOrEqual(CARD_NAME_MAX_W);
  });

  it('keeps the name band clear of the jersey number band', () => {
    expect(CARD_NATIVE_SIZE).toBe(6);
    expect(CARD_NUMBER_SIZE).toBe(CARD_NATIVE_SIZE * 2);
    expect(CARD_NAME_Y).toBe(CARD_NUMBER_Y + CARD_NUMBER_H);
    const number = cardNumberRect();
    for (const player of ROSTER) {
      expect(rectsOverlap(number, cardNameRect(player.nazwa)), player.nazwa).toBe(false);
    }
  });

  it('draws meta at native ×1 and falls back to rek-only when full line is too wide', () => {
    expect(CARD_META_SIZE).toBe(CARD_NATIVE_SIZE);
    expect(CARD_META_SIZE % CARD_NATIVE_SIZE).toBe(0);
    expect(CARD_NUMBER_SIZE % CARD_NATIVE_SIZE).toBe(0);
    expect([CARD_NATIVE_SIZE, CARD_NATIVE_SIZE * 2]).toContain(CARD_META_SIZE);
    expect([CARD_NATIVE_SIZE, CARD_NATIVE_SIZE * 2]).toContain(CARD_NUMBER_SIZE);
    const line = cardMetaLine(52, 4);
    expect(line === 'rek 52 · gry 4' || line === 'rek 52').toBe(true);
    if (measureTextWidth('rek 52 · gry 4') > CARD_NAME_MAX_W) {
      expect(line).toBe('rek 52');
    }
    expect(cardMetaWidth(52, 4)).toBeLessThanOrEqual(CARD_NAME_MAX_W);
    expect(cardMetaWidth(0, 0)).toBeLessThanOrEqual(CARD_NAME_MAX_W);
    expect(CARD_W).toBeGreaterThan(40);
  });
});
