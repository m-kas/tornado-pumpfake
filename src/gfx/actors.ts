import type { HairColor, RosterPlayer, SkinTone } from '../data/roster';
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
  fake: 4,
  gather: 5,
  release: 6,
  layupA: 7,
  layupB: 8,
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

export const ATK_FRAMES = 9;
export const DEF_FRAMES = 10;

type Arms = 'down' | 'guard' | 'up' | 'set' | 'block' | 'one' | 'flail' | 'cross';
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
  { arms: 'up', stance: 'stand', lean: 0, bob: 0, step: 0 },
  { arms: 'set', stance: 'stand', lean: 0, bob: 0, step: 0 },
  { arms: 'block', stance: 'stand', lean: 0, bob: 0, step: 0 },
  { arms: 'one', stance: 'knees', lean: 1, bob: 0, step: 1 },
  { arms: 'one', stance: 'air', lean: 1, bob: 0, step: 0 },
];

const DEF_POSES: Pose[] = [
  { arms: 'guard', stance: 'knees', lean: 0, bob: 0, step: 0 },
  { arms: 'guard', stance: 'knees', lean: 0, bob: 1, step: 0 },
  { arms: 'guard', stance: 'knees', lean: 0, bob: 0, step: -1 },
  { arms: 'guard', stance: 'knees', lean: 0, bob: 0, step: 1 },
  { arms: 'up', stance: 'air', lean: 0, bob: 0, step: 0 },
  { arms: 'block', stance: 'air', lean: 0, bob: 0, step: 0 },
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
  } else if (arms === 'set') {
    // Shot gather: hands beside the head, ball sits above (see ballInHand).
    vLine(grid, 2 + lean, y - 5, 5, 's');
    vLine(grid, 13 + lean, y - 5, 5, 's');
    plot(grid, 2 + lean, y - 6, 's');
    plot(grid, 13 + lean, y - 6, 's');
  } else if (arms === 'block') {
    hLine(grid, 1 + lean, y - 7, 14, 's');
    vLine(grid, 1 + lean, y - 6, 6, 's');
    vLine(grid, 14 + lean, y - 6, 6, 's');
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

export function attackerFrames(height: number, nr: number): string[][] {
  return ATK_POSES.map((pose) => drawPose(pose, height, nr));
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
export function ballInHand(frame: number): { x: number; y: number } | null {
  switch (frame) {
    case ATK.dribbleA:
      return { x: 6, y: -9 };
    case ATK.dribbleB:
      return { x: 6, y: -14 };
    case ATK.crossA:
      return { x: 1, y: -12 };
    case ATK.crossB:
      return { x: -2, y: -12 };
    case ATK.fake:
      return { x: 0, y: -20 };
    case ATK.gather:
      return { x: 0, y: -34 };
    case ATK.release:
      return null;
    case ATK.layupA:
      return { x: 6, y: -24 };
    case ATK.layupB:
      return { x: 4, y: -30 };
    default:
      return { x: 6, y: -10 };
  }
}

export const KITS = {
  attacker: 'domowy',
  defender: 'drugi',
} as const satisfies Record<string, KitId>;
