/**
 * Shared match factory for GameScene and replayRun so ranking settings cannot drift.
 */

import { ROSTER } from '../data/roster';
import { createDualRng } from './dualRng';
import { modeById, type GameModeId } from './modes';
import { createRun, type Run } from './possession';

export type CreateMatchOptions = {
  seed: number;
  modeId: GameModeId | string;
  playerId: string;
  startLevel?: number;
  wouldBeatHighScore?: (score: number) => boolean;
};

export function createMatchRun(opts: CreateMatchOptions): Run {
  const seed = opts.seed >>> 0;
  const dual = createDualRng(seed);
  return createRun({
    mode: modeById(opts.modeId),
    planRng: dual.planRng,
    actionRng: dual.actionRng,
    seed,
    playerId: opts.playerId,
    roster: ROSTER,
    startLevel: opts.startLevel,
    wouldBeatHighScore: opts.wouldBeatHighScore ?? (() => false),
  });
}
