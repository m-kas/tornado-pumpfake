/**
 * Game-over share text + Web Share / clipboard (Etap 8c).
 */

import { shareSeedQuery } from '../logic/rng';

export type SharePayload = {
  playerLabel: string;
  score: number;
  level: number;
  seed: number;
  /** Coach-mode share uses a different sentence and drops the seed URL. */
  coach?: boolean;
  /** Star earned in this coach game. */
  coachStarThisGame?: boolean;
};

/**
 * `#7 LEON K.: 87 pkt (poziom 6) w Tornado Pumpfake! Pobij mnie: [url]`
 * URL carries `?seed=` (and matching `?kod=`) so a teammate gets the same layout.
 */
export function buildShareText(payload: SharePayload, pageUrl: string): string {
  if (payload.coach) {
    const link = sharePageLink(pageUrl);
    if (payload.coachStarThisGame) {
      return `${payload.playerLabel}: trener pokonany! ${payload.score} pkt w Tornado Pumpfake! ${link}`;
    }
    return `${payload.playerLabel}: ${payload.score} pkt z trenerem w Tornado Pumpfake! ${link}`;
  }
  const url = withShareSeed(pageUrl, payload.seed);
  return `${payload.playerLabel}: ${payload.score} pkt (poziom ${payload.level}) w Tornado Pumpfake! Pobij mnie: ${url}`;
}

/** Page URL with the query and hash removed, so a coach share has no seed and no code. */
export function sharePageLink(pageUrl: string): string {
  const url = new URL(pageUrl, 'https://example.invalid');
  url.search = '';
  url.hash = '';
  if (/^https?:\/\//i.test(pageUrl)) return url.toString();
  return url.pathname;
}

/** Absolute page URL with `?seed=` decimal (PLAN 8c) plus `kod=` for the card code. */
export function withShareSeed(pageUrl: string, seed: number): string {
  const url = new URL(pageUrl, 'https://example.invalid');
  url.search = '';
  url.searchParams.set('seed', String(seed >>> 0));
  // Keep the short card code too so game-over kod links still resolve.
  const kod = shareSeedQuery(seed).replace(/^kod=/, '');
  if (kod) url.searchParams.set('kod', kod);
  // Prefer the caller's origin/path when given an absolute URL.
  if (/^https?:\/\//i.test(pageUrl)) return url.toString();
  return `${url.pathname}${url.search}`;
}

export function currentSharePageUrl(
  location: Pick<Location, 'href' | 'origin' | 'pathname'> = window.location,
): string {
  // Strip query/hash so a shared run does not inherit debug flags.
  return `${location.origin}${location.pathname}`;
}

export type ShareResult = 'shared' | 'copied' | 'failed';

/** Web Share when available; otherwise copy to clipboard. */
export async function shareOrCopy(text: string): Promise<ShareResult> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  if (nav && typeof nav.share === 'function') {
    try {
      await nav.share({ text });
      return 'shared';
    } catch (err) {
      // User cancel → not a failure; fall through only when share is unsupported-ish.
      if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'AbortError') {
        return 'failed';
      }
    }
  }
  return copyText(text);
}

async function copyText(text: string): Promise<ShareResult> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  if (nav?.clipboard?.writeText) {
    try {
      await nav.clipboard.writeText(text);
      return 'copied';
    } catch {
      // fall through
    }
  }
  try {
    if (typeof document === 'undefined') return 'failed';
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok ? 'copied' : 'failed';
  } catch {
    return 'failed';
  }
}
