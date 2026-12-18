import { describe, expect, it } from 'vitest';
import { SFX, SFX_IDS, SfxId } from './sfx';

describe('SFX tables', () => {
  it('covers every Etap 7 expanded cue', () => {
    expect(SFX_IDS).toContain(SfxId.Dribble);
    expect(SFX_IDS).toContain(SfxId.IdealDing);
    expect(SFX_IDS).toContain(SfxId.Whistle);
    expect(SFX_IDS).toContain(SfxId.ClockTick);
    expect(SFX_IDS).toContain(SfxId.MoneyBall);
    expect(SFX_IDS).toContain(SfxId.UiClick);
    expect(SFX_IDS).toHaveLength(Object.keys(SfxId).length);
  });

  it('stores a non-empty ZzFX parameter array per cue', () => {
    for (const id of SFX_IDS) {
      expect(SFX[id].length).toBeGreaterThan(2);
      expect(typeof SFX[id][0]).toBe('number');
    }
  });
});
