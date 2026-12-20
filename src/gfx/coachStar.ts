/**
 * Gold five-point star for TRENER POKONANY. 7×7, dark outline, no scaling.
 * Colors come from TEAM via the install palette.
 */

import { TEAM } from '../data/team';

export const COACH_STAR_PX = 7;

export const COACH_STAR_KEY = 'px-coach-star';

/** o outline, g gold, w highlight. */
export const COACH_STAR_GRID: readonly string[] = [
  '...o...',
  '..ogo..',
  'oogogoo',
  'ogwwwgo',
  '.ogogo.',
  'ogo.ogo',
  'oo...oo',
];

export const COACH_STAR_PALETTE: Record<string, string | null> = {
  '.': null,
  o: TEAM.paleta.czarny.obrys,
  g: TEAM.gra.strefaZolta,
  w: TEAM.paleta.bialy.swiatlo,
};

export function coachStarTextureKey(): string {
  return COACH_STAR_KEY;
}
