import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { createDualRng } from './dualRng';
import { DEFAULT_MODE } from './modes';
import { createRun, holdMsForZone } from './possession';

describe('possession run', () => {
  it('runs a tutor possession: shoot green → score, no life loss on miss path setup', () => {
    const dual = createDualRng(11);
    const run = createRun({
      mode: DEFAULT_MODE,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 11,
    });
    run.advance(0);

    const hold = holdMsForZone('green', run.snapshot().greenWidth, dual.actionRng);
    run.input('shootStart', 100);
    let t = 100;
    while (t < 100 + hold) {
      t += 16;
      run.advance(t);
    }
    run.input('shootRelease', 100 + hold);

    // Drain flight + restart.
    for (let i = 0; i < 200; i += 1) {
      t += 16;
      run.advance(t);
      if (run.snapshot().phase === 'idle' && run.snapshot().score > 0) break;
    }

    expect(run.snapshot().score).toBeGreaterThan(0);
    expect(run.snapshot().lives).toBe(DEFAULT_MODE.startingLives);
  });

  it('holdMsForZone lands in the requested band', () => {
    const dual = createDualRng(3);
    const greenWidth = 0.2;
    for (let i = 0; i < 20; i += 1) {
      const ms = holdMsForZone('green', greenWidth, dual.actionRng);
      const fill = ms / CONFIG.shotMeterMs;
      expect(fill).toBeGreaterThanOrEqual(CONFIG.shotZones.greenStart - 0.001);
      expect(fill).toBeLessThanOrEqual(CONFIG.shotZones.greenStart + greenWidth + 0.001);
    }
  });
});
