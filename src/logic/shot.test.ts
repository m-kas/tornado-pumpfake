import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { createRng } from './rng';
import {
  classifyShotKind,
  meterFromTimestamps,
  meterZone,
  releaseQuality,
  resolveLayup,
  resolveShot,
  streakMultiplier,
} from './shot';

describe('meterFromTimestamps', () => {
  it('gives the same fill for the same hold across different frame counts', () => {
    const start = 5_000;
    const hold = 360;
    const meterMs = CONFIG.shotMeterMs;

    const played = (frameMs: number) => {
      let now = start;
      let fill = 0;
      for (let i = 0; i < hold / frameMs; i += 1) {
        now += frameMs;
        fill = meterFromTimestamps(start, now, meterMs);
      }
      return fill;
    };

    const fine = played(12);
    expect(fine).toBe(played(24));
    expect(fine).toBe(played(36));
    expect(fine).toBeCloseTo(hold / meterMs);
  });
});

describe('meterZone / releaseQuality', () => {
  const greenStart = CONFIG.shotZones.greenStart;
  const greenWidth = 0.25;

  it('marks green as ideal', () => {
    const mid = greenStart + greenWidth / 2;
    expect(meterZone(mid, greenWidth)).toBe('green');
    expect(releaseQuality(mid, greenWidth)).toBe('ideal');
  });

  it('marks before green as early / yellow-or-red', () => {
    expect(releaseQuality(greenStart - 0.01, greenWidth)).toBe('early');
    expect(meterZone(greenStart - 0.05, greenWidth)).toBe('yellow');
    expect(meterZone(0.05, greenWidth)).toBe('red');
  });

  it('marks after green as late', () => {
    const after = greenStart + greenWidth + 0.01;
    expect(releaseQuality(after, greenWidth)).toBe('late');
  });
});

describe('classifyShotKind', () => {
  it('maps makes and misses per PLAN table', () => {
    expect(classifyShotKind(true, 'green', 0.6)).toBe('swish');
    expect(classifyShotKind(true, 'yellow', 0.5)).toBe('rim_in');
    expect(classifyShotKind(false, 'yellow', 0.5)).toBe('rim_out');
    expect(classifyShotKind(false, 'red', 0.1)).toBe('airball');
    expect(classifyShotKind(false, 'red', 0.9)).toBe('bounce_out');
  });
});

function chanceStub(made: boolean): { rng: ReturnType<typeof createRng>; asked: number[] } {
  const asked: number[] = [];
  const rng = {
    seed: 1,
    next: () => 0,
    int: () => 0,
    chance: (probability: number) => {
      asked.push(probability);
      return made;
    },
  };
  return { rng, asked };
}

describe('resolveShot', () => {
  const greenWidth = 0.25;

  it('asks for 100% OPEN green / 70% / 25% and pays the made or missed points', () => {
    expect(CONFIG.shotZones.greenMake).toBe(0.95);
    expect(CONFIG.shotZones.greenOpenMake).toBe(1);
    expect(CONFIG.shotZones.yellowMake).toBe(0.7);
    expect(CONFIG.shotZones.redMake).toBe(0.25);

    const green = chanceStub(true);
    const swish = resolveShot({ meter: 0.67, greenWidth }, green.rng);
    expect(green.asked).toEqual([1]);
    expect(swish.made).toBe(true);
    expect(swish.blocked).toBe(false);
    expect(swish.zone).toBe('green');
    expect(swish.kind).toBe('swish');
    expect(swish.points).toBe(CONFIG.points.three + CONFIG.points.swishBonus);
    expect(swish.swishBonus).toBe(true);

    const greenMiss = chanceStub(false);
    const bounced = resolveShot({ meter: 0.67, greenWidth }, greenMiss.rng);
    // Still rolls so the RNG stream length stays the same as before 9b.
    expect(greenMiss.asked).toEqual([1]);
    expect(bounced.made).toBe(false);
    expect(bounced.kind).toBe('bounce_out');
    expect(bounced.points).toBe(0);

    const yellow = chanceStub(true);
    const rimIn = resolveShot({ meter: 0.5, greenWidth }, yellow.rng);
    expect(yellow.asked).toEqual([0.7]);
    expect(rimIn.zone).toBe('yellow');
    expect(rimIn.made).toBe(true);
    expect(rimIn.kind).toBe('rim_in');
    expect(rimIn.points).toBe(CONFIG.points.three);

    const red = chanceStub(true);
    const redMake = resolveShot({ meter: 0.99, greenWidth }, red.rng);
    expect(red.asked).toEqual([0.25]);
    expect(redMake.zone).toBe('red');
    expect(redMake.quality).toBe('late');
    expect(redMake.made).toBe(true);
    expect(redMake.kind).toBe('rim_in');
    expect(redMake.points).toBe(CONFIG.points.three);

    const redMiss = chanceStub(false);
    const airball = resolveShot({ meter: 0.1, greenWidth }, redMiss.rng);
    expect(redMiss.asked).toEqual([0.25]);
    expect(airball.made).toBe(false);
    expect(airball.kind).toBe('airball');
    expect(airball.points).toBe(0);
  });

  it('rolls block first on contested shots, then halves make chance', () => {
    const blocked = chanceStub(true);
    const blockResult = resolveShot(
      { meter: 0.67, greenWidth, contested: true, blockChance: 0.5 },
      blocked.rng,
    );
    expect(blocked.asked).toEqual([0.5]);
    expect(blockResult.blocked).toBe(true);
    expect(blockResult.made).toBe(false);
    expect(blockResult.contested).toBe(true);

    // First chance = block miss, second = make at 0.95 * 0.5
    const asked: number[] = [];
    let call = 0;
    const rng = {
      seed: 1,
      next: () => 0,
      int: () => 0,
      chance: (p: number) => {
        asked.push(p);
        call += 1;
        return call === 2; // miss block, make shot
      },
    };
    const openish = resolveShot(
      { meter: 0.67, greenWidth, contested: true, blockChance: 0.5 },
      rng,
    );
    expect(asked).toEqual([0.5, 0.475]);
    expect(openish.blocked).toBe(false);
    expect(openish.made).toBe(true);
    expect(openish.makeChance).toBeCloseTo(0.475);
  });

  it('adds ankle breaker bonus on a made contested-open finish', () => {
    const green = chanceStub(true);
    const result = resolveShot({ meter: 0.67, greenWidth, ankleBreaker: true }, green.rng);
    expect(result.ankleBreaker).toBe(true);
    expect(result.points).toBe(
      CONFIG.points.three + CONFIG.points.swishBonus + CONFIG.points.ankleBreakerBonus,
    );
  });

  it('is deterministic for a fixed seed', () => {
    const a = resolveShot({ meter: 0.2, greenWidth }, createRng(99));
    const b = resolveShot({ meter: 0.2, greenWidth }, createRng(99));
    expect(a).toEqual(b);
  });
});

describe('resolveLayup / streakMultiplier', () => {
  it('asks for 100% on a free lay-up and awards 2 or 0', () => {
    expect(CONFIG.layupMakeChance).toBe(1);
    expect(CONFIG.layupContestedMakeChance).toBe(0.45);

    const madeRoll = chanceStub(true);
    expect(resolveLayup(madeRoll.rng)).toEqual({
      made: true,
      points: CONFIG.points.layup,
      ankleBreaker: false,
      contested: false,
    });
    expect(madeRoll.asked).toEqual([1]);

    const missedRoll = chanceStub(false);
    expect(resolveLayup(missedRoll.rng)).toEqual({
      made: false,
      points: 0,
      ankleBreaker: false,
      contested: false,
    });
    expect(missedRoll.asked).toEqual([1]);
  });

  it('adds ankle breaker bonus on a made layup', () => {
    const madeRoll = chanceStub(true);
    expect(resolveLayup(madeRoll.rng, CONFIG.layupMakeChance, true)).toEqual({
      made: true,
      points: CONFIG.points.layup + CONFIG.points.ankleBreakerBonus,
      ankleBreaker: true,
      contested: false,
    });
  });

  it('keeps contested sliding lay-up chance at 45%', () => {
    const madeRoll = chanceStub(true);
    resolveLayup(madeRoll.rng, CONFIG.layupMakeChance, false, true);
    expect(madeRoll.asked).toEqual([CONFIG.layupContestedMakeChance]);
  });

  it('scales streak multipliers', () => {
    expect(streakMultiplier(1)).toBe(1);
    expect(streakMultiplier(3)).toBe(2);
    expect(streakMultiplier(6)).toBe(3);
  });
});
