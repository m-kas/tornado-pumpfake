import type { HairColor, Hairstyle, HandId, RosterPlayer, SkinTone } from '../data/roster';
import { DEFAULT_HAIRSTYLE, appearanceOf } from '../data/roster';
import { HEIGHT_PX, type KitId } from './palette';
import {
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
/** One empty row above the head so the outline over the hair is not clipped. */
export const ACTOR_HEADROOM = 1;

/** Drawn grid height: body height plus the headroom row. Feet stay on the last row. */
export function actorGridHeight(height: number): number {
  return height + ACTOR_HEADROOM;
}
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
  /** Feet down; swan-neck wrist stays (Etap 6b §5). */
  land: 11,
  layupA: 12,
  layupB: 13,
  /** Closed-eye copies, appended at the end of the sheet (Etap 8h). */
  dribbleABlink: 14,
  dribbleBBlink: 15,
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
  staggerA: 8,
  staggerB: 9,
  fall: 10,
  /** Closed-eye copies, appended at the end of the sheet (Etap 8h). */
  readyABlink: 11,
  readyBBlink: 12,
} as const;

export const ATK_FRAMES = 16;
export const DEF_FRAMES = 13;

/** Coach extras appended after the defender blink pair. */
export const COACH_FRAME = {
  whistle: 13,
  fingerA: 14,
  fingerB: 15,
} as const;
export const COACH_FRAMES = 16;

type Arms =
  | 'down'
  | 'guard'
  | 'up'
  | 'set'
  | 'chest'
  | 'face'
  | 'pump'
  | 'shoot'
  | 'swan'
  | 'reach'
  | 'one'
  | 'flail'
  | 'windmill'
  | 'windmill2'
  | 'leanArms'
  | 'prop'
  | 'cross';
type Stance = 'stand' | 'knees' | 'air' | 'sit' | 'sitCam';

export type Pose = {
  arms: Arms;
  stance: Stance;
  lean: number;
  bob: number;
  step: -1 | 0 | 1;
  /** Extra head offset beyond torso lean (lean poses). */
  headExtra?: number;
  /** Outer-leg kick for lean (positive = further out on lean side). */
  outerLeg?: number;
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
  // release: shoot arms; followThrough + land keep swan-neck wrist
  { arms: 'shoot', stance: 'air', lean: 0, bob: 0, step: 0 },
  { arms: 'swan', stance: 'air', lean: 0, bob: 0, step: 0 },
  { arms: 'swan', stance: 'stand', lean: 0, bob: 0, step: 0 },
  { arms: 'one', stance: 'knees', lean: 1, bob: 0, step: 1 },
  { arms: 'one', stance: 'air', lean: 1, bob: 0, step: 0 },
];

export const DEF_POSES: Pose[] = [
  { arms: 'guard', stance: 'knees', lean: 0, bob: 0, step: 0 },
  { arms: 'guard', stance: 'knees', lean: 0, bob: 1, step: 0 },
  { arms: 'guard', stance: 'knees', lean: 0, bob: 0, step: -1 },
  { arms: 'guard', stance: 'knees', lean: 0, bob: 0, step: 1 },
  { arms: 'up', stance: 'air', lean: 0, bob: 0, step: 0 },
  // Block: two separate arms up with open palms (no horizontal bar).
  { arms: 'reach', stance: 'air', lean: 0, bob: 0, step: 0 },
  // leanL: body −2, head −1 more, outer (left) leg out, inner arm low / outer up
  { arms: 'leanArms', stance: 'knees', lean: -2, bob: 0, step: -1, headExtra: -1, outerLeg: 2 },
  // leanR: mirror of leanL
  { arms: 'leanArms', stance: 'knees', lean: 2, bob: 0, step: 1, headExtra: 1, outerLeg: 2 },
  // stagger A/B: torso back, windmill arms, one foot raised (swap)
  { arms: 'windmill', stance: 'knees', lean: -2, bob: 0, step: 1 },
  { arms: 'windmill2', stance: 'knees', lean: -1, bob: 1, step: -1 },
  // ankle-breaker fall: sit facing camera, hands propped behind
  { arms: 'prop', stance: 'sitCam', lean: 0, bob: 0, step: 0 },
];

function drawArms(grid: string[], arms: Arms, lean: number, shoulderY: number): void {
  const y = shoulderY;
  const left = 's';
  const right = 'd';
  if (arms === 'down') {
    vLine(grid, 2 + lean, y, 5, left);
    vLine(grid, 13 + lean, y, 5, right);
    plot(grid, 2 + lean, y + 5, left);
    plot(grid, 13 + lean, y + 5, right);
  } else if (arms === 'guard') {
    vLine(grid, 1 + lean, y - 4, 5, left);
    vLine(grid, 14 + lean, y - 4, 5, right);
    plot(grid, 0 + lean, y - 4, left);
    plot(grid, 15 + lean, y - 4, right);
  } else if (arms === 'up') {
    vLine(grid, 3 + lean, y - 6, 6, left);
    vLine(grid, 12 + lean, y - 6, 6, right);
    plot(grid, 3 + lean, y - 7, left);
    plot(grid, 12 + lean, y - 7, right);
  } else if (arms === 'chest') {
    // Pump-fake set/back: forearms tuck in; hands meet above the jersey number.
    vLine(grid, 3 + lean, y - 1, 4, left);
    vLine(grid, 12 + lean, y - 1, 4, right);
    plot(grid, 5 + lean, y - 1, left);
    plot(grid, 10 + lean, y - 1, right);
    plot(grid, 6 + lean, y - 1, left);
    plot(grid, 9 + lean, y - 1, right);
  } else if (arms === 'face') {
    // Mid pump-fake: hands at face height so the rising ball stays ≤2 px away.
    vLine(grid, 3 + lean, y - 4, 4, left);
    vLine(grid, 12 + lean, y - 4, 4, right);
    plot(grid, 5 + lean, y - 5, left);
    plot(grid, 10 + lean, y - 5, right);
    plot(grid, 6 + lean, y - 5, left);
    plot(grid, 9 + lean, y - 5, right);
  } else if (arms === 'pump') {
    // Pump-fake peak: elbows bent, hands above the head — ball between them.
    vLine(grid, 4 + lean, y - 1, 3, left);
    vLine(grid, 11 + lean, y - 1, 3, right);
    vLine(grid, 3 + lean, y - 6, 4, left);
    vLine(grid, 12 + lean, y - 6, 4, right);
    plot(grid, 5 + lean, y - 7, left);
    plot(grid, 10 + lean, y - 7, right);
    plot(grid, 6 + lean, y - 7, left);
    plot(grid, 9 + lean, y - 7, right);
  } else if (arms === 'set') {
    // Shot gather: hands beside the head, ball sits above (see ballInHand).
    vLine(grid, 2 + lean, y - 5, 5, left);
    vLine(grid, 13 + lean, y - 5, 5, right);
    plot(grid, 2 + lean, y - 6, left);
    plot(grid, 13 + lean, y - 6, right);
  } else if (arms === 'shoot' || arms === 'swan') {
    // Release / follow / land: throwing arm up with a 2 px swan-neck hook;
    // guide hand beside the head.
    vLine(grid, 12 + lean, y - 7, 8, right);
    plot(grid, 13 + lean, y - 7, right);
    plot(grid, 14 + lean, y - 7, right);
    vLine(grid, 2 + lean, y - 4, 4, left);
    plot(grid, 2 + lean, y - 5, left);
  } else if (arms === 'leanArms') {
    // Inner arm low across body, outer arm raised (lean sign decides which).
    if (lean < 0) {
      // Leaning left: left = outer (up), right = inner (low across).
      vLine(grid, 1 + lean, y - 6, 6, left);
      plot(grid, 0 + lean, y - 6, left);
      hLine(grid, 5 + lean, y + 2, 5, right);
      plot(grid, 10 + lean, y + 2, right);
    } else {
      vLine(grid, 14 + lean, y - 6, 6, right);
      plot(grid, 15 + lean, y - 6, right);
      hLine(grid, 6 + lean, y + 2, 5, left);
      plot(grid, 5 + lean, y + 2, left);
    }
  } else if (arms === 'windmill') {
    vLine(grid, 1 + lean, y - 6, 5, left);
    plot(grid, 0 + lean, y - 6, left);
    vLine(grid, 14 + lean, y + 1, 4, right);
    plot(grid, 15 + lean, y + 4, right);
  } else if (arms === 'windmill2') {
    vLine(grid, 14 + lean, y - 6, 5, right);
    plot(grid, 15 + lean, y - 6, right);
    vLine(grid, 1 + lean, y + 1, 4, left);
    plot(grid, 0 + lean, y + 4, left);
  } else if (arms === 'prop') {
    // Hands propped behind the hips while sitting.
    vLine(grid, 1 + lean, y + 1, 3, left);
    plot(grid, 0 + lean, y + 3, left);
    vLine(grid, 14 + lean, y + 1, 3, right);
    plot(grid, 15 + lean, y + 3, right);
  } else if (arms === 'reach') {
    // Defender block: two separate arms straight up, open palms, no bar.
    // Hands sit 1 px below the old peak so row 0 can hold the outline.
    vLine(grid, 2 + lean, y - 7, 7, left);
    vLine(grid, 13 + lean, y - 7, 7, right);
    plot(grid, 1 + lean, y - 7, left);
    plot(grid, 3 + lean, y - 7, left);
    plot(grid, 12 + lean, y - 7, right);
    plot(grid, 14 + lean, y - 7, right);
  } else if (arms === 'one') {
    // Lay-up reach: hands 1 px lower so the outline above them is not clipped.
    vLine(grid, 13 + lean, y - 7, 7, right);
    plot(grid, 14 + lean, y - 7, right);
    vLine(grid, 2 + lean, y, 4, left);
  } else if (arms === 'flail') {
    vLine(grid, 1 + lean, y - 5, 4, left);
    vLine(grid, 14 + lean, y + 1, 4, right);
    plot(grid, 0 + lean, y - 5, left);
  } else {
    // Crossover: arms swing beside the torso, never across the jersey number.
    vLine(grid, 1 + lean, y - 1, 4, left);
    plot(grid, 0 + lean, y + 2, left);
    vLine(grid, 14 + lean, y, 4, right);
    plot(grid, 15 + lean, y + 3, right);
  }
}

/** Wrist of the throwing arm, same place on that arm in every attacker frame. */
function throwingWrist(arms: Arms, lean: number, ty: number): { x: number; y: number } {
  if (arms === 'down') return { x: 13 + lean, y: ty + 4 };
  if (arms === 'cross') return { x: 14 + lean, y: ty + 2 };
  if (arms === 'chest') return { x: 12 + lean, y: ty + 1 };
  if (arms === 'face') return { x: 12 + lean, y: ty - 2 };
  if (arms === 'pump') return { x: 12 + lean, y: ty - 4 };
  if (arms === 'set') return { x: 13 + lean, y: ty - 2 };
  if (arms === 'shoot' || arms === 'swan') return { x: 12 + lean, y: ty - 5 };
  if (arms === 'one') return { x: 13 + lean, y: ty - 4 };
  return { x: 13 + lean, y: ty + 4 };
}

export function drawHair(grid: string[], style: Hairstyle, headLean: number, hy: number): void {
  if (style === 'jez') {
    fillRect(grid, 5 + headLean, hy, 6, 1, 'h');
    plot(grid, 5 + headLean, hy + 1, 'h');
    plot(grid, 10 + headLean, hy + 1, 'h');
    plot(grid, 7 + headLean, hy, 'l');
    return;
  }
  if (style === 'krecone') {
    // Rounded mass: solid cap on hy−1, then two full rows. Shine sits on the lit pixels.
    hLine(grid, 6 + headLean, hy - 1, 4, 'h');
    fillRect(grid, 4 + headLean, hy, 8, 2, 'h');
    plot(grid, 6 + headLean, hy - 1, 'l');
    plot(grid, 5 + headLean, hy, 'l');
    plot(grid, 9 + headLean, hy, 'l');
    plot(grid, 7 + headLean, hy + 1, 'l');
    plot(grid, 11 + headLean, hy + 1, 'l');
    return;
  }
  if (style === 'opaska') {
    fillRect(grid, 5 + headLean, hy, 6, 1, 'h');
    plot(grid, 6 + headLean, hy, 'l');
    hLine(grid, 4 + headLean, hy + 1, 8, 'r');
    plot(grid, 7 + headLean, hy + 1, 't');
    plot(grid, 8 + headLean, hy + 1, 't');
    return;
  }
  // krotkie: 2 hair rows and temple pixels, as before.
  fillRect(grid, 5 + headLean, hy, 6, 2, 'h');
  plot(grid, 4 + headLean, hy + 1, 'h');
  plot(grid, 11 + headLean, hy + 1, 'h');
  plot(grid, 6 + headLean, hy, 'l');
  plot(grid, 7 + headLean, hy, 'l');
}

function inNumberField(
  field: { x: number; y: number; w: number; h: number } | null,
  x: number,
  y: number,
): boolean {
  return !!field && x >= field.x && x < field.x + field.w && y >= field.y && y < field.y + field.h;
}

function drawJerseyDetails(
  grid: string[],
  tx: number,
  ty: number,
  torsoH: number,
  field: ReturnType<typeof numberFieldRect>,
): void {
  // Sleeveless: top corners are bare shoulders.
  plot(grid, tx, ty, 's');
  plot(grid, tx + TORSO_W - 1, ty, 'd');
  // Neckline trim with a 2 px neck cut-out.
  for (let x = tx + 3; x <= tx + 6; x += 1) plot(grid, x, ty, 't');
  plot(grid, tx + 4, ty, 'd');
  plot(grid, tx + 5, ty, 'd');
  // Symmetric 2 px side stripes; the number field wins on the inner column.
  for (let y = ty; y < ty + torsoH; y += 1) {
    for (const x of [tx, tx + 1, tx + 8, tx + 9]) {
      if (y === ty && (x === tx || x === tx + 9)) continue;
      if (inNumberField(field, x, y)) continue;
      const ch = grid[y]?.[x];
      if (ch === 'k' || ch === 'p' || ch === 'f' || ch === 't') plot(grid, x, y, 'p');
    }
  }
  // White-kit cloth shade, including the number-field cloth. Digits stay 'n'.
  // Home kit palette paints 'f' as the jersey color.
  const shadeCloth = (x: number, y: number) => {
    if (grid[y]?.[x] === 'k') plot(grid, x, y, 'f');
  };
  for (let y = ty + 1; y < ty + torsoH; y += 1) shadeCloth(tx + 7, y);
  const hem = ty + torsoH - 1;
  for (let x = tx + 2; x <= tx + 7; x += 1) shadeCloth(x, hem);
}

function drawShorts(grid: string[], lean: number, sy: number): void {
  const x0 = 4 + lean;
  fillRect(grid, x0, sy, 8, 3, 'w');
  hLine(grid, x0, sy, 8, 'u');
  vLine(grid, x0, sy, 3, 'm');
  vLine(grid, x0 + 7, sy, 3, 'm');
  plot(grid, 7 + lean, sy + 2, '.');
  plot(grid, 8 + lean, sy + 2, '.');
}

function drawFoot(
  grid: string[],
  x: number,
  sockY: number,
  outerLeft: boolean,
  sole: boolean,
): void {
  plot(grid, x, sockY, 'c');
  plot(grid, x + 1, sockY, 'c');
  const upperY = sockY + 1;
  plot(grid, x, upperY, outerLeft ? 'a' : 'b');
  plot(grid, x + 1, upperY, outerLeft ? 'b' : 'a');
  if (sole) {
    plot(grid, x, upperY + 1, 'e');
    plot(grid, x + 1, upperY + 1, 'e');
  }
}

function drawLegs(
  grid: string[],
  stance: Stance,
  step: -1 | 0 | 1,
  shortsY: number,
  height: number,
  outerLeg = 0,
  lean = 0,
): void {
  const y = shortsY + 3;
  const foot = height - 1;
  if (stance === 'sitCam') {
    // Sitting facing camera: shorts stay visible, soles of both shoes toward viewer.
    const shoeTop = shortsY + 3;
    const available = foot - shoeTop + 1;
    const upperRows = Math.max(1, Math.min(2, available - 1));
    const soleY = shoeTop + upperRows;
    for (let row = shoeTop; row < soleY; row += 1) {
      fillRect(grid, 3, row, 4, 1, 'b');
      fillRect(grid, 9, row, 4, 1, 'b');
    }
    plot(grid, 3, shoeTop, 'a');
    plot(grid, 12, shoeTop, 'a');
    hLine(grid, 3, soleY, 4, 'e');
    hLine(grid, 9, soleY, 4, 'e');
    return;
  }
  if (stance === 'sit') {
    hLine(grid, 2, Math.min(y, foot - 3), 12, 's');
    hLine(grid, 2, Math.min(y + 1, foot - 2), 12, 's');
    fillRect(grid, 2, foot - 2, 3, 1, 'c');
    fillRect(grid, 11, foot - 2, 3, 1, 'c');
    fillRect(grid, 2, foot - 1, 3, 1, 'b');
    fillRect(grid, 11, foot - 1, 3, 1, 'b');
    plot(grid, 2, foot - 1, 'a');
    plot(grid, 13, foot - 1, 'a');
    hLine(grid, 2, foot, 3, 'e');
    hLine(grid, 11, foot, 3, 'e');
    return;
  }
  if (stance === 'air') {
    // Same airborne shoe row as the old 2 px shorts (legs used to start at shortsY+2).
    const knee = Math.min(shortsY + 3, foot - 4);
    // Sock then upper, no sole; lowest shoe pixel stays at knee+3.
    const sockY = knee + 2;
    vLine(grid, 4, knee, Math.max(1, sockY - knee), 's');
    vLine(grid, 5, knee, Math.max(1, sockY - knee), 'd');
    vLine(grid, 10, knee, Math.max(1, sockY - knee), 's');
    vLine(grid, 11, knee, Math.max(1, sockY - knee), 'd');
    drawFoot(grid, 4, sockY, true, false);
    drawFoot(grid, 10, sockY, false, false);
    return;
  }
  const spread = stance === 'knees';
  let leftX = spread ? 3 : 5;
  let rightX = spread ? 11 : 9;
  // Outer leg kicked further out on lean.
  if (outerLeg > 0 && lean < 0) leftX = Math.max(0, leftX - outerLeg);
  if (outerLeg > 0 && lean > 0) rightX = Math.min(ACTOR_W - 2, rightX + outerLeg);
  // Raised foot for stagger (step points at the planted side).
  const leftDrop = step < 0 ? 0 : step > 0 ? 2 : 0;
  const rightDrop = step > 0 ? 0 : step < 0 ? 2 : 0;
  const leftSock = foot - 2 - leftDrop;
  const rightSock = foot - 2 - rightDrop;
  const leftLen = Math.max(1, leftSock - (y + leftDrop));
  const rightLen = Math.max(1, rightSock - (y + rightDrop));
  vLine(grid, leftX, y + leftDrop, leftLen, 's');
  vLine(grid, leftX + 1, y + leftDrop, leftLen, 'd');
  vLine(grid, rightX, y + rightDrop, rightLen, 's');
  vLine(grid, rightX + 1, y + rightDrop, rightLen, 'd');
  drawFoot(grid, leftX, leftSock, true, true);
  drawFoot(grid, rightX, rightSock, false, true);
}

export function drawPose(
  pose: Pose,
  height: number,
  nr: number | string,
  fryzura: Hairstyle = DEFAULT_HAIRSTYLE,
  wristband = false,
): string[] {
  const gridH = actorGridHeight(height);
  const grid = blank(ACTOR_W, gridH);
  const sit =
    pose.stance === 'sit' || pose.stance === 'sitCam'
      ? Math.min(6, Math.max(0, height - 18))
      : 0;
  const bob = pose.bob;
  const lean = pose.lean;
  const headLean = lean + (pose.headExtra ?? 0);
  const hy = 1 + ACTOR_HEADROOM + bob + sit;
  fillRect(grid, 5 + headLean, hy, 6, 5, 's');
  for (let row = hy + 2; row <= hy + 4; row += 1) plot(grid, 10 + headLean, row, 'd');
  plot(grid, 6 + headLean, hy + 3, 'y');
  plot(grid, 9 + headLean, hy + 3, 'y');
  plot(grid, 4 + headLean, hy + 3, 's');
  plot(grid, 11 + headLean, hy + 3, 'd');
  plot(grid, 7 + headLean, hy + 5, 'd');
  plot(grid, 8 + headLean, hy + 5, 'd');
  drawHair(grid, fryzura, headLean, hy);

  const ty = hy + 6;
  const torsoH =
    pose.stance === 'knees' || pose.stance === 'sit' || pose.stance === 'sitCam' ? 6 : 7;
  const tx = 3 + lean;
  fillRect(grid, tx, ty, TORSO_W, torsoH, 'k');
  const sy = ty + torsoH;
  drawShorts(grid, lean, sy);
  drawLegs(grid, pose.stance, pose.step, sy, gridH, pose.outerLeg ?? 0, lean);
  drawArms(grid, pose.arms, lean, ty);
  const field = numberFieldRect(nr, tx, ty, TORSO_W, torsoH);
  // Number first so a wide field can cover the inner stripe; trim and shade go on after.
  if (field) stampNumber(grid, nr, field);
  drawJerseyDetails(grid, tx, ty, torsoH, field);
  if (wristband) {
    const wrist = throwingWrist(pose.arms, lean, ty);
    const ch = grid[wrist.y]?.[wrist.x];
    if (ch === 's' || ch === 'd') plot(grid, wrist.x, wrist.y, 'r');
  }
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

/** Closed eyes: the open-eye pixels painted in skin shadow. */
export function closeEyes(grid: readonly string[]): string[] {
  return grid.map((row) => row.replaceAll('y', 'd'));
}

function torsoOf(pose: Pose, height: number): { tx: number; ty: number; torsoH: number } {
  const sit =
    pose.stance === 'sit' || pose.stance === 'sitCam'
      ? Math.min(6, Math.max(0, height - 18))
      : 0;
  const hy = 1 + ACTOR_HEADROOM + pose.bob + sit;
  const ty = hy + 6;
  const torsoH =
    pose.stance === 'knees' || pose.stance === 'sit' || pose.stance === 'sitCam' ? 6 : 7;
  return { tx: 3 + pose.lean, ty, torsoH };
}

/** After a flip, stamp the number so it still reads left to right, then restore the white-kit shade. */
function paintNumberAfterMirror(grid: string[], pose: Pose, height: number, nr: number | string): void {
  const { tx, ty, torsoH } = torsoOf(pose, height);
  const mirroredTx = ACTOR_W - (tx + TORSO_W);
  for (let y = ty; y < ty + torsoH; y += 1) {
    for (let x = mirroredTx; x < mirroredTx + TORSO_W; x += 1) {
      if (grid[y]?.[x] === 'f') plot(grid, x, y, 'k');
    }
  }
  const field = numberFieldRect(nr, mirroredTx, ty, TORSO_W, torsoH);
  if (field) stampNumber(grid, nr, field);
  const shadeCloth = (x: number, y: number) => {
    if (grid[y]?.[x] === 'k') plot(grid, x, y, 'f');
  };
  for (let y = ty + 1; y < ty + torsoH; y += 1) shadeCloth(mirroredTx + 7, y);
  const hem = ty + torsoH - 1;
  for (let x = mirroredTx + 2; x <= mirroredTx + 7; x += 1) shadeCloth(x, hem);
}

function attackerPoseGrid(
  pose: Pose,
  height: number,
  nr: number | string,
  fryzura: Hairstyle,
  mirror: boolean,
): string[] {
  if (!mirror) return drawPose(pose, height, nr, fryzura, true);
  const grid = mirrorGrid(drawPose(pose, height, 0, fryzura, true));
  paintNumberAfterMirror(grid, pose, height, nr);
  return grid;
}

export function attackerFrames(
  height: number,
  nr: number | string,
  hand: HandId = 'prawa',
  fryzura: Hairstyle = DEFAULT_HAIRSTYLE,
): string[][] {
  const mirror = hand === 'lewa';
  const frames = ATK_POSES.map((pose) => attackerPoseGrid(pose, height, nr, fryzura, mirror));
  frames.push(closeEyes(frames[ATK.dribbleA] ?? []), closeEyes(frames[ATK.dribbleB] ?? []));
  return frames;
}

/** Opposite facing of this player's attacker, with the number painted after the flip. */
export function attackerMirrorFrames(
  height: number,
  nr: number | string,
  hand: HandId = 'prawa',
  fryzura: Hairstyle = DEFAULT_HAIRSTYLE,
): string[][] {
  return attackerFrames(height, nr, hand === 'lewa' ? 'prawa' : 'lewa', fryzura);
}

export function defenderFrames(
  height: number,
  nr: number | string,
  fryzura: Hairstyle = DEFAULT_HAIRSTYLE,
): string[][] {
  const frames = DEF_POSES.map((pose) => drawPose(pose, height, nr, fryzura, false));
  frames.push(closeEyes(frames[DEF.readyA] ?? []), closeEyes(frames[DEF.readyB] ?? []));
  return frames;
}

export function attackerBlinkFrame(frame: number, closed: boolean): number {
  if (!closed) return frame;
  if (frame === ATK.dribbleA || frame === ATK.dribbleABlink) return ATK.dribbleABlink;
  if (frame === ATK.dribbleB || frame === ATK.dribbleBBlink) return ATK.dribbleBBlink;
  return frame;
}

export function defenderBlinkFrame(frame: number, closed: boolean): number {
  if (!closed) return frame;
  if (frame === DEF.readyA || frame === DEF.readyABlink) return DEF.readyABlink;
  if (frame === DEF.readyB || frame === DEF.readyBBlink) return DEF.readyBBlink;
  return frame;
}

export function isAttackerDribbleFrame(frame: number): boolean {
  return (
    frame === ATK.dribbleA ||
    frame === ATK.dribbleB ||
    frame === ATK.dribbleABlink ||
    frame === ATK.dribbleBBlink
  );
}

/** Head and shoulders, same pixels as the standing frame. */
export function portraitOf(body: readonly string[]): string[] {
  // Skip the headroom row so the portrait still starts at the old top of the head.
  return body.slice(ACTOR_HEADROOM, ACTOR_HEADROOM + 16).map((row) => row.padEnd(ACTOR_W, '.').slice(0, ACTOR_W));
}

export function heightOf(player: RosterPlayer): number {
  if (typeof player.wzrostPx === 'number' && player.wzrostPx > 0) return player.wzrostPx;
  return HEIGHT_PX[appearanceOf(player).wzrost];
}

export function lookOf(player: RosterPlayer): { skin: SkinTone; hair: HairColor; fryzura: Hairstyle } {
  const look = appearanceOf(player);
  return { skin: look.skora, hair: look.wlosy, fryzura: look.fryzura };
}

/** Skin and skin-shadow both count as skin for hand / scalp helpers. */
export function isSkinInk(ch: string | undefined): boolean {
  return ch === 's' || ch === 'd';
}

export function attackerKey(id: string): string {
  return `atk-${id}`;
}

/** Match, menu demo and VS card always use the player's own sheet. */
export function matchAttackerKey(id: string): string {
  return attackerKey(id);
}

/** Other-hand sheet: body flipped, number painted after the flip. */
export function attackerMirrorKey(id: string): string {
  return `atk-${id}-m`;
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
    case ATK.dribbleABlink:
      offset = { x: 6, y: -9 };
      break;
    case ATK.dribbleB:
    case ATK.dribbleBBlink:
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
      if (isSkinInk(row[x])) {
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
    const row = grid[y] ?? '';
    if (row.includes('h') || row.includes('l')) return y;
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
      if (!isSkinInk(row[x])) continue;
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
