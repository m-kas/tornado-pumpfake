/**
 * Menu title geometry (Etap 8f) — integer positions, 4 px side margin.
 */

import { GAME_WIDTH } from '../config';
import {
  TITLE_LINE_GAP,
  TITLE_MARGIN_X,
  titleLetterSize,
  titleLineWidth,
} from '../gfx/titleLetters';

export const TITLE_LINES = ['TORNADO', 'PUMPFAKE'] as const;
export const TITLE_TOP = 108;
/** GRAJ button top (y 200, height 28). */
export const GRAJ_TOP = 186;
export const TITLE_MAX_W = GAME_WIDTH - TITLE_MARGIN_X * 2;

export type TitleLetterBox = {
  ch: string;
  line: number;
  indexInLine: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

export function titleLetterHeight(): number {
  return titleLetterSize('T').h;
}

export function titleLineTop(line: number): number {
  return TITLE_TOP + line * (titleLetterHeight() + TITLE_LINE_GAP);
}

export function titleLetterBoxes(): TitleLetterBox[] {
  const boxes: TitleLetterBox[] = [];
  for (let line = 0; line < TITLE_LINES.length; line += 1) {
    const text = TITLE_LINES[line]!;
    const totalW = titleLineWidth(text);
    let x = Math.round(GAME_WIDTH / 2 - totalW / 2);
    const y = titleLineTop(line);
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i]!;
      const size = titleLetterSize(ch);
      boxes.push({ ch, line, indexInLine: i, x, y, w: size.w, h: size.h });
      x += size.w + 1;
    }
  }
  return boxes;
}

export function titleBounds(): { x: number; y: number; w: number; h: number } {
  const boxes = titleLetterBoxes();
  let minX = GAME_WIDTH;
  let minY = 320;
  let maxX = 0;
  let maxY = 0;
  for (const box of boxes) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.w);
    maxY = Math.max(maxY, box.y + box.h);
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** Star sits on the top-right corner of the last letter of line 2, just outside the face. */
export function titleStarPosition(): { x: number; y: number } {
  const boxes = titleLetterBoxes();
  const last = boxes[boxes.length - 1]!;
  return { x: Math.min(GAME_WIDTH - 5, last.x + last.w - 2), y: Math.max(0, last.y - 4) };
}
