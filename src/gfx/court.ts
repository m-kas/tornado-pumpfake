/**
 * Half-court in three-quarter view.
 * Floor is one wood tone from the baseline down. The wall starts above that line.
 * Pure data: the scene paints these pixels, it does not decide the rules.
 */

export const COURT = {
  width: 180,
  height: 200,
  /** Floor line; backboard (21 px) sits fully below the 20 px HUD band. */
  baselineY: 41,
  backboardW: 26,
  backboardH: 21,
  /** Boards (bandy) between crowd and baseline. */
  boardsTop: 30,
  boardsBottom: 40,
  rimY: 48,
  /** 6–8 px below the ~10 px net hanging from the rim. */
  rimShadowY: 66,
  rimShadowW: 16,
  rimShadowH: 4,
  netY: 51,
  playerFeetY: 186,
  defenderFeetY: 116,
  airFeetY: 104,
  fallenFeetY: 124,
  layupFeetY: 92,
  sideLeft: 40,
  sideRight: 140,
  hoopX: 90,
  paintTop: 42,
  paintBottom: 96,
  /** Straight lane sides (equal width top/bottom). */
  paintTopW: 56,
  paintBottomW: 56,
  /** Lane width steps every ~9 px when top/bottom widths differ. */
  paintStep: 9,
  /** Free-throw semicircle under the FT line (half-ellipse). */
  ftRx: 30,
  ftRy: 11,
  /**
   * Three-point: uprights at arcLeft/arcRight from baseline to arcCy,
   * then lower half-ellipse (cx, cy, rx, ry). Bottom ≈ arcCy + arcRy = 146.
   */
  arcLeft: 10,
  arcRight: 170,
  arcCx: 90,
  arcCy: 80,
  arcRx: 80,
  arcRy: 66,
  markW: 24,
  markH: 14,
  /** Centre of the lane, clear of the rim shadow. */
  markY: 82,
} as const;

export type CourtInk =
  | 'stands'
  | 'ad'
  | 'adLight'
  | 'wood'
  | 'gap'
  | 'edge'
  | 'paint'
  | 'line';

function ellipseValue(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const dx = (x + 0.5 - cx) / rx;
  const dy = (y + 0.5 - cy) / ry;
  return dx * dx + dy * dy;
}

export function insideEllipse(
  x: number,
  y: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): boolean {
  return ellipseValue(x, y, cx, cy, rx, ry) <= 1;
}

/**
 * Inside the three-point arc (closer to the hoop).
 * Above arcCy: between the uprights. Below: inside the lower half-ellipse.
 */
export function insideThree(x: number, y: number): boolean {
  if (y < COURT.baselineY) return false;
  if (y <= COURT.arcCy) {
    return x > COURT.arcLeft && x < COURT.arcRight;
  }
  if (y > COURT.arcCy + COURT.arcRy) return false;
  return insideEllipse(x, y, COURT.arcCx, COURT.arcCy, COURT.arcRx, COURT.arcRy);
}

/**
 * Midpoint ellipse algorithm. Plots a 1 px outline (all octants via `accept`).
 * Avoids double-thick stairs by plotting each decision step once.
 */
export function midpointEllipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  accept: (x: number, y: number) => boolean,
  plot: (x: number, y: number) => void,
): void {
  if (rx <= 0 || ry <= 0) return;
  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const put = (px: number, py: number) => {
    if (accept(px, py)) plot(px, py);
  };
  const octants = (x: number, y: number) => {
    put(cx + x, cy + y);
    put(cx - x, cy + y);
    put(cx + x, cy - y);
    put(cx - x, cy - y);
  };

  let x = 0;
  let y = ry;
  let dx = 0;
  let dy = 2 * rx2 * y;
  let p = ry2 - rx2 * ry + 0.25 * rx2;
  octants(x, y);
  while (dx < dy) {
    x += 1;
    dx += 2 * ry2;
    if (p < 0) {
      p += dx + ry2;
    } else {
      y -= 1;
      dy -= 2 * rx2;
      p += dx - dy + ry2;
    }
    octants(x, y);
  }

  p = ry2 * (x + 0.5) ** 2 + rx2 * (y - 1) ** 2 - rx2 * ry2;
  while (y > 0) {
    y -= 1;
    dy -= 2 * rx2;
    if (p > 0) {
      p += rx2 - dy;
    } else {
      x += 1;
      dx += 2 * ry2;
      p += dx - dy + rx2;
    }
    octants(x, y);
  }
}

/**
 * Lower half-ellipse via midpoint — every algorithm pixel (flat + steep).
 * Horizontal runs in the flat part stay. Stair elbows that sit in an L with a
 * filled diagonal are dropped so corners stay 1 px (8-connected).
 */
function strokeHalfEllipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  add: (x: number, y: number) => void,
  clampX?: (x: number) => number,
): void {
  const raw = new Set<string>();
  const key = (x: number, y: number) => `${x},${y}`;
  midpointEllipse(cx, cy, rx, ry, (_x, y) => y > cy, (x, y) => {
    const xx = clampX ? clampX(x) : x;
    if (xx < 0 || xx >= COURT.width || y < 0 || y >= COURT.height) return;
    raw.add(key(xx, y));
  });
  const poleX = clampX ? clampX(cx) : cx;
  raw.add(key(poleX, cy + ry));

  const has = (x: number, y: number) => raw.has(key(x, y));
  for (const k of raw) {
    const [xs, ys] = k.split(',');
    const x = Number(xs);
    const y = Number(ys);
    // Orthogonal elbow when the diagonal already connects the turn (8-connected).
    const isElbow =
      (has(x - 1, y) && has(x, y + 1) && has(x - 1, y + 1)) ||
      (has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1)) ||
      (has(x - 1, y) && has(x, y - 1) && has(x - 1, y - 1)) ||
      (has(x + 1, y) && has(x, y - 1) && has(x + 1, y - 1));
    if (isElbow) continue;
    add(x, y);
  }
}

function buildLineMask(): Set<string> {
  const keys = new Set<string>();
  const add = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= COURT.width || y >= COURT.height) return;
    keys.add(`${x},${y}`);
  };

  // Uprights from just below the baseline to the ellipse centre (inclusive).
  for (let y = COURT.baselineY + 1; y <= COURT.arcCy; y += 1) {
    add(COURT.arcLeft, y);
    add(COURT.arcRight, y);
  }

  // Lower half of the three-point ellipse. |x−cx| = rx only on uprights (y ≤ arcCy).
  strokeHalfEllipse(
    COURT.arcCx,
    COURT.arcCy,
    COURT.arcRx,
    COURT.arcRy,
    add,
    (x) => Math.max(COURT.arcLeft + 1, Math.min(COURT.arcRight - 1, x)),
  );

  // Free-throw semicircle: lower half under the FT line.
  strokeHalfEllipse(COURT.hoopX, COURT.paintBottom, COURT.ftRx, COURT.ftRy, add);

  return keys;
}

const LINE_MASK = buildLineMask();

export function isCourtLine(x: number, y: number): boolean {
  return LINE_MASK.has(`${x},${y}`);
}

/** Lane half-width with equal steps every paintStep px (or straight if topW === bottomW). */
export function paintSpan(y: number): { x0: number; x1: number } | null {
  if (y < COURT.paintTop || y > COURT.paintBottom) return null;
  const span = COURT.paintBottom - COURT.paintTop;
  const stepped = COURT.paintTop + Math.floor((y - COURT.paintTop) / COURT.paintStep) * COURT.paintStep;
  const t = span <= 0 ? 0 : (stepped - COURT.paintTop) / span;
  const half = COURT.paintTopW / 2 + t * ((COURT.paintBottomW - COURT.paintTopW) / 2);
  return { x0: Math.round(COURT.hoopX - half), x1: Math.round(COURT.hoopX + half) };
}

function inPaint(x: number, y: number): boolean {
  const span = paintSpan(y);
  if (!span) return false;
  return x >= span.x0 && x <= span.x1;
}

function onPaintEdge(x: number, y: number): boolean {
  const span = paintSpan(y);
  if (!span) return false;
  if (y === COURT.paintBottom && x >= span.x0 && x <= span.x1) return true;
  return x === span.x0 || x === span.x1;
}

/** A few short horizontal white strokes on the solid boards — no diagonals. */
function onBoardStroke(x: number, y: number): boolean {
  const row = y - COURT.boardsTop;
  if (row !== 2 && row !== 5 && row !== 8) return false;
  const local = ((x + row * 7) % 22 + 22) % 22;
  return local >= 3 && local <= 6;
}

export function courtPixel(x: number, y: number): CourtInk {
  if (y === COURT.baselineY) return 'line';
  if (y < COURT.baselineY) {
    if (y >= COURT.boardsTop && y <= COURT.boardsBottom) {
      if (onBoardStroke(x, y)) return 'adLight';
      return 'ad';
    }
    return 'stands';
  }

  if (onPaintEdge(x, y)) return 'line';
  if (isCourtLine(x, y)) return 'line';
  if (inPaint(x, y)) return 'paint';

  const localX = x % 8;
  if (localX === 0) return 'gap';
  if (localX === 1) return 'edge';
  const plank = Math.floor(x / 8);
  const jointY = COURT.baselineY + 1 + ((plank * 5) % 7) * 8 + 6;
  if (y === jointY && localX >= 2 && localX <= 6) return 'gap';

  return 'wood';
}
