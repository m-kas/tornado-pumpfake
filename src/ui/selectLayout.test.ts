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
  CARD_W,
  cardMetaLine,
  cardMetaWidth,
  cardNameBottom,
  cardNameLines,
  cardTextFits,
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

describe('proportional pixel font', () => {
  it('keeps every ink pixel inside the glyph drawn width', () => {
    for (const ch of FONT_CHAR_ORDER) {
      const width = glyphDrawnWidth(ch);
      const rows = glyphRows(ch);
      expect(rows, ch).toBeDefined();
      for (const row of rows ?? []) {
        expect(row.length, ch).toBe(GLYPH_W);
        for (let x = 0; x < row.length; x += 1) {
          if (row[x] === '#') expect(x, `${ch}@${x}`).toBeLessThan(width || GLYPH_W);
        }
      }
      if (ch === ' ') {
        expect(glyphAdvance(ch)).toBe(SPACE_ADVANCE);
        expect(glyphInkBounds(ch)).toBeNull();
      } else if (width > 0) {
        expect(glyphAdvance(ch)).toBe(width + 1);
      }
    }
  });

  it('keeps lookalike capitals and digits as different drawings', () => {
    for (const [a, b] of DISTINCT_PAIRS) {
      expect(glyphRows(a), `${a}/${b}`).not.toEqual(glyphRows(b));
    }
  });
});

describe('select cards', () => {
  it('fits every roster name in at most two lines above the meta row', () => {
    expect(CARD_META_BOTTOM).toBeLessThanOrEqual(CARD_H);
    expect(CARD_META_Y + FONT_LINE_HEIGHT).toBe(CARD_META_BOTTOM);
    for (const player of ROSTER) {
      const lines = cardNameLines(player.nazwa).split('\n');
      expect(lines.length, player.nazwa).toBeLessThanOrEqual(2);
      for (const line of lines) {
        expect(measureTextWidth(line), line).toBeLessThanOrEqual(CARD_NAME_MAX_W);
      }
      expect(cardNameBottom(player.nazwa), player.nazwa).toBeLessThanOrEqual(CARD_META_Y);
      expect(cardTextFits(player.nazwa), player.nazwa).toBe(true);
      expect(CARD_NAME_Y).toBeLessThan(CARD_META_Y);
    }
  });

  it('keeps rek/gry on one meta line inside the card width', () => {
    expect(cardMetaLine(56, 4)).toBe('rek 56 · gry 4');
    expect(cardMetaLine(56, 4).includes('\n')).toBe(false);
    expect(CARD_META_SIZE).toBe(4);
    expect(cardMetaWidth(56, 4)).toBeLessThanOrEqual(CARD_W - 2);
    expect(cardMetaWidth(0, 0)).toBeLessThanOrEqual(CARD_W - 2);
  });
});

