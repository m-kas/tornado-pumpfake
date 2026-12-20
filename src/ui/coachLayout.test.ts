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
import { unlockBoardRect, UNLOCK_BOARD_GAP } from './coachMenuLayout';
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

  it('keeps the star on the tile and beside the name plate', () => {
    const tile = tileRect(0);
    const star = selectTileStarRect(tile);
    expect(star.x).toBeGreaterThanOrEqual(tile.x + SELECT_MIN_GAP);
    expect(star.y).toBeGreaterThanOrEqual(tile.y + SELECT_MIN_GAP);
    expect(star.x + star.w).toBeLessThanOrEqual(tile.x + tile.w - SELECT_MIN_GAP);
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
    const pantsToShoes = frames[0]![frames[0]!.length - 3] ?? '';
    expect(pantsToShoes.includes('c')).toBe(false);
    expect(pantsToShoes.includes('k')).toBe(true);
    expect(pantsToShoes.includes('p')).toBe(true);
    // Each leg is mostly black cloth, with one red stripe pixel.
    const black = [...pantsToShoes].filter((ch) => ch === 'k').length;
    const stripe = [...pantsToShoes].filter((ch) => ch === 'p').length;
    expect(black).toBeGreaterThan(stripe);
    expect(black).toBeGreaterThanOrEqual(6);
  });

  it('keeps the unlock plate between the title and GRAJ with ≥2 px gaps', () => {
    const plate = unlockBoardRect();
    const title = titleBounds();
    expect(plate.y).toBeGreaterThanOrEqual(title.y + title.h + UNLOCK_BOARD_GAP);
    expect(plate.y + plate.h).toBeLessThanOrEqual(GRAJ_TOP - UNLOCK_BOARD_GAP);
    expect(plate.x).toBeGreaterThanOrEqual(UNLOCK_BOARD_GAP);
    expect(plate.x + plate.w).toBeLessThanOrEqual(180 - UNLOCK_BOARD_GAP);
  });
});
