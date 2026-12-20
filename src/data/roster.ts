/** One line per teammate. Ids stay forever; numbers and labels can change. */

export type SkinTone = 0 | 1 | 2 | 3;
export type HairColor = 0 | 1 | 2 | 3 | 4;
export type HeightId = 'niski' | 'sredni' | 'wysoki';
/** Hairstyle. Default short hair, same drawing as before Etap 8g. */
export type Hairstyle = 'krotkie' | 'jez' | 'krecone' | 'opaska';
/** Shooting hand. Default right; left mirrors attacker frames. */
export type HandId = 'prawa' | 'lewa';

export type JerseyNr = number | string;

export type RosterPlayer = {
  id: string;
  nr: JerseyNr;
  /** Display name, max 14 characters, uppercase. */
  nazwa: string;
  skora?: SkinTone;
  wlosy?: HairColor;
  wzrost?: HeightId;
  fryzura?: Hairstyle;
  reka?: HandId;
  /** Pixel body height when it is not one of the three roster bands. */
  wzrostPx?: number;
};

export const COACH_ID = 'trener';
export const COACH_HEIGHT_PX = 30;

/** Coach is not on the player list. Number stays text so "00" keeps both digits. */
export const COACH: RosterPlayer = {
  id: COACH_ID,
  nr: '00',
  nazwa: 'CEZARY P.',
  skora: 1,
  wlosy: 0,
  fryzura: 'krotkie',
  wzrostPx: COACH_HEIGHT_PX,
};

export const DEFAULT_SKIN: SkinTone = 1;
export const DEFAULT_HAIR: HairColor = 0;
export const DEFAULT_HEIGHT: HeightId = 'sredni';
export const DEFAULT_HAIRSTYLE: Hairstyle = 'krotkie';
export const DEFAULT_HAND: HandId = 'prawa';

/** Shown when the roster has fewer than two players. */
export const GENERIC_RIVAL_ID = 'rywal';

export const GENERIC_RIVAL: RosterPlayer = {
  id: GENERIC_RIVAL_ID,
  nr: 0,
  nazwa: 'RYWAL',
};

/** Sorted by jersey number. Two JAKUB K. entries are different people (nr 33 and 77). */
export const ROSTER: readonly RosterPlayer[] = [
  { id: 'leon-k7', nr: 7, nazwa: 'LEON K.', skora: 1, wlosy: 2, wzrost: 'sredni', fryzura: 'krotkie' },
  { id: 'hubert-r8', nr: 8, nazwa: 'HUBERT R.', skora: 1, wlosy: 2, wzrost: 'sredni', fryzura: 'krotkie' },
  { id: 'jan-k11', nr: 11, nazwa: 'JAN K.', skora: 0, wlosy: 3, wzrost: 'wysoki' },
  { id: 'oskar-s14', nr: 14, nazwa: 'OSKAR Ś.', skora: 1, wlosy: 2, wzrost: 'sredni', fryzura: 'krecone' },
  { id: 'nikodem-l15', nr: 15, nazwa: 'NIKODEM Ł.', skora: 1, wlosy: 2, wzrost: 'wysoki', fryzura: 'opaska' },
  { id: 'maciej-m18', nr: 18, nazwa: 'MACIEJ M.', skora: 1, wlosy: 1, wzrost: 'niski', fryzura: 'jez' },
  { id: 'oliwier-k23', nr: 23, nazwa: 'OLIWIER K.', skora: 1, wlosy: 2, wzrost: 'sredni' },
  { id: 'jakub-b28', nr: 28, nazwa: 'JAKUB B.', skora: 1, wlosy: 0, wzrost: 'niski' },
  { id: 'filip-k29', nr: 29, nazwa: 'FILIP K.', skora: 0, wlosy: 4, wzrost: 'niski', fryzura: 'krecone' },
  { id: 'jakub-k33', nr: 33, nazwa: 'JAKUB K.', skora: 1, wlosy: 1 },
  { id: 'kacper-p69', nr: 69, nazwa: 'KACPER P.', skora: 1, wlosy: 1, wzrost: 'niski' },
  { id: 'jakub-k77', nr: 77, nazwa: 'JAKUB K.', skora: 2, wlosy: 1, wzrost: 'wysoki', fryzura: 'opaska' },
  { id: 'petro-k87', nr: 87, nazwa: 'PETRO K.', skora: 2, wlosy: 0, wzrost: 'wysoki' },
  { id: 'maksymilian-c99', nr: 99, nazwa: 'MAKS C.', skora: 2, wlosy: 1, wzrost: 'wysoki' },
];

export function appearanceOf(player: RosterPlayer): {
  skora: SkinTone;
  wlosy: HairColor;
  wzrost: HeightId;
  fryzura: Hairstyle;
} {
  return {
    skora: player.skora ?? DEFAULT_SKIN,
    wlosy: player.wlosy ?? DEFAULT_HAIR,
    wzrost: player.wzrost ?? DEFAULT_HEIGHT,
    fryzura: player.fryzura ?? DEFAULT_HAIRSTYLE,
  };
}

export function handOf(player: Pick<RosterPlayer, 'reka'> | null | undefined): HandId {
  return player?.reka ?? DEFAULT_HAND;
}

export function playerById(
  id: string,
  roster: readonly RosterPlayer[] = ROSTER,
): RosterPlayer | undefined {
  if (id === GENERIC_RIVAL_ID) return GENERIC_RIVAL;
  if (id === COACH_ID) return COACH;
  return roster.find((player) => player.id === id);
}

export function hasJerseyNumber(nr: JerseyNr | null | undefined): boolean {
  if (nr == null) return false;
  if (typeof nr === 'string') return nr.length > 0 && nr !== '0';
  return nr > 0;
}

/** Number stays next to the name so the two JAKUB K. entries stay distinct. */
export function playerTag(player: Pick<RosterPlayer, 'id' | 'nr' | 'nazwa'> | null | undefined): string {
  if (!player) return '';
  if (player.id === GENERIC_RIVAL_ID || !hasJerseyNumber(player.nr)) return player.nazwa;
  return `#${player.nr} ${player.nazwa}`;
}

export function jerseyNumber(player: Pick<RosterPlayer, 'nr'> | null | undefined): string {
  if (!player || !hasJerseyNumber(player.nr)) return '';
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
