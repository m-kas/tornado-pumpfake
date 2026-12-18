import { describe, expect, it } from 'vitest';
import { GAME_WIDTH } from '../config';
import {
  overlappingTutorialPairs,
  tutorialBoard1Boxes,
  tutorialBoard2Boxes,
  tutorialTextsFitWidth,
  TUTORIAL_MAX_W,
  TUTORIAL_MIN_GAP,
  TUTORIAL_PAD_X,
} from './tutorialLayout';

describe('tutorial layout', () => {
  it('keeps copy inside 180 px with side padding', () => {
    expect(TUTORIAL_PAD_X + TUTORIAL_MAX_W + TUTORIAL_PAD_X).toBe(GAME_WIDTH);
    expect(tutorialTextsFitWidth()).toBe(true);
  });

  it('keeps ≥2 px vertical gaps on board 1', () => {
    const boxes = tutorialBoard1Boxes();
    expect(overlappingTutorialPairs(boxes)).toEqual([]);
    for (let i = 0; i < boxes.length - 1; i += 1) {
      const a = boxes[i]!;
      const b = boxes[i + 1]!;
      expect(b.y - (a.y + a.h)).toBeGreaterThanOrEqual(TUTORIAL_MIN_GAP);
    }
  });

  it('keeps ≥2 px vertical gaps on board 2', () => {
    const boxes = tutorialBoard2Boxes();
    expect(overlappingTutorialPairs(boxes)).toEqual([]);
    for (let i = 0; i < boxes.length - 1; i += 1) {
      const a = boxes[i]!;
      const b = boxes[i + 1]!;
      expect(b.y - (a.y + a.h)).toBeGreaterThanOrEqual(TUTORIAL_MIN_GAP);
    }
  });
});
