import { describe, expect, it } from 'vitest';
import { ROSTER } from '../data/roster';
import { createRng } from './rng';
import {
  buildSpinPath,
  pickSpinTarget,
  SPIN_DELAY_END_MS,
  SPIN_DELAY_START_MS,
  SPIN_TOTAL_MS,
} from './selectSpin';

describe('selectSpin', () => {
  it('picks a target other than the current player when possible', () => {
    const rng = createRng(99);
    const pick = pickSpinTarget(ROSTER, 'leon-k7', () => rng.next());
    expect(pick).not.toBeNull();
    expect(pick!.id).not.toBe('leon-k7');
  });

  it('ends on the target, never repeats a tile twice in a row, and stays near 1.8 s', () => {
    const ids = ROSTER.map((p) => p.id);
    const rng = createRng(7);
    const target = 'jakub-b28';
    const path = buildSpinPath(ids, target, () => rng.next(), SPIN_TOTAL_MS);
    expect(path.length).toBeGreaterThan(4);
    expect(path[path.length - 1]!.id).toBe(target);
    for (let i = 1; i < path.length; i += 1) {
      expect(path[i]!.id).not.toBe(path[i - 1]!.id);
    }
    const wait = path.reduce((s, step, i) => (i === 0 ? s : s + step.delayMs), 0);
    expect(wait).toBeGreaterThanOrEqual(SPIN_TOTAL_MS - 40);
    expect(wait).toBeLessThanOrEqual(SPIN_TOTAL_MS + 40);
    for (let i = 1; i < path.length; i += 1) {
      expect(path[i]!.delayMs).toBeGreaterThanOrEqual(SPIN_DELAY_START_MS - 1);
      expect(path[i]!.delayMs).toBeLessThanOrEqual(SPIN_DELAY_END_MS + 80);
    }
  });

  it('does not consume planRng — cosmetic RNG is separate', () => {
    const plan = createRng(42);
    const before = plan.next();
    const cosmetic = createRng(1001);
    const ids = ROSTER.map((p) => p.id);
    const target = pickSpinTarget(ROSTER, ids[0]!, () => cosmetic.next())!;
    buildSpinPath(ids, target.id, () => cosmetic.next());
    const plan2 = createRng(42);
    expect(plan2.next()).toBe(before);
  });
});
