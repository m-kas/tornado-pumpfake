import { describe, expect, it } from 'vitest';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { ROSTER } from '../data/roster';
import { selectPlayerLabel } from '../logic/vsRival';
import {
  VS_DURATION_MS,
  VS_EDGE_MARGIN,
  VS_FIRST_LABEL,
  VS_LABEL_Y,
  VS_PLAYER_X,
  VS_RIVAL_X,
  VS_SKIP_AFTER_MS,
  VS_SUB_Y,
  vsFitsScreen,
  vsPlateOnScreen,
  vsPlateRect,
} from './vsLayout';

describe('vsLayout', () => {
  it('keeps VS actors and labels inside 180×320', () => {
    expect(GAME_WIDTH).toBe(180);
    expect(GAME_HEIGHT).toBe(320);
    expect(vsFitsScreen()).toBe(true);
    expect(VS_DURATION_MS).toBe(2200);
    expect(VS_SKIP_AFTER_MS).toBe(500);
  });

  it('keeps each VS name / first-defender plate on-screen with ≥2 px margin', () => {
    for (const player of ROSTER) {
      const name = selectPlayerLabel(player);
      const playerPlate = vsPlateRect(VS_PLAYER_X, VS_LABEL_Y, name);
      const rivalPlate = vsPlateRect(VS_RIVAL_X, VS_LABEL_Y, name);
      expect(vsPlateOnScreen(playerPlate, VS_EDGE_MARGIN), `player ${name}`).toBe(true);
      expect(vsPlateOnScreen(rivalPlate, VS_EDGE_MARGIN), `rival ${name}`).toBe(true);
    }
    const first = vsPlateRect(VS_RIVAL_X, VS_SUB_Y, VS_FIRST_LABEL);
    expect(vsPlateOnScreen(first, VS_EDGE_MARGIN)).toBe(true);

    // Optional rivalry caption also clears the edges when present.
    const rivalry = 'TWOJE PKT NA NIM: 999 · BLOKI: 99';
    const rivalryPlate = vsPlateRect(VS_RIVAL_X, VS_SUB_Y + 16, rivalry);
    expect(vsPlateOnScreen(rivalryPlate, VS_EDGE_MARGIN)).toBe(true);
  });
});
