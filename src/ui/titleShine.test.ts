import { describe, expect, it } from 'vitest';
import { TEAM } from '../data/team';
import {
  TITLE_COLOR,
  TITLE_SHINE_COLOR,
  TITLE_SHINE_LETTER_MS,
  TITLE_SHINE_LINE2_DELAY_MS,
  TITLE_SHINE_PERIOD_MS,
  titleShineChannelDelta,
  titleShineEndMs,
  titleShineRole,
  titleShineStartMs,
} from './titleShine';

describe('titleShine', () => {
  it('uses TEAM gold for the current letter', () => {
    expect(TITLE_COLOR).toBe(TEAM.paleta.bialy.baza);
    expect(TITLE_SHINE_COLOR).toBe(TEAM.gra.strefaZolta);
    expect(titleShineChannelDelta().b).toBeGreaterThan(0);
  });

  it('waves L→R at 70 ms per letter with line 2 delayed +60 ms, every 3.5 s', () => {
    expect(TITLE_SHINE_LETTER_MS).toBe(70);
    expect(TITLE_SHINE_LINE2_DELAY_MS).toBe(60);
    expect(TITLE_SHINE_PERIOD_MS).toBe(3500);
    expect(titleShineStartMs(0, 0)).toBe(0);
    expect(titleShineStartMs(0, 1)).toBe(70);
    expect(titleShineStartMs(1, 0)).toBe(60);
    expect(titleShineStartMs(1, 2)).toBe(60 + 140);
    expect(titleShineEndMs(7, 8)).toBe(60 + 8 * 70);
  });

  it('marks the current letter gold and neighbors white', () => {
    expect(titleShineRole(0, 0, 7, 0)).toBe('gold');
    expect(titleShineRole(0, 1, 7, 0)).toBe('white');
    expect(titleShineRole(0, 2, 7, 0)).toBe('rest');
    expect(titleShineRole(0, 1, 7, 70)).toBe('gold');
    expect(titleShineRole(0, 0, 7, 70)).toBe('white');
    expect(titleShineRole(0, 2, 7, 70)).toBe('white');
  });
});
