/** POST /v1/runs: validate in spec order, replay, then save the server score. */

import { ROSTER } from '../../src/data/roster';
import { replayRun } from '../../src/logic/replay';
import { decodeRunLog } from '../../src/logic/runLog';
import { rulesVersion } from '../../src/logic/rulesVersion';
import { warsawDay } from './day';
import type { Env } from './env';
import { extraKeys, jsonError, jsonOk } from './http';
import { checkNick } from './nickCheck';
import { findRun, isMode, ranksForNick, type RankingMode } from './ranking';
import { verifyTicket, type Ticket } from './ticket';

export const MAX_END_AT_MS = 1_200_000;
export const MAX_LOG_ENTRIES = 3000;
export const TICKET_MAX_AGE_MS = 6 * 60 * 60 * 1000;
export const TOO_FAST_SLACK_MS = 2000;

const RUN_KEYS = ['ticket', 'mode', 'playerId', 'nick', 'endAt', 'log'] as const;
const TICKET_KEYS = ['id', 'seed', 'iat', 'rules', 'sig'] as const;

function asTicket(value: unknown): Ticket | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const ticket = value as Record<string, unknown>;
  if (extraKeys(ticket, TICKET_KEYS)) return null;
  if (typeof ticket.id !== 'string' || ticket.id.length === 0) return null;
  if (typeof ticket.seed !== 'number' || !Number.isFinite(ticket.seed)) return null;
  if (typeof ticket.iat !== 'number' || !Number.isFinite(ticket.iat)) return null;
  if (typeof ticket.rules !== 'string') return null;
  if (typeof ticket.sig !== 'string' || ticket.sig.length === 0) return null;
  return {
    id: ticket.id,
    seed: ticket.seed,
    iat: ticket.iat,
    rules: ticket.rules,
    sig: ticket.sig,
  };
}

function logEntryCount(log: string): number {
  if (log === '') return 0;
  return log.split('.').length;
}

function playerNumber(playerId: string): number | null {
  const player = ROSTER.find((entry) => entry.id === playerId);
  if (!player) return null;
  return typeof player.nr === 'number' ? player.nr : null;
}

async function savedResponse(
  env: Env,
  ticketId: string,
  now: number,
  cors: Record<string, string>,
): Promise<Response | null> {
  const saved = await findRun(env.DB, ticketId);
  if (!saved || !isMode(saved.mode)) return null;
  const ranks = await ranksForNick(env.DB, saved.mode, saved.nick, now);
  return jsonOk(
    {
      score: saved.score,
      level: saved.level,
      rankDay: ranks.rankDay,
      rank7d: ranks.rank7d,
      rankAll: ranks.rankAll,
    },
    cors,
  );
}

export async function handleSubmit(
  env: Env,
  body: Record<string, unknown>,
  now: number,
  cors: Record<string, string>,
): Promise<Response> {
  if (extraKeys(body, RUN_KEYS)) return jsonError('bad_request', 400, cors);
  if (typeof body.mode !== 'string') return jsonError('bad_request', 400, cors);
  if (typeof body.playerId !== 'string') return jsonError('bad_request', 400, cors);
  if (typeof body.nick !== 'string') return jsonError('bad_request', 400, cors);
  if (typeof body.endAt !== 'number' || !Number.isFinite(body.endAt)) {
    return jsonError('bad_request', 400, cors);
  }
  if (typeof body.log !== 'string') return jsonError('bad_request', 400, cors);
  const ticket = asTicket(body.ticket);
  if (!ticket) return jsonError('bad_request', 400, cors);

  const nick = await checkNick(env.DB, body.nick);
  if (!nick.ok) return jsonError('bad_nick', 422, cors);

  const signed = await verifyTicket(env.TICKET_SECRET, ticket);
  if (!signed) return jsonError('bad_ticket', 403, cors);

  const rules = rulesVersion();
  if (ticket.rules !== rules) return jsonError('rules_mismatch', 409, cors);

  if (now - ticket.iat > TICKET_MAX_AGE_MS) return jsonError('ticket_expired', 403, cors);

  const existing = await savedResponse(env, ticket.id, now, cors);
  if (existing) return existing;

  const endAt = body.endAt;
  if (endAt > MAX_END_AT_MS || logEntryCount(body.log) > MAX_LOG_ENTRIES) {
    return jsonError('too_long', 422, cors);
  }

  if (endAt > now - ticket.iat + TOO_FAST_SLACK_MS) {
    return jsonError('too_fast', 422, cors);
  }

  if (!isMode(body.mode) || playerNumber(body.playerId) === null) {
    return jsonError('bad_log', 422, cors);
  }
  const entries = decodeRunLog(body.log);
  if (!entries) return jsonError('bad_log', 422, cors);
  if (entries.length > 0 && entries[entries.length - 1]!.at > endAt) {
    return jsonError('bad_log', 422, cors);
  }

  const replayed = replayRun({
    seed: ticket.seed,
    modeId: body.mode,
    playerId: body.playerId,
    log: body.log,
    endAt,
  });
  if (!replayed) return jsonError('bad_log', 422, cors);
  if (replayed.score <= 0) return jsonError('no_score', 422, cors);

  const mode: RankingMode = body.mode;
  const playerNr = playerNumber(body.playerId)!;
  const day = warsawDay(now);
  const createdAt = now;

  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO runs (
           ticket_id, mode, nick, player_id, player_nr, score, level,
           day, created_at, duration_ms, rules, log
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        ticket.id,
        mode,
        nick.nick,
        body.playerId,
        playerNr,
        replayed.score,
        replayed.level,
        day,
        createdAt,
        Math.round(endAt),
        rules,
        body.log,
      ),
      env.DB.prepare(
        `INSERT INTO best (
           mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id
         ) VALUES (?, 'all', ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(mode, period, nick) DO UPDATE SET
           player_id = excluded.player_id,
           player_nr = excluded.player_nr,
           score = excluded.score,
           level = excluded.level,
           created_at = excluded.created_at,
           ticket_id = excluded.ticket_id
         WHERE excluded.score > best.score
            OR (excluded.score = best.score AND excluded.level > best.level)`,
      ).bind(
        mode,
        nick.nick,
        body.playerId,
        playerNr,
        replayed.score,
        replayed.level,
        createdAt,
        ticket.id,
      ),
      env.DB.prepare(
        `INSERT INTO best (
           mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(mode, period, nick) DO UPDATE SET
           player_id = excluded.player_id,
           player_nr = excluded.player_nr,
           score = excluded.score,
           level = excluded.level,
           created_at = excluded.created_at,
           ticket_id = excluded.ticket_id
         WHERE excluded.score > best.score
            OR (excluded.score = best.score AND excluded.level > best.level)`,
      ).bind(
        mode,
        day,
        nick.nick,
        body.playerId,
        playerNr,
        replayed.score,
        replayed.level,
        createdAt,
        ticket.id,
      ),
    ]);
  } catch {
    const raced = await savedResponse(env, ticket.id, now, cors);
    if (raced) return raced;
    return jsonError('server_error', 503, cors);
  }

  const ranks = await ranksForNick(env.DB, mode, nick.nick, now);
  return jsonOk(
    {
      score: replayed.score,
      level: replayed.level,
      rankDay: ranks.rankDay,
      rank7d: ranks.rank7d,
      rankAll: ranks.rankAll,
    },
    cors,
  );
}
