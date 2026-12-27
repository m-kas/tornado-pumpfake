CREATE TABLE runs (
  ticket_id   TEXT PRIMARY KEY,
  mode        TEXT NOT NULL,
  nick        TEXT NOT NULL,
  player_id   TEXT NOT NULL,
  player_nr   INTEGER NOT NULL,
  score       INTEGER NOT NULL,
  level       INTEGER NOT NULL,
  day         TEXT NOT NULL, -- 'RRRR-MM-DD', czas polski
  created_at  INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  rules       TEXT NOT NULL,
  log         TEXT NOT NULL
);
CREATE TABLE best (
  mode       TEXT NOT NULL,
  period     TEXT NOT NULL, -- 'all' albo dzień, np. '2026-12-27'
  nick       TEXT NOT NULL,
  player_id  TEXT NOT NULL,
  player_nr  INTEGER NOT NULL,
  score      INTEGER NOT NULL,
  level      INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  ticket_id  TEXT NOT NULL,
  PRIMARY KEY (mode, period, nick)
);
CREATE INDEX best_rank ON best (mode, period, score DESC, level DESC, created_at);
CREATE TABLE blocked_nicks (word TEXT PRIMARY KEY);
