import { describe, expect, it } from 'vitest';
import { AudioContact, floorBounceVolume, sfxForContact } from './contact';
import { SfxId } from './sfx';

describe('sfxForContact', () => {
  it('maps every visual contact to a cue', () => {
    expect(sfxForContact(AudioContact.Rim)).toBe(SfxId.Rim);
    expect(sfxForContact(AudioContact.Board)).toBe(SfxId.Board);
    expect(sfxForContact(AudioContact.Net)).toBe(SfxId.Swish);
    expect(sfxForContact(AudioContact.Floor)).toBe(SfxId.FloorBounce);
    expect(sfxForContact(AudioContact.Dribble)).toBe(SfxId.Dribble);
    expect(sfxForContact(AudioContact.BlockHand)).toBe(SfxId.Block);
  });

  it('quiets successive floor hops', () => {
    expect(floorBounceVolume(0)).toBe(1);
    expect(floorBounceVolume(1)).toBeLessThan(floorBounceVolume(0));
    expect(floorBounceVolume(2)).toBeLessThan(floorBounceVolume(1));
    expect(floorBounceVolume(3)).toBe(0.2);
  });
});
