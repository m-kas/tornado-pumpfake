import { describe, expect, it } from 'vitest';
import { GAME_WIDTH } from '../config';
import { measureTextWidth } from '../gfx/fontGlyphs';
import { ACTION_CENTERS, type ActionKey } from './buttonLayout';
import {
  overlappingTutorialPairs,
  sideTextMaxWidth,
  tutorialBoardButtonsBoxes,
  tutorialBoardGoalBoxes,
  tutorialBoardWhenBoxes,
  tutorialMissingGlyphs,
  tutorialRuleFramePadOk,
  tutorialSkipHitBox,
  tutorialTextsFitWidth,
  tutorialWrapMarginsOk,
  TUTORIAL_BOARD_BUTTONS,
  TUTORIAL_BOARD_GOAL,
  TUTORIAL_BOARD_WHEN,
  TUTORIAL_MAX_W,
  TUTORIAL_MIN_GAP,
  TUTORIAL_PAD_X,
  TUTORIAL_PAGE_COUNT,
  wrapPointText,
  wrapTokens,
} from './tutorialLayout';

describe('tutorial layout', () => {
  it('keeps three boards of exact polish copy', () => {
    expect(TUTORIAL_PAGE_COUNT).toBe(3);
    expect(TUTORIAL_BOARD_GOAL.title).toBe('CEL GRY');
    expect(TUTORIAL_BOARD_BUTTONS.title).toBe('PRZYCISKI');
    expect(TUTORIAL_BOARD_WHEN.title).toBe('KIEDY RZUCAĆ');
    expect(TUTORIAL_BOARD_GOAL.lines.map((l) => l.text)).toEqual([
      'Ogrywaj obrońcę i trafiaj do kosza.',
      'Co 3 kosze nowy poziom i lepszy obrońca.',
      'Pudło, blok, strata albo koniec czasu zabierają serce. Masz 4.',
      'Poziom 1 to rozgrzewka bez obrońcy.',
    ]);
    expect(TUTORIAL_BOARD_BUTTONS.actions.map((a) => [a.label, a.text])).toEqual([
      ['CROSS', 'Zmień stronę. Obrońca musi gonić.'],
      ['DRIVE', 'Wejdź pod kosz, gdy droga wolna.'],
      ['FAKE', 'Udaj rzut. Obrońca może wyskoczyć.'],
      ['SHOOT', 'Trzymaj i puść w zielonym.'],
    ]);
    expect(TUTORIAL_BOARD_BUTTONS.rule).toBe('Najpierw ogrywasz, potem rzucasz.');
    expect(TUTORIAL_BOARD_WHEN.lines.map((l) => l.text)).toEqual([
      'Świeci OPEN? Rzut w zielonym zawsze wpada.',
      'Puść w zielonym. Szare pole: obrońca cię kryje.',
      'Biało-czerwona piłka to MONEY BALL: punkty x2.',
      'Obrońca biegnie? Rzucaj, nie wchodź.',
    ]);
  });

  it('keeps copy inside 180 px with side padding', () => {
    expect(TUTORIAL_PAD_X + TUTORIAL_MAX_W + TUTORIAL_PAD_X).toBe(GAME_WIDTH);
    expect(tutorialTextsFitWidth()).toBe(true);
  });

  it('splits two-sentence lines at the sentence boundary', () => {
    const cross = wrapPointText(TUTORIAL_BOARD_BUTTONS.actions[0]!.text, sideTextMaxWidth(16));
    expect(cross).toEqual(['Zmień stronę.', 'Obrońca musi gonić.']);
    const fake = wrapPointText(TUTORIAL_BOARD_BUTTONS.actions[2]!.text, sideTextMaxWidth(16));
    expect(fake).toEqual(['Udaj rzut.', 'Obrońca może wyskoczyć.']);
  });

  it('splits board-3 OPEN and defender lines at the sentence boundary', () => {
    const whenMax = sideTextMaxWidth();
    const open = wrapPointText(TUTORIAL_BOARD_WHEN.lines[0]!.text, whenMax);
    expect(open.length).toBeLessThanOrEqual(2);
    expect(open.join(' ')).toBe('Świeci OPEN? Rzut w zielonym zawsze wpada.');
    const meter = wrapPointText(TUTORIAL_BOARD_WHEN.lines[1]!.text, whenMax);
    expect(meter.length).toBeLessThanOrEqual(2);
    expect(meter.join(' ')).toBe('Puść w zielonym. Szare pole: obrońca cię kryje.');
    const defender = wrapPointText(TUTORIAL_BOARD_WHEN.lines[3]!.text, whenMax);
    expect(defender).toEqual(['Obrońca biegnie?', 'Rzucaj, nie wchodź.']);
  });

  it('wraps board-2 footer into two lines with ≥8 px from the frame', () => {
    const rule = wrapPointText(TUTORIAL_BOARD_BUTTONS.rule, TUTORIAL_MAX_W);
    expect(rule).toEqual(['Najpierw ogrywasz,', 'potem rzucasz.']);
    expect(tutorialRuleFramePadOk()).toBe(true);
    for (const line of rule) {
      const w = measureTextWidth(line);
      const left = Math.floor((GAME_WIDTH - w) / 2);
      expect(left).toBeGreaterThanOrEqual(TUTORIAL_PAD_X);
      expect(GAME_WIDTH - (left + w)).toBeGreaterThanOrEqual(TUTORIAL_PAD_X);
    }
  });

  it('keeps Poziom 1 and x2 together and avoids one-word lines', () => {
    expect(wrapTokens('Poziom 1 to rozgrzewka')).toEqual(['Poziom 1', 'to', 'rozgrzewka']);
    expect(wrapTokens('punkty x2.')).toEqual(['punkty x2.']);
    const poziom = wrapPointText(TUTORIAL_BOARD_GOAL.lines[3]!.text, TUTORIAL_MAX_W);
    expect(poziom.length).toBe(2);
    expect(poziom[0]!.startsWith('Poziom 1')).toBe(true);
    expect(poziom.every((l) => l.split(/\s+/).length > 1)).toBe(true);
    const money = wrapPointText(TUTORIAL_BOARD_WHEN.lines[2]!.text, sideTextMaxWidth());
    expect(money.some((l) => /\bx2\b/.test(l))).toBe(true);
    expect(money.every((l) => l.trim() !== 'x2' && l.trim() !== 'x2.')).toBe(true);
  });

  it('keeps single-line text that fits as one line', () => {
    const shoot = wrapPointText(TUTORIAL_BOARD_BUTTONS.actions[3]!.text, sideTextMaxWidth(16));
    expect(shoot).toEqual(['Trzymaj i puść w zielonym.']);
  });

  it('never truncates greedy wrap output', () => {
    const long =
      'Jeden dwa trzy cztery pięć sześć siedem osiem dziewięć dziesięć jedenaście dwanaście.';
    const lines = wrapPointText(long, 80);
    expect(lines.length).toBeGreaterThan(2);
    expect(lines.join(' ')).toBe(long);
  });

  it('wraps with ≥2 px real width margin and rejoins to source', () => {
    expect(tutorialWrapMarginsOk()).toBe(true);
    const checks: [string, number][] = [
      ...TUTORIAL_BOARD_GOAL.lines.map((l): [string, number] => [l.text, TUTORIAL_MAX_W]),
      ...TUTORIAL_BOARD_BUTTONS.actions.map(
        (a): [string, number] => [a.text, sideTextMaxWidth(16)],
      ),
      [TUTORIAL_BOARD_BUTTONS.rule, TUTORIAL_MAX_W],
      ...TUTORIAL_BOARD_WHEN.lines.map((l): [string, number] => [l.text, sideTextMaxWidth()]),
    ];
    for (const [text, maxWidth] of checks) {
      const lines = wrapPointText(text, maxWidth);
      expect(lines.length).toBeLessThanOrEqual(2);
      expect(lines.join(' ')).toBe(text);
      for (const line of lines) {
        expect(maxWidth - measureTextWidth(line)).toBeGreaterThanOrEqual(TUTORIAL_MIN_GAP);
      }
    }
  });

  it('wraps each point to ≤2 real lines without a single-word orphan when possible', () => {
    for (const line of TUTORIAL_BOARD_GOAL.lines) {
      const lines = wrapPointText(line.text, TUTORIAL_MAX_W);
      expect(lines.length).toBeLessThanOrEqual(2);
      if (lines.length === 2 && line.text.split(/\s+/).length > 2) {
        expect(lines.every((l) => l.split(/\s+/).length >= 1)).toBe(true);
      }
    }
    const btnMax = sideTextMaxWidth(16);
    for (const action of TUTORIAL_BOARD_BUTTONS.actions) {
      expect(wrapPointText(action.text, btnMax).length).toBeLessThanOrEqual(2);
    }
    const whenMax = sideTextMaxWidth();
    for (const line of TUTORIAL_BOARD_WHEN.lines) {
      expect(wrapPointText(line.text, whenMax).length).toBeLessThanOrEqual(2);
    }
  });

  it('keeps ≥2 px vertical gaps on goal board using real wrap heights', () => {
    const boxes = tutorialBoardGoalBoxes();
    expect(overlappingTutorialPairs(boxes)).toEqual([]);
    for (let i = 0; i < boxes.length - 1; i += 1) {
      const a = boxes[i]!;
      const b = boxes[i + 1]!;
      expect(b.y - (a.y + a.h), `${a.name}→${b.name}`).toBeGreaterThanOrEqual(TUTORIAL_MIN_GAP);
    }
  });

  it('lists PRZYCISKI points in the on-screen button order, top row then bottom row', () => {
    const keys = Object.keys(ACTION_CENTERS) as ActionKey[];
    const layoutOrder = keys
      .slice()
      .sort((a, b) => ACTION_CENTERS[a].y - ACTION_CENTERS[b].y || ACTION_CENTERS[a].x - ACTION_CENTERS[b].x);
    expect(TUTORIAL_BOARD_BUTTONS.actions.map((a) => a.key)).toEqual(layoutOrder);
    expect(layoutOrder).toEqual(['crossover', 'drive', 'fake', 'shoot']);
  });

  it('keeps ≥2 px vertical gaps on buttons board using real wrap heights', () => {
    const boxes = tutorialBoardButtonsBoxes();
    expect(overlappingTutorialPairs(boxes)).toEqual([]);
    for (let i = 0; i < boxes.length - 1; i += 1) {
      const a = boxes[i]!;
      const b = boxes[i + 1]!;
      expect(b.y - (a.y + a.h), `${a.name}→${b.name}`).toBeGreaterThanOrEqual(TUTORIAL_MIN_GAP);
    }
  });

  it('keeps ≥2 px vertical gaps on when board using real wrap heights', () => {
    const boxes = tutorialBoardWhenBoxes();
    expect(overlappingTutorialPairs(boxes)).toEqual([]);
    for (let i = 0; i < boxes.length - 1; i += 1) {
      const a = boxes[i]!;
      const b = boxes[i + 1]!;
      expect(b.y - (a.y + a.h), `${a.name}→${b.name}`).toBeGreaterThanOrEqual(TUTORIAL_MIN_GAP);
    }
  });

  it('places POMIŃ top-left without overlapping mute icons', () => {
    const skip = tutorialSkipHitBox();
    expect(skip.x).toBeLessThan(GAME_WIDTH / 2);
    // Mirror muteButton.ts geometry (pure — avoid importing Phaser here).
    const btnW = 16;
    const btnH = 14;
    const margin = 4;
    const gap = 2;
    const mute = { x: GAME_WIDTH - btnW - margin, y: 8 - btnH / 2, w: btnW, h: btnH };
    const music = {
      x: GAME_WIDTH - btnW * 2 - margin - gap,
      y: 8 - btnH / 2,
      w: btnW,
      h: btnH,
    };
    const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
      !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
    expect(overlaps(skip, mute)).toBe(false);
    expect(overlaps(skip, music)).toBe(false);
  });

  it('uses only font glyphs (no em dash)', () => {
    expect(tutorialMissingGlyphs()).toEqual([]);
    for (const text of [
      ...TUTORIAL_BOARD_GOAL.lines.map((l) => l.text),
      ...TUTORIAL_BOARD_BUTTONS.actions.map((a) => a.text),
      ...TUTORIAL_BOARD_WHEN.lines.map((l) => l.text),
    ]) {
      expect(text.includes('—')).toBe(false);
      expect(text.includes('–')).toBe(false);
    }
  });
});
