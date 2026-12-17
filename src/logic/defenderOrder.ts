/**
 * Defender roster order from planRng.
 * Drawn once up front (and extended in fixed chunks) so possession side / MONEY BALL
 * rolls stay independent of how the player actually plays.
 */

import {
  GENERIC_RIVAL_ID,
  type RosterPlayer,
} from '../data/roster';
import type { Rng } from './rng';

function shuffleIds(rng: Rng, ids: readonly string[]): string[] {
  const bag = [...ids];
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = rng.int(0, i);
    const swap = bag[i];
    bag[i] = bag[j];
    bag[j] = swap;
  }
  return bag;
}

/**
 * Ids of defenders for upcoming levels (index 0 = level 2).
 * No repeat until everyone else has played, then a new shuffle.
 * Roster shorter than 2 players → generic RYWAL every level.
 */
export function buildDefenderOrder(
  rng: Rng,
  roster: readonly RosterPlayer[],
  playerId: string,
  count: number,
): string[] {
  const n = Math.max(0, Math.floor(count));
  if (n === 0) return [];
  if (roster.length < 2) {
    return Array.from({ length: n }, () => GENERIC_RIVAL_ID);
  }
  const pool = roster.filter((player) => player.id !== playerId).map((player) => player.id);
  if (pool.length === 0) {
    return Array.from({ length: n }, () => GENERIC_RIVAL_ID);
  }
  const order: string[] = [];
  let bag: string[] = [];
  while (order.length < n) {
    if (bag.length === 0) bag = shuffleIds(rng, pool);
    const next = bag.pop();
    if (next) order.push(next);
  }
  return order;
}
