import { describe, expect, it } from 'vitest';
import {
  appearanceOf,
  pickOtherPlayer,
  playerTag,
  ROSTER,
  type HairColor,
  type Hairstyle,
  type HeightId,
  type SkinTone,
} from './roster';
import { TEAM } from './team';

describe('ROSTER', () => {
  it('lists the team sorted by number, with stable ids and short names', () => {
    expect(ROSTER.map((player) => player.nr)).toEqual(
      [...ROSTER.map((p) => p.nr)].sort((a, b) => Number(a) - Number(b)),
    );
    expect(new Set(ROSTER.map((player) => player.id)).size).toBe(ROSTER.length);
    for (const player of ROSTER) {
      expect(player.nazwa.length).toBeLessThanOrEqual(14);
      expect(player.nazwa).toBe(player.nazwa.toUpperCase());
    }
    const jakubs = ROSTER.filter((player) => player.nazwa === 'JAKUB K.');
    expect(jakubs.map((player) => player.nr).sort((a, b) => Number(a) - Number(b))).toEqual([33, 77]);
    expect(playerTag(jakubs[0])).not.toBe(playerTag(jakubs[1]));
    expect(ROSTER.some((player) => player.id === 'maksymilian-c99' && player.nazwa === 'MAKS C.')).toBe(true);
  });

  it('uses appearance defaults when optional fields are omitted', () => {
    for (const player of ROSTER) {
      const look = appearanceOf(player);
      if (player.fryzura === undefined) {
        expect(look.fryzura, `nr ${player.nr}`).toBe('krotkie');
      }
      if (player.skora === undefined) {
        expect(look.skora).toBe(1);
      }
      if (player.wlosy === undefined) {
        expect(look.wlosy).toBe(0);
      }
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

  it('maps assigned jersey numbers to roster skin and hair', () => {
    const expected: Record<number, { skora: SkinTone; wlosy: HairColor }> = {
      7: { skora: 1, wlosy: 2 },
      8: { skora: 1, wlosy: 2 },
      11: { skora: 0, wlosy: 3 },
      14: { skora: 1, wlosy: 2 },
      15: { skora: 1, wlosy: 2 },
      18: { skora: 1, wlosy: 1 },
      23: { skora: 1, wlosy: 2 },
      28: { skora: 1, wlosy: 0 },
      29: { skora: 0, wlosy: 4 },
      33: { skora: 1, wlosy: 1 },
      69: { skora: 1, wlosy: 1 },
      77: { skora: 2, wlosy: 1 },
      87: { skora: 2, wlosy: 0 },
      99: { skora: 2, wlosy: 1 },
    };
    expect(TEAM.paleta.skora).toHaveLength(4);
    expect(TEAM.paleta.wlosy).toHaveLength(5);
    for (const [nr, colors] of Object.entries(expected)) {
      const player = ROSTER.find((entry) => entry.nr === Number(nr));
      expect(player, `nr ${nr}`).toBeDefined();
      expect(player?.skora, `nr ${nr}`).toBe(colors.skora);
      expect(player?.wlosy, `nr ${nr}`).toBe(colors.wlosy);
      const look = appearanceOf(player!);
      expect(look.skora, `nr ${nr}`).toBe(colors.skora);
      expect(look.wlosy, `nr ${nr}`).toBe(colors.wlosy);
      expect(TEAM.paleta.skora[look.skora], `nr ${nr} skin`).toBeDefined();
      expect(TEAM.paleta.wlosy[look.wlosy], `nr ${nr} hair`).toBeDefined();
    }
  });

  it('maps assigned jersey numbers to roster hairstyles', () => {
    const expected: Record<number, Hairstyle | undefined> = {
      7: 'krotkie',
      8: 'krotkie',
      11: undefined,
      14: 'krecone',
      15: 'opaska',
      18: 'jez',
      23: undefined,
      28: undefined,
      29: 'krecone',
      33: undefined,
      69: undefined,
      77: 'opaska',
      87: undefined,
      99: undefined,
    };
    for (const [nr, fryzura] of Object.entries(expected)) {
      const player = ROSTER.find((entry) => entry.nr === Number(nr));
      expect(player, `nr ${nr}`).toBeDefined();
      expect(player?.fryzura, `nr ${nr}`).toBe(fryzura);
      expect(appearanceOf(player!).fryzura, `nr ${nr}`).toBe(fryzura ?? 'krotkie');
    }
  });

  it('maps assigned jersey numbers to roster heights', () => {
    const expected: Record<number, HeightId> = {
      7: 'sredni',
      8: 'sredni',
      11: 'wysoki',
      14: 'sredni',
      15: 'wysoki',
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
