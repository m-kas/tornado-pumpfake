/**
 * Menu title letters (Etap 8f). Pure pixel grids — no Phaser.
 * Bold 5×11 glyphs, face bands by glyph row, scale 2, 2 px red extrusion, 1 px outline.
 */

import { TEAM } from '../data/team';
import { GLYPH_H, boldenGlyphRows, glyphInkBounds, glyphRows } from './fontGlyphs';

export const TITLE_SCALE = 2;
export const TITLE_EXTRUDE_PX = 2;
export const TITLE_OUTLINE_PX = 1;
export const TITLE_LETTER_GAP = 1;
export const TITLE_LINE_GAP = 6;
export const TITLE_MARGIN_X = 4;

export type TitleFaceMode = 'rest' | 'gold' | 'white';

/** Palette tokens used in title grids. */
export type TitleInk = '.' | 'o' | 'e' | '1' | '2' | '3' | 'g' | 'w';

export const TITLE_INK: Record<Exclude<TitleInk, '.'>, string> = {
  o: TEAM.paleta.czarny.obrys,
  e: TEAM.paleta.czerwony.cien,
  '1': TEAM.paleta.bialy.swiatlo,
  '2': TEAM.paleta.bialy.baza,
  '3': TEAM.paleta.bialy.cien,
  g: TEAM.gra.strefaZolta,
  w: TEAM.paleta.bialy.swiatlo,
};

/** Face band for a glyph row before scale. Rows 9–10 stay on the bottom shade. */
export function titleFaceInk(row: number, mode: TitleFaceMode): Exclude<TitleInk, '.' | 'o' | 'e'> {
  if (mode === 'gold') return 'g';
  if (mode === 'white') return 'w';
  if (row <= 4) return '1';
  if (row <= 6) return '2';
  return '3';
}

function emptyGrid(w: number, h: number): TitleInk[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => '.' as TitleInk));
}

function boldTrimmed(ch: string): string[] {
  const raw = glyphRows(ch);
  if (!raw) return [];
  const bold = boldenGlyphRows(raw);
  while (bold.length < GLYPH_H) bold.push('.'.repeat(bold[0]?.length ?? 6));
  const bounds = glyphInkBounds(ch, true);
  if (!bounds) return bold.map(() => '');
  return bold.map((row) => row.slice(bounds.minX, bounds.maxX + 1));
}

/**
 * Letter image at display scale 1: outline + face + extrusion.
 * Origin is the top-left of the outline.
 */
export function titleLetterGrid(ch: string, mode: TitleFaceMode = 'rest'): TitleInk[][] {
  const trimmed = boldTrimmed(ch);
  const srcW = trimmed[0]?.length ?? 0;
  const srcH = GLYPH_H;
  const faceW = srcW * TITLE_SCALE;
  const faceH = srcH * TITLE_SCALE;
  const w = faceW + TITLE_OUTLINE_PX * 2;
  const h = faceH + TITLE_EXTRUDE_PX + TITLE_OUTLINE_PX * 2;
  const grid = emptyGrid(w, h);

  const face: boolean[][] = Array.from({ length: faceH }, () => Array.from({ length: faceW }, () => false));
  for (let y = 0; y < srcH; y += 1) {
    const row = trimmed[y] ?? '';
    const ink = titleFaceInk(y, mode);
    for (let x = 0; x < srcW; x += 1) {
      if (row[x] !== '#') continue;
      for (let dy = 0; dy < TITLE_SCALE; dy += 1) {
        for (let dx = 0; dx < TITLE_SCALE; dx += 1) {
          face[y * TITLE_SCALE + dy]![x * TITLE_SCALE + dx] = true;
          grid[TITLE_OUTLINE_PX + y * TITLE_SCALE + dy]![TITLE_OUTLINE_PX + x * TITLE_SCALE + dx] = ink;
        }
      }
    }
  }

  const solid: boolean[][] = Array.from({ length: h }, () => Array.from({ length: w }, () => false));
  for (let y = 0; y < faceH; y += 1) {
    for (let x = 0; x < faceW; x += 1) {
      if (!face[y]![x]) continue;
      solid[TITLE_OUTLINE_PX + y]![TITLE_OUTLINE_PX + x] = true;
      for (let e = 1; e <= TITLE_EXTRUDE_PX; e += 1) {
        const ey = TITLE_OUTLINE_PX + y + e;
        const ex = TITLE_OUTLINE_PX + x;
        if (!face[y + e]?.[x]) {
          grid[ey]![ex] = 'e';
        }
        solid[ey]![ex] = true;
      }
    }
  }

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (solid[y]![x]) continue;
      let near = false;
      for (let oy = -1; oy <= 1 && !near; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          if (ox === 0 && oy === 0) continue;
          if (solid[y + oy]?.[x + ox]) {
            near = true;
            break;
          }
        }
      }
      if (near) grid[y]![x] = 'o';
    }
  }

  return grid;
}

export function titleLetterSize(ch: string): { w: number; h: number } {
  const grid = titleLetterGrid(ch);
  return { w: grid[0]?.length ?? 0, h: grid.length };
}

export function titleLineWidth(text: string): number {
  let width = 0;
  for (let i = 0; i < text.length; i += 1) {
    width += titleLetterSize(text[i]!).w;
    if (i < text.length - 1) width += TITLE_LETTER_GAP;
  }
  return width;
}

/** 5×5 cross, brighter center. Two frames for the post-shine blink. */
export const TITLE_STAR_FRAMES: TitleInk[][][] = [
  [
    ['.', '.', 'g', '.', '.'],
    ['.', '.', 'g', '.', '.'],
    ['g', 'g', 'w', 'g', 'g'],
    ['.', '.', 'g', '.', '.'],
    ['.', '.', 'g', '.', '.'],
  ],
  [
    ['.', 'g', '.', 'g', '.'],
    ['g', '.', 'w', '.', 'g'],
    ['.', 'w', 'w', 'w', '.'],
    ['g', '.', 'w', '.', 'g'],
    ['.', 'g', '.', 'g', '.'],
  ],
];

export function titleLetterTextureKey(ch: string, mode: TitleFaceMode): string {
  return `px-title-${ch.charCodeAt(0)}-${mode}`;
}

export function titleStarTextureKey(frame: 0 | 1): string {
  return `px-title-star-${frame}`;
}

export const TITLE_CHARS = ['T', 'O', 'R', 'N', 'A', 'D', 'P', 'U', 'M', 'F', 'K', 'E'] as const;
