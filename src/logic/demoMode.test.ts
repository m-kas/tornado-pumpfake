import { describe, expect, it } from 'vitest';
import { createDemoGameMode, pickDemoLevel } from './demoMode';
import { createDualRng } from './dualRng';
import { createRun } from './possession';
import { ROSTER } from '../data/roster';
import { updatePlayerRecord, loadRecords, getPlayerRecord } from '../storage';
import { DEFAULT_MODE } from './modes';

const mem = new Map<string, string>();

describe('demo mode', () => {
  it('picks levels 4–6', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 40; i += 1) {
      seen.add(pickDemoLevel(() => Math.random()));
    }
    for (const level of seen) {
      expect(level).toBeGreaterThanOrEqual(4);
      expect(level).toBeLessThanOrEqual(6);
    }
  });

  it('uses an 8s action clock in attract mode', () => {
    const mode = createDemoGameMode(5);
    expect(mode.levelTuning(5).actionClockMs).toBe(8000);
  });

  it('never ends and never writes records when the scene skips storage', () => {
    mem.clear();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => mem.get(k) ?? null,
        setItem: (k: string, v: string) => {
          mem.set(k, v);
        },
        removeItem: (k: string) => {
          mem.delete(k);
        },
      },
    });

    updatePlayerRecord(DEFAULT_MODE.id, 'leon-k7', 10, 2);
    const before = JSON.stringify(loadRecords());

    const seed = 99;
    const dual = createDualRng(seed);
    const run = createRun({
      mode: createDemoGameMode(5),
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed,
      playerId: ROSTER[0]!.id,
      roster: ROSTER,
      startLevel: 5,
      wouldBeatHighScore: () => false,
    });
    let t = 0;
    for (const e of run.advance(0)) void e;
    for (let i = 0; i < 200; i += 1) {
      t += 16;
      for (const e of run.advance(t)) void e;
      expect(run.snapshot().gameOver).toBe(false);
    }
    // Demo scene must not call updatePlayerRecord — storage unchanged here.
    expect(JSON.stringify(loadRecords())).toBe(before);
    expect(getPlayerRecord(DEFAULT_MODE.id, 'leon-k7').highScore).toBe(10);
  });
});
