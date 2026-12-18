/**
 * Tutorial “Jak grać” copy + layout (Etap 8c polish) — pure, no Phaser.
 * Three boards; wraps count real lines; ≥2 px gaps; ≤2 lines / no orphan word.
 */

import { GAME_WIDTH } from '../config';
import {
  FONT_LINE_GAP,
  FONT_LINE_HEIGHT,
  measureTextWidth,
  missingGlyphs,
  wrapOnSpaces,
} from '../gfx/fontGlyphs';
import { ICON_SIZE } from '../gfx/props';

export const TUTORIAL_MIN_GAP = 2;
export const TUTORIAL_PAD_X = 8;
export const TUTORIAL_MAX_W = GAME_WIDTH - TUTORIAL_PAD_X * 2;
export const TUTORIAL_ICON = ICON_SIZE;
export const TUTORIAL_ICON_GAP = 4;
/** Left column width for icon / marker on boards 2–3. */
export const TUTORIAL_LEFT_COL = 36;
export const TUTORIAL_PAGE_COUNT = 3;

export type TutorialFinishMode = 'play' | 'close';

export const TUTORIAL_HINT_NEXT = 'DOTKNIJ, ABY PRZEJŚĆ DALEJ';
export const TUTORIAL_HINT_PLAY = 'DOTKNIJ, ABY ZAGRAĆ';
export const TUTORIAL_HINT_CLOSE = 'DOTKNIJ, ABY ZAMKNĄĆ';
export const TUTORIAL_SKIP = 'POMIŃ';

export type TutorialGoalLine = {
  id: 'goal' | 'levels' | 'hearts' | 'warmup';
  text: string;
  /** Show 4 HUD hearts beside this line. */
  hearts?: number;
};

export type TutorialActionLine = {
  key: 'fake' | 'drive' | 'crossover' | 'shoot';
  label: string;
  text: string;
};

export type TutorialWhenLine = {
  id: 'open' | 'meter' | 'money' | 'slide';
  text: string;
};

export type TutorialBoardGoal = {
  title: string;
  lines: readonly TutorialGoalLine[];
};

export type TutorialBoardButtons = {
  title: string;
  actions: readonly TutorialActionLine[];
  rule: string;
};

export type TutorialBoardWhen = {
  title: string;
  lines: readonly TutorialWhenLine[];
};

export const TUTORIAL_BOARD_GOAL: TutorialBoardGoal = {
  title: 'CEL GRY',
  lines: [
    { id: 'goal', text: 'Ogrywaj obrońcę i trafiaj do kosza.' },
    { id: 'levels', text: 'Co 3 kosze nowy poziom i lepszy obrońca.' },
    {
      id: 'hearts',
      text: 'Pudło, blok, strata albo koniec czasu zabierają serce. Masz 4.',
      hearts: 4,
    },
    { id: 'warmup', text: 'Poziom 1 to rozgrzewka bez obrońcy.' },
  ],
};

export const TUTORIAL_BOARD_BUTTONS: TutorialBoardButtons = {
  title: 'PRZYCISKI',
  actions: [
    { key: 'fake', label: 'FAKE', text: 'Udaj rzut. Obrońca może wyskoczyć.' },
    { key: 'drive', label: 'DRIVE', text: 'Wejdź pod kosz, gdy droga wolna.' },
    { key: 'crossover', label: 'CROSS', text: 'Zmień stronę. Obrońca musi gonić.' },
    { key: 'shoot', label: 'SHOOT', text: 'Trzymaj i puść w zielonym.' },
  ],
  rule: 'Najpierw ogrywasz, potem rzucasz.',
};

export const TUTORIAL_BOARD_WHEN: TutorialBoardWhen = {
  title: 'KIEDY RZUCAĆ',
  lines: [
    { id: 'open', text: 'Świeci OPEN? Obrońca nie zablokuje rzutu.' },
    { id: 'meter', text: 'Puść SHOOT, gdy pasek jest w zielonym polu.' },
    { id: 'money', text: 'Biało-czerwona piłka to MONEY BALL: punkty x2.' },
    { id: 'slide', text: 'Wejdź, zanim obrońca dobiegnie, bo trafisz rzadziej.' },
  ],
};

export type TutorialBox = { name: string; x: number; y: number; w: number; h: number };

/** Body text width beside a left column (icon / marker). */
export function sideTextMaxWidth(leftCol = TUTORIAL_LEFT_COL): number {
  return TUTORIAL_MAX_W - leftCol - TUTORIAL_ICON_GAP;
}

/**
 * Wrap at spaces into ≤2 lines; avoid a single-word last line when possible.
 * Second line keeps the same left indent as the first (caller positions both at same x).
 */
export function wrapPointText(text: string, maxWidth: number): string[] {
  if (measureTextWidth(text) <= maxWidth) return [text];

  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [text];

  let best: string[] | null = null;
  for (let split = 1; split < words.length; split += 1) {
    const a = words.slice(0, split).join(' ');
    const b = words.slice(split).join(' ');
    if (measureTextWidth(a) > maxWidth || measureTextWidth(b) > maxWidth) continue;
    const lines = [a, b];
    const orphan = b.split(/\s+/).length === 1;
    if (!orphan) return lines;
    if (!best) best = lines;
  }

  if (best) return best;

  // Fall back to greedy wrap, then clamp to 2 lines.
  const wrapped = wrapOnSpaces(text, maxWidth).split('\n');
  if (wrapped.length <= 2) return wrapped;
  return [wrapped[0]!, wrapped.slice(1).join(' ')];
}

export function pointLineHeight(lines: readonly string[]): number {
  if (lines.length <= 1) return FONT_LINE_HEIGHT;
  return FONT_LINE_HEIGHT * lines.length + FONT_LINE_GAP * (lines.length - 1);
}

export function tutorialHint(page: number, mode: TutorialFinishMode): string {
  if (page < TUTORIAL_PAGE_COUNT - 1) return TUTORIAL_HINT_NEXT;
  return mode === 'play' ? TUTORIAL_HINT_PLAY : TUTORIAL_HINT_CLOSE;
}

/** Goal board: centered lines with real wrap heights. */
export function tutorialBoardGoalBoxes(top = 28): TutorialBox[] {
  const boxes: TutorialBox[] = [];
  let y = top;
  const titleW = measureTextWidth(TUTORIAL_BOARD_GOAL.title) * 2;
  boxes.push({
    name: 'title',
    x: Math.floor((GAME_WIDTH - titleW) / 2),
    y,
    w: titleW,
    h: FONT_LINE_HEIGHT * 2,
  });
  y += FONT_LINE_HEIGHT * 2 + TUTORIAL_MIN_GAP + 6;

  for (const line of TUTORIAL_BOARD_GOAL.lines) {
    const wrapped = wrapPointText(line.text, TUTORIAL_MAX_W);
    const h = pointLineHeight(wrapped);
    const w = Math.max(...wrapped.map((l) => measureTextWidth(l)));
    boxes.push({
      name: line.id,
      x: Math.floor((GAME_WIDTH - w) / 2),
      y,
      w,
      h,
    });
    y += h + TUTORIAL_MIN_GAP + 4;
  }
  return boxes;
}

/** Buttons board: icon column + wrapped body. */
export function tutorialBoardButtonsBoxes(top = 28): TutorialBox[] {
  const boxes: TutorialBox[] = [];
  let y = top;
  const titleW = measureTextWidth(TUTORIAL_BOARD_BUTTONS.title) * 2;
  boxes.push({
    name: 'title',
    x: Math.floor((GAME_WIDTH - titleW) / 2),
    y,
    w: titleW,
    h: FONT_LINE_HEIGHT * 2,
  });
  y += FONT_LINE_HEIGHT * 2 + TUTORIAL_MIN_GAP + 4;

  const bodyMax = sideTextMaxWidth(TUTORIAL_ICON);
  for (const action of TUTORIAL_BOARD_BUTTONS.actions) {
    const wrapped = wrapPointText(action.text, bodyMax);
    const textH = pointLineHeight(wrapped);
    const rowH = Math.max(TUTORIAL_ICON, textH);
    boxes.push({
      name: action.key,
      x: TUTORIAL_PAD_X,
      y,
      w: TUTORIAL_MAX_W,
      h: rowH,
    });
    y += rowH + TUTORIAL_MIN_GAP + 2;
  }

  y += 2;
  boxes.push({
    name: 'rule',
    x: TUTORIAL_PAD_X,
    y,
    w: measureTextWidth(TUTORIAL_BOARD_BUTTONS.rule),
    h: FONT_LINE_HEIGHT,
  });
  return boxes;
}

/** When-to-shoot board: left marker + wrapped body. */
export function tutorialBoardWhenBoxes(top = 28): TutorialBox[] {
  const boxes: TutorialBox[] = [];
  let y = top;
  const titleW = measureTextWidth(TUTORIAL_BOARD_WHEN.title) * 2;
  boxes.push({
    name: 'title',
    x: Math.floor((GAME_WIDTH - titleW) / 2),
    y,
    w: titleW,
    h: FONT_LINE_HEIGHT * 2,
  });
  y += FONT_LINE_HEIGHT * 2 + TUTORIAL_MIN_GAP + 4;

  const bodyMax = sideTextMaxWidth(TUTORIAL_LEFT_COL);
  for (const line of TUTORIAL_BOARD_WHEN.lines) {
    const wrapped = wrapPointText(line.text, bodyMax);
    const textH = pointLineHeight(wrapped);
    const rowH = Math.max(TUTORIAL_LEFT_COL - 4, textH);
    boxes.push({
      name: line.id,
      x: TUTORIAL_PAD_X,
      y,
      w: TUTORIAL_MAX_W,
      h: rowH,
    });
    y += rowH + TUTORIAL_MIN_GAP + 3;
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
      if (boxesOverlap(a, b, TUTORIAL_MIN_GAP)) hits.push([a.name, b.name]);
    }
  }
  return hits;
}

/** True when every tutorial point wraps to ≤2 lines and fits width. */
export function tutorialTextsFitWidth(): boolean {
  const wordsOk = (text: string, limit: number) =>
    text.split(/\s+/).every((word) => measureTextWidth(word) <= limit);

  if (measureTextWidth(TUTORIAL_BOARD_GOAL.title) * 2 > GAME_WIDTH) return false;
  for (const line of TUTORIAL_BOARD_GOAL.lines) {
    if (!wordsOk(line.text, TUTORIAL_MAX_W)) return false;
    if (wrapPointText(line.text, TUTORIAL_MAX_W).length > 2) return false;
  }

  if (measureTextWidth(TUTORIAL_BOARD_BUTTONS.title) * 2 > GAME_WIDTH) return false;
  const btnMax = sideTextMaxWidth(TUTORIAL_ICON);
  for (const action of TUTORIAL_BOARD_BUTTONS.actions) {
    if (!wordsOk(action.text, btnMax)) return false;
    if (wrapPointText(action.text, btnMax).length > 2) return false;
  }
  if (!wordsOk(TUTORIAL_BOARD_BUTTONS.rule, TUTORIAL_MAX_W)) return false;

  if (measureTextWidth(TUTORIAL_BOARD_WHEN.title) * 2 > GAME_WIDTH) return false;
  const whenMax = sideTextMaxWidth(TUTORIAL_LEFT_COL);
  for (const line of TUTORIAL_BOARD_WHEN.lines) {
    if (!wordsOk(line.text, whenMax)) return false;
    if (wrapPointText(line.text, whenMax).length > 2) return false;
  }
  return true;
}

/** All copy used by tutorial chrome + boards (for glyph coverage). */
export function tutorialAllCopy(): string[] {
  const out: string[] = [
    TUTORIAL_HINT_NEXT,
    TUTORIAL_HINT_PLAY,
    TUTORIAL_HINT_CLOSE,
    TUTORIAL_SKIP,
    TUTORIAL_BOARD_GOAL.title,
    TUTORIAL_BOARD_BUTTONS.title,
    TUTORIAL_BOARD_BUTTONS.rule,
    TUTORIAL_BOARD_WHEN.title,
  ];
  for (const line of TUTORIAL_BOARD_GOAL.lines) out.push(line.text);
  for (const action of TUTORIAL_BOARD_BUTTONS.actions) {
    out.push(action.label, action.text);
  }
  for (const line of TUTORIAL_BOARD_WHEN.lines) out.push(line.text);
  return out;
}

export function tutorialMissingGlyphs(): string[] {
  const missing: string[] = [];
  for (const text of tutorialAllCopy()) {
    for (const ch of missingGlyphs(text)) {
      if (!missing.includes(ch)) missing.push(ch);
    }
  }
  return missing;
}
