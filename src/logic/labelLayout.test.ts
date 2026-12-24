import { describe, expect, it } from 'vitest';
import { COURT_HEIGHT, GAME_WIDTH } from '../config';
import { ATK, ballInHand } from '../gfx/actors';
import { COURT } from '../gfx/court';
import { measureTextWidth } from '../gfx/fontGlyphs';
import {
  BALL_SHEET,
  ballRect,
  formatReleaseCaption,
  formatScoreResult,
  highestBallTop,
  hudObstacleRect,
  LABEL_BANDS_Y,
  LABEL_CLEARANCE_PX,
  LABEL_DRIFT_END_DY,
  LABEL_HOP_PEAK_DY,
  LABEL_HOP_START_DY,
  LABEL_MIN_TOP,
  LABEL_PLATE_SCALE,
  labelMotionRect,
  labelPlateCenterY,
  labelPlateScaleAt,
  meterCenterY,
  meterRect,
  MONEY_BALL_CAPTION,
  MONEY_BALL_CAPTION_MS,
  moneyBadgeObstacleRect,
  openCenterY,
  openClearsFakeBalls,
  pickLabelCenterY,
  plateSize,
  QUALITY_PLATE_END_Y,
  QUALITY_PLATE_START_Y,
  qualityPlateMotionRect,
  rectsOverlap,
  rectsTooClose,
  reflowOrHideResultCenterY,
  RESULT_LINE1_MAX_PX,
  resultHoldMs,
  type Rect,
} from './labelLayout';
import type { ReleaseQuality } from './shot';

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
    const fromSheet = sheetTop - 1 - 10 / 2;
    const fromBody = bodyTop - 1 - 10 / 2;
    expect(fromSheet).toBe(fromBody - 1);
    // Clearance path must be the one that wins for gather-height sprites.
    expect(meterCenterY(feetY, 26)).toBe(fromSheet);
  });

  it('holds multi-line results longer than single-line ones', () => {
    expect(resultHoldMs('BLOCKED!')).toBe(800);
    expect(resultHoldMs('BLOCKED!\nobrońca stał przed tobą')).toBe(1100);
  });

  it('puts OPEN on line 2 of the quality plate and holds it as two lines', () => {
    const qualities: ReleaseQuality[] = ['early', 'ideal', 'late'];
    for (const quality of qualities) {
      const open = formatReleaseCaption(quality, true);
      const closed = formatReleaseCaption(quality, false);
      const contested = formatReleaseCaption(quality, false, true);
      expect(open.split('\n')).toHaveLength(2);
      expect(open.split('\n')[1]).toBe('OPEN!');
      expect(closed.split('\n')).toHaveLength(1);
      expect(closed.includes('OPEN')).toBe(false);
      expect(contested.split('\n')).toEqual([closed, 'KRYTY']);
      expect(resultHoldMs(open)).toBe(1100);
      expect(resultHoldMs(closed)).toBe(800);
      expect(resultHoldMs(contested)).toBe(1100);
    }
    expect(formatReleaseCaption('ideal', true)).toBe('IDEALNIE\nOPEN!');
    expect(formatReleaseCaption('early', true)).toBe('ZA WCZEŚNIE\nOPEN!');
    expect(formatReleaseCaption('late', true)).toBe('ZA PÓŹNO\nOPEN!');
    expect(formatReleaseCaption('ideal', false, true)).toBe('IDEALNIE\nKRYTY');
  });

  it('keeps the release quality plate on the court ≥2 px from other captions', () => {
    expect(QUALITY_PLATE_START_Y).toBe(116);
    expect(QUALITY_PLATE_END_Y).toBe(106);
    const hud = hudObstacleRect();
    const captions = [
      formatReleaseCaption('early', true),
      formatReleaseCaption('ideal', true),
      formatReleaseCaption('late', true),
      formatReleaseCaption('early', false),
      formatReleaseCaption('ideal', false),
      formatReleaseCaption('late', false),
      formatReleaseCaption('early', false, true),
      formatReleaseCaption('ideal', false, true),
      formatReleaseCaption('late', false, true),
    ];
    const others = ['NABRAŁ SIĘ!', 'PRZEJRZAŁ CIĘ!', 'SWISH\n+4', 'MONEY BALL · punkty x2'];

    for (const text of captions) {
      const plate = plateSize(text);
      const motion = qualityPlateMotionRect(plate);
      expect(motion.y).toBeGreaterThanOrEqual(LABEL_MIN_TOP);
      expect(rectsTooClose(motion, hud, LABEL_CLEARANCE_PX)).toBe(false);
      expect(motion.y + motion.h).toBeLessThanOrEqual(COURT_HEIGHT - LABEL_CLEARANCE_PX);

      for (const other of others) {
        const size = plateSize(other);
        const cy = pickLabelCenterY(size, [hud, motion]);
        const placed = labelMotionRect(cy, size);
        expect(placed.y).toBeGreaterThanOrEqual(LABEL_MIN_TOP);
        expect(placed.y + placed.h).toBeLessThanOrEqual(COURT_HEIGHT - LABEL_CLEARANCE_PX);
        expect(rectsTooClose(placed, motion, LABEL_CLEARANCE_PX)).toBe(false);
      }
    }
  });

  it('picks the first court-label band that clears actors and the ball', () => {
    expect(LABEL_BANDS_Y).toEqual([96, 140, 36]);
    expect(LABEL_MIN_TOP).toBe(22);
    expect(LABEL_CLEARANCE_PX).toBe(2);
    const plate = plateSize('FAUL W ATAKU\nobrońca stał przed tobą');
    // Empty court → mid band.
    expect(pickLabelCenterY(plate, [])).toBe(96);

    // Block ends above the low-band motion top (118) with a 2 px gap.
    const midBlock: Rect = { x: 60, y: 70, w: 60, h: 40 };
    expect(pickLabelCenterY(plate, [midBlock])).toBe(140);

    const midAndLow: Rect[] = [
      { x: 60, y: 70, w: 60, h: 40 },
      { x: 50, y: 120, w: 80, h: 50 },
    ];
    const topCy = pickLabelCenterY(plate, midAndLow);
    expect(topCy).toBeGreaterThanOrEqual(36);
    // Top band keeps the whole plate motion under the HUD with ≥2 px gap.
    expect(labelMotionRect(topCy, plate).y).toBeGreaterThanOrEqual(LABEL_MIN_TOP);

    // All bands blocked → fall back to the first (mid).
    const allBlocked: Rect[] = [
      ...midAndLow,
      { x: 40, y: 20, w: 100, h: 40 },
    ];
    expect(pickLabelCenterY(plate, allBlocked)).toBe(96);
  });

  it('keeps ≥2 px clearance from HUD and rejects bands that clip it', () => {
    const plate = plateSize('CZAS!');
    const hud = hudObstacleRect();
    // A centre that would put the plate top at y 20 is shifted until the
    // full motion stays ≥2 px under the HUD.
    const tooHigh = pickLabelCenterY(plate, [hud], GAME_WIDTH / 2, [20 + plate.h / 2, 96]);
    expect(labelMotionRect(tooHigh, plate).y).toBeGreaterThanOrEqual(LABEL_MIN_TOP);
    expect(rectsTooClose(labelMotionRect(tooHigh, plate), hud, LABEL_CLEARANCE_PX)).toBe(false);

    const cy = pickLabelCenterY(plate, [hud]);
    const placed: Rect = {
      x: GAME_WIDTH / 2 - plate.w / 2,
      y: cy - plate.h / 2,
      w: plate.w,
      h: plate.h,
    };
    expect(placed.y).toBeGreaterThanOrEqual(LABEL_MIN_TOP);
    expect(rectsTooClose(placed, hud, LABEL_CLEARANCE_PX)).toBe(false);
  });

  it('keeps PRZEJRZAŁ CIĘ! ≥2 px off OPEN when both are visible', () => {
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
    expect(rectsTooClose(atLow, openRect, LABEL_CLEARANCE_PX)).toBe(true);

    const cy = pickLabelCenterY(plate, [openRect]);
    expect(cy).not.toBe(140);
    const placed: Rect = {
      x: GAME_WIDTH / 2 - plate.w / 2,
      y: cy - plate.h / 2,
      w: plate.w,
      h: plate.h,
    };
    expect(rectsTooClose(placed, openRect, LABEL_CLEARANCE_PX)).toBe(false);
  });

  it('flags labels within <2 px of OPEN as too close', () => {
    const open: Rect = { x: 40, y: 130, w: 28, h: 14 };
    // 1 px gap below OPEN — must hide.
    const near: Rect = { x: 30, y: open.y + open.h + 1, w: 88, h: 14 };
    expect(rectsTooClose(near, open, LABEL_CLEARANCE_PX)).toBe(true);
    // Exactly 2 px gap — allowed.
    const clear: Rect = { x: 30, y: open.y + open.h + 2, w: 88, h: 14 };
    expect(rectsTooClose(clear, open, LABEL_CLEARANCE_PX)).toBe(false);
    expect(rectsOverlap(near, open)).toBe(false);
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

  it('keeps Money Ball caption and result plates ≥2 px off the MONEY BALL badge (Etap 7d)', () => {
    expect(MONEY_BALL_CAPTION).toBe('MONEY BALL · punkty x2');
    expect(MONEY_BALL_CAPTION_MS).toBe(1300);
    const badge = moneyBadgeObstacleRect();
    const caption = plateSize(MONEY_BALL_CAPTION);
    const cy = pickLabelCenterY(caption, [hudObstacleRect(), badge]);
    const placed: Rect = {
      x: GAME_WIDTH / 2 - caption.w / 2,
      y: cy - caption.h / 2,
      w: caption.w,
      h: caption.h,
    };
    expect(rectsTooClose(placed, badge, LABEL_CLEARANCE_PX)).toBe(false);

    const result = plateSize('ANKLE BREAKER! SWISH\n+21');
    const resultY = pickLabelCenterY(result, [hudObstacleRect(), badge]);
    const resultRect: Rect = {
      x: GAME_WIDTH / 2 - result.w / 2,
      y: resultY - result.h / 2,
      w: result.w,
      h: result.h,
    };
    expect(rectsTooClose(resultRect, badge, LABEL_CLEARANCE_PX)).toBe(false);
  });

  it('reflows or hides a top-band result when Money Ball badge appears (Etap 7d §5)', () => {
    const badge = moneyBadgeObstacleRect();
    const size = plateSize('ANKLE BREAKER! SWISH\n+21');
    // Force the previous (non-MB) result into the top band, then sit at the
    // post-hop hold (cy − 4) where the plate crowds the badge by <2 px.
    const midBlock: Rect = { x: 40, y: 80, w: 100, h: 40 };
    const lowBlock: Rect = { x: 40, y: 120, w: 100, h: 50 };
    const topCy = pickLabelCenterY(size, [hudObstacleRect(), midBlock, lowBlock]);
    expect(labelMotionRect(topCy, size).y).toBeGreaterThanOrEqual(LABEL_MIN_TOP);
    // A hanging plate whose hold pose crowds the badge by <2 px must move or hide.
    const hanging: Rect = {
      x: GAME_WIDTH / 2 - size.w / 2,
      y: badge.y + badge.h + 1 - size.h,
      w: size.w,
      h: size.h,
    };
    expect(rectsTooClose(hanging, badge, LABEL_CLEARANCE_PX)).toBe(true);

    const obstacles = [hudObstacleRect(), badge, midBlock, lowBlock];
    const decision = reflowOrHideResultCenterY(hanging, [badge], obstacles);
    expect(decision.action).not.toBe('keep');
    if (decision.action === 'hide') return;
    const moved: Rect = {
      x: GAME_WIDTH / 2 - size.w / 2,
      y: decision.cy - size.h / 2,
      w: size.w,
      h: size.h,
    };
    expect(moved.y).toBeGreaterThanOrEqual(LABEL_MIN_TOP);
    expect(rectsTooClose(moved, badge, LABEL_CLEARANCE_PX)).toBe(false);
  });

  it('keeps contested lay-up captions ≤2 lines with line 1 under RESULT_LINE1_MAX_PX (Etap 7c §7)', () => {
    const miss = 'PUDŁO\nobrońca już dobiegał';
    expect(miss.split('\n')).toHaveLength(2);
    expect(measureTextWidth(miss.split('\n')[0]!)).toBeLessThanOrEqual(RESULT_LINE1_MAX_PX);
    expect(measureTextWidth(miss.split('\n')[1]!)).toBeLessThanOrEqual(RESULT_LINE1_MAX_PX);

    const make = formatScoreResult({ kind: 'LAYUP MIMO OBROŃCY', points: 2 });
    expect(make).toBe('LAYUP MIMO OBROŃCY\n+2');
    expect(make.split('\n')).toHaveLength(2);
    expect(measureTextWidth(make.split('\n')[0]!)).toBeLessThanOrEqual(RESULT_LINE1_MAX_PX);

    const makeBuzz = formatScoreResult({
      kind: 'LAYUP MIMO OBROŃCY',
      points: 2,
      buzzer: true,
    });
    expect(makeBuzz.split('\n')).toHaveLength(2);
    expect(measureTextWidth(makeBuzz.split('\n')[0]!)).toBeLessThanOrEqual(
      RESULT_LINE1_MAX_PX,
    );
    expect(makeBuzz).toBe('LAYUP MIMO OBROŃCY · BUZZER!\n+2');
  });

  it('keeps court plate scale at 1 on start, hop peak and fade', () => {
    expect(LABEL_PLATE_SCALE).toBe(1);
    expect(LABEL_HOP_START_DY).toBe(6);
    expect(LABEL_HOP_PEAK_DY).toBe(-4);
    expect(LABEL_DRIFT_END_DY).toBe(-8);
    for (const phase of ['start', 'peak', 'fade'] as const) {
      expect(labelPlateScaleAt(phase)).toBe(1);
    }
    expect(labelPlateCenterY(96, 'start')).toBe(102);
    expect(labelPlateCenterY(96, 'peak')).toBe(92);
    expect(labelPlateCenterY(96, 'fade')).toBe(88);
  });

  it('keeps every labelLayout band and a two-line plate ≥2 px from HUD and court bottom', () => {
    const hud = hudObstacleRect();
    const labels = [
      plateSize('SWISH\n+3'),
      plateSize('BLOCKED!\nobrońca stał przed tobą'),
      plateSize('BLOCKED!\nobrońca zdążył wrócić'),
      plateSize('FAUL W ATAKU\nobrońca stał przed tobą'),
    ];
    const midBlock: Rect = { x: 40, y: 80, w: 100, h: 40 };
    const lowBlock: Rect = { x: 40, y: 120, w: 100, h: 50 };

    for (const plate of labels) {
      const placements = [
        pickLabelCenterY(plate, [hud]),
        pickLabelCenterY(plate, [hud, midBlock]),
        pickLabelCenterY(plate, [hud, midBlock, lowBlock]),
      ];
      for (const band of LABEL_BANDS_Y) {
        placements.push(pickLabelCenterY(plate, [hud], GAME_WIDTH / 2, [band]));
      }
      for (const cy of placements) {
        const motion = labelMotionRect(cy, plate);
        expect(motion.y).toBeGreaterThanOrEqual(LABEL_MIN_TOP);
        expect(rectsTooClose(motion, hud, LABEL_CLEARANCE_PX)).toBe(false);
        expect(motion.y + motion.h).toBeLessThanOrEqual(COURT_HEIGHT - LABEL_CLEARANCE_PX);
        for (const phase of ['start', 'peak', 'fade'] as const) {
          const center = labelPlateCenterY(cy, phase);
          const frame: Rect = {
            x: GAME_WIDTH / 2 - plate.w / 2,
            y: center - plate.h / 2,
            w: plate.w,
            h: plate.h,
          };
          expect(frame.y).toBeGreaterThanOrEqual(LABEL_MIN_TOP);
          expect(frame.y + frame.h).toBeLessThanOrEqual(COURT_HEIGHT - LABEL_CLEARANCE_PX);
          expect(labelPlateScaleAt(phase)).toBe(1);
        }
      }
    }
  });
});
