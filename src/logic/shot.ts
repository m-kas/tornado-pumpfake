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
  /** When true, roll block first, then make chance × contestMakeFactor. */
  contested?: boolean;
  blockChance?: number;
  contestMakeFactor?: number;
  /** ZACHWIANY finish — adds ANKLE BREAKER bonus on a make. */
  ankleBreaker?: boolean;
};

export type ShotResult = {
  made: boolean;
  blocked: boolean;
  contested: boolean;
  zone: MeterZone;
  quality: ReleaseQuality;
  kind: ShotKind;
  makeChance: number;
  points: number;
  swishBonus: boolean;
  ankleBreaker: boolean;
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
  const contested = Boolean(input.contested);
  const ankleBreakerWanted = Boolean(input.ankleBreaker);

  const zone = meterZone(meter, input.greenWidth, greenStart, yellowBand);
  const quality = releaseQuality(meter, input.greenWidth, greenStart);
  // OPEN green uses greenOpenMake (1). Contested green still starts at greenMake.
  let makeChance =
    zone === 'green' && !contested
      ? CONFIG.shotZones.greenOpenMake
      : makeChanceForZone(zone);

  let blocked = false;
  if (contested) {
    const blockChance = input.blockChance ?? 0;
    blocked = rng.chance(blockChance);
    if (!blocked) {
      const factor = input.contestMakeFactor ?? CONFIG.contestMakeFactor;
      makeChance *= factor;
    }
  }

  const made = blocked ? false : rng.chance(makeChance);
  const kind = blocked ? 'bounce_out' : classifyShotKind(made, zone, meter, airballBefore);
  const swishBonus = made && kind === 'swish';
  const ankleBreaker = made && ankleBreakerWanted;
  let points = 0;
  if (made) {
    points = CONFIG.points.three;
    if (swishBonus) points += CONFIG.points.swishBonus;
    if (ankleBreaker) points += CONFIG.points.ankleBreakerBonus;
  }

  return {
    made,
    blocked,
    contested,
    zone,
    quality,
    kind,
    makeChance: blocked ? 0 : makeChance,
    points,
    swishBonus,
    ankleBreaker,
  };
}

export function resolveLayup(
  rng: Rng,
  makeChance = CONFIG.layupMakeChance,
  ankleBreaker = false,
  contested = false,
  contestedMakeChance = CONFIG.layupContestedMakeChance,
): {
  made: boolean;
  points: number;
  ankleBreaker: boolean;
  contested: boolean;
} {
  const chance = contested ? contestedMakeChance : makeChance;
  const made = rng.chance(chance);
  let points = 0;
  if (made) {
    points = CONFIG.points.layup;
    if (ankleBreaker) points += CONFIG.points.ankleBreakerBonus;
  }
  return { made, points, ankleBreaker: made && ankleBreaker, contested };
}

export function streakMultiplier(streak: number): number {
  if (streak >= CONFIG.streak.x3At) return 3;
  if (streak >= CONFIG.streak.x2At) return 2;
  return 1;
}
