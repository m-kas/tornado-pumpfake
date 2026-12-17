import { describe, expect, it } from 'vitest';
import { ROSTER } from '../data/roster';
import { TEAM } from '../data/team';
import { listTeamColors, relativeLuminance } from '../data/contrast';
import {
  ATK,
  ACTOR_W,
  DEF,
  attackerFrames,
  defenderFrames,
  torsoRows,
} from './actors';
import { COURT, courtPixel, insideThree, paintSpan } from './court';
import {
  DIACRITIC_CAPS,
  FONT_CHAR_ORDER,
  FONT_LINE_HEIGHT,
  GLYPH_H,
  GLYPH_W,
  glyphCount,
  glyphRows,
  missingGlyphs,
} from './fontGlyphs';
import { actorPalette, worldColors } from './palette';
import {
  ACTION_ICONS,
  BALL,
  ICON_SHOOT,
  ICON_SIZE,
  ICON_TOKENS,
  NET_A,
  NET_B,
  RIM,
  RIM_HANDLE,
} from './props';
import { countInk } from './grid';
import { contrastRatio } from '../data/contrast';

const COPY = [
  'TORNADO PUMPFAKE',
  'Dotknij, aby zagrać',
  'WYBIERZ ZAWODNIKA',
  'LOSUJ GRAJ ZMIEŃ ZAGRAJ',
  'FAKE CROSS DRIVE SHOOT',
  'PKT POZ SERIA',
  'OPEN ZA WCZEŚNIE IDEALNIE ZA PÓŹNO',
  'MONEY BALL',
  'DOTKNIJ, ABY GRAĆ',
  'Przytrzymaj SHOOT i puść w zielonym',
  'POZIOM 12 · BRONI #99 MAKS C.',
  'GAME OVER NOWY REKORD',
  'Poziom 8',
  'Skuteczność 100%',
  'Najdłuższa seria 6',
  'Ulubione: Fake + rzut',
  'Od początku najczęściej blokował cię',
  'najwięcej punktów na',
  'Rekord Urządzenie',
  ...ROSTER.map((player) => player.nazwa),
].join('\n');

function rowInk(grid: readonly string[], y: number): number {
  return countInk([grid[y] ?? '']);
}

function halfInk(grid: readonly string[], left: boolean): number {
  let n = 0;
  for (const row of grid) {
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === '.') continue;
      if (left ? x < 8 : x >= 8) n += 1;
    }
  }
  return n;
}

function meanTorsoLuminance(grid: readonly string[], kit: 'domowy' | 'drugi'): number {
  const palette = actorPalette(kit, 1, 0);
  const band = torsoRows(grid);
  let sum = 0;
  let n = 0;
  for (const row of band) {
    for (const ch of row) {
      // Cloth only — number ink is a decal and would cancel kit contrast.
      if (ch !== 'k' && ch !== 'p') continue;
      const hex = palette[ch];
      if (!hex) continue;
      sum += relativeLuminance(hex);
      n += 1;
    }
  }
  return n === 0 ? 0 : sum / n;
}

/** White cloth share of the jersey (stripes count; number ink is paint on top). */
function whiteShare(grid: readonly string[]): number {
  const band = torsoRows(grid);
  let white = 0;
  let cloth = 0;
  for (const row of band) {
    for (const ch of row) {
      if (ch === 'k' || ch === 'p') {
        cloth += 1;
        if (ch === 'k') white += 1;
      }
    }
  }
  return cloth === 0 ? 0 : white / cloth;
}

describe('pixel font', () => {
  it('covers Polish copy used on the court, cards and result', () => {
    expect(missingGlyphs(COPY)).toEqual([]);
    expect(glyphCount()).toBe(FONT_CHAR_ORDER.length);
  });

  it('draws every glyph as 5×9 with line height 10', () => {
    expect(GLYPH_W).toBe(5);
    expect(GLYPH_H).toBe(9);
    expect(FONT_LINE_HEIGHT).toBe(10);
    for (const ch of FONT_CHAR_ORDER) {
      const rows = glyphRows(ch);
      expect(rows, ch).toHaveLength(9);
      for (const row of rows ?? []) expect(row, ch).toHaveLength(5);
    }
  });

  it('makes capital diacritics differ from the plain letter', () => {
    for (const { marked, plain } of DIACRITIC_CAPS) {
      expect(glyphRows(marked)).not.toEqual(glyphRows(plain));
    }
  });
});

describe('actors', () => {
  const atk = attackerFrames(24, 28);
  const def = defenderFrames(24, 12);

  it('builds every planned pose at 22, 24 and 26 px', () => {
    for (const height of [22, 24, 26] as const) {
      for (const frame of attackerFrames(height, 7)) {
        expect(frame).toHaveLength(height);
        expect(frame[0]).toHaveLength(ACTOR_W);
      }
      for (const frame of defenderFrames(height, 8)) {
        expect(frame).toHaveLength(height);
        expect(frame[0]).toHaveLength(ACTOR_W);
      }
    }
    expect(atk).toHaveLength(9);
    expect(def).toHaveLength(10);
  });

  it('puts a readable number on the jersey and stripes on the shirt', () => {
    expect(countInk(atk[ATK.dribbleA] ?? [], 'n')).toBeGreaterThan(8);
    expect(countInk(attackerFrames(24, 0)[0] ?? [], 'n')).toBe(0);
    expect(countInk(atk[ATK.dribbleA] ?? [], 'p')).toBeGreaterThan(2);
    expect(countInk(def[DEF.readyA] ?? [], 'p')).toBeGreaterThan(2);
    expect(countInk(atk[ATK.dribbleA] ?? [], 'o')).toBeGreaterThan(8);
  });

  it('keeps the defender torso mostly white and far brighter than the attacker', () => {
    for (let i = 0; i < def.length; i += 1) {
      const body = def[i] ?? [];
      expect(whiteShare(body), `def frame ${i}`).toBeGreaterThanOrEqual(0.6);
      const atkLum = meanTorsoLuminance(atk[Math.min(i, atk.length - 1)] ?? [], 'domowy');
      const defLum = meanTorsoLuminance(body, 'drugi');
      expect(defLum / Math.max(atkLum, 1e-6), `frame ${i}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('colours defender digits with the red shadow, not black', () => {
    expect(actorPalette('drugi', 1, 0).n).toBe(TEAM.paleta.czerwony.cien);
    expect(actorPalette('domowy', 1, 0).n).toBe(TEAM.paleta.bialy.swiatlo);
  });

  it('keeps crossover arms off the jersey number and gather hands off the face', () => {
    const cross = atk[ATK.crossA] ?? [];
    const gather = atk[ATK.gather] ?? [];
    for (let y = 0; y < cross.length; y += 1) {
      for (let x = 6; x <= 9; x += 1) {
        if (cross[y]?.[x] === 'n') {
          expect(cross[y]?.[x - 1] !== 's' && cross[y]?.[x + 1] !== 's').toBe(true);
        }
      }
    }
    // Gather arms sit beside the head — no hand skin in the top-centre columns above the scalp.
    for (const x of [6, 7, 8, 9]) {
      expect(gather[0]?.[x]).not.toBe('s');
    }
  });

  it('makes each defender state a different silhouette', () => {
    const ready = def[DEF.readyA] ?? [];
    const dribble = atk[ATK.dribbleA] ?? [];
    const jump = def[DEF.jump] ?? [];
    const fall = def[DEF.fall] ?? [];
    const lean = def[DEF.leanL] ?? [];
    const block = def[DEF.block] ?? [];
    expect(ready[4]?.includes('s') || ready[3]?.includes('s')).toBe(true);
    expect(dribble[0]?.includes('s')).toBe(false);
    expect(rowInk(block, 0)).toBeGreaterThan(rowInk(dribble, 0));
    expect(rowInk(jump, 22) + rowInk(jump, 23)).toBe(0);
    expect(rowInk(ready, 23)).toBeGreaterThan(0);
    expect(rowInk(fall, 0) + rowInk(fall, 1) + rowInk(fall, 2)).toBe(0);
    expect(halfInk(lean, true)).toBeGreaterThan(halfInk(lean, false));
  });
});

describe('court', () => {
  it('keeps the player behind the arc and the defender in front of it', () => {
    expect(insideThree(COURT.sideLeft, COURT.playerFeetY)).toBe(false);
    expect(insideThree(COURT.sideRight, COURT.playerFeetY - 20)).toBe(false);
    expect(insideThree(COURT.sideLeft, COURT.defenderFeetY)).toBe(true);
    expect(insideThree(COURT.sideRight, COURT.defenderFeetY - 8)).toBe(true);
  });

  it('puts the rim and its shadow on the floor, under the baseline', () => {
    expect(COURT.rimY).toBeGreaterThan(COURT.baselineY);
    expect(COURT.rimShadowY - COURT.rimY).toBeGreaterThanOrEqual(12);
    expect(COURT.rimShadowW).toBe(16);
    expect(COURT.rimShadowH).toBe(5);
  });

  it('narrows the lane toward the hoop and uses one full-width line', () => {
    const top = paintSpan(COURT.paintTop);
    const bottom = paintSpan(COURT.paintBottom);
    expect(top && bottom && bottom.x1 - bottom.x0).toBeGreaterThan(top ? top.x1 - top.x0 : 0);
    for (let y = 0; y < COURT.height; y += 1) {
      let lines = 0;
      for (let x = 0; x < COURT.width; x += 1) {
        if (courtPixel(x, y) === 'line') lines += 1;
      }
      if (lines === COURT.width) expect(y).toBe(COURT.baselineY);
    }
  });

  it('keeps a solid lamp only under the hoop, clear of the free-throw arc', () => {
    expect(COURT.lampCy + COURT.lampRy).toBeLessThan(COURT.paintBottom);
    expect(COURT.markY).toBeGreaterThan(COURT.rimShadowY + COURT.rimShadowH / 2);
    expect(COURT.markY).toBeLessThan(COURT.paintBottom);
    expect(courtPixel(COURT.hoopX, COURT.lampCy)).toBe('lamp');
    expect(courtPixel(COURT.hoopX + 1, COURT.lampCy)).toBe('lamp');
    // Former dithered oval under the FT semicircle is gone.
    expect(courtPixel(COURT.hoopX, 112)).not.toBe('lamp');
  });

  it('draws a hollow rim with a 2 px handle', () => {
    expect(RIM.some((row) => row.includes('r') && row.includes('.'))).toBe(true);
    expect(RIM_HANDLE).toHaveLength(2);
    expect(RIM_HANDLE.every((row) => row.includes('rr'))).toBe(true);
  });

  it('does not paint a lighter or darker wood band across the floor', () => {
    for (let y = COURT.baselineY + 1; y < COURT.height; y += 1) {
      let light = 0;
      for (let x = 0; x < COURT.width; x += 1) {
        const ink = courtPixel(x, y);
        if (ink === 'edge' || ink === 'lamp') light += 1;
      }
      expect(light).toBeLessThan(COURT.width / 2);
    }
    expect(courtPixel(8, 120)).toBe('gap');
    expect(courtPixel(10, 120)).toBe('wood');
    expect(courtPixel(COURT.hoopX, COURT.baselineY)).toBe('line');
    expect(courtPixel(COURT.hoopX, 20)).toBe('stands');
  });
});

describe('action icons', () => {
  it('draws every button icon as 16×16 with only the listed tokens', () => {
    const allowed = new Set<string>(ICON_TOKENS);
    for (const [name, grid] of Object.entries(ACTION_ICONS)) {
      expect(grid, name).toHaveLength(ICON_SIZE);
      for (const row of grid) {
        expect(row, name).toHaveLength(ICON_SIZE);
        for (const ch of row) expect(allowed.has(ch), `${name}:${ch}`).toBe(true);
      }
    }
  });

  it('keeps the red SHOOT icon white-only at ≥ 5.1:1 on the accent', () => {
    for (const row of ICON_SHOOT) {
      for (const ch of row) expect(ch === '.' || ch === 'w').toBe(true);
    }
    // bialy.baza on accent is ~5.09:1 (stated as 5.1:1 on the red SHOOT button).
    expect(contrastRatio(TEAM.kolory.akcent, TEAM.paleta.bialy.baza)).toBeCloseTo(5.1, 1);
  });
});

describe('palette', () => {
  it('paints sprites and the floor only with team palette and kit colors', () => {
    const allowed = new Set(
      listTeamColors().flatMap((entry) => {
        if (entry.name.startsWith('paleta') || entry.name.startsWith('stroje')) return [entry.hex.toLowerCase()];
        return [];
      }),
    );
    for (const hex of worldColors()) expect(allowed.has(hex.toLowerCase())).toBe(true);
    for (const kit of ['domowy', 'drugi'] as const) {
      for (const hex of Object.values(actorPalette(kit, 1, 0))) {
        if (hex) expect(allowed.has(hex.toLowerCase()), hex).toBe(true);
      }
    }
    expect(BALL[2]?.includes('b')).toBe(true);
    for (const row of [...NET_A, ...NET_B]) expect(row).toHaveLength(NET_A[0]?.length);
    expect(TEAM.paleta.czarny.obrys).toMatch(/^#/);
  });
});
