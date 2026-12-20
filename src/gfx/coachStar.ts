/**
 * Gold five-point star for TRENER POKONANY. 7×7, no outline, no scaling.
 * Colors come from TEAM via the install palette.
 */

import { TEAM } from '../data/team';

export const COACH_STAR_PX = 7;

export const COACH_STAR_KEY = 'px-coach-star';

/** g gold, w highlight. Dots are transparent. */
export const COACH_STAR_GRID: readonly string[] = [
  '...g...',
  '..ggg..',
  'gggwggg',
  '.ggggg.',
  '..ggg..',
  '.gg.gg.',
  '.g...g.',
];

export const COACH_STAR_PALETTE: Record<string, string | null> = {
  '.': null,
  g: TEAM.gra.strefaZolta,
  w: TEAM.paleta.bialy.swiatlo,
};

export function coachStarTextureKey(): string {
  return COACH_STAR_KEY;
}
