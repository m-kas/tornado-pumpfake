/**
 * Select-screen dribble choreography (Etap 8h): 4 dribbles, crossover,
 * 2 dribbles on the other hand, crossover back. Pure — no Phaser.
 */

import { CONFIG } from '../config';
import { dribbleMotion, selectDribbleEnabled, type DribbleHand } from './dribbleMotion';

export type SelectDribbleView = {
  hand: DribbleHand;
  phase: 'hold' | 'dribble' | 'cross';
  x: number;
  y: number;
  frame: 'dribbleA' | 'dribbleB' | 'crossA' | 'crossB';
  /** Mirror the sprite while the ball is on the other hand. */
  flip: boolean;
  contact: boolean;
};

function wrapMs(timeMs: number, loopMs: number): number {
  const loop = Math.max(1, Math.round(loopMs));
  const t = Math.floor(timeMs);
  return ((t % loop) + loop) % loop;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function crossBall(
  localMs: number,
  crossMs: number,
  fromHand: DribbleHand,
): { x: number; y: number; frame: 'crossA' | 'crossB' } {
  const u = Math.min(1, Math.max(0, localMs / Math.max(1, crossMs)));
  const from = { x: fromHand * CONFIG.fx.dribbleHandX, y: CONFIG.fx.dribbleHandY };
  const floor = { x: 0, y: CONFIG.fx.dribbleFloorY };
  const to = { x: -fromHand * CONFIG.fx.dribbleHandX, y: CONFIG.fx.dribbleHandY };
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

export function selectLoopMs(): number {
  const fx = CONFIG.fx;
  return (
    fx.selectDribblesBeforeCross * fx.dribbleSelectCycleMs +
    CONFIG.crossoverAnimMs +
    fx.selectDribblesOtherHand * fx.dribbleSelectCycleMs +
    CONFIG.crossoverAnimMs
  );
}

export function selectDribbleAt(
  timeMs: number,
  startHand: DribbleHand,
  reducedMotion: boolean,
): SelectDribbleView {
  if (!selectDribbleEnabled(reducedMotion)) {
    return {
      hand: startHand,
      phase: 'hold',
      x: startHand * CONFIG.fx.dribbleHandX,
      y: CONFIG.fx.dribbleHandY,
      frame: 'dribbleA',
      flip: false,
      contact: false,
    };
  }

  const fx = CONFIG.fx;
  const cycle = fx.dribbleSelectCycleMs;
  const crossMs = CONFIG.crossoverAnimMs;
  const first = fx.selectDribblesBeforeCross * cycle;
  const secondStart = first + crossMs;
  const second = fx.selectDribblesOtherHand * cycle;
  const backStart = secondStart + second;
  const t = wrapMs(timeMs, selectLoopMs());

  if (t < first) {
    const sample = dribbleMotion(t, cycle, startHand);
    return {
      hand: startHand,
      phase: 'dribble',
      x: sample.x,
      y: sample.y,
      frame: sample.frame,
      flip: false,
      contact: sample.contact,
    };
  }
  if (t < secondStart) {
    const ball = crossBall(t - first, crossMs, startHand);
    return {
      hand: startHand,
      phase: 'cross',
      x: ball.x,
      y: ball.y,
      frame: ball.frame,
      flip: false,
      contact: false,
    };
  }
  if (t < backStart) {
    const other = (-startHand) as DribbleHand;
    const sample = dribbleMotion(t - secondStart, cycle, other);
    return {
      hand: other,
      phase: 'dribble',
      x: sample.x,
      y: sample.y,
      frame: sample.frame,
      flip: true,
      contact: sample.contact,
    };
  }
  const ball = crossBall(t - backStart, crossMs, (-startHand) as DribbleHand);
  return {
    hand: (-startHand) as DribbleHand,
    phase: 'cross',
    x: ball.x,
    y: ball.y,
    frame: ball.frame,
    flip: false,
    contact: false,
  };
}

/** Local dribble-cycle time, or null while the ball is held or crossing over. */
export function selectDribbleLocalMs(timeMs: number, reducedMotion: boolean): number | null {
  if (!selectDribbleEnabled(reducedMotion)) return null;
  const fx = CONFIG.fx;
  const cycle = fx.dribbleSelectCycleMs;
  const crossMs = CONFIG.crossoverAnimMs;
  const first = fx.selectDribblesBeforeCross * cycle;
  const secondStart = first + crossMs;
  const second = fx.selectDribblesOtherHand * cycle;
  const backStart = secondStart + second;
  const t = wrapMs(timeMs, selectLoopMs());
  if (t < first) return t;
  if (t < secondStart) return null;
  if (t < backStart) return t - secondStart;
  return null;
}
