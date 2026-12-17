import { describe, expect, it } from 'vitest';
import { LEVEL_2_DEFENDER, levelConfig, type DefenderProfile } from '../config';
import {
  applyCrossover,
  applyFake,
  createDefender,
  isOpen,
  resolveDriveVsDefender,
  tickDefender,
  tryLean,
} from './defender';
import { createPossessionLog, logAction } from './possessionLog';
import { createRng, type Rng } from './rng';

const profile = LEVEL_2_DEFENDER;
const leanProfile: DefenderProfile = levelConfig(5).defender!;

function stubChance(hit: boolean): Rng {
  return {
    seed: 1,
    next: () => 0,
    int: () => 0,
    chance: () => hit,
  };
}

describe('isOpen', () => {
  it('is always open without an active defender', () => {
    const log = createPossessionLog();
    const snap = createDefender(null, 'left', 0, log);
    expect(isOpen(snap, 'left')).toBe(true);
  });

  it('is contested only when GOTOWY on the player side', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    expect(isOpen(snap, 'left')).toBe(false);
    expect(isOpen(snap, 'right')).toBe(true);

    const cross = applyCrossover(snap, profile, 10, log, 'right');
    snap = cross.snapshot;
    logAction(log, 10, 'crossover');
    expect(snap.state).toBe('PRZESUWA_SIE');
    expect(isOpen(snap, 'right')).toBe(true);
  });
});

describe('decision matrix', () => {
  it('fake from GOTOWY can bite into W_POWIETRZU', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    const bitten = applyFake(snap, profile, 100, log, stubChance(true));
    expect(bitten.bitten).toBe(true);
    expect(bitten.biteChance).toBe(0.8);
    expect(bitten.snapshot.state).toBe('W_POWIETRZU');
    expect(bitten.snapshot.stateEndsAt).toBe(100 + profile.airMs);
  });

  it('fake from GOTOWY can miss with no state change', () => {
    const log = createPossessionLog();
    const snap = createDefender(profile, 'left', 0, log);
    const miss = applyFake(snap, profile, 100, log, stubChance(false));
    expect(miss.bitten).toBe(false);
    expect(miss.snapshot.state).toBe('GOTOWY');
  });

  it('fake has no effect while W_POWIETRZU', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    snap = applyFake(snap, profile, 0, log, stubChance(true)).snapshot;
    logAction(log, 0, 'fake');
    const again = applyFake(snap, profile, 50, log, stubChance(true));
    expect(again.bitten).toBe(false);
    expect(again.snapshot.state).toBe('W_POWIETRZU');
  });

  it('fake has no effect while PRZESUWA_SIE', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    snap = applyCrossover(snap, profile, 0, log, 'right').snapshot;
    logAction(log, 0, 'crossover');
    const fake = applyFake(snap, profile, 50, log, stubChance(true));
    expect(fake.bitten).toBe(false);
    expect(fake.snapshot.state).toBe('PRZESUWA_SIE');
  });

  it('fake has no effect while ZACHWIANY', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    snap = applyFake(snap, profile, 0, log, stubChance(true)).snapshot;
    logAction(log, 0, 'fake');
    snap = applyCrossover(snap, profile, 100, log, 'right').snapshot;
    logAction(log, 100, 'crossover');
    snap = tickDefender(snap, profile, profile.airMs, log).snapshot;
    expect(snap.state).toBe('ZACHWIANY');
    const fake = applyFake(snap, profile, profile.airMs + 10, log, stubChance(true));
    expect(fake.bitten).toBe(false);
    expect(fake.snapshot.state).toBe('ZACHWIANY');
  });

  it('crossover from GOTOWY enters PRZESUWA_SIE then returns GOTOWY on the new side', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    const cross = applyCrossover(snap, profile, 0, log, 'right');
    snap = cross.snapshot;
    expect(cross.reactionMs).toBe(profile.reactionMs);
    expect(snap.state).toBe('PRZESUWA_SIE');
    expect(snap.side).toBe('left');
    expect(snap.targetSide).toBe('right');
    expect(snap.slideStartsAt).toBe(profile.reactionMs);
    expect(snap.stateEndsAt).toBe(profile.reactionMs + profile.slideMs);

    // Still on old side during reaction delay.
    let ticked = tickDefender(snap, profile, profile.reactionMs - 1, log);
    expect(ticked.snapshot.side).toBe('left');
    expect(isOpen(ticked.snapshot, 'right')).toBe(true);

    // Slide starts: side flips, still PRZESUWA_SIE → still OPEN.
    ticked = tickDefender(ticked.snapshot, profile, profile.reactionMs, log);
    expect(ticked.snapshot.side).toBe('right');
    expect(ticked.snapshot.state).toBe('PRZESUWA_SIE');
    expect(isOpen(ticked.snapshot, 'right')).toBe(true);

    // Arrival → GOTOWY, contested.
    ticked = tickDefender(ticked.snapshot, profile, profile.reactionMs + profile.slideMs, log);
    expect(ticked.changed).toBe(true);
    expect(ticked.snapshot.state).toBe('GOTOWY');
    expect(ticked.snapshot.side).toBe('right');
    expect(isOpen(ticked.snapshot, 'right')).toBe(false);
  });

  it('double crossover during reaction delay snaps defender to GOTOWY on the return side', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    const first = applyCrossover(snap, profile, 0, log, 'right');
    snap = first.snapshot;
    logAction(log, 0, 'crossover');
    expect(snap.state).toBe('PRZESUWA_SIE');
    expect(isOpen(snap, 'right')).toBe(true);

    // ~0.3 s later, player crosses back before the defender starts sliding.
    const back = applyCrossover(snap, profile, 300, log, 'left');
    expect(back.snapshot.state).toBe('GOTOWY');
    expect(back.snapshot.side).toBe('left');
    expect(back.reactionMs).toBe(0);
    expect(isOpen(back.snapshot, 'left')).toBe(false);
    expect(resolveDriveVsDefender(back.snapshot, 'left')).toEqual({ kind: 'turnover' });
  });

  it('crossover after the slide has started restarts chase with a shorter delay', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    snap = applyCrossover(snap, profile, 0, log, 'right').snapshot;
    logAction(log, 0, 'crossover');
    // Slide underway — side already flipped toward target.
    snap = tickDefender(snap, profile, profile.reactionMs + 10, log).snapshot;
    expect(snap.state).toBe('PRZESUWA_SIE');
    expect(snap.side).toBe('right');

    const again = applyCrossover(snap, profile, profile.reactionMs + 10, log, 'left');
    expect(again.snapshot.state).toBe('PRZESUWA_SIE');
    expect(again.reactionMs).toBe(Math.round(700 * 0.7));
    expect(again.snapshot.targetSide).toBe('left');
    expect(isOpen(again.snapshot, 'left')).toBe(true);
  });

  it('crossover during W_POWIETRZU arms ZACHWIANY on landing', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    snap = applyFake(snap, profile, 0, log, stubChance(true)).snapshot;
    logAction(log, 0, 'fake');
    const cross = applyCrossover(snap, profile, 100, log, 'right');
    expect(cross.ankleCombo).toBe(true);
    expect(cross.snapshot.pendingStunned).toBe(true);
    expect(cross.snapshot.state).toBe('W_POWIETRZU');

    const landed = tickDefender(cross.snapshot, profile, profile.airMs, log);
    expect(landed.snapshot.state).toBe('ZACHWIANY');
    expect(landed.snapshot.stateEndsAt).toBe(profile.airMs + profile.stunnedMs);
    expect(isOpen(landed.snapshot, 'right')).toBe(true);
  });

  it('drive into GOTOWY facing is a turnover; otherwise layup (ankle on ZACHWIANY)', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    expect(resolveDriveVsDefender(snap, 'left')).toEqual({ kind: 'turnover' });

    snap = applyFake(snap, profile, 0, log, stubChance(true)).snapshot;
    expect(resolveDriveVsDefender(snap, 'left')).toEqual({
      kind: 'layup',
      ankleBreaker: false,
      contested: false,
    });

    snap = { ...snap, state: 'ZACHWIANY', stateEndsAt: 9999, pendingStunned: false };
    expect(resolveDriveVsDefender(snap, 'left')).toEqual({
      kind: 'layup',
      ankleBreaker: true,
      contested: false,
    });
  });

  it('drive during PRZESUWA_SIE is free before slide, contested after slide starts', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    snap = applyCrossover(snap, profile, 0, log, 'right').snapshot;
    expect(snap.state).toBe('PRZESUWA_SIE');
    expect(isOpen(snap, 'right')).toBe(true);
    // Still in reaction delay — free lay-up.
    expect(resolveDriveVsDefender(snap, 'right', snap.slideStartsAt - 1)).toEqual({
      kind: 'layup',
      ankleBreaker: false,
      contested: false,
    });
    // Sliding — contested.
    expect(resolveDriveVsDefender(snap, 'right', snap.slideStartsAt)).toEqual({
      kind: 'layup',
      ankleBreaker: false,
      contested: true,
    });
  });

  it('drive when GOTOWY is on the other wing is a layup', () => {
    const log = createPossessionLog();
    const snap = createDefender(profile, 'left', 0, log);
    expect(isOpen(snap, 'right')).toBe(true);
    expect(resolveDriveVsDefender(snap, 'right')).toEqual({
      kind: 'layup',
      ankleBreaker: false,
      contested: false,
    });
  });

  it('crossover during ZACHWIANY keeps the stun and only moves the player', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    snap = applyFake(snap, profile, 0, log, stubChance(true)).snapshot;
    logAction(log, 0, 'fake');
    snap = applyCrossover(snap, profile, 100, log, 'right').snapshot;
    logAction(log, 100, 'crossover');
    snap = tickDefender(snap, profile, profile.airMs, log).snapshot;
    const endsAt = snap.stateEndsAt;
    expect(snap.state).toBe('ZACHWIANY');

    const again = applyCrossover(snap, profile, profile.airMs + 50, log, 'left');
    expect(again.snapshot.state).toBe('ZACHWIANY');
    expect(again.snapshot.stateEndsAt).toBe(endsAt);
    expect(again.ankleCombo).toBe(false);
    expect(isOpen(again.snapshot, 'left')).toBe(true);
  });
});

describe('repeat rule', () => {
  it('drops bite chance by 25pp per consecutive prior fake', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);

    const first = applyFake(snap, profile, 0, log, stubChance(false));
    expect(first.biteChance).toBe(0.8);
    logAction(log, 0, 'fake');

    const second = applyFake(first.snapshot, profile, 10, log, stubChance(false));
    expect(second.biteChance).toBeCloseTo(0.55);
    logAction(log, 10, 'fake');

    const third = applyFake(second.snapshot, profile, 20, log, stubChance(false));
    expect(third.biteChance).toBeCloseTo(0.3);
  });

  it('shortens crossover reaction by 30% per consecutive prior crossover', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);

    const first = applyCrossover(snap, profile, 0, log, 'right');
    expect(first.reactionMs).toBe(700);
    snap = first.snapshot;
    logAction(log, 0, 'crossover');

    // Finish the slide so we can cross again from GOTOWY.
    snap = tickDefender(snap, profile, snap.stateEndsAt, log).snapshot;
    const second = applyCrossover(snap, profile, snap.stateEndsAt, log, 'left');
    expect(second.reactionMs).toBe(Math.round(700 * 0.7));
    snap = second.snapshot;
    logAction(log, snap.stateEndsAt, 'crossover');

    snap = tickDefender(snap, profile, snap.stateEndsAt, log).snapshot;
    const third = applyCrossover(snap, profile, snap.stateEndsAt, log, 'right');
    expect(third.reactionMs).toBe(Math.round(700 * 0.7 * 0.7));
  });

  it('resets repeat counters after the other action', () => {
    const log = createPossessionLog();
    let snap = createDefender(profile, 'left', 0, log);
    applyFake(snap, profile, 0, log, stubChance(false));
    logAction(log, 0, 'fake');
    const cross = applyCrossover(snap, profile, 10, log, 'right');
    expect(cross.reactionMs).toBe(700);
    logAction(log, 10, 'crossover');
    snap = tickDefender(cross.snapshot, profile, cross.snapshot.stateEndsAt, log).snapshot;
    const fakeAgain = applyFake(snap, profile, snap.stateEndsAt, log, stubChance(false));
    expect(fakeAgain.biteChance).toBe(0.8);
  });
});

describe('determinism across simulated FPS', () => {
  it('same seed + action times yield the same outcome at 30 and 120 FPS', () => {
    const run = (frameMs: number) => {
      const log = createPossessionLog();
      const rng = createRng(42);
      let snap = createDefender(profile, 'left', 0, log);
      let playerSide: 'left' | 'right' = 'left';
      const events: string[] = [];

      const stepTo = (target: number, from: number) => {
        for (let t = from + frameMs; t <= target; t += frameMs) {
          const tick = tickDefender(snap, profile, t, log);
          snap = tick.snapshot;
        }
        // Land exactly on target.
        snap = tickDefender(snap, profile, target, log).snapshot;
      };

      // t=0 fake (bite)
      const fake = applyFake(snap, profile, 0, log, rng);
      snap = fake.snapshot;
      logAction(log, 0, 'fake');
      events.push(`fake:${fake.bitten}`);

      // t=200 crossover while airborne
      stepTo(200, 0);
      playerSide = 'right';
      const cross = applyCrossover(snap, profile, 200, log, playerSide);
      snap = cross.snapshot;
      logAction(log, 200, 'crossover');
      events.push(`combo:${cross.ankleCombo}`);

      // land into ZACHWIANY
      stepTo(profile.airMs, 200);
      events.push(`state:${snap.state}`);

      // shoot while open
      events.push(`open:${isOpen(snap, playerSide)}`);
      return events.join('|');
    };

    expect(run(1000 / 30)).toBe(run(1000 / 120));
    expect(run(1000 / 30)).toContain('fake:true');
    expect(run(1000 / 30)).toContain('combo:true');
    expect(run(1000 / 30)).toContain('state:ZACHWIANY');
    expect(run(1000 / 30)).toContain('open:true');
  });

  it('lean start is identical at 30 and 120 FPS when based on nextLeanAt', () => {
    const run = (frameMs: number) => {
      const log = createPossessionLog();
      let snap = createDefender(leanProfile, 'left', 0, log);
      // Force a known schedule — start/end must use 2500, not the detecting frame.
      snap = { ...snap, nextLeanAt: 2500 };
      const events: string[] = [];

      for (let t = frameMs; t <= 4000; t += frameMs) {
        snap = tickDefender(snap, leanProfile, t, log).snapshot;
        if (snap.state === 'GOTOWY' && t >= snap.nextLeanAt) {
          const lean = tryLean(snap, leanProfile, t, log, stubChance(true));
          snap = lean.snapshot;
          if (lean.started) {
            events.push(`lean:${snap.stateEndsAt}|next:${snap.nextLeanAt}|frame:${t}`);
            break;
          }
        }
      }
      return events.join('|');
    };

    const at30 = run(1000 / 30);
    const at120 = run(1000 / 120);
    // Ends at leanAt+leanMs (2500+600), not detecting-frame+600.
    expect(at30).toMatch(/^lean:3100\|next:5100\|frame:/);
    expect(at120).toMatch(/^lean:3100\|next:5100\|frame:/);
    // Detecting frames differ by FPS, but scheduled times must match.
    const stripFrame = (s: string) => s.replace(/frame:[\d.]+/, 'frame:?');
    expect(stripFrame(at30)).toBe(stripFrame(at120));
  });
});

describe('WYCHYLONY', () => {
  it('opens shoot and drive while leaning', () => {
    const log = createPossessionLog();
    let snap = createDefender(leanProfile, 'left', 0, log, createRng(1));
    snap = { ...snap, nextLeanAt: 0 };
    const lean = tryLean(snap, leanProfile, 0, log, stubChance(true));
    expect(lean.started).toBe(true);
    expect(lean.snapshot.state).toBe('WYCHYLONY');
    expect(isOpen(lean.snapshot, 'left')).toBe(true);
    expect(resolveDriveVsDefender(lean.snapshot, 'left')).toEqual({
      kind: 'layup',
      ankleBreaker: false,
      contested: false,
    });
  });

  it('treats fake like GOTOWY while leaning', () => {
    const log = createPossessionLog();
    let snap = createDefender(leanProfile, 'left', 0, log);
    snap = {
      ...snap,
      state: 'WYCHYLONY',
      stateEndsAt: 600,
      nextLeanAt: 3000,
    };
    const bitten = applyFake(snap, leanProfile, 100, log, stubChance(true));
    expect(bitten.bitten).toBe(true);
    expect(bitten.snapshot.state).toBe('W_POWIETRZU');
  });

  it('traps crossover into immediate GOTOWY on the new side', () => {
    const log = createPossessionLog();
    let snap = createDefender(leanProfile, 'left', 0, log);
    snap = {
      ...snap,
      state: 'WYCHYLONY',
      stateEndsAt: 600,
      nextLeanAt: 3000,
    };
    const cross = applyCrossover(snap, leanProfile, 100, log, 'right');
    expect(cross.leanTrap).toBe(true);
    expect(cross.snapshot.state).toBe('GOTOWY');
    expect(cross.snapshot.side).toBe('right');
    expect(isOpen(cross.snapshot, 'right')).toBe(false);
  });

  it('returns to GOTOWY when lean ends', () => {
    const log = createPossessionLog();
    let snap = createDefender(leanProfile, 'left', 0, log);
    snap = {
      ...snap,
      state: 'WYCHYLONY',
      stateEndsAt: 600,
      nextLeanAt: 3000,
    };
    snap = tickDefender(snap, leanProfile, 600, log).snapshot;
    expect(snap.state).toBe('GOTOWY');
  });
});
