import { describe, expect, it } from 'vitest';
import { SFX, SFX_IDS, SfxId } from './sfx';

describe('SFX tables', () => {
  it('covers every Etap 7 cue', () => {
    expect(SFX_IDS).toEqual([
      SfxId.Dribble,
      SfxId.Crossover,
      SfxId.Shot,
      SfxId.Swish,
      SfxId.Rim,
      SfxId.Block,
      SfxId.Buzzer,
      SfxId.LevelUp,
      SfxId.GameOver,
      SfxId.CrowdOoo,
    ]);
    expect(SFX_IDS).toHaveLength(10);
  });

  it('stores a non-empty ZzFX parameter array per cue', () => {
    for (const id of SFX_IDS) {
      expect(SFX[id].length).toBeGreaterThan(2);
      expect(typeof SFX[id][0]).toBe('number');
    }
  });
});
