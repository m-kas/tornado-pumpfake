import { describe, expect, it } from 'vitest';
import { decodeRunLog, encodeRunLog, RUN_LOG_MAX_ENTRIES, type RunLogEntry } from './runLog';

describe('runLog', () => {
  it('round-trips an encoded play log', () => {
    const entries: RunLogEntry[] = [
      { at: 1000, code: 'C' },
      { at: 1174, code: 'S' },
      { at: 1527, code: 'R' },
    ];
    const encoded = encodeRunLog(entries);
    expect(decodeRunLog(encoded)).toEqual(entries);
    expect(encoded.startsWith(`${(1000).toString(36)}C.`)).toBe(true);
    expect(decodeRunLog(encodeRunLog([]))).toEqual([]);
  });

  it('returns null for bad strings and never throws', () => {
    const bad: unknown[] = [
      'rsC.',
      '.rsC',
      'rsC..4qS',
      '',
      'rsX',
      'C',
      'rs',
      'RS C',
      'rsC.Q',
      `zzzzzzzzzzzzC`,
      `${'0'.repeat(1)}`,
      'rsC.!!!!S',
      null,
      12,
      { log: 'rsC' },
    ];
    // Empty string is a valid empty log.
    expect(decodeRunLog('')).toEqual([]);
    for (const sample of bad) {
      if (sample === '') continue;
      expect(() => decodeRunLog(sample)).not.toThrow();
      expect(decodeRunLog(sample), String(sample)).toBeNull();
    }

    const tooMany = Array.from({ length: RUN_LOG_MAX_ENTRIES + 1 }, () => '0C').join('.');
    expect(() => decodeRunLog(tooMany)).not.toThrow();
    expect(decodeRunLog(tooMany)).toBeNull();

    const maxOk = Array.from({ length: RUN_LOG_MAX_ENTRIES }, () => '0C').join('.');
    expect(decodeRunLog(maxOk)?.length).toBe(RUN_LOG_MAX_ENTRIES);
  });
});
