/** Possession journal: player actions + defender state changes with timestamps. */

export type Side = 'left' | 'right';

export type PlayerAction = 'fake' | 'crossover' | 'drive' | 'shoot';

export type DefenderStateName =
  | 'GOTOWY'
  | 'PRZESUWA_SIE'
  | 'W_POWIETRZU'
  | 'WYCHYLONY'
  | 'ZACHWIANY';

export type PossessionLogEntry =
  | { kind: 'action'; at: number; action: PlayerAction }
  | { kind: 'defender'; at: number; state: DefenderStateName; side: Side };

export type PossessionLog = PossessionLogEntry[];

export type OpeningAction = 'fake' | 'crossover' | 'combo' | 'none';
export type FinishingAction = 'shoot' | 'drive' | 'none';

export type ScoringMethod = {
  opening: OpeningAction;
  finishing: FinishingAction;
};

export function createPossessionLog(): PossessionLog {
  return [];
}

export function logAction(log: PossessionLog, at: number, action: PlayerAction): void {
  log.push({ kind: 'action', at, action });
}

export function logDefenderState(
  log: PossessionLog,
  at: number,
  state: DefenderStateName,
  side: Side,
): void {
  log.push({ kind: 'defender', at, state, side });
}

/** Trailing consecutive fakes already in the log (before a new fake is appended). */
export function consecutiveFakes(log: PossessionLog): number {
  return consecutiveTrailing(log, 'fake');
}

/** Trailing consecutive crossovers already in the log. */
export function consecutiveCrossovers(log: PossessionLog): number {
  return consecutiveTrailing(log, 'crossover');
}

function consecutiveTrailing(log: PossessionLog, action: PlayerAction): number {
  let count = 0;
  for (let i = log.length - 1; i >= 0; i -= 1) {
    const entry = log[i];
    if (entry.kind !== 'action') continue;
    if (entry.action !== action) break;
    count += 1;
  }
  return count;
}

/**
 * How points were set up this possession: opening move(s) + finish.
 * Used later for coach "rozgryzł cię"; stage 2 ships the pure helper + tests.
 */
export function methodKey(method: ScoringMethod): string {
  return `${method.opening}+${method.finishing}`;
}

export function scoringMethod(log: PossessionLog): ScoringMethod {
  const actions = log.filter((e): e is Extract<PossessionLogEntry, { kind: 'action' }> => e.kind === 'action');
  if (actions.length === 0) {
    return { opening: 'none', finishing: 'none' };
  }

  const last = actions[actions.length - 1];
  const finishing: FinishingAction =
    last.action === 'shoot' || last.action === 'drive' ? last.action : 'none';

  const setup = finishing === 'none' ? actions : actions.slice(0, -1);
  const hadFake = setup.some((a) => a.action === 'fake');
  const hadCross = setup.some((a) => a.action === 'crossover');

  let opening: OpeningAction = 'none';
  if (hadFake && hadCross) opening = 'combo';
  else if (hadFake) opening = 'fake';
  else if (hadCross) opening = 'crossover';

  return { opening, finishing };
}
