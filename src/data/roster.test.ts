import { describe, expect, it } from 'vitest';
import { appearanceOf, playerTag, ROSTER } from './roster';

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

  it('uses appearance defaults when optional fields are omitted', () => {
    expect(appearanceOf(ROSTER[0])).toEqual({ skora: 1, wlosy: 0, wzrost: 'sredni' });
  });
});
