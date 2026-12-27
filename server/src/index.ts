/** Ranking Worker: routes, CORS, and per-IP limits. Does not log IPs or bodies. */

import { rulesVersion } from '../../src/logic/rulesVersion';
import type { Env } from './env';
import {
  clientKey,
  corsHeaders,
  extraKeys,
  jsonError,
  jsonOk,
  readJsonObject,
} from './http';
import { checkNick } from './nickCheck';
import { isMode, isPeriod, readRanking } from './ranking';
import { handleSubmit } from './submit';
import { issueTicket } from './ticket';

async function limited(binding: RateLimit, request: Request): Promise<boolean> {
  const { success } = await binding.limit({ key: clientKey(request) });
  return !success;
}

async function handleTicket(
  env: Env,
  body: Record<string, unknown>,
  now: number,
  cors: Record<string, string>,
): Promise<Response> {
  if (extraKeys(body, ['rules'])) return jsonError('bad_request', 400, cors);
  if (typeof body.rules !== 'string') return jsonError('bad_request', 400, cors);
  const rules = rulesVersion();
  if (body.rules !== rules) return jsonError('rules_mismatch', 409, cors);
  const ticket = await issueTicket(env.TICKET_SECRET, rules, now);
  return jsonOk(ticket, cors);
}

async function handleNick(
  env: Env,
  body: Record<string, unknown>,
  cors: Record<string, string>,
): Promise<Response> {
  if (extraKeys(body, ['nick'])) return jsonError('bad_request', 400, cors);
  if (typeof body.nick !== 'string') return jsonError('bad_request', 400, cors);
  const checked = await checkNick(env.DB, body.nick);
  if (!checked.ok) return jsonError('bad_nick', 422, cors);
  return jsonOk({ ok: true }, cors);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(request, env);
    const url = new URL(request.url);
    const now = Date.now();

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    try {
      if (request.method === 'GET' && url.pathname === '/v1/health') {
        return jsonOk({ ok: true, rules: rulesVersion() }, cors);
      }

      if (request.method === 'POST' && url.pathname === '/v1/ticket') {
        if (await limited(env.TICKET_LIMIT, request)) {
          return jsonError('rate_limited', 429, cors);
        }
        const parsed = await readJsonObject(request);
        if (!parsed.ok) return jsonError('bad_request', 400, cors);
        return await handleTicket(env, parsed.value, now, cors);
      }

      if (request.method === 'POST' && url.pathname === '/v1/nick') {
        if (await limited(env.READ_LIMIT, request)) {
          return jsonError('rate_limited', 429, cors);
        }
        const parsed = await readJsonObject(request);
        if (!parsed.ok) return jsonError('bad_request', 400, cors);
        return await handleNick(env, parsed.value, cors);
      }

      if (request.method === 'POST' && url.pathname === '/v1/runs') {
        if (await limited(env.SUBMIT_LIMIT, request)) {
          return jsonError('rate_limited', 429, cors);
        }
        const parsed = await readJsonObject(request);
        if (!parsed.ok) return jsonError('bad_request', 400, cors);
        return await handleSubmit(env, parsed.value, now, cors);
      }

      if (request.method === 'GET' && url.pathname === '/v1/ranking') {
        if (await limited(env.READ_LIMIT, request)) {
          return jsonError('rate_limited', 429, cors);
        }
        const mode = url.searchParams.get('mode');
        const period = url.searchParams.get('period');
        if (!isMode(mode) || !isPeriod(period)) return jsonError('bad_request', 400, cors);
        const ranking = await readRanking(env.DB, mode, period, now);
        return jsonOk(ranking, cors);
      }

      return jsonError('bad_request', 404, cors);
    } catch {
      return jsonError('server_error', 503, cors);
    }
  },
};
