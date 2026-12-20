import { describe, expect, it } from 'vitest';
import { TEAM } from '../data/team';
import {
  BUTTON_PRESS_MS,
  darkenHex,
  openFrameAlpha,
  shootFrameLit,
  shootIsPressed,
  tapStillPressed,
} from './buttonPress';

describe('buttonPress', () => {
  it('keeps FAKE pressed for about 100 ms and SHOOT pressed while charging', () => {
    expect(BUTTON_PRESS_MS).toBe(100);
    expect(tapStillPressed(0, 0)).toBe(true);
    expect(tapStillPressed(0, 99)).toBe(true);
    expect(tapStillPressed(0, 100)).toBe(false);
    expect(shootIsPressed(true)).toBe(true);
    expect(shootIsPressed(false)).toBe(false);
  });

  it('lights the SHOOT frame iff OPEN is showing', () => {
    expect(shootFrameLit(true)).toBe(true);
    expect(shootFrameLit(false)).toBe(false);
  });

  it('pulses the OPEN frame and holds it steady under reduced motion', () => {
    expect(openFrameAlpha(0, true)).toBe(1);
    expect(openFrameAlpha(0, false)).toBeCloseTo(0.3);
    expect(openFrameAlpha(300, false)).toBeCloseTo(1);
  });

  it('darkens team faces by about 18% without leaving the derived color as a source literal', () => {
    const darker = darkenHex(TEAM.kolory.glowny);
    expect(darker).not.toBe(TEAM.kolory.glowny);
    expect(darker.startsWith('#')).toBe(true);
  });
});
