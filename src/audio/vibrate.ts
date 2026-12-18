/** Short haptic pulse when the browser exposes `navigator.vibrate`. */

import { isMuted } from './engine';

export function vibrate(pattern: number | number[] = 15): void {
  if (isMuted()) return;
  if (typeof navigator === 'undefined') return;
  const vibrateFn = navigator.vibrate?.bind(navigator);
  if (!vibrateFn) return;
  try {
    vibrateFn(pattern);
  } catch {
    // Some browsers expose the API but throw when vibration is blocked.
  }
}
