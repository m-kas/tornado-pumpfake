import { describe, expect, it } from 'vitest';
import { TEAM } from '../data/team';
import {
  TITLE_INK,
  TITLE_STAR_FRAMES,
  titleFaceInk,
  titleLetterGrid,
  titleLetterSize,
  titleLineWidth,
} from './titleLetters';

describe('titleLetters', () => {
  it('paints rest face bands from glyph rows before scale', () => {
    expect(titleFaceInk(0, 'rest')).toBe('1');
    expect(titleFaceInk(4, 'rest')).toBe('1');
    expect(titleFaceInk(5, 'rest')).toBe('2');
    expect(titleFaceInk(6, 'rest')).toBe('2');
    expect(titleFaceInk(7, 'rest')).toBe('3');
    expect(titleFaceInk(8, 'rest')).toBe('3');
    expect(TITLE_INK['1']).toBe(TEAM.paleta.bialy.swiatlo);
    expect(TITLE_INK['2']).toBe(TEAM.paleta.bialy.baza);
    expect(TITLE_INK['3']).toBe(TEAM.paleta.bialy.cien);
    expect(TITLE_INK.e).toBe(TEAM.paleta.czerwony.cien);
    expect(TITLE_INK.o).toBe(TEAM.paleta.czarny.obrys);
    expect(TITLE_INK.g).toBe(TEAM.gra.strefaZolta);
  });

  it('uses a gold face and a white neighbor face', () => {
    expect(titleFaceInk(3, 'gold')).toBe('g');
    expect(titleFaceInk(7, 'white')).toBe('w');
    const gold = titleLetterGrid('T', 'gold');
    const white = titleLetterGrid('T', 'white');
    expect(gold.flat().includes('g')).toBe(true);
    expect(gold.flat().includes('1')).toBe(false);
    expect(white.flat().includes('w')).toBe(true);
  });

  it('adds a 1 px outline and a 2 px extrusion around the scaled face', () => {
    const grid = titleLetterGrid('A');
    const size = titleLetterSize('A');
    expect(grid.length).toBe(size.h);
    expect(grid[0]?.length).toBe(size.w);
    expect(grid.flat().includes('o')).toBe(true);
    expect(grid.flat().includes('e')).toBe(true);
    expect(size.h).toBe(11 * 2 + 2 + 2);
  });

  it('keeps PUMPFAKE inside the 172 px title budget', () => {
    expect(titleLineWidth('TORNADO')).toBeLessThanOrEqual(172);
    expect(titleLineWidth('PUMPFAKE')).toBeLessThanOrEqual(172);
  });

  it('draws a 5×5 star with a brighter center', () => {
    expect(TITLE_STAR_FRAMES).toHaveLength(2);
    for (const frame of TITLE_STAR_FRAMES) {
      expect(frame).toHaveLength(5);
      expect(frame[0]).toHaveLength(5);
      expect(frame[2]?.[2]).toBe('w');
    }
  });
});
