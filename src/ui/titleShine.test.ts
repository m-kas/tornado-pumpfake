import { describe, expect, it } from 'vitest';
import { TEAM } from '../data/team';
import {
  TITLE_COLOR,
  TITLE_SHINE_COLOR,
  TITLE_SHINE_LETTER_MS,
  TITLE_SHINE_LINE2_DELAY_MS,
  titleShineChannelDelta,
  titleShineStartMs,
} from './titleShine';

describe('titleShine', () => {
  it('uses TEAM off-white base and pure white shine with ≥50 delta per channel', () => {
    expect(TITLE_COLOR).toBe(TEAM.paleta.bialy.cien);
    expect(TITLE_SHINE_COLOR).toBe(TEAM.paleta.bialy.swiatlo);

    const delta = titleShineChannelDelta();
    expect(delta.r).toBeGreaterThanOrEqual(50);
    expect(delta.g).toBeGreaterThanOrEqual(50);
    expect(delta.b).toBeGreaterThanOrEqual(50);
  });

  it('waves L→R at 80 ms per letter with line 2 delayed +60 ms', () => {
    expect(TITLE_SHINE_LETTER_MS).toBe(80);
    expect(TITLE_SHINE_LINE2_DELAY_MS).toBe(60);
    expect(titleShineStartMs(0, 0)).toBe(0);
    expect(titleShineStartMs(0, 1)).toBe(80);
    expect(titleShineStartMs(1, 0)).toBe(60);
    expect(titleShineStartMs(1, 2)).toBe(60 + 160);
  });
});
