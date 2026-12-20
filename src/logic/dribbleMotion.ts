/**
 * Shared standing-dribble path (Etap 8h). Pure — no Phaser.
 * Ball is relative to the feet: top at the hand, bottom 3 px above the floor.
 */

import { CONFIG } from '../config';

export type DribbleHand = 1 | -1;

export type DribbleSample = {
  x: number;
  y: number;
  /** dribbleB when the ball is higher than y −9. */
  frame: 'dribbleA' | 'dribbleB';
  /** True on the first millisecond the ball reaches the floor this cycle. */
  contact: boolean;
  onFloor: boolean;
};

const FX = CONFIG.fx;

function cycleOf(cycleMs: number): number {
  return Math.max(1, Math.round(cycleMs));
}

function wrapMs(timeMs: number, cycleMs: number): number {
  const cycle = cycleOf(cycleMs);
  const t = Math.floor(timeMs);
  return ((t % cycle) + cycle) % cycle;
}

/** Continuous ball height. Fall 45% with acceleration, rise 55% with deceleration. */
export function dribbleBallY(timeMs: number, cycleMs: number): number {
  const cycle = cycleOf(cycleMs);
  const t = wrapMs(timeMs, cycle);
  const fallMs = cycle * FX.dribbleFallShare;
  const top = FX.dribbleHandY;
  const floor = FX.dribbleFloorY;
  if (t < fallMs) {
    const u = fallMs <= 0 ? 1 : t / fallMs;
    return top + (floor - top) * u * u;
  }
  const riseMs = Math.max(1, cycle - fallMs);
  const u = Math.min(1, (t - fallMs) / riseMs);
  const ease = 1 - (1 - u) * (1 - u);
  return floor + (top - floor) * ease;
}

export function dribbleMotion(timeMs: number, cycleMs: number, hand: DribbleHand): DribbleSample {
  const y = Math.round(dribbleBallY(timeMs, cycleMs));
  const yPrev = Math.round(dribbleBallY(timeMs - 1, cycleMs));
  const onFloor = y === FX.dribbleFloorY;
  return {
    x: hand * FX.dribbleHandX,
    y,
    frame: y < FX.dribbleFrameSplitY ? 'dribbleB' : 'dribbleA',
    contact: onFloor && yPrev !== FX.dribbleFloorY,
    onFloor,
  };
}

/** Game and menu demo keep dribbling when motion is reduced. */
export function gameDribbleEnabled(_reducedMotion: boolean): boolean {
  return true;
}

/** Select screen holds the ball in the hand when motion is reduced. */
export function selectDribbleEnabled(reducedMotion: boolean): boolean {
  return !reducedMotion;
}
