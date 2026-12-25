/**
 * Shot-meter OPEN look. Same definition as the court marker and resolveShot
 * at the current frame — grace is applied only at release, not on the bar.
 */

import { isOpen, type DefenderSnapshot, type Side } from './defender';

/** True when the charging meter should show the OPEN frame (level 1 is always OPEN). */
export function shotMeterLookOpen(defender: DefenderSnapshot, playerSide: Side): boolean {
  return isOpen(defender, playerSide);
}
