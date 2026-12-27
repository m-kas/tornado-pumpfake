import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { ROSTER } from '../data/roster';
import { createMatchRun } from './createMatch';
import type { GameModeId } from './modes';
import type { PlayerInput } from './possession';
import { replayRun } from './replay';
import { decodeRunLog, encodeRunLog } from './runLog';
import { createRng } from './rng';
import { createSteppedRun } from './steppedRun';

type ReferenceLog = {
  seed: number;
  modeId: GameModeId;
  playerId: string;
  log: string;
  endAt: number;
  score: number;
  level: number;
  gameOver: boolean;
};

const REFERENCE_LOGS: ReferenceLog[] = [
  {
    seed: 11,
    modeId: 'classic',
    playerId: 'hubert-r8',
    log: '2xF.4qC.78S.ciR.118S.fuR.14uS.6oR.14uF.4qD.yqC.82F.5aF.4qF.5kD.190B.n2S.82R.172F.46D.wiD.w8S.b4R.kkF.6oC.7iS.7iR.17mF.3wF.3wC.7sS.auR.1ekB.kkC.8mF.3wC.8wC.78D',
    endAt: 24250,
    score: 27,
    level: 3,
    gameOver: true,
  },
  {
    seed: 22,
    modeId: 'classic',
    playerId: 'nikodem-l15',
    log: '2uD.veS.g4R.17wF.50F.5kF.82S.auR.12mF.46F.3mD.190B.kaC.7iD.uuF.akC.7iC.7sD.wsD.yqC.9gC.78F.5kC.8cD.190B.kuF.3mD.veS.8mR.msD',
    endAt: 20180,
    score: 32,
    level: 3,
    gameOver: true,
  },
  {
    seed: 33,
    modeId: 'classic',
    playerId: 'jakub-b28',
    log: '4wD.xcC.78F.4gD.vyC.82C.fuD.190B.jqS.82R.16iC.aaD.wsD.veS.82R.l4C.82S.byR.1aoC.7iF.4qC.82S.96R',
    endAt: 16610,
    score: 14,
    level: 2,
    gameOver: true,
  },
  {
    seed: 44,
    modeId: 'classic',
    playerId: 'kacper-p69',
    log: '3pC.96C.7iC.8wD.vyC.78S.9gR.19kS.geR.17mS.byR.1ekB.kkD.xcD.veS.96R.10oS.6yR.154F.9gC.9qS.egR.14uF.3mC.7sS.64R',
    endAt: 20080,
    score: 23,
    level: 2,
    gameOver: true,
  },
  {
    seed: 55,
    modeId: 'classic',
    playerId: 'maksymilian-c99',
    log: 'rC.78D.wsC.78D.uuS.ciR.1ekB.l4S.fkR.1bsD.140D.voF.3mS.b4R',
    endAt: 11960,
    score: 22,
    level: 2,
    gameOver: true,
  },
  {
    seed: 66,
    modeId: 'coach',
    playerId: 'jan-k11',
    log: 'eaB.jqD.voS.b4R.jqS.g4R.loC.aaS.78R',
    endAt: 6970,
    score: 0,
    level: 1,
    gameOver: true,
  },
  {
    seed: 77,
    modeId: 'coach',
    playerId: 'maciej-m18',
    log: 'e7B.lyD.wiF.6eD.122C.82F.3wC.7iS.a0R.loS.dwR.kaS.6eR.1gsB.kaD',
    endAt: 11110,
    score: 10,
    level: 2,
    gameOver: true,
  },
  {
    seed: 88,
    modeId: 'coach',
    playerId: 'filip-k29',
    log: 'ebB.qeC.9gS.egR.kaF.64S.6yR.qeS.egR.nwD',
    endAt: 6960,
    score: 0,
    level: 1,
    gameOver: true,
  },
  {
    seed: 99,
    modeId: 'coach',
    playerId: 'jakub-k77',
    log: 'e8B.k0D.v4F.82D.wiF.3wS.geR.154F.50C.9qC.96S.egR',
    endAt: 8110,
    score: 0,
    level: 1,
    gameOver: true,
  },
  {
    seed: 111,
    modeId: 'coach',
    playerId: 'leon-k7',
    log: 'edB.pkF.9qF.5uS.d2R.13qF.3mC.b4C.7iD.190B.ncF.b4S.dmR.jqF.64D.v4S.64R.jqC.9gF.3wF.5aF.3wS.6eR',
    endAt: 12770,
    score: 14,
    level: 2,
    gameOver: true,
  },
];

const MATCH_CAP_MS = 90_000;
const BANNER_WAIT_MS = 503;

type PlayedMatch = {
  seed: number;
  modeId: GameModeId;
  playerId: string;
  log: string;
  endAt: number;
  score: number;
  level: number;
  gameOver: boolean;
};

function rosterPlayerId(index: number): string {
  return ROSTER[index % ROSTER.length]!.id;
}

function playLoggedMatch(
  seed: number,
  modeId: GameModeId,
  playerId: string,
  stopAt?: number,
): PlayedMatch {
  const stepped = createSteppedRun(createMatchRun({ seed, modeId, playerId }));
  stepped.advance(0);
  const rng = createRng((seed ^ 0x51f2c3d) >>> 0);
  let t = 0;
  let releaseAt: number | null = null;
  let dismissAt: number | null =
    stepped.snapshot().phase === 'banner' ? BANNER_WAIT_MS : null;
  const cap = stopAt ?? MATCH_CAP_MS;
  const offGrid = (base: number) => base + 1 + (seed % 7);

  while (t < cap && !stepped.snapshot().gameOver) {
    t += CONFIG.logicStepMs;
    if (t > cap) t = cap;
    stepped.advance(t);
    const snap = stepped.snapshot();

    if (snap.phase === 'banner') {
      if (dismissAt === null) dismissAt = t + BANNER_WAIT_MS;
      if (t >= dismissAt) {
        stepped.dismissBanner(offGrid(t));
        dismissAt = null;
      }
      continue;
    }

    if (snap.phase === 'charging' && releaseAt !== null && t >= releaseAt) {
      stepped.input('shootRelease', offGrid(t));
      releaseAt = null;
      continue;
    }

    if (snap.phase !== 'idle') continue;
    if (!rng.chance(0.14)) continue;

    const at = offGrid(t);
    const roll = rng.int(0, 3);
    const tap = (event: PlayerInput) => {
      stepped.input(event, at);
    };
    if (roll === 0) tap('fake');
    else if (roll === 1) tap('crossover');
    else if (roll === 2) tap('drive');
    else {
      tap('shootStart');
      releaseAt = at + 180 + rng.int(0, 420);
    }
  }

  const endAt = Math.max(stepped.lastTime(), t);
  if (stepped.lastTime() < endAt) stepped.advance(endAt);
  const snap = stepped.snapshot();
  return {
    seed,
    modeId,
    playerId,
    log: stepped.log(),
    endAt,
    score: snap.score,
    level: snap.level,
    gameOver: snap.gameOver,
  };
}

function replayPlayed(match: PlayedMatch) {
  return replayRun({
    seed: match.seed,
    modeId: match.modeId,
    playerId: match.playerId,
    log: match.log,
    endAt: match.endAt,
  });
}

describe('replayRun', () => {
  it('replays 300 classic bot matches with different roster players', () => {
    let mismatches = 0;
    const players = new Set<string>();
    for (let i = 0; i < 300; i += 1) {
      const seed = (2000 + i * 19) >>> 0;
      const playerId = rosterPlayerId(i + 1);
      players.add(playerId);
      const played = playLoggedMatch(seed, 'classic', playerId);
      const replayed = replayPlayed(played);
      if (
        !replayed ||
        replayed.score !== played.score ||
        replayed.level !== played.level
      ) {
        mismatches += 1;
      }
    }
    expect(players.size).toBeGreaterThan(1);
    expect(mismatches, `classic mismatches ${mismatches}/300`).toBe(0);
  }, 180_000);

  it('replays 300 coach bot matches with different roster players', () => {
    let mismatches = 0;
    const players = new Set<string>();
    for (let i = 0; i < 300; i += 1) {
      const seed = (8000 + i * 23) >>> 0;
      const playerId = rosterPlayerId(i + 3);
      players.add(playerId);
      const played = playLoggedMatch(seed, 'coach', playerId);
      const replayed = replayPlayed(played);
      if (
        !replayed ||
        replayed.score !== played.score ||
        replayed.level !== played.level
      ) {
        mismatches += 1;
      }
    }
    expect(players.size).toBeGreaterThan(1);
    expect(mismatches, `coach mismatches ${mismatches}/300`).toBe(0);
  }, 180_000);

  it('replays a match stopped halfway to the same score at endAt', () => {
    const playerId = ROSTER[5]!.id;
    const full = playLoggedMatch(4242, 'classic', playerId);
    const halfAt = Math.max(500, Math.floor(full.endAt / 2));
    const live = createSteppedRun(
      createMatchRun({ seed: 4242, modeId: 'classic', playerId }),
    );
    live.advance(0);
    const entries = decodeRunLog(full.log) ?? [];
    for (const entry of entries) {
      if (entry.at > halfAt) break;
      if (entry.code === 'B') live.dismissBanner(entry.at);
      else if (entry.code === 'C') live.input('crossover', entry.at);
      else if (entry.code === 'F') live.input('fake', entry.at);
      else if (entry.code === 'D') live.input('drive', entry.at);
      else if (entry.code === 'S') live.input('shootStart', entry.at);
      else live.input('shootRelease', entry.at);
    }
    live.advance(halfAt);
    const halfLog = encodeRunLog(entries.filter((entry) => entry.at <= halfAt));
    const replayed = replayRun({
      seed: 4242,
      modeId: 'classic',
      playerId,
      log: halfLog,
      endAt: halfAt,
    });
    expect(replayed).not.toBeNull();
    expect(replayed!.score).toBe(live.snapshot().score);
    expect(replayed!.level).toBe(live.snapshot().level);
  });

  it('matches 10 reference logs and expected results', () => {
    expect(REFERENCE_LOGS).toHaveLength(10);
    const players = new Set(REFERENCE_LOGS.map((row) => row.playerId));
    expect(players.size).toBeGreaterThan(1);
    expect(REFERENCE_LOGS.some((row) => row.modeId === 'classic')).toBe(true);
    expect(REFERENCE_LOGS.some((row) => row.modeId === 'coach')).toBe(true);
    for (const row of REFERENCE_LOGS) {
      const replayed = replayRun({
        seed: row.seed,
        modeId: row.modeId,
        playerId: row.playerId,
        log: row.log,
        endAt: row.endAt,
      });
      expect(replayed, `${row.modeId} ${row.playerId} seed ${row.seed}`).toEqual({
        score: row.score,
        level: row.level,
        gameOver: row.gameOver,
      });
    }
  });

  it('returns null for an unknown player or a broken log', () => {
    expect(
      replayRun({
        seed: 1,
        modeId: 'classic',
        playerId: 'nobody',
        log: '',
        endAt: 100,
      }),
    ).toBeNull();
    expect(
      replayRun({
        seed: 1,
        modeId: 'classic',
        playerId: ROSTER[2]!.id,
        log: 'bad',
        endAt: 100,
      }),
    ).toBeNull();
  });
});

describe('accepted-play logging', () => {
  it('does not log plays the logic rejects in banner, restart, flight and game_over', () => {
    const playerId = ROSTER[4]!.id;
    const stepped = createSteppedRun(
      createMatchRun({ seed: 77, modeId: 'coach', playerId }),
    );
    stepped.advance(0);
    expect(stepped.snapshot().phase).toBe('banner');
    stepped.input('crossover', 40);
    stepped.input('fake', 50);
    stepped.input('drive', 60);
    stepped.input('shootStart', 70);
    stepped.input('shootRelease', 80);
    expect(stepped.log()).toBe('');
    stepped.dismissBanner(503);
    expect(decodeRunLog(stepped.log())).toEqual([{ at: 503, code: 'B' }]);
    stepped.dismissBanner(520);
    expect(decodeRunLog(stepped.log())).toEqual([{ at: 503, code: 'B' }]);
  });

  it('logs a play in the frame restart ends only when logic accepts it after catch-up', () => {
    const playerId = ROSTER[6]!.id;
    const seed = 91;
    const stepped = createSteppedRun(
      createMatchRun({ seed, modeId: 'classic', playerId }),
    );
    stepped.advance(0);
    expect(stepped.snapshot().phase).toBe('idle');

    stepped.input('shootStart', 200);
    stepped.input('shootRelease', 520);
    let t = 520;
    while (stepped.snapshot().phase !== 'restart' && t < 4000) {
      t += CONFIG.logicStepMs;
      stepped.advance(t);
    }
    expect(stepped.snapshot().phase).toBe('restart');

    const restartSeen = stepped.lastTime();
    let endStep = restartSeen;
    while (stepped.snapshot().phase === 'restart' && endStep < restartSeen + 2000) {
      endStep += CONFIG.logicStepMs;
      stepped.advance(endStep);
    }
    expect(stepped.snapshot().phase).not.toBe('restart');

    const again = createSteppedRun(createMatchRun({ seed, modeId: 'classic', playerId }));
    again.advance(0);
    again.input('shootStart', 200);
    again.input('shootRelease', 520);
    let u = 520;
    while (again.snapshot().phase !== 'restart' && u < 4000) {
      u += CONFIG.logicStepMs;
      again.advance(u);
    }
    const lastRestartFrame = endStep - CONFIG.logicStepMs;
    again.advance(lastRestartFrame);
    expect(again.snapshot().phase).toBe('restart');

    const playAt = endStep + 3;
    // Phase before the call is still restart; acceptance is decided after catch-up.
    expect(again.snapshot().phase).toBe('restart');
    again.input('fake', playAt);
    const after = decodeRunLog(again.log()) ?? [];
    const loggedFake = after.some((entry) => entry.code === 'F' && entry.at === playAt);
    expect(loggedFake).toBe(true);
    expect(again.snapshot().phase).not.toBe('restart');

    const replayed = replayRun({
      seed,
      modeId: 'classic',
      playerId,
      log: again.log(),
      endAt: playAt,
    });
    expect(replayed).not.toBeNull();
    expect(replayed!.score).toBe(again.snapshot().score);
    expect(replayed!.level).toBe(again.snapshot().level);

    const rejected = createSteppedRun(createMatchRun({ seed, modeId: 'classic', playerId }));
    rejected.advance(0);
    rejected.input('shootStart', 200);
    rejected.input('shootRelease', 520);
    let v = 520;
    while (rejected.snapshot().phase !== 'restart' && v < 4000) {
      v += CONFIG.logicStepMs;
      rejected.advance(v);
    }
    rejected.advance(lastRestartFrame);
    expect(rejected.snapshot().phase).toBe('restart');
    const duringRestart = lastRestartFrame + 2;
    const beforeReject = rejected.log();
    rejected.input('crossover', duringRestart);
    expect(rejected.snapshot().phase).toBe('restart');
    expect(rejected.log()).toBe(beforeReject);
  });

  it('turns logging off for the menu demo wrapper', () => {
    const stepped = createSteppedRun(
      createMatchRun({
        seed: 3,
        modeId: 'classic',
        playerId: ROSTER[8]!.id,
      }),
      { log: false },
    );
    stepped.advance(0);
    stepped.input('crossover', 30);
    expect(stepped.log()).toBe('');
  });
});
