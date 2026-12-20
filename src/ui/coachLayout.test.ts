import { describe, expect, it } from 'vitest';
import { CONFIG, coachVerdict } from '../config';
import { COACH, COACH_HEIGHT_PX, ROSTER } from '../data/roster';
import { COURT } from '../gfx/court';
import { actorGridHeight, heightOf } from '../gfx/actors';
import { coachFrames } from '../gfx/coach';
import { missingGlyphs } from '../gfx/fontGlyphs';
import { ledFontCovers } from '../gfx/ledFont';
import { allCoachShouts } from '../logic/coachShouts';
import { COACH_HINT_LED, COACH_UNLOCK_BOARD } from '../logic/coachUnlock';
import { COACH_MODE } from '../logic/modes';
import { selectPlayerLabel } from '../logic/vsRival';
import { unlockBoardGrajGap, unlockBoardRect, UNLOCK_BOARD_GAP } from './coachMenuLayout';
import { GRAJ_TOP, titleBounds } from './titleLayout';
import { ledFlashFits } from './ledFlashLayout';
import {
  GAME_OVER_MIN_GAP,
  gameOverFactFits,
  gameOverFactShareGap,
  gameOverVerdictPortrait,
  wrapGameOverFact,
} from './gameOverLayout';
import {
  SELECT_MIN_GAP,
  selectPlaqueStarRect,
  selectTileStarRect,
  starOverlapsTileDigits,
  tileStarDigitGap,
  statsLineFits,
  tileRect,
} from './selectLayout';
import {
  VS_CARD_EDGE,
  vsCardActorRect,
  vsCardLayout,
  vsCardLayoutRects,
  vsCardPlateInBand,
  vsCardRectGap,
  VS_CARD_FEET_Y,
  VS_CARD_PLAYER_X,
  VS_CARD_RIVAL_X,
} from './vsCardLayout';
import { GAME_WIDTH } from '../config';

describe('coach copy and layout', () => {
  it('fits every shout on the LED strip with LED glyphs', () => {
    for (const shout of allCoachShouts(CONFIG.coach.okrzyki)) {
      expect(ledFlashFits(shout), shout).toBe(true);
      expect(ledFontCovers(shout), shout).toBe(true);
    }
    expect(ledFontCovers(COACH_HINT_LED)).toBe(true);
  });

  it('wraps every verdict into at most 2 HUD lines with glyphs', () => {
    for (const level of [1, 2, 3, 4, 5, 6, 7, 12]) {
      const text = coachVerdict(level);
      const lines = wrapGameOverFact(text);
      expect(lines.length, text).toBeGreaterThan(0);
      expect(lines.length, text).toBeLessThanOrEqual(2);
      expect(gameOverFactFits(text), text).toBe(true);
      expect(missingGlyphs(text), text).toEqual([]);
      expect(gameOverFactShareGap(text), text).toBeGreaterThanOrEqual(GAME_OVER_MIN_GAP);
      const portrait = gameOverVerdictPortrait(text);
      expect(portrait.y).toBeGreaterThanOrEqual(0);
    }
    expect(missingGlyphs(COACH_UNLOCK_BOARD)).toEqual([]);
    expect(missingGlyphs(COACH_MODE.vsTitle(1, true))).toEqual([]);
    expect(missingGlyphs('TRENER PRZYSPIESZA')).toEqual([]);
    expect(missingGlyphs('TRENER POKONANY!')).toEqual([]);
  });

  it('uses coach level-up captions for levels 2, 5 and 6', () => {
    expect(COACH_MODE.vsTitle(2, false)).toBe('POZIOM 2');
    expect(COACH_MODE.vsTitle(5, false)).toBe('POZIOM 5');
    expect(COACH_MODE.vsTitle(6, false)).toBe('POZIOM 6');
    expect(COACH_MODE.vsCaption(2, false)).toBe('TRENER PRZYSPIESZA');
    expect(COACH_MODE.vsCaption(5, false)).toBe('TRENER POKONANY!');
    expect(COACH_MODE.vsCaption(6, false)).toBe('TRENER PRZYSPIESZA');
    expect(COACH_MODE.vsCaption(1, true)).toBeNull();
  });

  it('fits the coach VS card and court at height 30 with ≥2 px gaps', () => {
    expect(heightOf(COACH)).toBe(COACH_HEIGHT_PX);
    expect(COACH_HEIGHT_PX).toBeGreaterThan(26);
    const playerName = selectPlayerLabel(ROSTER[0]!);
    const rivalName = selectPlayerLabel(COACH);
    expect(rivalName).toBe('#00 CEZARY P.');

    const opening = vsCardLayout({
      tipLines: [],
      hasCaption: false,
      hasRivalry: false,
      playerName,
      rivalName,
      levelTitle: COACH_MODE.vsTitle(1, true),
    });
    const levelUp = vsCardLayout({
      tipLines: [],
      hasCaption: true,
      hasRivalry: false,
      playerName,
      rivalName,
      caption: COACH_MODE.vsCaption(5, false) ?? '',
      levelTitle: COACH_MODE.vsTitle(5, false),
    });

    for (const layout of [opening, levelUp]) {
      const rects = [
        ...vsCardLayoutRects(layout),
        vsCardActorRect(VS_CARD_PLAYER_X, 24),
        vsCardActorRect(VS_CARD_RIVAL_X, COACH_HEIGHT_PX),
      ];
      for (const rect of vsCardLayoutRects(layout)) {
        expect(vsCardPlateInBand(rect, VS_CARD_EDGE)).toBe(true);
      }
      const coach = vsCardActorRect(VS_CARD_RIVAL_X, COACH_HEIGHT_PX);
      expect(coach.y).toBeGreaterThanOrEqual(VS_CARD_EDGE);
      expect(vsCardRectGap(layout.level, coach)).toBeGreaterThanOrEqual(VS_CARD_EDGE);
      expect(coach.y + coach.h).toBe(VS_CARD_FEET_Y);
      for (let i = 0; i < vsCardLayoutRects(layout).length; i += 1) {
        const plate = vsCardLayoutRects(layout)[i]!;
        expect(vsCardRectGap(plate, coach), JSON.stringify(plate)).toBeGreaterThanOrEqual(
          VS_CARD_EDGE,
        );
      }
      void rects;
    }

    const courtTop = COURT.defenderFeetY - actorGridHeight(COACH_HEIGHT_PX);
    expect(courtTop).toBeGreaterThanOrEqual(COURT.boardsBottom + VS_CARD_EDGE);
  });

  it('keeps the star on every tile without covering the digits', () => {
    for (const [index, player] of ROSTER.entries()) {
      const tile = tileRect(index);
      for (const selected of [false, true]) {
        const drawn = selected ? { ...tile, y: tile.y - 1 } : tile;
        const star = selectTileStarRect(drawn, player.nr, selected);
        expect(star.w, String(player.nr)).toBe(7);
        expect(star.h, String(player.nr)).toBe(7);
        expect(star.x, `${player.nr} selected=${selected}`).toBe(drawn.x + drawn.w - 1 - 7);
        expect(star.y, `${player.nr} selected=${selected}`).toBe(drawn.y + drawn.h - 1 - 7);
        expect(star.x, String(player.nr)).toBeGreaterThanOrEqual(drawn.x + 1);
        expect(star.y, String(player.nr)).toBeGreaterThanOrEqual(drawn.y + 1);
        expect(star.x + star.w, String(player.nr)).toBeLessThanOrEqual(drawn.x + drawn.w - 1);
        expect(star.y + star.h, String(player.nr)).toBeLessThanOrEqual(drawn.y + drawn.h - 1);
        expect(
          starOverlapsTileDigits(drawn, player.nr, selected, star),
          `${player.nr} selected=${selected}`,
        ).toBe(false);
        expect(
          tileStarDigitGap(drawn, player.nr, selected, star),
          `${player.nr} selected=${selected}`,
        ).toBeGreaterThanOrEqual(2);
      }
    }
    for (const player of ROSTER) {
      const plateStar = selectPlaqueStarRect(selectPlayerLabel(player));
      expect(plateStar.x + plateStar.w).toBeLessThanOrEqual(GAME_WIDTH - SELECT_MIN_GAP);
      expect(plateStar.x).toBeGreaterThanOrEqual(SELECT_MIN_GAP);
    }
    expect(statsLineFits('TRENER: 64 PKT · POZ 4')).toBe(true);
    expect(statsLineFits('TRENER: BRAK GIER')).toBe(true);
  });

  it('draws coach frames with outline-only row 0 and jersey 00', () => {
    const frames = coachFrames(COACH_HEIGHT_PX, '00');
    expect(frames).toHaveLength(16);
    expect(frames[0]?.length).toBe(actorGridHeight(COACH_HEIGHT_PX));
    for (const [index, frame] of frames.entries()) {
      const row = frame[0] ?? '';
      for (const ch of row) {
        expect(ch === '.' || ch === 'o', `frame ${index} row0 ${ch}`).toBe(true);
      }
    }
    const ready = frames[0]!.join('');
    expect(ready.includes('n')).toBe(true);
    expect(ready.includes('g')).toBe(true);
    expect(ready.includes('p')).toBe(true);
    expect(ready.includes('u')).toBe(true);
    const pantsToShoes = frames[0]![frames[0]!.length - 3] ?? '';
    expect(pantsToShoes.includes('c')).toBe(false);
    expect(pantsToShoes.includes('k')).toBe(true);
    expect(pantsToShoes.includes('p')).toBe(true);
    // Each leg is mostly black cloth, with one red stripe pixel.
    const black = [...pantsToShoes].filter((ch) => ch === 'k').length;
    const stripe = [...pantsToShoes].filter((ch) => ch === 'p').length;
    expect(black).toBeGreaterThan(stripe);
    expect(black).toBeGreaterThanOrEqual(6);

    const whistleRows = frames[0]!.slice(6, 12);
    const silver: Array<{ x: number; y: number }> = [];
    whistleRows.forEach((row, index) => {
      for (let x = 0; x < row.length; x += 1) {
        if (row[x] === 'g') silver.push({ x, y: index + 6 });
      }
    });
    expect(silver).toHaveLength(2);
    expect(silver.every((pixel) => pixel.x >= 6 && pixel.x <= 9)).toBe(true);
    expect(Math.abs(silver[0]!.x - silver[1]!.x)).toBe(1);
    expect(silver[0]!.y).toBe(silver[1]!.y);

    for (const frameIndex of [0, 1, 13]) {
      const frame = frames[frameIndex]!;
      const waist = frame.find((row, y) => y > 8 && row.includes('u') && !frame[y + 1]?.includes('n'));
      expect(waist, `waist frame ${frameIndex}`).toBeTruthy();
      expect([...(waist ?? '')].filter((ch) => ch === 'u').length).toBeGreaterThanOrEqual(6);
    }
  });

  it('centers the unlock plate on the title, inside the screen and ≥2 px from GRAJ', () => {
    const plate = unlockBoardRect();
    const title = titleBounds();
    const titleCx = title.x + Math.floor(title.w / 2);
    const titleCy = title.y + Math.floor(title.h / 2);
    expect(plate.x + Math.floor(plate.w / 2)).toBe(titleCx);
    expect(plate.y + Math.floor(plate.h / 2)).toBe(titleCy);
    expect(plate.x).toBeGreaterThanOrEqual(0);
    expect(plate.y).toBeGreaterThanOrEqual(0);
    expect(plate.x + plate.w).toBeLessThanOrEqual(180);
    expect(plate.y + plate.h).toBeLessThanOrEqual(320);
    expect(unlockBoardGrajGap()).toBeGreaterThanOrEqual(UNLOCK_BOARD_GAP);
    expect(plate.y + plate.h).toBeLessThanOrEqual(GRAJ_TOP - UNLOCK_BOARD_GAP);
  });
});
