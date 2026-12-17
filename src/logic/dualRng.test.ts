import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { createDualRng } from './dualRng';

describe('dualRng plan stream', () => {
  it('keeps start sides and money balls identical across different action sequences', () => {
    const seed = 424242;

    const planA: Array<{ side: 'left' | 'right'; money: boolean }> = [];
    const planB: Array<{ side: 'left' | 'right'; money: boolean }> = [];

    const dualA = createDualRng(seed);
    const dualB = createDualRng(seed);

    for (let i = 0; i < 20; i += 1) {
      planA.push({
        side: dualA.planRng.chance(0.5) ? 'left' : 'right',
        money: dualA.planRng.chance(CONFIG.moneyBallChance),
      });
      // Burn a varying number of action rolls between possessions.
      for (let j = 0; j < (i % 5) + 1; j += 1) {
        dualA.actionRng.next();
      }

      planB.push({
        side: dualB.planRng.chance(0.5) ? 'left' : 'right',
        money: dualB.planRng.chance(CONFIG.moneyBallChance),
      });
      for (let j = 0; j < 8; j += 1) {
        dualB.actionRng.chance(0.5);
      }
    }

    expect(planA).toEqual(planB);
  });

  it('gives different plan and action streams from the same seed', () => {
    const dual = createDualRng(99);
    const plan = Array.from({ length: 8 }, () => dual.planRng.next());
    const dual2 = createDualRng(99);
    const action = Array.from({ length: 8 }, () => dual2.actionRng.next());
    expect(plan).not.toEqual(action);
  });
});
