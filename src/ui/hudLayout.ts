/**
 * Pure HUD geometry (no Phaser) — hearts, POZ clearance, overlap checks.
 */

import { CONFIG, GAME_WIDTH } from '../config';
import { pauseHitBox } from './pauseHit';

/** Atlas cell width for the 5×9 pixel font (glyph + 1 px padding). */
export const HUD_CHAR_W = 6;

/** Heart sprite is 5 px wide; 7 px step leaves 2 px between hearts. */
export const HUD_HEART = { x0: 46, y: 2, step: 7, w: 5, h: 5 } as const;

/** Minimum gap between the last heart and POZ text. */
export const HUD_HEART_POZ_GAP = 4;

export type HudBox = { name: string; x: number; y: number; w: number; h: number };

export function lastHeartRight(lives = CONFIG.lives): number {
  const count = Math.max(1, lives);
  return HUD_HEART.x0 + (count - 1) * HUD_HEART.step + HUD_HEART.w;
}

/** POZ x so the label clears the last heart by ≥ HUD_HEART_POZ_GAP. */
export function pozX(lives = CONFIG.lives): number {
  return lastHeartRight(lives) + HUD_HEART_POZ_GAP;
}

function textBox(name: string, x: number, y: number, chars: number): HudBox {
  return { name, x, y, w: chars * HUD_CHAR_W, h: 9 };
}

/** Approximate HUD element boxes for a typical mid-game frame. */
export function hudElementBoxes(lives = CONFIG.lives): HudBox[] {
  const boxes: HudBox[] = [
    textBox('score', 2, 1, 7), // "PKT 999"
  ];
  for (let i = 0; i < lives; i += 1) {
    boxes.push({
      name: `heart${i}`,
      x: HUD_HEART.x0 + i * HUD_HEART.step,
      y: HUD_HEART.y,
      w: HUD_HEART.w,
      h: HUD_HEART.h,
    });
  }
  const poz = pozX(lives);
  boxes.push(textBox('poz', poz, 1, 6)); // "POZ 99"
  // Ink only (7×7). The 24×20 touch target may cover empty HUD band / row 2.
  const pause = pauseHitBox(lives);
  const pauseInk = 7;
  boxes.push({
    name: 'pause',
    x: pause.x + Math.floor((pause.w - pauseInk) / 2),
    y: pause.y + Math.floor((10 - pauseInk) / 2),
    w: pauseInk,
    h: pauseInk,
  });
  boxes.push({
    name: 'clock',
    x: GAME_WIDTH - 2 - 4 * HUD_CHAR_W,
    y: 1,
    w: 4 * HUD_CHAR_W,
    h: 9,
  }); // "9.9"
  boxes.push(textBox('streak', 2, 10, 8)); // "SERIA 99"
  boxes.push({
    name: 'matchup',
    x: GAME_WIDTH - 2 - 7 * HUD_CHAR_W,
    y: 10,
    w: 7 * HUD_CHAR_W,
    h: 9,
  }); // "#28·#7"
  // Money badge (centred) — row 2 only; must clear streak / matchup / POZ ink.
  boxes.push({
    name: 'money',
    x: 90 - 59 / 2,
    y: 11,
    w: 59,
    h: 9,
  });
  return boxes;
}

export function boxesOverlap(a: HudBox, b: HudBox, gap = 0): boolean {
  return !(
    a.x + a.w + gap <= b.x ||
    b.x + b.w + gap <= a.x ||
    a.y + a.h + gap <= b.y ||
    b.y + b.h + gap <= a.y
  );
}

/** Pairs that may share a corner but must not overlap ink. */
export function overlappingHudPairs(lives = CONFIG.lives): [string, string][] {
  const boxes = hudElementBoxes(lives);
  const hits: [string, string][] = [];
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      // Adjacent hearts share the 2 px gutter by design — allow zero-gap edge contact.
      const bothHearts = a.name.startsWith('heart') && b.name.startsWith('heart');
      if (boxesOverlap(a, b, bothHearts ? 0 : 0)) {
        // Require strict interior overlap (not just touching edges).
        const touchOnly =
          a.x + a.w === b.x ||
          b.x + b.w === a.x ||
          a.y + a.h === b.y ||
          b.y + b.h === a.y;
        if (!touchOnly) hits.push([a.name, b.name]);
      }
    }
  }
  return hits;
}
