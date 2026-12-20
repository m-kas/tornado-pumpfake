/** Coach LED shouts. Cosmetic RNG only — never planRng or actionRng. */

export type CoachShoutKind =
  | 'start'
  | 'block'
  | 'fooled'
  | 'read'
  | 'make'
  | 'miss'
  | 'foul'
  | 'clock'
  | 'life';

export type CoachShoutLists = Record<CoachShoutKind, readonly string[]>;

export type CoachShoutGate = {
  lastAt: number;
};

export function createCoachShoutGate(): CoachShoutGate {
  return { lastAt: Number.NEGATIVE_INFINITY };
}

/** True when a shout may fire (at most one every `gapMs`). */
export function coachShoutDue(gate: CoachShoutGate, now: number, gapMs: number): boolean {
  return now - gate.lastAt >= gapMs;
}

export function pickCoachShout(
  lists: CoachShoutLists,
  kind: CoachShoutKind,
  random: () => number,
): string | null {
  const list = lists[kind];
  if (!list || list.length === 0) return null;
  const index = Math.min(list.length - 1, Math.max(0, Math.floor(random() * list.length)));
  return list[index] ?? null;
}

export function allCoachShouts(lists: CoachShoutLists): string[] {
  return (Object.keys(lists) as CoachShoutKind[]).flatMap((kind) => [...lists[kind]]);
}

/** Map a finished possession / read onto a shout kind. Null = stay quiet. */
export function coachShoutKindFor(event: {
  type: string;
  made?: boolean;
  kind?: string;
  blocked?: boolean;
}): CoachShoutKind | null {
  if (event.type === 'possession_start') return 'start';
  if (event.type === 'blocked' || event.blocked) return 'block';
  if (event.type === 'fake_bitten') return 'fooled';
  if (event.type === 'method_read') return 'read';
  if (event.type === 'turnover') return 'foul';
  if (event.type === 'life_lost') {
    return null; // cause-specific mapping lives in the caller
  }
  if (event.type === 'shot_resolved') {
    if (event.blocked) return 'block';
    if (event.made && event.kind === 'swish') return null;
    if (event.made) return 'make';
    return 'miss';
  }
  return null;
}
