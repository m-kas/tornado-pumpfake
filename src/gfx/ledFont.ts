/**
 * 3×7 LED dot font (1 px = one LED).
 * Layout: accent row (0) + 3×5 body (1–5) + tail row (6).
 * Polish capitals: Ó Ś Ć Ń Ź stroke, Ż dot, Ą Ę ogonek, Ł slash.
 * Separate from the 5×11 HUD font and jersey digits.
 */

export const LED_GLYPH_W = 3;
/** Accent + body + tail. */
export const LED_GLYPH_H = 7;
/** 1 px gap between glyphs. */
export const LED_GLYPH_GAP = 1;

type Glyph = readonly [string, string, string, string, string, string, string];

const G = (
  a0: string,
  a1: string,
  a2: string,
  a3: string,
  a4: string,
  a5: string,
  a6: string,
): Glyph => [a0, a1, a2, a3, a4, a5, a6];

/** Body-only capital: empty accent + 3×5 + empty tail. */
const B = (r1: string, r2: string, r3: string, r4: string, r5: string): Glyph =>
  G('...', r1, r2, r3, r4, r5, '...');

/** Space: empty advance (no ink). */
const SPACE = G('...', '...', '...', '...', '...', '...', '...');

const GLYPHS: Record<string, Glyph> = {
  ' ': SPACE,
  '0': B('###', '#.#', '#.#', '#.#', '###'),
  '1': B('.#.', '##.', '.#.', '.#.', '###'),
  '2': B('###', '..#', '###', '#..', '###'),
  '3': B('###', '..#', '###', '..#', '###'),
  '4': B('#.#', '#.#', '###', '..#', '..#'),
  '5': B('###', '#..', '###', '..#', '###'),
  '6': B('###', '#..', '###', '#.#', '###'),
  '7': B('###', '..#', '..#', '.#.', '.#.'),
  '8': B('###', '#.#', '###', '#.#', '###'),
  '9': B('###', '#.#', '###', '..#', '###'),
  A: B('.#.', '#.#', '###', '#.#', '#.#'),
  B: B('##.', '#.#', '##.', '#.#', '##.'),
  C: B('###', '#..', '#..', '#..', '###'),
  D: B('##.', '#.#', '#.#', '#.#', '##.'),
  E: B('###', '#..', '##.', '#..', '###'),
  F: B('###', '#..', '##.', '#..', '#..'),
  G: B('###', '#..', '#.#', '#.#', '###'),
  H: B('#.#', '#.#', '###', '#.#', '#.#'),
  I: B('###', '.#.', '.#.', '.#.', '###'),
  J: B('..#', '..#', '..#', '#.#', '###'),
  K: B('#.#', '#.#', '##.', '#.#', '#.#'),
  L: B('#..', '#..', '#..', '#..', '###'),
  M: B('#.#', '###', '#.#', '#.#', '#.#'),
  N: B('#.#', '###', '###', '#.#', '#.#'),
  O: B('###', '#.#', '#.#', '#.#', '###'),
  P: B('###', '#.#', '###', '#..', '#..'),
  Q: B('###', '#.#', '#.#', '##.', '.#.'),
  R: B('###', '#.#', '##.', '#.#', '#.#'),
  S: B('###', '#..', '###', '..#', '###'),
  T: B('###', '.#.', '.#.', '.#.', '.#.'),
  U: B('#.#', '#.#', '#.#', '#.#', '###'),
  V: B('#.#', '#.#', '#.#', '#.#', '.#.'),
  W: B('#.#', '#.#', '#.#', '###', '#.#'),
  X: B('#.#', '#.#', '.#.', '#.#', '#.#'),
  Y: B('#.#', '#.#', '.#.', '.#.', '.#.'),
  Z: B('###', '..#', '.#.', '#..', '###'),
  // Polish: accent stroke / dot on row 0, ogonek on row 6, Ł slash in body.
  Ą: G('...', '.#.', '#.#', '###', '#.#', '#.#', '.#.'),
  Ć: G('..#', '###', '#..', '#..', '#..', '###', '...'),
  Ę: G('...', '###', '#..', '##.', '#..', '###', '.#.'),
  Ł: B('#..', '##.', '#..', '#..', '###'),
  Ń: G('..#', '#.#', '###', '###', '#.#', '#.#', '...'),
  Ó: G('..#', '###', '#.#', '#.#', '#.#', '###', '...'),
  Ś: G('..#', '###', '#..', '###', '..#', '###', '...'),
  Ź: G('..#', '###', '..#', '.#.', '#..', '###', '...'),
  Ż: G('.#.', '###', '..#', '.#.', '#..', '###', '...'),
  '#': B('#.#', '###', '#.#', '###', '#.#'),
  ':': B('...', '.#.', '...', '.#.', '...'),
  '!': B('.#.', '.#.', '.#.', '...', '.#.'),
  '·': B('...', '...', '.#.', '...', '...'),
  '.': B('...', '...', '...', '...', '.#.'),
};

/** Normalize for lookup: lowercase → upper; unknown → null. */
export function ledGlyphKey(ch: string): string | null {
  if (ch === ' ') return ' ';
  if (ch === '·' || ch === '•') return '·';
  const upper = ch.toLocaleUpperCase('pl-PL');
  if (GLYPHS[upper]) return upper;
  if (GLYPHS[ch]) return ch;
  return null;
}

export function ledGlyph(ch: string): Glyph | null {
  const key = ledGlyphKey(ch);
  if (key === null) return null;
  return GLYPHS[key] ?? null;
}

/** True when every character in `text` has a LED glyph (spaces count). */
export function ledFontCovers(text: string): boolean {
  for (const ch of text) {
    if (!ledGlyph(ch)) return false;
  }
  return true;
}

/** Pixel width of a string including 1 px gaps (trailing gap omitted). */
export function ledTextWidth(text: string): number {
  if (text.length === 0) return 0;
  let w = 0;
  for (let i = 0; i < text.length; i += 1) {
    w += LED_GLYPH_W;
    if (i < text.length - 1) w += LED_GLYPH_GAP;
  }
  return w;
}

/**
 * Paint LED text into a 1-bit row buffer (true = lit).
 * Returns width × height boolean grid (row-major by y).
 */
export function renderLedText(text: string): boolean[][] {
  const width = ledTextWidth(text);
  const height = LED_GLYPH_H;
  const grid: boolean[][] = Array.from({ length: height }, () => Array(width).fill(false));
  let x = 0;
  for (let i = 0; i < text.length; i += 1) {
    const glyph = ledGlyph(text[i]!);
    if (glyph) {
      for (let gy = 0; gy < LED_GLYPH_H; gy += 1) {
        const row = glyph[gy]!;
        for (let gx = 0; gx < LED_GLYPH_W; gx += 1) {
          if (row[gx] === '#') grid[gy]![x + gx] = true;
        }
      }
    }
    x += LED_GLYPH_W + LED_GLYPH_GAP;
  }
  return grid;
}

/** Compare two glyphs cell-by-cell (for Polish ≠ base tests). */
export function ledGlyphEquals(a: Glyph | null, b: Glyph | null): boolean {
  if (!a || !b) return a === b;
  for (let i = 0; i < LED_GLYPH_H; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
