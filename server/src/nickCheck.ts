/** Server nick check used by /v1/nick and /v1/runs. */

import {
  BLOCKED_WHOLE_MAX_LEN,
  NICK_EXCEPTIONS,
  NICK_MAX_LEN,
  NICK_MIN_LEN,
  NICK_ROOTS,
  NICK_WHOLE_WORDS,
  ROOT_MIN_LEN,
} from './nickLists';

const ALLOWED = /^[A-ZĄĆĘŁŃÓŚŹŻ]+$/;

const POLISH_FOLD: Record<string, string> = {
  Ą: 'A',
  Ć: 'C',
  Ę: 'E',
  Ł: 'L',
  Ń: 'N',
  Ó: 'O',
  Ś: 'S',
  Ź: 'Z',
  Ż: 'Z',
};

export function normalizeNick(raw: string): string | null {
  const nick = raw.normalize('NFC').toUpperCase();
  if (nick.length < NICK_MIN_LEN || nick.length > NICK_MAX_LEN) return null;
  if (!ALLOWED.test(nick)) return null;
  return nick;
}

function foldPolish(text: string): string {
  let out = '';
  for (const ch of text) out += POLISH_FOLD[ch] ?? ch;
  return out;
}

function collapseRepeats(text: string): string {
  return text.replace(/(.)\1+/g, '$1');
}

function swapLetters(text: string): string[] {
  const forms = new Set<string>([text]);
  const apply = (source: string, from: string, to: string): void => {
    if (source.includes(from)) forms.add(source.split(from).join(to));
  };
  const snapshot = [...forms];
  for (const form of snapshot) {
    apply(form, 'V', 'W');
    apply(form, 'V', 'U');
    apply(form, 'X', 'KS');
    apply(form, 'Q', 'K');
  }
  // Second pass so combinations such as V and X both change.
  for (const form of [...forms]) {
    apply(form, 'V', 'W');
    apply(form, 'V', 'U');
    apply(form, 'X', 'KS');
    apply(form, 'Q', 'K');
  }
  return [...forms];
}

/** Comparison forms: folded, collapsed repeats, and letter swaps. */
export function nickVariants(nick: string): string[] {
  const folded = foldPolish(nick);
  const bases = new Set<string>([nick, folded, collapseRepeats(nick), collapseRepeats(folded)]);
  const out = new Set<string>();
  for (const base of bases) {
    for (const swapped of swapLetters(base)) {
      out.add(swapped);
      out.add(collapseRepeats(swapped));
      out.add(foldPolish(swapped));
      out.add(collapseRepeats(foldPolish(swapped)));
    }
  }
  return [...out];
}

function canonicalList(words: readonly string[]): string[] {
  const out = new Set<string>();
  for (const word of words) {
    const upper = word.normalize('NFC').toUpperCase();
    for (const variant of nickVariants(upper)) out.add(variant);
  }
  return [...out];
}

const ROOTS = canonicalList(NICK_ROOTS).filter((root) => root.length >= ROOT_MIN_LEN);
const WHOLE_LONG = new Set(
  canonicalList(NICK_WHOLE_WORDS.filter((word) => foldPolish(word.normalize('NFC').toUpperCase()).length >= 4)),
);
const WHOLE_SHORT = NICK_WHOLE_WORDS.filter(
  (word) => foldPolish(word.normalize('NFC').toUpperCase()).length < 4,
);
const EXCEPTIONS = new Set(canonicalList(NICK_EXCEPTIONS));

/** Whole-nick forms that keep repeated letters. Used for words shorter than 4. */
export function wholeNickForms(nick: string): string[] {
  const upper = nick.normalize('NFC').toUpperCase();
  const folded = foldPolish(upper);
  const out = new Set<string>();
  for (const base of [upper, folded]) {
    for (const swapped of swapLetters(base)) {
      out.add(swapped);
      out.add(foldPolish(swapped));
    }
  }
  return [...out];
}

function shortWholeHit(nick: string, words: readonly string[]): boolean {
  const forms = new Set(wholeNickForms(nick));
  for (const word of words) {
    for (const form of wholeNickForms(word)) {
      if (forms.has(form)) return true;
    }
  }
  return false;
}

function variantsHitRoot(variants: readonly string[], roots: readonly string[]): boolean {
  for (const variant of variants) {
    for (const root of roots) {
      if (variant.includes(root)) return true;
    }
  }
  return false;
}

function variantsHitWhole(variants: readonly string[], words: ReadonlySet<string>): boolean {
  for (const variant of variants) {
    if (words.has(variant)) return true;
  }
  return false;
}

function blockedHits(nick: string, variants: readonly string[], words: readonly string[]): boolean {
  for (const word of words) {
    const upper = word.normalize('NFC').toUpperCase();
    const wholeOnly = foldPolish(upper).length <= BLOCKED_WHOLE_MAX_LEN;
    if (wholeOnly) {
      if (shortWholeHit(nick, [upper])) return true;
    } else {
      const forms = nickVariants(upper);
      if (variantsHitRoot(variants, forms.filter((form) => form.length >= ROOT_MIN_LEN))) {
        return true;
      }
    }
  }
  return false;
}

export type NickCheckResult = { ok: true; nick: string } | { ok: false };

export async function checkNick(db: D1Database, raw: unknown): Promise<NickCheckResult> {
  if (typeof raw !== 'string') return { ok: false };
  const nick = normalizeNick(raw);
  if (!nick) return { ok: false };

  const variants = nickVariants(nick);
  const blockedRows = await db.prepare('SELECT word FROM blocked_nicks').all<{ word: string }>();
  const blocked = (blockedRows.results ?? []).map((row) => row.word);
  if (blockedHits(nick, variants, blocked)) return { ok: false };

  if (variantsHitWhole(variants, EXCEPTIONS) || EXCEPTIONS.has(nick) || EXCEPTIONS.has(foldPolish(nick))) {
    return { ok: true, nick };
  }

  if (variantsHitRoot(variants, ROOTS)) return { ok: false };
  if (variantsHitWhole(variants, WHOLE_LONG)) return { ok: false };
  if (shortWholeHit(nick, WHOLE_SHORT)) return { ok: false };
  return { ok: true, nick };
}
