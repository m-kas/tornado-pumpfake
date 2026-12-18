/**
 * Cosmetic LOSUJ slot-machine path (Etap 8b).
 * Uses a caller-supplied RNG — never planRng / actionRng.
 */

import { pickOtherPlayer, type RosterPlayer } from '../data/roster';

export const SPIN_TOTAL_MS = 1800;
export const SPIN_DELAY_START_MS = 50;
export const SPIN_DELAY_END_MS = 300;

export type SpinStep = {
  id: string;
  /** Delay before highlighting this tile (ms). */
  delayMs: number;
};

/** Final LOSUJ pick — anyone but the current selection when possible. */
export function pickSpinTarget(
  roster: readonly RosterPlayer[],
  currentId: string,
  random: () => number,
): RosterPlayer | null {
  return pickOtherPlayer(roster, currentId, random);
}

/**
 * Build a slowing highlight path that ends on `targetId`.
 * No tile twice in a row. Delays ease from ~50 ms to ~300 ms; sum ≈ totalMs.
 */
export function buildSpinPath(
  rosterIds: readonly string[],
  targetId: string,
  random: () => number,
  totalMs = SPIN_TOTAL_MS,
): SpinStep[] {
  if (rosterIds.length === 0) return [];
  const pool = rosterIds.includes(targetId) ? [...rosterIds] : [...rosterIds, targetId];
  if (pool.length === 1) {
    return [{ id: pool[0]!, delayMs: 0 }];
  }

  // Enough hops for a ~1.8 s reel; clamp so delays stay in range.
  const n = Math.max(8, Math.min(24, Math.round(totalMs / 120)));
  const steps: SpinStep[] = [];
  let prev: string | null = null;
  for (let i = 0; i < n; i += 1) {
    const last = i === n - 1;
    let id: string;
    if (last) {
      id = targetId;
      // Avoid adjacent duplicate when target equals previous — swap last hop.
      if (prev === id && steps.length > 0) {
        const alt = pool.find((x) => x !== prev) ?? id;
        steps[steps.length - 1] = {
          ...steps[steps.length - 1]!,
          id: alt,
        };
        prev = alt;
      }
    } else {
      const candidates = pool.filter((x) => x !== prev);
      const bag = candidates.length > 0 ? candidates : pool;
      const index = Math.min(bag.length - 1, Math.max(0, Math.floor(random() * bag.length)));
      id = bag[index]!;
    }
    const t = n <= 1 ? 1 : i / (n - 1);
    const delayMs = Math.round(
      SPIN_DELAY_START_MS + t * (SPIN_DELAY_END_MS - SPIN_DELAY_START_MS),
    );
    steps.push({ id, delayMs });
    prev = id;
  }

  // Rescale delays so the sum of waits after the first tick ≈ totalMs.
  const waitSum = steps.reduce((s, step, i) => (i === 0 ? s : s + step.delayMs), 0);
  if (waitSum > 0 && totalMs > 0) {
    const scale = totalMs / waitSum;
    for (let i = 1; i < steps.length; i += 1) {
      steps[i] = {
        ...steps[i]!,
        delayMs: Math.max(
          SPIN_DELAY_START_MS,
          Math.round(steps[i]!.delayMs * scale),
        ),
      };
    }
    // Nudge last delay so the total matches (keep last ≤ END + slack).
    const after = steps.reduce((s, step, i) => (i === 0 ? s : s + step.delayMs), 0);
    const drift = totalMs - after;
    if (steps.length > 1) {
      const last = steps[steps.length - 1]!;
      steps[steps.length - 1] = {
        ...last,
        delayMs: Math.max(SPIN_DELAY_START_MS, last.delayMs + drift),
      };
    }
  }

  steps[0] = { ...steps[0]!, delayMs: 0 };
  return steps;
}
