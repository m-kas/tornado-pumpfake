/**
 * Game-over card geometry (Etap 8c polish) — pure, for layout tests.
 */

import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FONT_LINE_HEIGHT, measureTextWidth } from '../gfx/fontGlyphs';

export const GAME_OVER_MIN_GAP = 2;
export const GAME_OVER_PAD_X = 8;
/** Matches OVERLAY_TITLE_SIZE / mute chrome (keep pure — no Phaser imports). */
export const GAME_OVER_TITLE_SIZE = 12;
const MUTE_BTN_H = 14;

function muteBottom(y = 8): number {
  return y - MUTE_BTN_H / 2 + MUTE_BTN_H;
}


export const GAME_OVER_TITLE_GAME = 'GAME OVER';
export const GAME_OVER_TITLE_RECORD = 'NOWY REKORD';

export const GAME_OVER_STAT_LABELS = [
  'POZIOM',
  'SKUTECZNOŚĆ',
  'NAJDŁUŻSZA SERIA',
  'REKORD ZAWODNIKA',
  'REKORD URZĄDZENIA',
] as const;

export const GAME_OVER_PLAY_AGAIN = 'ZAGRAJ JESZCZE RAZ';
export const GAME_OVER_SHARE = 'UDOSTĘPNIJ';
export const GAME_OVER_PLAYER = 'ZAWODNIK';
export const GAME_OVER_MENU = 'MENU';

export const GAME_OVER_PRIMARY_H = 28;
export const GAME_OVER_SECONDARY_H = 22;
export const GAME_OVER_BTN_GAP = 6;

/** Polish calendar date dd.mm.yyyy */
export function formatPolishDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}.${m}.${y}`;
}

/** “18.12.2026 · KOD GRY: B” */
export function formatGameOverMeta(date: Date, seedCode: string): string {
  return `${formatPolishDate(date)} · KOD GRY: ${seedCode}`;
}

/** Title center Y so ink stays ≥2 px below mute/music icons. */
export function gameOverTitleCenterY(title: string, muteY = 8): number {
  const bottom = muteBottom(muteY);
  const scale = GAME_OVER_TITLE_SIZE / 6;
  const titleH = FONT_LINE_HEIGHT * scale;
  // Badge for NOWY REKORD is slightly taller than bare text.
  const badgePad = title === GAME_OVER_TITLE_RECORD ? 2 : 0;
  const half = titleH / 2 + badgePad;
  return Math.ceil(bottom + GAME_OVER_MIN_GAP + half);
}

export function gameOverTitleGap(title: string, muteY = 8): number {
  const bottom = muteBottom(muteY);
  const cy = gameOverTitleCenterY(title, muteY);
  const scale = GAME_OVER_TITLE_SIZE / 6;
  const titleH = FONT_LINE_HEIGHT * scale;
  const badgePad = title === GAME_OVER_TITLE_RECORD ? 2 : 0;
  const titleTop = cy - titleH / 2 - badgePad;
  return titleTop - bottom;
}

export function gameOverPrimaryButton(): { x: number; y: number; w: number; h: number } {
  const w = GAME_WIDTH - GAME_OVER_PAD_X * 2;
  const h = GAME_OVER_PRIMARY_H;
  const y = GAME_HEIGHT - 10 - h / 2;
  return { x: GAME_WIDTH / 2, y, w, h };
}

export function gameOverSecondaryRow(): {
  y: number;
  h: number;
  buttons: { label: string; x: number; w: number }[];
} {
  const primary = gameOverPrimaryButton();
  const h = GAME_OVER_SECONDARY_H;
  const y = primary.y - primary.h / 2 - GAME_OVER_BTN_GAP - h / 2;
  const labels = [GAME_OVER_SHARE, GAME_OVER_PLAYER, GAME_OVER_MENU];
  const gap = 4;
  const totalGap = gap * (labels.length - 1);
  const w = Math.floor((GAME_WIDTH - GAME_OVER_PAD_X * 2 - totalGap) / labels.length);
  const left = GAME_OVER_PAD_X + w / 2;
  return {
    y,
    h,
    buttons: labels.map((label, i) => ({
      label,
      x: left + i * (w + gap),
      w,
    })),
  };
}

/** Two-column stats row boxes for gap checks. */
export function gameOverStatBoxes(
  values: readonly string[],
  top = 110,
): { name: string; x: number; y: number; w: number; h: number }[] {
  const boxes: { name: string; x: number; y: number; w: number; h: number }[] = [];
  let y = top;
  for (let i = 0; i < GAME_OVER_STAT_LABELS.length; i += 1) {
    const label = GAME_OVER_STAT_LABELS[i]!;
    const value = values[i] ?? '';
    const h = FONT_LINE_HEIGHT;
    boxes.push({
      name: `label-${i}`,
      x: GAME_OVER_PAD_X,
      y,
      w: measureTextWidth(label),
      h,
    });
    boxes.push({
      name: `value-${i}`,
      x: GAME_WIDTH - GAME_OVER_PAD_X - measureTextWidth(value),
      y,
      w: measureTextWidth(value),
      h,
    });
    y += h + GAME_OVER_MIN_GAP + 1;
  }
  return boxes;
}

export function gameOverAllCopy(seedCode = 'B', date = new Date(2026, 11, 18)): string[] {
  return [
    GAME_OVER_TITLE_GAME,
    GAME_OVER_TITLE_RECORD,
    ...GAME_OVER_STAT_LABELS,
    'PKT',
    formatGameOverMeta(date, seedCode),
    GAME_OVER_PLAY_AGAIN,
    GAME_OVER_SHARE,
    GAME_OVER_PLAYER,
    GAME_OVER_MENU,
    'SKOPIOWANO',
    'WYSŁANO',
  ];
}
