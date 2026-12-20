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

/**
 * True on the sample where time crosses the bottom of the cycle — the same
 * beat as the floor tap in the game. The floor dwell is shorter than a frame,
 * so the drawn ball is pinned to the floor on that sample.
 */
export function dribbleCrossedBottom(prevMs: number, nowMs: number, cycleMs: number): boolean {
  const cycle = cycleOf(cycleMs);
  const fallAt = cycle * FX.dribbleFallShare;
  if (!(nowMs > prevMs) || prevMs < 0) return false;
  const prevCycle = Math.floor(prevMs / cycle);
  const nowCycle = Math.floor(nowMs / cycle);
  const prevPhase = prevMs - prevCycle * cycle;
  const nowPhase = nowMs - nowCycle * cycle;
  if (nowCycle === prevCycle) return prevPhase < fallAt && nowPhase >= fallAt;
  if (prevPhase < fallAt) return true;
  return nowPhase >= fallAt;
}

/** Ball height to draw: on the floor on the frame that crosses the bottom. */
export function dribbleShownY(
  prevMs: number,
  nowMs: number,
  cycleMs: number,
  hand: DribbleHand,
): number {
  if (dribbleCrossedBottom(prevMs, nowMs, cycleMs)) return FX.dribbleFloorY;
  return dribbleMotion(nowMs, cycleMs, hand).y;
}

/** Shadow under the select ball darkens in the bottom 2 px of the path. */
export function selectBallShadowAlpha(ballY: number): number {
  return ballY >= FX.dribbleFloorY - 2 ? 0.75 : 0.3;
}

/** Game and menu demo keep dribbling when motion is reduced. */
export function gameDribbleEnabled(_reducedMotion: boolean): boolean {
  return true;
}

/** Select screen holds the ball in the hand when motion is reduced. */
export function selectDribbleEnabled(reducedMotion: boolean): boolean {
  return !reducedMotion;
}
