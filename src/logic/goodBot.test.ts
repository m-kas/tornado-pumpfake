import { describe, expect, it } from 'vitest';
import { ROSTER } from '../data/roster';
import { createDemoGameMode } from './demoMode';
import { createDualRng } from './dualRng';
import {
  GOOD_SKILL,
  GOOD_ZONE_MIX,
  goodBotPossession,
  pickOpening,
  setActiveTreeSkill,
} from './goodBot';
import { createRun } from './possession';
import { createRng } from './rng';

describe('goodBotPossession', () => {
  it('is deterministic for the same seed', () => {
    setActiveTreeSkill(GOOD_SKILL);

    const runOnce = (seed: number) => {
      const dual = createDualRng(seed);
      const run = createRun({
        mode: createDemoGameMode(5),
        planRng: dual.planRng,
        actionRng: dual.actionRng,
        seed,
        playerId: ROSTER[0]!.id,
        roster: ROSTER,
        startLevel: 5,
      });
      let t = 0;
      for (const e of run.advance(0)) void e;
      // Dismiss any start banner from startLevel > 1.
      if (run.snapshot().phase === 'banner') {
        for (const e of run.dismissBanner(t)) void e;
      }
      const step = goodBotPossession(run, dual.actionRng, GOOD_ZONE_MIX, t, []);
      return `${step.opening}:${step.finish}:${run.snapshot().score}:${run.snapshot().phase}`;
    };

    expect(runOnce(4242)).toBe(runOnce(4242));
    expect(runOnce(7)).toBe(runOnce(7));
  });

  it('pickOpening avoids repeating the same opener twice', () => {
    const rng = createRng(1);
    expect(pickOpening(['fake', 'fake'], rng, null)).toBe('crossover');
    expect(pickOpening(['crossover', 'crossover'], rng, null)).toBe('fake');
  });
});
