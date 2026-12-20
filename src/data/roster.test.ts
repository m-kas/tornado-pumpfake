import { describe, expect, it } from 'vitest';
import { appearanceOf, pickOtherPlayer, playerTag, ROSTER } from './roster';

describe('ROSTER', () => {
  it('lists the team sorted by number, with stable ids and short names', () => {
    expect(ROSTER.map((player) => player.nr)).toEqual([...ROSTER.map((p) => p.nr)].sort((a, b) => a - b));
    expect(new Set(ROSTER.map((player) => player.id)).size).toBe(ROSTER.length);
    for (const player of ROSTER) {
      expect(player.nazwa.length).toBeLessThanOrEqual(14);
      expect(player.nazwa).toBe(player.nazwa.toUpperCase());
    }
    const jakubs = ROSTER.filter((player) => player.nazwa === 'JAKUB K.');
    expect(jakubs.map((player) => player.nr).sort((a, b) => a - b)).toEqual([33, 77]);
    expect(playerTag(jakubs[0])).not.toBe(playerTag(jakubs[1]));
    expect(ROSTER.some((player) => player.id === 'maksymilian-c99' && player.nazwa === 'MAKS C.')).toBe(true);
  });

  it('uses appearance defaults when optional fields are omitted', () => {
    const defaults = { skora: 1, wlosy: 0, wzrost: 'sredni', fryzura: 'krotkie' };
    for (const player of ROSTER) {
      expect(player).toEqual({ id: player.id, nr: player.nr, nazwa: player.nazwa });
      expect(appearanceOf(player)).toEqual(defaults);
    }
    expect(appearanceOf({ id: 'x', nr: 1, nazwa: 'X' }).fryzura).toBe('krotkie');
    const dressed = {
      id: 'test-look',
      nr: 4,
      nazwa: 'TEST',
      skora: 3 as const,
      wlosy: 4 as const,
      wzrost: 'wysoki' as const,
      fryzura: 'krecone' as const,
    };
    expect(appearanceOf(dressed)).toEqual({ skora: 3, wlosy: 4, wzrost: 'wysoki', fryzura: 'krecone' });
  });

  it('LOSUJ skips the player who is already selected', () => {
    const rolls = [0, 0.01, 0.5, 0.99];
    for (const roll of rolls) {
      const pick = pickOtherPlayer(ROSTER, 'leon-k7', () => roll);
      expect(pick).not.toBeNull();
      expect(pick?.id).not.toBe('leon-k7');
    }
    const solo = ROSTER.slice(0, 1);
    expect(pickOtherPlayer(solo, solo[0]?.id ?? '', () => 0.2)?.id).toBe(solo[0]?.id);
  });
});
