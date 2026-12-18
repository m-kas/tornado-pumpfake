/**
 * Tutorial “Jak grać” copy + layout (Etap 8c) — pure, no Phaser.
 * Fits 180 px width with ≥2 px gaps between rows.
 */

import { GAME_WIDTH } from '../config';
import { FONT_LINE_HEIGHT, measureTextWidth } from '../gfx/fontGlyphs';
import { ICON_SIZE } from '../gfx/props';

export const TUTORIAL_MIN_GAP = 2;
export const TUTORIAL_PAD_X = 6;
export const TUTORIAL_MAX_W = GAME_WIDTH - TUTORIAL_PAD_X * 2;
/** Icon + label column for board 1. */
export const TUTORIAL_ICON = ICON_SIZE;
export const TUTORIAL_ICON_GAP = 4;

export type TutorialActionLine = {
  key: 'fake' | 'crossover' | 'drive' | 'shoot';
  label: string;
  text: string;
};

export type TutorialBoard1 = {
  title: string;
  actions: readonly TutorialActionLine[];
  rule: string;
};

export type TutorialBoard2Line = {
  id: 'open' | 'money' | 'layup';
  title: string;
  text: string;
};

export type TutorialBoard2 = {
  title: string;
  lines: readonly TutorialBoard2Line[];
};

export const TUTORIAL_BOARD_1: TutorialBoard1 = {
  title: 'JAK GRAĆ',
  actions: [
    { key: 'fake', label: 'FAKE', text: 'obrońca może wyskoczyć' },
    { key: 'crossover', label: 'CROSS', text: 'zmiana strony, obrońca musi się dosunąć' },
    { key: 'drive', label: 'DRIVE', text: 'wejście pod kosz, gdy nikt nie stoi przed tobą' },
    { key: 'shoot', label: 'SHOOT', text: 'przytrzymaj i puść w zielonym' },
  ],
  rule: 'Najpierw stwórz OPEN, potem rzucaj',
};

export const TUTORIAL_BOARD_2: TutorialBoard2 = {
  title: 'ZNAKI NA BOISKU',
  lines: [
    {
      id: 'open',
      title: 'OPEN',
      text: 'rzut nie zostanie zablokowany',
    },
    {
      id: 'money',
      title: 'MONEY BALL',
      text: 'piłka biało-czerwona — punkty x2',
    },
    {
      id: 'layup',
      title: 'LAY-UP',
      text: 'gdy obrońca już dobiega — połowa szans',
    },
  ],
};

export const TUTORIAL_HINT = 'DOTKNIJ, ABY DALEJ';

export type TutorialBox = { name: string; x: number; y: number; w: number; h: number };

/** Wrapped action body text width (board 1, after icon + label). */
export function actionTextMaxWidth(): number {
  const labelW = measureTextWidth('CROSS');
  return TUTORIAL_MAX_W - TUTORIAL_ICON - TUTORIAL_ICON_GAP - labelW - TUTORIAL_ICON_GAP;
}

/** Approximate board-1 row boxes for gap tests (icon + short label + one text line). */
export function tutorialBoard1Boxes(top = 28): TutorialBox[] {
  const boxes: TutorialBox[] = [];
  let y = top;
  const titleH = FONT_LINE_HEIGHT;
  boxes.push({
    name: 'title',
    x: TUTORIAL_PAD_X,
    y,
    w: measureTextWidth(TUTORIAL_BOARD_1.title),
    h: titleH,
  });
  y += titleH + TUTORIAL_MIN_GAP + 2;

  for (const action of TUTORIAL_BOARD_1.actions) {
    const textW = Math.min(measureTextWidth(action.text), actionTextMaxWidth());
    const rowH = Math.max(TUTORIAL_ICON, FONT_LINE_HEIGHT);
    boxes.push({
      name: action.key,
      x: TUTORIAL_PAD_X,
      y,
      w: TUTORIAL_ICON + TUTORIAL_ICON_GAP + measureTextWidth(action.label) + TUTORIAL_ICON_GAP + textW,
      h: rowH,
    });
    y += rowH + TUTORIAL_MIN_GAP;
  }

  y += 2;
  boxes.push({
    name: 'rule',
    x: TUTORIAL_PAD_X,
    y,
    w: measureTextWidth(TUTORIAL_BOARD_1.rule),
    h: FONT_LINE_HEIGHT,
  });
  return boxes;
}

/** Approximate board-2 line boxes. */
export function tutorialBoard2Boxes(top = 36): TutorialBox[] {
  const boxes: TutorialBox[] = [];
  let y = top;
  boxes.push({
    name: 'title',
    x: TUTORIAL_PAD_X,
    y,
    w: measureTextWidth(TUTORIAL_BOARD_2.title),
    h: FONT_LINE_HEIGHT,
  });
  y += FONT_LINE_HEIGHT + TUTORIAL_MIN_GAP + 4;

  for (const line of TUTORIAL_BOARD_2.lines) {
    const titleW = measureTextWidth(line.title);
    const textW = Math.min(measureTextWidth(line.text), TUTORIAL_MAX_W);
    const h = FONT_LINE_HEIGHT * 2 + TUTORIAL_MIN_GAP;
    boxes.push({
      name: line.id,
      x: TUTORIAL_PAD_X,
      y,
      w: Math.max(titleW, textW),
      h,
    });
    y += h + TUTORIAL_MIN_GAP + 2;
  }
  return boxes;
}

export function boxesOverlap(a: TutorialBox, b: TutorialBox, gap = 0): boolean {
  return !(
    a.x + a.w + gap <= b.x ||
    b.x + b.w + gap <= a.x ||
    a.y + a.h + gap <= b.y ||
    b.y + b.h + gap <= a.y
  );
}

/** Vertical pairs that must keep ≥ {@link TUTORIAL_MIN_GAP} between ink. */
export function overlappingTutorialPairs(boxes: TutorialBox[]): [string, string][] {
  const hits: [string, string][] = [];
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      if (boxesOverlap(a, b, TUTORIAL_MIN_GAP - 1)) {
        const touchOnly =
          a.x + a.w === b.x ||
          b.x + b.w === a.x ||
          a.y + a.h + TUTORIAL_MIN_GAP === b.y ||
          b.y + b.h + TUTORIAL_MIN_GAP === a.y;
        if (!touchOnly && boxesOverlap(a, b, TUTORIAL_MIN_GAP)) hits.push([a.name, b.name]);
      }
    }
  }
  return hits;
}

/** True when every word of tutorial copy fits (lines may wrap). */
export function tutorialTextsFitWidth(): boolean {
  const max = TUTORIAL_MAX_W;
  const wordsOk = (text: string, limit: number) =>
    text.split(/\s+/).every((word) => measureTextWidth(word) <= limit);

  if (measureTextWidth(TUTORIAL_BOARD_1.title) > max) return false;
  if (!wordsOk(TUTORIAL_BOARD_1.rule, max)) return false;
  for (const action of TUTORIAL_BOARD_1.actions) {
    // Label + icon leave room; body may wrap — single words must fit alone.
    if (!wordsOk(action.text, actionTextMaxWidth())) return false;
  }
  if (measureTextWidth(TUTORIAL_BOARD_2.title) > max) return false;
  for (const line of TUTORIAL_BOARD_2.lines) {
    if (measureTextWidth(line.title) > max) return false;
    if (!wordsOk(line.text, max)) return false;
  }
  return true;
}
