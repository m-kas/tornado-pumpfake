import { describe, expect, it } from 'vitest';
import { appearanceOf, canonicalPlayerId, pickOtherPlayer, PLAYER_ID_ALIASES, playerTag, ROSTER } from './roster';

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
  });

  it('points a renamed id at a current teammate', () => {
    const ids = new Set(ROSTER.map((player) => player.id));
    expect(PLAYER_ID_ALIASES['maksymilian-c99']).toBe('maks-c99');
    for (const [from, to] of Object.entries(PLAYER_ID_ALIASES)) {
      expect(ids.has(from)).toBe(false);
      expect(ids.has(to)).toBe(true);
      expect(canonicalPlayerId(from)).toBe(to);
    }
    expect(canonicalPlayerId('leon-k7')).toBe('leon-k7');
  });

  it('uses appearance defaults when optional fields are omitted', () => {
    expect(appearanceOf(ROSTER[0])).toEqual({ skora: 1, wlosy: 0, wzrost: 'sredni' });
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
