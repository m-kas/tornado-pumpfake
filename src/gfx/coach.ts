/**
 * Coach sprite (Etap 9). Same head as players; longer torso and legs;
 * black tracksuit, red side stripes, whistle, two extra poses.
 */

import { DEFAULT_HAIRSTYLE, type Hairstyle } from '../data/roster';
import {
  ACTOR_HEADROOM,
  ACTOR_W,
  COACH_FRAME,
  DEF_POSES,
  actorGridHeight,
  closeEyes,
  drawHair,
  type Pose,
} from './actors';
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

const TORSO_W = 10;

type CoachArms = Pose['arms'] | 'whistle' | 'fingerA' | 'fingerB';

function extraTorso(height: number): number {
  return Math.max(0, height - 26);
}

function drawSleeveArm(
  grid: string[],
  x: number,
  y: number,
  length: number,
  ink: string,
  outerDx: number,
): void {
  const sleeveH = Math.max(1, length - 1);
  vLine(grid, x, y, sleeveH, 'k');
  // Outer red stripe, like the pants, when the neighboring pixel is free.
  const stripeX = x + outerDx;
  if (stripeX >= 0 && stripeX < ACTOR_W) {
    for (let i = 0; i < sleeveH; i += 1) {
      const row = grid[y + i];
      if (row && row[stripeX] === '.') plot(grid, stripeX, y + i, 'p');
    }
  }
  plot(grid, x, y + Math.max(0, length - 1), ink);
}

function drawCoachArms(grid: string[], arms: CoachArms, lean: number, shoulderY: number): void {
  const y = shoulderY;
  const left = 's';
  const right = 'd';
  if (arms === 'whistle') {
    // Right hand lifts the whistle to the mouth. Keep ink off row 0 (outline only).
    drawSleeveArm(grid, 2 + lean, y, 5, left, -1);
    vLine(grid, 12 + lean, y - 4, 4, 'k');
    plot(grid, 12 + lean, y - 5, right);
    plot(grid, 11 + lean, y - 5, 'g');
    plot(grid, 10 + lean, y - 5, 'g');
    return;
  }
  if (arms === 'fingerA' || arms === 'fingerB') {
    const wag = arms === 'fingerA' ? 0 : 1;
    drawSleeveArm(grid, 2 + lean, y, 5, left, -1);
    vLine(grid, 12 + lean, y - 4, 4, 'k');
    plot(grid, 12 + lean + wag, y - 5, right);
    return;
  }
  if (arms === 'guard') {
    vLine(grid, 1 + lean, y - 4, 4, 'k');
    plot(grid, 1 + lean, y - 4, 'k');
    plot(grid, 0 + lean, y - 4, left);
    vLine(grid, 14 + lean, y - 4, 4, 'k');
    plot(grid, 15 + lean, y - 4, right);
    // Outer sleeve stripe where the grid still has a free pixel.
    for (let i = 0; i < 4; i += 1) {
      const leftStripe = 0 + lean;
      const rightStripe = 15 + lean;
      if (leftStripe >= 0 && grid[y - 4 + i]?.[leftStripe] === '.') plot(grid, leftStripe, y - 4 + i, 'p');
      if (rightStripe < ACTOR_W && grid[y - 4 + i]?.[rightStripe] === '.') plot(grid, rightStripe, y - 4 + i, 'p');
    }
    return;
  }
  if (arms === 'up') {
    vLine(grid, 3 + lean, y - 6, 5, 'k');
    plot(grid, 3 + lean, y - 7, left);
    vLine(grid, 12 + lean, y - 6, 5, 'k');
    plot(grid, 12 + lean, y - 7, right);
    return;
  }
  if (arms === 'reach') {
    vLine(grid, 2 + lean, y - 7, 6, 'k');
    plot(grid, 1 + lean, y - 7, left);
    plot(grid, 3 + lean, y - 7, left);
    vLine(grid, 13 + lean, y - 7, 6, 'k');
    plot(grid, 12 + lean, y - 7, right);
    plot(grid, 14 + lean, y - 7, right);
    return;
  }
  if (arms === 'leanArms') {
    if (lean < 0) {
      vLine(grid, 1 + lean, y - 6, 5, 'k');
      plot(grid, 0 + lean, y - 6, left);
      hLine(grid, 5 + lean, y + 2, 5, 'k');
      plot(grid, 10 + lean, y + 2, right);
    } else {
      vLine(grid, 14 + lean, y - 6, 5, 'k');
      plot(grid, 15 + lean, y - 6, right);
      hLine(grid, 6 + lean, y + 2, 5, 'k');
      plot(grid, 5 + lean, y + 2, left);
    }
    return;
  }
  if (arms === 'windmill') {
    vLine(grid, 1 + lean, y - 6, 5, 'k');
    plot(grid, 0 + lean, y - 6, left);
    vLine(grid, 14 + lean, y + 1, 4, 'k');
    plot(grid, 15 + lean, y + 4, right);
    return;
  }
  if (arms === 'windmill2') {
    vLine(grid, 14 + lean, y - 6, 5, 'k');
    plot(grid, 15 + lean, y - 6, right);
    vLine(grid, 1 + lean, y + 1, 4, 'k');
    plot(grid, 0 + lean, y + 4, left);
    return;
  }
  if (arms === 'prop') {
    vLine(grid, 1 + lean, y + 1, 3, 'k');
    plot(grid, 0 + lean, y + 3, left);
    vLine(grid, 14 + lean, y + 1, 3, 'k');
    plot(grid, 15 + lean, y + 3, right);
    return;
  }
  // down / fallback
  drawSleeveArm(grid, 2 + lean, y, 5, left, -1);
  drawSleeveArm(grid, 13 + lean, y, 5, right, 1);
}

function drawCoachPants(
  grid: string[],
  lean: number,
  pantsY: number,
  height: number,
  stance: Pose['stance'],
  step: -1 | 0 | 1,
  outerLeg: number,
): void {
  const foot = height - 1;
  if (stance === 'sitCam') {
    fillRect(grid, 4, Math.min(pantsY, foot - 5), 8, 2, 'k');
    plot(grid, 4, Math.min(pantsY, foot - 5), 'p');
    plot(grid, 11, Math.min(pantsY, foot - 5), 'p');
    fillRect(grid, 3, foot - 3, 4, 2, 'b');
    fillRect(grid, 9, foot - 3, 4, 2, 'b');
    plot(grid, 3, foot - 3, 'a');
    plot(grid, 12, foot - 3, 'a');
    hLine(grid, 3, foot - 1, 4, 'e');
    hLine(grid, 9, foot - 1, 4, 'e');
    return;
  }
  const spread = stance === 'knees' || stance === 'sit';
  // Four pixels per leg so the black cloth reads wider than the red side stripe.
  const legW = 4;
  let leftX = spread ? 2 : 3;
  let rightX = spread ? 10 : 9;
  if (outerLeg > 0 && lean < 0) leftX = Math.max(0, leftX - outerLeg);
  if (outerLeg > 0 && lean > 0) rightX = Math.min(ACTOR_W - legW, rightX + outerLeg);
  const leftDrop = step < 0 ? 0 : step > 0 ? 2 : 0;
  const rightDrop = step > 0 ? 0 : step < 0 ? 2 : 0;
  const leftSock = foot - 2 - leftDrop;
  const rightSock = foot - 2 - rightDrop;
  const paintLeg = (x: number, from: number, sock: number, outerLeft: boolean) => {
    const stripeX = outerLeft ? x : x + legW - 1;
    for (let y = from; y <= sock; y += 1) {
      for (let dx = 0; dx < legW; dx += 1) plot(grid, x + dx, y, 'k');
      plot(grid, stripeX, y, 'p');
    }
    for (let dx = 0; dx < legW; dx += 1) {
      plot(grid, x + dx, sock + 1, 'b');
      plot(grid, x + dx, sock + 2, 'e');
    }
    plot(grid, outerLeft ? x : x + legW - 1, sock + 1, 'a');
  };
  paintLeg(leftX, pantsY + leftDrop, leftSock, true);
  paintLeg(rightX, pantsY + rightDrop, rightSock, false);
}

function drawCoachPose(
  pose: Pose,
  height: number,
  nr: string,
  fryzura: Hairstyle,
  arms: CoachArms = pose.arms,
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
  const baseTorso =
    pose.stance === 'knees' || pose.stance === 'sit' || pose.stance === 'sitCam' ? 6 : 7;
  const torsoH = baseTorso + extraTorso(height);
  const tx = 3 + lean;
  fillRect(grid, tx, ty, TORSO_W, torsoH, 'k');
  // Covered shoulders — long-sleeve jacket, no bare skin on the torso corners.
  plot(grid, tx, ty, 'k');
  plot(grid, tx + TORSO_W - 1, ty, 'k');
  for (let x = tx + 3; x <= tx + 6; x += 1) plot(grid, x, ty, 't');
  plot(grid, tx + 4, ty, 'd');
  plot(grid, tx + 5, ty, 'd');
  // Jacket zipper.
  vLine(grid, tx + 4, ty + 1, Math.min(3, torsoH - 1), 'u');
  // Waist hem: lighter stripe so the jacket separates from the pants.
  if (torsoH >= 2) hLine(grid, tx, ty + torsoH - 1, TORSO_W, 'u');

  const pantsY = ty + torsoH;
  drawCoachPants(grid, lean, pantsY, gridH, pose.stance, pose.step, pose.outerLeg ?? 0);
  drawCoachArms(grid, arms, lean, ty);
  const field = numberFieldRect(nr, tx, ty, TORSO_W, torsoH);
  if (field) stampNumber(grid, nr, field);
  // 1 px cord to the collar, then 2 px of silver just under it, above the number.
  plot(grid, tx + 4, ty - 1, 'u');
  plot(grid, tx + 4, ty, 'g');
  plot(grid, tx + 5, ty, 'g');
  return silhouetteOutline(grid);
}

export function coachFrames(
  height: number,
  nr: string = '00',
  fryzura: Hairstyle = DEFAULT_HAIRSTYLE,
): string[][] {
  const frames = DEF_POSES.map((pose) => drawCoachPose(pose, height, nr, fryzura));
  frames.push(closeEyes(frames[0] ?? []), closeEyes(frames[1] ?? []));
  const ready = DEF_POSES[0]!;
  frames[COACH_FRAME.whistle] = drawCoachPose(ready, height, nr, fryzura, 'whistle');
  frames[COACH_FRAME.fingerA] = drawCoachPose(ready, height, nr, fryzura, 'fingerA');
  frames[COACH_FRAME.fingerB] = drawCoachPose(ready, height, nr, fryzura, 'fingerB');
  return frames;
}
