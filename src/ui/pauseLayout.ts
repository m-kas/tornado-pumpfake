/**
 * Pause overlay copy + geometry (Etap 8c polish) — pure.
 */

import { COURT_HEIGHT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FONT_LINE_HEIGHT, measureTextWidth } from '../gfx/fontGlyphs';

export const PAUSE_TITLE = 'PAUZA';
export const PAUSE_RESUME = 'GRAJ DALEJ';
export const PAUSE_HOW = 'JAK GRAĆ';
export const PAUSE_END = 'ZAKOŃCZ GRĘ';
export const PAUSE_END_CONFIRM = 'NA PEWNO? DOTKNIJ PONOWNIE';
export const PAUSE_CONFIRM_MS = 3000;
/** Secondary end button sits ≥16 px below JAK GRAĆ. */
export const PAUSE_END_GAP = 16;
/** Label ink must keep ≥4 px inside the button on each side. */
export const PAUSE_BTN_PAD = 4;
/** ZAKOŃCZ width = longer idle/confirm label + this pad each side. */
export const PAUSE_END_SIDE_PAD = 8;
/** End button must keep ≥ this many px from screen left/right. */
export const PAUSE_END_SCREEN_MARGIN = 10;
/** Matches OVERLAY_TITLE_SIZE (pure module — no Phaser). */
export const PAUSE_TITLE_SIZE = 12;

export function formatPauseStatus(level: number, score: number): string {
  return `POZIOM ${level} · ${score} PKT`;
}

export const PAUSE_NO_DEFENDER = 'BEZ OBROŃCY';

/** Pause board line under the status (Etap 8e). */
export function formatPauseDefender(
  level: number,
  defenderTag: string | null | undefined,
): string {
  if (level <= 1 || !defenderTag) return PAUSE_NO_DEFENDER;
  return `OBROŃCA: ${defenderTag}`;
}

export function pauseDefenderY(): number {
  return pauseStatusY() + FONT_LINE_HEIGHT + 2;
}

function buttonWidthFor(...labels: string[]): number {
  const ink = Math.max(...labels.map((l) => measureTextWidth(l)));
  return Math.min(GAME_WIDTH - 2, ink + PAUSE_BTN_PAD * 2);
}

export function pausePrimaryButton(): { x: number; y: number; w: number; h: number } {
  // Wide tap target; still ≥4 px pad past the label (point 6).
  return { x: GAME_WIDTH / 2, y: 140, w: Math.max(140, buttonWidthFor(PAUSE_RESUME)), h: 30 };
}

export function pauseHowButton(primaryY = 140): { x: number; y: number; w: number; h: number } {
  return { x: GAME_WIDTH / 2, y: primaryY + 34, w: Math.max(100, buttonWidthFor(PAUSE_HOW)), h: 22 };
}

/**
 * ZAKOŃCZ GRĘ sits below the court (action-button band) and ≥16 px under JAK GRAĆ.
 * Width = longer idle/confirm label + 8 px each side; centered on screen.
 */
export function pauseEndButton(howY = 174): { x: number; y: number; w: number; h: number } {
  const h = 20;
  const how = pauseHowButton();
  const howBottom = howY + how.h / 2;
  const minCenterFromHow = howBottom + PAUSE_END_GAP + h / 2;
  const minCenterBelowCourt = COURT_HEIGHT + h / 2;
  const ink = Math.max(measureTextWidth(PAUSE_END), measureTextWidth(PAUSE_END_CONFIRM));
  return {
    x: GAME_WIDTH / 2,
    y: Math.max(minCenterFromHow, minCenterBelowCourt),
    w: ink + PAUSE_END_SIDE_PAD * 2,
    h,
  };
}

/** End button stays ≥ {@link PAUSE_END_SCREEN_MARGIN} from screen L/R. */
export function pauseEndScreenMarginsOk(): boolean {
  const end = pauseEndButton();
  const left = end.x - end.w / 2;
  const right = GAME_WIDTH - (end.x + end.w / 2);
  return left >= PAUSE_END_SCREEN_MARGIN && right >= PAUSE_END_SCREEN_MARGIN;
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
  return endTop - howBottom >= PAUSE_END_GAP && endTop >= COURT_HEIGHT;
}

export function pauseAllCopy(level = 3, score = 42): string[] {
  return [
    PAUSE_TITLE,
    formatPauseStatus(level, score),
    formatPauseDefender(level, '#28 JAKUB B.'),
    PAUSE_NO_DEFENDER,
    'EFEKTY',
    'MUZYKA',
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

/** True when every pause button label (incl. confirm) has ≥4 px pad each side. */
export function pauseButtonsLabelFit(): boolean {
  const primary = pausePrimaryButton();
  const how = pauseHowButton(primary.y);
  const end = pauseEndButton(how.y);
  const checks: [string, number][] = [
    [PAUSE_RESUME, primary.w],
    [PAUSE_HOW, how.w],
    [PAUSE_END, end.w],
    [PAUSE_END_CONFIRM, end.w],
  ];
  return checks.every(
    ([label, w]) => measureTextWidth(label) + PAUSE_BTN_PAD * 2 <= w,
  );
}
