import { describe, expect, it } from 'vitest';
import { debugStartLevel } from './debugQuery';

describe('debugStartLevel', () => {
  it('requires debug=1 and a positive poziom', () => {
    expect(debugStartLevel('?poziom=5')).toBeNull();
    expect(debugStartLevel('?debug=1')).toBeNull();
    expect(debugStartLevel('?debug=1&poziom=0')).toBeNull();
    expect(debugStartLevel('?debug=1&poziom=abc')).toBeNull();
    expect(debugStartLevel('?debug=1&poziom=5')).toBe(5);
    expect(debugStartLevel('?debug=1&poziom=12')).toBe(12);
  });
});
