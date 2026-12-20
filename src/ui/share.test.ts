import { describe, expect, it } from 'vitest';
import { formatSeedCode } from '../logic/rng';
import { buildShareText, withShareSeed } from './share';

describe('share text', () => {
  it('matches the PLAN template with ?seed=', () => {
    const seed = 42;
    const text = buildShareText(
      { playerLabel: '#7 LEON K.', score: 87, level: 6, seed },
      'https://m-kas.github.io/tornado-pumpfake/',
    );
    expect(text).toContain('#7 LEON K.: 87 pkt (poziom 6) w Tornado Pumpfake! Pobij mnie:');
    expect(text).toContain('seed=42');
    expect(text).toContain(`kod=${formatSeedCode(seed)}`);
  });

  it('uses the coach share sentences', () => {
    expect(
      buildShareText(
        {
          playerLabel: '#7 LEON K.',
          score: 64,
          level: 5,
          seed: 1,
          coach: true,
          coachStarThisGame: true,
        },
        'https://example.com/',
      ),
    ).toBe(
      '#7 LEON K.: trener pokonany! 64 pkt w Tornado Pumpfake! https://example.com/',
    );
    expect(
      buildShareText(
        {
          playerLabel: '#29 FILIP K.',
          score: 36,
          level: 3,
          seed: 99,
          coach: true,
          coachStarThisGame: false,
        },
        'https://m-kas.github.io/tornado-pumpfake/?seed=99&kod=abcd',
      ),
    ).toBe(
      '#29 FILIP K.: 36 pkt z trenerem w Tornado Pumpfake! https://m-kas.github.io/tornado-pumpfake/',
    );
  });

  it('rewrites the query to the run seed', () => {
    const url = withShareSeed('https://example.com/tornado-pumpfake/?debug=1&seed=9', 100);
    expect(url).toContain('seed=100');
    expect(url).not.toContain('debug=1');
  });
});
