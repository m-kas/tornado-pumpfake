/**
 * Pure HUD heart animation samples (Etap 8e). No Phaser.
 * Reduced motion is handled by the caller: skip these and snap.
 */

export const HEART_BLINK_MS = 100;
export const HEART_BLINK_REPEATS = 2;
/** Blink 3× every 100 ms (yoyo) — same as Etap 6c. */
export const HEART_BLINK_TOTAL_MS = HEART_BLINK_MS * (HEART_BLINK_REPEATS + 1) * 2;
export const HEART_SPLIT_MS = 300;
export const HEART_SPLIT_DX = 2;
export const HEART_SPLIT_DY = 3;
export const HEART_RECOVER_MS = 200;
export const HEART_RECOVER_SCALE = 1.3;
export const HEART_BEAT_PERIOD_MS = 900;
export const HEART_BEAT_SCALE = 1.2;
export const HEART_BEAT_PULSE_MS = 90;
export const SCORE_FLASH_MS = 150;

export type HeartAnimPose = {
  /** Extra offset of the left half (split). */
  leftDx: number;
  leftDy: number;
  rightDx: number;
  rightDy: number;
  scale: number;
  alpha: number;
  flash: boolean;
};

const REST: HeartAnimPose = {
  leftDx: 0,
  leftDy: 0,
  rightDx: 0,
  rightDy: 0,
  scale: 1,
  alpha: 1,
  flash: false,
};

/** Life-lost: blink like today, then split ~300 ms. `t` is ms since the loss. */
export function lifeLostPose(tMs: number): HeartAnimPose & { done: boolean; splitting: boolean } {
  if (tMs < HEART_BLINK_TOTAL_MS) {
    const cycle = HEART_BLINK_MS * 2;
    const phase = tMs % cycle;
    const fading = phase < HEART_BLINK_MS;
    const u = fading ? phase / HEART_BLINK_MS : 1 - (phase - HEART_BLINK_MS) / HEART_BLINK_MS;
    return {
      ...REST,
      alpha: 1 - 0.85 * u,
      done: false,
      splitting: false,
    };
  }
  const splitT = tMs - HEART_BLINK_TOTAL_MS;
  if (splitT >= HEART_SPLIT_MS) {
    return { ...REST, alpha: 0, done: true, splitting: false };
  }
  const u = splitT / HEART_SPLIT_MS;
  return {
    leftDx: -HEART_SPLIT_DX * u,
    leftDy: HEART_SPLIT_DY * u,
    rightDx: HEART_SPLIT_DX * u,
    rightDy: HEART_SPLIT_DY * u,
    scale: 1,
    alpha: 1 - u,
    flash: false,
    done: false,
    splitting: true,
  };
}

/** Recovered life: scale 1.3 → 1 in ~200 ms with a white flash. */
export function lifeRestoredPose(tMs: number): HeartAnimPose & { done: boolean } {
  if (tMs >= HEART_RECOVER_MS) return { ...REST, done: true };
  const u = tMs / HEART_RECOVER_MS;
  const scale = HEART_RECOVER_SCALE + (1 - HEART_RECOVER_SCALE) * u;
  return { ...REST, scale, flash: u < 0.45, done: false };
}

/** Last heart at 1 life: two short beats every ~0.9 s. */
export function lastHeartBeatScale(nowMs: number): number {
  const t = ((nowMs % HEART_BEAT_PERIOD_MS) + HEART_BEAT_PERIOD_MS) % HEART_BEAT_PERIOD_MS;
  const beat = (start: number): number | null => {
    const local = t - start;
    if (local < 0 || local >= HEART_BEAT_PULSE_MS * 2) return null;
    if (local < HEART_BEAT_PULSE_MS) {
      return 1 + (HEART_BEAT_SCALE - 1) * (local / HEART_BEAT_PULSE_MS);
    }
    return HEART_BEAT_SCALE - (HEART_BEAT_SCALE - 1) * ((local - HEART_BEAT_PULSE_MS) / HEART_BEAT_PULSE_MS);
  };
  return beat(0) ?? beat(HEART_BEAT_PULSE_MS * 2 + 40) ?? 1;
}

/** Peak axis-aligned box of a 7×6 heart under a pose, origin top-left of the rest pose. */
export function heartPoseBounds(
  x: number,
  y: number,
  w: number,
  h: number,
  pose: HeartAnimPose,
): { x: number; y: number; w: number; h: number } {
  const sw = w * pose.scale;
  const sh = h * pose.scale;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const left = Math.min(cx - sw / 2 + pose.leftDx, cx - sw / 2 + pose.rightDx);
  const right = Math.max(cx + sw / 2 + pose.leftDx, cx + sw / 2 + pose.rightDx);
  const top = Math.min(cy - sh / 2 + pose.leftDy, cy - sh / 2 + pose.rightDy);
  const bottom = Math.max(cy + sh / 2 + pose.leftDy, cy + sh / 2 + pose.rightDy);
  return { x: left, y: top, w: right - left, h: bottom - top };
}
