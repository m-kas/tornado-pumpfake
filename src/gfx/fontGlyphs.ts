/** 5×11 pixel glyphs. Each number is one row, bit 4 on the left.
 * Rows 0–1: marks above capitals · 2–8: capital body · 4–8: short lowercase
 * · 9–10: descenders / ogonki. Baseline (body bottom) is always row 8.
 */

export const GLYPH_W = 5;
export const GLYPH_H = 11;
/** Regular atlas cell width (glyph + 1 px gap). Bold cells are 1 px wider. */
export const FONT_CELL_W = GLYPH_W + 1;
/**
 * BitmapText base size. RetroFont.Parse stores the atlas cell width as data.size;
 * bold cells are 7 px, so install resets data.size to this so default size 6 draws at scale 1.
 */
export const FONT_BASE_SIZE = FONT_CELL_W;
/** BitmapText line height matching the 5×11 cell (+1 px). */
export const FONT_LINE_HEIGHT = 12;

/** Base size written into bitmap-font data after RetroFont.Parse. Same for regular and bold. */
export function bitmapFontDataSize(_parsedCellWidth: number): number {
  return FONT_BASE_SIZE;
}
/** Extra pixels between wrapped lines on banners, cards and the result screen. */
export const FONT_LINE_GAP = 2;

function rows(bits: number[]): string[] {
  return bits.map((n) => {
    let s = '';
    for (let i = 4; i >= 0; i -= 1) s += (n >> i) & 1 ? '#' : '.';
    return s;
  });
}

/** Pad a 7-row capital into rows 2–8 of an 11-row cell. */
function cap(bits: number[]): number[] {
  return [0, 0, ...bits, 0, 0];
}

/** Pad a 5-row short lowercase into rows 4–8 of an 11-row cell. */
function low(bits: number[]): number[] {
  return [0, 0, 0, 0, ...bits, 0, 0];
}

/** Acute: top pixel right, bottom left — stroke rises to the right. */
const ACUTE = [0b00010, 0b00100];
const DOT = [0b00000, 0b00100];

/** Overlay a 2-row mark above the base letter body (rows 0–1 for caps, 2–3 for lowercase). */
export function withMark(base: number[], mark: number[]): number[] {
  const out = base.slice();
  let bodyTop = 0;
  for (let i = 0; i <= 8; i += 1) {
    if (out[i]) {
      bodyTop = i;
      break;
    }
  }
  const markRow = bodyTop >= 4 ? 2 : 0;
  out[markRow] = mark[0] ?? 0;
  out[markRow + 1] = mark[1] ?? 0;
  return out;
}

/** Keep the base letter body; add a standard ogonek in rows 9–10. */
export function withOgonek(base: number[]): number[] {
  const out = base.slice();
  out[9] = 0b00010;
  out[10] = 0b00011;
  return out;
}

/** L/l unchanged, plus a diagonal stroke through mid-height. */
function withStroke(base: number[]): number[] {
  const out = base.slice();
  let top = -1;
  let bot = -1;
  for (let i = 0; i <= 8; i += 1) {
    if (!out[i]) continue;
    if (top < 0) top = i;
    bot = i;
  }
  if (top < 0 || bot < 0) return out;
  const mid = Math.floor((top + bot) / 2);
  if (mid - 1 >= top) out[mid - 1] = (out[mid - 1] ?? 0) | 0b01000;
  out[mid] = (out[mid] ?? 0) | 0b01100;
  return out;
}

const A = cap([0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001]);
const C = cap([0b01110, 0b10001, 0b10000, 0b10000, 0b10000, 0b10001, 0b01110]);
const E = cap([0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111]);
const L = cap([0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b11111]);
const N = cap([0b10001, 0b11001, 0b10101, 0b10011, 0b10001, 0b10001, 0b10001]);
const O = cap([0b01110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110]);
const S = cap([0b01111, 0b10000, 0b10000, 0b01110, 0b00001, 0b00001, 0b11110]);
const Z = cap([0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b10000, 0b11111]);

const a = low([0b01110, 0b00001, 0b01111, 0b10001, 0b01111]);
const c = low([0b01110, 0b10000, 0b10000, 0b10001, 0b01110]);
const e = low([0b01110, 0b10001, 0b11111, 0b10000, 0b01110]);
const l = cap([0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110]);
const n = low([0b11110, 0b10001, 0b10001, 0b10001, 0b10001]);
const o = low([0b01110, 0b10001, 0b10001, 0b10001, 0b01110]);
const s = low([0b01111, 0b10000, 0b01110, 0b00001, 0b11110]);
const z = low([0b11111, 0b00010, 0b00100, 0b01000, 0b11111]);

const RAW: Record<string, number[]> = {
  ' ': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  '!': cap([0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00000, 0b00100]),
  '"': cap([0b01010, 0b01010, 0b01010, 0, 0, 0, 0]),
  // Rows 2–8: checker hash (spec cell).
  '#': cap([0b01010, 0b01010, 0b11111, 0b01010, 0b11111, 0b01010, 0b01010]),
  // Rows 2–8: percent (spec cell).
  '%': cap([0b11000, 0b11001, 0b00010, 0b00100, 0b01000, 0b10011, 0b00011]),
  "'": cap([0b00100, 0b00100, 0b01000, 0, 0, 0, 0]),
  '(': cap([0b00010, 0b00100, 0b01000, 0b01000, 0b01000, 0b00100, 0b00010]),
  ')': cap([0b01000, 0b00100, 0b00010, 0b00010, 0b00010, 0b00100, 0b01000]),
  '+': cap([0, 0b00100, 0b00100, 0b11111, 0b00100, 0b00100, 0]),
  // Comma: head then tail down-left (.# / .# / #.).
  ',': [0, 0, 0, 0, 0, 0, 0, 0, 0b01000, 0b01000, 0b10000],
  '-': cap([0, 0, 0, 0b11111, 0, 0, 0]),
  '.': [0, 0, 0, 0, 0, 0, 0, 0, 0b10000, 0, 0],
  '/': cap([0b00001, 0b00010, 0b00010, 0b00100, 0b01000, 0b01000, 0b10000]),
  '0': cap([0b01110, 0b10001, 0b10011, 0b10101, 0b11001, 0b10001, 0b01110]),
  // Stem in column 1, flag in column 0 — centered “1” shifted left by 1.
  '1': cap([0b01000, 0b11000, 0b01000, 0b01000, 0b01000, 0b01000, 0b11100]),
  '2': cap([0b01110, 0b10001, 0b00001, 0b00010, 0b00100, 0b01000, 0b11111]),
  '3': cap([0b11110, 0b00001, 0b00001, 0b01110, 0b00001, 0b00001, 0b11110]),
  '4': cap([0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010]),
  '5': cap([0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110]),
  '6': cap([0b00110, 0b01000, 0b10000, 0b11110, 0b10001, 0b10001, 0b01110]),
  '7': cap([0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000]),
  '8': cap([0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110]),
  '9': cap([0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00010, 0b01100]),
  // Dots in rows 4–5 and 7–8 (lower dot starts at baseline row 8).
  ':': [0, 0, 0, 0, 0b10000, 0b10000, 0, 0b10000, 0b10000, 0, 0],
  ';': [0, 0, 0, 0b10000, 0b10000, 0, 0b10000, 0b10000, 0b01000, 0, 0],
  '?': cap([0b01110, 0b10001, 0b00001, 0b00010, 0b00100, 0, 0b00100]),
  A,
  B: cap([0b11110, 0b10001, 0b10001, 0b11110, 0b10001, 0b10001, 0b11110]),
  C,
  D: cap([0b11110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b11110]),
  E,
  F: cap([0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b10000]),
  G: cap([0b01110, 0b10001, 0b10000, 0b10111, 0b10001, 0b10001, 0b01111]),
  H: cap([0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001]),
  I: cap([0b11100, 0b01000, 0b01000, 0b01000, 0b01000, 0b01000, 0b11100]),
  J: cap([0b00111, 0b00010, 0b00010, 0b00010, 0b00010, 0b10010, 0b01100]),
  K: cap([0b10001, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10001]),
  L,
  M: cap([0b10001, 0b11011, 0b10101, 0b10101, 0b10001, 0b10001, 0b10001]),
  N,
  O,
  P: cap([0b11110, 0b10001, 0b10001, 0b11110, 0b10000, 0b10000, 0b10000]),
  Q: cap([0b01110, 0b10001, 0b10001, 0b10001, 0b10101, 0b01110, 0b00001]),
  R: cap([0b11110, 0b10001, 0b10001, 0b11110, 0b10100, 0b10010, 0b10001]),
  S,
  T: cap([0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100]),
  U: cap([0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110]),
  V: cap([0b10001, 0b10001, 0b10001, 0b10001, 0b01010, 0b01010, 0b00100]),
  W: cap([0b10001, 0b10001, 0b10001, 0b10101, 0b10101, 0b10101, 0b01010]),
  X: cap([0b10001, 0b10001, 0b01010, 0b00100, 0b01010, 0b10001, 0b10001]),
  Y: cap([0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b00100, 0b00100]),
  Z,
  // Lowercase with ascenders share the capital band (rows 2–8).
  b: cap([0b10000, 0b10000, 0b11110, 0b10001, 0b10001, 0b10001, 0b11110]),
  d: cap([0b00001, 0b00001, 0b01111, 0b10001, 0b10001, 0b10001, 0b01111]),
  f: cap([0b00110, 0b00100, 0b01110, 0b00100, 0b00100, 0b00100, 0b00100]),
  h: cap([0b10000, 0b10000, 0b11110, 0b10001, 0b10001, 0b10001, 0b10001]),
  i: cap([0b00100, 0, 0b01100, 0b00100, 0b00100, 0b00100, 0b01110]),
  k: cap([0b10000, 0b10000, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010]),
  l,
  t: cap([0b00100, 0b00100, 0b01110, 0b00100, 0b00100, 0b00100, 0b00011]),
  // Short lowercase (rows 4–8).
  a,
  c,
  e,
  m: low([0b11010, 0b10101, 0b10101, 0b10101, 0b10101]),
  n,
  o,
  r: low([0b10110, 0b11000, 0b10000, 0b10000, 0b10000]),
  s,
  u: low([0b10001, 0b10001, 0b10001, 0b10011, 0b01101]),
  v: low([0b10001, 0b10001, 0b10001, 0b01010, 0b00100]),
  w: low([0b10001, 0b10001, 0b10101, 0b10101, 0b01010]),
  x: low([0b10001, 0b01010, 0b00100, 0b01010, 0b10001]),
  z,
  // Descenders: body ends row 8, tail in 9–10 (spec cells).
  g: [0, 0, 0, 0, 0b01111, 0b10001, 0b10001, 0b10001, 0b01111, 0b00001, 0b01110],
  j: [0, 0, 0b00010, 0, 0b00110, 0b00010, 0b00010, 0b00010, 0b00010, 0b10010, 0b01100],
  p: [0, 0, 0, 0, 0b11110, 0b10001, 0b10001, 0b10001, 0b11110, 0b10000, 0b10000],
  q: [0, 0, 0, 0, 0b01111, 0b10001, 0b10001, 0b10001, 0b01111, 0b00001, 0b00001],
  y: [0, 0, 0, 0, 0b10001, 0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b01000],
  // Diacritics built from base letters (no redraw / no shortening).
  Ą: withOgonek(A),
  Ć: withMark(C, ACUTE),
  Ę: withOgonek(E),
  Ł: withStroke(L),
  Ń: withMark(N, ACUTE),
  Ó: withMark(O, ACUTE),
  Ś: withMark(S, ACUTE),
  Ź: withMark(Z, ACUTE),
  Ż: withMark(Z, DOT),
  ą: withOgonek(a),
  ć: withMark(c, ACUTE),
  ę: withOgonek(e),
  ł: withStroke(l),
  ń: withMark(n, ACUTE),
  ó: withMark(o, ACUTE),
  ś: withMark(s, ACUTE),
  ź: withMark(z, ACUTE),
  ż: withMark(z, DOT),
  '·': cap([0, 0, 0, 0b00100, 0, 0, 0]),
};

/** Capitals whose marked form must differ from the plain letter as a full glyph. */
export const DIACRITIC_CAPS: ReadonlyArray<{ marked: string; plain: string }> = [
  { marked: 'Ą', plain: 'A' },
  { marked: 'Ć', plain: 'C' },
  { marked: 'Ę', plain: 'E' },
  { marked: 'Ł', plain: 'L' },
  { marked: 'Ń', plain: 'N' },
  { marked: 'Ó', plain: 'O' },
  { marked: 'Ś', plain: 'S' },
  { marked: 'Ź', plain: 'Z' },
  { marked: 'Ż', plain: 'Z' },
];

/** Marked letters whose body rows must match the plain base (acute / ogonek). */
export const DIACRITIC_BODY_PAIRS: ReadonlyArray<{ marked: string; plain: string }> = [
  { marked: 'Ą', plain: 'A' },
  { marked: 'Ć', plain: 'C' },
  { marked: 'Ę', plain: 'E' },
  { marked: 'Ń', plain: 'N' },
  { marked: 'Ó', plain: 'O' },
  { marked: 'Ś', plain: 'S' },
  { marked: 'Ź', plain: 'Z' },
  { marked: 'Ż', plain: 'Z' },
  { marked: 'ą', plain: 'a' },
  { marked: 'ć', plain: 'c' },
  { marked: 'ę', plain: 'e' },
  { marked: 'ń', plain: 'n' },
  { marked: 'ó', plain: 'o' },
  { marked: 'ś', plain: 's' },
  { marked: 'ź', plain: 'z' },
  { marked: 'ż', plain: 'z' },
];

/** Letters with ink allowed in rows 9–10 (descenders / ogonki). */
export const BELOW_BASELINE = new Set(['p', 'g', 'j', 'y', 'q', 'Ą', 'Ę', 'ą', 'ę', ',', ';']);

export const FONT_CHAR_ORDER = Object.keys(RAW).join('');

/** Space advance in px (no ink). */
export const SPACE_ADVANCE = 3;
/** Gap after a drawn glyph before the next. */
export const GLYPH_GAP = 1;

/**
 * Shift every row left by the same column count (empty cells pad on the right).
 * Used to left-align drawings that were authored with leading gaps.
 */
export function shiftGlyphLeft(grid: readonly string[], cols: number): string[] {
  const n = Math.max(0, Math.floor(cols));
  return grid.map((row) => {
    const full = row.padEnd(GLYPH_W, '.').slice(0, GLYPH_W);
    if (n === 0) return full;
    return (full.slice(n) + '.'.repeat(n)).slice(0, GLYPH_W);
  });
}

/** Centered digit “1” before the constant left shift (gap version). */
export const DIGIT_ONE_BEFORE_SHIFT = cap([
  0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110,
]);

/** Columns every pre-gap glyph moves left (same for all rows). */
export const GLYPH_LEFT_SHIFT = 1;

export function glyphRows(ch: string): string[] | undefined {
  const bits = RAW[ch];
  return bits ? rows(bits) : undefined;
}

/** Body rows of a glyph (0–8), ignoring descender/ogonek rows 9–10. */
export function glyphBodyRows(ch: string): string[] | undefined {
  const grid = glyphRows(ch);
  return grid ? grid.slice(0, 9) : undefined;
}

/** First row index that has ink inside the body band (0–8). */
export function glyphBodyTop(ch: string): number {
  const body = glyphBodyRows(ch);
  if (!body) return -1;
  for (let i = 0; i < body.length; i += 1) {
    if (body[i]?.includes('#')) return i;
  }
  return -1;
}

/** Last row index that has ink inside the body band (0–8). */
export function glyphBodyBottom(ch: string): number {
  const body = glyphBodyRows(ch);
  if (!body) return -1;
  for (let i = body.length - 1; i >= 0; i -= 1) {
    if (body[i]?.includes('#')) return i;
  }
  return -1;
}

/**
 * Bold stroke: every ink pixel plus the pixel immediately to its right.
 * Result is 1 px wider than the 5-wide source (Etap 8e).
 */
export function boldenGlyphRows(grid: readonly string[]): string[] {
  return grid.map((row) => {
    const src = row.padEnd(GLYPH_W, '.').slice(0, GLYPH_W);
    const out = Array.from({ length: GLYPH_W + 1 }, () => '.');
    for (let x = 0; x < GLYPH_W; x += 1) {
      if (src[x] !== '#') continue;
      out[x] = '#';
      out[x + 1] = '#';
    }
    return out.join('');
  });
}

/** Inclusive ink column bounds. Empty glyphs return null. Bold uses the 6-wide stroke. */
export function glyphInkBounds(ch: string, bold = false): { minX: number; maxX: number } | null {
  const raw = glyphRows(ch);
  if (!raw) return null;
  const grid = bold ? boldenGlyphRows(raw) : raw;
  let minX = bold ? GLYPH_W + 1 : GLYPH_W;
  let maxX = -1;
  for (const row of grid) {
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] !== '#') continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
  }
  if (maxX < 0) return null;
  return { minX, maxX };
}

/**
 * Ink span width (maxX − minX + 1). Used with xOffset so leading empties
 * do not consume cursor space. Bold glyphs are 1 px wider.
 */
export function glyphDrawnWidth(ch: string, bold = false): number {
  const bounds = glyphInkBounds(ch, bold);
  if (!bounds) return 0;
  return bounds.maxX - bounds.minX + 1;
}

/** BitmapText xOffset: shift left by the first ink column. */
export function glyphXOffset(ch: string, bold = false): number {
  const bounds = glyphInkBounds(ch, bold);
  if (!bounds || bounds.minX === 0) return 0;
  return -bounds.minX;
}

/**
 * Cursor advance for BitmapText: ink width + 1 px gap, space = 3 px.
 * Atlas cells stay full 5×11 — xOffset skips empty leading columns.
 */
export function glyphAdvance(ch: string, bold = false): number {
  if (ch === ' ' || ch === '\u00A0') return SPACE_ADVANCE;
  const width = glyphDrawnWidth(ch, bold);
  if (width <= 0) return SPACE_ADVANCE;
  return width + GLYPH_GAP;
}

/** Ink width of a string with gaps between glyphs, but no gap after the last letter. */
export function measureTextWidth(text: string, bold = false): number {
  const chars: string[] = [];
  for (const ch of text) {
    if (ch === '\n' || ch === '\r') continue;
    chars.push(ch);
  }
  let width = 0;
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]!;
    if (ch === ' ' || ch === '\u00A0') {
      width += SPACE_ADVANCE;
      continue;
    }
    const drawn = glyphDrawnWidth(ch, bold);
    if (drawn <= 0) {
      width += SPACE_ADVANCE;
      continue;
    }
    width += drawn;
    if (i < chars.length - 1) width += GLYPH_GAP;
  }
  return width;
}

/** Wrap only at spaces so initials stay with the name when possible. */
export function wrapOnSpaces(text: string, maxWidth: number): string {
  const words = text.split(' ');
  if (words.length === 0) return text;
  const lines: string[] = [];
  let current = words[0] ?? '';
  for (let i = 1; i < words.length; i += 1) {
    const word = words[i] ?? '';
    const next = `${current} ${word}`;
    if (measureTextWidth(next) <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
  }
  lines.push(current);
  return lines.join('\n');
}

export function missingGlyphs(text: string): string[] {
  const missing: string[] = [];
  for (const ch of text) {
    if (ch === '\n' || ch === '\r') continue;
    if (!RAW[ch] && !missing.includes(ch)) missing.push(ch);
  }
  return missing;
}

export function glyphCount(): number {
  return Object.keys(RAW).length;
}
