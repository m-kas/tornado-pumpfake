/** Wall-clock delay before a tap can close the level banner. */
export const BANNER_DISMISS_ARM_MS = 400;

/**
 * A tap closes the banner only if the finger went down after it appeared
 * (`downTime` / `upTime` are DOM timestamps, same clock as `pointer.downTime`)
 * and the release is at least {@link BANNER_DISMISS_ARM_MS} later.
 */
export function bannerTapCanDismiss(shownAt: number, downTime: number, upTime: number): boolean {
  if (!(shownAt > 0)) return false;
  if (downTime < shownAt) return false;
  if (upTime < shownAt + BANNER_DISMISS_ARM_MS) return false;
  return true;
}

/**
 * Space closes the banner on a keydown that happened at or after the banner
 * appeared. Repeats and keydowns from before the banner do not.
 */
export function bannerKeyCanDismiss(shownAt: number, timeStamp: number, repeat: boolean): boolean {
  if (repeat) return false;
  if (!(shownAt > 0)) return false;
  return timeStamp >= shownAt;
}
