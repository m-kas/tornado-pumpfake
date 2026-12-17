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

/** 1 px jersey stripes so a white kit stays mostly white. Number pixels come after. */
export function applyStripes(grid: string[]): void {
  for (let y = 0; y < grid.length; y += 1) {
    const row = grid[y].split('');
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === 'k' && x % 4 === 0) row[x] = 'p';
    }
    grid[y] = row.join('');
  }
}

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

/** Center a jersey number on (x, y) is the top-center of the digits. */
export function stampNumber(grid: string[], nr: number, centerX: number, topY: number): void {
  if (nr <= 0) return;
  const text = String(nr);
  const glyphW = 3;
  const gap = 1;
  const total = text.length * glyphW + (text.length - 1) * gap;
  let x = centerX - Math.floor(total / 2);
  for (const ch of text) {
    const glyph = DIGITS[Number(ch)];
    if (!glyph) continue;
    for (let row = 0; row < glyph.length; row += 1) {
      for (let col = 0; col < glyph[row].length; col += 1) {
        if (glyph[row][col] === '#') plot(grid, x + col, topY + row, 'n');
      }
    }
    x += glyphW + gap;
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
