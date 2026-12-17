import { CONFIG } from '../config';
import type { Rng } from './rng';

export type MeterZone = 'green' | 'yellow' | 'red';
export type ReleaseQuality = 'early' | 'ideal' | 'late';
export type ShotKind = 'swish' | 'rim_in' | 'rim_out' | 'airball' | 'bounce_out';

export type ShotInput = {
  /** Fill at release, clamped 0–1. Full bar = weak red. */
  meter: number;
  greenWidth: number;
  greenStart?: number;
  yellowBand?: number;
  airballBefore?: number;
};

export type ShotResult = {
  made: boolean;
  zone: MeterZone;
  quality: ReleaseQuality;
  kind: ShotKind;
  makeChance: number;
  points: number;
  swishBonus: boolean;
};

/** Fill 0–1 from shootStart/shootRelease timestamps, not summed frame deltas. */
export function meterFromTimestamps(startMs: number, releaseMs: number, meterMs = CONFIG.shotMeterMs): number {
  if (meterMs <= 0) return 1;
  return clamp01((releaseMs - startMs) / meterMs);
}

export function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function meterZone(
  meter: number,
  greenWidth: number,
  greenStart: number = CONFIG.shotZones.greenStart,
  yellowBand: number = CONFIG.shotZones.yellowBand,
): MeterZone {
  const m = clamp01(meter);
  const greenEnd = greenStart + greenWidth;
  if (m >= greenStart && m <= greenEnd) return 'green';
  if (m >= greenStart - yellowBand && m < greenStart) return 'yellow';
  if (m > greenEnd && m <= greenEnd + yellowBand) return 'yellow';
  return 'red';
}

export function releaseQuality(
  meter: number,
  greenWidth: number,
  greenStart: number = CONFIG.shotZones.greenStart,
): ReleaseQuality {
  const m = clamp01(meter);
  const greenEnd = greenStart + greenWidth;
  if (m < greenStart) return 'early';
  if (m <= greenEnd) return 'ideal';
  return 'late';
}

export function makeChanceForZone(zone: MeterZone): number {
  switch (zone) {
    case 'green':
      return CONFIG.shotZones.greenMake;
    case 'yellow':
      return CONFIG.shotZones.yellowMake;
    case 'red':
      return CONFIG.shotZones.redMake;
  }
}

export function classifyShotKind(
  made: boolean,
  zone: MeterZone,
  meter: number,
  airballBefore: number = CONFIG.shotZones.airballBefore,
): ShotKind {
  if (made) {
    return zone === 'green' ? 'swish' : 'rim_in';
  }
  if (clamp01(meter) < airballBefore) return 'airball';
  if (zone === 'yellow') return 'rim_out';
  return 'bounce_out';
}

export function resolveShot(input: ShotInput, rng: Rng): ShotResult {
  const meter = clamp01(input.meter);
  const greenStart = input.greenStart ?? CONFIG.shotZones.greenStart;
  const yellowBand = input.yellowBand ?? CONFIG.shotZones.yellowBand;
  const airballBefore = input.airballBefore ?? CONFIG.shotZones.airballBefore;

  const zone = meterZone(meter, input.greenWidth, greenStart, yellowBand);
  const quality = releaseQuality(meter, input.greenWidth, greenStart);
  const makeChance = makeChanceForZone(zone);
  const made = rng.chance(makeChance);
  const kind = classifyShotKind(made, zone, meter, airballBefore);
  const swishBonus = made && kind === 'swish';
  const points = made ? CONFIG.points.three + (swishBonus ? CONFIG.points.swishBonus : 0) : 0;

  return { made, zone, quality, kind, makeChance, points, swishBonus };
}

export function resolveLayup(rng: Rng, makeChance = CONFIG.layupMakeChance): {
  made: boolean;
  points: number;
} {
  const made = rng.chance(makeChance);
  return { made, points: made ? CONFIG.points.layup : 0 };
}

export function streakMultiplier(streak: number): number {
  if (streak >= CONFIG.streak.x3At) return 3;
  if (streak >= CONFIG.streak.x2At) return 2;
  return 1;
}
