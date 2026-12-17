import { describe, expect, it } from 'vitest';
import { ROSTER, type RosterPlayer } from '../data/roster';
import { createRng } from './rng';
import { buildDefenderOrder } from './defenderOrder';

const tiny: RosterPlayer[] = [
  { id: 'a', nr: 1, nazwa: 'A A.' },
  { id: 'b', nr: 2, nazwa: 'B B.' },
  { id: 'c', nr: 3, nazwa: 'C C.' },
];

describe('buildDefenderOrder', () => {
  it('is the same order for the same seed and never picks the player', () => {
    const a = buildDefenderOrder(createRng(11), ROSTER, 'leon-k7', 20);
    const b = buildDefenderOrder(createRng(11), ROSTER, 'leon-k7', 20);
    expect(a).toEqual(b);
    expect(a).not.toContain('leon-k7');
  });

  it('uses everyone else once before repeating', () => {
    const pool = tiny.length - 1;
    const order = buildDefenderOrder(createRng(5), tiny, 'a', pool * 2);
    const first = order.slice(0, pool);
    const second = order.slice(pool);
    expect(new Set(first)).toEqual(new Set(['b', 'c']));
    expect(new Set(second)).toEqual(new Set(['b', 'c']));
    expect(first[0]).not.toBe(undefined);
    expect(order).not.toContain('a');
  });

  it('falls back to RYWAL when the roster has fewer than two players', () => {
    const solo: RosterPlayer[] = [{ id: 'a', nr: 1, nazwa: 'A A.' }];
    expect(buildDefenderOrder(createRng(1), solo, 'a', 3)).toEqual(['rywal', 'rywal', 'rywal']);
    expect(buildDefenderOrder(createRng(1), [], 'a', 2)).toEqual(['rywal', 'rywal']);
  });
});
