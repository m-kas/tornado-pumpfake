export function blank(width: number, height: number, ink = '.'): string[] {
  return Array.from({ length: height }, () => ink.repeat(width));
}

export function plot(grid: string[], x: number, y: number, ink: string): void {
  const row = grid[y];
  if (!row || x < 0 || x >= row.length) return;
  grid[y] = row.slice(0, x) + ink + row.slice(x + 1);
}

export function fillRect(
  grid: string[],
  x: number,
  y: number,
  width: number,
  height: number,
  ink: string,
): void {
  for (let yy = y; yy < y + height; yy += 1) {
    for (let xx = x; xx < x + width; xx += 1) plot(grid, xx, yy, ink);
  }
}

export function vLine(grid: string[], x: number, y: number, length: number, ink: string): void {
  for (let i = 0; i < length; i += 1) plot(grid, x, y + i, ink);
}

export function hLine(grid: string[], x: number, y: number, length: number, ink: string): void {
  for (let i = 0; i < length; i += 1) plot(grid, x + i, y, ink);
}

/** Empty cells that touch ink become a 1 px outline. The grid does not grow. */
export function inkOutline(grid: readonly string[], outline = 'o'): string[] {
  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  const out = grid.map((row) => row.split(''));
  const filled = (x: number, y: number) => {
    if (x < 0 || y < 0 || y >= height || x >= width) return false;
    return grid[y][x] !== '.';
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (grid[y][x] !== '.') continue;
      if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
        out[y][x] = outline;
      }
    }
  }
  return out.map((row) => row.join(''));
}

/**
 * Outline only the outer silhouette. Holes (jersey numbers, arm gaps) stay empty.
 * Flood-fills from the border, then paints outline where outside meets ink.
 */
export function silhouetteOutline(grid: readonly string[], outline = 'o'): string[] {
  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  const outside: boolean[][] = Array.from({ length: height }, () => Array(width).fill(false));
  const queue: Array<[number, number]> = [];
  const tryPush = (x: number, y: number) => {
    if (x < 0 || y < 0 || y >= height || x >= width) return;
    if (outside[y][x] || grid[y][x] !== '.') return;
    outside[y][x] = true;
    queue.push([x, y]);
  };
  for (let x = 0; x < width; x += 1) {
    tryPush(x, 0);
    tryPush(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    tryPush(0, y);
    tryPush(width - 1, y);
  }
  while (queue.length > 0) {
    const [x, y] = queue.pop()!;
    tryPush(x - 1, y);
    tryPush(x + 1, y);
    tryPush(x, y - 1);
    tryPush(x, y + 1);
  }
  const out = grid.map((row) => row.split(''));
  const ink = (x: number, y: number) => {
    if (x < 0 || y < 0 || y >= height || x >= width) return false;
    return grid[y][x] !== '.';
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!outside[y][x]) continue;
      if (ink(x - 1, y) || ink(x + 1, y) || ink(x, y - 1) || ink(x, y + 1)) {
        out[y][x] = outline;
      }
    }
  }
  return out.map((row) => row.join(''));
}

export type NumberField = {
  x: number;
  y: number;
  w: number;
  h: number;
  digitX: number;
  digitY: number;
};

const DIGIT_W = 3;
const DIGIT_H = 5;
const DIGIT_GAP = 1;

/** 3×5 digit glyphs. Holes stay the jersey-field color when stamped. */
const DIGITS = [
  ['###', '#.#', '#.#', '#.#', '###'],
  ['.#.', '.#.', '.#.', '.#.', '.#.'],
  ['###', '..#', '###', '#..', '###'],
  ['###', '..#', '###', '..#', '###'],
  ['#.#', '#.#', '###', '..#', '..#'],
  ['###', '#..', '###', '..#', '###'],
  ['###', '#..', '###', '#.#', '###'],
  ['###', '..#', '..#', '..#', '..#'],
  ['###', '#.#', '###', '#.#', '###'],
  ['###', '#.#', '###', '..#', '###'],
];

export function numberBlockWidth(nr: number | string): number {
  const digits = jerseyDigitChars(nr);
  if (!digits) return 0;
  return digits.length * DIGIT_W + Math.max(0, digits.length - 1) * DIGIT_GAP;
}

/** Jersey ink digits. Numeric 0 is blank; text "00" keeps both zeros. */
export function jerseyDigitChars(nr: number | string): string {
  if (typeof nr === 'string') return nr === '' || nr === '0' ? '' : nr;
  return nr > 0 ? String(nr) : '';
}

/** Digit block + 1 px margin where it fits inside the torso (edges left free for stripes). */
export function numberFieldRect(
  nr: number | string,
  torsoX: number,
  torsoY: number,
  torsoW: number,
  torsoH: number,
): NumberField | null {
  if (!jerseyDigitChars(nr)) return null;
  const blockW = numberBlockWidth(nr);
  const blockH = DIGIT_H;
  // Keep the outermost torso columns free for side stripes (see #23 example).
  const innerX = torsoX + 1;
  const innerW = Math.max(1, torsoW - 2);
  const centerX = innerX + Math.floor(innerW / 2);
  const digitX = centerX - Math.floor(blockW / 2);
  const topMargin = torsoH >= blockH + 1 ? 1 : 0;
  const digitY = torsoY + topMargin;
  const x0 = Math.max(innerX, digitX - 1);
  const y0 = Math.max(torsoY, digitY - 1);
  const x1 = Math.min(innerX + innerW - 1, digitX + blockW - 1 + 1);
  const y1 = Math.min(torsoY + torsoH - 1, digitY + blockH - 1 + 1);
  return {
    x: x0,
    y: y0,
    w: Math.max(0, x1 - x0 + 1),
    h: Math.max(0, y1 - y0 + 1),
    digitX,
    digitY,
  };
}

function inField(field: NumberField | null, x: number, y: number): boolean {
  if (!field) return false;
  return x >= field.x && x < field.x + field.w && y >= field.y && y < field.y + field.h;
}

/**
 * 1 px jersey stripes so a white kit stays mostly white.
 * Never paints inside the number field — holes in digits stay koszulka color.
 */
export function applyStripes(grid: string[], exclude: NumberField | null = null): void {
  for (let y = 0; y < grid.length; y += 1) {
    const row = grid[y].split('');
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] !== 'k') continue;
      if (inField(exclude, x, y)) continue;
      if (x % 4 === 0) row[x] = 'p';
    }
    grid[y] = row.join('');
  }
}

/** Fill the number field with koszulka ink, then stamp 3×5 digits (holes stay field color). */
export function stampNumber(grid: string[], nr: number | string, field: NumberField): void {
  fillRect(grid, field.x, field.y, field.w, field.h, 'k');
  let x = field.digitX;
  for (const ch of jerseyDigitChars(nr)) {
    const glyph = DIGITS[Number(ch)];
    if (!glyph) continue;
    for (let row = 0; row < glyph.length; row += 1) {
      for (let col = 0; col < glyph[row].length; col += 1) {
        if (glyph[row][col] === '#') plot(grid, x + col, field.digitY + row, 'n');
      }
    }
    x += DIGIT_W + DIGIT_GAP;
  }
}

export function countInk(grid: readonly string[], ink?: string): number {
  let n = 0;
  for (const row of grid) {
    for (const ch of row) {
      if (ch === '.') continue;
      if (!ink || ch === ink) n += 1;
    }
  }
  return n;
}

export function inkBounds(grid: readonly string[]): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = 99;
  let maxX = 0;
  let minY = 99;
  let maxY = 0;
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid[y].length; x += 1) {
      if (grid[y][x] === '.') continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  return { minX, maxX, minY, maxY };
}
