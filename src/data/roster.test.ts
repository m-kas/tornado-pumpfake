import { describe, expect, it } from 'vitest';
import { appearanceOf, pickOtherPlayer, playerTag, ROSTER, type HeightId } from './roster';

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
    const lookDefaults = { skora: 1, wlosy: 0, fryzura: 'krotkie' };
    for (const player of ROSTER) {
      expect(player.skora).toBeUndefined();
      expect(player.wlosy).toBeUndefined();
      expect(player.fryzura).toBeUndefined();
      const look = appearanceOf(player);
      expect({ skora: look.skora, wlosy: look.wlosy, fryzura: look.fryzura }).toEqual(lookDefaults);
      if (player.wzrost === undefined) {
        expect(look.wzrost).toBe('sredni');
      }
    }
    expect(appearanceOf({ id: 'x', nr: 1, nazwa: 'X' })).toEqual({
      skora: 1,
      wlosy: 0,
      wzrost: 'sredni',
      fryzura: 'krotkie',
    });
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

  it('maps assigned jersey numbers to roster heights', () => {
    const expected: Record<number, HeightId> = {
      7: 'sredni',
      8: 'sredni',
      11: 'wysoki',
      14: 'sredni',
      15: 'sredni',
      18: 'niski',
      23: 'sredni',
      28: 'niski',
      29: 'niski',
      69: 'niski',
      77: 'wysoki',
      87: 'wysoki',
      99: 'wysoki',
    };
    for (const [nr, height] of Object.entries(expected)) {
      const player = ROSTER.find((entry) => entry.nr === Number(nr));
      expect(player, `nr ${nr}`).toBeDefined();
      expect(player?.wzrost, `nr ${nr}`).toBe(height);
      expect(appearanceOf(player!).wzrost, `nr ${nr}`).toBe(height);
    }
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
