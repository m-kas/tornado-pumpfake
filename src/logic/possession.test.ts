import { describe, expect, it } from 'vitest';
import { CONFIG, levelConfig } from '../config';
import type { RosterPlayer } from '../data/roster';
import { isOpen } from './defender';
import { createDualRng } from './dualRng';
import { formatReleaseCaption } from './labelLayout';
import { DEFAULT_MODE, type GameMode } from './modes';
import { createRun, holdMsForZone, type RunEvent } from './possession';
import type { ReleaseQuality } from './shot';

function drain(run: ReturnType<typeof createRun>, t0: number, steps = 400): { t: number; events: RunEvent[] } {
  let t = t0;
  const events: RunEvent[] = [];
  for (let i = 0; i < steps; i += 1) {
    t += 16;
    events.push(...run.advance(t));
  }
  return { t, events };
}

function waitIdle(run: ReturnType<typeof createRun>, t0: number): number {
  let t = t0;
  for (let i = 0; i < 500; i += 1) {
    t += 16;
    run.advance(t);
    if (run.snapshot().phase === 'banner') run.dismissBanner(t);
    if (run.snapshot().phase === 'idle') return t;
    if (run.snapshot().gameOver) return t;
  }
  return t;
}

function shootGreen(run: ReturnType<typeof createRun>, actionRng: { next(): number; int(a: number, b: number): number; chance(p: number): boolean; seed: number }, t0: number): { t: number; events: RunEvent[] } {
  const hold = holdMsForZone('green', run.snapshot().greenWidth, actionRng);
  const events: RunEvent[] = [...run.input('shootStart', t0)];
  let t = t0;
  while (t < t0 + hold) {
    t += 16;
    events.push(...run.advance(t));
  }
  events.push(...run.input('shootRelease', t0 + hold));
  const drained = drain(run, t0 + hold, 120);
  events.push(...drained.events);
  t = waitIdle(run, drained.t);
  return { t, events };
}

describe('possession run', () => {
  it('runs a tutor possession: shoot green → score, no life loss on miss path setup', () => {
    const dual = createDualRng(11);
    const run = createRun({
      mode: DEFAULT_MODE,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 11,
    });
    run.advance(0);

    const hold = holdMsForZone('green', run.snapshot().greenWidth, dual.actionRng);
    run.input('shootStart', 100);
    let t = 100;
    while (t < 100 + hold) {
      t += 16;
      run.advance(t);
    }
    run.input('shootRelease', 100 + hold);

    for (let i = 0; i < 200; i += 1) {
      t += 16;
      run.advance(t);
      if (run.snapshot().phase === 'idle' && run.snapshot().score > 0) break;
    }

    expect(run.snapshot().score).toBeGreaterThan(0);
    expect(run.snapshot().lives).toBe(DEFAULT_MODE.startingLives);
  });

  it('can start at level N with full lives and a level banner', () => {
    const dual = createDualRng(42);
    const run = createRun({
      mode: DEFAULT_MODE,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 42,
      startLevel: 5,
    });
    const events = run.advance(0);
    expect(run.snapshot().level).toBe(5);
    expect(run.snapshot().lives).toBe(DEFAULT_MODE.startingLives);
    expect(run.snapshot().phase).toBe('banner');
    expect(events.some((e) => e.type === 'level_banner' && e.level === 5)).toBe(true);
  });

  it('emits shot_resolved for a made lay-up', () => {
    const dual = createDualRng(11);
    const run = createRun({
      mode: {
        ...DEFAULT_MODE,
        hasTutorLevel: true,
        makesToLevelUp: 99,
        levelTuning: () => ({
          greenWidth: 0.25,
          actionClockMs: 8000,
          hasDefender: false,
          defender: null,
          bannerTip: '',
        }),
      },
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 11,
    });
    const collected: RunEvent[] = [...run.advance(0)];
    collected.push(...run.input('drive', 100));
    const drained = drain(run, 100, 80);
    collected.push(...drained.events);

    const resolved = collected.find((e) => e.type === 'shot_resolved');
    expect(resolved).toMatchObject({
      type: 'shot_resolved',
      kind: 'layup',
      made: true,
      blocked: false,
      contested: false,
    });
    expect(collected.some((e) => e.type === 'possession_end' && e.reason === 'make')).toBe(true);
  });

  it('emits shot_resolved and possession_end after a made shot', () => {
    const dual = createDualRng(11);
    const run = createRun({
      mode: DEFAULT_MODE,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 11,
    });
    const collected: RunEvent[] = [...run.advance(0)];
    const shot = shootGreen(run, dual.actionRng, 100);
    collected.push(...shot.events);

    expect(collected.some((e) => e.type === 'shot_start')).toBe(true);
    expect(collected.some((e) => e.type === 'quality')).toBe(true);
    expect(collected.find((e) => e.type === 'shot_resolved')).toMatchObject({
      type: 'shot_resolved',
      made: true,
      blocked: false,
    });
    expect(collected.some((e) => e.type === 'possession_end' && e.reason === 'make')).toBe(true);
  });

  it('emits shot_clock_low then possession_end(clock) when the clock expires idle', () => {
    const dual = createDualRng(21);
    const run = createRun({
      mode: DEFAULT_MODE,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 21,
    });
    const collected: RunEvent[] = [...run.advance(0)];
    const clockMs = run.snapshot().clockMs;
    const { events } = drain(run, 0, Math.ceil(clockMs / 16) + 40);
    collected.push(...events);

    const lowIdx = collected.findIndex((e) => e.type === 'shot_clock_low');
    const endIdx = collected.findIndex((e) => e.type === 'possession_end' && e.reason === 'clock');
    expect(lowIdx).toBeGreaterThanOrEqual(0);
    expect(endIdx).toBeGreaterThan(lowIdx);
  });

  it('does not start a lean while the player is charging a shot', () => {
    const leanMode: GameMode = {
      ...DEFAULT_MODE,
      hasTutorLevel: false,
      makesToLevelUp: 99,
      levelTuning: () => levelConfig(5),
    };
    const dual = createDualRng(5);
    const run = createRun({
      mode: leanMode,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 5,
    });
    run.advance(0);
    expect(run.snapshot().profile?.leanEnabled).toBe(true);

    // Advance past the first lean window so a lean would otherwise be eligible.
    let t = 0;
    for (let i = 0; i < 200; i += 1) {
      t += 16;
      run.advance(t);
      if (run.snapshot().defender.state === 'WYCHYLONY') {
        // Wait lean out so we can charge against GOTOWY.
        while (run.snapshot().defender.state === 'WYCHYLONY') {
          t += 16;
          run.advance(t);
        }
        break;
      }
    }

    const chargeAt = t + 20;
    run.input('shootStart', chargeAt);
    for (let i = 0; i < 30; i += 1) {
      const now = chargeAt + 16 * (i + 1);
      const ev = run.advance(now);
      expect(run.snapshot().charging).toBe(true);
      expect(run.snapshot().defender.state).not.toBe('WYCHYLONY');
      expect(ev.some((e) => e.type === 'defender_changed' && e.state === 'WYCHYLONY')).toBe(false);
    }
  });

  it('emits method_read when the defender has the scoring method armed', () => {
    const base = levelConfig(3);
    const memMode: GameMode = {
      ...DEFAULT_MODE,
      hasTutorLevel: false,
      makesToLevelUp: 99,
      startingLives: 99,
      levelTuning: () => ({
        ...base,
        // Slow / no-block defender so crossover+shoot can score for memory.
        defender: {
          ...base.defender!,
          reactionMs: 10_000,
          blockChance: 0,
          biteChance: 0,
        },
      }),
    };
    const dual = createDualRng(303);
    const run = createRun({
      mode: memMode,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 303,
    });
    run.advance(0);

    let t = 50;
    let identicalMakes = 0;
    for (let attempt = 0; attempt < 40 && identicalMakes < 2; attempt += 1) {
      run.input('crossover', t);
      t = waitIdle(run, t);
      const before = run.snapshot().score;
      const shot = shootGreen(run, dual.actionRng, t + 20);
      t = shot.t + 50;
      if (run.snapshot().score > before) identicalMakes += 1;
    }
    expect(identicalMakes).toBeGreaterThanOrEqual(2);

    // Next possession: same opening should announce PRZEJRZAŁ CIĘ!
    const readEvents = run.input('crossover', t);
    expect(readEvents.some((e) => e.type === 'method_read' && e.text === 'PRZEJRZAŁ CIĘ!')).toBe(true);
  });

  it('suppresses PRZEJRZAŁ CIĘ! text while the defender is W_POWIETRZU or ZACHWIANY', () => {
    const base = levelConfig(3);
    const memMode: GameMode = {
      ...DEFAULT_MODE,
      hasTutorLevel: false,
      makesToLevelUp: 99,
      startingLives: 99,
      levelTuning: () => ({
        ...base,
        defender: {
          ...base.defender!,
          reactionMs: 10_000,
          blockChance: 0,
          biteChance: 1,
        },
      }),
    };
    const dual = createDualRng(303);
    const run = createRun({
      mode: memMode,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 303,
    });
    run.advance(0);

    let t = 50;
    let identicalMakes = 0;
    for (let attempt = 0; attempt < 40 && identicalMakes < 2; attempt += 1) {
      run.input('crossover', t);
      t = waitIdle(run, t);
      const before = run.snapshot().score;
      const shot = shootGreen(run, dual.actionRng, t + 20);
      t = shot.t + 50;
      if (run.snapshot().score > before) identicalMakes += 1;
    }
    expect(identicalMakes).toBeGreaterThanOrEqual(2);

    // Fake first (different opening → no announce) so the defender is airborne
    // before the learned crossover opening fires.
    const fakeEvents = run.input('fake', t);
    expect(fakeEvents.some((e) => e.type === 'method_read')).toBe(false);
    t += 40;
    run.advance(t);
    expect(run.snapshot().defender.state).toBe('W_POWIETRZU');
    t += CONFIG.fakeAnimMs;
    run.advance(t);
    const whileAir = run.input('crossover', t);
    expect(whileAir.some((e) => e.type === 'method_read')).toBe(false);

    // Land into ZACHWIANY — still no banner on drive.
    for (let i = 0; i < 80; i += 1) {
      t += 16;
      run.advance(t);
      if (run.snapshot().defender.state === 'ZACHWIANY') break;
    }
    expect(run.snapshot().defender.state).toBe('ZACHWIANY');
    t = waitIdle(run, t);
    expect(run.snapshot().defender.state).toBe('ZACHWIANY');
    const whileStunned = run.input('drive', t + 20);
    expect(whileStunned.some((e) => e.type === 'method_read')).toBe(false);
  });

  it('gives each level from 2 a different teammate, never the player', () => {
    const roster: RosterPlayer[] = [
      { id: 'a', nr: 1, nazwa: 'A A.' },
      { id: 'b', nr: 2, nazwa: 'B B.' },
      { id: 'c', nr: 3, nazwa: 'C C.' },
    ];
    const dual = createDualRng(8);
    const run = createRun({
      mode: {
        ...DEFAULT_MODE,
        makesToLevelUp: 1,
        levelTuning: (level) => levelConfig(level <= 1 ? 1 : 2),
      },
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 8,
      playerId: 'a',
      roster,
    });
    const events: RunEvent[] = [...run.advance(0)];
    expect(events.some((e) => e.type === 'possession_start' && e.defenderId === null)).toBe(true);

    let t = 80;
    const byLevel = new Map<number, string>();
    for (let i = 0; i < 6 && run.snapshot().level < 3; i += 1) {
      const shot = shootGreen(run, dual.actionRng, t);
      t = shot.t + 40;
      events.push(...shot.events);
      const snap = run.snapshot();
      if (snap.opponent) {
        expect(snap.opponent.id).not.toBe('a');
        byLevel.set(snap.level, snap.opponent.id);
      }
    }

    expect(run.snapshot().level).toBeGreaterThanOrEqual(3);
    expect(byLevel.get(2)).toBeTruthy();
    expect(byLevel.get(3)).toBeTruthy();
    expect(byLevel.get(2)).not.toBe(byLevel.get(3));
    expect(events.some((e) => e.type === 'level_banner' && e.defenderLabel.startsWith('#'))).toBe(true);
    expect(events.some((e) => e.type === 'shot_resolved' && 'defenderId' in e)).toBe(true);
  });

  it('keeps the level banner until the player dismisses it', () => {
    const dual = createDualRng(4);
    const run = createRun({
      mode: {
        ...DEFAULT_MODE,
        makesToLevelUp: 1,
        levelTuning: (level) => levelConfig(level <= 1 ? 1 : 2),
      },
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 4,
    });
    run.advance(0);
    const shot = shootGreen(run, dual.actionRng, 80);
    // Banner waits for possessionRestartMs so the make result stays readable (Etap 6c §5).
    expect(shot.events.some((e) => e.type === 'level_banner' && e.level === 2)).toBe(true);
    expect(shot.events.some((e) => e.type === 'possession_end' && e.reason === 'make')).toBe(true);
    const endIdx = shot.events.findIndex((e) => e.type === 'possession_end' && e.reason === 'make');
    const bannerIdx = shot.events.findIndex((e) => e.type === 'level_banner' && e.level === 2);
    expect(bannerIdx).toBeGreaterThan(endIdx);

    const parked = createRun({
      mode: {
        ...DEFAULT_MODE,
        makesToLevelUp: 1,
        levelTuning: (level) => levelConfig(level <= 1 ? 1 : 2),
      },
      planRng: createDualRng(4).planRng,
      actionRng: createDualRng(4).actionRng,
      seed: 4,
    });
    parked.advance(0);
    const hold = holdMsForZone('green', parked.snapshot().greenWidth, createDualRng(4).actionRng);
    let t = 80;
    parked.input('shootStart', t);
    while (t < 80 + hold) {
      t += 16;
      parked.advance(t);
    }
    parked.input('shootRelease', 80 + hold);
    for (let i = 0; i < 200 && parked.snapshot().phase !== 'banner'; i += 1) {
      t += 16;
      parked.advance(t);
    }
    expect(parked.snapshot().phase).toBe('banner');
    expect(parked.snapshot().level).toBe(2);
    parked.advance(t + 20_000);
    expect(parked.snapshot().phase).toBe('banner');
    parked.dismissBanner(t + 20_000);
    expect(parked.snapshot().phase).toBe('restart');
    const after = waitIdle(parked, t + 20_000);
    expect(parked.snapshot().phase).toBe('idle');
    expect(parked.snapshot().level).toBe(2);
    expect(after).toBeGreaterThan(t);
  });

  it('keeps possessionRestartMs at 700 so the ball can land before tip-off', () => {
    expect(CONFIG.possessionRestartMs).toBe(700);
  });

  it('keeps shot hang ≤ 300 ms (release + follow-through)', () => {
    expect(CONFIG.followThroughMaxMs).toBe(120);
    expect(CONFIG.releasePoseMs + CONFIG.followThroughMaxMs).toBeLessThanOrEqual(300);
    expect(CONFIG.shotAirMaxMs).toBeLessThanOrEqual(300);
    expect(CONFIG.shotAirMaxMs).toBe(CONFIG.releasePoseMs + CONFIG.followThroughMaxMs);
  });

  it('labels contested sliding lay-ups with clear captions (Etap 7c §7)', () => {
    const base = levelConfig(2);
    const dual = createDualRng(77);
    const reactionMs = 80;
    const slideMs = 400;
    const run = createRun({
      mode: {
        ...DEFAULT_MODE,
        hasTutorLevel: false,
        makesToLevelUp: 99,
        startingLives: 99,
        levelTuning: () => ({
          ...base,
          defender: {
            ...base.defender!,
            reactionMs,
            slideMs,
            biteChance: 0,
            blockChance: 0,
            leanEnabled: false,
            methodMemory: { ...base.defender!.methodMemory, enabled: false },
          },
        }),
      },
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 77,
    });
    run.advance(0);
    let t = 50;
    run.input('crossover', t);
    t += CONFIG.crossoverAnimMs + reactionMs + 20;
    run.advance(t);
    expect(run.snapshot().defender.state).toBe('PRZESUWA_SIE');

    const events: RunEvent[] = [...run.input('drive', t)];
    expect(events.some((e) => e.type === 'drive_start' && e.contested === true)).toBe(
      true,
    );
    const drained = drain(run, t, 80);
    events.push(...drained.events);

    const resolved = events.find((e) => e.type === 'shot_resolved');
    expect(resolved).toMatchObject({
      type: 'shot_resolved',
      kind: 'layup',
      contested: true,
      blocked: false,
    });
    const result = events.find((e) => e.type === 'result');
    expect(result).toBeDefined();
    if (resolved && resolved.type === 'shot_resolved' && resolved.made) {
      expect(result).toMatchObject({
        type: 'result',
        text: 'LAYUP MIMO OBROŃCY\n+2',
      });
    } else {
      expect(result).toMatchObject({
        type: 'result',
        text: 'PUDŁO\nobrońca już dobiegał',
      });
    }
  });

  it('emits ankle_breaker at drive_start when the verdict is already known', () => {
    const base = levelConfig(2);
    const dual = createDualRng(42);
    const airMs = base.defender!.airMs;
    const run = createRun({
      mode: {
        ...DEFAULT_MODE,
        hasTutorLevel: false,
        makesToLevelUp: 99,
        startingLives: 99,
        levelTuning: () => ({
          ...base,
          defender: {
            ...base.defender!,
            reactionMs: 10_000,
            biteChance: 1,
            blockChance: 0,
          },
        }),
      },
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 42,
    });
    run.advance(0);
    let t = 50;
    // Fake bite → air → crossover while airborne → land into ZACHWIANY.
    run.input('fake', t);
    t += 40;
    run.advance(t);
    expect(run.snapshot().defender.state).toBe('W_POWIETRZU');
    const side = run.snapshot().playerSide === 'left' ? 'right' : 'left';
    // Crossover flips the player; buffer after fake anim if needed.
    t = Math.max(t, 50 + CONFIG.fakeAnimMs);
    run.advance(t);
    run.input('crossover', t);
    t += CONFIG.crossoverAnimMs + 20;
    run.advance(t);
    // Wait until airborne defender lands stunned.
    for (let i = 0; i < Math.ceil(airMs / 16) + 20; i += 1) {
      t += 16;
      run.advance(t);
      if (run.snapshot().defender.state === 'ZACHWIANY') break;
    }
    expect(run.snapshot().defender.state).toBe('ZACHWIANY');
    void side;
    const events = run.input('drive', t + 20);
    const ankleIdx = events.findIndex((e) => e.type === 'ankle_breaker');
    const driveIdx = events.findIndex((e) => e.type === 'drive_start');
    expect(ankleIdx).toBeGreaterThanOrEqual(0);
    expect(driveIdx).toBeGreaterThanOrEqual(0);
    expect(ankleIdx).toBeLessThan(driveIdx);
    // No second ankle_breaker when the lay-up resolves.
    const after = drain(run, t + 20, 80);
    const ankles = after.events.filter((e) => e.type === 'ankle_breaker');
    expect(ankles.length).toBe(0);
  });

  function visibleReleasePlates(events: RunEvent[]): string[] {
    const plates: string[] = [];
    for (const ev of events) {
      if (ev.type === 'quality') plates.push(formatReleaseCaption(ev.quality, ev.open, ev.contested));
      else if (ev.type === 'signal' && ev.text === 'OPEN!') plates.push(ev.text);
    }
    return plates;
  }

  function startPlay(
    seed: number,
    startLevel: number,
    mode: GameMode = DEFAULT_MODE,
  ): { run: ReturnType<typeof createRun>; t: number } {
    const dual = createDualRng(seed);
    const run = createRun({
      mode,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed,
      startLevel,
    });
    run.advance(0);
    let t = 0;
    if (run.snapshot().phase === 'banner') {
      t = 500;
      run.dismissBanner(t);
    }
    t = waitIdle(run, t);
    return { run, t };
  }

  function releaseAt(
    run: ReturnType<typeof createRun>,
    t0: number,
    holdMs: number,
  ): { t: number; events: RunEvent[] } {
    const events: RunEvent[] = [...run.input('shootStart', t0)];
    let t = t0;
    while (t < t0 + holdMs) {
      t += 16;
      events.push(...run.advance(t));
    }
    events.push(...run.input('shootRelease', t0 + holdMs));
    return { t: t0 + holdMs, events };
  }

  const QUALITY_HOLD_MS: Record<ReleaseQuality, number> = {
    early: 180,
    ideal: 390,
    late: 540,
  };

  it('shows one two-line quality plate on an OPEN release for every quality', () => {
    for (const quality of ['early', 'ideal', 'late'] as const) {
      const { run, t: idleAt } = startPlay(11, 2);
      let t = idleAt;
      run.input('crossover', t);
      t += CONFIG.crossoverAnimMs + 16;
      run.advance(t);
      const snap = run.snapshot();
      expect(snap.defender.active).toBe(true);
      expect(isOpen(snap.defender, snap.playerSide)).toBe(true);

      const released = releaseAt(run, t, QUALITY_HOLD_MS[quality]);
      const qualityEv = released.events.find((e) => e.type === 'quality');
      expect(qualityEv).toMatchObject({ type: 'quality', quality, open: true });
      expect(released.events.some((e) => e.type === 'signal' && e.text === 'OPEN!')).toBe(false);
      const plates = visibleReleasePlates(released.events);
      expect(plates).toHaveLength(1);
      expect(plates[0]!.split('\n')).toEqual([formatReleaseCaption(quality, false), 'OPEN!']);
    }
  });

  it('shows one one-line quality plate on level 1 and KRYTY when contested', () => {
    const tutor = startPlay(11, 1);
    const tutorShot = releaseAt(tutor.run, tutor.t, QUALITY_HOLD_MS.ideal);
    const tutorQuality = tutorShot.events.find((e) => e.type === 'quality');
    expect(tutorQuality).toMatchObject({ type: 'quality', quality: 'ideal', open: false, contested: false });
    const tutorPlates = visibleReleasePlates(tutorShot.events);
    expect(tutorPlates).toEqual(['IDEALNIE']);

    const noBlock: GameMode = {
      ...DEFAULT_MODE,
      levelTuning: (level) => {
        const tuning = levelConfig(level);
        if (!tuning.defender) return tuning;
        return { ...tuning, defender: { ...tuning.defender, blockChance: 0 } };
      },
    };
    const contested = startPlay(11, 2, noBlock);
    const snap = contested.run.snapshot();
    expect(isOpen(snap.defender, snap.playerSide)).toBe(false);
    const contestedShot = releaseAt(contested.run, contested.t, QUALITY_HOLD_MS.ideal);
    const contestedQuality = contestedShot.events.find((e) => e.type === 'quality');
    expect(contestedQuality).toMatchObject({
      type: 'quality',
      quality: 'ideal',
      open: false,
      contested: true,
    });
    expect(visibleReleasePlates(contestedShot.events)).toEqual(['IDEALNIE\nKRYTY']);
  });

  it('holdMsForZone lands in the requested band', () => {
    const dual = createDualRng(3);
    const greenWidth = 0.2;
    for (let i = 0; i < 20; i += 1) {
      const ms = holdMsForZone('green', greenWidth, dual.actionRng);
      const fill = ms / CONFIG.shotMeterMs;
      expect(fill).toBeGreaterThanOrEqual(CONFIG.shotZones.greenStart - 0.001);
      expect(fill).toBeLessThanOrEqual(CONFIG.shotZones.greenStart + greenWidth + 0.001);
    }
  });

  it('flags only the first Money Ball in a game for the caption (Etap 7d)', () => {
    const dual = createDualRng(7);
    const alwaysMoney: GameMode = { ...DEFAULT_MODE, moneyBallChance: 1 };
    const run = createRun({
      mode: alwaysMoney,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed: 7,
    });
    const seen: boolean[] = [];
    const opening = run.advance(0);
    const startIdx = opening.findIndex((e) => e.type === 'possession_start');
    const moneyIdx = opening.findIndex((e) => e.type === 'money_ball');
    expect(startIdx).toBeGreaterThanOrEqual(0);
    expect(moneyIdx).toBeGreaterThan(startIdx);
    for (const ev of opening) {
      if (ev.type === 'money_ball') seen.push(ev.first);
    }
    expect(seen).toEqual([true]);
    expect(run.snapshot().moneyBall).toBe(true);

    let t = 0;
    for (let i = 0; i < 800 && seen.length < 3 && !run.snapshot().gameOver; i += 1) {
      t += 50;
      for (const ev of run.advance(t)) {
        if (ev.type === 'money_ball') seen.push(ev.first);
      }
      if (run.snapshot().phase === 'banner') run.dismissBanner(t);
    }
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(seen[0]).toBe(true);
    expect(seen.slice(1).every((first) => first === false)).toBe(true);
  });
});
