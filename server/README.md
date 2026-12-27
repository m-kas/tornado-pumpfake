# tpf-ranking (local)

Local Cloudflare Worker for the Tornado Pumpfake ranking. This stage does not deploy and does not need a Cloudflare account.

## Setup

From `server/`:

```bash
npm ci
cp .dev.vars.example .dev.vars
```

Put a local secret in `.dev.vars`. Generate one with `openssl rand -base64 32`. Do not commit `.dev.vars`.

## Migrations

```bash
npx wrangler d1 migrations apply tpf-ranking --local
```

## Run

```bash
npx wrangler dev --local --port 8787
```

Health check: `GET http://127.0.0.1:8787/v1/health`.

## Tests

```bash
npm test
npx tsc --noEmit
```

Tests use a real local D1 database through Wrangler `getPlatformProxy`. They read `TICKET_SECRET` from `.dev.vars`.

## Smoke path

With `wrangler dev` running:

```bash
npx vite-node scripts/smoke.mjs
```

The script gets a ticket, plays a bot match with that seed, waits until the match duration is no longer too fast, submits the log, and checks the daily ranking.

## Delete an entry

Stop the Worker or leave it running. Local D1:

```bash
npx wrangler d1 execute tpf-ranking --local --command "INSERT OR IGNORE INTO blocked_nicks (word) VALUES ('NICK'); DELETE FROM runs WHERE nick = 'NICK'; DELETE FROM best; INSERT INTO best (mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id) SELECT mode, period, nick, player_id, player_nr, score, level, created_at, ticket_id FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY mode, period, nick ORDER BY score DESC, level DESC, created_at) AS n FROM (SELECT *, 'all' AS period FROM runs UNION ALL SELECT *, day AS period FROM runs)) WHERE n = 1;"
```

Skip the `blocked_nicks` insert when the nick is an ordinary given name. To remove one match, delete that `ticket_id` from `runs` and run the same `best` rebuild.
