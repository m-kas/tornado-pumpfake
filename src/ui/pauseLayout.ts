/**
 * Pause overlay copy + geometry (Etap 8c polish) — pure.
 */

import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FONT_LINE_HEIGHT, measureTextWidth } from '../gfx/fontGlyphs';

export const PAUSE_TITLE = 'PAUZA';
export const PAUSE_RESUME = 'GRAJ DALEJ';
export const PAUSE_HOW = 'JAK GRAĆ';
export const PAUSE_END = 'ZAKOŃCZ GRĘ';
export const PAUSE_END_CONFIRM = 'DOTKNIJ PONOWNIE, ABY ZAKOŃCZYĆ';
export const PAUSE_CONFIRM_MS = 3000;
/** Secondary end button sits ≥16 px below JAK GRAĆ. */
export const PAUSE_END_GAP = 16;
/** Matches OVERLAY_TITLE_SIZE (pure module — no Phaser). */
export const PAUSE_TITLE_SIZE = 12;

export function formatPauseStatus(level: number, score: number): string {
  return `POZIOM ${level} · ${score} PKT`;
}

export function pausePrimaryButton(): { x: number; y: number; w: number; h: number } {
  return { x: GAME_WIDTH / 2, y: 140, w: 140, h: 30 };
}

export function pauseHowButton(primaryY = 140): { x: number; y: number; w: number; h: number } {
  return { x: GAME_WIDTH / 2, y: primaryY + 34, w: 100, h: 22 };
}

export function pauseEndButton(howY = 174): { x: number; y: number; w: number; h: number } {
  return {
    x: GAME_WIDTH / 2,
    y: howY + 11 + PAUSE_END_GAP + 10,
    w: 120,
    h: 20,
  };
}

export function pauseTitleTop(): number {
  return 56;
}

export function pauseStatusY(): number {
  return pauseTitleTop() + FONT_LINE_HEIGHT * (PAUSE_TITLE_SIZE / 6) + 8;
}

export function pauseEndGapOk(): boolean {
  const how = pauseHowButton();
  const end = pauseEndButton(how.y);
  const howBottom = how.y + how.h / 2;
  const endTop = end.y - end.h / 2;
  return endTop - howBottom >= PAUSE_END_GAP;
}

export function pauseAllCopy(level = 3, score = 42): string[] {
  return [
    PAUSE_TITLE,
    formatPauseStatus(level, score),
    PAUSE_RESUME,
    PAUSE_HOW,
    PAUSE_END,
    PAUSE_END_CONFIRM,
  ];
}

export function pauseStatusFits(level: number, score: number): boolean {
  return measureTextWidth(formatPauseStatus(level, score)) <= GAME_WIDTH - 16;
}

export function pauseFooterClearance(): number {
  const end = pauseEndButton();
  return GAME_HEIGHT - (end.y + end.h / 2);
}
