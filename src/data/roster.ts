/** One line per teammate. Ids stay forever; a rename is an alias below. Numbers and labels can change. */

export type SkinTone = 0 | 1 | 2 | 3;
export type HairColor = 0 | 1 | 2 | 3 | 4;
export type HeightId = 'niski' | 'sredni' | 'wysoki';

export type RosterPlayer = {
  id: string;
  nr: number;
  /** Display name, max 14 characters, uppercase. */
  nazwa: string;
  skora?: SkinTone;
  wlosy?: HairColor;
  wzrost?: HeightId;
};

export const DEFAULT_SKIN: SkinTone = 1;
export const DEFAULT_HAIR: HairColor = 0;
export const DEFAULT_HEIGHT: HeightId = 'sredni';

/**
 * Previous ids that saved records and the last selection still use.
 * The value is the id on the roster today.
 */
export const PLAYER_ID_ALIASES: Readonly<Record<string, string>> = {
  'maksymilian-c99': 'maks-c99',
};

/** Follow aliases, including a chain. A cycle returns the id that started it. */
export function canonicalPlayerId(id: string): string {
  let current = id;
  const seen = new Set<string>();
  while (!seen.has(current)) {
    const next = PLAYER_ID_ALIASES[current];
    if (!next || next === current) return current;
    seen.add(current);
    current = next;
  }
  return id;
}

/** Shown when the roster has fewer than two players. */
export const GENERIC_RIVAL_ID = 'rywal';

export const GENERIC_RIVAL: RosterPlayer = {
  id: GENERIC_RIVAL_ID,
  nr: 0,
  nazwa: 'RYWAL',
};

/** Sorted by jersey number. Two JAKUB K. entries are different people (nr 33 and 77). */
export const ROSTER: readonly RosterPlayer[] = [
  { id: 'leon-k7', nr: 7, nazwa: 'LEON K.' },
  { id: 'hubert-r8', nr: 8, nazwa: 'HUBERT R.' },
  { id: 'jan-k11', nr: 11, nazwa: 'JAN K.' },
  { id: 'oskar-s14', nr: 14, nazwa: 'OSKAR Ś.' },
  { id: 'nikodem-l15', nr: 15, nazwa: 'NIKODEM Ł.' },
  { id: 'maciej-m18', nr: 18, nazwa: 'MACIEJ M.' },
  { id: 'oliwier-k23', nr: 23, nazwa: 'OLIWIER K.' },
  { id: 'jakub-b28', nr: 28, nazwa: 'JAKUB B.' },
  { id: 'filip-k29', nr: 29, nazwa: 'FILIP K.' },
  { id: 'jakub-k33', nr: 33, nazwa: 'JAKUB K.' },
  { id: 'kacper-p69', nr: 69, nazwa: 'KACPER P.' },
  { id: 'jakub-k77', nr: 77, nazwa: 'JAKUB K.' },
  { id: 'petro-k87', nr: 87, nazwa: 'PETRO K.' },
  { id: 'maks-c99', nr: 99, nazwa: 'MAKS C.' },
];

export function appearanceOf(player: RosterPlayer): {
  skora: SkinTone;
  wlosy: HairColor;
  wzrost: HeightId;
} {
  return {
    skora: player.skora ?? DEFAULT_SKIN,
    wlosy: player.wlosy ?? DEFAULT_HAIR,
    wzrost: player.wzrost ?? DEFAULT_HEIGHT,
  };
}

export function playerById(
  id: string,
  roster: readonly RosterPlayer[] = ROSTER,
): RosterPlayer | undefined {
  if (id === GENERIC_RIVAL_ID) return GENERIC_RIVAL;
  return roster.find((player) => player.id === id);
}

/** Number stays next to the name so the two JAKUB K. entries stay distinct. */
export function playerTag(player: Pick<RosterPlayer, 'id' | 'nr' | 'nazwa'> | null | undefined): string {
  if (!player) return '';
  if (player.id === GENERIC_RIVAL_ID || player.nr <= 0) return player.nazwa;
  return `#${player.nr} ${player.nazwa}`;
}

export function jerseyNumber(player: Pick<RosterPlayer, 'nr'> | null | undefined): string {
  if (!player || player.nr <= 0) return '';
  return String(player.nr);
}

/** LOSUJ: anyone but the highlighted player. A one-person list stays put. */
export function pickOtherPlayer(
  roster: readonly RosterPlayer[],
  currentId: string,
  random: () => number = Math.random,
): RosterPlayer | null {
  if (roster.length === 0) return null;
  const others = roster.filter((player) => player.id !== currentId);
  const pool = others.length > 0 ? others : roster;
  const index = Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)));
  return pool[index] ?? null;
}
