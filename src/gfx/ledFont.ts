/**
 * 3×5 LED dot font (1 px = one LED). Polish capitals included.
 * Separate from the 5×11 HUD font and jersey digits.
 */

export const LED_GLYPH_W = 3;
export const LED_GLYPH_H = 5;
/** 1 px gap between glyphs. */
export const LED_GLYPH_GAP = 1;

type Glyph = readonly [string, string, string, string, string];

const G = (a: string, b: string, c: string, d: string, e: string): Glyph => [a, b, c, d, e];

/** Space: empty advance (no ink). */
const SPACE = G('...', '...', '...', '...', '...');

const GLYPHS: Record<string, Glyph> = {
  ' ': SPACE,
  '0': G('###', '#.#', '#.#', '#.#', '###'),
  '1': G('.#.', '##.', '.#.', '.#.', '###'),
  '2': G('###', '..#', '###', '#..', '###'),
  '3': G('###', '..#', '###', '..#', '###'),
  '4': G('#.#', '#.#', '###', '..#', '..#'),
  '5': G('###', '#..', '###', '..#', '###'),
  '6': G('###', '#..', '###', '#.#', '###'),
  '7': G('###', '..#', '..#', '.#.', '.#.'),
  '8': G('###', '#.#', '###', '#.#', '###'),
  '9': G('###', '#.#', '###', '..#', '###'),
  A: G('.#.', '#.#', '###', '#.#', '#.#'),
  B: G('##.', '#.#', '##.', '#.#', '##.'),
  C: G('###', '#..', '#..', '#..', '###'),
  D: G('##.', '#.#', '#.#', '#.#', '##.'),
  E: G('###', '#..', '##.', '#..', '###'),
  F: G('###', '#..', '##.', '#..', '#..'),
  G: G('###', '#..', '#.#', '#.#', '###'),
  H: G('#.#', '#.#', '###', '#.#', '#.#'),
  I: G('###', '.#.', '.#.', '.#.', '###'),
  J: G('..#', '..#', '..#', '#.#', '###'),
  K: G('#.#', '#.#', '##.', '#.#', '#.#'),
  L: G('#..', '#..', '#..', '#..', '###'),
  M: G('#.#', '###', '#.#', '#.#', '#.#'),
  N: G('#.#', '###', '###', '#.#', '#.#'),
  O: G('###', '#.#', '#.#', '#.#', '###'),
  P: G('###', '#.#', '###', '#..', '#..'),
  Q: G('###', '#.#', '#.#', '##.', '.#.'),
  R: G('###', '#.#', '##.', '#.#', '#.#'),
  S: G('###', '#..', '###', '..#', '###'),
  T: G('###', '.#.', '.#.', '.#.', '.#.'),
  U: G('#.#', '#.#', '#.#', '#.#', '###'),
  V: G('#.#', '#.#', '#.#', '#.#', '.#.'),
  W: G('#.#', '#.#', '#.#', '###', '#.#'),
  X: G('#.#', '#.#', '.#.', '#.#', '#.#'),
  Y: G('#.#', '#.#', '.#.', '.#.', '.#.'),
  Z: G('###', '..#', '.#.', '#..', '###'),
  // Polish capitals (compact 3×5 marks).
  Ą: G('.#.', '#.#', '###', '#.#', '##.'),
  Ć: G('###', '#..', '#..', '#..', '##.'),
  Ę: G('###', '#..', '##.', '#..', '##.'),
  Ł: G('#..', '##.', '#..', '#..', '###'),
  Ń: G('#.#', '###', '###', '#.#', '##.'),
  Ó: G('###', '#.#', '#.#', '#.#', '##.'),
  Ś: G('###', '#..', '###', '..#', '##.'),
  Ź: G('###', '..#', '.#.', '#..', '##.'),
  Ż: G('###', '..#', '.#.', '#..', '#.#'),
  '#': G('#.#', '###', '#.#', '###', '#.#'),
  ':': G('...', '.#.', '...', '.#.', '...'),
  '!': G('.#.', '.#.', '.#.', '...', '.#.'),
  '·': G('...', '...', '.#.', '...', '...'),
  '.': G('...', '...', '...', '...', '.#.'),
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
