import { describe, expect, it } from 'vitest';
import { GAME_WIDTH } from '../config';
import { ATK, ballInHand } from '../gfx/actors';
import { COURT } from '../gfx/court';
import { measureTextWidth } from '../gfx/fontGlyphs';
import {
  BALL_SHEET,
  ballRect,
  formatScoreResult,
  highestBallTop,
  LABEL_BANDS_Y,
  meterCenterY,
  meterRect,
  openCenterY,
  openClearsFakeBalls,
  pickLabelCenterY,
  plateSize,
  rectsOverlap,
  RESULT_LINE1_MAX_PX,
  resultHoldMs,
  type Rect,
} from './labelLayout';

describe('labelLayout', () => {
  const feetY = COURT.playerFeetY;
  const feetX = COURT.sideLeft;

  it('keeps the ball off the shot meter and OPEN for every ATK hold frame', () => {
    for (const height of [22, 24, 26] as const) {
      const meter = meterRect(feetX, feetY, height);
      const openY = openCenterY(feetY);
      const open = plateSize('OPEN');
      const openRect = {
        x: feetX - open.w / 2,
        y: openY - open.h / 2,
        w: open.w,
        h: open.h,
      };

      for (const frame of Object.values(ATK)) {
        if (ballInHand(frame) === null) continue;
        const ball = ballRect(feetX, feetY, frame);
        expect(ball).not.toBeNull();
        expect(rectsOverlap(meter, ball!)).toBe(false);
        expect(rectsOverlap(openRect, ball!)).toBe(false);
      }
    }
  });

  it('places OPEN at least 2 px above the highest fake-frame ball', () => {
    expect(openClearsFakeBalls(feetY, 2)).toBe(true);
  });

  it('raises the meter 1 px by counting the full 6×6 ball sheet', () => {
    expect(BALL_SHEET).toBe(6);
    const sheetTop = highestBallTop(feetY);
    // Old 4×4 body sat 1 px lower (half-extent 2 vs 3).
    const bodyTop = sheetTop + 1;
    const fromSheet = sheetTop - 1 - 6 / 2;
    const fromBody = bodyTop - 1 - 6 / 2;
    expect(fromSheet).toBe(fromBody - 1);
    // Clearance path must be the one that wins for gather-height sprites.
    expect(meterCenterY(feetY, 26)).toBe(fromSheet);
  });

  it('holds multi-line results longer than single-line ones', () => {
    expect(resultHoldMs('BLOCKED!')).toBe(800);
    expect(resultHoldMs('BLOCKED!\nrzut bez OPEN')).toBe(1100);
  });

  it('picks the first court-label band that clears actors and the ball', () => {
    expect(LABEL_BANDS_Y).toEqual([96, 140, 34]);
    const plate = plateSize('FAUL W ATAKU\nobrońca stał przed tobą');
    // Empty court → mid band.
    expect(pickLabelCenterY(plate, [])).toBe(96);

    const midBlock: Rect = { x: 60, y: 80, w: 60, h: 40 };
    expect(pickLabelCenterY(plate, [midBlock])).toBe(140);

    const midAndLow: Rect[] = [
      { x: 60, y: 80, w: 60, h: 40 },
      { x: 50, y: 120, w: 80, h: 50 },
    ];
    expect(pickLabelCenterY(plate, midAndLow)).toBe(34);

    // All bands blocked → fall back to the first (mid).
    const allBlocked: Rect[] = [
      ...midAndLow,
      { x: 40, y: 20, w: 100, h: 40 },
    ];
    expect(pickLabelCenterY(plate, allBlocked)).toBe(96);
  });

  it('keeps PRZEJRZAŁ CIĘ! off OPEN when both are visible', () => {
    const plate = plateSize('PRZEJRZAŁ CIĘ!');
    const open = plateSize('OPEN');
    const openY = openCenterY(feetY);
    const openRect: Rect = {
      x: feetX - open.w / 2,
      y: openY - open.h / 2,
      w: open.w,
      h: open.h,
    };
    // Low wing (140) would cut through OPEN — picker must skip it.
    const atLow: Rect = {
      x: GAME_WIDTH / 2 - plate.w / 2,
      y: 140 - plate.h / 2,
      w: plate.w,
      h: plate.h,
    };
    expect(rectsOverlap(atLow, openRect)).toBe(true);

    const cy = pickLabelCenterY(plate, [openRect]);
    expect(cy).not.toBe(140);
    const placed: Rect = {
      x: GAME_WIDTH / 2 - plate.w / 2,
      y: cy - plate.h / 2,
      w: plate.w,
      h: plate.h,
    };
    expect(rectsOverlap(placed, openRect)).toBe(false);
  });

  it('formats score results as at most two lines with a 168 px line-1 cap', () => {
    expect(RESULT_LINE1_MAX_PX).toBe(168);
    expect(formatScoreResult({ kind: 'SWISH', points: 21 })).toBe('SWISH\n+21');
    expect(
      formatScoreResult({ kind: 'SWISH', points: 21, ankleBreaker: true }),
    ).toBe('ANKLE BREAKER! SWISH\n+21');
    expect(formatScoreResult({ kind: 'SWISH', points: 21, buzzer: true })).toBe(
      'SWISH · BUZZER!\n+21',
    );
    // Ankle + kind + buzzer still fits under 168 px → buzzer stays on line 1.
    const ankleBuzz = formatScoreResult({
      kind: 'SWISH',
      points: 21,
      ankleBreaker: true,
      buzzer: true,
    });
    expect(ankleBuzz.split('\n')).toHaveLength(2);
    expect(measureTextWidth(ankleBuzz.split('\n')[0]!)).toBeLessThanOrEqual(
      RESULT_LINE1_MAX_PX,
    );
    expect(ankleBuzz).toBe('ANKLE BREAKER! SWISH · BUZZER!\n+21');
  });
});
