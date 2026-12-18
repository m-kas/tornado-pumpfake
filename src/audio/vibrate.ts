/** Short haptic pulse when the browser exposes `navigator.vibrate`. */

export function vibrate(pattern: number | number[] = 40): void {
  if (typeof navigator === 'undefined') return;
  const vibrateFn = navigator.vibrate?.bind(navigator);
  if (!vibrateFn) return;
  try {
    vibrateFn(pattern);
  } catch {
    // Some browsers expose the API but throw when vibration is blocked.
  }
}
