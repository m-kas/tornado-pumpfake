import { describe, expect, it } from 'vitest';
import { ROSTER } from '../data/roster';
import { createDemoGameMode } from './demoMode';
import { createDualRng } from './dualRng';
import {
  DEMO_PLAYBOOK,
  GOOD_SKILL,
  GOOD_ZONE_MIX,
  goodBotPossession,
  pickOpening,
  setActiveTreeSkill,
  simulateDemoDirector,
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

describe('demo director', () => {
  it('exposes a showcase playbook with ankle and shot finishes', () => {
    expect(DEMO_PLAYBOOK).toContain('ankle_combo');
    expect(DEMO_PLAYBOOK).toContain('fake_shot');
    expect(DEMO_PLAYBOOK).toContain('cross_drive');
    expect(DEMO_PLAYBOOK).toContain('cross_shot_close');
  });

  it('60s seeded sim finishes ≥8 possessions with ≥3 SWISH, ≥1 ANKLE, ≤2 blocks', () => {
    // Fixed seed chosen so the director playbook hits ankle + green swishes.
    const result = simulateDemoDirector(20261218, 60_000, 5);
    expect(result.possessions).toBeGreaterThanOrEqual(8);
    expect(result.swish).toBeGreaterThanOrEqual(3);
    expect(result.ankle).toBeGreaterThanOrEqual(1);
    expect(result.blocks).toBeLessThanOrEqual(2);
  });
});
