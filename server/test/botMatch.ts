/** Headless bot used by server tests and the smoke script. Not a copy of replay. */

import { CONFIG } from '../../src/config';
import { createMatchRun } from '../../src/logic/createMatch';
import type { GameModeId } from '../../src/logic/modes';
import type { PlayerInput } from '../../src/logic/possession';
import { createRng } from '../../src/logic/rng';
import { createSteppedRun } from '../../src/logic/steppedRun';

export type PlayedMatch = {
  seed: number;
  modeId: GameModeId;
  playerId: string;
  log: string;
  endAt: number;
  score: number;
  level: number;
};

const MATCH_CAP_MS = 90_000;
const BANNER_WAIT_MS = 503;

export function playLoggedMatch(
  seed: number,
  modeId: GameModeId,
  playerId: string,
): PlayedMatch {
  const stepped = createSteppedRun(createMatchRun({ seed, modeId, playerId }));
  stepped.advance(0);
  const rng = createRng((seed ^ 0x51f2c3d) >>> 0);
  let t = 0;
  let releaseAt: number | null = null;
  let dismissAt: number | null =
    stepped.snapshot().phase === 'banner' ? BANNER_WAIT_MS : null;
  const offGrid = (base: number) => base + 1 + (seed % 7);

  while (t < MATCH_CAP_MS && !stepped.snapshot().gameOver) {
    t += CONFIG.logicStepMs;
    if (t > MATCH_CAP_MS) t = MATCH_CAP_MS;
    stepped.advance(t);
    const snap = stepped.snapshot();

    if (snap.phase === 'banner') {
      if (dismissAt === null) dismissAt = t + BANNER_WAIT_MS;
      if (t >= dismissAt) {
        stepped.dismissBanner(offGrid(t));
        dismissAt = null;
      }
      continue;
    }

    if (snap.phase === 'charging' && releaseAt !== null && t >= releaseAt) {
      stepped.input('shootRelease', offGrid(t));
      releaseAt = null;
      continue;
    }

    if (snap.phase !== 'idle') continue;
    if (!rng.chance(0.14)) continue;

    const at = offGrid(t);
    const roll = rng.int(0, 3);
    const tap = (event: PlayerInput) => {
      stepped.input(event, at);
    };
    if (roll === 0) tap('fake');
    else if (roll === 1) tap('crossover');
    else if (roll === 2) tap('drive');
    else {
      tap('shootStart');
      releaseAt = at + 180 + rng.int(0, 420);
    }
  }

  const endAt = Math.max(stepped.lastTime(), t);
  if (stepped.lastTime() < endAt) stepped.advance(endAt);
  const snap = stepped.snapshot();
  return {
    seed,
    modeId,
    playerId,
    log: stepped.log(),
    endAt,
    score: snap.score,
    level: snap.level,
  };
}

export function playScoringMatch(
  seed: number,
  modeId: GameModeId,
  playerId: string,
): PlayedMatch {
  for (let i = 0; i < 40; i += 1) {
    const played = playLoggedMatch((seed + i * 17) >>> 0, modeId, playerId);
    if (played.score > 0) return played;
  }
  throw new Error('bot did not score');
}
