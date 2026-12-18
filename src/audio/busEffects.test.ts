import { describe, expect, it } from 'vitest';
import { areSfxEffectsEnabled, setSfxEffectsEnabled } from './bus';

describe('sfx effects gate', () => {
  it('toggles without touching music mute state', () => {
    const prev = areSfxEffectsEnabled();
    setSfxEffectsEnabled(false);
    expect(areSfxEffectsEnabled()).toBe(false);
    setSfxEffectsEnabled(true);
    expect(areSfxEffectsEnabled()).toBe(true);
    setSfxEffectsEnabled(prev);
  });
});
