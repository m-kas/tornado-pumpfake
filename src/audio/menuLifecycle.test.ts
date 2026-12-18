/**
 * Spec: 10 menu enter/exit cycles must not grow listeners/timers.
 * Pure stand-in: the effects gate and demo bot memory reset cleanly each cycle.
 */

import { describe, expect, it } from 'vitest';
import { areSfxEffectsEnabled, setSfxEffectsEnabled } from './bus';
import { createDemoBotMemory, noteDemoBotMethodRead } from '../logic/goodBot';

describe('menu lifecycle stand-ins', () => {
  it('restores the effects gate after 10 demo on/off cycles', () => {
    const baseline = areSfxEffectsEnabled();
    for (let i = 0; i < 10; i += 1) {
      setSfxEffectsEnabled(false);
      expect(areSfxEffectsEnabled()).toBe(false);
      setSfxEffectsEnabled(true);
      expect(areSfxEffectsEnabled()).toBe(true);
    }
    expect(areSfxEffectsEnabled()).toBe(baseline);
  });

  it('creates fresh demo bot memory each “enter” without sharing arrays', () => {
    const memories = Array.from({ length: 10 }, () => createDemoBotMemory());
    memories[0] = noteDemoBotMethodRead({
      ...memories[0]!,
      scoredOpenings: ['fake', 'fake'],
    });
    for (let i = 1; i < memories.length; i += 1) {
      expect(memories[i]!.scoredOpenings).toEqual([]);
      expect(memories[i]!.forceOpening).toBeNull();
    }
  });
});
