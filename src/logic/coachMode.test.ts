import { describe, expect, it } from 'vitest';
import { CONFIG, coachLevelConfig, coachVerdict, levelConfig } from '../config';
import { COACH, COACH_ID, playerTag, ROSTER } from '../data/roster';
import { createDualRng } from './dualRng';
import { CLASSIC_MODE, COACH_MODE, DEFAULT_MODE } from './modes';
import { createRun, holdMsForZone, type RunEvent } from './possession';
import { gameLedText } from './ledBoardText';
import {
  coachHintVisible,
  createCoachTapState,
  noteCoachLogoTap,
} from './coachUnlock';
import { allCoachShouts, coachShoutDue, createCoachShoutGate } from './coachShouts';
import { selectCoachRecordLine } from './vsRival';

function waitIdle(run: ReturnType<typeof createRun>, t0: number): number {
  let t = t0;
  for (let i = 0; i < 800; i += 1) {
    t += 16;
    run.advance(t);
    if (run.snapshot().phase === 'banner') run.dismissBanner(t);
    if (run.snapshot().phase === 'idle') return t;
    if (run.snapshot().gameOver) return t;
  }
  return t;
}

function shootGreen(
  run: ReturnType<typeof createRun>,
  actionRng: { next(): number },
  t0: number,
): number {
  const hold = holdMsForZone('green', run.snapshot().greenWidth, actionRng as never);
  run.input('shootStart', t0);
  let t = t0;
  while (t < t0 + hold) {
    t += 16;
    run.advance(t);
  }
  run.input('shootRelease', t0 + hold);
  return waitIdle(run, t0 + hold);
}

describe('coach difficulty curve', () => {
  it('uses the plan table for levels 1–4 and scales from level 5 with limits', () => {
    const table = [
      [1, 450, 0.65, 0.65, 6000, 0.16],
      [2, 330, 0.5, 0.75, 5000, 0.13],
      [3, 240, 0.4, 0.85, 4000, 0.1],
      [4, 180, 0.3, 0.9, 4000, 0.08],
    ] as const;
    for (const [level, reactionMs, bite, block, clock, green] of table) {
      const tuning = coachLevelConfig(level);
      expect(tuning.hasDefender).toBe(true);
      expect(tuning.actionClockMs).toBe(clock);
      expect(tuning.greenWidth).toBe(green);
      expect(tuning.defender?.reactionMs).toBe(reactionMs);
      expect(tuning.defender?.biteChance).toBe(bite);
      expect(tuning.defender?.blockChance).toBe(block);
      expect(tuning.defender?.leanEnabled).toBe(true);
      expect(tuning.defender?.fakeRepeatPenalty).toBe(0.35);
      expect(tuning.defender?.crossoverRepeatFactor).toBe(0.6);
      expect(tuning.defender?.methodMemory.enabled).toBe(true);
      expect(tuning.defender?.methodMemory.biteFactor).toBe(0.5);
    }

    const l5 = coachLevelConfig(5);
    expect(l5.defender?.reactionMs).toBe(165);
    expect(l5.defender?.biteChance).toBeCloseTo(0.27);
    expect(l5.defender?.blockChance).toBeCloseTo(0.91);
    expect(l5.actionClockMs).toBe(3500);
    expect(l5.greenWidth).toBeCloseTo(0.075);

    const capped = coachLevelConfig(20);
    expect(capped.defender?.reactionMs).toBe(120);
    expect(capped.defender?.biteChance).toBe(0.15);
    expect(capped.defender?.blockChance).toBe(0.95);
    expect(capped.greenWidth).toBe(0.06);
    expect(capped.actionClockMs).toBe(3500);
  });

  it('leaves classic level tuning unchanged', () => {
    expect(levelConfig(1).hasDefender).toBe(false);
    expect(levelConfig(2).defender?.reactionMs).toBe(700);
    expect(levelConfig(5).defender?.leanEnabled).toBe(true);
    expect(CLASSIC_MODE.makesToLevelUp).toBe(3);
    expect(CLASSIC_MODE.scoreMultiplier).toBe(1);
    expect(COACH_MODE.makesToLevelUp).toBe(2);
    expect(COACH_MODE.scoreMultiplier).toBe(2);
    expect(COACH_MODE.hasTutorLevel).toBe(false);
    expect(COACH_MODE.fixedOpponentId).toBe(COACH_ID);
    expect(playerTag(COACH)).toBe('#00 CEZARY P.');
    expect(gameLedText(COACH)).toBe('TORNADO RZESZÓW · BRONI #00 CEZARY P.');
    expect(ROSTER.some((player) => player.id === COACH_ID)).toBe(false);
  });
});

describe('coach run rules', () => {
  it('opens on the coach from level 1 and doubles points', () => {
    const dual = createDualRng(11);
    const run = createRun({
      mode: COACH_MODE,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 11,
      playerId: 'leon-k7',
      roster: ROSTER,
    });
    run.advance(0);
    expect(run.snapshot().phase).toBe('banner');
    expect(run.snapshot().level).toBe(1);
    expect(run.snapshot().opponent?.id).toBe(COACH_ID);
    expect(run.snapshot().profile?.leanEnabled).toBe(true);
    let t = waitIdle(run, 0);
    const before = run.snapshot().score;
    for (let attempt = 0; attempt < 20 && run.snapshot().score === before; attempt += 1) {
      run.input('crossover', t);
      t = waitIdle(run, t);
      t = shootGreen(run, dual.actionRng, t + 40);
    }
    const gained = run.snapshot().score - before;
    expect(gained).toBeGreaterThan(0);
    expect(gained % 2).toBe(0);
  });

  it('announces ROZGRYZŁ CIĘ! and halves bite chance plus delay after two identical makes', () => {
    const base = coachLevelConfig(1);
    const mode = {
      ...COACH_MODE,
      makesToLevelUp: 99,
      levelTuning: () => ({
        ...base,
        defender: {
          ...base.defender!,
          reactionMs: 10_000,
          blockChance: 0,
          biteChance: 0.8,
        },
      }),
    };
    const dual = createDualRng(404);
    const run = createRun({
      mode,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 404,
      playerId: 'leon-k7',
      roster: ROSTER,
    });
    let t = waitIdle(run, 0);
    let makes = 0;
    for (let attempt = 0; attempt < 30 && makes < 2; attempt += 1) {
      run.input('crossover', t);
      t = waitIdle(run, t);
      const before = run.snapshot().score;
      t = shootGreen(run, dual.actionRng, t + 20);
      if (run.snapshot().score > before) makes += 1;
    }
    expect(makes).toBe(2);

    const readEvents: RunEvent[] = run.input('crossover', t);
    expect(readEvents.some((e) => e.type === 'method_read' && e.text === 'ROZGRYZŁ CIĘ!')).toBe(true);
    expect(run.snapshot().defender.reactionMsNow).toBe(5000);

    t = waitIdle(run, t);
    run.input('fake', t);
    expect(run.snapshot().defender.biteChanceNow).toBeCloseTo(0.4);
  });

  it('keeps the same classic simulation result for the same seed', () => {
    const play = (seed: number) => {
      const dual = createDualRng(seed);
      const run = createRun({
        mode: DEFAULT_MODE,
        planRng: dual.planRng,
        actionRng: dual.actionRng,
        seed,
        playerId: 'leon-k7',
        roster: ROSTER,
      });
      let t = 0;
      run.advance(0);
      for (let i = 0; i < 6; i += 1) {
        t = waitIdle(run, t);
        if (run.snapshot().gameOver) break;
        t = shootGreen(run, dual.actionRng, t + 30);
      }
      const snap = run.snapshot();
      return {
        score: snap.score,
        level: snap.level,
        lives: snap.lives,
        makes: snap.stats.makes,
        opponent: snap.opponent?.id ?? null,
      };
    };
    expect(play(77)).toEqual(play(77));
    expect(play(77).level).toBeGreaterThanOrEqual(1);
  });
});

describe('coach unlock, hint and shouts', () => {
  it('counts five logo taps inside 3 s and resets after a gap', () => {
    let state = createCoachTapState();
    const tap = (at: number) => {
      const result = noteCoachLogoTap(state, at, CONFIG.coach.unlockTaps, CONFIG.coach.unlockWindowMs);
      state = result.state;
      return result;
    };
    expect(tap(0).count).toBe(1);
    expect(tap(400).count).toBe(2);
    expect(tap(800).count).toBe(3);
    expect(tap(1200).count).toBe(4);
    const fifth = tap(1600);
    expect(fifth.count).toBe(5);
    expect(fifth.unlocked).toBe(true);

    state = createCoachTapState();
    tap(0);
    tap(500);
    const afterGap = tap(3600);
    expect(afterGap.count).toBe(1);
    expect(afterGap.unlocked).toBe(false);
  });

  it('shows the hint only from classic level 6 and only before unlock', () => {
    expect(coachHintVisible(false, 5, CONFIG.coach.podpowiedzOdPoziomu)).toBe(false);
    expect(coachHintVisible(false, 6, CONFIG.coach.podpowiedzOdPoziomu)).toBe(true);
    expect(coachHintVisible(true, 6, CONFIG.coach.podpowiedzOdPoziomu)).toBe(false);
    expect(coachHintVisible(true, 9, CONFIG.coach.podpowiedzOdPoziomu)).toBe(false);
  });

  it('spaces shouts at least 3 s apart', () => {
    const gate = createCoachShoutGate();
    expect(coachShoutDue(gate, 0, CONFIG.coach.shoutGapMs)).toBe(true);
    gate.lastAt = 1000;
    expect(coachShoutDue(gate, 3999, CONFIG.coach.shoutGapMs)).toBe(false);
    expect(coachShoutDue(gate, 4000, CONFIG.coach.shoutGapMs)).toBe(true);
  });

  it('lists every shout from CONFIG', () => {
    expect(allCoachShouts(CONFIG.coach.okrzyki).length).toBeGreaterThan(10);
  });

  it('formats the coach select record', () => {
    expect(selectCoachRecordLine({ highScore: 0, bestLevel: 0, gamesPlayed: 0 })).toBe(
      'TRENER: BRAK GIER',
    );
    expect(selectCoachRecordLine({ highScore: 64, bestLevel: 4, gamesPlayed: 2 })).toBe(
      'TRENER: 64 PKT · POZ 4',
    );
  });

  it('picks verdicts by the highest coach level of the game', () => {
    expect(coachVerdict(1)).toBe('JUTRO TRENING O 18:30. BEZ SPÓŹNIEŃ!');
    expect(coachVerdict(4)).toBe('DOBRA ROBOTA! TAK TRZYMAJ.');
    expect(coachVerdict(6)).toBe('BRAWO! TYM RAZEM MNIE POKONAŁEŚ.');
    expect(coachVerdict(7)).toBe('NIE MAM PYTAŃ. WIDZĘ CIĘ W PIERWSZEJ PIĄTCE!');
  });
});
