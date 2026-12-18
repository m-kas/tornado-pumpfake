import { describe, expect, it } from 'vitest';
import {
  layeredBufferLength,
  mixLayeredSamples,
  SFX,
  SFX_IDS,
  SFX_LAYERS,
  SfxId,
} from './sfx';

describe('SFX tables', () => {
  it('covers every Etap 7 / 7d cue including ching and cha-ching', () => {
    expect(SFX_IDS).toContain(SfxId.Dribble);
    expect(SFX_IDS).toContain(SfxId.IdealDing);
    expect(SFX_IDS).toContain(SfxId.Whistle);
    expect(SFX_IDS).toContain(SfxId.ClockTick);
    expect(SFX_IDS).toContain(SfxId.Ching);
    expect(SFX_IDS).toContain(SfxId.ChaChing);
    expect(SFX_IDS).toContain(SfxId.UiClick);
    expect(SFX_IDS).not.toContain('moneyBall');
    expect(SFX_IDS).toHaveLength(Object.keys(SfxId).length);
  });

  it('stores a non-empty ZzFX parameter array per cue', () => {
    for (const id of SFX_IDS) {
      expect(SFX[id].length).toBeGreaterThan(2);
      expect(typeof SFX[id][0]).toBe('number');
    }
  });

  it('uses swish variant B params', () => {
    expect(SFX[SfxId.Swish]).toEqual([
      0.88, 0, 500, 0.015, 0.05, 0.25, 4, 1, -0.5, 0, 0, 0, 0.05, 0, 0, 0, 0, 1, 0, 0.35, -2000,
    ]);
  });

  it('defines layered ching / cha-ching with randomness 0 and 85 ms bell delay', () => {
    const ching = SFX_LAYERS[SfxId.Ching]!;
    const cha = SFX_LAYERS[SfxId.ChaChing]!;
    expect(ching.length).toBe(5);
    expect(cha.length).toBe(7);
    for (const layer of [...ching, ...cha]) {
      expect(layer.params[1]).toBe(0);
    }
    expect(ching.every((layer) => layer.offsetMs === 0)).toBe(true);
    expect(cha.filter((layer) => layer.offsetMs === 0)).toHaveLength(2);
    expect(cha.filter((layer) => layer.offsetMs === 85)).toHaveLength(5);
  });

  it('mixes layered buffers to the longest layer plus its offset', () => {
    const sampleRate = 44100;
    const short = new Float32Array(10);
    short.fill(0.5);
    const long = new Float32Array(100);
    long.fill(0.25);
    const mixed = mixLayeredSamples(
      [
        { offsetMs: 0, samples: short },
        { offsetMs: 85, samples: long },
      ],
      sampleRate,
    );
    const expected = layeredBufferLength(
      [
        { offsetMs: 0, sampleCount: short.length },
        { offsetMs: 85, sampleCount: long.length },
      ],
      sampleRate,
    );
    expect(mixed.length).toBe(expected);
    expect(expected).toBe(Math.round((85 / 1000) * sampleRate) + long.length);
    // Additive mix at the delayed start.
    const atDelay = Math.round((85 / 1000) * sampleRate);
    expect(mixed[atDelay]).toBeCloseTo(0.25);
  });
});
