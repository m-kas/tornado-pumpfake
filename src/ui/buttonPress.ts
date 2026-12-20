/**
 * Action-button press and OPEN-frame timing (Etap 8f). Pure, testable.
 */

export const BUTTON_PRESS_MS = 100;
export const BUTTON_PRESS_SHIFT = 2;
export const BUTTON_PRESS_DARKEN = 0.82;
export const BUTTON_DEPTH_REST = 3;
export const BUTTON_DEPTH_PRESS = 1;
export const OPEN_FRAME_PERIOD_MS = 600;
export const OPEN_FRAME_ALPHA_MIN = 0.3;
export const OPEN_FRAME_ALPHA_MAX = 1;

export type TapKey = 'fake' | 'crossover' | 'drive';

export function tapStillPressed(pressedAt: number, now: number, holdMs = BUTTON_PRESS_MS): boolean {
  return now >= pressedAt && now < pressedAt + holdMs;
}

export function shootIsPressed(charging: boolean): boolean {
  return charging;
}

/** Frame lights iff the court OPEN marker is showing. */
export function shootFrameLit(openVisible: boolean): boolean {
  return openVisible;
}

/** Triangle pulse 0.3 ↔ 1 over ~600 ms. Reduced motion holds alpha 1. */
export function openFrameAlpha(now: number, reducedMotion: boolean): number {
  if (reducedMotion) return OPEN_FRAME_ALPHA_MAX;
  const t = ((now % OPEN_FRAME_PERIOD_MS) + OPEN_FRAME_PERIOD_MS) % OPEN_FRAME_PERIOD_MS;
  const half = OPEN_FRAME_PERIOD_MS / 2;
  const u = t < half ? t / half : 1 - (t - half) / half;
  return OPEN_FRAME_ALPHA_MIN + (OPEN_FRAME_ALPHA_MAX - OPEN_FRAME_ALPHA_MIN) * u;
}

/** Darken a #RRGGBB color by the press amount. */
export function darkenHex(hex: string, factor = BUTTON_PRESS_DARKEN): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  const out = (r << 16) | (g << 8) | b;
  return `#${out.toString(16).padStart(6, '0')}`;
}
