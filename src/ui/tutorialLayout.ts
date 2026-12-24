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
    { key: 'crossover', label: 'CROSS', text: 'Zmień stronę. Obrońca musi gonić.' },
    { key: 'drive', label: 'DRIVE', text: 'Wejdź pod kosz, gdy droga wolna.' },
    { key: 'fake', label: 'FAKE', text: 'Udaj rzut. Obrońca może wyskoczyć.' },
    { key: 'shoot', label: 'SHOOT', text: 'Trzymaj i puść w zielonym.' },
  ],
  rule: 'Najpierw ogrywasz, potem rzucasz.',
};

export const TUTORIAL_BOARD_WHEN: TutorialBoardWhen = {
  title: 'KIEDY RZUCAĆ',
  lines: [
    { id: 'open', text: 'Świeci OPEN? Rzut w zielonym zawsze wpada.' },
    { id: 'meter', text: 'Puść w zielonym. Szare pole: obrońca cię kryje.' },
    { id: 'money', text: 'Biało-czerwona piłka to MONEY BALL: punkty x2.' },
    { id: 'slide', text: 'Obrońca biegnie? Rzucaj, nie wchodź.' },
  ],
};

export type TutorialBox = { name: string; x: number; y: number; w: number; h: number };

/** Body text width beside a left column (icon / marker). */
export function sideTextMaxWidth(leftCol = TUTORIAL_LEFT_COL): number {
  return TUTORIAL_MAX_W - leftCol - TUTORIAL_ICON_GAP;
}

/**
 * Glue tokens that must not break across lines (“Poziom 1”, trailing “x2”).
 */
export function wrapTokens(text: string): string[] {
  const raw = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const word of raw) {
    const prev = out[out.length - 1];
    if (prev && /^Poziom$/i.test(prev) && /^\d/.test(word)) {
      out[out.length - 1] = `${prev} ${word}`;
      continue;
    }
    if (prev && /^x\d/i.test(word)) {
      out[out.length - 1] = `${prev} ${word}`;
      continue;
    }
    out.push(word);
  }
  return out;
}

function isOneWordLine(line: string): boolean {
  return line.split(/\s+/).filter(Boolean).length === 1;
}

/**
 * Wrap point copy. Prefer a sentence-boundary split when both parts fit;
 * otherwise the most balanced two-line split (no one-word orphan when avoidable).
 * Fallback returns every greedy-wrap line (never truncates).
 * Single-line text that fits stays one line.
 */
export function wrapPointText(text: string, maxWidth: number): string[] {
  const limit = maxWidth - TUTORIAL_MIN_GAP;
  if (measureTextWidth(text) <= limit) return [text];

  const sentence = text.match(/^(.+?[.!?])\s+(.+)$/);
  if (sentence) {
    const a = sentence[1]!;
    const b = sentence[2]!;
    if (
      measureTextWidth(a) <= limit &&
      measureTextWidth(b) <= limit &&
      !isOneWordLine(a) &&
      !isOneWordLine(b)
    ) {
      return [a, b];
    }
  }

  const words = wrapTokens(text);
  if (words.length <= 1) return [text];

  let bestBalanced: string[] | null = null;
  let bestBalancedScore = Infinity;
  let bestOrphan: string[] | null = null;

  for (let split = 1; split < words.length; split += 1) {
    const a = words.slice(0, split).join(' ');
    const b = words.slice(split).join(' ');
    if (measureTextWidth(a) > limit || measureTextWidth(b) > limit) continue;
    const lines = [a, b];
    if (isOneWordLine(a) || isOneWordLine(b)) {
      if (!bestOrphan) bestOrphan = lines;
      continue;
    }
    const score = Math.abs(measureTextWidth(a) - measureTextWidth(b));
    if (score < bestBalancedScore) {
      bestBalancedScore = score;
      bestBalanced = lines;
    }
  }

  if (bestBalanced) return bestBalanced;
  if (bestOrphan) return bestOrphan;

  // Greedy wrap — return every line; never truncate overflowing copy.
  return wrapOnSpaces(text, limit).split('\n');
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
  const ruleLines = wrapPointText(TUTORIAL_BOARD_BUTTONS.rule, TUTORIAL_MAX_W);
  const ruleW = Math.max(...ruleLines.map((l) => measureTextWidth(l)));
  boxes.push({
    name: 'rule',
    x: Math.floor((GAME_WIDTH - ruleW) / 2),
    y,
    w: ruleW,
    h: pointLineHeight(ruleLines),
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

/** Point wraps to ≤2 lines, rejoins to the source, and each line keeps ≥2 px width margin. */
function pointWrapOk(text: string, maxWidth: number): boolean {
  const lines = wrapPointText(text, maxWidth);
  if (lines.length > 2) return false;
  if (lines.join(' ') !== text) return false;
  return lines.every((line) => maxWidth - measureTextWidth(line) >= TUTORIAL_MIN_GAP);
}

/** True when every tutorial point wraps to ≤2 lines and fits width with ≥2 px margin. */
export function tutorialTextsFitWidth(): boolean {
  const limitOf = (maxWidth: number) => maxWidth - TUTORIAL_MIN_GAP;
  const wordsOk = (text: string, maxWidth: number) =>
    wrapTokens(text).every((word) => measureTextWidth(word) <= limitOf(maxWidth));

  if (measureTextWidth(TUTORIAL_BOARD_GOAL.title) * 2 > GAME_WIDTH) return false;
  for (const line of TUTORIAL_BOARD_GOAL.lines) {
    if (!wordsOk(line.text, TUTORIAL_MAX_W)) return false;
    if (!pointWrapOk(line.text, TUTORIAL_MAX_W)) return false;
  }

  if (measureTextWidth(TUTORIAL_BOARD_BUTTONS.title) * 2 > GAME_WIDTH) return false;
  const btnMax = sideTextMaxWidth(TUTORIAL_ICON);
  for (const action of TUTORIAL_BOARD_BUTTONS.actions) {
    if (!wordsOk(action.text, btnMax)) return false;
    if (!pointWrapOk(action.text, btnMax)) return false;
  }
  if (!wordsOk(TUTORIAL_BOARD_BUTTONS.rule, TUTORIAL_MAX_W)) return false;
  if (!pointWrapOk(TUTORIAL_BOARD_BUTTONS.rule, TUTORIAL_MAX_W)) return false;

  if (measureTextWidth(TUTORIAL_BOARD_WHEN.title) * 2 > GAME_WIDTH) return false;
  const whenMax = sideTextMaxWidth(TUTORIAL_LEFT_COL);
  for (const line of TUTORIAL_BOARD_WHEN.lines) {
    if (!wordsOk(line.text, whenMax)) return false;
    if (!pointWrapOk(line.text, whenMax)) return false;
  }
  return tutorialWrapMarginsOk();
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

/** POMIŃ hit box — top-left, clear of top-right mute/music icons. */
export function tutorialSkipHitBox(): { x: number; y: number; w: number; h: number } {
  return { x: TUTORIAL_PAD_X, y: 4, w: 48, h: 20 };
}

export function tutorialSkipLabelPos(): { x: number; y: number } {
  return { x: TUTORIAL_PAD_X, y: 10 };
}

/** True when every wrapped line keeps ≥2 px margin inside its max width. */
export function tutorialWrapMarginsOk(): boolean {
  const check = (text: string, maxWidth: number) => {
    const lines = wrapPointText(text, maxWidth);
    return lines.every((line) => maxWidth - measureTextWidth(line) >= TUTORIAL_MIN_GAP);
  };
  for (const line of TUTORIAL_BOARD_GOAL.lines) {
    if (!check(line.text, TUTORIAL_MAX_W)) return false;
  }
  const btnMax = sideTextMaxWidth(TUTORIAL_ICON);
  for (const action of TUTORIAL_BOARD_BUTTONS.actions) {
    if (!check(action.text, btnMax)) return false;
  }
  if (!check(TUTORIAL_BOARD_BUTTONS.rule, TUTORIAL_MAX_W)) return false;
  const whenMax = sideTextMaxWidth(TUTORIAL_LEFT_COL);
  for (const line of TUTORIAL_BOARD_WHEN.lines) {
    if (!check(line.text, whenMax)) return false;
  }
  return true;
}

/** Board-2 footer keeps ≥ {@link TUTORIAL_PAD_X} from the left/right frame when centered. */
export function tutorialRuleFramePadOk(): boolean {
  const lines = wrapPointText(TUTORIAL_BOARD_BUTTONS.rule, TUTORIAL_MAX_W);
  return lines.every((line) => {
    const w = measureTextWidth(line);
    const left = Math.floor((GAME_WIDTH - w) / 2);
    return left >= TUTORIAL_PAD_X && GAME_WIDTH - (left + w) >= TUTORIAL_PAD_X;
  });
}
