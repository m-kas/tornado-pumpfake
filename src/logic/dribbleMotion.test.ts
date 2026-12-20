import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import {
  dribbleMotion,
  dribbleShownY,
  gameDribbleEnabled,
  selectBallShadowAlpha,
  selectDribbleEnabled,
} from './dribbleMotion';
import { selectDribbleAt, selectLoopMs } from './selectDribble';

describe('dribble motion', () => {
  const cycle = CONFIG.fx.dribbleGameCycleMs;

  it('returns integer positions, hand height at the top and floor contact once per cycle', () => {
    let contacts = 0;
    let sawTop = false;
    let sawFloor = false;
    for (let t = 0; t < cycle; t += 1) {
      const sample = dribbleMotion(t, cycle, 1);
      expect(Number.isInteger(sample.x)).toBe(true);
      expect(Number.isInteger(sample.y)).toBe(true);
      expect(sample.x).toBe(CONFIG.fx.dribbleHandX);
      if (sample.contact) contacts += 1;
      if (t === 0) {
        expect(sample.y).toBe(CONFIG.fx.dribbleHandY);
        expect(sample.frame).toBe('dribbleB');
        sawTop = true;
      }
      if (sample.onFloor) {
        expect(sample.y).toBe(CONFIG.fx.dribbleFloorY);
        expect(sample.frame).toBe('dribbleA');
        sawFloor = true;
      }
    }
    expect(sawTop && sawFloor).toBe(true);
    expect(contacts).toBe(1);
  });

  it('uses the left-hand x and keeps one contact on the select cycle', () => {
    const selectCycle = CONFIG.fx.dribbleSelectCycleMs;
    let contacts = 0;
    for (let t = 0; t < selectCycle; t += 1) {
      const sample = dribbleMotion(t, selectCycle, -1);
      expect(sample.x).toBe(-CONFIG.fx.dribbleHandX);
      if (sample.contact) contacts += 1;
    }
    expect(contacts).toBe(1);
    const top = dribbleMotion(0, selectCycle, -1);
    expect(top.y).toBe(CONFIG.fx.dribbleHandY);
    expect(top.frame).toBe('dribbleB');
  });

  it('draws the ball on the floor in every cycle at 16.7 ms steps', () => {
    for (const cycle of [CONFIG.fx.dribbleGameCycleMs, CONFIG.fx.dribbleSelectCycleMs]) {
      const hits = new Set<number>();
      let prev = -16.7;
      for (let t = 0; t < cycle * 8; t += 16.7) {
        const y = dribbleShownY(prev, t, cycle, 1);
        if (y === CONFIG.fx.dribbleFloorY) hits.add(Math.floor(t / cycle));
        prev = t;
      }
      for (let c = 0; c < 7; c += 1) {
        expect(hits.has(c), `cycle ${cycle} #${c}`).toBe(true);
      }
    }
  });

  it('darkens the select shadow when the ball is low', () => {
    const high = selectBallShadowAlpha(CONFIG.fx.dribbleHandY);
    const low = selectBallShadowAlpha(CONFIG.fx.dribbleFloorY);
    expect(low).toBeGreaterThan(high);
    expect(selectBallShadowAlpha(CONFIG.fx.dribbleFloorY - 2)).toBe(low);
    expect(selectBallShadowAlpha(CONFIG.fx.dribbleFloorY - 3)).toBe(high);
  });

  it('keeps game dribble under reduced motion and holds the select ball', () => {
    expect(gameDribbleEnabled(true)).toBe(true);
    expect(gameDribbleEnabled(false)).toBe(true);
    expect(selectDribbleEnabled(true)).toBe(false);
    expect(selectDribbleEnabled(false)).toBe(true);
    const held = selectDribbleAt(200, 1, true);
    expect(held.phase).toBe('hold');
    expect(held.y).toBe(CONFIG.fx.dribbleHandY);
  });
});

describe('select dribble choreography', () => {
  it('crossovers after 4 dribbles, then twice on the other hand', () => {
    const cycle = CONFIG.fx.dribbleSelectCycleMs;
    const first = CONFIG.fx.selectDribblesBeforeCross * cycle;
    const before = selectDribbleAt(first - 1, 1, false);
    expect(before.phase).toBe('dribble');
    expect(before.hand).toBe(1);
    const cross = selectDribbleAt(first + 10, 1, false);
    expect(cross.phase).toBe('cross');
    const otherAt = first + CONFIG.crossoverAnimMs + 10;
    const other = selectDribbleAt(otherAt, 1, false);
    expect(other.phase).toBe('dribble');
    expect(other.hand).toBe(-1);
    expect(other.flip).toBe(true);
    expect(selectDribbleAt(0, -1, false).hand).toBe(-1);
    expect(selectLoopMs()).toBeGreaterThan(first);
  });
});
