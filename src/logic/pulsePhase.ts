/**
 * GRAJ pulse phase from music playhead (or a local clock when music is silent).
 * Pure: no audio imports. Default BPM matches MUSIC_BPM (90).
 */

/** Default matches src/audio/music.ts MUSIC_BPM. */
export const PULSE_BPM = 90;

/** Seconds per beat at the given BPM. */
export function beatPeriodSec(bpm = PULSE_BPM): number {
  return 60 / bpm;
}

/**
 * Phase in [0, 1) within the current beat from an absolute music loop position.
 * 0 = on the beat (kick/snare alignment when position tracks the loop).
 */
export function pulsePhaseFromMusic(positionSec: number, bpm = PULSE_BPM): number {
  const period = beatPeriodSec(bpm);
  if (period <= 0) return 0;
  const t = ((positionSec % period) + period) % period;
  return t / period;
}

/**
 * True for ~pulseMs at the start of each beat (phase near 0).
 * Used by the button: brighten + 1 px up for ~120 ms.
 */
export function pulseActive(
  phase: number,
  pulseMs = 120,
  bpm = PULSE_BPM,
): boolean {
  const period = beatPeriodSec(bpm);
  const window = pulseMs / 1000 / period;
  return phase < window;
}

/**
 * Local-clock phase when music is muted / not unlocked.
 * `elapsedMs` is wall time since menu mount (or any steady clock).
 */
export function pulsePhaseFromClock(elapsedMs: number, bpm = PULSE_BPM): number {
  return pulsePhaseFromMusic(elapsedMs / 1000, bpm);
}
