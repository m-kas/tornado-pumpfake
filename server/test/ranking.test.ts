import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROSTER } from '../../src/data/roster';
import { replayRun } from '../../src/logic/replay';
import { addCalendarDays, lastSevenDays, warsawDay } from '../src/day';
import { checkNick, nickVariants, normalizeNick } from '../src/nickCheck';
import {
  NICK_EXCEPTIONS,
  NICK_ROOTS,
  NICK_WHOLE_WORDS,
  ROOT_MIN_LEN,
} from '../src/nickLists';
import { playLoggedMatch, playScoringMatch } from './botMatch';
import { call, errorCode, issueSignedTicket, nextIp, postJson } from './helpers';
import { disposeProxy, env, resetDb } from './setup';

const PLAYER = ROSTER[0]!.id;
const PLAYER_B = ROSTER[1]!.id;

const POLISH_NAMES = [
  'JAN', 'PIOTR', 'PAWEL', 'TOMEK', 'ADAM', 'MAREK', 'KUBA', 'KACPER', 'FILIP', 'OSKAR',
  'LEON', 'HUBERT', 'MACIEJ', 'MACIEK', 'SZYMON', 'SZYMEK', 'DAWID', 'KAMIL', 'BARTEK', 'BARTOSZ',
  'MICHAL', 'RAFAL', 'RAFEK', 'LUKASZ', 'MATEUSZ', 'PATRYK', 'DAMIAN', 'SEBA', 'WOJTEK', 'WOJCIECH',
  'ANNA', 'ANIA', 'KASIA', 'MAGDA', 'OLA', 'ALA', 'ZOSIA', 'JULIA', 'MAJA', 'LENA',
  'POLA', 'IGA', 'NINA', 'HANA', 'HANIA', 'EWA', 'EWKA', 'OLA', 'JOLA', 'ASIA',
  'MONIKA', 'NATALIA', 'PAULINA', 'WERKA', 'WIKA', 'ZUZIA', 'JULKA', 'MARYSIA', 'MARYSIA', 'GOSIA',
  'AGATA', 'IGA', 'ALICJA', 'KINGA', 'DOMINIKA', 'KAROLINA', 'JUSTYNA', 'MARTYNA', 'NATALKA', 'EMILKA',
  'ANTONI', 'ANTEK', 'FRANEK', 'FRANEK', 'STAŚ', 'STAS', 'IGNACY', 'IGNAŚ', 'TYMON', 'TYMEK',
  'OLAF', 'OLIWIER', 'NIKODEM', 'PETRO', 'MAKS', 'MAX', 'LEO', 'LEON', 'JAN', 'JANEK',
  'PIOTREK', 'ADAŚ', 'ADAS', 'KUBUS', 'IREK', 'JAREK', 'LESZEK', 'WIKTOR', 'JACEK', 'ARTUR',
  'ROBERT', 'ROMAN', 'DANIEL', 'KONRAD', 'BOLEK', 'CZAREK', 'KRYSIA', 'BASIA', 'BEATA', 'DOROTA',
  'EDYTA', 'IWONA', 'WANDA', 'IRENA', 'RENATA', 'HALINA', 'TERESA', 'BOZENA', 'JOANNA', 'JUSTYNA',
];

function rosterFirstNames(): string[] {
  const names: string[] = [];
  for (const player of ROSTER) {
    const first = player.nazwa.split(' ')[0]!.normalize('NFC').toUpperCase();
    if (first.length >= 2 && first.length <= 8) names.push(first);
  }
  return names;
}

async function submitPlayed(
  played: ReturnType<typeof playLoggedMatch>,
  nick: string,
  iat: number,
  now: number,
) {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  const ticket = await issueSignedTicket(played.seed, iat);
  return postJson('/v1/runs', {
    ticket,
    mode: played.modeId,
    playerId: played.playerId,
    nick,
    endAt: played.endAt,
    log: played.log,
  });
}

beforeEach(async () => {
  vi.restoreAllMocks();
  await resetDb();
});

afterAll(async () => {
  await disposeProxy();
});

describe('ranking worker', () => {
  it('saves a bot match with the score counted by the server', async () => {
    const played = playScoringMatch(11, 'classic', PLAYER);
    const iat = 1_700_000_000_000;
    const response = await submitPlayed(played, 'KUBA', iat, iat + played.endAt);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { score: number; level: number; rankDay: number };
    const replayed = replayRun({
      seed: played.seed,
      modeId: played.modeId,
      playerId: played.playerId,
      log: played.log,
      endAt: played.endAt,
    });
    expect(body.score).toBe(replayed?.score);
    expect(body.level).toBe(replayed?.level);
    expect(body.rankDay).toBe(1);
    const stored = await env.DB.prepare('SELECT score, level FROM runs').first<{
      score: number;
      level: number;
    }>();
    expect(stored?.score).toBe(replayed?.score);
  });

  it('control 1 rejects a submit after the per-IP write limit', async () => {
    const ip = '198.51.100.10';
    let limited = false;
    for (let i = 0; i < 12; i += 1) {
      const response = await call('/v1/runs', {
        method: 'POST',
        ip,
        body: JSON.stringify({}),
      });
      if (response.status === 429) {
        expect(await errorCode(response)).toBe('rate_limited');
        limited = true;
        break;
      }
    }
    expect(limited).toBe(true);
  });

  it('control 2 rejects a body that is not valid JSON of the expected types', async () => {
    const ip = nextIp();
    const badJson = await call('/v1/runs', { method: 'POST', ip, body: '{nope' });
    expect(badJson.status).toBe(400);
    expect(await errorCode(badJson)).toBe('bad_request');

    const badType = await postJson('/v1/runs', {
      ticket: 'x',
      mode: 'classic',
      playerId: PLAYER,
      nick: 'KUBA',
      endAt: 10,
      log: '',
    });
    expect(badType.status).toBe(400);
    expect(await errorCode(badType)).toBe('bad_request');
  });

  it('adding score to the body gives bad_request', async () => {
    const played = playScoringMatch(21, 'classic', PLAYER);
    const iat = 1_700_000_100_000;
    vi.spyOn(Date, 'now').mockReturnValue(iat + played.endAt);
    const ticket = await issueSignedTicket(played.seed, iat);
    const response = await postJson('/v1/runs', {
      ticket,
      mode: played.modeId,
      playerId: played.playerId,
      nick: 'KUBA',
      endAt: played.endAt,
      log: played.log,
      score: 999,
    });
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe('bad_request');
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM runs').first<{ n: number }>();
    expect(count?.n).toBe(0);
  });

  it('control 3 rejects a nick that fails the server check', async () => {
    const played = playScoringMatch(31, 'classic', PLAYER);
    const iat = 1_700_000_200_000;
    const response = await submitPlayed(played, 'A1', iat, iat + played.endAt);
    expect(response.status).toBe(422);
    expect(await errorCode(response)).toBe('bad_nick');
  });

  it('control 4 rejects a ticket with a bad signature', async () => {
    const played = playScoringMatch(41, 'classic', PLAYER);
    const iat = 1_700_000_300_000;
    vi.spyOn(Date, 'now').mockReturnValue(iat + played.endAt);
    const ticket = await issueSignedTicket(played.seed, iat);
    const response = await postJson('/v1/runs', {
      ticket: { ...ticket, sig: `${ticket.sig}x` },
      mode: played.modeId,
      playerId: played.playerId,
      nick: 'KUBA',
      endAt: played.endAt,
      log: played.log,
    });
    expect(response.status).toBe(403);
    expect(await errorCode(response)).toBe('bad_ticket');
  });

  it('control 5 rejects a ticket whose rules version does not match', async () => {
    const played = playScoringMatch(51, 'classic', PLAYER);
    const iat = 1_700_000_400_000;
    vi.spyOn(Date, 'now').mockReturnValue(iat + played.endAt);
    const ticket = await issueSignedTicket(played.seed, iat, 'oldrules000');
    const response = await postJson('/v1/runs', {
      ticket,
      mode: played.modeId,
      playerId: played.playerId,
      nick: 'KUBA',
      endAt: played.endAt,
      log: played.log,
    });
    expect(response.status).toBe(409);
    expect(await errorCode(response)).toBe('rules_mismatch');
  });

  it('control 6 rejects a ticket older than 6 hours', async () => {
    const played = playScoringMatch(61, 'classic', PLAYER);
    const iat = 1_700_000_500_000;
    const now = iat + 6 * 60 * 60 * 1000 + 1;
    const response = await submitPlayed(played, 'KUBA', iat, now);
    expect(response.status).toBe(403);
    expect(await errorCode(response)).toBe('ticket_expired');
  });

  it('control 7 returns the saved result when the ticket was already used', async () => {
    const played = playScoringMatch(71, 'classic', PLAYER);
    const iat = 1_700_000_600_000;
    const first = await submitPlayed(played, 'KUBA', iat, iat + played.endAt);
    expect(first.status).toBe(200);
    const firstBody = await first.json();
    vi.spyOn(Date, 'now').mockReturnValue(iat + played.endAt);
    const ticketRow = await env.DB.prepare('SELECT ticket_id FROM runs').first<{ ticket_id: string }>();
    const savedTicket = await issueSignedTicket(played.seed, iat);
    // Re-submit using the stored ticket id by reading the original request path:
    const stored = await env.DB.prepare('SELECT ticket_id, log FROM runs').first<{
      ticket_id: string;
      log: string;
    }>();
    expect(stored?.ticket_id).toBe(ticketRow?.ticket_id);
    const againTicket = {
      ...(await issueSignedTicket(played.seed, iat)),
      id: stored!.ticket_id,
    };
    againTicket.sig = (await issueSignedTicket(played.seed, iat)).sig;
    // Sign the reused id properly.
    const { signTicket } = await import('../src/ticket');
    againTicket.sig = await signTicket(
      env.TICKET_SECRET,
      stored!.ticket_id,
      played.seed,
      iat,
      'dev',
    );
    const second = await postJson('/v1/runs', {
      ticket: againTicket,
      mode: played.modeId,
      playerId: played.playerId,
      nick: 'KUBA',
      endAt: played.endAt,
      log: played.log,
    });
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual(firstBody);
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM runs').first<{ n: number }>();
    expect(count?.n).toBe(1);
    void savedTicket;
  });

  it('control 8 rejects a match longer than the duration or entry cap', async () => {
    const iat = 1_700_000_700_000;
    vi.spyOn(Date, 'now').mockReturnValue(iat + 10_000);
    const ticket = await issueSignedTicket(11, iat);
    const tooLongTime = await postJson('/v1/runs', {
      ticket,
      mode: 'classic',
      playerId: PLAYER,
      nick: 'KUBA',
      endAt: 1_200_001,
      log: '',
    });
    expect(tooLongTime.status).toBe(422);
    expect(await errorCode(tooLongTime)).toBe('too_long');

    const ticket2 = await issueSignedTicket(12, iat);
    const tooMany = Array.from({ length: 3001 }, () => '0C').join('.');
    const tooLongLog = await postJson('/v1/runs', {
      ticket: ticket2,
      mode: 'classic',
      playerId: PLAYER,
      nick: 'KUBA',
      endAt: 1000,
      log: tooMany,
    });
    expect(tooLongLog.status).toBe(422);
    expect(await errorCode(tooLongLog)).toBe('too_long');
  });

  it('control 9 rejects a submit that arrives faster than the match duration', async () => {
    const played = playScoringMatch(91, 'classic', PLAYER);
    const iat = 1_700_000_800_000;
    const response = await submitPlayed(played, 'KUBA', iat, iat + 10);
    expect(response.status).toBe(422);
    expect(await errorCode(response)).toBe('too_fast');
  });

  it('control 10 rejects an unknown player, mode, or broken play log', async () => {
    const iat = 1_700_000_900_000;
    vi.spyOn(Date, 'now').mockReturnValue(iat + 5_000);
    const ticket = await issueSignedTicket(101, iat);
    const unknownPlayer = await postJson('/v1/runs', {
      ticket,
      mode: 'classic',
      playerId: 'nobody',
      nick: 'KUBA',
      endAt: 1000,
      log: '',
    });
    expect(unknownPlayer.status).toBe(422);
    expect(await errorCode(unknownPlayer)).toBe('bad_log');

    const ticketMode = await issueSignedTicket(102, iat);
    const unknownMode = await postJson('/v1/runs', {
      ticket: ticketMode,
      mode: 'other',
      playerId: PLAYER,
      nick: 'KUBA',
      endAt: 1000,
      log: '',
    });
    expect(unknownMode.status).toBe(422);
    expect(await errorCode(unknownMode)).toBe('bad_log');

    const ticketLog = await issueSignedTicket(103, iat);
    const broken = await postJson('/v1/runs', {
      ticket: ticketLog,
      mode: 'classic',
      playerId: PLAYER,
      nick: 'KUBA',
      endAt: 1000,
      log: 'not-a-log',
    });
    expect(broken.status).toBe(422);
    expect(await errorCode(broken)).toBe('bad_log');
  });

  it('control 11 rejects a replay that scores zero', async () => {
    const iat = 1_700_001_000_000;
    vi.spyOn(Date, 'now').mockReturnValue(iat + 5_000);
    const ticket = await issueSignedTicket(111, iat);
    const response = await postJson('/v1/runs', {
      ticket,
      mode: 'classic',
      playerId: PLAYER,
      nick: 'KUBA',
      endAt: 1000,
      log: '',
    });
    expect(response.status).toBe(422);
    expect(await errorCode(response)).toBe('no_score');
  });

  it('a changed seed, signature, or one play cannot save a higher score than replay', async () => {
    const played = playScoringMatch(121, 'classic', PLAYER);
    const replayed = replayRun({
      seed: played.seed,
      modeId: played.modeId,
      playerId: played.playerId,
      log: played.log,
      endAt: played.endAt,
    })!;
    const iat = 1_700_001_100_000;
    vi.spyOn(Date, 'now').mockReturnValue(iat + played.endAt);

    const ticket = await issueSignedTicket(played.seed, iat);
    const changedSeed = await postJson('/v1/runs', {
      ticket: { ...ticket, seed: played.seed + 1 },
      mode: played.modeId,
      playerId: played.playerId,
      nick: 'KUBA',
      endAt: played.endAt,
      log: played.log,
    });
    expect(changedSeed.status).toBe(403);
    expect(await errorCode(changedSeed)).toBe('bad_ticket');

    const changedSig = await postJson('/v1/runs', {
      ticket: { ...ticket, sig: ticket.sig.slice(0, -2) + 'aa' },
      mode: played.modeId,
      playerId: played.playerId,
      nick: 'KUBA',
      endAt: played.endAt,
      log: played.log,
    });
    expect(changedSig.status).toBe(403);

    const entries = played.log.split('.');
    const last = entries[entries.length - 1]!;
    const flipped = `${last.slice(0, -1)}${last.endsWith('C') ? 'F' : 'C'}`;
    const changedLog = [...entries.slice(0, -1), flipped].join('.');
    const changedPlay = await postJson('/v1/runs', {
      ticket,
      mode: played.modeId,
      playerId: played.playerId,
      nick: 'KUBA',
      endAt: played.endAt,
      log: changedLog,
    });
    if (changedPlay.status === 200) {
      const body = (await changedPlay.json()) as { score: number };
      const altered = replayRun({
        seed: played.seed,
        modeId: played.modeId,
        playerId: played.playerId,
        log: changedLog,
        endAt: played.endAt,
      });
      expect(body.score).toBe(altered?.score);
      expect(body.score).toBeLessThanOrEqual(replayed.score);
    } else {
      expect([400, 422]).toContain(changedPlay.status);
    }
    const stored = await env.DB.prepare('SELECT score FROM runs').all<{ score: number }>();
    for (const row of stored.results ?? []) {
      expect(row.score).toBeLessThanOrEqual(replayed.score);
    }
  });

  it('two parallel submits of the same ticket create one row', async () => {
    const played = playScoringMatch(131, 'classic', PLAYER);
    const iat = 1_700_001_200_000;
    vi.spyOn(Date, 'now').mockReturnValue(iat + played.endAt);
    const ticket = await issueSignedTicket(played.seed, iat);
    const body = {
      ticket,
      mode: played.modeId,
      playerId: played.playerId,
      nick: 'KUBA',
      endAt: played.endAt,
      log: played.log,
    };
    const [a, b] = await Promise.all([postJson('/v1/runs', body), postJson('/v1/runs', body)]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM runs').first<{ n: number }>();
    expect(count?.n).toBe(1);
  });

  it('a worse score does not overwrite a better one, and a tie uses level then date', async () => {
    const first = playScoringMatch(141, 'classic', PLAYER);
    const iat = 1_700_001_300_000;
    const firstRes = await submitPlayed(first, 'KUBA', iat, iat + first.endAt + 10);
    expect(firstRes.status).toBe(200);
    const firstScore = ((await firstRes.json()) as { score: number }).score;

    let weaker = playScoringMatch(142, 'classic', PLAYER);
    for (let seed = 200; seed < 260 && weaker.score >= firstScore; seed += 1) {
      weaker = playLoggedMatch(seed, 'classic', PLAYER);
    }
    if (weaker.score > 0 && weaker.score < firstScore) {
      const weakerRes = await submitPlayed(weaker, 'KUBA', iat + 50_000, iat + 50_000 + weaker.endAt);
      expect(weakerRes.status).toBe(200);
    }
    const best = await env.DB.prepare(
      `SELECT score, player_id FROM best WHERE nick = 'KUBA' AND period = 'all'`,
    ).first<{ score: number; player_id: string }>();
    expect(best?.score).toBe(firstScore);

    await env.DB.prepare(
      `UPDATE best SET score = 10, level = 2, created_at = 100, player_id = ?, player_nr = 7
       WHERE nick = 'KUBA' AND period = 'all'`,
    )
      .bind(PLAYER)
      .run();
    await env.DB.prepare(
      `INSERT INTO best (mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id)
       VALUES ('classic', 'all', 'TIE', ?, 8, 10, 3, 200, 't-high')
       ON CONFLICT DO NOTHING`,
    )
      .bind(PLAYER_B)
      .run();
    // Direct ranking order check: higher level wins a score tie, earlier date wins a full tie.
    await env.DB.prepare('DELETE FROM best').run();
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO best (mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id)
         VALUES ('classic', 'all', 'AAA', ?, 7, 10, 2, 50, 'a')`,
      ).bind(PLAYER),
      env.DB.prepare(
        `INSERT INTO best (mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id)
         VALUES ('classic', 'all', 'BBB', ?, 8, 10, 3, 80, 'b')`,
      ).bind(PLAYER_B),
      env.DB.prepare(
        `INSERT INTO best (mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id)
         VALUES ('classic', 'all', 'CCC', ?, 7, 10, 3, 40, 'c')`,
      ).bind(PLAYER),
    ]);
    vi.spyOn(Date, 'now').mockReturnValue(iat);
    const ranking = await call('/v1/ranking?mode=classic&period=all', { ip: nextIp() });
    const rows = ((await ranking.json()) as { rows: { nick: string }[] }).rows;
    expect(rows.map((row) => row.nick)).toEqual(['CCC', 'BBB', 'AAA']);
  });

  it('ranking periods split at Warsaw midnight, keep 7 days, and survive year and DST edges', async () => {
    const beforeMidnight = Date.parse('2026-12-31T22:59:00.000Z'); // 23:59 CET
    const afterMidnight = Date.parse('2026-12-31T23:00:00.000Z'); // 00:00 CET on 1 Jan
    expect(warsawDay(beforeMidnight)).toBe('2026-12-31');
    expect(warsawDay(afterMidnight)).toBe('2027-01-01');

    const dstSpring = Date.parse('2026-03-29T00:30:00.000Z'); // 01:30 CET, before the jump
    const dstSpringAfter = Date.parse('2026-03-29T01:30:00.000Z'); // 03:30 CEST
    expect(warsawDay(dstSpring)).toBe('2026-03-29');
    expect(warsawDay(dstSpringAfter)).toBe('2026-03-29');

    const dstFall = Date.parse('2026-10-25T00:30:00.000Z'); // 02:30 CEST
    const dstFallAfter = Date.parse('2026-10-25T01:30:00.000Z'); // 02:30 CET after fallback
    expect(warsawDay(dstFall)).toBe('2026-10-25');
    expect(warsawDay(dstFallAfter)).toBe('2026-10-25');

    const today = '2027-01-01';
    const sixDaysAgo = addCalendarDays(today, -6);
    const sevenDaysAgo = addCalendarDays(today, -7);
    expect(lastSevenDays(today)).toContain(sixDaysAgo);
    expect(lastSevenDays(today)).not.toContain(sevenDaysAgo);

    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO best (mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id)
         VALUES ('classic', ?, 'OLD', ?, 7, 9, 2, 1, 'old')`,
      ).bind(sevenDaysAgo, PLAYER),
      env.DB.prepare(
        `INSERT INTO best (mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id)
         VALUES ('classic', ?, 'KEEP', ?, 7, 8, 2, 2, 'keep')`,
      ).bind(sixDaysAgo, PLAYER),
      env.DB.prepare(
        `INSERT INTO best (mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id)
         VALUES ('classic', '2026-12-31', 'LATE', ?, 7, 7, 2, 3, 'late')`,
      ).bind(PLAYER),
      env.DB.prepare(
        `INSERT INTO best (mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id)
         VALUES ('classic', '2027-01-01', 'EARLY', ?, 7, 6, 2, 4, 'early')`,
      ).bind(PLAYER),
    ]);

    vi.spyOn(Date, 'now').mockReturnValue(afterMidnight);
    const day = await call('/v1/ranking?mode=classic&period=day', { ip: nextIp() });
    const dayBody = (await day.json()) as { from: string; rows: { nick: string }[] };
    expect(dayBody.from).toBe('2027-01-01');
    expect(dayBody.rows.map((row) => row.nick)).toEqual(['EARLY']);

    const week = await call('/v1/ranking?mode=classic&period=7d', { ip: nextIp() });
    const weekBody = (await week.json()) as { rows: { nick: string }[] };
    const weekNicks = weekBody.rows.map((row) => row.nick);
    expect(weekNicks).toContain('KEEP');
    expect(weekNicks).toContain('LATE');
    expect(weekNicks).toContain('EARLY');
    expect(weekNicks).not.toContain('OLD');
  });

  it('the same nick with two players keeps one row with the best match number', async () => {
    const first = playScoringMatch(151, 'classic', PLAYER);
    const iat = 1_700_001_400_000;
    const firstRes = await submitPlayed(first, 'KUBA', iat, iat + first.endAt);
    expect(firstRes.status).toBe(200);
    const firstScore = ((await firstRes.json()) as { score: number }).score;

    let second = playScoringMatch(181, 'classic', PLAYER_B);
    for (let seed = 300; seed < 380 && second.score <= firstScore; seed += 1) {
      const candidate = playLoggedMatch(seed, 'classic', PLAYER_B);
      if (candidate.score > second.score) second = candidate;
    }
    expect(second.score).toBeGreaterThan(firstScore);
    const secondRes = await submitPlayed(second, 'KUBA', iat + 80_000, iat + 80_000 + second.endAt);
    expect(secondRes.status).toBe(200);

    const rows = await env.DB.prepare(
      `SELECT nick, player_nr, score FROM best WHERE mode = 'classic' AND period = 'all'`,
    ).all<{ nick: string; player_nr: number; score: number }>();
    expect(rows.results).toHaveLength(1);
    expect(rows.results?.[0]?.nick).toBe('KUBA');
    expect(rows.results?.[0]?.score).toBe(second.score);
    expect(rows.results?.[0]?.player_nr).toBe(Number(ROSTER[1]!.nr));
  });

  it('a prepare failure returns server_error with the CORS header', async () => {
    const broken = {
      ...env,
      DB: {
        prepare() {
          throw new Error('prepare failed');
        },
        batch: env.DB.batch.bind(env.DB),
      },
    } as unknown as typeof env;
    const response = await call('/v1/nick', {
      method: 'POST',
      ip: nextIp(),
      origin: 'https://m-kas.github.io',
      env: broken,
      body: JSON.stringify({ nick: 'KUBA' }),
    });
    expect(response.status).toBe(503);
    expect(await errorCode(response)).toBe('server_error');
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('https://m-kas.github.io');
  });

  it('a batch failure returns server_error with the CORS header', async () => {
    const played = playScoringMatch(191, 'classic', PLAYER);
    const iat = 1_700_001_500_000;
    vi.spyOn(Date, 'now').mockReturnValue(iat + played.endAt);
    const ticket = await issueSignedTicket(played.seed, iat);
    const broken = {
      ...env,
      DB: {
        prepare: env.DB.prepare.bind(env.DB),
        batch: async () => {
          throw new Error('batch failed');
        },
      },
    } as unknown as typeof env;
    const response = await call('/v1/runs', {
      method: 'POST',
      ip: nextIp(),
      origin: 'https://m-kas.github.io',
      env: broken,
      body: JSON.stringify({
        ticket,
        mode: played.modeId,
        playerId: played.playerId,
        nick: 'KUBA',
        endAt: played.endAt,
        log: played.log,
      }),
    });
    expect(response.status).toBe(503);
    expect(await errorCode(response)).toBe('server_error');
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('https://m-kas.github.io');
  });

  it('a foreign origin gets no CORS header', async () => {
    const allowed = await call('/v1/health', { origin: 'https://m-kas.github.io' });
    expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe('https://m-kas.github.io');
    const foreign = await call('/v1/health', { origin: 'https://evil.example' });
    expect(foreign.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
});

describe('nick checks', () => {
  it('imports at least 60 roots and 30 whole words', () => {
    expect(NICK_ROOTS.length).toBeGreaterThanOrEqual(60);
    expect(NICK_WHOLE_WORDS.length).toBeGreaterThanOrEqual(30);
    for (const root of NICK_ROOTS) {
      expect(root.normalize('NFC').toUpperCase().length).toBeGreaterThanOrEqual(ROOT_MIN_LEN);
    }
  });

  it('rejects every listed root after folding, repeats, and letter swaps', async () => {
    for (const root of NICK_ROOTS) {
      const base = normalizeNick(root) ?? root.normalize('NFC').toUpperCase();
      if (base.length < 2 || base.length > 8) {
        const clipped = base.slice(0, 8);
        if (clipped.length >= 2) {
          expect((await checkNick(env.DB, clipped)).ok).toBe(false);
        }
        continue;
      }
      expect((await checkNick(env.DB, base)).ok).toBe(false);

      const polish = base.replaceAll('A', 'Ą').replaceAll('O', 'Ó').replaceAll('S', 'Ś');
      if (normalizeNick(polish)) {
        expect((await checkNick(env.DB, polish)).ok).toBe(false);
      }

      if (base.length < 8) {
        const repeated = `${base[0]}${base}`;
        if (normalizeNick(repeated)) {
          expect((await checkNick(env.DB, repeated)).ok).toBe(false);
        }
      }

      if (base.includes('W')) {
        const swapped = base.replaceAll('W', 'V');
        if (normalizeNick(swapped)) {
          expect((await checkNick(env.DB, swapped)).ok).toBe(false);
        }
      }
    }
  });

  it('rejects listed whole words and lets a blocked_nicks insert take effect immediately', async () => {
    for (const word of NICK_WHOLE_WORDS) {
      const nick = word.normalize('NFC').toUpperCase();
      if (!normalizeNick(nick)) continue;
      expect((await checkNick(env.DB, nick)).ok).toBe(false);
    }
    expect((await checkNick(env.DB, 'TESTBOT')).ok).toBe(true);
    await env.DB.prepare(`INSERT INTO blocked_nicks (word) VALUES ('TESTBOT')`).run();
    expect((await checkNick(env.DB, 'TESTBOT')).ok).toBe(false);
    expect((await checkNick(env.DB, 'TESTBOTX')).ok).toBe(false);
  });

  it('accepts roster first names and at least 100 common Polish given names', async () => {
    for (const name of rosterFirstNames()) {
      expect((await checkNick(env.DB, name)).ok, name).toBe(true);
    }
    const unique = [...new Set(POLISH_NAMES.map((name) => name.normalize('NFC').toUpperCase()))];
    expect(unique.length).toBeGreaterThanOrEqual(100);
    for (const name of unique) {
      expect((await checkNick(env.DB, name)).ok, name).toBe(true);
    }
    for (const exception of NICK_EXCEPTIONS) {
      const nick = exception.normalize('NFC').toUpperCase();
      if (normalizeNick(nick)) {
        expect((await checkNick(env.DB, nick)).ok, nick).toBe(true);
      }
    }
    expect(nickVariants('KUBA').length).toBeGreaterThan(0);
  });

  it('rejects folded inflections that are not stored as exact list entries', async () => {
    const samples = ['CHÓJ', 'KURVA', 'JEBŁO', 'CIPKI', 'DUPEK', 'GÓWNO', 'SRAĆ'];
    for (const nick of samples) {
      expect((await checkNick(env.DB, nick)).ok, nick).toBe(false);
    }
  });

  it('accepts innocent short nicks and ordinary words', async () => {
    const samples = ['AS', 'KS', 'CIOTKA', 'DUPLO', 'SUKCES', 'TORPEDO', 'SPICY', 'KOSZYK', 'TORNADO'];
    for (const nick of samples) {
      expect((await checkNick(env.DB, nick)).ok, nick).toBe(true);
    }
  });

  it('keeps only exceptions that contain a stem, and those nicks still pass', async () => {
    expect(NICK_EXCEPTIONS.length).toBeGreaterThan(0);
    for (const exception of NICK_EXCEPTIONS) {
      const nick = exception.normalize('NFC').toUpperCase();
      const forms = nickVariants(nick);
      const hit = NICK_ROOTS.some((root) => {
        const stems = nickVariants(root.normalize('NFC').toUpperCase());
        return forms.some((form) => stems.some((stem) => stem.length >= ROOT_MIN_LEN && form.includes(stem)));
      });
      expect(hit, nick).toBe(true);
      expect((await checkNick(env.DB, nick)).ok, nick).toBe(true);
    }
  });
});
