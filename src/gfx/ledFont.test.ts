import { describe, expect, it } from 'vitest';
import { ledFontCovers, ledGlyph, ledTextWidth, renderLedText } from './ledFont';
import { menuLedText, menuRecordLine, summarizeDeviceRecords } from '../logic/ledBoardText';
import { ROSTER } from '../data/roster';
import { TEAM } from '../data/team';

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

  it('renders a non-empty grid for TORNADO', () => {
    const grid = renderLedText('TORNADO');
    expect(grid.length).toBe(5);
    expect(ledTextWidth('TORNADO')).toBe(grid[0]!.length);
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
