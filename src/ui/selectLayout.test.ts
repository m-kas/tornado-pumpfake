import { describe, expect, it } from 'vitest';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { ROSTER } from '../data/roster';
import {
  FONT_CHAR_ORDER,
  glyphAdvance,
  glyphDrawnWidth,
  glyphInkBounds,
  glyphRows,
  glyphXOffset,
  GLYPH_W,
  measureTextWidth,
  SPACE_ADVANCE,
} from '../gfx/fontGlyphs';
import { selectPlayerLabel, selectRecordLine } from '../logic/vsRival';
import {
  gapBetween,
  grajButtonRect,
  gridRect,
  headerRect,
  losujButtonRect,
  tileVisualRect,
  moveTileCursor,
  SELECT_ACTOR_FEET_Y,
  SELECT_ACTOR_SCALE,
  selectActorFitsStage,
  selectActorShadowBottom,
  selectBallShadowBottom,
  SELECT_FOOTER_TOP,
  SELECT_GRID_BOTTOM,
  SELECT_GRID_TOP,
  SELECT_META_Y,
  SELECT_MIN_GAP,
  SELECT_PLAQUE_SIZE,
  SELECT_PLAQUE_TOP,
  SELECT_STAGE_BOTTOM,
  SELECT_STAGE_H,
  SELECT_STAGE_TOP,
  SELECT_STATS_MAX_W,
  SELECT_TILE_COLS,
  SELECT_TILE_H,
  SELECT_TILE_W,
  selectPlaqueSize,
  stageRect,
  stageTextFits,
  statsLineFits,
  tileRect,
} from './selectLayout';

const DISTINCT_PAIRS: Array<[string, string]> = [
  ['O', 'C'],
  ['U', 'L'],
  ['B', 'E'],
  ['D', 'C'],
  ['P', 'F'],
  ['6', 'E'],
  ['H', 'I'],
];

const ACUTE_LETTERS = ['ó', 'ć', 'ń', 'ś', 'ź', 'Ó', 'Ć', 'Ń', 'Ś', 'Ź'];
const LEFT_FLUSH = ['.', ',', ':', 'I', '1'];

describe('proportional pixel font', () => {
  it('keeps every ink pixel inside the glyph drawn width after xOffset', () => {
    for (const ch of FONT_CHAR_ORDER) {
      const width = glyphDrawnWidth(ch);
      const bounds = glyphInkBounds(ch);
      const rows = glyphRows(ch);
      expect(rows, ch).toBeDefined();
      for (const row of rows ?? []) {
        expect(row.length, ch).toBe(GLYPH_W);
        for (let x = 0; x < row.length; x += 1) {
          if (row[x] !== '#') continue;
          expect(bounds, ch).not.toBeNull();
          expect(x, `${ch}@${x}`).toBeGreaterThanOrEqual(bounds!.minX);
          expect(x, `${ch}@${x}`).toBeLessThanOrEqual(bounds!.maxX);
          expect(x + glyphXOffset(ch), `${ch} drawn col`).toBeLessThan(width || GLYPH_W);
        }
      }
      if (ch === ' ') {
        expect(glyphAdvance(ch)).toBe(SPACE_ADVANCE);
        expect(glyphInkBounds(ch)).toBeNull();
        expect(glyphXOffset(ch)).toBe(0);
      } else if (width > 0) {
        expect(glyphXOffset(ch)).toBe(bounds!.minX === 0 ? 0 : -bounds!.minX);
        expect(glyphAdvance(ch)).toBe(width + 1);
      }
    }
  });

  it('keeps lookalike capitals and digits as different drawings', () => {
    for (const [a, b] of DISTINCT_PAIRS) {
      expect(glyphRows(a), `${a}/${b}`).not.toEqual(glyphRows(b));
    }
  });

  it('draws acute marks rising to the right', () => {
    for (const ch of ACUTE_LETTERS) {
      const rows = glyphRows(ch);
      expect(rows, ch).toBeDefined();
      const plainTop = ch === ch.toUpperCase() ? 2 : 4;
      const markTop = plainTop === 4 ? 2 : 0;
      const topRow = rows![markTop] ?? '';
      const botRow = rows![markTop + 1] ?? '';
      const topX = topRow.indexOf('#');
      const botX = botRow.indexOf('#');
      expect(topX, `${ch} top`).toBeGreaterThanOrEqual(0);
      expect(botX, `${ch} bot`).toBeGreaterThanOrEqual(0);
      expect(topX, `${ch} acute`).toBeGreaterThan(botX);
    }
  });

  it('left-aligns punctuation, I and 1 with no empty leading columns', () => {
    for (const ch of LEFT_FLUSH) {
      const bounds = glyphInkBounds(ch);
      expect(bounds, ch).not.toBeNull();
      expect(bounds!.minX, ch).toBe(0);
      expect(glyphXOffset(ch), ch).toBe(0);
    }
  });

  it('keeps “JAKUB K. 52” compact with proportional advances', () => {
    expect(measureTextWidth('JAKUB K. 52')).toBeLessThan(measureTextWidth('JAKUB KX 52'));
  });
});

describe('select arcade layout', () => {
  it('fits 180×320 with court y20–104, tiles y150 h=26, ≥2 px gaps', () => {
    expect(GAME_WIDTH).toBe(180);
    expect(GAME_HEIGHT).toBe(320);
    expect(SELECT_STAGE_TOP).toBe(20);
    expect(SELECT_STAGE_BOTTOM).toBe(104);
    expect(SELECT_STAGE_H).toBe(84);
    expect(SELECT_ACTOR_FEET_Y).toBe(100);
    expect(SELECT_ACTOR_SCALE).toBe(3);
    expect(selectActorShadowBottom()).toBeLessThanOrEqual(104);
    expect(selectBallShadowBottom()).toBeLessThanOrEqual(104);
    expect(SELECT_PLAQUE_TOP).toBe(108);
    expect(SELECT_META_Y).toBe(134);
    expect(SELECT_GRID_TOP).toBe(150);
    expect(SELECT_TILE_W).toBeGreaterThanOrEqual(32);
    expect(SELECT_TILE_H).toBe(26);
    expect(SELECT_GRID_BOTTOM).toBeLessThanOrEqual(SELECT_FOOTER_TOP - SELECT_MIN_GAP);

    const header = headerRect();
    const stage = stageRect();
    const grid = gridRect();
    const footer = { x: 0, y: SELECT_FOOTER_TOP, w: GAME_WIDTH, h: GAME_HEIGHT - SELECT_FOOTER_TOP };
    expect(gapBetween(header, stage)).toBeGreaterThanOrEqual(SELECT_MIN_GAP);
    expect(SELECT_STAGE_BOTTOM + SELECT_MIN_GAP).toBeLessThanOrEqual(SELECT_PLAQUE_TOP);
    expect(SELECT_META_Y).toBeGreaterThanOrEqual(SELECT_PLAQUE_TOP + SELECT_MIN_GAP);
    expect(SELECT_GRID_TOP).toBeGreaterThanOrEqual(SELECT_META_Y + SELECT_MIN_GAP);
    expect(gapBetween(grid, footer)).toBeGreaterThanOrEqual(SELECT_MIN_GAP);

    // Name plate bottom → stats → tiles keep ≥2 px gaps for a long roster label.
    const longest = ROSTER.map((p) => selectPlayerLabel(p)).sort(
      (a, b) => measureTextWidth(b) - measureTextWidth(a),
    )[0]!;
    const plaque = selectPlaqueSize(longest, SELECT_PLAQUE_SIZE);
    const plaqueBottom = SELECT_PLAQUE_TOP + plaque.h;
    expect(SELECT_META_Y - plaqueBottom).toBeGreaterThanOrEqual(SELECT_MIN_GAP);
    expect(SELECT_GRID_TOP - (SELECT_META_Y + 12)).toBeGreaterThanOrEqual(SELECT_MIN_GAP);

    expect(ROSTER.length).toBeLessThanOrEqual(SELECT_TILE_COLS * 3);
    for (let i = 0; i < ROSTER.length; i += 1) {
      const a = tileRect(i);
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.x + a.w).toBeLessThanOrEqual(GAME_WIDTH);
      expect(a.y).toBeGreaterThanOrEqual(grid.y);
      expect(a.y + a.h).toBeLessThanOrEqual(SELECT_GRID_BOTTOM);
      for (let j = i + 1; j < ROSTER.length; j += 1) {
        const b = tileRect(j);
        expect(gapBetween(a, b), `${i}/${j}`).toBeGreaterThanOrEqual(SELECT_MIN_GAP);
      }
    }

    const losuj = losujButtonRect();
    const graj = grajButtonRect();
    expect(gapBetween(losuj, graj)).toBeGreaterThanOrEqual(SELECT_MIN_GAP);
    expect(losuj.y).toBeGreaterThanOrEqual(SELECT_FOOTER_TOP);
    expect(graj.y + graj.h).toBeLessThanOrEqual(GAME_HEIGHT);
  });

  it('fits a scale-3 player in the court band at heights 22, 24 and 26', () => {
    for (const height of [22, 24, 26] as const) {
      expect(selectActorFitsStage(height), `height ${height}`).toBe(true);
    }
  });

  it('keeps tiles with shadow and lift from overlapping each other or LOSUJ / GRAJ', () => {
    const losuj = losujButtonRect();
    const graj = grajButtonRect();
    for (let i = 0; i < ROSTER.length; i += 1) {
      for (const selected of [false, true]) {
        const a = tileVisualRect(i, selected);
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.x + a.w).toBeLessThanOrEqual(GAME_WIDTH);
        expect(gapBetween(a, losuj), `tile ${i} losuj`).toBeGreaterThanOrEqual(1);
        expect(gapBetween(a, graj), `tile ${i} graj`).toBeGreaterThanOrEqual(1);
        for (let j = i + 1; j < ROSTER.length; j += 1) {
          const bIdle = tileVisualRect(j, false);
          expect(gapBetween(a, bIdle), `${i}/${j} idle`).toBeGreaterThanOrEqual(1);
          if (!selected) {
            const bOn = tileVisualRect(j, true);
            expect(gapBetween(a, bOn), `${i}/${j} lift`).toBeGreaterThanOrEqual(1);
          }
        }
      }
    }
  });

  it('moves the tile cursor with arrow keys and clamps to the roster', () => {
    const n = ROSTER.length;
    expect(moveTileCursor(0, -1, 0, n)).toBe(0);
    expect(moveTileCursor(0, 1, 0, n)).toBe(1);
    expect(moveTileCursor(0, 0, 1, n)).toBe(SELECT_TILE_COLS);
    expect(moveTileCursor(n - 1, 1, 0, n)).toBe(n - 1);
    expect(moveTileCursor(n - 1, 0, 1, n)).toBe(n - 1);
  });

  it('fits double-size name plates and 172 px stats for max digits', () => {
    for (const player of ROSTER) {
      const label = selectPlayerLabel(player);
      expect(stageTextFits(label, SELECT_PLAQUE_SIZE), label).toBe(true);
      const plate = selectPlaqueSize(label, SELECT_PLAQUE_SIZE);
      expect(plate.w).toBeLessThanOrEqual(GAME_WIDTH - 2 * SELECT_MIN_GAP);
    }
    expect(statsLineFits(selectRecordLine({ highScore: 156, bestLevel: 10, gamesPlayed: 112 }))).toBe(
      true,
    );
    expect(statsLineFits('JESZCZE NIE GRAŁ')).toBe(true);
    const maxDigits = selectRecordLine({ highScore: 9999, bestLevel: 99, gamesPlayed: 9999 });
    expect(measureTextWidth(maxDigits)).toBeLessThanOrEqual(SELECT_STATS_MAX_W);
    expect(statsLineFits(maxDigits)).toBe(true);
  });
});
