/**
 * Select-screen sheet and confirm pose helpers. No Phaser — tests can
 * check that changing the sheet keeps the current frame.
 */

import type { HandId } from '../data/roster';
import { ATK, attackerKey, attackerMirrorKey } from '../gfx/actors';
import type { DribbleHand } from '../logic/dribbleMotion';

/** Pump-fake confirm frames after GRAJ. Times are ms from confirm start. */
export const SELECT_CONFIRM_STEPS: ReadonlyArray<{ frame: number; at: number }> = [
  { frame: ATK.fakeSet, at: 0 },
  { frame: ATK.fakeFace, at: 100 },
  { frame: ATK.fakePump, at: 200 },
  { frame: ATK.release, at: 320 },
  { frame: ATK.fakeFace, at: 440 },
  { frame: ATK.fakeBack, at: 520 },
];

/** Left hand uses the mirrored sheet so the number stays readable. */
export function selectFacingKey(playerId: string, naturalHand: HandId, hand: DribbleHand): string {
  const naturalLeft = naturalHand === 'lewa';
  const wantLeft = hand < 0;
  return naturalLeft === wantLeft ? attackerKey(playerId) : attackerMirrorKey(playerId);
}

/**
 * Sheet + frame to show. Changing the key keeps `frame`; Phaser
 * `setTexture(key)` without a frame would reset to 0.
 */
export function selectSheetFrame(
  currentFrame: number,
  nextKey: string,
): { key: string; frame: number } {
  return { key: nextKey, frame: currentFrame };
}

/** Ball in the natural hand while posing or with reduced motion. */
export function selectHeldBallOffset(hand: DribbleHand, scale: number): { x: number; y: number } {
  return { x: hand * 6 * scale, y: -8 * scale };
}

/** Walk confirm steps, applying a sheet change after each frame like stickBall. */
export function confirmFramesAfterSheetStick(
  steps: ReadonlyArray<{ frame: number }> = SELECT_CONFIRM_STEPS,
  sheetKey = attackerKey('select'),
): number[] {
  let currentKey = attackerKey('dribble');
  let currentFrame: number = ATK.dribbleA;
  const seen: number[] = [];
  for (const step of steps) {
    currentFrame = step.frame;
    const next = selectSheetFrame(currentFrame, sheetKey);
    if (next.key !== currentKey) currentKey = next.key;
    currentFrame = next.frame;
    seen.push(currentFrame);
  }
  return seen;
}
