import { describe, expect, it } from 'vitest';
import { ROSTER } from '../data/roster';
import { createDualRng } from './dualRng';
import { buildDefenderOrder } from './defenderOrder';
import { createRun } from './possession';
import { DEFAULT_MODE } from './modes';
import { parseSeedDecimal } from './rng';
import { seedFromUrl } from './seedFromUrl';
import {
  firstDefenderId,
  selectPlayerLabel,
  selectRecordLine,
  vsRivalryLine,
} from './vsRival';

describe('vsRival', () => {
  it('matches level-2 defender from createRun for the same seed', () => {
    const seed = 0xdecafbad;
    const playerId = 'leon-k7';
    const vsId = firstDefenderId(seed, playerId);

    const dual = createDualRng(seed);
    const order = buildDefenderOrder(dual.planRng, ROSTER, playerId, 8);
    expect(vsId).toBe(order[0]);

    const runDual = createDualRng(seed);
    const run = createRun({
      mode: DEFAULT_MODE,
      planRng: runDual.planRng,
      actionRng: runDual.actionRng,
      seed,
      playerId,
      roster: ROSTER,
      startLevel: 2,
    });
    const snap = run.snapshot();
    expect(snap.opponent?.id).toBe(vsId);
  });

  it('honours ?seed= the same way GameScene would', () => {
    const seed = parseSeedDecimal('12345');
    expect(seed).toBe(12345);
    expect(seedFromUrl('?seed=12345')).toBe(12345);
    const a = firstDefenderId(12345, 'jakub-b28');
    const b = firstDefenderId(seedFromUrl('?seed=12345'), 'jakub-b28');
    expect(a).toBe(b);
    expect(a).not.toBe('jakub-b28');
  });

  it('formats plaque and rivalry lines', () => {
    expect(selectPlayerLabel(ROSTER[0]!)).toBe('#7 LEON K.');
    expect(selectRecordLine({ highScore: 0, bestLevel: 0, gamesPlayed: 0 })).toBe(
      'JESZCZE NIE GRAŁ',
    );
    expect(
      selectRecordLine({ highScore: 87, bestLevel: 6, gamesPlayed: 12 }),
    ).toBe('REKORD 87 · POZ 6 · MECZE 12');
    expect(vsRivalryLine(null)).toBeNull();
    expect(vsRivalryLine({ points: 0, blocks: 0, turnovers: 1 })).toBeNull();
    expect(vsRivalryLine({ points: 42, blocks: 3, turnovers: 0 })).toBe(
      'TWOJE PKT NA NIM: 42 · BLOKI: 3',
    );
  });
});
