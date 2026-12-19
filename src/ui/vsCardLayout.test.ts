import { describe, expect, it } from 'vitest';
import { GAME_HEIGHT, GAME_WIDTH, levelConfig } from '../config';
import { ROSTER } from '../data/roster';
import { createDualRng } from '../logic/dualRng';
import { DEFAULT_MODE } from '../logic/modes';
import { createRun, holdMsForZone } from '../logic/possession';
import { selectPlayerLabel } from '../logic/vsRival';
import {
  VS_CARD_BOTTOM,
  VS_CARD_EDGE,
  VS_CARD_FIRST_CAPTION,
  VS_CARD_HINT_Y,
  VS_CARD_NEW_CAPTION,
  VS_CARD_RIVALRY_SAMPLE,
  VS_CARD_TIP_BOTTOM_MAX,
  VS_CARD_TIP_MAX_W,
  VS_CARD_TIP_TOP,
  VS_CARD_TOP,
  shouldShowVsCard,
  vsCardCaption,
  vsCardFitsCourt,
  vsCardLayout,
  vsCardLayoutRects,
  vsCardLevelTitle,
  vsCardPlateInBand,
  vsCardRectGap,
  vsCardTipLines,
} from './vsCardLayout';

function longestRosterNames(): { playerName: string; rivalName: string } {
  const ranked = [...ROSTER]
    .map((p) => selectPlayerLabel(p))
    .sort((a, b) => b.length - a.length || b.localeCompare(a));
  return { playerName: ranked[0]!, rivalName: ranked[1]! };
}

describe('vsCardLayout', () => {
  it('covers the court band inside 180×320 with ≥2 px margins', () => {
    expect(GAME_WIDTH).toBe(180);
    expect(GAME_HEIGHT).toBe(320);
    expect(VS_CARD_TOP).toBe(20);
    expect(VS_CARD_BOTTOM).toBe(200);
    expect(VS_CARD_HINT_Y).toBe(260);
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

  it('uses the shortened level-2 tip without OBROŃCA!', () => {
    expect(levelConfig(2).bannerTip).toBe('Zwód albo crossover, potem rzut');
    expect(levelConfig(2).bannerTip).not.toMatch(/OBROŃCA!/);
  });

  it('wraps every level novelty without a one-word line and keeps the source text', () => {
    expect(vsCardTipLines(levelConfig(2).bannerTip)).toEqual([
      'Zwód albo crossover,',
      'potem rzut',
    ]);
    expect(levelConfig(3).bannerTip).toBe('Obrońca pamięta. Zmieniaj zagrania.');
    expect(vsCardTipLines(levelConfig(3).bannerTip)).toEqual([
      'Obrońca pamięta.',
      'Zmieniaj zagrania.',
    ]);
    expect(levelConfig(5).bannerTip).toBe('Obrońca się wychyla? Wchodź pod kosz.');
    expect(vsCardTipLines(levelConfig(5).bannerTip)).toEqual([
      'Obrońca się wychyla?',
      'Wchodź pod kosz.',
    ]);
    for (let level = 2; level <= 12; level += 1) {
      const tipSource = levelConfig(level).bannerTip.trim();
      const tipLines = vsCardTipLines(tipSource);
      if (!tipSource) {
        expect(tipLines, `level ${level} empty tip`).toEqual([]);
        continue;
      }
      expect(tipLines.join(' '), `level ${level} tip join`).toBe(tipSource);
      for (const line of tipLines) {
        expect(
          line.split(/\s+/).filter(Boolean).length,
          `level ${level} one-word line “${line}”`,
        ).toBeGreaterThan(1);
      }
    }
  });

  it('keeps VS start at least 2 px below the POZIOM plate', () => {
    const { playerName, rivalName } = longestRosterNames();
    const layout = vsCardLayout({
      tipLines: vsCardTipLines(levelConfig(2).bannerTip),
      hasCaption: true,
      hasRivalry: false,
      playerName,
      rivalName,
      caption: VS_CARD_FIRST_CAPTION,
      levelTitle: vsCardLevelTitle(2),
    });
    expect(layout.vsStart.y + layout.vsStart.h / 2).toBe(56);
    expect(vsCardRectGap(layout.level, layout.vsStart)).toBeGreaterThanOrEqual(VS_CARD_EDGE);
  });

  it('keeps L2–12 layouts inside the court band with ≥2 px pairwise gaps', () => {
    const { playerName, rivalName } = longestRosterNames();

    for (let level = 2; level <= 12; level += 1) {
      const tipSource = levelConfig(level).bannerTip;
      const tipLines = vsCardTipLines(tipSource);
      if (tipSource.trim()) {
        expect(tipLines.length, `level ${level} tip lines`).toBeGreaterThan(0);
        expect(tipLines.length, `level ${level} tip ≤2`).toBeLessThanOrEqual(2);
        expect(tipLines.join(' '), `level ${level} tip join`).toBe(tipSource.trim());
      } else {
        expect(tipLines, `level ${level} empty tip`).toEqual([]);
      }

      const caption = vsCardCaption(level);
      const rivalryCases = [false, true];
      for (const hasRivalry of rivalryCases) {
        const layout = vsCardLayout({
          tipLines,
          hasCaption: true,
          hasRivalry,
          playerName,
          rivalName,
          caption,
          rivalry: hasRivalry ? VS_CARD_RIVALRY_SAMPLE : undefined,
          levelTitle: vsCardLevelTitle(level),
        });

        expect(
          vsCardRectGap(layout.level, layout.vsStart),
          `L${level} rivalry=${hasRivalry} VS start vs title`,
        ).toBeGreaterThanOrEqual(VS_CARD_EDGE);

        const rects = vsCardLayoutRects(layout);
        for (const rect of rects) {
          expect(
            vsCardPlateInBand(rect, VS_CARD_EDGE),
            `L${level} rivalry=${hasRivalry} rect ${JSON.stringify(rect)}`,
          ).toBe(true);
        }

        if (layout.tip) {
          expect(layout.tip.y).toBe(VS_CARD_TIP_TOP);
          expect(layout.tip.y + layout.tip.h).toBeLessThanOrEqual(VS_CARD_TIP_BOTTOM_MAX);
          expect(layout.tip.w).toBeLessThanOrEqual(VS_CARD_TIP_MAX_W);
        }

        for (let i = 0; i < rects.length; i += 1) {
          for (let j = i + 1; j < rects.length; j += 1) {
            const gap = vsCardRectGap(rects[i]!, rects[j]!);
            expect(
              gap,
              `L${level} rivalry=${hasRivalry} gap ${i}/${j} = ${gap}`,
            ).toBeGreaterThanOrEqual(2);
          }
        }
      }
    }
  });

  it('keeps fixed Y when caption / rivalry / tip are missing', () => {
    const { playerName, rivalName } = longestRosterNames();
    const full = vsCardLayout({
      tipLines: vsCardTipLines(levelConfig(3).bannerTip),
      hasCaption: true,
      hasRivalry: true,
      playerName,
      rivalName,
      caption: VS_CARD_NEW_CAPTION,
      rivalry: VS_CARD_RIVALRY_SAMPLE,
      levelTitle: 'POZIOM 3',
    });
    const bare = vsCardLayout({
      tipLines: [],
      hasCaption: false,
      hasRivalry: false,
      playerName,
      rivalName,
      levelTitle: 'POZIOM 3',
    });
    expect(bare.level.y).toBe(full.level.y);
    expect(bare.player.y).toBe(full.player.y);
    expect(bare.rival.y).toBe(full.rival.y);
    expect(bare.vs.y).toBe(full.vs.y);
    expect(bare.feetY).toBe(full.feetY);
    expect(bare.caption).toBeUndefined();
    expect(bare.rivalry).toBeUndefined();
    expect(bare.tip).toBeUndefined();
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
