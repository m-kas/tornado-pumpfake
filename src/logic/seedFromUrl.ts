/**
 * Browser/URL seed helper. Kept out of rng.ts so replay stays free of window / Math.random.
 */

import { parseSeedCode, parseSeedDecimal } from './rng';

/**
 * Resolve the run seed from the URL.
 * Prefer `?kod=` (base36 card code); fall back to `?seed=` as a decimal integer.
 */
export function seedFromUrl(search = window.location.search): number {
  const params = new URLSearchParams(search);
  const kod = params.get('kod');
  if (kod !== null && kod !== '') {
    return parseSeedCode(kod) ?? ((Math.random() * 0xffffffff) >>> 0);
  }
  const seed = params.get('seed');
  if (seed !== null && seed !== '') {
    return parseSeedDecimal(seed) ?? ((Math.random() * 0xffffffff) >>> 0);
  }
  return (Math.random() * 0xffffffff) >>> 0;
}
