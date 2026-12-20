/**
 * Pure HUD geometry (no Phaser) — Etap 8e scoreboard strip.
 */

import { CONFIG, GAME_WIDTH } from '../config';
import { measureTextWidth } from '../gfx/fontGlyphs';
import { MONEY_BADGE_LAYOUT } from '../logic/labelLayout';
import { streakMultiplier } from '../logic/shot';
import { HUD_PAUSE_ICON_X, pauseHitBox } from './pauseHit';

/** Gap between a muted label and its bold value. */
export const HUD_LABEL_GAP = 2;
/** BitmapText y so capital ink lands on rows 3–9 / 12–18. */
export const HUD_ROW1_TEXT_Y = 1;
export const HUD_ROW2_TEXT_Y = 10;
/** Inclusive glyph ink bands. */
export const HUD_ROW1_INK = { y: 3, h: 7 } as const;
export const HUD_ROW2_INK = { y: 12, h: 7 } as const;
export const HUD_RIGHT = GAME_WIDTH - 2;
export const HUD_LEFT = 2;
export const HUD_BAND_H = 20;
export const HUD_LINE_Y = 20;

/** Heart body 7×6, step 9 → 4 hearts occupy 34 px, centred on x 90, y 1–6. */
export const HUD_HEART = { y: 1, step: 9, w: 7, h: 6, count: CONFIG.lives } as const;
export const HUD_HEARTS_W = HUD_HEART.w + (HUD_HEART.count - 1) * HUD_HEART.step;
export const HUD_HEART_X0 = 90 - Math.floor(HUD_HEARTS_W / 2);

/** Dark capsule: 3 px side margin, y 0–8, cut corners. */
export const HUD_CAPSULE = {
  x: HUD_HEART_X0 - 3,
  y: 0,
  w: HUD_HEARTS_W + 6,
  h: 9,
} as const;

export { HUD_PAUSE_ICON_X };

export type HudBox = { name: string; x: number; y: number; w: number; h: number };

export function heartX(index: number): number {
  return HUD_HEART_X0 + index * HUD_HEART.step;
}

export function heartsCenterX(): number {
  return HUD_HEART_X0 + HUD_HEARTS_W / 2;
}

function inkBox(name: string, x: number, y: number, w: number): HudBox {
  return { name, x, y, w, h: 7 };
}

export type HudLayoutInput = {
  score?: number;
  streak?: number;
  level?: number;
  clock?: string;
  moneyBall?: boolean;
  lives?: number;
};

/** Longest HUD strings from the 8e layout test. */
export const HUD_LONGEST = {
  score: 9999,
  streak: 99,
  level: 99,
  clock: '8.0',
} as const;

export function hudScoreBoxes(score: number): { label: HudBox; value: HudBox } {
  const labelW = measureTextWidth('PKT');
  const valueW = measureTextWidth(String(score), true);
  const label = inkBox('pktLabel', HUD_LEFT, HUD_ROW1_INK.y, labelW);
  const value = inkBox('pktValue', HUD_LEFT + labelW + HUD_LABEL_GAP, HUD_ROW1_INK.y, valueW);
  return { label, value };
}

export function hudStreakBoxes(streak: number): HudBox[] {
  if (streak <= 0) return [];
  const labelW = measureTextWidth('SERIA');
  const value = String(streak);
  const valueW = measureTextWidth(value, true);
  const boxes: HudBox[] = [
    inkBox('seriaLabel', HUD_LEFT, HUD_ROW2_INK.y, labelW),
    inkBox('seriaValue', HUD_LEFT + labelW + HUD_LABEL_GAP, HUD_ROW2_INK.y, valueW),
  ];
  const mult = streakMultiplier(streak);
  if (mult >= 2) {
    const mx = HUD_LEFT + labelW + HUD_LABEL_GAP + valueW + HUD_LABEL_GAP;
    boxes.push(inkBox('seriaMult', mx, HUD_ROW2_INK.y, measureTextWidth(`x${mult}`)));
  }
  return boxes;
}

export function hudPozBoxes(level: number): { label: HudBox; value: HudBox } {
  const value = String(level);
  const valueW = measureTextWidth(value, true);
  const labelW = measureTextWidth('POZ');
  const valueX = HUD_RIGHT - valueW;
  const labelX = valueX - HUD_LABEL_GAP - labelW;
  return {
    label: inkBox('pozLabel', labelX, HUD_ROW2_INK.y, labelW),
    value: inkBox('pozValue', valueX, HUD_ROW2_INK.y, valueW),
  };
}

export function hudClockBox(clock: string): HudBox {
  const w = measureTextWidth(clock, true);
  return inkBox('clock', HUD_RIGHT - w, HUD_ROW1_INK.y, w);
}

export function hudPauseInkBox(): HudBox {
  return { name: 'pause', x: HUD_PAUSE_ICON_X - 3, y: 3, w: 7, h: 7 };
}

export function hudHeartBoxes(lives: number = CONFIG.lives): HudBox[] {
  const boxes: HudBox[] = [];
  const shown = Math.max(1, Math.min(CONFIG.lives, lives));
  for (let i = 0; i < CONFIG.lives; i += 1) {
    boxes.push({
      name: i < shown ? `heart${i}` : `socket${i}`,
      x: heartX(i),
      y: HUD_HEART.y,
      w: HUD_HEART.w,
      h: HUD_HEART.h,
    });
  }
  return boxes;
}

export function hudCapsuleBox(): HudBox {
  return { name: 'capsule', ...HUD_CAPSULE };
}

export function hudMoneyBox(): HudBox {
  return {
    name: 'money',
    x: MONEY_BADGE_LAYOUT.cx - MONEY_BADGE_LAYOUT.w / 2,
    y: MONEY_BADGE_LAYOUT.top,
    w: MONEY_BADGE_LAYOUT.w,
    h: MONEY_BADGE_LAYOUT.h,
  };
}

/** Approximate HUD element boxes for overlap checks. */
export function hudElementBoxes(input: HudLayoutInput = {}): HudBox[] {
  const score = input.score ?? HUD_LONGEST.score;
  const streak = input.streak ?? HUD_LONGEST.streak;
  const level = input.level ?? HUD_LONGEST.level;
  const clock = input.clock ?? HUD_LONGEST.clock;
  const moneyBall = input.moneyBall ?? true;
  const lives = input.lives ?? CONFIG.lives;
  const { label: pktL, value: pktV } = hudScoreBoxes(score);
  const poz = hudPozBoxes(level);
  const boxes: HudBox[] = [
    pktL,
    pktV,
    hudCapsuleBox(),
    ...hudHeartBoxes(lives),
    hudPauseInkBox(),
    hudClockBox(clock),
    ...hudStreakBoxes(streak),
    poz.label,
    poz.value,
  ];
  if (moneyBall) boxes.push(hudMoneyBox());
  return boxes;
}

export function boxesGap(a: HudBox, b: HudBox): number {
  const gapX = a.x + a.w <= b.x ? b.x - (a.x + a.w) : b.x + b.w <= a.x ? a.x - (b.x + b.w) : 0;
  const gapY = a.y + a.h <= b.y ? b.y - (a.y + a.h) : b.y + b.h <= a.y ? a.y - (b.y + b.h) : 0;
  if (gapX === 0 && gapY === 0) return 0;
  if (gapX === 0) return gapY;
  if (gapY === 0) return gapX;
  return Math.hypot(gapX, gapY);
}

function relatedHudPair(a: string, b: string): boolean {
  const group = (n: string) => {
    if (n.startsWith('heart') || n.startsWith('socket') || n === 'capsule') return 'hearts';
    if (n.startsWith('pkt')) return 'pkt';
    if (n.startsWith('seria')) return 'seria';
    if (n.startsWith('poz')) return 'poz';
    return n;
  };
  return group(a) === group(b);
}

/** Pairs closer than `minGap` px (default 2), ignoring intra-group HUD clusters. */
export function hudPairsCloserThan(minGap = 2, input: HudLayoutInput = {}): [string, string, number][] {
  const boxes = hudElementBoxes(input);
  const hits: [string, string, number][] = [];
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      if (relatedHudPair(a.name, b.name)) continue;
      const gap = boxesGap(a, b);
      if (gap < minGap) hits.push([a.name, b.name, gap]);
    }
  }
  return hits;
}

export function pauseHitClearsClock(clock = HUD_LONGEST.clock): boolean {
  const hit = pauseHitBox();
  const clockBox = hudClockBox(clock);
  return hit.x + hit.w + 2 <= clockBox.x;
}
