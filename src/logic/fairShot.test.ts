import { describe, expect, it } from 'vitest';
import { CONFIG, COURT_HEIGHT, GAME_WIDTH, levelConfig } from '../config';
import { COACH, COACH_HEIGHT_PX, ROSTER } from '../data/roster';
import { ACTOR_W, ATK, actorGridHeight, ballInHand, heightOf } from '../gfx/actors';
import { COURT } from '../gfx/court';
import { measureTextWidth, missingGlyphs } from '../gfx/fontGlyphs';
import {
  FAIL_REASON,
  blockFailReason,
  clockFailReason,
  formatFailResult,
  shotCountsAsOpen,
  shotMissReason,
} from './failReason';
import { isOpen } from './defender';
import { createDualRng } from './dualRng';
import {
  BALL_SHEET,
  formatReleaseCaption,
  hudObstacleRect,
  LABEL_CLEARANCE_PX,
  LABEL_HOP_PEAK_DY,
  LABEL_HOP_START_DY,
  meterRect,
  pickLabelCenterY,
  plateSize,
  QUALITY_PLATE_END_Y,
  QUALITY_PLATE_START_Y,
  QUALITY_PLATE_X,
  qualityPlateMotionRect,
  rectsOverlap,
  rectsTooClose,
  RESULT_LINE1_MAX_PX,
  resultHoldMs,
  type Rect,
} from './labelLayout';
import { COACH_MODE, DEFAULT_MODE, type GameMode } from './modes';
import { createRun, type RunEvent } from './possession';
import { createRng } from './rng';
import { resolveLayup, resolveShot } from './shot';
import { shotMeterLookOpen } from './shotMeterLook';

const NO_BLOCK: GameMode = {
  ...DEFAULT_MODE,
  levelTuning: (level) => {
    const tuning = levelConfig(level);
    if (!tuning.defender) return tuning;
    return { ...tuning, defender: { ...tuning.defender, blockChance: 0 } };
  },
};

function waitIdle(run: ReturnType<typeof createRun>, t0: number): number {
  let t = t0;
  for (let i = 0; i < 500; i += 1) {
    t += 16;
    run.advance(t);
    if (run.snapshot().phase === 'banner') run.dismissBanner(t);
    if (run.snapshot().phase === 'idle') return t;
    if (run.snapshot().gameOver) return t;
  }
  return t;
}

function startPlay(
  seed: number,
  startLevel: number,
  mode: GameMode = DEFAULT_MODE,
): { run: ReturnType<typeof createRun>; t: number } {
  const dual = createDualRng(seed);
  const run = createRun({
    mode,
    planRng: dual.planRng,
    actionRng: dual.actionRng,
    seed,
    startLevel,
  });
  run.advance(0);
  let t = 0;
  if (run.snapshot().phase === 'banner') {
    t = 500;
    run.dismissBanner(t);
  }
  t = waitIdle(run, t);
  return { run, t };
}

function drain(run: ReturnType<typeof createRun>, t0: number, steps = 200): { t: number; events: RunEvent[] } {
  let t = t0;
  const events: RunEvent[] = [];
  for (let i = 0; i < steps; i += 1) {
    t += 16;
    events.push(...run.advance(t));
  }
  return { t, events };
}

function crossoverThenIdle(run: ReturnType<typeof createRun>, t0: number): number {
  run.input('crossover', t0);
  let t = t0 + CONFIG.crossoverAnimMs + 16;
  run.advance(t);
  return waitIdle(run, t);
}

const FAIL_HEADLINES = ['ODBITY', 'WYKRĘCONY', 'AIRBALL', 'BLOCKED!', 'CZAS!', 'FAUL W ATAKU', 'PUDŁO'] as const;

describe('fair shot (Etap 9b)', () => {
  it('always makes 1000 OPEN green shots and 1000 free lay-ups; contested lay-up stays 45%', () => {
    expect(CONFIG.shotZones.greenOpenMake).toBe(1);
    expect(CONFIG.layupMakeChance).toBe(1);
    expect(CONFIG.layupContestedMakeChance).toBe(0.45);

    const greenWidth = 0.25;
    const mid = CONFIG.shotZones.greenStart + greenWidth / 2;
    for (let i = 0; i < 1000; i += 1) {
      const shot = resolveShot({ meter: mid, greenWidth }, createRng(i + 1));
      expect(shot.made, `open green ${i}`).toBe(true);
      expect(shot.blocked).toBe(false);
    }
    for (let i = 0; i < 1000; i += 1) {
      const layup = resolveLayup(createRng(1000 + i));
      expect(layup.made, `free layup ${i}`).toBe(true);
    }

    let contestedMakes = 0;
    for (let i = 0; i < 1000; i += 1) {
      if (resolveLayup(createRng(2000 + i), CONFIG.layupMakeChance, false, true).made) {
        contestedMakes += 1;
      }
    }
    expect(contestedMakes / 1000).toBeGreaterThan(0.4);
    expect(contestedMakes / 1000).toBeLessThan(0.5);
  });

  it('keeps the charging meter look equal to isOpen every frame, including a level-5 return', () => {
    const tutor = startPlay(11, 1);
    tutor.run.input('shootStart', tutor.t);
    let t = tutor.t;
    for (let i = 0; i < 20; i += 1) {
      t += 16;
      tutor.run.advance(t);
      const snap = tutor.run.snapshot();
      expect(snap.charging).toBe(true);
      expect(shotMeterLookOpen(snap.defender, snap.playerSide)).toBe(true);
      expect(isOpen(snap.defender, snap.playerSide)).toBe(true);
    }

    const { run, t: idleAt } = startPlay(21, 5);
    let now = crossoverThenIdle(run, idleAt);
    expect(isOpen(run.snapshot().defender, run.snapshot().playerSide)).toBe(true);
    run.input('shootStart', now);
    let sawOpen = false;
    let sawClosed = false;
    for (let i = 0; i < 50; i += 1) {
      now += 16;
      run.advance(now);
      const snap = run.snapshot();
      if (!snap.charging) break;
      const look = shotMeterLookOpen(snap.defender, snap.playerSide);
      expect(look).toBe(isOpen(snap.defender, snap.playerSide));
      if (look) sawOpen = true;
      else sawClosed = true;
    }
    expect(sawOpen).toBe(true);
    expect(sawClosed).toBe(true);
  });

  it('treats a release 90 ms after covering as OPEN and 110 ms as contested', () => {
    expect(CONFIG.openGraceMs).toBe(100);
    expect(
      shotCountsAsOpen({
        openNow: false,
        wasOpenDuringCharge: true,
        coveringStartedAt: 1000,
        releaseAt: 1090,
        graceMs: CONFIG.openGraceMs,
      }),
    ).toBe(true);
    expect(
      shotCountsAsOpen({
        openNow: false,
        wasOpenDuringCharge: true,
        coveringStartedAt: 1000,
        releaseAt: 1100,
        graceMs: CONFIG.openGraceMs,
      }),
    ).toBe(true);
    expect(
      shotCountsAsOpen({
        openNow: false,
        wasOpenDuringCharge: true,
        coveringStartedAt: 1000,
        releaseAt: 1110,
        graceMs: CONFIG.openGraceMs,
      }),
    ).toBe(false);
    expect(
      shotCountsAsOpen({
        openNow: false,
        wasOpenDuringCharge: false,
        coveringStartedAt: null,
        releaseAt: 1090,
        graceMs: CONFIG.openGraceMs,
      }),
    ).toBe(false);

    const releaseAfterCover = (delayMs: number, mode: GameMode, level: number) => {
      const { run, t: idleAt } = startPlay(33, level, mode);
      let t = crossoverThenIdle(run, idleAt);
      run.input('shootStart', t);
      let coveringAt: number | null = null;
      for (let i = 0; i < 2000; i += 1) {
        t += 1;
        run.advance(t);
        const snap = run.snapshot();
        if (!snap.charging) break;
        if (!isOpen(snap.defender, snap.playerSide)) {
          coveringAt = t;
          break;
        }
      }
      expect(coveringAt).not.toBeNull();
      const releaseAt = coveringAt! + delayMs;
      while (t < releaseAt) {
        t += 1;
        run.advance(t);
      }
      const events = [...run.input('shootRelease', releaseAt)];
      events.push(...drain(run, releaseAt, 80).events);
      return events;
    };

    for (const setup of [
      { mode: NO_BLOCK, level: 5 },
      {
        mode: {
          ...COACH_MODE,
          levelTuning: (level: number) => {
            const tuning = COACH_MODE.levelTuning(level);
            if (!tuning.defender) return tuning;
            return { ...tuning, defender: { ...tuning.defender, blockChance: 0 } };
          },
        } satisfies GameMode,
        level: 1,
      },
    ]) {
      const openish = releaseAfterCover(90, setup.mode, setup.level);
      const openQuality = openish.find((e) => e.type === 'quality');
      expect(openQuality).toMatchObject({ type: 'quality', open: true, contested: false });
      expect(openish.some((e) => e.type === 'blocked')).toBe(false);

      const late = releaseAfterCover(110, setup.mode, setup.level);
      const lateQuality = late.find((e) => e.type === 'quality');
      expect(lateQuality).toMatchObject({ type: 'quality', open: false, contested: true });
    }
  });

  it('never grants grace when the shot was contested from the first charge frame', () => {
    const { run, t } = startPlay(11, 2, NO_BLOCK);
    expect(isOpen(run.snapshot().defender, run.snapshot().playerSide)).toBe(false);
    run.input('shootStart', t);
    let now = t;
    while (now < t + 90) {
      now += 1;
      run.advance(now);
    }
    const events = run.input('shootRelease', t + 90);
    const quality = events.find((e) => e.type === 'quality');
    expect(quality).toMatchObject({ type: 'quality', open: false, contested: true });
  });

  it('puts a non-empty reason on every life-costing fail and keeps glyphs + width', () => {
    const reasons = [
      shotMissReason(true, 'green', 'ideal'),
      shotMissReason(true, 'yellow', 'early'),
      shotMissReason(true, 'red', 'late'),
      shotMissReason(false, 'yellow', 'early'),
      shotMissReason(false, 'red', 'late'),
      blockFailReason(true),
      blockFailReason(false),
      clockFailReason(),
      FAIL_REASON.foul,
      FAIL_REASON.contestedLayup,
    ];
    expect(reasons).toEqual([
      'rzut był kryty',
      'kryty i za wcześnie',
      'kryty i za późno',
      'puszczone za wcześnie',
      'puszczone za późno',
      'obrońca zdążył wrócić',
      'obrońca stał przed tobą',
      'nie zdążyłeś rzucić',
      'obrońca stał przed tobą',
      'obrońca już dobiegał',
    ]);

    const plates = [
      formatFailResult('ODBITY', FAIL_REASON.contestedGreen),
      formatFailResult('WYKRĘCONY', FAIL_REASON.contestedEarly),
      formatFailResult('AIRBALL', FAIL_REASON.contestedLate),
      formatFailResult('ODBITY', FAIL_REASON.openEarly),
      formatFailResult('WYKRĘCONY', FAIL_REASON.openLate),
      formatFailResult('BLOCKED!', FAIL_REASON.defenderReturned),
      formatFailResult('BLOCKED!', FAIL_REASON.defenderInFront),
      formatFailResult('CZAS!', FAIL_REASON.clock),
      formatFailResult('FAUL W ATAKU', FAIL_REASON.foul),
      formatFailResult('PUDŁO', FAIL_REASON.contestedLayup),
      formatReleaseCaption('ideal', false, true),
      formatReleaseCaption('early', true),
    ];
    for (const text of plates) {
      const lines = text.split('\n');
      expect(lines.length).toBeGreaterThanOrEqual(2);
      expect(lines[1]!.length).toBeGreaterThan(0);
      expect(resultHoldMs(text)).toBe(1100);
      expect(missingGlyphs(text), text).toEqual([]);
      for (const line of lines) {
        expect(measureTextWidth(line), line).toBeLessThanOrEqual(RESULT_LINE1_MAX_PX);
        expect(measureTextWidth(line), line).toBeLessThanOrEqual(GAME_WIDTH - 4);
      }
    }
    for (const head of FAIL_HEADLINES) {
      expect(measureTextWidth(head)).toBeLessThanOrEqual(RESULT_LINE1_MAX_PX);
    }

    // Possession: contested green miss, block reasons, clock, foul.
    const missGreen = (() => {
      for (let seed = 1; seed < 80; seed += 1) {
        const { run, t } = startPlay(seed, 2, NO_BLOCK);
        run.input('shootStart', t);
        let now = t;
        const hold = Math.round((CONFIG.shotZones.greenStart + 0.05) * CONFIG.shotMeterMs);
        while (now < t + hold) {
          now += 16;
          run.advance(now);
        }
        const events = [...run.input('shootRelease', t + hold), ...drain(run, t + hold).events];
        const result = events.find((e) => e.type === 'result');
        if (result && result.type === 'result' && result.text.endsWith(`\n${FAIL_REASON.contestedGreen}`)) {
          return result.text;
        }
      }
      return null;
    })();
    expect(missGreen).toBeTruthy();
    expect(missGreen!.split('\n')[1]).toBe(FAIL_REASON.contestedGreen);

    const blockedFront = (() => {
      for (let seed = 1; seed < 80; seed += 1) {
        const { run, t } = startPlay(seed, 2);
        const hold = Math.round((CONFIG.shotZones.greenStart + 0.05) * CONFIG.shotMeterMs);
        run.input('shootStart', t);
        let now = t;
        while (now < t + hold) {
          now += 16;
          run.advance(now);
        }
        const events = [...run.input('shootRelease', t + hold), ...drain(run, t + hold).events];
        const result = events.find((e) => e.type === 'result' && e.text.startsWith('BLOCKED!'));
        if (result && result.type === 'result') return result.text;
      }
      return null;
    })();
    expect(blockedFront).toBe(`BLOCKED!\n${FAIL_REASON.defenderInFront}`);

    const blockedReturn = (() => {
      for (let seed = 1; seed < 120; seed += 1) {
        const { run, t: idleAt } = startPlay(seed, 5);
        let t = crossoverThenIdle(run, idleAt);
        run.input('shootStart', t);
        let coveringAt: number | null = null;
        for (let i = 0; i < 2000; i += 1) {
          t += 1;
          run.advance(t);
          if (!run.snapshot().charging) break;
          if (!isOpen(run.snapshot().defender, run.snapshot().playerSide)) {
            coveringAt = t;
            break;
          }
        }
        if (coveringAt === null) continue;
        const releaseAt = coveringAt + 110;
        while (t < releaseAt) {
          t += 1;
          run.advance(t);
        }
        if (!run.snapshot().charging && run.snapshot().phase !== 'charging') {
          // auto-released
        }
        const events = [
          ...run.input('shootRelease', releaseAt),
          ...drain(run, releaseAt).events,
        ];
        const result = events.find((e) => e.type === 'result' && e.text.startsWith('BLOCKED!'));
        if (result && result.type === 'result') return result.text;
      }
      return null;
    })();
    expect(blockedReturn).toBe(`BLOCKED!\n${FAIL_REASON.defenderReturned}`);

    const clocked = startPlay(11, 2);
    let clockT = clocked.t;
    const clockEvents: RunEvent[] = [];
    for (let i = 0; i < 800; i += 1) {
      clockT += 16;
      clockEvents.push(...clocked.run.advance(clockT));
      if (clockEvents.some((e) => e.type === 'result' && e.text.startsWith('CZAS!'))) break;
    }
    const clockResult = clockEvents.find((e) => e.type === 'result' && e.text.startsWith('CZAS!'));
    expect(clockResult).toMatchObject({ type: 'result', text: `CZAS!\n${FAIL_REASON.clock}` });

    const foul = startPlay(11, 2);
    const foulEvents = [...foul.run.input('drive', foul.t), ...drain(foul.run, foul.t).events];
    const foulResult = foulEvents.find((e) => e.type === 'result');
    expect(foulResult).toMatchObject({
      type: 'result',
      text: 'FAUL W ATAKU\nobrońca stał przed tobą',
    });
  });

  it('keeps framed meter and captions on the court without overlap, including coach', () => {
    expect(METER_BOUNDS_OK()).toBe(true);
    const feetY = COURT.playerFeetY;
    const heights = [22, 24, 26] as const;
    const captions = [
      formatReleaseCaption('ideal', true),
      formatReleaseCaption('ideal', false, true),
      formatFailResult('ODBITY', FAIL_REASON.contestedGreen),
      formatFailResult('BLOCKED!', FAIL_REASON.defenderReturned),
      formatFailResult('CZAS!', FAIL_REASON.clock),
    ];

    for (const sideX of [COURT.sideLeft, COURT.sideRight]) {
      for (const height of heights) {
        const meter = meterRect(sideX, feetY, height);
        expect(meter.x).toBeGreaterThanOrEqual(0);
        expect(meter.x + meter.w).toBeLessThanOrEqual(GAME_WIDTH);
        expect(meter.y).toBeGreaterThanOrEqual(0);
        expect(meter.y + meter.h).toBeLessThanOrEqual(COURT.height);

        const player: Rect = {
          x: sideX - ACTOR_W / 2,
          y: feetY - actorGridHeight(height),
          w: ACTOR_W,
          h: actorGridHeight(height),
        };
        expect(rectsTooClose(meter, player, LABEL_CLEARANCE_PX)).toBe(false);

        for (const text of captions) {
          const plate = plateSize(text);
          const motion = qualityPlateMotionRect(plate);
          expect(motion.y).toBeGreaterThanOrEqual(22);
          expect(motion.y + motion.h).toBeLessThanOrEqual(COURT.height - LABEL_CLEARANCE_PX);
          expect(rectsTooClose(motion, meter, LABEL_CLEARANCE_PX), `${text} vs meter`).toBe(
            false,
          );

          const resultMotionObstacles = [hudObstacleRect(), meter];
          const cy = pickLabelCenterY(plate, resultMotionObstacles);
          const placed: Rect = {
            x: GAME_WIDTH / 2 - plate.w / 2,
            y: cy - plate.h / 2,
            w: plate.w,
            h: plate.h,
          };
          expect(placed.y).toBeGreaterThanOrEqual(22);
          expect(placed.y + placed.h).toBeLessThanOrEqual(COURT.height - LABEL_CLEARANCE_PX);
        }
      }

      const coachH = heightOf(COACH);
      expect(coachH).toBe(COACH_HEIGHT_PX);
      const coach: Rect = {
        x: (sideX === COURT.sideLeft ? COURT.sideRight : COURT.sideLeft) - ACTOR_W / 2,
        y: COURT.defenderFeetY - actorGridHeight(coachH),
        w: ACTOR_W,
        h: actorGridHeight(coachH),
      };
      const meter = meterRect(sideX, feetY, 24);
      expect(rectsTooClose(meter, coach, LABEL_CLEARANCE_PX)).toBe(false);
      const contestedPlate = plateSize(formatReleaseCaption('ideal', false, true));
      expect(rectsTooClose(qualityPlateMotionRect(contestedPlate), coach, LABEL_CLEARANCE_PX)).toBe(
        false,
      );
    }
  });

  it('keeps the release quality plate clear through hop, hold and fade', () => {
    expect(QUALITY_PLATE_X).toBe(90);
    expect(QUALITY_PLATE_START_Y).toBe(168);
    expect(QUALITY_PLATE_END_Y).toBe(164);
    const captions = [
      formatReleaseCaption('early', true),
      formatReleaseCaption('ideal', true),
      formatReleaseCaption('late', true),
      formatReleaseCaption('early', false, true),
      formatReleaseCaption('ideal', false, true),
      formatReleaseCaption('late', false, true),
    ];
    const phaseCenters = [
      QUALITY_PLATE_START_Y + LABEL_HOP_START_DY,
      QUALITY_PLATE_START_Y + LABEL_HOP_PEAK_DY,
      QUALITY_PLATE_END_Y,
    ];
    const playerHeights = [22, 24, 26] as const;
    const defenderHeights = [22, 24, 26, COACH_HEIGHT_PX] as const;
    const sides = [COURT.sideLeft, COURT.sideRight] as const;
    const hands = ['prawa', 'lewa'] as const;

    for (const text of captions) {
      const size = plateSize(text);
      const poses: Rect[] = [
        qualityPlateMotionRect(size),
        ...phaseCenters.map((cy) => ({
          x: QUALITY_PLATE_X - size.w / 2,
          y: cy - size.h / 2,
          w: size.w,
          h: size.h,
        })),
      ];

      for (const plate of poses) {
        expect(plate.x).toBeGreaterThanOrEqual(0);
        expect(plate.x + plate.w).toBeLessThanOrEqual(GAME_WIDTH);
        expect(plate.y).toBeGreaterThanOrEqual(22);
        expect(plate.y + plate.h).toBeLessThanOrEqual(COURT_HEIGHT);
        expect(plate.y + plate.h).toBeLessThanOrEqual(COURT.height);

        for (const sideX of sides) {
          for (const height of playerHeights) {
            const meterStand = meterRect(sideX, COURT.playerFeetY, height);
            const meterJump = meterRect(sideX, COURT.playerFeetY - CONFIG.releaseJumpPx, height);
            expect(rectsTooClose(plate, meterStand, LABEL_CLEARANCE_PX), `${text} meter`).toBe(
              false,
            );
            expect(rectsTooClose(plate, meterJump, LABEL_CLEARANCE_PX), `${text} meter jump`).toBe(
              false,
            );

            for (const feet of [COURT.playerFeetY, COURT.playerFeetY - CONFIG.releaseJumpPx]) {
              const player: Rect = {
                x: sideX - ACTOR_W / 2,
                y: feet - actorGridHeight(height),
                w: ACTOR_W,
                h: actorGridHeight(height),
              };
              expect(rectsOverlap(plate, player), `${text} player ${sideX}`).toBe(false);
            }

            for (const hand of hands) {
              const jumpedFeet = COURT.playerFeetY - CONFIG.releaseJumpPx;
              const offset = ballInHand(ATK.release, hand);
              expect(offset).not.toBeNull();
              const ball: Rect = {
                x: sideX + offset!.x - BALL_SHEET / 2,
                y: jumpedFeet + offset!.y - BALL_SHEET / 2,
                w: BALL_SHEET,
                h: BALL_SHEET,
              };
              expect(rectsOverlap(plate, ball), `${text} ball`).toBe(false);
            }
          }
        }

        for (let x = COURT.sideLeft; x <= COURT.sideRight; x += 1) {
          for (const height of defenderHeights) {
            const defender: Rect = {
              x: x - ACTOR_W / 2,
              y: COURT.defenderFeetY - actorGridHeight(height),
              w: ACTOR_W,
              h: actorGridHeight(height),
            };
            expect(rectsOverlap(plate, defender), `${text} defender x${x} h${height}`).toBe(false);
          }
        }
      }
    }
  });
});

function METER_BOUNDS_OK(): boolean {
  const meter = meterRect(COURT.sideLeft, COURT.playerFeetY, heightOf(ROSTER[0]!));
  return meter.w === 60 && meter.h === 10;
}
