import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { attackerKey, attackerMirrorKey } from '../gfx/actors';
import { dribbleMotion, type DribbleHand } from './dribbleMotion';
import { ATK } from '../gfx/actors';
import {
  crossoverEndX,
  driveRunBallOffset,
  gameCrossoverBall,
  gameDribbleSheetKey,
  naturalDribbleHand,
  otherDribbleHand,
} from './gameCrossover';

function maxStep(xs: number[]): number {
  let worst = 0;
  for (let i = 1; i < xs.length; i += 1) {
    worst = Math.max(worst, Math.abs(xs[i]! - xs[i - 1]!));
  }
  return worst;
}

function crossoverThenDribble(start: DribbleHand): {
  endX: number;
  firstDribbleX: number;
  xs: number[];
  handAfter: DribbleHand;
} {
  const crossMs = CONFIG.crossoverAnimMs;
  const xs: number[] = [];
  for (let t = 0; t <= crossMs; t += 16) {
    xs.push(gameCrossoverBall(t, crossMs, start).x);
  }
  const end = gameCrossoverBall(crossMs, crossMs, start);
  xs.push(end.x);
  const handAfter = otherDribbleHand(start);
  const first = dribbleMotion(0, CONFIG.fx.dribbleGameCycleMs, handAfter);
  xs.push(first.x);
  return { endX: end.x, firstDribbleX: first.x, xs, handAfter };
}

describe('game crossover hand', () => {
  it('keeps the ball within 3 px from crossover end into the first dribble', () => {
    const right = crossoverThenDribble(1);
    expect(right.endX).toBe(-CONFIG.fx.dribbleHandX);
    expect(right.firstDribbleX).toBe(-CONFIG.fx.dribbleHandX);
    expect(Math.abs(right.firstDribbleX - right.endX)).toBeLessThanOrEqual(3);
    expect(maxStep(right.xs)).toBeLessThanOrEqual(3);
    expect(gameDribbleSheetKey('leon-k7', 1, right.handAfter)).toBe(attackerMirrorKey('leon-k7'));
  });

  it('returns the ball to the natural hand after two crossovers', () => {
    const first = otherDribbleHand(1);
    const second = otherDribbleHand(first);
    expect(second).toBe(1);
    expect(crossoverEndX(first)).toBe(CONFIG.fx.dribbleHandX);
    expect(dribbleMotion(0, CONFIG.fx.dribbleGameCycleMs, second).x).toBe(CONFIG.fx.dribbleHandX);
    expect(gameDribbleSheetKey('leon-k7', 1, second)).toBe(attackerKey('leon-k7'));
    expect(gameDribbleSheetKey('leon-k7', 1, first)).toBe(attackerMirrorKey('leon-k7'));
  });

  it('mirrors the same hand change for a left-hander', () => {
    const natural = naturalDribbleHand('lewa');
    expect(natural).toBe(-1);
    const left = crossoverThenDribble(natural);
    expect(left.endX).toBe(CONFIG.fx.dribbleHandX);
    expect(left.firstDribbleX).toBe(CONFIG.fx.dribbleHandX);
    expect(Math.abs(left.firstDribbleX - left.endX)).toBeLessThanOrEqual(3);
    expect(maxStep(left.xs)).toBeLessThanOrEqual(3);
    expect(gameDribbleSheetKey('lewy', natural, natural)).toBe(attackerKey('lewy'));
    expect(gameDribbleSheetKey('lewy', natural, left.handAfter)).toBe(attackerMirrorKey('lewy'));
    const back = otherDribbleHand(left.handAfter);
    expect(back).toBe(natural);
    expect(crossoverEndX(left.handAfter)).toBe(-CONFIG.fx.dribbleHandX);
    expect(gameDribbleSheetKey('lewy', natural, back)).toBe(attackerKey('lewy'));
  });

  it('keeps the drive-run ball on the crossover hand, within 3 px', () => {
    const afterCross = crossoverThenDribble(1);
    const runXs = [ATK.dribbleA, ATK.dribbleB, ATK.dribbleA, ATK.dribbleB].map(
      (frame) => driveRunBallOffset(frame, afterCross.handAfter)!.x,
    );
    const xs = [...afterCross.xs, ...runXs];
    expect(runXs.every((x) => x === afterCross.firstDribbleX)).toBe(true);
    expect(maxStep(xs)).toBeLessThanOrEqual(3);
    expect(gameDribbleSheetKey('leon-k7', 1, afterCross.handAfter)).toBe(attackerMirrorKey('leon-k7'));
  });

  it('mirrors the drive-run hand for a left-hander', () => {
    const natural = naturalDribbleHand('lewa');
    const afterCross = crossoverThenDribble(natural);
    const runXs = [ATK.dribbleA, ATK.dribbleB, ATK.dribbleA, ATK.dribbleB].map(
      (frame) => driveRunBallOffset(frame, afterCross.handAfter)!.x,
    );
    const xs = [...afterCross.xs, ...runXs];
    expect(afterCross.firstDribbleX).toBe(CONFIG.fx.dribbleHandX);
    expect(runXs.every((x) => x === CONFIG.fx.dribbleHandX)).toBe(true);
    expect(maxStep(xs)).toBeLessThanOrEqual(3);
    expect(gameDribbleSheetKey('lewy', natural, afterCross.handAfter)).toBe(attackerMirrorKey('lewy'));
  });
});
