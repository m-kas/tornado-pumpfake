import { createRng, type Rng } from './rng';

/**
 * Two independent streams from one seed.
 * planRng — possession start side, MONEY BALL, later defender roster order.
 * actionRng — fake bite, block, make, lean rolls.
 *
 * Same seed + different player actions still share the same plan stream outcomes.
 */
export type DualRng = {
  seed: number;
  planRng: Rng;
  actionRng: Rng;
};

export function createDualRng(seed: number): DualRng {
  const s = seed >>> 0;
  return {
    seed: s,
    planRng: createRng(s),
    // Fixed xor mix so plan and action never share the same mulberry state.
    actionRng: createRng((s ^ 0x9e3779b9) >>> 0),
  };
}
