import type { HairColor, HandId, RosterPlayer, SkinTone } from '../data/roster';
import { appearanceOf } from '../data/roster';
import { HEIGHT_PX, type KitId } from './palette';
import {
  applyStripes,
  blank,
  fillRect,
  hLine,
  numberFieldRect,
  plot,
  silhouetteOutline,
  stampNumber,
  vLine,
} from './grid';

export const ACTOR_W = 16;
/** Jersey torso width in px (edge stripes + number field). */
export const TORSO_W = 10;

export const ATK = {
  dribbleA: 0,
  dribbleB: 1,
  crossA: 2,
  crossB: 3,
  /** Pump-fake: ball at chest, forearms in, 1 px lower. */
  fakeSet: 4,
  /** Pump-fake: hands at face height (mid rise / mid fall). */
  fakeFace: 5,
  /** Pump-fake: elbows bent, ball above the head between the hands. */
  fakePump: 6,
  /** Pump-fake: like set, no squat. */
  fakeBack: 7,
  gather: 8,
  /** Shot release: throwing arm up with a hook, guide hand beside the head. */
  release: 9,
  /** Same arms as release, lower jump. */
  followThrough: 10,
  /** Feet down, arms dropping. */
  land: 11,
  layupA: 12,
  layupB: 13,
} as const;

export const DEF = {
  readyA: 0,
  readyB: 1,
  slideA: 2,
  slideB: 3,
  jump: 4,
  block: 5,
  leanL: 6,
  leanR: 7,
  stagger: 8,
  fall: 9,
} as const;

export const ATK_FRAMES = 14;
export const DEF_FRAMES = 10;

type Arms =
  | 'down'
  | 'guard'
  | 'up'
  | 'set'
  | 'chest'
  | 'face'
  | 'pump'
  | 'shoot'
  | 'drop'
  | 'reach'
  | 'one'
  | 'flail'
  | 'cross';
type Stance = 'stand' | 'knees' | 'air' | 'sit';

type Pose = {
  arms: Arms;
  stance: Stance;
  lean: number;
  bob: number;
  step: -1 | 0 | 1;
};

const ATK_POSES: Pose[] = [
  { arms: 'down', stance: 'stand', lean: 0, bob: 0, step: 0 },
  { arms: 'down', stance: 'stand', lean: 0, bob: 1, step: 1 },
  { arms: 'cross', stance: 'knees', lean: -1, bob: 0, step: -1 },
  { arms: 'cross', stance: 'knees', lean: 1, bob: 0, step: 1 },
  // fakeSet: chest gather, silhouette 1 px lower
  { arms: 'chest', stance: 'stand', lean: 0, bob: 1, step: 0 },
  // fakeFace: hands at face — mid pump so the ball stays near the hands
  { arms: 'face', stance: 'stand', lean: 0, bob: 0, step: 0 },
  // fakePump: ball overhead between hands
  { arms: 'pump', stance: 'stand', lean: 0, bob: 0, step: 0 },
  // fakeBack: chest without the squat
  { arms: 'chest', stance: 'stand', lean: 0, bob: 0, step: 0 },
  { arms: 'set', stance: 'stand', lean: 0, bob: 0, step: 0 },
  // release / followThrough share shoot arms (jump height is visual-only)
  { arms: 'shoot', stance: 'air', lean: 0, bob: 0, step: 0 },
  { arms: 'shoot', stance: 'air', lean: 0, bob: 0, step: 0 },
  { arms: 'drop', stance: 'stand', lean: 0, bob: 0, step: 0 },
  { arms: 'one', stance: 'knees', lean: 1, bob: 0, step: 1 },
  { arms: 'one', stance: 'air', lean: 1, bob: 0, step: 0 },
];

const DEF_POSES: Pose[] = [
  { arms: 'guard', stance: 'knees', lean: 0, bob: 0, step: 0 },
  { arms: 'guard', stance: 'knees', lean: 0, bob: 1, step: 0 },
  { arms: 'guard', stance: 'knees', lean: 0, bob: 0, step: -1 },
  { arms: 'guard', stance: 'knees', lean: 0, bob: 0, step: 1 },
  { arms: 'up', stance: 'air', lean: 0, bob: 0, step: 0 },
  // Block: two separate arms up with open palms (no horizontal bar).
  { arms: 'reach', stance: 'air', lean: 0, bob: 0, step: 0 },
  { arms: 'guard', stance: 'knees', lean: -2, bob: 0, step: 0 },
  { arms: 'guard', stance: 'knees', lean: 2, bob: 0, step: 0 },
  { arms: 'flail', stance: 'knees', lean: -2, bob: 0, step: 1 },
  { arms: 'flail', stance: 'sit', lean: 0, bob: 0, step: 0 },
];

function drawArms(grid: string[], arms: Arms, lean: number, shoulderY: number): void {
  const y = shoulderY;
  if (arms === 'down') {
    vLine(grid, 2 + lean, y, 5, 's');
    vLine(grid, 13 + lean, y, 5, 's');
    plot(grid, 2 + lean, y + 5, 's');
    plot(grid, 13 + lean, y + 5, 's');
  } else if (arms === 'guard') {
    vLine(grid, 1 + lean, y - 4, 5, 's');
    vLine(grid, 14 + lean, y - 4, 5, 's');
    plot(grid, 0 + lean, y - 4, 's');
    plot(grid, 15 + lean, y - 4, 's');
  } else if (arms === 'up') {
    vLine(grid, 3 + lean, y - 6, 6, 's');
    vLine(grid, 12 + lean, y - 6, 6, 's');
    plot(grid, 3 + lean, y - 7, 's');
    plot(grid, 12 + lean, y - 7, 's');
  } else if (arms === 'chest') {
    // Pump-fake set/back: forearms tuck in; hands meet above the jersey number.
    vLine(grid, 3 + lean, y - 1, 4, 's');
    vLine(grid, 12 + lean, y - 1, 4, 's');
    plot(grid, 5 + lean, y - 1, 's');
    plot(grid, 10 + lean, y - 1, 's');
    plot(grid, 6 + lean, y - 1, 's');
    plot(grid, 9 + lean, y - 1, 's');
  } else if (arms === 'face') {
    // Mid pump-fake: hands at face height so the rising ball stays ≤2 px away.
    vLine(grid, 3 + lean, y - 4, 4, 's');
    vLine(grid, 12 + lean, y - 4, 4, 's');
    plot(grid, 5 + lean, y - 5, 's');
    plot(grid, 10 + lean, y - 5, 's');
    plot(grid, 6 + lean, y - 5, 's');
    plot(grid, 9 + lean, y - 5, 's');
  } else if (arms === 'pump') {
    // Pump-fake peak: elbows bent, hands above the head — ball between them.
    vLine(grid, 4 + lean, y - 1, 3, 's');
    vLine(grid, 11 + lean, y - 1, 3, 's');
    vLine(grid, 3 + lean, y - 6, 4, 's');
    vLine(grid, 12 + lean, y - 6, 4, 's');
    plot(grid, 5 + lean, y - 7, 's');
    plot(grid, 10 + lean, y - 7, 's');
    plot(grid, 6 + lean, y - 7, 's');
    plot(grid, 9 + lean, y - 7, 's');
  } else if (arms === 'set') {
    // Shot gather: hands beside the head, ball sits above (see ballInHand).
    vLine(grid, 2 + lean, y - 5, 5, 's');
    vLine(grid, 13 + lean, y - 5, 5, 's');
    plot(grid, 2 + lean, y - 6, 's');
    plot(grid, 13 + lean, y - 6, 's');
  } else if (arms === 'shoot') {
    // Release / follow-through (right-handed base): throwing arm up with a 2 px hook
    // kept on-grid above the scalp; guide hand beside the head.
    vLine(grid, 12 + lean, y - 7, 8, 's');
    plot(grid, 13 + lean, y - 7, 's');
    plot(grid, 14 + lean, y - 7, 's');
    vLine(grid, 2 + lean, y - 4, 4, 's');
    plot(grid, 2 + lean, y - 5, 's');
  } else if (arms === 'drop') {
    // Land: arms falling after the release.
    vLine(grid, 3 + lean, y - 1, 4, 's');
    vLine(grid, 12 + lean, y - 3, 5, 's');
    plot(grid, 13 + lean, y - 3, 's');
  } else if (arms === 'reach') {
    // Defender block: two separate arms straight up, open palms, no bar.
    vLine(grid, 2 + lean, y - 8, 8, 's');
    vLine(grid, 13 + lean, y - 8, 8, 's');
    plot(grid, 1 + lean, y - 8, 's');
    plot(grid, 3 + lean, y - 8, 's');
    plot(grid, 12 + lean, y - 8, 's');
    plot(grid, 14 + lean, y - 8, 's');
  } else if (arms === 'one') {
    vLine(grid, 13 + lean, y - 8, 8, 's');
    plot(grid, 14 + lean, y - 8, 's');
    vLine(grid, 2 + lean, y, 4, 's');
  } else if (arms === 'flail') {
    vLine(grid, 1 + lean, y - 5, 4, 's');
    vLine(grid, 14 + lean, y + 1, 4, 's');
    plot(grid, 0 + lean, y - 5, 's');
  } else {
    // Crossover: arms swing beside the torso, never across the jersey number.
    vLine(grid, 1 + lean, y - 1, 4, 's');
    plot(grid, 0 + lean, y + 2, 's');
    vLine(grid, 14 + lean, y, 4, 's');
    plot(grid, 15 + lean, y + 3, 's');
  }
}

function drawLegs(
  grid: string[],
  stance: Stance,
  step: -1 | 0 | 1,
  shortsY: number,
  height: number,
): void {
  const y = shortsY + 2;
  const foot = height - 1;
  if (stance === 'sit') {
    hLine(grid, 2, Math.min(y, foot - 3), 12, 's');
    hLine(grid, 2, Math.min(y + 1, foot - 2), 12, 's');
    fillRect(grid, 2, foot - 1, 3, 2, 'b');
    fillRect(grid, 11, foot - 1, 3, 2, 'b');
    return;
  }
  if (stance === 'air') {
    const knee = Math.min(y + 1, foot - 4);
    fillRect(grid, 4, knee, 2, 3, 's');
    fillRect(grid, 10, knee, 2, 3, 's');
    plot(grid, 4, knee + 3, 'b');
    plot(grid, 5, knee + 3, 'b');
    plot(grid, 10, knee + 3, 'b');
    plot(grid, 11, knee + 3, 'b');
    return;
  }
  const spread = stance === 'knees';
  const leftX = spread ? 3 : 5;
  const rightX = spread ? 11 : 9;
  const leftDrop = step < 0 ? 0 : step > 0 ? 1 : 0;
  const rightDrop = step > 0 ? 0 : step < 0 ? 1 : 0;
  const leftLen = Math.max(2, foot - 1 - (y + leftDrop));
  const rightLen = Math.max(2, foot - 1 - (y + rightDrop));
  vLine(grid, leftX, y + leftDrop, leftLen, 's');
  vLine(grid, leftX + 1, y + leftDrop, leftLen, 's');
  vLine(grid, rightX, y + rightDrop, rightLen, 's');
  vLine(grid, rightX + 1, y + rightDrop, rightLen, 's');
  fillRect(grid, leftX, foot - 1, 2, 2, 'b');
  fillRect(grid, rightX, foot - 1, 2, 2, 'b');
}

export function drawPose(pose: Pose, height: number, nr: number): string[] {
  const grid = blank(ACTOR_W, height);
  const sit = pose.stance === 'sit' ? Math.min(6, Math.max(0, height - 18)) : 0;
  const bob = pose.bob;
  const lean = pose.lean;
  const headY = 1 + bob + sit;
  fillRect(grid, 5 + lean, headY, 6, 5, 's');
  fillRect(grid, 5 + lean, headY, 6, 2, 'h');
  plot(grid, 4 + lean, headY + 1, 'h');
  plot(grid, 11 + lean, headY + 1, 'h');
  plot(grid, 6 + lean, headY + 3, 'y');
  plot(grid, 9 + lean, headY + 3, 'y');

  const torsoY = headY + 6;
  const torsoH = pose.stance === 'knees' || pose.stance === 'sit' ? 6 : 7;
  const torsoX = 3 + lean;
  fillRect(grid, torsoX, torsoY, TORSO_W, torsoH, 'k');
  const shortsY = torsoY + torsoH;
  fillRect(grid, 4 + lean, shortsY, 8, 2, 'w');
  drawLegs(grid, pose.stance, pose.step, shortsY, height);
  drawArms(grid, pose.arms, lean, torsoY);
  const field = numberFieldRect(nr, torsoX, torsoY, TORSO_W, torsoH);
  applyStripes(grid, field);
  // Side lampasy on torso edges — never inside the number field.
  const edgeInField = (x: number, y: number) =>
    !!field && x >= field.x && x < field.x + field.w && y >= field.y && y < field.y + field.h;
  for (let y = torsoY; y < torsoY + torsoH; y += 1) {
    for (const x of [torsoX, torsoX + TORSO_W - 1]) {
      if (grid[y]?.[x] === 'k' && !edgeInField(x, y)) plot(grid, x, y, 'p');
    }
  }
  if (field) stampNumber(grid, nr, field);
  return silhouetteOutline(grid);
}

/** Jersey torso band used for kit contrast checks (skip head / legs). */
export function torsoRows(grid: readonly string[]): string[] {
  const height = grid.length;
  const top = Math.max(0, Math.floor(height * 0.28));
  const bottom = Math.min(height, Math.floor(height * 0.62));
  return grid.slice(top, bottom);
}

/** Flip a sprite grid horizontally (left-handed attacker). */
export function mirrorGrid(grid: readonly string[]): string[] {
  return grid.map((row) => [...row].reverse().join(''));
}

export function attackerFrames(
  height: number,
  nr: number,
  hand: HandId = 'prawa',
): string[][] {
  const frames = ATK_POSES.map((pose) => drawPose(pose, height, nr));
  if (hand === 'lewa') return frames.map(mirrorGrid);
  return frames;
}

export function defenderFrames(height: number, nr: number): string[][] {
  return DEF_POSES.map((pose) => drawPose(pose, height, nr));
}

/** Head and shoulders, same pixels as the standing frame. */
export function portraitOf(body: readonly string[]): string[] {
  return body.slice(0, 16).map((row) => row.padEnd(ACTOR_W, '.').slice(0, ACTOR_W));
}

export function heightOf(player: RosterPlayer): 22 | 24 | 26 {
  return HEIGHT_PX[appearanceOf(player).wzrost];
}

export function lookOf(player: RosterPlayer): { skin: SkinTone; hair: HairColor } {
  const look = appearanceOf(player);
  return { skin: look.skora, hair: look.wlosy };
}

export function attackerKey(id: string): string {
  return `atk-${id}`;
}

export function defenderKey(id: string): string {
  return `def-${id}`;
}

export function portraitKey(id: string): string {
  return `port-${id}`;
}

/** Ball in the attacker's hand, relative to a feet-anchored sprite. Null = ball has left the hand. */
export function ballInHand(
  frame: number,
  hand: HandId = 'prawa',
): { x: number; y: number } | null {
  let offset: { x: number; y: number } | null;
  switch (frame) {
    case ATK.dribbleA:
      offset = { x: 6, y: -9 };
      break;
    case ATK.dribbleB:
      offset = { x: 6, y: -14 };
      break;
    case ATK.crossA:
      offset = { x: 1, y: -12 };
      break;
    case ATK.crossB:
      offset = { x: -2, y: -12 };
      break;
    case ATK.fakeSet:
      // Bob+1 silhouette: hands just above the jersey number.
      offset = { x: 0, y: -17 };
      break;
    case ATK.fakeFace:
      // Face height — between chest gather and overhead pump.
      offset = { x: 0, y: -22 };
      break;
    case ATK.fakePump:
      // Between the raised hands, just above the scalp.
      offset = { x: 0, y: -25 };
      break;
    case ATK.fakeBack:
      offset = { x: 0, y: -18 };
      break;
    case ATK.gather:
      offset = { x: 0, y: -34 };
      break;
    case ATK.release:
      // Sits on the throwing-hand hook (right-handed base: +x / up).
      offset = { x: 5, y: -25 };
      break;
    case ATK.followThrough:
    case ATK.land:
      offset = null;
      break;
    case ATK.layupA:
      offset = { x: 6, y: -24 };
      break;
    case ATK.layupB:
      offset = { x: 4, y: -30 };
      break;
    default:
      offset = { x: 6, y: -10 };
  }
  if (!offset || hand === 'prawa') return offset;
  return { x: -offset.x, y: offset.y };
}

/** Longest horizontal run of skin pixels in rows above the scalp. */
export function maxSkinRunAboveHead(grid: readonly string[]): number {
  const scalp = headTopRow(grid);
  let longest = 0;
  for (let y = 0; y < scalp; y += 1) {
    const row = grid[y] ?? '';
    let run = 0;
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === 's') {
        run += 1;
        longest = Math.max(longest, run);
      } else {
        run = 0;
      }
    }
  }
  return longest;
}

/** Scalp row in a drawn attacker frame (first hair pixel). */
export function headTopRow(grid: readonly string[]): number {
  for (let y = 0; y < Math.min(8, grid.length); y += 1) {
    if ((grid[y] ?? '').includes('h')) return y;
  }
  return 0;
}

/**
 * Hand skin column bounds for the pump peak — raised hands sit beside / above
 * the scalp (side columns), not the face.
 */
export function handColumnsAboveHead(grid: readonly string[]): { minX: number; maxX: number } | null {
  const scalp = headTopRow(grid);
  let minX = ACTOR_W;
  let maxX = -1;
  for (let y = 0; y <= scalp + 1; y += 1) {
    const row = grid[y] ?? '';
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] !== 's') continue;
      // Ignore face skin in the head band; hands are outboard.
      if (x >= 5 && x <= 10) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
  }
  if (maxX < 0) return null;
  return { minX, maxX };
}

export const KITS = {
  attacker: 'domowy',
  defender: 'drugi',
} as const satisfies Record<string, KitId>;
