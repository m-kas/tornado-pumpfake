/**
 * First VS rival = level-2 defender for a run seed (Etap 8b).
 * Mirrors createRun's planRng prefix via buildDefenderOrder.
 */

import {
  GENERIC_RIVAL_ID,
  playerById,
  playerTag,
  ROSTER,
  type RosterPlayer,
} from '../data/roster';
import { buildDefenderOrder } from './defenderOrder';
import { createDualRng } from './dualRng';
import type { RivalryStat } from './runStats';

/** Defender id that appears on level 2 for this seed + attacker. */
export function firstDefenderId(
  seed: number,
  playerId: string,
  roster: readonly RosterPlayer[] = ROSTER,
): string {
  const { planRng } = createDualRng(seed);
  const order = buildDefenderOrder(planRng, roster, playerId, 1);
  return order[0] ?? GENERIC_RIVAL_ID;
}

export function firstDefenderPlayer(
  seed: number,
  playerId: string,
  roster: readonly RosterPlayer[] = ROSTER,
): RosterPlayer {
  const id = firstDefenderId(seed, playerId, roster);
  return playerById(id, roster) ?? playerById(GENERIC_RIVAL_ID, roster)!;
}

/** Plaque / VS name line: “#7 LEON K.” */
export function selectPlayerLabel(
  player: Pick<RosterPlayer, 'id' | 'nr' | 'nazwa'>,
): string {
  return playerTag(player);
}

/** Stage meta under the name. */
export function selectRecordLine(record: {
  highScore: number;
  bestLevel: number;
  gamesPlayed: number;
}): string {
  if (record.gamesPlayed <= 0) return 'JESZCZE NIE GRAŁ';
  return `REKORD ${record.highScore} · POZ ${record.bestLevel} · MECZE ${record.gamesPlayed}`;
}

/** Coach-mode record under the name plate. */
export function selectCoachRecordLine(record: {
  highScore: number;
  bestLevel: number;
  gamesPlayed: number;
}): string {
  if (record.gamesPlayed <= 0) return 'TRENER: BRAK GIER';
  return `TRENER: ${record.highScore} PKT · POZ ${record.bestLevel}`;
}

/** Optional rivalry caption under the first defender. */
export function vsRivalryLine(stat: RivalryStat | undefined | null): string | null {
  if (!stat) return null;
  if (stat.points <= 0 && stat.blocks <= 0) return null;
  return `TWOJE PKT NA NIM: ${stat.points} · BLOKI: ${stat.blocks}`;
}
