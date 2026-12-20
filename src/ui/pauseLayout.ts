/**
 * Pause overlay copy + geometry (Etap 8c polish) — pure.
 */

import { COURT_HEIGHT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FONT_LINE_HEIGHT, measureTextWidth } from '../gfx/fontGlyphs';

/** Top-right sound buttons (Menu / Select / GameOver / Pause). */
export const SOUND_BTN_W = 16;
export const SOUND_BTN_H = 14;
export const SOUND_BTN_MARGIN = 4;
export const SOUND_BTN_GAP = 2;
const PAUSE_CAPTION_EDGE = 2;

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

/** Speaker control — rightmost top button on menu / select / game over. */
export function soundSpeakerHit(y = 8): { x: number; y: number; w: number; h: number } {
  return {
    x: GAME_WIDTH - SOUND_BTN_W - SOUND_BTN_MARGIN,
    y: y - SOUND_BTN_H / 2,
    w: SOUND_BTN_W,
    h: SOUND_BTN_H,
  };
}

/** Note control — left of the speaker on menu / select / game over. */
export function soundNoteHit(y = 8): { x: number; y: number; w: number; h: number } {
  return {
    x: GAME_WIDTH - SOUND_BTN_W * 2 - SOUND_BTN_MARGIN - SOUND_BTN_GAP,
    y: y - SOUND_BTN_H / 2,
    w: SOUND_BTN_W,
    h: SOUND_BTN_H,
  };
}

/** Pause sound column: both buttons at x 162–177. */
export const PAUSE_SOUND_BTN_X = 162;
/** Caption right edge sits 4 px left of the pause buttons. */
export const PAUSE_CAPTION_RIGHT = 158;
/** Opaque plate so the dimmed HUD does not show through the pause sound corner. */
export const PAUSE_SOUND_PANEL = { x: 118, y: 0, w: 62, h: 33 } as const;

export function pauseNoteHit(): { x: number; y: number; w: number; h: number } {
  return { x: PAUSE_SOUND_BTN_X, y: 1, w: SOUND_BTN_W, h: SOUND_BTN_H };
}

export function pauseSpeakerHit(): { x: number; y: number; w: number; h: number } {
  return { x: PAUSE_SOUND_BTN_X, y: 17, w: SOUND_BTN_W, h: SOUND_BTN_H };
}

export type PauseCaptionBox = { x: number; y: number; w: number; h: number };

function captionBeside(button: { y: number; h: number }, w: number): PauseCaptionBox {
  const centerY = button.y + button.h / 2;
  return {
    x: PAUSE_CAPTION_RIGHT - w,
    y: centerY - FONT_LINE_HEIGHT / 2,
    w,
    h: FONT_LINE_HEIGHT,
  };
}

/**
 * Pause captions sit left of their own button, right edge at x 158,
 * vertically centred on that button.
 */
export function pauseSoundCaptions(
  widths: { efekty: number; muzyka: number } = {
    efekty: measureTextWidth('EFEKTY'),
    muzyka: measureTextWidth('MUZYKA'),
  },
): { muzyka: PauseCaptionBox; efekty: PauseCaptionBox } {
  return {
    muzyka: captionBeside(pauseNoteHit(), widths.muzyka),
    efekty: captionBeside(pauseSpeakerHit(), widths.efekty),
  };
}

function boxesOverlap(a: PauseCaptionBox, b: PauseCaptionBox): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function sameRow(caption: PauseCaptionBox, button: { y: number; h: number }): boolean {
  return caption.y + caption.h / 2 === button.y + button.h / 2;
}

/** Caption and its button share a row; the two captions do not overlap. */
export function pauseSoundCaptionsOk(): boolean {
  const { muzyka, efekty } = pauseSoundCaptions();
  const note = pauseNoteHit();
  const speaker = pauseSpeakerHit();
  const onScreen = (box: PauseCaptionBox) =>
    box.x >= PAUSE_CAPTION_EDGE && box.x + box.w <= PAUSE_CAPTION_RIGHT;
  return (
    note.x === PAUSE_SOUND_BTN_X &&
    speaker.x === PAUSE_SOUND_BTN_X &&
    note.y === 1 &&
    speaker.y === 17 &&
    onScreen(muzyka) &&
    onScreen(efekty) &&
    muzyka.x + muzyka.w === PAUSE_CAPTION_RIGHT &&
    efekty.x + efekty.w === PAUSE_CAPTION_RIGHT &&
    sameRow(muzyka, note) &&
    sameRow(efekty, speaker) &&
    !boxesOverlap(muzyka, efekty)
  );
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
