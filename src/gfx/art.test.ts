import { describe, expect, it } from 'vitest';
import { hasJerseyNumber, ROSTER } from '../data/roster';
import { TEAM } from '../data/team';
import { listTeamColors, relativeLuminance } from '../data/contrast';
import {
  ATK,
  ATK_FRAMES,
  ACTOR_W,
  DEF,
  DEF_FRAMES,
  TORSO_W,
  actorGridHeight,
  attackerFrames,
  attackerMirrorFrames,
  ballInHand,
  defenderFrames,
  handColumnsAboveHead,
  headTopRow,
  heightOf,
  maxSkinRunAboveHead,
  torsoRows,
} from './actors';
import { COURT, courtPixel, insideThree, isCourtLine, paintSpan } from './court';
import {
  BELOW_BASELINE,
  DIACRITIC_BODY_PAIRS,
  DIACRITIC_CAPS,
  DIGIT_ONE_BEFORE_SHIFT,
  FONT_CHAR_ORDER,
  FONT_LINE_HEIGHT,
  GLYPH_H,
  GLYPH_LEFT_SHIFT,
  GLYPH_W,
  glyphBodyBottom,
  glyphBodyTop,
  glyphCount,
  glyphRows,
  missingGlyphs,
  shiftGlyphLeft,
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
import { blank, countInk, numberFieldRect, stampNumber } from './grid';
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
  'MONEY BALL · punkty x2',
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

/** 3×5 digit glyphs, same shapes as the jersey stamp. */
const JERSEY_DIGITS = [
  ['###', '#.#', '#.#', '#.#', '###'],
  ['.#.', '.#.', '.#.', '.#.', '.#.'],
  ['###', '..#', '###', '#..', '###'],
  ['###', '..#', '###', '..#', '###'],
  ['#.#', '#.#', '###', '..#', '..#'],
  ['###', '#..', '###', '..#', '###'],
  ['###', '#..', '###', '#.#', '###'],
  ['###', '..#', '..#', '..#', '..#'],
  ['###', '#.#', '###', '#.#', '###'],
  ['###', '#.#', '###', '..#', '###'],
];

/** Digits read left to right from the 'n' ink on the jersey. */
function jerseyDigits(grid: readonly string[]): string {
  let minY = grid.length;
  for (let y = 0; y < grid.length; y += 1) {
    if ((grid[y] ?? '').includes('n')) minY = Math.min(minY, y);
  }
  if (minY >= grid.length) return '';
  let text = '';
  let x = 0;
  while (x <= ACTOR_W - 3) {
    let found = '';
    for (let n = 0; n < JERSEY_DIGITS.length; n += 1) {
      const glyph = JERSEY_DIGITS[n]!;
      let match = true;
      let ink = 0;
      for (let row = 0; row < 5 && match; row += 1) {
        for (let col = 0; col < 3; col += 1) {
          const on = grid[minY + row]?.[x + col] === 'n';
          if (on) ink += 1;
          if (on !== (glyph[row]![col] === '#')) match = false;
        }
      }
      if (match && ink > 0) found = String(n);
    }
    if (found) {
      text += found;
      x += 4;
    } else {
      x += 1;
    }
  }
  return text;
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

  it('draws digit 1 as the pre-gap glyph shifted left by a constant', () => {
    const before = DIGIT_ONE_BEFORE_SHIFT.map((n) => {
      let s = '';
      for (let i = 4; i >= 0; i -= 1) s += (n >> i) & 1 ? '#' : '.';
      return s;
    });
    const expected = shiftGlyphLeft(before, GLYPH_LEFT_SHIFT);
    expect(glyphRows('1')).toEqual(expected);
    expect(expected.slice(2, 9)).toEqual([
      '.#...',
      '##...',
      '.#...',
      '.#...',
      '.#...',
      '.#...',
      '###..',
    ]);
  });

  it('draws a comma with the tail down-left', () => {
    expect(glyphRows(',')?.slice(8)).toEqual(['.#...', '.#...', '#....']);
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

  it('draws acute marks with the top pixel to the right of the bottom', () => {
    const pairs: Array<{ marked: string; plain: string }> = [
      { marked: 'Ó', plain: 'O' },
      { marked: 'Ć', plain: 'C' },
      { marked: 'Ń', plain: 'N' },
      { marked: 'Ś', plain: 'S' },
      { marked: 'Ź', plain: 'Z' },
      { marked: 'ó', plain: 'o' },
      { marked: 'ć', plain: 'c' },
      { marked: 'ń', plain: 'n' },
      { marked: 'ś', plain: 's' },
      { marked: 'ź', plain: 'z' },
    ];
    for (const { marked, plain } of pairs) {
      const rows = glyphRows(marked);
      expect(rows, marked).toBeDefined();
      const top = glyphBodyTop(plain);
      const markRow = top >= 4 ? 2 : 0;
      const topX = (rows![markRow] ?? '').indexOf('#');
      const botX = (rows![markRow + 1] ?? '').indexOf('#');
      expect(topX, `${marked} top`).toBeGreaterThanOrEqual(0);
      expect(botX, `${marked} bot`).toBeGreaterThanOrEqual(0);
      expect(topX, `${marked} acute`).toBeGreaterThan(botX);
    }
  });
});

describe('actors', () => {
  const atk = attackerFrames(24, 28);
  const def = defenderFrames(24, 12);

  it('builds every planned pose at 22, 24 and 26 px', () => {
    for (const height of [22, 24, 26] as const) {
      for (const frame of attackerFrames(height, 7)) {
        expect(frame).toHaveLength(actorGridHeight(height));
        expect(frame[0]).toHaveLength(ACTOR_W);
      }
      for (const frame of defenderFrames(height, 8)) {
        expect(frame).toHaveLength(actorGridHeight(height));
        expect(frame[0]).toHaveLength(ACTOR_W);
      }
    }
    expect(atk).toHaveLength(ATK_FRAMES);
    expect(def).toHaveLength(DEF_FRAMES);
  });

  it('appends closed-eye blink frames for dribble and ready poses', () => {
    const openAtk = atk[ATK.dribbleA] ?? [];
    const shutAtk = atk[ATK.dribbleABlink] ?? [];
    expect(shutAtk).toHaveLength(openAtk.length);
    expect(openAtk.some((row) => row.includes('y'))).toBe(true);
    expect(shutAtk.some((row) => row.includes('y'))).toBe(false);
    expect(shutAtk.some((row) => row.includes('d'))).toBe(true);
    const openDef = def[DEF.readyA] ?? [];
    const shutDef = def[DEF.readyABlink] ?? [];
    expect(openDef.some((row) => row.includes('y'))).toBe(true);
    expect(shutDef.some((row) => row.includes('y'))).toBe(false);
    expect(atk[ATK.dribbleBBlink]).toHaveLength(atk[ATK.dribbleB]?.length ?? 0);
    expect(def[DEF.readyBBlink]).toHaveLength(def[DEF.readyB]?.length ?? 0);
  });

  it('places the pump-fake ball for set, face, pump and back', () => {
    const height = 24;
    const frames = attackerFrames(height, 23);
    for (const frame of [ATK.fakeSet, ATK.fakeFace, ATK.fakePump, ATK.fakeBack]) {
      const offset = ballInHand(frame);
      expect(offset, `frame ${frame}`).not.toBeNull();
      expect(frames[frame], `grid ${frame}`).toBeDefined();
    }
    const set = ballInHand(ATK.fakeSet)!;
    const face = ballInHand(ATK.fakeFace)!;
    const pump = ballInHand(ATK.fakePump)!;
    expect(face.y).toBeLessThan(set.y);
    expect(pump.y).toBeLessThan(face.y);
    // Keyframe ball sits within 2 px of a hand skin pixel on that frame.
    for (const frame of [ATK.fakeSet, ATK.fakeFace, ATK.fakePump, ATK.fakeBack]) {
      const grid = frames[frame] ?? [];
      const ball = ballInHand(frame)!;
      const ballRow = Math.round(actorGridHeight(height) + ball.y);
      const ballCol = Math.round((ACTOR_W - 1) / 2 + ball.x);
      let nearest = Infinity;
      for (let y = 0; y < grid.length; y += 1) {
        const row = grid[y] ?? '';
        for (let x = 0; x < row.length; x += 1) {
          if (row[x] !== 's' && row[x] !== 'd') continue;
          nearest = Math.min(nearest, Math.hypot(x - ballCol, y - ballRow));
        }
      }
      expect(nearest, `frame ${frame} hand distance`).toBeLessThanOrEqual(2);
    }
    const pumpGrid = frames[ATK.fakePump] ?? [];
    const headTop = headTopRow(pumpGrid);
    // Feet-anchored: row 0 is at y = −grid height. Ball must sit above the scalp.
    expect(pump.y).toBeLessThan(-(actorGridHeight(height) - headTop));
    const hands = handColumnsAboveHead(pumpGrid);
    expect(hands).not.toBeNull();
    const center = (ACTOR_W - 1) / 2;
    const ballCol = center + pump.x;
    expect(ballCol).toBeGreaterThan(hands!.minX);
    expect(ballCol).toBeLessThan(hands!.maxX);
  });

  it('keeps release, follow-through, land and block free of a long overhead skin bar', () => {
    const height = 24;
    const atk = attackerFrames(height, 23);
    const def = defenderFrames(height, 12);
    for (const [label, grid] of [
      ['release', atk[ATK.release]],
      ['followThrough', atk[ATK.followThrough]],
      // Land keeps the swan-neck wrist (Etap 6b §5) — same hook shape as follow.
      ['land', atk[ATK.land]],
      ['block', def[DEF.block]],
    ] as const) {
      expect(grid, label).toBeDefined();
      expect(maxSkinRunAboveHead(grid!), label).toBeLessThanOrEqual(3);
    }
    expect(ballInHand(ATK.release)).not.toBeNull();
    expect(ballInHand(ATK.followThrough)).toBeNull();
    expect(ballInHand(ATK.land)).toBeNull();
    // Swan hook still present on land (not a dropped-arms silhouette).
    expect(maxSkinRunAboveHead(atk[ATK.land]!)).toBe(maxSkinRunAboveHead(atk[ATK.followThrough]!));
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
      if (!hasJerseyNumber(player.nr)) continue;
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

  it('keeps Etap 8g frames 16 px wide at the same heights, with symmetric stripes', () => {
    for (const height of [22, 24, 26] as const) {
      for (const frame of [...attackerFrames(height, 7), ...defenderFrames(height, 8)]) {
        expect(frame).toHaveLength(actorGridHeight(height));
        expect(frame[0]).toHaveLength(ACTOR_W);
      }
    }
    // Narrow number 7 leaves the inner stripe columns free.
    const grid = attackerFrames(24, 7)[ATK.dribbleA] ?? [];
    const hy = 2;
    const ty = hy + 6;
    const tx = 3;
    const torsoH = 7;
    for (let y = ty; y < ty + torsoH; y += 1) {
      const left = [grid[y]?.[tx], grid[y]?.[tx + 1]];
      const right = [grid[y]?.[tx + 8], grid[y]?.[tx + 9]];
      if (y === ty) {
        expect(left[1], `inner left ${y}`).toBe('p');
        expect(right[0], `inner right ${y}`).toBe('p');
        continue;
      }
      expect(left, `left stripe ${y}`).toEqual(['p', 'p']);
      expect(right, `right stripe ${y}`).toEqual(['p', 'p']);
    }
  });

  it('puts a sole under every standing shoe and a sock above the upper', () => {
    const standingAtk = [ATK.dribbleA, ATK.dribbleB, ATK.dribbleABlink, ATK.dribbleBBlink, ATK.crossA, ATK.crossB, ATK.fakeSet, ATK.fakeFace, ATK.fakePump, ATK.fakeBack, ATK.gather, ATK.land, ATK.layupA];
    const standingDef = [DEF.readyA, DEF.readyB, DEF.readyABlink, DEF.readyBBlink, DEF.slideA, DEF.slideB, DEF.leanL, DEF.leanR, DEF.staggerA, DEF.staggerB];
    for (const height of [22, 24, 26] as const) {
      const atk = attackerFrames(height, 7);
      const def = defenderFrames(height, 8);
      for (const frame of standingAtk) {
        const grid = atk[frame] ?? [];
        const sole = grid[grid.length - 1] ?? '';
        expect(sole.includes('e'), `atk ${frame} h${height} sole`).toBe(true);
        expect((grid[grid.length - 3] ?? '').includes('c'), `atk ${frame} h${height} sock`).toBe(true);
      }
      for (const frame of standingDef) {
        const grid = def[frame] ?? [];
        if (frame === DEF.staggerA || frame === DEF.staggerB) {
          // One foot is raised; the planted shoe still ends in a sole, with a sock above the upper.
          expect(grid.some((row) => row.includes('e')), `def stagger ${frame}`).toBe(true);
          expect(grid.some((row) => row.includes('c')), `def stagger sock ${frame}`).toBe(true);
          continue;
        }
        expect((grid[grid.length - 1] ?? '').includes('e'), `def ${frame} h${height} sole`).toBe(true);
        expect((grid[grid.length - 3] ?? '').includes('c'), `def ${frame} h${height} sock`).toBe(true);
      }
    }
  });

  it('draws krecone as a solid rounded cap that stays inside the grid', () => {
    for (const height of [22, 24, 26] as const) {
      const grid = attackerFrames(height, 11, 'prawa', 'krecone')[0] ?? [];
      expect(grid).toHaveLength(actorGridHeight(height));
      for (const row of grid) expect(row).toHaveLength(ACTOR_W);
      const hy = 2;
      const top = grid[hy - 1] ?? '';
      for (let x = 6; x <= 9; x += 1) {
        expect(top[x] === 'h' || top[x] === 'l', `krecone top ${x} h${height}`).toBe(true);
      }
      expect(top[6]).toBe('l');
      expect(grid[hy]?.[5]).toBe('l');
      expect(grid[hy]?.[9]).toBe('l');
      expect(grid[hy + 1]?.[7]).toBe('l');
      expect(grid[hy + 1]?.[11]).toBe('l');
      for (let y = hy; y <= hy + 1; y += 1) {
        for (let x = 4; x <= 11; x += 1) {
          const ch = grid[y]?.[x];
          expect(ch === 'h' || ch === 'l', `krecone mass ${x},${y}`).toBe(true);
        }
      }
    }
  });

  it('keeps white-kit shade visible on numbers 7 and 28 without changing digits', () => {
    for (const nr of [7, 28]) {
      const grid = defenderFrames(24, nr)[DEF.readyA] ?? [];
      const hy = 2;
      const ty = hy + 6;
      const tx = 3;
      const torsoH = 6;
      let shade = 0;
      for (let y = ty + 1; y < ty + torsoH; y += 1) {
        if (grid[y]?.[tx + 7] === 'f') shade += 1;
      }
      const hem = ty + torsoH - 1;
      for (let x = tx + 2; x <= tx + 7; x += 1) {
        if (grid[hem]?.[x] === 'f') shade += 1;
      }
      expect(shade, `shade nr ${nr}`).toBeGreaterThan(0);
      // Expected digit ink comes from stampNumber, before any shade pass.
      const field = numberFieldRect(nr, tx, ty, TORSO_W, torsoH);
      expect(field, `field nr ${nr}`).not.toBeNull();
      const stamped = blank(ACTOR_W, grid.length);
      if (field) stampNumber(stamped, nr, field);
      let digits = 0;
      for (let y = 0; y < stamped.length; y += 1) {
        for (let x = 0; x < ACTOR_W; x += 1) {
          if (stamped[y]?.[x] !== 'n') continue;
          digits += 1;
          expect(grid[y]?.[x], `digit ${x},${y} nr ${nr}`).toBe('n');
        }
      }
      expect(digits, `digits nr ${nr}`).toBeGreaterThan(0);
    }
  });

  it('keeps every hairstyle inside the 16 px grid at 22, 24 and 26', () => {
    const styles = ['krotkie', 'jez', 'krecone', 'opaska'] as const;
    for (const height of [22, 24, 26] as const) {
      for (const style of styles) {
        for (const frame of [...attackerFrames(height, 11, 'prawa', style), ...defenderFrames(height, 11, style)]) {
          expect(frame).toHaveLength(actorGridHeight(height));
          for (const row of frame) expect(row).toHaveLength(ACTOR_W);
          expect(frame.some((row) => row.includes('h') || row.includes('l') || row.includes('r')), style).toBe(true);
        }
      }
    }
  });

  it('maps every actorPalette color through team.ts, including the new shades', () => {
    const allowed = new Set(worldColors().map((hex) => hex.toLowerCase()));
    expect(TEAM.paleta.skoraCien).toHaveLength(4);
    expect(TEAM.paleta.wlosyPolysk).toHaveLength(5);
    for (const hex of TEAM.paleta.skoraCien) expect(allowed.has(hex.toLowerCase())).toBe(true);
    for (const hex of TEAM.paleta.wlosyPolysk) expect(allowed.has(hex.toLowerCase())).toBe(true);
    for (const kit of ['domowy', 'drugi'] as const) {
      for (const hex of Object.values(actorPalette(kit, 2, 3))) {
        if (hex) expect(allowed.has(hex.toLowerCase()), hex).toBe(true);
      }
    }
  });

  it('leaves an empty row above the highest head pixel on every character frame', () => {
    const styles = ['krotkie', 'jez', 'krecone', 'opaska'] as const;
    const headInk = (ch: string | undefined) =>
      ch === 'h' || ch === 'l' || ch === 's' || ch === 'd' || ch === 'y' || ch === 'r';
    for (const height of [22, 24, 26] as const) {
      for (const style of styles) {
        const frames = [
          ...attackerFrames(height, 29, 'prawa', style),
          ...attackerFrames(height, 29, 'lewa', style),
          ...defenderFrames(height, 29, style),
        ];
        for (const frame of frames) {
          let headTop = frame.length;
          for (let y = 0; y < frame.length; y += 1) {
            const row = frame[y] ?? '';
            // Hair, or face skin in the centre columns. Raised hands sit outboard.
            for (let x = 0; x < row.length; x += 1) {
              const ch = row[x];
              const hair = ch === 'h' || ch === 'l' || ch === 'r';
              const face = headInk(ch) && x >= 4 && x <= 11;
              if (hair || face) headTop = Math.min(headTop, y);
            }
          }
          expect(headTop, `h${height} ${style}`).toBeGreaterThanOrEqual(1);
          expect(frame[headTop - 1]?.includes('h') || frame[headTop - 1]?.includes('l')).toBeFalsy();
        }
      }
    }
    // Curly hair used to sit on row 0 with no room for the outline above it.
    const curly = attackerFrames(22, 29, 'prawa', 'krecone')[ATK.dribbleA] ?? [];
    expect(curly[0]).toContain('o');
    expect(curly[1]).toMatch(/[hl]/);
  });

  it('keeps row 0 of every frame as outline only', () => {
    const styles = ['krotkie', 'jez', 'krecone', 'opaska'] as const;
    for (const height of [22, 24, 26] as const) {
      for (const style of styles) {
        const frames = [
          ...attackerFrames(height, 29, 'prawa', style),
          ...attackerFrames(height, 29, 'lewa', style),
          ...attackerMirrorFrames(height, 29, 'prawa', style),
          ...attackerMirrorFrames(height, 29, 'lewa', style),
          ...defenderFrames(height, 29, style),
        ];
        for (const [index, frame] of frames.entries()) {
          const row = frame[0] ?? '';
          for (let x = 0; x < row.length; x += 1) {
            const ch = row[x];
            expect(ch === '.' || ch === 'o', `h${height} ${style} frame ${index} x${x}=${ch}`).toBe(
              true,
            );
          }
        }
      }
    }
  });

  it('reads mirrored jersey digits left to right as the player number', () => {
    for (const player of ROSTER) {
      if (!hasJerseyNumber(player.nr)) continue;
      const height = heightOf(player);
      const frames = attackerMirrorFrames(height, player.nr, 'prawa', 'krotkie');
      const grid = frames[ATK.dribbleA] ?? [];
      const digits = jerseyDigits(grid);
      expect(digits, `${player.id} mirror`).toBe(String(player.nr));
      const reversed = [...String(player.nr)].reverse().join('');
      if (reversed !== String(player.nr)) {
        expect(digits, `${player.id} not reversed`).not.toBe(reversed);
      }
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
    expect(rowInk(block, 1)).toBeGreaterThan(rowInk(dribble, 1));
    expect(rowInk(jump, 23) + rowInk(jump, 24)).toBe(0);
    expect(rowInk(ready, 24)).toBeGreaterThan(0);
    expect(rowInk(fall, 0) + rowInk(fall, 1) + rowInk(fall, 2)).toBe(0);
    expect(halfInk(lean, true)).toBeGreaterThan(halfInk(lean, false));
  });

  it('keeps fall-frame shorts under the shirt and shoes below them', () => {
    const styles = ['krotkie', 'jez', 'krecone', 'opaska'] as const;
    const skins = [0, 1, 2, 3] as const;
    const shortsInk = (ch: string | undefined) => ch === 'w' || ch === 'm' || ch === 'u';
    const shoeInk = (ch: string | undefined) => ch === 'b' || ch === 'a' || ch === 'e';
    const shirtInk = (ch: string | undefined) =>
      ch === 'k' || ch === 'p' || ch === 'f' || ch === 't' || ch === 'n';
    for (const height of [22, 24, 26] as const) {
      for (const skin of skins) {
        for (const style of styles) {
          const palette = actorPalette('drugi', skin, 0);
          const grid = defenderFrames(height, 8, style)[DEF.fall] ?? [];
          const label = `h${height} skin${skin} ${style}`;
          expect(palette.w, `${label} shorts color`).toBe(TEAM.stroje.drugi.spodenki);
          let shirtBottom = -1;
          for (let y = 0; y < grid.length; y += 1) {
            const row = grid[y] ?? '';
            for (let x = 3; x <= 12; x += 1) {
              if (shirtInk(row[x])) shirtBottom = y;
            }
          }
          expect(shirtBottom, `${label} shirt`).toBeGreaterThanOrEqual(0);
          const under = grid[shirtBottom + 1] ?? '';
          expect(
            [...under].some((ch) => shortsInk(ch)),
            `${label} shorts under shirt`,
          ).toBe(true);
          let firstShoe = grid.length;
          for (let y = shirtBottom + 1; y < grid.length; y += 1) {
            if ([...(grid[y] ?? '')].some((ch) => shoeInk(ch))) {
              firstShoe = y;
              break;
            }
          }
          expect(firstShoe, `${label} shoes`).toBeLessThan(grid.length);
          for (let y = shirtBottom + 1; y < firstShoe; y += 1) {
            const row = grid[y] ?? '';
            for (let x = 4; x <= 11; x += 1) {
              expect(row[x] === 's' || row[x] === 'd', `${label} skin ${x},${y}=${row[x]}`).toBe(
                false,
              );
            }
          }
          for (let y = firstShoe + 1; y < grid.length; y += 1) {
            const row = grid[y] ?? '';
            for (let x = 0; x < row.length; x += 1) {
              expect(shortsInk(row[x]), `${label} shorts below shoes ${x},${y}`).toBe(false);
            }
          }
        }
      }
    }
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

  it('keeps the three-point arc continuous across columns 11–169', () => {
    const onThreePoint = (x: number, y: number) => {
      if (!isCourtLine(x, y)) return false;
      if (y < COURT.arcCy || y > COURT.arcCy + COURT.arcRy) return false;
      if (x <= COURT.arcLeft || x >= COURT.arcRight) return false;
      // Ignore the free-throw semicircle (same mask, smaller ellipse under the FT line).
      const nx = (x - COURT.arcCx) / COURT.arcRx;
      const ny = (y - COURT.arcCy) / COURT.arcRy;
      return Math.abs(nx * nx + ny * ny - 1) < 0.12;
    };
    const pts: Array<{ x: number; y: number }> = [];
    for (let y = COURT.arcCy; y <= COURT.arcCy + COURT.arcRy; y += 1) {
      for (let x = COURT.arcLeft + 1; x <= COURT.arcRight - 1; x += 1) {
        if (onThreePoint(x, y)) pts.push({ x, y });
      }
    }
    const byX = new Set(pts.map((p) => p.x));
    for (let x = 11; x <= 169; x += 1) {
      expect(byX.has(x), `arc column ${x}`).toBe(true);
    }
    const key = (x: number, y: number) => `${x},${y}`;
    const set = new Set(pts.map((p) => key(p.x, p.y)));
    const has = (x: number, y: number) => set.has(key(x, y));
    // No thick L-elbow corners (diagonal already connects the stair).
    for (const { x, y } of pts) {
      const isElbow =
        (has(x - 1, y) && has(x, y + 1) && has(x - 1, y + 1)) ||
        (has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1)) ||
        (has(x - 1, y) && has(x, y - 1) && has(x - 1, y - 1)) ||
        (has(x + 1, y) && has(x, y - 1) && has(x + 1, y - 1));
      expect(isElbow, `elbow ${x},${y}`).toBe(false);
    }
    // Every pixel touches another (8-connected); the arc is one component.
    expect(pts.length).toBeGreaterThan(100);
    const start = pts[0]!;
    const seen = new Set<string>([key(start.x, start.y)]);
    const queue = [start];
    while (queue.length > 0) {
      const cur = queue.pop()!;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          const k = key(nx, ny);
          if (!has(nx, ny) || seen.has(k)) continue;
          seen.add(k);
          queue.push({ x: nx, y: ny });
        }
      }
    }
    expect(seen.size).toBe(pts.length);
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

  it('keeps paint sides straight or equal steps and one full-width baseline', () => {
    const top = paintSpan(COURT.paintTop);
    const bottom = paintSpan(COURT.paintBottom);
    expect(top).not.toBeNull();
    expect(bottom).not.toBeNull();
    expect(COURT.paintTopW).toBe(COURT.paintBottomW);
    expect(top!.x1 - top!.x0).toBe(bottom!.x1 - bottom!.x0);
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
