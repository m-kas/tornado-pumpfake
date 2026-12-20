/**
 * Game / menu-demo dribble hand after a crossover (Etap 8h).
 * Pure — no Phaser. The ball finishes in the other hand and stays there.
 */

import { CONFIG } from '../config';
import type { HandId } from '../data/roster';
import { attackerKey, attackerMirrorKey, ballInHand } from '../gfx/actors';
import type { DribbleHand } from './dribbleMotion';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function naturalDribbleHand(hand: HandId): DribbleHand {
  return hand === 'lewa' ? -1 : 1;
}

export function otherDribbleHand(hand: DribbleHand): DribbleHand {
  return hand === 1 ? -1 : 1;
}

/** Natural sheet on the player's own hand; mirrored sheet on the other hand. */
export function gameDribbleSheetKey(
  playerId: string,
  natural: DribbleHand,
  current: DribbleHand,
): string {
  return current === natural ? attackerKey(playerId) : attackerMirrorKey(playerId);
}

/** Crossover ball: from the current hand, across the floor, into the other hand. */
export function gameCrossoverBall(
  localMs: number,
  crossMs: number,
  fromHand: DribbleHand,
): { x: number; y: number; frame: 'crossA' | 'crossB' } {
  const u = Math.min(1, Math.max(0, localMs / Math.max(1, crossMs)));
  const from = { x: fromHand * CONFIG.fx.dribbleHandX, y: CONFIG.fx.dribbleHandY };
  const floor = { x: 0, y: CONFIG.fx.dribbleFloorY };
  const to = { x: otherDribbleHand(fromHand) * CONFIG.fx.dribbleHandX, y: CONFIG.fx.dribbleHandY };
  if (u < 0.5) {
    const t = u / 0.5;
    return {
      x: Math.round(lerp(from.x, floor.x, t)),
      y: Math.round(lerp(from.y, floor.y, t)),
      frame: 'crossA',
    };
  }
  const t = (u - 0.5) / 0.5;
  return {
    x: Math.round(lerp(floor.x, to.x, t)),
    y: Math.round(lerp(floor.y, to.y, t)),
    frame: 'crossB',
  };
}

export function crossoverEndX(fromHand: DribbleHand): number {
  return otherDribbleHand(fromHand) * CONFIG.fx.dribbleHandX;
}

/** Sheet side that matches the hand currently holding the ball. */
export function handIdForDribble(hand: DribbleHand): HandId {
  return hand === -1 ? 'lewa' : 'prawa';
}

/** Drive-run ball stays on the dribbling hand. Lay-up returns to the natural hand. */
export function driveRunBallOffset(
  frame: number,
  dribbleHand: DribbleHand,
): { x: number; y: number } | null {
  return ballInHand(frame, handIdForDribble(dribbleHand));
}
