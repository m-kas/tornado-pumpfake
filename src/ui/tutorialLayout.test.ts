import { describe, expect, it } from 'vitest';
import { GAME_WIDTH } from '../config';
import {
  overlappingTutorialPairs,
  sideTextMaxWidth,
  tutorialBoardButtonsBoxes,
  tutorialBoardGoalBoxes,
  tutorialBoardWhenBoxes,
  tutorialMissingGlyphs,
  tutorialTextsFitWidth,
  TUTORIAL_BOARD_BUTTONS,
  TUTORIAL_BOARD_GOAL,
  TUTORIAL_BOARD_WHEN,
  TUTORIAL_MAX_W,
  TUTORIAL_MIN_GAP,
  TUTORIAL_PAD_X,
  TUTORIAL_PAGE_COUNT,
  wrapPointText,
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
      ['FAKE', 'Udaj rzut. Obrońca może wyskoczyć.'],
      ['DRIVE', 'Wejdź pod kosz, gdy droga wolna.'],
      ['CROSS', 'Zmień stronę. Obrońca musi gonić.'],
      ['SHOOT', 'Trzymaj i puść w zielonym.'],
    ]);
    expect(TUTORIAL_BOARD_BUTTONS.rule).toBe('Najpierw ogrywasz, potem rzucasz.');
    expect(TUTORIAL_BOARD_WHEN.lines.map((l) => l.text)).toEqual([
      'Świeci OPEN? Obrońca nie zablokuje rzutu.',
      'Puść SHOOT, gdy pasek jest w zielonym polu.',
      'Biało-czerwona piłka to MONEY BALL: punkty x2.',
      'Wejdź, zanim obrońca dobiegnie, bo trafisz rzadziej.',
    ]);
  });

  it('keeps copy inside 180 px with side padding', () => {
    expect(TUTORIAL_PAD_X + TUTORIAL_MAX_W + TUTORIAL_PAD_X).toBe(GAME_WIDTH);
    expect(tutorialTextsFitWidth()).toBe(true);
  });

  it('wraps each point to ≤2 real lines without a single-word orphan when possible', () => {
    for (const line of TUTORIAL_BOARD_GOAL.lines) {
      const lines = wrapPointText(line.text, TUTORIAL_MAX_W);
      expect(lines.length).toBeLessThanOrEqual(2);
      if (lines.length === 2 && line.text.split(/\s+/).length > 2) {
        expect(lines[1]!.split(/\s+/).length).toBeGreaterThanOrEqual(1);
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
