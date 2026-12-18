import { describe, expect, it } from 'vitest';
import {
  LED_BOARD_Y0,
  LED_GLYPH_H,
  ledFontCovers,
  ledGlyph,
  ledGlyphEquals,
  ledGlyphWidth,
  ledTextWidth,
  renderLedText,
} from './ledFont';
import { menuLedText, menuRecordLine, summarizeDeviceRecords } from '../logic/ledBoardText';
import { ROSTER } from '../data/roster';
import { TEAM } from '../data/team';
import { COURT } from './court';

describe('ledFont', () => {
  it('covers every character used in menu LED copy', () => {
    const empty = menuLedText({ highScore: 0, holderId: null, bestLevel: 0, gamesPlayed: 0 });
    expect(ledFontCovers(empty)).toBe(true);
    expect(empty).toBe(TEAM.nazwa.toLocaleUpperCase('pl-PL'));

    const full = menuLedText(
      { highScore: 87, holderId: 'leon-k7', bestLevel: 9, gamesPlayed: 42 },
      ROSTER,
    );
    expect(ledFontCovers(full)).toBe(true);
    expect(full).toContain('REKORD:');
    expect(full).toContain('NAJWYŻSZY POZIOM: 9');
    expect(full).toContain('ROZEGRANE MECZE: 42');
  });

  it('has Polish capitals used by the team name', () => {
    for (const ch of 'ÓŁĄĆĘŃŚŹŻ') {
      expect(ledGlyph(ch), ch).not.toBeNull();
    }
  });

  it('makes each Polish letter distinct from its Latin base', () => {
    const pairs: Array<[string, string]> = [
      ['Ó', 'O'],
      ['Ś', 'S'],
      ['Ć', 'C'],
      ['Ń', 'N'],
      ['Ź', 'Z'],
      ['Ż', 'Z'],
      ['Ą', 'A'],
      ['Ę', 'E'],
      ['Ł', 'L'],
    ];
    for (const [pl, base] of pairs) {
      expect(ledGlyphEquals(ledGlyph(pl), ledGlyph(base)), `${pl} ≠ ${base}`).toBe(false);
    }
  });

  it('uses 8-row glyphs from board row 1 so TORNADO RZESZÓW fits', () => {
    expect(LED_GLYPH_H).toBe(8);
    expect(LED_BOARD_Y0).toBe(1);
    const boardH = COURT.boardsBottom - COURT.boardsTop + 1;
    expect(LED_BOARD_Y0 + LED_GLYPH_H).toBeLessThanOrEqual(boardH);

    const grid = renderLedText('TORNADO RZESZÓW');
    expect(grid.length).toBe(LED_GLYPH_H);
    expect(ledFontCovers('TORNADO RZESZÓW')).toBe(true);
    expect(grid.some((row) => row.some(Boolean))).toBe(true);
  });

  it('keeps M/W 5 px and N/Ń 4 px so N≠M and W≠H in TORNADO RZESZÓW', () => {
    expect(ledGlyphWidth('M')).toBe(5);
    expect(ledGlyphWidth('W')).toBe(5);
    expect(ledGlyphWidth('N')).toBe(4);
    expect(ledGlyphWidth('Ń')).toBe(4);
    expect(ledGlyphWidth('T')).toBe(3);
    expect(ledGlyphWidth('H')).toBe(3);

    expect(ledGlyphEquals(ledGlyph('N'), ledGlyph('M'))).toBe(false);
    expect(ledGlyphEquals(ledGlyph('W'), ledGlyph('H'))).toBe(false);

    const m = ledGlyph('M')!;
    expect(m[2]).toBe('#...#');
    expect(m[3]).toBe('##.##');
    expect(m[4]).toBe('#.#.#');
    expect(m[5]).toBe('#...#');
    expect(m[6]).toBe('#...#');

    const w = ledGlyph('W')!;
    expect(w[2]).toBe('#...#');
    expect(w[3]).toBe('#...#');
    expect(w[4]).toBe('#.#.#');
    expect(w[5]).toBe('#.#.#');
    expect(w[6]).toBe('.#.#.');

    const n = ledGlyph('N')!;
    expect(n[2]).toBe('#..#');
    expect(n[3]).toBe('##.#');
    expect(n[4]).toBe('#.##');
    expect(n[5]).toBe('#..#');
    expect(n[6]).toBe('#..#');
  });

  it('draws # at 5 px so it is distinct from H', () => {
    expect(ledGlyphWidth('#')).toBe(5);
    expect(ledGlyphWidth('H')).toBe(3);
    expect(ledGlyphEquals(ledGlyph('#'), ledGlyph('H'))).toBe(false);
    const hash = ledGlyph('#')!;
    expect(hash[2]).toBe('.#.#.');
    expect(hash[3]).toBe('#####');
    expect(hash[4]).toBe('.#.#.');
    expect(hash[5]).toBe('#####');
    expect(hash[6]).toBe('.#.#.');
    expect(ledFontCovers('BRONI #28 JAKUB B.')).toBe(true);
    expect(ledTextWidth('BRONI #28')).toBeGreaterThan(ledTextWidth('BRONI H28'));
  });

  it('leaves an empty row between Ó accent and letter body', () => {
    const o = ledGlyph('Ó')!;
    expect(o[0]).toMatch(/#/); // accent ink
    expect(o[1]).toBe('...'); // empty spacer
    expect(o[2]).toMatch(/#/); // body starts
  });

  it('renders a non-empty grid for TORNADO with variable widths', () => {
    const grid = renderLedText('TORNADO');
    expect(grid.length).toBe(8);
    expect(ledTextWidth('TORNADO')).toBe(grid[0]!.length);
    // T(3)+1+O(3)+1+R(3)+1+N(4)+1+A(3)+1+D(3)+1+O(3) = 28
    expect(ledTextWidth('TORNADO')).toBe(28);
    expect(grid.some((row) => row.some(Boolean))).toBe(true);
  });
});

describe('ledBoardText helpers', () => {
  it('builds the first-match record line with no games', () => {
    expect(
      menuRecordLine({ highScore: 0, holderId: null, bestLevel: 0, gamesPlayed: 0 }),
    ).toBe('ZAGRAJ PIERWSZY MECZ');
  });

  it('summarizes device records from a mode map', () => {
    const summary = summarizeDeviceRecords(
      {
        classic: {
          'leon-k7': { highScore: 87, bestLevel: 9, gamesPlayed: 20, vs: {} },
          'petro-k87': { highScore: 40, bestLevel: 6, gamesPlayed: 22, vs: {} },
        },
      },
      'classic',
    );
    expect(summary.highScore).toBe(87);
    expect(summary.holderId).toBe('leon-k7');
    expect(summary.bestLevel).toBe(9);
    expect(summary.gamesPlayed).toBe(42);
  });
});
