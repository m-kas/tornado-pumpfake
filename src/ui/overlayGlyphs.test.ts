import { describe, expect, it } from 'vitest';
import { missingGlyphs } from '../gfx/fontGlyphs';
import { gameOverAllCopy } from './gameOverLayout';
import { pauseAllCopy } from './pauseLayout';
import { tutorialAllCopy } from './tutorialLayout';

describe('overlay font glyphs', () => {
  it('covers every character of tutorial, pause, and game-over copy', () => {
    const all = [...tutorialAllCopy(), ...pauseAllCopy(), ...gameOverAllCopy()];
    const missing: string[] = [];
    for (const text of all) {
      for (const ch of missingGlyphs(text)) {
        if (!missing.includes(ch)) missing.push(ch);
      }
    }
    expect(missing).toEqual([]);
  });
});
