import { describe, expect, it } from 'vitest';
import { isCourtLayoutValid } from './layout';

describe('court layout', () => {
  it('keeps the 180x320 court + button split from docs/PLAN.md', () => {
    expect(isCourtLayoutValid()).toBe(true);
  });
});
