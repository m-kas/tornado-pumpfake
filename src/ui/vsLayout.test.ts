import { describe, expect, it } from 'vitest';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { vsFitsScreen, VS_DURATION_MS, VS_SKIP_AFTER_MS } from './vsLayout';

describe('vsLayout', () => {
  it('keeps VS actors and labels inside 180×320', () => {
    expect(GAME_WIDTH).toBe(180);
    expect(GAME_HEIGHT).toBe(320);
    expect(vsFitsScreen()).toBe(true);
    expect(VS_DURATION_MS).toBe(2200);
    expect(VS_SKIP_AFTER_MS).toBe(500);
  });
});
