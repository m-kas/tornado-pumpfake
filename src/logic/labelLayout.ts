/**
 * Pure court-label geometry for the shot meter, OPEN marker and result plates.
 * No Phaser — shared by GameScene placement and unit tests.
 */

import { COURT_HEIGHT, GAME_WIDTH } from '../config';
import { ATK, ballInHand } from '../gfx/actors';
import { GLYPH_W, measureTextWidth } from '../gfx/fontGlyphs';
import type { ReleaseQuality } from './shot';

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * Full 6×6 ball sheet including the 1 px outline (Etap 6e §3).
 * Counting the sheet (not the 4×4 body centre) lifts the meter by 1 px.
 */
export const BALL_SHEET = 6;

/**
 * Shot meter outer size including 1 px colour frame and 1 px black outline
 * (inner track stays 56×6). Matches ShotMeter.getBounds().
 */
export const METER_INNER_W = 56;
export const METER_INNER_H = 6;
export const METER_FRAME_PX = 1;
export const METER_OUTLINE_PX = 1;
export const METER_W = METER_INNER_W + 2 * (METER_FRAME_PX + METER_OUTLINE_PX);
export const METER_H = METER_INNER_H + 2 * (METER_FRAME_PX + METER_OUTLINE_PX);

/** Max ink width for result line 1 before extras move to line 2 (Etap 6e §4). */
export const RESULT_LINE1_MAX_PX = 168;

/** Minimum gap between court labels and players / ball / OPEN / meter / HUD. */
export const LABEL_CLEARANCE_PX = 2;

/**
 * Top edge of a court label must stay at or below this Y so it clears the
 * 20 px HUD band with ≥2 px gap.
 */
export const LABEL_MIN_TOP = 22;

/** Cell width of the 5×11 bitmap font at 1:1. */
const CELL = GLYPH_W + 1;

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Grow a rect outward by `pad` on every side. */
export function inflateRect(r: Rect, pad: number): Rect {
  return { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 };
}

/**
 * True if rects overlap or their edges sit closer than `gap` px
 * (axis-aligned clearance via inflation).
 */
export function rectsTooClose(a: Rect, b: Rect, gap = LABEL_CLEARANCE_PX): boolean {
  if (gap <= 0) return rectsOverlap(a, b);
  return rectsOverlap(a, inflateRect(b, gap));
}

/**
 * Meter centre: `player.y − height − 14`, raised further if needed so the
 * track stays clear of every ATK ball (Etap 6c §1 / 6e §3).
 */
export function meterCenterY(playerY: number, spriteHeight: number): number {
  const byFormula = playerY - spriteHeight - 14;
  const clear = highestBallTop(playerY) - 1 - METER_H / 2;
  return Math.min(byFormula, clear);
}

export function meterRect(playerX: number, playerY: number, spriteHeight: number): Rect {
  const cy = meterCenterY(playerY, spriteHeight);
  return { x: playerX - METER_W / 2, y: cy - METER_H / 2, w: METER_W, h: METER_H };
}

/** Approximate PixelPlate size for centred arcade copy at default font size. */
export function plateSize(text: string): { w: number; h: number } {
  const lines = text.split('\n');
  const maxChars = Math.max(1, ...lines.map((line) => line.length));
  const lineH = 12;
  const gap = lines.length > 1 ? 2 : 0;
  const labelH = lines.length * lineH + Math.max(0, lines.length - 1) * gap;
  const labelW = maxChars * CELL;
  return { w: Math.max(4, labelW + 4), h: Math.max(4, labelH + 2) };
}

export function ballRect(playerX: number, playerY: number, frame: number): Rect | null {
  const offset = ballInHand(frame);
  if (!offset) return null;
  return {
    x: playerX + offset.x - BALL_SHEET / 2,
    y: playerY + offset.y - BALL_SHEET / 2,
    w: BALL_SHEET,
    h: BALL_SHEET,
  };
}

/**
 * Score result plate: max 2 lines (Etap 6e §4).
 * 1) action (“ANKLE BREAKER! SWISH”, “SWISH · BUZZER!”)
 * 2) points (“+21”); if line 1 would exceed 168 px ink, extras join points
 *    (“+21 · BUZZER!”).
 */
export function formatScoreResult(opts: {
  kind: string;
  points: number;
  ankleBreaker?: boolean;
  buzzer?: boolean;
}): string {
  const action = opts.ankleBreaker ? `ANKLE BREAKER! ${opts.kind}` : opts.kind;
  const points = `+${opts.points}`;
  if (!opts.buzzer) return `${action}\n${points}`;
  const withBuzz = `${action} · BUZZER!`;
  if (measureTextWidth(withBuzz) > RESULT_LINE1_MAX_PX) {
    return `${action}\n${points} · BUZZER!`;
  }
  return `${withBuzz}\n${points}`;
}

/** Highest ball top among ATK frames that hold the ball (feet-anchored). */
export function highestBallTop(playerY: number): number {
  let top = playerY;
  for (const frame of Object.values(ATK)) {
    const rect = ballRect(0, playerY, frame);
    if (rect) top = Math.min(top, rect.y);
  }
  return top;
}

/**
 * OPEN plate centre Y so its bottom edge sits ≥ `gap` px above every ATK
 * ball (covers fake frames and gather / lay-up). Hidden while charging.
 */
export function openCenterY(playerY: number, gap = 2): number {
  const { h } = plateSize('OPEN');
  return highestBallTop(playerY) - gap - h / 2;
}

/** Bottom of OPEN must clear fake-frame balls by ≥ `gap` (Etap 6c §1). */
export function openClearsFakeBalls(playerY: number, gap = 2): boolean {
  const openY = openCenterY(playerY, gap);
  const { h } = plateSize('OPEN');
  const openBottom = openY + h / 2;
  for (const frame of [ATK.fakeSet, ATK.fakeFace, ATK.fakePump, ATK.fakeBack]) {
    const ball = ballRect(0, playerY, frame);
    if (ball && openBottom > ball.y - gap) return false;
  }
  return true;
}

/** Result plate Y band after a lay-up (attacker under the hoop). */
export const RESULT_LAYUP_Y = 140;

/**
 * Court-label centre Y candidates (Etap 6d §6 / clearance follow-up):
 * mid court, low wing, above rim. A band shifts down when the plate motion
 * would put the top closer than LABEL_MIN_TOP to the HUD.
 */
export const LABEL_BANDS_Y = [96, 140, 36] as const;

/** Plate scale stays 1 for the whole hop, hold and fade (Etap 8e r3). */
export const LABEL_PLATE_SCALE = 1;

/** Hop starts this many px below the chosen centre. */
export const LABEL_HOP_START_DY = 6;

/** Hop peak: centre sits this many px above the chosen centre. */
export const LABEL_HOP_PEAK_DY = -4;

/** End of the upward drift (`flashLabel` endY = startY − 8). */
export const LABEL_DRIFT_END_DY = -8;

/** Plate centre Y at the start, hop peak and end of the upward drift. */
export function labelPlateCenterY(
  startY: number,
  phase: 'start' | 'peak' | 'fade',
): number {
  if (phase === 'start') return startY + LABEL_HOP_START_DY;
  if (phase === 'peak') return startY + LABEL_HOP_PEAK_DY;
  return startY + LABEL_DRIFT_END_DY;
}

/** Scale at the start, hop peak and fade. Always 1. */
export function labelPlateScaleAt(_phase: 'start' | 'peak' | 'fade'): number {
  return LABEL_PLATE_SCALE;
}

/**
 * Union of the plate over its whole motion: from start (startY + 6)
 * through the hop peak to the end of the upward drift (startY − 8).
 */
export function labelMotionRect(
  startY: number,
  plate: { w: number; h: number },
  centerX = GAME_WIDTH / 2,
): Rect {
  const top = labelPlateCenterY(startY, 'fade') - plate.h / 2;
  const bottom = labelPlateCenterY(startY, 'start') + plate.h / 2;
  return { x: centerX - plate.w / 2, y: top, w: plate.w, h: bottom - top };
}

/**
 * Lowest and highest centre Y whose full motion stays ≥ `gap` px
 * below the HUD (top ≥ LABEL_MIN_TOP) and above the court bottom.
 */
export function labelCenterYRange(
  plate: { h: number },
  gap = LABEL_CLEARANCE_PX,
): { min: number; max: number } {
  const half = plate.h / 2;
  return {
    min: LABEL_MIN_TOP - LABEL_DRIFT_END_DY + half,
    max: COURT_HEIGHT - gap - LABEL_HOP_START_DY - half,
  };
}

/** Shift a band centre into the range that keeps the full motion on the court. */
export function fitLabelCenterY(
  cy: number,
  plate: { h: number },
  gap = LABEL_CLEARANCE_PX,
): number | null {
  const range = labelCenterYRange(plate, gap);
  if (range.min > range.max) return null;
  return Math.min(range.max, Math.max(cy, range.min));
}

/** HUD strip used as a label obstacle (matches Hud.HUD_BAND_H). */
export function hudObstacleRect(width = GAME_WIDTH, height = 20): Rect {
  return { x: 0, y: 0, w: width, h: height };
}

/**
 * MONEY BALL HUD badge AABB (matches Hud.MONEY_BADGE: 59×9, centre x 90, top 11).
 * Result / caption plates must clear this by ≥ LABEL_CLEARANCE_PX (Etap 7d §5).
 */
export const MONEY_BADGE_LAYOUT = { w: 59, h: 9, cx: 90, top: 11 } as const;

export function moneyBadgeObstacleRect(): Rect {
  return {
    x: MONEY_BADGE_LAYOUT.cx - MONEY_BADGE_LAYOUT.w / 2,
    y: MONEY_BADGE_LAYOUT.top,
    w: MONEY_BADGE_LAYOUT.w,
    h: MONEY_BADGE_LAYOUT.h,
  };
}

/** First Money Ball caption in a game (Etap 7d §1). Letter x — font has no ×. */
export const MONEY_BALL_CAPTION = 'MONEY BALL · punkty x2';

/** Hold time for the first Money Ball caption (~1.3 s). */
export const MONEY_BALL_CAPTION_MS = 1300;

/**
 * First band whose centred plate clears every obstacle by ≥ `gap` px and
 * stays at y ≥ LABEL_MIN_TOP; falls back to mid.
 */
export function pickLabelCenterY(
  plate: { w: number; h: number },
  obstacles: readonly Rect[],
  centerX = GAME_WIDTH / 2,
  bands: readonly number[] = LABEL_BANDS_Y,
  gap = LABEL_CLEARANCE_PX,
): number {
  for (const band of bands) {
    const cy = fitLabelCenterY(band, plate, gap);
    if (cy === null) continue;
    const rect = labelMotionRect(cy, plate, centerX);
    if (rect.y < LABEL_MIN_TOP) continue;
    if (rect.y + rect.h > COURT_HEIGHT - gap) continue;
    if (obstacles.some((o) => rectsTooClose(rect, o, gap))) continue;
    return cy;
  }
  const fallback = bands[0] ?? 96;
  return fitLabelCenterY(fallback, plate, gap) ?? fallback;
}

/**
 * When a new obstacle appears (shot meter, MONEY BALL badge), decide whether a
 * hanging result plate should stay, move to a free band, or hide (Etap 6e / 7d §5).
 * Returns the current centre Y (`keep`), a new centre Y (`move`), or `hide`.
 */
export function reflowOrHideResultCenterY(
  plate: Rect,
  crowding: readonly Rect[],
  obstacles: readonly Rect[],
  gap = LABEL_CLEARANCE_PX,
): { action: 'keep'; cy: number } | { action: 'move'; cy: number } | { action: 'hide' } {
  const currentCy = plate.y + plate.h / 2;
  if (!crowding.some((o) => rectsTooClose(plate, o, gap))) {
    return { action: 'keep', cy: currentCy };
  }
  const size = { w: plate.w, h: plate.h };
  const cy = pickLabelCenterY(size, obstacles, GAME_WIDTH / 2, LABEL_BANDS_Y, gap);
  const next = labelMotionRect(cy, size);
  if (
    crowding.some((o) => rectsTooClose(next, o, gap)) ||
    next.y < LABEL_MIN_TOP ||
    next.y + next.h > COURT_HEIGHT - gap
  ) {
    return { action: 'hide' };
  }
  return { action: 'move', cy };
}

/**
 * Quality plate hop: sit below the framed shot meter, centred between the
 * player wings (x = 90). Meter bottom is ~148; the two-line plate tops out
 * at 150 on the hop peak, so the gap stays ≥2 px on both sides.
 * GameScene.showQuality flashes from start (hop) toward end (fade).
 */
export const QUALITY_PLATE_X = 90;
export const QUALITY_PLATE_START_Y = 168;
export const QUALITY_PLATE_END_Y = 164;

const RELEASE_QUALITY_LABEL: Record<ReleaseQuality, string> = {
  early: 'ZA WCZEŚNIE',
  ideal: 'IDEALNIE',
  late: 'ZA PÓŹNO',
};

/**
 * One release plate: quality alone (level 1), quality + OPEN! when free,
 * or quality + KRYTY when contested and not blocked.
 */
export function formatReleaseCaption(
  quality: ReleaseQuality,
  open: boolean,
  contested = false,
): string {
  const line = RELEASE_QUALITY_LABEL[quality];
  if (open) return `${line}\nOPEN!`;
  if (contested) return `${line}\nKRYTY`;
  return line;
}

/**
 * Union of the quality plate over hop-in, hold and fade.
 * Centre starts at START+6, peaks at START−4, then fades to END (164).
 */
export function qualityPlateMotionRect(
  plate: { w: number; h: number },
  centerX = QUALITY_PLATE_X,
): Rect {
  const high = Math.min(QUALITY_PLATE_END_Y, QUALITY_PLATE_START_Y + LABEL_HOP_PEAK_DY);
  const low = QUALITY_PLATE_START_Y + LABEL_HOP_START_DY;
  const top = high - plate.h / 2;
  const bottom = low + plate.h / 2;
  return { x: centerX - plate.w / 2, y: top, w: plate.w, h: bottom - top };
}

/** Hold times for arcade result / quality plates (Etap 6c §8). */
export function resultHoldMs(text: string): number {
  const lines = text.split('\n').filter((line) => line.length > 0).length;
  return lines >= 2 ? 1100 : 800;
}

/** Pixel font cell width used by plate estimates (exported for tests). */
export const FONT_CELL_W = CELL;
