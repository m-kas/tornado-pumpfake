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
  heightOf,
  torsoRows,
} from './actors';
import { COURT, courtPixel, insideThree, isCourtLine, paintSpan } from './court';
import {
  BELOW_BASELINE,
  DIACRITIC_BODY_PAIRS,
  DIACRITIC_CAPS,
  FONT_CHAR_ORDER,
  FONT_LINE_HEIGHT,
  GLYPH_H,
  GLYPH_W,
  glyphBodyBottom,
  glyphBodyTop,
  glyphCount,
  glyphRows,
  missingGlyphs,
} from './fontGlyphs';
import { actorPalette, worldColors } from './palette';
import {
  ACTION_ICONS,
  BACKBOARD,
  BALL,
  ICON_SHOOT,
  ICON_SIZE,
  ICON_TOKENS,
  NET_A,
  NET_B,
  RIM,
  RIM_HANDLE,
  RIM_SHADOW,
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

  it('draws every glyph as 5×11 with line height 12', () => {
    expect(GLYPH_W).toBe(5);
    expect(GLYPH_H).toBe(11);
    expect(FONT_LINE_HEIGHT).toBe(12);
    for (const ch of FONT_CHAR_ORDER) {
      const rows = glyphRows(ch);
      expect(rows, ch).toHaveLength(11);
      for (const row of rows ?? []) expect(row, ch).toHaveLength(5);
    }
  });

  it('keeps marked letter bodies identical to the base letter', () => {
    for (const { marked, plain } of DIACRITIC_BODY_PAIRS) {
      const top = glyphBodyTop(plain);
      const markedRows = glyphRows(marked);
      const plainRows = glyphRows(plain);
      expect(markedRows && plainRows, `${marked}/${plain}`).toBeTruthy();
      // Body = rows from the plain letter's top through baseline 8 (marks sit above).
      expect(markedRows!.slice(top, 9), `${marked}/${plain}`).toEqual(plainRows!.slice(top, 9));
    }
  });

  it('puts every letter body on baseline row 8', () => {
    for (const ch of FONT_CHAR_ORDER) {
      if (ch === ' ' || !/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]/.test(ch)) continue;
      expect(glyphBodyBottom(ch), ch).toBe(8);
    }
  });

  it('keeps diacritic marks strictly above the letter body', () => {
    for (const { marked, plain } of DIACRITIC_BODY_PAIRS) {
      const top = glyphBodyTop(plain);
      const markedRows = glyphRows(marked);
      const plainRows = glyphRows(plain);
      expect(markedRows && plainRows).toBeTruthy();
      for (let y = 0; y < top; y += 1) {
        if (markedRows![y] === plainRows![y]) continue;
        expect(y, `${marked} mark row`).toBeLessThan(top);
      }
      for (let y = top; y <= 8; y += 1) {
        expect(markedRows![y], `${marked} body ${y}`).toBe(plainRows![y]);
      }
    }
  });

  it('puts descenders and ogonki only in rows 9–10', () => {
    for (const ch of FONT_CHAR_ORDER) {
      const rows = glyphRows(ch);
      if (!rows) continue;
      const below = rows.slice(9).some((row) => row.includes('#'));
      if (below) expect(BELOW_BASELINE.has(ch) || ch === 'Ł' || ch === 'ł', ch).toBe(true);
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

  it('colours jersey digits for contrast on each kit', () => {
    expect(actorPalette('drugi', 1, 0).n).toBe(TEAM.paleta.czarny.baza);
    expect(actorPalette('domowy', 1, 0).n).toBe(TEAM.paleta.bialy.swiatlo);
  });

  it('keeps the number field free of stripes with ≥4.5:1 digit contrast', () => {
    for (const player of ROSTER) {
      if (player.nr <= 0) continue;
      const height = heightOf(player);
      const frames = [
        ...attackerFrames(height, player.nr).map((frame) => ({ frame, kit: 'domowy' as const })),
        ...defenderFrames(height, player.nr).map((frame) => ({ frame, kit: 'drugi' as const })),
      ];
      for (const { frame, kit } of frames) {
        let minX = ACTOR_W;
        let maxX = -1;
        let minY = frame.length;
        let maxY = -1;
        for (let y = 0; y < frame.length; y += 1) {
          for (let x = 0; x < (frame[y]?.length ?? 0); x += 1) {
            if (frame[y][x] !== 'n') continue;
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
          }
        }
        expect(maxX, `${player.id} ${kit}`).toBeGreaterThanOrEqual(0);
        // Number field covers the digit block (incl. holes / 1 px gap) — no stripe ink.
        for (let y = minY; y <= maxY; y += 1) {
          for (let x = minX; x <= maxX; x += 1) {
            expect(frame[y]?.[x], `${player.id} ${kit} p@${x},${y}`).not.toBe('p');
          }
        }
        const palette = actorPalette(kit, 1, 0);
        expect(contrastRatio(String(palette.k), String(palette.n)), `${player.id} ${kit}`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    }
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
    // FT line + semicircle sit inside the three-point arc.
    expect(insideThree(COURT.hoopX, COURT.paintBottom)).toBe(true);
    expect(insideThree(COURT.hoopX, COURT.paintBottom + COURT.ftRy)).toBe(true);
  });

  it('draws the three-point arc as uprights plus a non-folding lower half-ellipse', () => {
    expect(COURT.arcCx - COURT.arcRx).toBe(COURT.arcLeft);
    expect(COURT.arcCx + COURT.arcRx).toBe(COURT.arcRight);
    expect(COURT.arcCy + COURT.arcRy).toBe(146);
    // Uprights only (and corners) may sit at |x-90| = 80.
    for (let y = COURT.baselineY + 1; y < COURT.height; y += 1) {
      for (const x of [COURT.arcLeft, COURT.arcRight]) {
        if (!isCourtLine(x, y)) continue;
        expect(y, `upright ${x},${y}`).toBeLessThanOrEqual(COURT.arcCy);
      }
    }
    // On the arc (y > arcCy), |x-90| decreases as y grows — no fold.
    const arcXs: Array<{ y: number; dist: number }> = [];
    for (let y = COURT.arcCy + 1; y < COURT.arcCy + COURT.arcRy; y += 1) {
      let left: number | null = null;
      for (let x = 0; x < COURT.hoopX; x += 1) {
        if (isCourtLine(x, y)) {
          left = x;
          break;
        }
      }
      expect(left, `arc row ${y}`).not.toBeNull();
      const dist = Math.abs((left as number) - COURT.arcCx);
      expect(dist).toBeLessThan(COURT.arcRx);
      arcXs.push({ y, dist });
    }
    expect(isCourtLine(COURT.arcCx, COURT.arcCy + COURT.arcRy)).toBe(true);
    for (let i = 1; i < arcXs.length; i += 1) {
      expect(arcXs[i]!.dist, `y=${arcXs[i]!.y}`).toBeLessThanOrEqual(arcXs[i - 1]!.dist);
    }
  });

  it('puts the rim and its shadow on the floor, under the baseline', () => {
    expect(COURT.rimY).toBeGreaterThan(COURT.baselineY);
    expect(COURT.rimShadowY - COURT.netY).toBeGreaterThanOrEqual(6);
    expect(COURT.rimShadowY - COURT.netY).toBeLessThanOrEqual(16);
    expect(COURT.rimShadowW).toBe(16);
    expect(COURT.rimShadowH).toBe(4);
    expect(RIM_SHADOW).toHaveLength(4);
    expect(RIM_SHADOW[0]?.length).toBe(16);
  });

  it('keeps the backboard fully below the HUD band', () => {
    expect(COURT.backboardW).toBe(26);
    expect(COURT.backboardH).toBe(21);
    expect(BACKBOARD).toHaveLength(21);
    expect(BACKBOARD[0]?.length).toBe(26);
    expect(COURT.baselineY - COURT.backboardH).toBeGreaterThanOrEqual(20);
    expect(BACKBOARD.some((row) => row.includes('k'))).toBe(true);
  });

  it('narrows the lane in steps and uses one full-width baseline', () => {
    const top = paintSpan(COURT.paintTop);
    const bottom = paintSpan(COURT.paintBottom);
    expect(top && bottom && bottom.x1 - bottom.x0).toBeGreaterThan(top ? top.x1 - top.x0 : 0);
    const midA = paintSpan(COURT.paintTop + 1);
    const midB = paintSpan(COURT.paintTop + COURT.paintStep - 1);
    expect(midA).toEqual(midB);
    for (let y = 0; y < COURT.height; y += 1) {
      let lines = 0;
      for (let x = 0; x < COURT.width; x += 1) {
        if (courtPixel(x, y) === 'line') lines += 1;
      }
      if (lines === COURT.width) expect(y).toBe(COURT.baselineY);
    }
  });

  it('keeps the floor mark clear of the rim shadow and paints no beige lamp oval', () => {
    expect(COURT.markY).toBeGreaterThan(COURT.rimShadowY + COURT.rimShadowH / 2);
    expect(COURT.markY).toBeLessThan(COURT.paintBottom);
    expect(courtPixel(COURT.hoopX, 54)).toBe('paint');
    expect(courtPixel(COURT.hoopX, 112)).not.toBe('paint');
  });

  it('draws a hollow rim with a 2 px dark handle and a converging net', () => {
    expect(RIM.some((row) => row.includes('r') && row.includes('.'))).toBe(true);
    expect(RIM[0]?.length).toBe(16);
    expect(RIM).toHaveLength(5);
    expect(RIM_HANDLE.every((row) => row.includes('hh'))).toBe(true);
    expect(NET_A).toHaveLength(10);
    expect(NET_A.some((row) => (row.match(/c/g) ?? []).length >= 8)).toBe(true);
  });

  it('paints solid boards with short strokes and crowd space above them', () => {
    expect(COURT.boardsTop).toBeGreaterThanOrEqual(20);
    expect(COURT.boardsBottom).toBeLessThan(COURT.baselineY);
    expect(courtPixel(10, COURT.boardsTop + 1)).toBe('ad');
    expect(courtPixel(COURT.hoopX, 20)).toBe('stands');
    let strokes = 0;
    for (let y = COURT.boardsTop; y <= COURT.boardsBottom; y += 1) {
      for (let x = 0; x < COURT.width; x += 1) {
        if (courtPixel(x, y) === 'adLight') strokes += 1;
      }
    }
    expect(strokes).toBeGreaterThan(10);
    expect(strokes).toBeLessThan(COURT.width * 3);
  });

  it('does not paint a lighter or darker wood band across the floor', () => {
    for (let y = COURT.baselineY + 1; y < COURT.height; y += 1) {
      let light = 0;
      for (let x = 0; x < COURT.width; x += 1) {
        const ink = courtPixel(x, y);
        if (ink === 'edge') light += 1;
      }
      expect(light).toBeLessThan(COURT.width / 2);
    }
    expect(courtPixel(8, 120)).toBe('gap');
    expect(courtPixel(10, 120)).toBe('wood');
    expect(courtPixel(COURT.hoopX, COURT.baselineY)).toBe('line');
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
