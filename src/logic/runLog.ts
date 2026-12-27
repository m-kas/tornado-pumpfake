/**
 * Compact play log: time deltas in lowercase base36 plus one play code,
 * entries separated by dots. Example: `rsC.4qS.anR`.
 */

export type RunLogCode = 'C' | 'F' | 'D' | 'S' | 'R' | 'B';

export type RunLogEntry = {
  /** Absolute game time in ms. */
  at: number;
  code: RunLogCode;
};

export const RUN_LOG_MAX_ENTRIES = 3000;

const CODES = new Set<string>(['C', 'F', 'D', 'S', 'R', 'B']);
const DELTA_RE = /^[0-9a-z]+$/;

export function encodeRunLog(entries: readonly RunLogEntry[]): string {
  if (entries.length === 0) return '';
  const parts: string[] = [];
  let prev = 0;
  for (const entry of entries) {
    const at = Math.round(entry.at);
    const delta = Math.max(0, at - prev);
    parts.push(`${delta.toString(36)}${entry.code}`);
    prev = Math.max(prev, at);
  }
  return parts.join('.');
}

/**
 * Returns the decoded log, or `null` on any error. Never throws.
 */
export function decodeRunLog(text: unknown): RunLogEntry[] | null {
  try {
    if (typeof text !== 'string') return null;
    if (text === '') return [];
    if (text.startsWith('.') || text.endsWith('.') || text.includes('..')) return null;

    const parts = text.split('.');
    if (parts.length > RUN_LOG_MAX_ENTRIES) return null;

    const entries: RunLogEntry[] = [];
    let at = 0;
    for (const part of parts) {
      if (part.length < 2) return null;
      const code = part[part.length - 1]!;
      if (!CODES.has(code)) return null;
      const deltaText = part.slice(0, -1);
      if (deltaText.length === 0 || !DELTA_RE.test(deltaText)) return null;
      const delta = Number.parseInt(deltaText, 36);
      if (!Number.isSafeInteger(delta) || delta < 0) return null;
      if (delta.toString(36) !== deltaText) return null;
      at += delta;
      if (!Number.isSafeInteger(at) || at < 0) return null;
      entries.push({ at, code: code as RunLogCode });
    }
    return entries;
  } catch {
    return null;
  }
}
