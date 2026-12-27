/**
 * Half-court in three-quarter view.
 * Floor planks run from the baseline down. The wall starts above that line.
 * Pure data: the scene paints these pixels, it does not decide the rules.
 */

import { TEAM } from '../data/team';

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
  paintBottom: 114,
  /** Straight lane sides (equal width top/bottom). */
  paintTopW: 56,
  paintBottomW: 56,
  /** Lane width steps every ~9 px when top/bottom widths differ. */
  paintStep: 9,
  /** Free-throw semicircle under the FT line (half-ellipse). */
  ftRx: 22,
  ftRy: 22,
  /** Restricted-area arc under the hoop: lower half-ellipse, no closing chord. */
  restrictedCy: 62,
  restrictedRx: 15,
  restrictedRy: 14,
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
  /** Centre of the lane, clear of the restricted arc and the FT line. */
  markY: 97,
} as const;

export type CourtInk =
  | 'stands'
  | 'ad'
  | 'adLight'
  | 'wood'
  | 'gap'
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
  includeEquator = false,
): void {
  const raw = new Set<string>();
  const key = (x: number, y: number) => `${x},${y}`;
  midpointEllipse(cx, cy, rx, ry, (_x, y) => (includeEquator ? y >= cy : y > cy), (x, y) => {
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

  // Free-throw semicircle: lower half, endpoints on the FT line, no closing chord.
  strokeHalfEllipse(COURT.hoopX, COURT.paintBottom, COURT.ftRx, COURT.ftRy, add, undefined, true);

  // Restricted-area arc under the hoop: lower half only.
  strokeHalfEllipse(
    COURT.hoopX,
    COURT.restrictedCy,
    COURT.restrictedRx,
    COURT.restrictedRy,
    add,
    undefined,
    true,
  );

  // Lane hash marks: 2 px outside each paint side.
  for (const y of LANE_MARK_YS) {
    add(COURT.hoopX - COURT.paintBottomW / 2 - 2, y);
    add(COURT.hoopX - COURT.paintBottomW / 2 - 1, y);
    add(COURT.hoopX + COURT.paintBottomW / 2 + 1, y);
    add(COURT.hoopX + COURT.paintBottomW / 2 + 2, y);
  }

  return keys;
}

/** Horizontal lane ticks, screen y. */
export const LANE_MARK_YS = [64, 76, 88, 100] as const;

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

/** Plank width in pixels. Column 0 of each plank is the gap. */
export const PLANK_W = 6;
export const FLOOR_TOP = COURT.baselineY + 1;
export const FLOOR_BOTTOM = COURT.height - 1;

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

  if (x % PLANK_W === 0) return 'gap';
  return 'wood';
}

const PLANK_COUNT = COURT.width / PLANK_W;
const SEG_MIN = 34;
const SEG_MAX = 59;
const LIGHT_BASE = 3;
const PAINT_BASE = 2;

type PlankPlan = {
  joints: number[];
  /** Segment index for each y in 0..COURT.height-1. */
  segmentAt: number[];
};

function mixHash(plank: number, segment: number, salt: number): number {
  let n =
    Math.imul(plank + 1, 0x9e3779b1) ^
    Math.imul(segment + 1, 0x85ebca6b) ^
    Math.imul(salt + 1, 0xc2b2ae35);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}

function clampIndex(index: number, last: number): number {
  if (index < 0) return 0;
  if (index > last) return last;
  return index;
}

function shadeDelta(plank: number, segment: number): -1 | 0 | 1 {
  const pick = mixHash(plank, segment, 3) % 4;
  if (pick === 0) return -1;
  if (pick === 3) return 1;
  return 0;
}

function rawJoints(plank: number, startOffset: number): number[] {
  const joints: number[] = [];
  let y = 0 - startOffset;
  let segment = 0;
  while (y < FLOOR_BOTTOM) {
    y += SEG_MIN + (mixHash(plank, segment, 1) % (SEG_MAX - SEG_MIN + 1));
    segment += 1;
    if (y > 0 && y <= FLOOR_BOTTOM) joints.push(y);
  }
  return joints;
}

function jointsCollide(a: readonly number[], b: readonly number[]): boolean {
  const other = new Set(b);
  return a.some((y) => other.has(y));
}

function jointsOnCourt(joints: readonly number[]): number[] {
  return joints.filter((y) => y >= FLOOR_TOP && y <= FLOOR_BOTTOM);
}

function shiftJoint(joints: number[], index: number, neighbor: ReadonlySet<number>): number[] {
  const next = joints.slice();
  const y = next[index]!;
  const options = [y + 3, y - 3, y + 6, y - 6];
  for (const candidate of options) {
    if (candidate <= FLOOR_TOP || candidate > FLOOR_BOTTOM) continue;
    if (neighbor.has(candidate)) continue;
    if (next.some((other, i) => i !== index && other === candidate)) continue;
    next[index] = candidate;
    next.sort((a, b) => a - b);
    return next;
  }
  return next;
}

function buildPlankPlans(): PlankPlan[] {
  const plans: PlankPlan[] = [];
  for (let plank = 0; plank < PLANK_COUNT; plank += 1) {
    let offset = mixHash(plank, 0, 2) % 16;
    let joints = rawJoints(plank, offset);
    const left = plank > 0 ? plans[plank - 1]!.joints : [];
    const neighbor = new Set(left);
    let guard = 0;
    while (jointsCollide(jointsOnCourt(joints), jointsOnCourt(left)) && guard < 48) {
      offset += 3;
      joints = rawJoints(plank, offset);
      guard += 1;
    }
    // Direct 3 px nudge if a start-offset walk still leaves a shared row.
    guard = 0;
    while (guard < 24) {
      const hit = joints.findIndex((y) => y >= FLOOR_TOP && y <= FLOOR_BOTTOM && neighbor.has(y));
      if (hit < 0) break;
      joints = shiftJoint(joints, hit, neighbor);
      guard += 1;
    }
    const segmentAt: number[] = [];
    let segment = 0;
    let jointI = 0;
    for (let y = 0; y < COURT.height; y += 1) {
      while (jointI < joints.length && y >= joints[jointI]!) {
        segment += 1;
        jointI += 1;
      }
      segmentAt[y] = segment;
    }
    plans.push({ joints, segmentAt });
  }
  return plans;
}

const PLANK_PLANS = buildPlankPlans();

export function plankJoints(plank: number): readonly number[] {
  return PLANK_PLANS[plank]?.joints ?? [];
}

export function plankCount(): number {
  return PLANK_COUNT;
}

function isJoint(plank: number, y: number): boolean {
  return PLANK_PLANS[plank]!.joints.includes(y);
}

function segmentBounds(plank: number, y: number): { start: number; end: number; segment: number } {
  const plan = PLANK_PLANS[plank]!;
  const segment = plan.segmentAt[y] ?? 0;
  let start = 0;
  let end: number = COURT.height;
  for (const joint of plan.joints) {
    if (joint <= y) start = joint;
    if (joint > y) {
      end = joint;
      break;
    }
  }
  return { start, end, segment };
}

function grainDarker(plank: number, x: number, y: number): boolean {
  const { start, end, segment } = segmentBounds(plank, y);
  if (y === start && start > 0) return false;
  const count = mixHash(plank, segment, 10) % 3;
  const bodyStart = start > 0 ? start + 1 : start;
  const bodyEnd = end; // exclusive; joint row of the next piece is `end` when end is a joint
  for (let i = 0; i < count; i += 1) {
    const len = 4 + (mixHash(plank, segment, 11 + i) % 7);
    const woodX = plank * PLANK_W + 1 + (mixHash(plank, segment, 21 + i) % (PLANK_W - 1));
    if (x !== woodX) continue;
    const span = bodyEnd - bodyStart - len;
    if (span < 0) continue;
    const y0 = bodyStart + (span === 0 ? 0 : mixHash(plank, segment, 31 + i) % (span + 1));
    if (y >= y0 && y < y0 + len && y < bodyEnd) return true;
  }
  return false;
}

function boardShadow(y: number): number {
  if (y === FLOOR_TOP) return 2;
  if (y === FLOOR_TOP + 1 || y === FLOOR_TOP + 2) return 1;
  return 0;
}

/** Shared plank colour: gap, joint, grain, then the caller's board shadow. */
function plankColor(
  x: number,
  y: number,
  ramp: readonly string[],
  base: number,
  gapDrop: 'wood' | 'paint',
  lighten: number,
  shadow: number,
): string {
  const plank = Math.floor(x / PLANK_W);
  const localX = x % PLANK_W;
  const plan = PLANK_PLANS[plank]!;
  const segment = plan.segmentAt[y] ?? 0;
  const delta = shadeDelta(plank, segment);
  const last = ramp.length - 1;
  let index = base + delta;
  if (localX === 0) {
    if (gapDrop === 'paint') index = base + delta - 1;
    else index = base + Math.min(delta, 0) - 2;
  } else if (isJoint(plank, y) && y > 0) {
    index = base + delta - 2;
  } else if (grainDarker(plank, x, y)) {
    index = base + delta - 1;
  }
  index += lighten;
  index -= shadow;
  return ramp[clampIndex(index, last)]!;
}

function floorTone(
  x: number,
  y: number,
  ramp: readonly string[],
  base: number,
  gapDrop: 'wood' | 'paint',
  lighten: number,
): string {
  return plankColor(x, y, ramp, base, gapDrop, lighten, boardShadow(y));
}

/** Select-stage bands, screen y. Floor starts under the baseline stripe. */
export const SELECT_WALL_TOP = 20;
export const SELECT_WALL_BOTTOM = 59;
export const SELECT_WALL_LINE_Y = 60;
export const SELECT_BOARD_TOP = 61;
export const SELECT_BOARD_BOTTOM = 70;
export const SELECT_BASELINE_Y = 71;
export const SELECT_FLOOR_TOP = 72;
export const SELECT_FLOOR_BOTTOM = 103;

export const SELECT_LAMP_CX = 90;
export const SELECT_LAMP_CY = 95;
export const SELECT_LAMP_RX = 50;
export const SELECT_LAMP_RY = 8;

export function inSelectLamp(x: number, y: number): boolean {
  const dx = (x + 0.5 - SELECT_LAMP_CX) / SELECT_LAMP_RX;
  const dy = (y + 0.5 - SELECT_LAMP_CY) / SELECT_LAMP_RY;
  return dx * dx + dy * dy <= 1;
}

function selectBoardShadow(y: number): number {
  if (y === SELECT_FLOOR_TOP || y === SELECT_FLOOR_TOP + 1) return 2;
  return 0;
}

/** Select floor without the lamp: dark planks, board shadow on the first two rows. */
export function selectFloorColor(x: number, y: number, lighten = 0): string {
  return plankColor(
    x,
    y,
    TEAM.paleta.parkietCiemny,
    LIGHT_BASE,
    'wood',
    lighten,
    selectBoardShadow(y),
  );
}

/** Lamp circle: same planks in the light ramp, one shade brighter. */
export function selectLampColor(x: number, y: number): string {
  return plankColor(x, y, TEAM.paleta.parkietJasny, LIGHT_BASE, 'wood', 1, selectBoardShadow(y));
}

/** Full select-stage pixel, including wall, boards, floor and lamp. */
export function selectStageColor(x: number, y: number): string {
  const p = TEAM.paleta;
  if (y >= SELECT_WALL_TOP && y <= SELECT_WALL_BOTTOM) return p.czarny.swiatlo;
  if (y === SELECT_WALL_LINE_Y) return p.czerwony.baza;
  if (y >= SELECT_BOARD_TOP && y <= SELECT_BOARD_BOTTOM) return p.czerwony.cien;
  if (y === SELECT_BASELINE_Y) return p.bialy.baza;
  if (y >= SELECT_FLOOR_TOP && y <= SELECT_FLOOR_BOTTOM) {
    return inSelectLamp(x, y) ? selectLampColor(x, y) : selectFloorColor(x, y);
  }
  return p.czarny.swiatlo;
}

/** Hex colour of one court pixel. Drawn once into the court texture. */
export function courtColor(x: number, y: number): string {
  const ink = courtPixel(x, y);
  const p = TEAM.paleta;
  if (ink === 'stands') return p.czarny.baza;
  if (ink === 'ad') return p.czerwony.cien;
  if (ink === 'adLight') return p.bialy.baza;
  if (ink === 'line') {
    if (y > COURT.baselineY && x % PLANK_W === 0) return p.liniaSzczelina;
    return p.bialy.baza;
  }
  if (ink === 'paint') {
    return floorTone(x, y, p.poleDeski, PAINT_BASE, 'paint', 0);
  }
  const ramp = insideThree(x, y) ? p.parkietJasny : p.parkietCiemny;
  return floorTone(x, y, ramp, LIGHT_BASE, 'wood', 0);
}

export function courtImage(): string[] {
  const pixels: string[] = [];
  for (let y = 0; y < COURT.height; y += 1) {
    for (let x = 0; x < COURT.width; x += 1) {
      pixels.push(courtColor(x, y));
    }
  }
  return pixels;
}
