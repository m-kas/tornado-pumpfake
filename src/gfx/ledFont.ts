/**
 * Variable-width LED dot font (1 px = one LED).
 * Layout (8 rows): accent, empty, 5-row body, ogonek.
 * Default width 3 px; M/W 5 px; N/Ń 4 px; 1 px gap between glyphs.
 * Separate from the 5×11 HUD font and jersey digits.
 */

/** Default body width (most glyphs). */
export const LED_GLYPH_W = 3;
/** Accent + empty + body + ogonek. */
export const LED_GLYPH_H = 8;
/** 1 px gap between glyphs. */
export const LED_GLYPH_GAP = 1;
/**
 * On the 11 px boards (y 30–40), paint from row 1 so the 5-row body
 * sits where the old centered 3×5 letters did.
 */
export const LED_BOARD_Y0 = 1;

type Glyph = readonly string[];

const pad = (w: number): string => '.'.repeat(w);

/** 8-row glyph; every row must share the same width. */
const G = (...rows: string[]): Glyph => {
  if (rows.length !== LED_GLYPH_H) {
    throw new Error(`LED glyph needs ${LED_GLYPH_H} rows, got ${rows.length}`);
  }
  const w = rows[0]!.length;
  for (const r of rows) {
    if (r.length !== w) throw new Error(`LED glyph row width mismatch: ${r}`);
  }
  return rows;
};

/** Body-only capital: empty accent + empty spacer + body + empty ogonek. */
const B = (w: number, ...body: string[]): Glyph => {
  if (body.length !== 5) throw new Error('LED body needs 5 rows');
  const e = pad(w);
  return G(e, e, body[0]!, body[1]!, body[2]!, body[3]!, body[4]!, e);
};

const B3 = (r1: string, r2: string, r3: string, r4: string, r5: string): Glyph =>
  B(3, r1, r2, r3, r4, r5);

/** Space: empty 3 px advance (no ink). */
const SPACE = B3('...', '...', '...', '...', '...');

const GLYPHS: Record<string, Glyph> = {
  ' ': SPACE,
  '0': B3('###', '#.#', '#.#', '#.#', '###'),
  '1': B3('.#.', '##.', '.#.', '.#.', '###'),
  '2': B3('###', '..#', '###', '#..', '###'),
  '3': B3('###', '..#', '###', '..#', '###'),
  '4': B3('#.#', '#.#', '###', '..#', '..#'),
  '5': B3('###', '#..', '###', '..#', '###'),
  '6': B3('###', '#..', '###', '#.#', '###'),
  '7': B3('###', '..#', '..#', '.#.', '.#.'),
  '8': B3('###', '#.#', '###', '#.#', '###'),
  '9': B3('###', '#.#', '###', '..#', '###'),
  A: B3('.#.', '#.#', '###', '#.#', '#.#'),
  B: B3('##.', '#.#', '##.', '#.#', '##.'),
  C: B3('###', '#..', '#..', '#..', '###'),
  D: B3('##.', '#.#', '#.#', '#.#', '##.'),
  E: B3('###', '#..', '##.', '#..', '###'),
  F: B3('###', '#..', '##.', '#..', '#..'),
  G: B3('###', '#..', '#.#', '#.#', '###'),
  H: B3('#.#', '#.#', '###', '#.#', '#.#'),
  I: B3('###', '.#.', '.#.', '.#.', '###'),
  J: B3('..#', '..#', '..#', '#.#', '###'),
  K: B3('#.#', '#.#', '##.', '#.#', '#.#'),
  L: B3('#..', '#..', '#..', '#..', '###'),
  // User-specified 5 px M / W.
  M: B(5, '#...#', '##.##', '#.#.#', '#...#', '#...#'),
  // User-specified 4 px N.
  N: B(4, '#..#', '##.#', '#.##', '#..#', '#..#'),
  O: B3('###', '#.#', '#.#', '#.#', '###'),
  P: B3('###', '#.#', '###', '#..', '#..'),
  Q: B3('###', '#.#', '#.#', '##.', '.#.'),
  R: B3('###', '#.#', '##.', '#.#', '#.#'),
  S: B3('###', '#..', '###', '..#', '###'),
  T: B3('###', '.#.', '.#.', '.#.', '.#.'),
  U: B3('#.#', '#.#', '#.#', '#.#', '###'),
  V: B3('#.#', '#.#', '#.#', '#.#', '.#.'),
  W: B(5, '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'),
  X: B3('#.#', '#.#', '.#.', '#.#', '#.#'),
  Y: B3('#.#', '#.#', '.#.', '.#.', '.#.'),
  Z: B3('###', '..#', '.#.', '#..', '###'),
  // Polish: accent row 0, empty row 1, body 2–6, ogonek row 7.
  Ą: G('...', '...', '.#.', '#.#', '###', '#.#', '#.#', '.#.'),
  Ć: G('..#', '...', '###', '#..', '#..', '#..', '###', '...'),
  Ę: G('...', '...', '###', '#..', '##.', '#..', '###', '.#.'),
  Ł: B3('#..', '##.', '#..', '#..', '###'),
  Ń: G('...#', '....', '#..#', '##.#', '#.##', '#..#', '#..#', '....'),
  Ó: G('..#', '...', '###', '#.#', '#.#', '#.#', '###', '...'),
  Ś: G('..#', '...', '###', '#..', '###', '..#', '###', '...'),
  Ź: G('..#', '...', '###', '..#', '.#.', '#..', '###', '...'),
  Ż: G('.#.', '...', '###', '..#', '.#.', '#..', '###', '...'),
  // 5 px so “#28” is not read as “H28” (Etap 8b §10).
  '#': B(5, '.#.#.', '#####', '.#.#.', '#####', '.#.#.'),
  ':': B3('...', '.#.', '...', '.#.', '...'),
  '!': B3('.#.', '.#.', '.#.', '...', '.#.'),
  '·': B3('...', '...', '.#.', '...', '...'),
  '.': B3('...', '...', '...', '...', '.#.'),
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

export function ledGlyphWidth(ch: string): number {
  const g = ledGlyph(ch);
  return g?.[0]?.length ?? 0;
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
    w += ledGlyphWidth(text[i]!);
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
      const gw = glyph[0]!.length;
      for (let gy = 0; gy < LED_GLYPH_H; gy += 1) {
        const row = glyph[gy]!;
        for (let gx = 0; gx < gw; gx += 1) {
          if (row[gx] === '#') grid[gy]![x + gx] = true;
        }
      }
      x += gw + LED_GLYPH_GAP;
    } else {
      x += LED_GLYPH_W + LED_GLYPH_GAP;
    }
  }
  return grid;
}

/** Compare two glyphs cell-by-cell (for Polish ≠ base tests). */
export function ledGlyphEquals(a: Glyph | null, b: Glyph | null): boolean {
  if (!a || !b) return a === b;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
