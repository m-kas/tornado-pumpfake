/**
 * Headless match replay from seed + play log.
 */

import { ROSTER } from '../data/roster';
import { createMatchRun } from './createMatch';
import type { GameModeId } from './modes';
import type { PlayerInput } from './possession';
import { decodeRunLog, type RunLogCode } from './runLog';
import { createSteppedRun } from './steppedRun';

export type ReplayRunInput = {
  seed: number;
  modeId: string;
  playerId: string;
  log: string;
  endAt: number;
};

export type ReplayRunResult = {
  score: number;
  level: number;
  gameOver: boolean;
};

const INPUT_FOR: Record<Exclude<RunLogCode, 'B'>, PlayerInput> = {
  C: 'crossover',
  F: 'fake',
  D: 'drive',
  S: 'shootStart',
  R: 'shootRelease',
};

function isModeId(id: string): id is GameModeId {
  return id === 'classic' || id === 'coach';
}

export function replayRun(input: ReplayRunInput): ReplayRunResult | null {
  try {
    if (!input || typeof input !== 'object') return null;
    const seed = input.seed;
    const modeId = input.modeId;
    const playerId = input.playerId;
    const endAtRaw = input.endAt;
    if (!Number.isFinite(seed) || !Number.isFinite(endAtRaw) || endAtRaw < 0) return null;
    if (typeof modeId !== 'string' || !isModeId(modeId)) return null;
    if (typeof playerId !== 'string' || !ROSTER.some((player) => player.id === playerId)) {
      return null;
    }

    const entries = decodeRunLog(input.log);
    if (!entries) return null;

    const endAt = Math.round(endAtRaw);
    if (entries.length > 0 && entries[entries.length - 1]!.at > endAt) return null;

    const stepped = createSteppedRun(
      createMatchRun({ seed, modeId, playerId }),
      { log: false },
    );
    stepped.advance(0);

    for (const entry of entries) {
      if (entry.code === 'B') stepped.dismissBanner(entry.at);
      else stepped.input(INPUT_FOR[entry.code], entry.at);
    }
    if (stepped.lastTime() < endAt) stepped.advance(endAt);

    const snap = stepped.snapshot();
    return { score: snap.score, level: snap.level, gameOver: snap.gameOver };
  } catch {
    return null;
  }
}
