import { describe, expect, it } from 'vitest';
import { GAME_HEIGHT, GAME_WIDTH, levelConfig } from '../config';
import { ROSTER } from '../data/roster';
import { createDualRng } from '../logic/dualRng';
import { DEFAULT_MODE } from '../logic/modes';
import { createRun, holdMsForZone } from '../logic/possession';
import { selectPlayerLabel } from '../logic/vsRival';
import {
  VS_CARD_BOTTOM,
  VS_CARD_CAPTION_Y,
  VS_CARD_EDGE,
  VS_CARD_FIRST_CAPTION,
  VS_CARD_LABEL_Y,
  VS_CARD_NEW_CAPTION,
  VS_CARD_PLAYER_X,
  VS_CARD_RIVAL_X,
  VS_CARD_RIVALRY_Y,
  VS_CARD_TIP_Y,
  VS_CARD_TOP,
  shouldShowVsCard,
  vsCardCaption,
  vsCardFitsCourt,
  vsCardLevelTitle,
  vsCardPlateInBand,
  vsCardPlateRect,
} from './vsCardLayout';

describe('vsCardLayout', () => {
  it('covers the court band inside 180×320 with ≥2 px margins', () => {
    expect(GAME_WIDTH).toBe(180);
    expect(GAME_HEIGHT).toBe(320);
    expect(VS_CARD_TOP).toBe(20);
    expect(VS_CARD_BOTTOM).toBe(200);
    expect(vsCardFitsCourt()).toBe(true);
  });

  it('shows no card on level 1 and captions first vs new defender', () => {
    expect(shouldShowVsCard(1)).toBe(false);
    expect(shouldShowVsCard(2)).toBe(true);
    expect(shouldShowVsCard(3)).toBe(true);
    expect(vsCardCaption(2)).toBe(VS_CARD_FIRST_CAPTION);
    expect(vsCardCaption(3)).toBe(VS_CARD_NEW_CAPTION);
    expect(vsCardCaption(9)).toBe(VS_CARD_NEW_CAPTION);
    expect(vsCardLevelTitle(4)).toBe('POZIOM 4');
  });

  it('keeps name, caption and rivalry plates inside the court band', () => {
    for (const player of ROSTER) {
      const name = selectPlayerLabel(player);
      const playerPlate = vsCardPlateRect(VS_CARD_PLAYER_X, VS_CARD_LABEL_Y, name);
      const rivalPlate = vsCardPlateRect(VS_CARD_RIVAL_X, VS_CARD_LABEL_Y, name);
      expect(vsCardPlateInBand(playerPlate, VS_CARD_EDGE), `player ${name}`).toBe(true);
      expect(vsCardPlateInBand(rivalPlate, VS_CARD_EDGE), `rival ${name}`).toBe(true);
    }
    for (const caption of [VS_CARD_FIRST_CAPTION, VS_CARD_NEW_CAPTION]) {
      const plate = vsCardPlateRect(VS_CARD_RIVAL_X, VS_CARD_CAPTION_Y, caption);
      expect(vsCardPlateInBand(plate, VS_CARD_EDGE), caption).toBe(true);
    }
    const rivalry = 'TWOJE PKT NA NIM: 999 · BLOKI: 99';
    const rivalryPlate = vsCardPlateRect(VS_CARD_RIVAL_X, VS_CARD_RIVALRY_Y, rivalry);
    expect(vsCardPlateInBand(rivalryPlate, VS_CARD_EDGE)).toBe(true);

    // Tip sits on the bottom edge of the court band.
    expect(VS_CARD_TIP_Y).toBeLessThanOrEqual(VS_CARD_BOTTOM - VS_CARD_EDGE);
  });

  it('uses snapshot().opponent after a level-up banner (not a pre-match guess)', () => {
    const seed = 0xabc123;
    const playerId = 'leon-k7';
    const dual = createDualRng(seed);
    const run = createRun({
      mode: {
        ...DEFAULT_MODE,
        makesToLevelUp: 1,
        levelTuning: (level) => levelConfig(level <= 1 ? 1 : 2),
      },
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed,
      playerId,
      roster: ROSTER,
    });
    run.advance(0);
    expect(run.snapshot().level).toBe(1);
    expect(run.snapshot().opponent).toBeNull();
    expect(shouldShowVsCard(run.snapshot().level)).toBe(false);

    // Force a make → level 2 banner (hold green, then drain through restart).
    const hold = holdMsForZone('green', run.snapshot().greenWidth, dual.actionRng);
    const events = [...run.input('shootStart', 80)];
    let t = 80;
    while (t < 80 + hold) {
      t += 16;
      events.push(...run.advance(t));
    }
    events.push(...run.input('shootRelease', 80 + hold));
    for (let i = 0; i < 200; i += 1) {
      t += 16;
      events.push(...run.advance(t));
      if (run.snapshot().phase === 'banner') break;
    }

    const banner = events.find((e) => e.type === 'level_banner');
    expect(banner).toMatchObject({ type: 'level_banner', level: 2 });
    const snap = run.snapshot();
    expect(snap.phase).toBe('banner');
    expect(snap.level).toBe(2);
    expect(snap.opponent).toBeTruthy();
    expect(shouldShowVsCard(snap.level)).toBe(true);
    expect(vsCardCaption(snap.level)).toBe(VS_CARD_FIRST_CAPTION);
    expect(banner && 'defenderLabel' in banner ? banner.defenderLabel : '').toContain(
      `#${snap.opponent!.nr}`,
    );
  });

  it('debug start at level N parks on a banner with that level’s opponent', () => {
    const dual = createDualRng(99);
    const run = createRun({
      mode: DEFAULT_MODE,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 99,
      playerId: 'leon-k7',
      roster: ROSTER,
      startLevel: 4,
    });
    const events = run.advance(0);
    const snap = run.snapshot();
    expect(snap.level).toBe(4);
    expect(snap.phase).toBe('banner');
    expect(snap.opponent).toBeTruthy();
    expect(shouldShowVsCard(snap.level)).toBe(true);
    expect(vsCardCaption(snap.level)).toBe(VS_CARD_NEW_CAPTION);
    expect(events.some((e) => e.type === 'level_banner' && e.level === 4)).toBe(true);
  });
});
