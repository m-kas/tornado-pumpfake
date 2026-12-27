#!/usr/bin/env node
/**
 * Local smoke path: health, ticket, bot match, submit, ranking.
 * Start the Worker first, as described in server/README.md.
 */

import { playScoringMatch } from '../test/botMatch.ts';

const base = process.env.RANKING_URL || 'http://127.0.0.1:8787';
const nick = 'TESTBOT';
const playerId = 'leon-k7';

async function json(path, init) {
  const response = await fetch(`${base}${path}`, init);
  const body = await response.json();
  return { response, body };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const health = await json('/v1/health');
if (!health.response.ok || health.body.ok !== true) {
  throw new Error(`health failed: ${health.response.status}`);
}

const ticketRes = await json('/v1/ticket', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ rules: health.body.rules }),
});
if (!ticketRes.response.ok) {
  throw new Error(`ticket failed: ${ticketRes.response.status} ${ticketRes.body.error}`);
}
const ticket = ticketRes.body;

const played = playScoringMatch(ticket.seed, 'classic', playerId);
const waitMs = Math.max(0, played.endAt - 2000 - (Date.now() - ticket.iat) + 50);
if (waitMs > 0) await sleep(waitMs);

const nickRes = await json('/v1/nick', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ nick }),
});
if (!nickRes.response.ok) {
  throw new Error(`nick failed: ${nickRes.response.status} ${nickRes.body.error}`);
}

const submit = await json('/v1/runs', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    ticket,
    mode: 'classic',
    playerId,
    nick,
    endAt: played.endAt,
    log: played.log,
  }),
});
if (!submit.response.ok) {
  throw new Error(`submit failed: ${submit.response.status} ${submit.body.error}`);
}
if (submit.body.score !== played.score) {
  throw new Error(`score mismatch: server ${submit.body.score} bot ${played.score}`);
}

const ranking = await json('/v1/ranking?mode=classic&period=day');
if (!ranking.response.ok) {
  throw new Error(`ranking failed: ${ranking.response.status}`);
}
const found = ranking.body.rows?.some((row) => row.nick === nick && row.score === played.score);
if (!found) {
  throw new Error('ranking did not include the submitted nick');
}

console.log(
  JSON.stringify({
    ok: true,
    score: submit.body.score,
    level: submit.body.level,
    rankDay: submit.body.rankDay,
    endAt: played.endAt,
  }),
);
