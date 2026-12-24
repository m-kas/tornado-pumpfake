/**
 * Why a life-costing action failed. Pure — no Phaser.
 * Result plates put the reason on line 2 (Etap 9b).
 */

import type { MeterZone, ReleaseQuality } from './shot';

export const FAIL_REASON = {
  contestedGreen: 'rzut był kryty',
  contestedEarly: 'kryty i za wcześnie',
  contestedLate: 'kryty i za późno',
  openEarly: 'puszczone za wcześnie',
  openLate: 'puszczone za późno',
  defenderReturned: 'obrońca zdążył wrócić',
  defenderInFront: 'obrońca stał przed tobą',
  clock: 'nie zdążyłeś rzucić',
  foul: 'obrońca stał przed tobą',
  contestedLayup: 'obrońca już dobiegał',
} as const;

/** Distance miss (ODBITY / WYKRĘCONY / AIRBALL). */
export function shotMissReason(
  contested: boolean,
  zone: MeterZone,
  quality: ReleaseQuality,
): string {
  if (contested && zone === 'green') return FAIL_REASON.contestedGreen;
  if (contested && quality === 'early') return FAIL_REASON.contestedEarly;
  if (contested && quality === 'late') return FAIL_REASON.contestedLate;
  if (quality === 'early') return FAIL_REASON.openEarly;
  return FAIL_REASON.openLate;
}

/** Blocked shot: OPEN at charge start means the defender recovered in time. */
export function blockFailReason(openAtChargeStart: boolean): string {
  return openAtChargeStart ? FAIL_REASON.defenderReturned : FAIL_REASON.defenderInFront;
}

export function clockFailReason(): string {
  return FAIL_REASON.clock;
}

/** Two-line result plate: headline + reason. */
export function formatFailResult(headline: string, reason: string): string {
  return `${headline}\n${reason}`;
}

/**
 * OPEN at release, including the short grace after the defender starts covering.
 * Contested from the first charge frame never gets the grace.
 */
export function shotCountsAsOpen(opts: {
  openNow: boolean;
  wasOpenDuringCharge: boolean;
  coveringStartedAt: number | null;
  releaseAt: number;
  graceMs: number;
}): boolean {
  if (opts.openNow) return true;
  if (!opts.wasOpenDuringCharge) return false;
  if (opts.coveringStartedAt === null) return false;
  return opts.releaseAt - opts.coveringStartedAt <= opts.graceMs;
}
