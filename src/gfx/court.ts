/**
 * Half-court in three-quarter view.
 * Floor is one wood tone from the baseline down. The wall starts above that line.
 * Pure data: the scene paints these pixels, it does not decide the rules.
 */

export const COURT = {
  width: 180,
  height: 200,
  baselineY: 40,
  backboardW: 32,
  backboardH: 30,
  rimY: 46,
  rimShadowY: 60,
  rimShadowW: 16,
  rimShadowH: 5,
  netY: 51,
  playerFeetY: 186,
  defenderFeetY: 116,
  airFeetY: 104,
  fallenFeetY: 124,
  layupFeetY: 92,
  sideLeft: 40,
  sideRight: 140,
  hoopX: 90,
  paintTop: 41,
  paintBottom: 96,
  paintTopW: 52,
  paintBottomW: 60,
  ftRx: 30,
  ftRy: 11,
  arcCx: 90,
  arcCy: 72,
  arcRx: 76,
  arcRy: 68,
  markW: 24,
  markH: 14,
  /** Centre of the lane, clear of the rim shadow. */
  markY: 82,
  /** Solid bright oval only under the hoop (not under the FT arc). */
  lampCx: 90,
  lampCy: 54,
  lampRx: 22,
  lampRy: 8,
} as const;

export type CourtInk =
  | 'stands'
  | 'ad'
  | 'adLight'
  | 'adDark'
  | 'wood'
  | 'gap'
  | 'edge'
  | 'lamp'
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

export function insideThree(x: number, y: number): boolean {
  return insideEllipse(x, y, COURT.arcCx, COURT.arcCy, COURT.arcRx, COURT.arcRy);
}

/** 1 px rim of an ellipse, only at or below yMin. */
function onEllipse(
  x: number,
  y: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  yMin: number,
): boolean {
  if (y < yMin) return false;
  const here = ellipseValue(x, y, cx, cy, rx, ry) <= 1;
  const right = ellipseValue(x + 1, y, cx, cy, rx, ry) <= 1;
  const down = ellipseValue(x, y + 1, cx, cy, rx, ry) <= 1;
  return here !== right || here !== down;
}

export function paintSpan(y: number): { x0: number; x1: number } | null {
  if (y < COURT.paintTop || y > COURT.paintBottom) return null;
  const t = (y - COURT.paintTop) / (COURT.paintBottom - COURT.paintTop);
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

export function courtPixel(x: number, y: number): CourtInk {
  if (y === COURT.baselineY) return 'line';
  if (y < COURT.baselineY) {
    if (y >= 30 && y <= 39) {
      if (y === 30 || y === 39) return 'adDark';
      if ((x + y * 3) % 18 < 4) return 'adLight';
      return 'ad';
    }
    return 'stands';
  }

  if (onPaintEdge(x, y)) return 'line';
  if (
    onEllipse(x, y, COURT.hoopX, COURT.paintBottom, COURT.ftRx, COURT.ftRy, COURT.paintBottom)
  ) {
    return 'line';
  }
  if (onEllipse(x, y, COURT.arcCx, COURT.arcCy, COURT.arcRx, COURT.arcRy, COURT.baselineY + 1)) {
    return 'line';
  }
  // Solid highlight under the hoop — above the lane fill so it stays visible.
  if (insideEllipse(x, y, COURT.lampCx, COURT.lampCy, COURT.lampRx, COURT.lampRy)) {
    return 'lamp';
  }
  if (inPaint(x, y)) return 'paint';

  const localX = x % 8;
  if (localX === 0) return 'gap';
  if (localX === 1) return 'edge';
  const plank = Math.floor(x / 8);
  const jointY = COURT.baselineY + 1 + ((plank * 5) % 7) * 8 + 6;
  if (y === jointY && localX >= 2 && localX <= 6) return 'gap';

  return 'wood';
}
